import { getQuestionsByDomain } from '@vivavo/content-sdk';
import { BillingAndReferralStatusSchema, EphemeralGradeResultSchema } from '@vivavo/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from './config/env.js';
import { buildApp } from './index.js';

describe('@vivavo/api routes & local-mode behavior', () => {
  const originalGroq = process.env.GROQ_API_KEY;
  const originalGemini = process.env.GEMINI_API_KEY;
  const originalOpenAI = process.env.OPENAI_API_KEY;
  const originalProvider = process.env.VIVAVO_GRADING_PROVIDER;

  beforeAll(() => {
    delete process.env.GROQ_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.VIVAVO_GRADING_PROVIDER;
  });

  afterAll(() => {
    if (originalGroq !== undefined) process.env.GROQ_API_KEY = originalGroq;
    else delete process.env.GROQ_API_KEY;
    if (originalGemini !== undefined) process.env.GEMINI_API_KEY = originalGemini;
    else delete process.env.GEMINI_API_KEY;
    if (originalOpenAI !== undefined) process.env.OPENAI_API_KEY = originalOpenAI;
    else delete process.env.OPENAI_API_KEY;
    if (originalProvider !== undefined) process.env.VIVAVO_GRADING_PROVIDER = originalProvider;
    else delete process.env.VIVAVO_GRADING_PROVIDER;
  });

  it('serves /health, seeded /api/domains, /api/weakness-drill, and /api/arena/leaderboard cleanly with zero env keys', async () => {
    const app = await buildApp({ repositoryOptions: { persistToDisk: false } });
    try {
      const health = await app.inject({ method: 'GET', url: '/health' });
      expect(health.statusCode).toBe(200);
      expect(health.json()).toMatchObject({
        status: 'ok',
        service: '@vivavo/api',
        gradingMode: 'llm-guardrailed+deterministic-fallback',
        groqGraderEnabled: false,
        sttAvailable: false,
        supabaseEnabled: false,
      });

      const domains = await app.inject({ method: 'GET', url: '/api/domains' });
      expect(domains.statusCode).toBe(200);
      expect((domains.json() as { domains: unknown[] }).domains.length).toBeGreaterThanOrEqual(6);

      const deckL1 = await app.inject({ method: 'GET', url: '/api/domains/python/deck?level=1' });
      expect(deckL1.statusCode).toBe(200);
      const deckBody = deckL1.json() as {
        questions: Array<{ level: number; priorAttemptSummary: { attemptCount: number } }>;
      };
      expect(deckBody.questions.length).toBeGreaterThan(0);
      expect(deckBody.questions.every((q) => q.level === 1)).toBe(true);
      expect(deckBody.questions.some((q) => q.priorAttemptSummary.attemptCount === 1)).toBe(true);

      const weakness = await app.inject({ method: 'GET', url: '/api/weakness-drill' });
      expect(weakness.statusCode).toBe(200);
      const weaknessBody = weakness.json() as { dueCount: number; questions: unknown[] };
      expect(weaknessBody.dueCount).toBeGreaterThanOrEqual(2);
      expect(weaknessBody.questions.length).toBeGreaterThan(0);

      const arena = await app.inject({ method: 'GET', url: '/api/arena/leaderboard' });
      expect(arena.statusCode).toBe(200);
      const arenaBody = arena.json() as {
        standings: Array<{ isCurrentUser: boolean }>;
        mockInterviewTracks: unknown[];
      };
      expect(arenaBody.standings.some((s) => s.isCurrentUser)).toBe(true);
      expect(arenaBody.mockInterviewTracks.length).toBeGreaterThanOrEqual(3);
    } finally {
      await app.close();
    }
  });

  it('supports guest/login auth and GET/PATCH/DELETE /api/me lifecycle', async () => {
    const app = await buildApp({ repositoryOptions: { persistToDisk: false } });
    try {
      const guestRes = await app.inject({
        method: 'POST',
        url: '/api/auth/guest',
        payload: { fresh: true, displayName: 'Jordan Lee' },
      });
      expect(guestRes.statusCode).toBe(200);
      const { token, user } = guestRes.json() as { token: string; user: { displayName: string } };
      expect(token).toBeTruthy();
      expect(user.displayName).toBe('Jordan Lee');

      const patchRes = await app.inject({
        method: 'PATCH',
        url: '/api/me',
        headers: { Authorization: `Bearer ${token}` },
        payload: {
          targetRole: 'Principal AI Architect',
          dailyGoalMinutes: 25,
          preferences: { holdToSpeak: true },
        },
      });
      expect(patchRes.statusCode).toBe(200);
      expect(patchRes.json()).toMatchObject({
        user: {
          targetRole: 'Principal AI Architect',
          dailyGoalMinutes: 25,
          preferences: { holdToSpeak: true },
        },
      });

      const delRes = await app.inject({
        method: 'DELETE',
        url: '/api/me',
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(delRes.statusCode).toBe(200);
      expect(delRes.json()).toMatchObject({ deleted: true });

      const loginRes = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { email: 'staff@vivavo.dev', displayName: 'Staff Eng' },
      });
      expect(loginRes.statusCode).toBe(200);
      expect(loginRes.json()).toMatchObject({
        provider: 'local',
        user: { email: 'staff@vivavo.dev', displayName: 'Staff Eng' },
      });
    } finally {
      await app.close();
    }
  });

  it('returns clear fallback payload on POST /api/stt/transcribe when GROQ_API_KEY is absent', async () => {
    const app = await buildApp({ repositoryOptions: { persistToDisk: false } });
    try {
      const boundary = '----VivavoTestBoundary';
      const payload = [
        `--${boundary}`,
        'Content-Disposition: form-data; name="domainSlug"',
        '',
        'python',
        `--${boundary}`,
        'Content-Disposition: form-data; name="file"; filename="clip.m4a"',
        'Content-Type: audio/m4a',
        '',
        'FAKE_AUDIO_BYTES',
        `--${boundary}--`,
        '',
      ].join('\r\n');

      const sttRes = await app.inject({
        method: 'POST',
        url: '/api/stt/transcribe',
        headers: {
          'content-type': `multipart/form-data; boundary=${boundary}`,
        },
        payload,
      });

      expect(sttRes.statusCode).toBe(200);
      expect(sttRes.json()).toEqual({
        available: false,
        reason: 'GROQ_API_KEY not configured — using on-device/text transcript',
      });
    } finally {
      await app.close();
    }
  });

  it('serves pre-assessment domain lessons and tracks lesson completion on /api/domains', async () => {
    const app = await buildApp({ repositoryOptions: { persistToDisk: false } });
    try {
      const guestRes = await app.inject({
        method: 'POST',
        url: '/api/auth/guest',
        payload: { fresh: true, displayName: 'Lesson Tester' },
      });
      const { token } = guestRes.json() as { token: string };
      const headers = { Authorization: `Bearer ${token}` };

      // 1. Initial GET /api/domains/python/lessons -> lessonCompleted: false
      const lessonsBefore = await app.inject({
        method: 'GET',
        url: '/api/domains/python/lessons',
        headers,
      });
      expect(lessonsBefore.statusCode).toBe(200);
      const beforeBody = lessonsBefore.json() as {
        domain: { slug: string };
        lessons: Array<{ id: string; domainSlug: string; title: string }>;
        lessonCompleted: boolean;
      };
      expect(beforeBody.domain.slug).toBe('python');
      expect(beforeBody.lessons.length).toBeGreaterThan(0);
      expect(beforeBody.lessons.every((l) => l.domainSlug === 'python')).toBe(true);
      expect(beforeBody.lessonCompleted).toBe(false);
      // Anti-spoiler invariant: lessons never leak rubric or modelAnswer
      expect(lessonsBefore.body).not.toContain('modelAnswer');
      expect(lessonsBefore.body).not.toContain('"rubric"');

      // 2. Initial GET /api/domains includes lessonCount & lessonCompleted: false
      const domainsBefore = await app.inject({
        method: 'GET',
        url: '/api/domains',
        headers,
      });
      expect(domainsBefore.statusCode).toBe(200);
      const pythonBefore = (
        domainsBefore.json() as {
          domains: Array<{ slug: string; lessonCount: number; lessonCompleted: boolean }>;
        }
      ).domains.find((d) => d.slug === 'python');
      expect(pythonBefore?.lessonCount).toBe(beforeBody.lessons.length);
      expect(pythonBefore?.lessonCompleted).toBe(false);

      // 3. POST /api/domains/python/lessons/complete marks python lesson completed
      const completeRes = await app.inject({
        method: 'POST',
        url: '/api/domains/python/lessons/complete',
        headers,
      });
      expect(completeRes.statusCode).toBe(200);
      expect(completeRes.json()).toEqual({
        domainSlug: 'python',
        lessonCompleted: true,
      });

      // 4. GET /api/domains/python/lessons & GET /api/domains now reflect lessonCompleted: true
      const lessonsAfter = await app.inject({
        method: 'GET',
        url: '/api/domains/python/lessons',
        headers,
      });
      expect(lessonsAfter.statusCode).toBe(200);
      expect((lessonsAfter.json() as { lessonCompleted: boolean }).lessonCompleted).toBe(true);

      const domainsAfter = await app.inject({
        method: 'GET',
        url: '/api/domains',
        headers,
      });
      const domainsList = (
        domainsAfter.json() as {
          domains: Array<{ slug: string; lessonCompleted: boolean }>;
        }
      ).domains;
      expect(domainsList.find((d) => d.slug === 'python')?.lessonCompleted).toBe(true);
      expect(domainsList.find((d) => d.slug === 'ml')?.lessonCompleted).toBe(false);

      // 5. Unknown domain slug returns 404
      const unknownLessons = await app.inject({
        method: 'GET',
        url: '/api/domains/does-not-exist/lessons',
        headers,
      });
      expect(unknownLessons.statusCode).toBe(404);
      const unknownComplete = await app.inject({
        method: 'POST',
        url: '/api/domains/does-not-exist/lessons/complete',
        headers,
      });
      expect(unknownComplete.statusCode).toBe(404);
    } finally {
      await app.close();
    }
  });

  it('honors questionId pinning and deterministic progressive curriculum ordering on /api/domains/:slug/deck without leaking modelAnswer or rubric', async () => {
    const app = await buildApp({ repositoryOptions: { persistToDisk: false } });
    try {
      const guestRes = await app.inject({
        method: 'POST',
        url: '/api/auth/guest',
        payload: { fresh: true, displayName: 'FSRS Arena Tester' },
      });
      const { token } = guestRes.json() as { token: string };
      const headers = { Authorization: `Bearer ${token}` };

      const pythonQuestions = getQuestionsByDomain('python');
      expect(pythonQuestions.length).toBeGreaterThanOrEqual(4);
      const targetPinQuestion = pythonQuestions[pythonQuestions.length - 1]!;

      // 1. Verify ?questionId=... always pins target at index 0 and never leaks modelAnswer/rubric
      for (let i = 0; i < 5; i++) {
        const pinnedRes = await app.inject({
          method: 'GET',
          url: `/api/domains/python/deck?questionId=${encodeURIComponent(targetPinQuestion.id)}`,
          headers,
        });
        expect(pinnedRes.statusCode).toBe(200);
        expect(pinnedRes.body).not.toContain('modelAnswer');
        expect(pinnedRes.body).not.toContain('ephemeralModelAnswer');
        expect(pinnedRes.body).not.toContain('"rubric"');

        const body = pinnedRes.json() as { questions: Array<{ id: string }> };
        expect(body.questions.length).toBe(pythonQuestions.length);
        expect(body.questions[0]?.id).toBe(targetPinQuestion.id);
      }

      // Upgrade this test user to Pro so all 5 levels are active in the unfiltered FSRS deck
      const proUpgradeRes = await app.inject({
        method: 'POST',
        url: '/api/billing/upgrade',
        headers,
        payload: { tier: 'pro' },
      });
      expect(proUpgradeRes.statusCode).toBe(200);

      // 2. Verify strictly deterministic progressive ordering (L1 -> L5, identical across calls)
      const orderSignatures = new Set<string>();
      let firstDeckLevels: number[] = [];
      for (let i = 0; i < 5; i++) {
        const res = await app.inject({
          method: 'GET',
          url: '/api/domains/python/deck',
          headers,
        });
        expect(res.statusCode).toBe(200);
        const body = res.json() as { questions: Array<{ id: string; level: number }> };
        orderSignatures.add(body.questions.map((q) => q.id).join(','));
        if (i === 0) firstDeckLevels = body.questions.map((q) => q.level);
      }
      expect(orderSignatures.size).toBe(1);
      // Levels must be non-decreasing (L1 -> L2 -> L3 -> L4 -> L5)
      for (let i = 1; i < firstDeckLevels.length; i++) {
        expect(firstDeckLevels[i]!).toBeGreaterThanOrEqual(firstDeckLevels[i - 1]!);
      }

      // 3. Master one L1 question cleanly (schedules FSRS days in the future) and verify it moves behind active unseen progressive questions
      const masteredQuestion = pythonQuestions[0]!;
      const gradeRes = await app.inject({
        method: 'POST',
        url: '/api/attempts/grade',
        headers,
        payload: {
          questionId: masteredQuestion.id,
          transcript: masteredQuestion.modelAnswer.fullAnswer,
          durationSec: 35,
          usedHint: false,
          withinTimebox: true,
          mode: 'ranked',
        },
      });
      expect(gradeRes.statusCode).toBe(200);
      const gradeBody = gradeRes.json() as {
        passed: boolean;
        score: number;
        ephemeralModelAnswer: { fullAnswer: string };
      };
      expect(gradeBody.passed).toBe(true);
      expect(gradeBody.score).toBeGreaterThanOrEqual(75);
      expect(gradeBody.ephemeralModelAnswer.fullAnswer).toBe(
        masteredQuestion.modelAnswer.fullAnswer
      );

      const deckAfterMastery = await app.inject({
        method: 'GET',
        url: '/api/domains/python/deck',
        headers,
      });
      expect(deckAfterMastery.statusCode).toBe(200);
      expect(deckAfterMastery.body).not.toContain('modelAnswer');
      expect(deckAfterMastery.body).not.toContain('"rubric"');
      const idsAfter = (
        deckAfterMastery.json() as { questions: Array<{ id: string }> }
      ).questions.map((q) => q.id);
      // Mastered non-due question moves cleanly to the back of the progressive queue
      expect(idsAfter[idsAfter.length - 1]).toBe(masteredQuestion.id);

      // 4. Daily Sprint & Weakness Drill also enforce strict Ephemeral Model-Answer Lock
      const sprintRes = await app.inject({ method: 'GET', url: '/api/daily-sprint', headers });
      expect(sprintRes.statusCode).toBe(200);
      expect(sprintRes.body).not.toContain('modelAnswer');
      expect(sprintRes.body).not.toContain('"rubric"');

      const weaknessRes = await app.inject({ method: 'GET', url: '/api/weakness-drill', headers });
      expect(weaknessRes.statusCode).toBe(200);
      expect(weaknessRes.body).not.toContain('modelAnswer');
      expect(weaknessRes.body).not.toContain('"rubric"');
    } finally {
      await app.close();
    }
  });

  it('enforces Tier 0 ultra-short guard & LLM-guardrailed grading across L1-L5 (with deterministic fallback)', async () => {
    const app = await buildApp({ repositoryOptions: { persistToDisk: false } });
    try {
      const l1Question = getQuestionsByDomain('python', 1)[0]!;

      // With dummy API keys, /health reports llm-guardrailed+groq and failed network calls fall back cleanly
      process.env.GROQ_API_KEY = 'gsk_test_dummy_key';
      process.env.GEMINI_API_KEY = 'gemini_test_dummy_key';

      try {
        // Verify env prefers Groq first and supports VIVAVO_GRADING_PROVIDER override
        expect(loadEnv().activeGradingProvider).toBe('groq');
        process.env.VIVAVO_GRADING_PROVIDER = 'gemini';
        expect(loadEnv().activeGradingProvider).toBe('gemini');
        delete process.env.VIVAVO_GRADING_PROVIDER;

        // Health reflects Groq-first LLM-guardrailed grading mode
        const healthRes = await app.inject({ method: 'GET', url: '/health' });
        expect(healthRes.statusCode).toBe(200);
        expect(healthRes.json()).toMatchObject({
          gradingMode: 'llm-guardrailed+groq',
          groqGraderEnabled: true,
          sttAvailable: true,
        });

        // When dummy keys fail remotely, L1 falls back safely to deterministic rubric scoring
        const l1GradeRes = await app.inject({
          method: 'POST',
          url: '/api/attempts/grade',
          payload: {
            questionId: l1Question.id,
            transcript: l1Question.modelAnswer.fullAnswer,
            durationSec: 30,
            usedHint: false,
            withinTimebox: true,
            mode: 'practice',
          },
        });
        expect(l1GradeRes.statusCode).toBe(200);
        const l1Parsed = EphemeralGradeResultSchema.parse(l1GradeRes.json());
        expect(l1Parsed.gradingMeta.provider).toBe('vivavo-deterministic-fallback');
        expect(l1Parsed.passed).toBe(true);

        // Tier 0: Ultra-short guard (< 3 words) -> instant $0.00 score 0 / F without hitting LLM
        const shortGradeRes = await app.inject({
          method: 'POST',
          url: '/api/attempts/grade',
          payload: {
            questionId: l1Question.id,
            transcript: 'not sure',
            durationSec: 4,
            usedHint: false,
            withinTimebox: true,
            mode: 'practice',
          },
        });
        expect(shortGradeRes.statusCode).toBe(200);
        const shortParsed = EphemeralGradeResultSchema.parse(shortGradeRes.json());
        expect(shortParsed.score).toBe(0);
        expect(shortParsed.rank).toBe('F');
        expect(shortParsed.gradingMeta.provider).toBe('vivavo-short-guard');
        expect(shortParsed.gradingMeta.costTier).toBe('zero-cost-deterministic');
        expect(shortParsed.gradingMeta.estimatedCostUsd).toBe(0);
      } finally {
        delete process.env.GROQ_API_KEY;
        delete process.env.GEMINI_API_KEY;
        delete process.env.VIVAVO_GRADING_PROVIDER;
      }
    } finally {
      await app.close();
    }
  });

  it('enforces L1 free access gating, +250 invite bonus point level unlocks, referral redemption, and $2/mo Pro upgrade', async () => {
    const app = await buildApp({ repositoryOptions: { persistToDisk: false } });
    try {
      // 1. Verify seeded demo user billing status (starts with 150 pts, VIV-ALEX42, L1 unlocked)
      const demoBillingRes = await app.inject({ method: 'GET', url: '/api/billing/status' });
      expect(demoBillingRes.statusCode).toBe(200);
      const demoBilling = BillingAndReferralStatusSchema.parse(demoBillingRes.json());
      expect(demoBilling.tier).toBe('free');
      expect(demoBilling.unlockedMaxLevel).toBe(1);
      expect(demoBilling.bonusPoints).toBe(150);
      expect(demoBilling.referralCode).toBe('VIV-ALEX42');
      expect(demoBilling.nextLockedLevel).toBe(2);
      expect(demoBilling.nextLevelUnlockCost).toBe(250);
      expect(demoBilling.plans.find((p) => p.id === 'pro')).toMatchObject({
        priceMonthlyUsd: 2,
        priceYearlyUsd: 18,
        badge: 'MOST POPULAR',
      });

      // 2. Fresh free user starts with 0 pts, L1 unlocked (200), L2 locked (403 LEVEL_LOCKED)
      const guestRes = await app.inject({
        method: 'POST',
        url: '/api/auth/guest',
        payload: { fresh: true, displayName: 'Free Tier Dev' },
      });
      const { token } = guestRes.json() as { token: string };
      const headers = { Authorization: `Bearer ${token}` };

      const initialBillingRes = await app.inject({
        method: 'GET',
        url: '/api/billing/status',
        headers,
      });
      expect(initialBillingRes.statusCode).toBe(200);
      const initialBilling = BillingAndReferralStatusSchema.parse(initialBillingRes.json());
      expect(initialBilling.tier).toBe('free');
      expect(initialBilling.unlockedMaxLevel).toBe(1);
      expect(initialBilling.bonusPoints).toBe(0);
      expect(initialBilling.referralCode).toMatch(/^VIV-[A-Z0-9]{6}$/);

      // Unfiltered deck returns only L1 questions + lock metadata
      const unfilteredDeck = await app.inject({
        method: 'GET',
        url: '/api/domains/python/deck',
        headers,
      });
      expect(unfilteredDeck.statusCode).toBe(200);
      const unfilteredBody = unfilteredDeck.json() as {
        unlockedMaxLevel: number;
        lockedLevels: number[];
        questions: Array<{ level: number }>;
      };
      expect(unfilteredBody.unlockedMaxLevel).toBe(1);
      expect(unfilteredBody.lockedLevels).toEqual([2, 3, 4, 5]);
      expect(unfilteredBody.questions.length).toBeGreaterThan(0);
      expect(unfilteredBody.questions.every((q) => q.level === 1)).toBe(true);

      // Explicit ?level=1 -> 200
      const l1Res = await app.inject({
        method: 'GET',
        url: '/api/domains/python/deck?level=1',
        headers,
      });
      expect(l1Res.statusCode).toBe(200);

      // Explicit ?level=2 -> 403 LEVEL_LOCKED
      const l2LockedRes = await app.inject({
        method: 'GET',
        url: '/api/domains/python/deck?level=2',
        headers,
      });
      expect(l2LockedRes.statusCode).toBe(403);
      expect(l2LockedRes.json()).toMatchObject({
        code: 'LEVEL_LOCKED',
        requiredLevel: 2,
        unlockedMaxLevel: 1,
      });

      // Cannot unlock L2 with 0 points
      const failUnlockRes = await app.inject({
        method: 'POST',
        url: '/api/billing/unlock-level',
        headers,
      });
      expect(failUnlockRes.statusCode).toBe(400);

      // 3. Inviting a friend awards +250 bonus points -> unlock L2 -> ?level=2 succeeds (200)
      const inviteRes = await app.inject({
        method: 'POST',
        url: '/api/referrals/invite',
        headers,
        payload: { inviteeEmail: 'friend@example.com' },
      });
      expect(inviteRes.statusCode).toBe(200);
      const inviteBody = inviteRes.json() as {
        awardedPoints: number;
        billing: unknown;
      };
      expect(inviteBody.awardedPoints).toBe(250);
      const billingAfterInvite = BillingAndReferralStatusSchema.parse(inviteBody.billing);
      expect(billingAfterInvite.bonusPoints).toBe(250);
      expect(billingAfterInvite.inviteCount).toBe(1);

      const unlockL2Res = await app.inject({
        method: 'POST',
        url: '/api/billing/unlock-level',
        headers,
      });
      expect(unlockL2Res.statusCode).toBe(200);
      const unlockL2Body = unlockL2Res.json() as {
        unlockedLevel: number;
        billing: unknown;
      };
      expect(unlockL2Body.unlockedLevel).toBe(2);
      const billingAfterL2 = BillingAndReferralStatusSchema.parse(unlockL2Body.billing);
      expect(billingAfterL2.unlockedMaxLevel).toBe(2);
      expect(billingAfterL2.bonusPoints).toBe(0);
      expect(billingAfterL2.nextLockedLevel).toBe(3);
      expect(billingAfterL2.nextLevelUnlockCost).toBe(500);

      // Now ?level=2 succeeds (200), while ?level=3 is still 403 LEVEL_LOCKED
      const l2UnlockedRes = await app.inject({
        method: 'GET',
        url: '/api/domains/python/deck?level=2',
        headers,
      });
      expect(l2UnlockedRes.statusCode).toBe(200);
      expect(
        (l2UnlockedRes.json() as { questions: Array<{ level: number }> }).questions.every(
          (q) => q.level === 2
        )
      ).toBe(true);

      const l3LockedRes = await app.inject({
        method: 'GET',
        url: '/api/domains/python/deck?level=3',
        headers,
      });
      expect(l3LockedRes.statusCode).toBe(403);
      expect(l3LockedRes.json()).toMatchObject({
        code: 'LEVEL_LOCKED',
        requiredLevel: 3,
        unlockedMaxLevel: 2,
      });

      // 4. Referral code redemption: reject own code (400), accept VIV-ALEX42 (+250), reject duplicate (409)
      const selfRedeemRes = await app.inject({
        method: 'POST',
        url: '/api/referrals/redeem',
        headers,
        payload: { code: initialBilling.referralCode },
      });
      expect(selfRedeemRes.statusCode).toBe(400);

      const validRedeemRes = await app.inject({
        method: 'POST',
        url: '/api/referrals/redeem',
        headers,
        payload: { code: 'VIV-ALEX42' },
      });
      expect(validRedeemRes.statusCode).toBe(200);
      const redeemBody = validRedeemRes.json() as { awardedPoints: number; billing: unknown };
      expect(redeemBody.awardedPoints).toBe(250);
      expect(BillingAndReferralStatusSchema.parse(redeemBody.billing).bonusPoints).toBe(250);

      const dupRedeemRes = await app.inject({
        method: 'POST',
        url: '/api/referrals/redeem',
        headers,
        payload: { code: 'VIV-ALEX42' },
      });
      expect(dupRedeemRes.statusCode).toBe(409);

      // 5. Upgrading to Pro ($2/mo) unlocks ALL Levels L1-L5
      const upgradeProRes = await app.inject({
        method: 'POST',
        url: '/api/billing/upgrade',
        headers,
        payload: { tier: 'pro' },
      });
      expect(upgradeProRes.statusCode).toBe(200);
      const proBilling = BillingAndReferralStatusSchema.parse(
        (upgradeProRes.json() as { billing: unknown }).billing
      );
      expect(proBilling.tier).toBe('pro');
      expect(proBilling.monthlyPriceUsd).toBe(2);
      expect(proBilling.unlockedMaxLevel).toBe(5);
      expect(proBilling.nextLockedLevel).toBeNull();
      expect(proBilling.nextLevelUnlockCost).toBeNull();

      const l5Res = await app.inject({
        method: 'GET',
        url: '/api/domains/python/deck?level=5',
        headers,
      });
      expect(l5Res.statusCode).toBe(200);

      // Downgrading back to free cleanly restores earned unlockedMaxLevel (2)
      const downgradeRes = await app.inject({
        method: 'POST',
        url: '/api/billing/upgrade',
        headers,
        payload: { tier: 'free' },
      });
      expect(downgradeRes.statusCode).toBe(200);
      const freeAgainBilling = BillingAndReferralStatusSchema.parse(
        (downgradeRes.json() as { billing: unknown }).billing
      );
      expect(freeAgainBilling.tier).toBe('free');
      expect(freeAgainBilling.unlockedMaxLevel).toBe(2);
    } finally {
      await app.close();
    }
  });

  it('supports Email Sign Up + 6-Digit OTP Verification + Passwordless Email Sign-In OTP (zero magic links)', async () => {
    const originalResend = process.env.RESEND_API_KEY;
    delete process.env.RESEND_API_KEY;

    const app = await buildApp({ repositoryOptions: { persistToDisk: false } });
    try {
      const signupEmail = 'new.engineer@vivavo.dev';

      // 1. Request 6-digit signup OTP (with referral code for +250 bonus pts)
      const reqSignupRes = await app.inject({
        method: 'POST',
        url: '/api/auth/signup/request-otp',
        payload: {
          displayName: 'Maya Lin',
          email: signupEmail,
          password: 'strongpassword123',
          referralCode: 'VIV-ALEX42',
        },
      });
      expect(reqSignupRes.statusCode).toBe(200);
      const reqSignupBody = reqSignupRes.json() as {
        ok: boolean;
        email: string;
        delivery: string;
        devOtpCode?: string;
      };
      expect(reqSignupBody.ok).toBe(true);
      expect(reqSignupBody.email).toBe(signupEmail);
      expect(reqSignupBody.delivery).toBe('dev-fallback');
      expect(reqSignupBody.devOtpCode).toMatch(/^\d{6}$/);

      // 2. Cooldown blocks immediate duplicate OTP request
      const cooldownRes = await app.inject({
        method: 'POST',
        url: '/api/auth/signup/request-otp',
        payload: {
          displayName: 'Maya Lin',
          email: signupEmail,
          password: 'strongpassword123',
        },
      });
      expect(cooldownRes.statusCode).toBe(429);

      // 3. Wrong 6-digit code is rejected
      const badCode = reqSignupBody.devOtpCode === '000000' ? '999999' : '000000';
      const badVerifyRes = await app.inject({
        method: 'POST',
        url: '/api/auth/signup/verify-otp',
        payload: { email: signupEmail, code: badCode },
      });
      expect(badVerifyRes.statusCode).toBe(400);

      // 4. Correct 6-digit code verifies & creates account + awards +250 referral bonus
      const verifySignupRes = await app.inject({
        method: 'POST',
        url: '/api/auth/signup/verify-otp',
        payload: { email: signupEmail, code: reqSignupBody.devOtpCode },
      });
      expect(verifySignupRes.statusCode).toBe(200);
      const verifySignupBody = verifySignupRes.json() as {
        token: string;
        isNewUser: boolean;
        referralAwarded: boolean;
        user: { email: string; displayName: string; isGuest: boolean; bonusPoints: number };
      };
      expect(verifySignupBody.token).toBeTruthy();
      expect(verifySignupBody.isNewUser).toBe(true);
      expect(verifySignupBody.referralAwarded).toBe(true);
      expect(verifySignupBody.user.email).toBe(signupEmail);
      expect(verifySignupBody.user.displayName).toBe('Maya Lin');
      expect(verifySignupBody.user.isGuest).toBe(false);
      expect(verifySignupBody.user.bonusPoints).toBe(250);

      // 5. Replaying same OTP is rejected (single-use)
      const replayRes = await app.inject({
        method: 'POST',
        url: '/api/auth/signup/verify-otp',
        payload: { email: signupEmail, code: reqSignupBody.devOtpCode },
      });
      expect(replayRes.statusCode).toBe(400);

      // 6. Duplicate email signup returns 409 EMAIL_EXISTS
      const dupSignupRes = await app.inject({
        method: 'POST',
        url: '/api/auth/signup/request-otp',
        payload: {
          displayName: 'Maya Duplicate',
          email: signupEmail,
          password: 'anotherpassword',
        },
      });
      expect(dupSignupRes.statusCode).toBe(409);
      expect((dupSignupRes.json() as { code?: string }).code).toBe('EMAIL_EXISTS');

      // 7. Passwordless 6-digit Email Sign-In OTP
      const reqLoginOtpRes = await app.inject({
        method: 'POST',
        url: '/api/auth/otp/request',
        payload: { email: signupEmail },
      });
      expect(reqLoginOtpRes.statusCode).toBe(200);
      const reqLoginOtpBody = reqLoginOtpRes.json() as {
        ok: boolean;
        devOtpCode?: string;
      };
      expect(reqLoginOtpBody.devOtpCode).toMatch(/^\d{6}$/);

      const verifyLoginOtpRes = await app.inject({
        method: 'POST',
        url: '/api/auth/otp/verify',
        payload: { email: signupEmail, code: reqLoginOtpBody.devOtpCode },
      });
      expect(verifyLoginOtpRes.statusCode).toBe(200);
      const verifyLoginOtpBody = verifyLoginOtpRes.json() as {
        token: string;
        isNewUser: boolean;
        user: { email: string; displayName: string };
      };
      expect(verifyLoginOtpBody.token).toBeTruthy();
      expect(verifyLoginOtpBody.isNewUser).toBe(false);
      expect(verifyLoginOtpBody.user.email).toBe(signupEmail);
      expect(verifyLoginOtpBody.user.displayName).toBe('Maya Lin');
    } finally {
      await app.close();
      if (originalResend !== undefined) process.env.RESEND_API_KEY = originalResend;
    }
  });

  it('supports searchable domains, community domain proposals with upvoting, and protected admin portal workflows', async () => {
    const app = await buildApp({ repositoryOptions: { persistToDisk: false } });
    try {
      // 1. Searchable domains (?q=...)
      const searchRes = await app.inject({ method: 'GET', url: '/api/domains?q=python' });
      expect(searchRes.statusCode).toBe(200);
      const searchBody = searchRes.json() as { domains: Array<{ slug: string }> };
      expect(searchBody.domains.some((d) => d.slug === 'python')).toBe(true);
      expect(searchBody.domains.length).toBeLessThan(7);

      // 2. Public domain proposal creation & upvoting
      const createRes = await app.inject({
        method: 'POST',
        url: '/api/domain-proposals',
        payload: {
          proposedName: 'Distributed SQL & Storage Engines',
          targetRole: 'Staff Database Engineer',
          rationale: 'LSM trees, MVCC isolation anomalies, and WAL recovery appear in staff interviews.',
        },
      });
      expect(createRes.statusCode).toBe(201);
      const created = (createRes.json() as { proposal: { id: string; upvotes: number; suggestedSlug: string } }).proposal;
      expect(created.upvotes).toBe(1);
      expect(created.suggestedSlug).toBe('distributed-sql-storage-engines');

      const upvoteRes = await app.inject({
        method: 'POST',
        url: `/api/domain-proposals/${created.id}/upvote`,
      });
      expect(upvoteRes.statusCode).toBe(200);
      expect((upvoteRes.json() as { proposal: { upvotes: number } }).proposal.upvotes).toBe(2);

      // 3. Protected admin routes reject unauthenticated calls
      const unauthOverview = await app.inject({ method: 'GET', url: '/api/admin/overview' });
      expect(unauthOverview.statusCode).toBe(401);

      // 4. Admin login returns session token & allows overview, catalog, user billing & grader lab
      const loginRes = await app.inject({
        method: 'POST',
        url: '/api/admin/login',
        payload: {
          email: loadEnv().adminEmail,
          password: loadEnv().adminPassword,
        },
      });
      expect(loginRes.statusCode).toBe(200);
      const adminToken = (loginRes.json() as { token: string }).token;
      const adminHeaders = { 'x-admin-token': adminToken };

      const overviewRes = await app.inject({
        method: 'GET',
        url: '/api/admin/overview',
        headers: adminHeaders,
      });
      expect(overviewRes.statusCode).toBe(200);
      const overviewBody = overviewRes.json() as {
        stats: { totalDomains: number; pendingProposals: number };
      };
      expect(overviewBody.stats.totalDomains).toBeGreaterThanOrEqual(7);
      expect(overviewBody.stats.pendingProposals).toBeGreaterThanOrEqual(1);

      // 5. Refine proposal curriculum manually via PATCH
      const patchRes = await app.inject({
        method: 'PATCH',
        url: `/api/admin/proposals/${created.id}`,
        headers: adminHeaders,
        payload: {
          status: 'refining',
          adminNotes: 'Approved for Q1 generation',
          refinedCurriculum: [
            {
              order: 1,
              slug: 'mvcc-isolation',
              name: 'MVCC & Isolation Anomalies',
              level: 1,
              description: 'Read committed vs snapshot isolation and write skew.',
            },
          ],
        },
      });
      expect(patchRes.statusCode).toBe(200);
      expect(
        (patchRes.json() as { proposal: { status: string; refinedCurriculum: unknown[] } }).proposal
      ).toMatchObject({ status: 'refining', refinedCurriculum: [{ slug: 'mvcc-isolation' }] });

      // 6. Live Grader Lab returns strict score + communication assessment
      const sampleQ = getQuestionsByDomain('python', 1)[0]!;
      const labRes = await app.inject({
        method: 'POST',
        url: '/api/admin/grader-lab',
        headers: adminHeaders,
        payload: {
          questionId: sampleQ.id,
          transcript: 'Um basically I think maybe we just ignore the error.',
          durationSec: 12,
        },
      });
      expect(labRes.statusCode).toBe(200);
      const labBody = labRes.json() as {
        result: { score: number; communicationAssessment: { overallScore: number } };
      };
      expect(labBody.result.score).toBeLessThan(60);
      expect(labBody.result.communicationAssessment.overallScore).toBeGreaterThanOrEqual(0);
    } finally {
      await app.close();
    }
  });
});
