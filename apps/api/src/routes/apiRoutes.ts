import {
  DifficultyLevelSchema,
  GradeRequestSchema,
  SubscriptionTierSchema,
  type DifficultyLevel,
} from '@vivavo/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { EmailOtpService } from '../auth/otpService.js';
import { loadEnv } from '../config/env.js';
import { gradeAnswerStrict } from '../grading/strictGrader.js';
import type { VivavoRepository } from '../store/repository.js';
import { transcribeAudioWithGroq } from '../stt/groqStt.js';

const GuestAuthBodySchema = z
  .object({
    fresh: z.boolean().optional(),
    displayName: z.string().min(1).max(60).optional(),
  })
  .optional();

const LoginBodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200).optional(),
  displayName: z.string().min(1).max(60).optional(),
});

const SignupRequestOtpSchema = z.object({
  displayName: z.string().min(2).max(60),
  email: z.string().email(),
  password: z.string().min(6).max(200),
  referralCode: z.string().max(40).optional(),
});

const VerifyOtpSchema = z.object({
  email: z.string().email(),
  code: z.string().min(6).max(12),
});

const LoginRequestOtpSchema = z.object({
  email: z.string().email(),
});

const PatchMeBodySchema = z.object({
  displayName: z.string().min(1).max(60).optional(),
  avatarUrl: z.string().url().nullable().optional(),
  targetRole: z.string().min(2).max(80).optional(),
  targetDomains: z.array(z.string().min(2).max(40)).min(1).max(10).optional(),
  targetInterviewDate: z.string().nullable().optional(),
  dailyGoalMinutes: z.number().int().min(5).max(180).optional(),
  audioRetentionDays: z.number().int().min(1).max(365).optional(),
  preferences: z
    .object({
      holdToSpeak: z.boolean().optional(),
      showLiveTranscript: z.boolean().optional(),
      autoReadTts: z.boolean().optional(),
      hapticsEnabled: z.boolean().optional(),
      sfxEnabled: z.boolean().optional(),
      theme: z.enum(['dark', 'light', 'system']).optional(),
    })
    .optional(),
});

const InviteReferralBodySchema = z
  .object({
    inviteeEmail: z.string().email().optional(),
  })
  .optional();

const RedeemReferralBodySchema = z.object({
  code: z.string().min(1).max(40),
});

const UpgradeBillingBodySchema = z.object({
  tier: SubscriptionTierSchema,
});

function extractUserId(request: FastifyRequest, repo: VivavoRepository): string {
  const authHeader = request.headers.authorization;
  let token: string | null = null;
  if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
    token = authHeader.slice(7).trim();
  }
  const explicitHeader = request.headers['x-vivavo-user-id'];
  const explicitUserId = typeof explicitHeader === 'string' ? explicitHeader : null;
  return repo.resolveUserIdFromToken(token, explicitUserId);
}

export async function registerApiRoutes(
  app: FastifyInstance,
  repo: VivavoRepository
): Promise<void> {
  const otpService = new EmailOtpService();

  // 1. Health Check
  app.get('/health', async () => {
    const env = loadEnv();
    return {
      status: 'ok',
      service: '@vivavo/api',
      contentSource: repo.getContentSource(),
      gradingMode:
        env.activeGradingProvider === 'deterministic'
          ? 'llm-guardrailed+deterministic-fallback'
          : `llm-guardrailed+${env.activeGradingProvider}`,
      groqGraderEnabled: env.hasGroq,
      sttAvailable: env.hasGroq,
      sttModel: env.hasGroq ? 'groq/whisper-large-v3-turbo' : null,
      supabaseEnabled: env.hasSupabase,
      domainCount: repo.catalog.getDomains().length,
      questionCount: repo.catalog.getAllQuestions().length,
      lessonCount: repo.catalog.getAllLessons().length,
      timestamp: new Date().toISOString(),
    };
  });

  app.post('/api/admin/reload-catalog', async () => {
    const stats = await repo.reloadCatalog();
    return { ok: true, ...stats };
  });

  // 2. Auth: Guest & Login
  app.post('/api/auth/guest', async (request, reply) => {
    const parsed = GuestAuthBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Invalid guest auth payload',
        details: parsed.error.flatten(),
      });
    }
    const session = repo.createGuestSession(parsed.data);
    return {
      token: session.token,
      user: session.user,
      provider: 'local-guest',
    };
  });

  app.post('/api/auth/login', async (request, reply) => {
    const parsed = LoginBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Invalid login payload',
        details: parsed.error.flatten(),
      });
    }
    const result = await repo.login(parsed.data);
    return result;
  });

  // 2b. Email Sign Up with 6-Digit OTP Verification (NO magic links!)
  app.post('/api/auth/signup/request-otp', async (request, reply) => {
    const parsed = SignupRequestOtpSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Enter your name, a valid email, and a password of at least 6 characters.',
        details: parsed.error.flatten(),
      });
    }

    const existing = repo.findUserByEmail(parsed.data.email);
    if (existing) {
      return reply.status(409).send({
        error: 'An account with this email already exists. Please sign in instead.',
        code: 'EMAIL_EXISTS',
      });
    }

    const issued = await otpService.issueOtp({
      email: parsed.data.email,
      purpose: 'signup',
      displayName: parsed.data.displayName,
      password: parsed.data.password,
      referralCode: parsed.data.referralCode,
    });

    if (!issued.ok) {
      return reply.status(issued.statusCode).send({
        error: issued.error,
        retryAfterSec: issued.retryAfterSec,
      });
    }

    return issued;
  });

  app.post('/api/auth/signup/verify-otp', async (request, reply) => {
    const parsed = VerifyOtpSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Enter the 6-digit verification code sent to your email.',
      });
    }

    const verified = otpService.verifyOtp({
      email: parsed.data.email,
      purpose: 'signup',
      code: parsed.data.code,
    });
    if (!verified.ok) {
      return reply.status(verified.statusCode).send({ error: verified.error });
    }

    const account = await repo.completeVerifiedEmailSignup({
      email: verified.record.email,
      password: verified.record.password,
      displayName: verified.record.displayName,
      referralCode: verified.record.referralCode,
    });

    return account;
  });

  // 2c. Passwordless Email Sign-In via 6-Digit OTP (NO magic links!)
  app.post('/api/auth/otp/request', async (request, reply) => {
    const parsed = LoginRequestOtpSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Enter a valid email address.' });
    }

    const existing = repo.findUserByEmail(parsed.data.email);
    const issued = await otpService.issueOtp({
      email: parsed.data.email,
      purpose: 'login',
      displayName: existing?.displayName,
    });

    if (!issued.ok) {
      return reply.status(issued.statusCode).send({
        error: issued.error,
        retryAfterSec: issued.retryAfterSec,
      });
    }

    return issued;
  });

  app.post('/api/auth/otp/verify', async (request, reply) => {
    const parsed = VerifyOtpSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Enter the 6-digit sign-in code sent to your email.',
      });
    }

    const verified = otpService.verifyOtp({
      email: parsed.data.email,
      purpose: 'login',
      code: parsed.data.code,
    });
    if (!verified.ok) {
      return reply.status(verified.statusCode).send({ error: verified.error });
    }

    const account = await repo.completeVerifiedEmailSignup({
      email: verified.record.email,
      displayName: verified.record.displayName,
    });

    return account;
  });

  // 3. Profile: GET / PATCH / DELETE /api/me
  app.get('/api/me', async (request) => {
    const userId = extractUserId(request, repo);
    const user = repo.getUserProfile(userId);
    const analytics = repo.getUserAnalytics(userId);
    return {
      user,
      summary: {
        overallReadiness: analytics.overallReadiness,
        totalAttempts: analytics.totalAttempts,
        sRankRatePct: analytics.sRankRatePct,
        dueReviewCount: analytics.dueReviewCount,
      },
    };
  });

  app.patch('/api/me', async (request, reply) => {
    const parsed = PatchMeBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Invalid profile update payload',
        details: parsed.error.flatten(),
      });
    }
    const userId = extractUserId(request, repo);
    const updated = repo.updateUserProfile(userId, parsed.data);
    return { user: updated };
  });

  app.delete('/api/me', async (request) => {
    const userId = extractUserId(request, repo);
    return repo.deleteUser(userId);
  });

  // 4. Domains Catalog + User Elo/Readiness/Mastery Counts (with optional ?q= search)
  app.get<{ Querystring: { q?: string } }>('/api/domains', async (request) => {
    const userId = extractUserId(request, repo);
    const allDomains = repo.getDomainCatalog(userId);
    const q = typeof request.query.q === 'string' ? request.query.q.trim().toLowerCase() : '';
    if (!q) {
      return { domains: allDomains };
    }
    const domains = allDomains.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.shortName.toLowerCase().includes(q) ||
        d.slug.toLowerCase().includes(q) ||
        d.tagline.toLowerCase().includes(q) ||
        d.topics.some(
          (t) => t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q)
        )
    );
    return { domains, query: q, totalCatalogCount: allDomains.length };
  });

  // 4b. Pre-Assessment Domain Lessons (teaches mental models; ZERO rubric or modelAnswer keys!)
  app.get<{
    Params: { slug: string };
  }>('/api/domains/:slug/lessons', async (request, reply) => {
    const { slug } = request.params;
    const domain = repo.catalog.getDomainBySlug(slug);
    if (!domain) {
      return reply.status(404).send({ error: `Unknown domain slug: ${slug}` });
    }

    const userId = extractUserId(request, repo);
    const lessons = repo.catalog.getLessonsByDomain(slug);
    const lessonCompleted = repo.hasCompletedLesson(userId, slug);

    return {
      domain,
      lessons,
      lessonCompleted,
    };
  });

  app.post<{
    Params: { slug: string };
  }>('/api/domains/:slug/lessons/complete', async (request, reply) => {
    const { slug } = request.params;
    const domain = repo.catalog.getDomainBySlug(slug);
    if (!domain) {
      return reply.status(404).send({ error: `Unknown domain slug: ${slug}` });
    }

    const userId = extractUserId(request, repo);
    return repo.markLessonCompleted(userId, slug);
  });

  // 5. Domain Deck (STRICT ANTI-SPOILER: ZERO modelAnswer or rubric!)
  app.get<{
    Params: { slug: string };
    Querystring: { level?: string; questionId?: string; limit?: string };
  }>('/api/domains/:slug/deck', async (request, reply) => {
    const { slug } = request.params;
    const domain = repo.catalog.getDomainBySlug(slug);
    if (!domain) {
      return reply.status(404).send({ error: `Unknown domain slug: ${slug}` });
    }

    let levelFilter: DifficultyLevel | undefined;
    if (request.query.level !== undefined && request.query.level !== '') {
      const parsedNum = Number(request.query.level);
      const parsedLevel = DifficultyLevelSchema.safeParse(parsedNum);
      if (!parsedLevel.success) {
        return reply.status(400).send({
          error: 'Invalid level filter; must be an integer between 1 and 5.',
        });
      }
      levelFilter = parsedLevel.data;
    }

    const pinFirstQuestionId =
      typeof request.query.questionId === 'string' && request.query.questionId.trim().length > 0
        ? request.query.questionId.trim()
        : undefined;

    const userId = extractUserId(request, repo);
    const effectiveMaxLevel = repo.getEffectiveMaxLevel(userId);
    const lockedLevels = ([1, 2, 3, 4, 5] as DifficultyLevel[]).filter(
      (lvl) => lvl > effectiveMaxLevel
    );

    if (levelFilter !== undefined && levelFilter > effectiveMaxLevel) {
      return reply.status(403).send({
        error:
          'Upgrade to Pro ($2/mo) or earn Bonus Points by inviting friends to unlock this level.',
        code: 'LEVEL_LOCKED',
        requiredLevel: levelFilter,
        unlockedMaxLevel: effectiveMaxLevel,
      });
    }

    const rawLimit = request.query.limit ? Number.parseInt(request.query.limit, 10) : 15;
    const sessionLimit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(50, rawLimit)) : 15;

    const fullOrdered = repo.getDomainDeck(
      slug,
      userId,
      levelFilter,
      pinFirstQuestionId,
      effectiveMaxLevel
    );
    const questions = fullOrdered.slice(0, sessionLimit);
    return {
      domain,
      level: levelFilter ?? null,
      unlockedMaxLevel: effectiveMaxLevel,
      lockedLevels,
      totalPoolCount: fullOrdered.length,
      totalCount: questions.length,
      questions,
    };
  });

  // 6. Daily Sprint (3 curated PublicQuestionCard[] across domains — ZERO modelAnswer!)
  app.get('/api/daily-sprint', async (request) => {
    const userId = extractUserId(request, repo);
    return repo.getDailySprint(userId);
  });

  // 7. Weakness Drill (FSRS due/weakest PublicQuestionCard[] — ZERO modelAnswer!)
  app.get<{ Querystring: { limit?: string } }>('/api/weakness-drill', async (request) => {
    const userId = extractUserId(request, repo);
    const rawLimit = request.query.limit ? Number.parseInt(request.query.limit, 10) : 6;
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(20, rawLimit)) : 6;
    return repo.getWeaknessDrill(userId, limit);
  });

  // 8. Speech-to-Text via Groq Whisper Turbo
  app.post<{
    Querystring: { domainSlug?: string; language?: string };
  }>('/api/stt/transcribe', async (request, reply) => {
    let audioBuffer: Buffer | null = null;
    let filename = 'recording.m4a';
    let mimeType = 'audio/m4a';
    let domainSlug = request.query.domainSlug;
    let language = request.query.language;

    if (request.isMultipart()) {
      const parts = request.parts();
      for await (const part of parts) {
        if (part.type === 'file') {
          audioBuffer = await part.toBuffer();
          filename = part.filename || filename;
          mimeType = part.mimetype || mimeType;
        } else if (part.type === 'field') {
          if (part.fieldname === 'domainSlug' && typeof part.value === 'string') {
            domainSlug = part.value;
          } else if (part.fieldname === 'language' && typeof part.value === 'string') {
            language = part.value;
          }
        }
      }
    } else if (
      request.body &&
      typeof request.body === 'object' &&
      'audioBase64' in request.body &&
      typeof (request.body as Record<string, unknown>).audioBase64 === 'string'
    ) {
      const jsonBody = request.body as {
        audioBase64: string;
        filename?: string;
        mimeType?: string;
        domainSlug?: string;
        language?: string;
      };
      const cleanedB64 = jsonBody.audioBase64.replace(/^data:[^;]+;base64,/, '');
      audioBuffer = Buffer.from(cleanedB64, 'base64');
      if (jsonBody.filename) filename = jsonBody.filename;
      if (jsonBody.mimeType) mimeType = jsonBody.mimeType;
      if (jsonBody.domainSlug) domainSlug = jsonBody.domainSlug;
      if (jsonBody.language) language = jsonBody.language;
    } else {
      // Allow graceful non-multipart probe when GROQ_API_KEY isn't configured
      const env = loadEnv();
      if (!env.hasGroq) {
        return {
          available: false,
          reason: 'GROQ_API_KEY not configured — using on-device/text transcript',
        };
      }
      return reply.status(400).send({
        error: 'Expected multipart/form-data or JSON audioBase64 upload.',
      });
    }

    if (!audioBuffer || audioBuffer.length === 0) {
      return reply.status(400).send({
        error: 'Missing or empty audio file in multipart upload.',
      });
    }

    const sttResult = await transcribeAudioWithGroq({
      audioBuffer,
      filename,
      mimeType,
      domainSlug,
      language,
    });

    return sttResult;
  });

  // 9. Strict Grading Endpoint (ONLY endpoint permitted to return ephemeralModelAnswer!)
  app.post('/api/attempts/grade', async (request, reply) => {
    const parsed = GradeRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Invalid grade request payload',
        details: parsed.error.flatten(),
      });
    }

    const gradeRequest = parsed.data;
    const question = repo.catalog.getQuestionById(gradeRequest.questionId);
    if (!question) {
      return reply.status(404).send({
        error: `Question not found: ${gradeRequest.questionId}`,
      });
    }

    const userId = extractUserId(request, repo);
    const gradeOutput = await gradeAnswerStrict(question, gradeRequest);
    const ephemeralResult = repo.recordGradedAttempt({
      userId,
      question,
      request: gradeRequest,
      gradeOutput,
    });

    return ephemeralResult;
  });

  // 10. Full User Analytics Payload (STRICT ANTI-SPOILER: ZERO modelAnswer!)
  app.get('/api/analytics', async (request) => {
    const userId = extractUserId(request, repo);
    return repo.getUserAnalytics(userId);
  });

  // 11. Weekly League + Mock Interview Role Tracks
  app.get('/api/arena/leaderboard', async (request) => {
    const userId = extractUserId(request, repo);
    return repo.getArenaLeaderboard(userId);
  });

  // 12. Billing, Pricing Plans, Level Unlocks & Viral Referrals
  app.get('/api/billing/status', async (request) => {
    const userId = extractUserId(request, repo);
    return repo.getBillingAndReferralStatus(userId);
  });

  app.post('/api/referrals/invite', async (request, reply) => {
    const parsed = InviteReferralBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Invalid referral invite payload',
        details: parsed.error.flatten(),
      });
    }
    const userId = extractUserId(request, repo);
    return repo.recordReferralInvite(userId, parsed.data?.inviteeEmail);
  });

  app.post('/api/referrals/redeem', async (request, reply) => {
    const parsed = RedeemReferralBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Invalid referral code payload',
        details: parsed.error.flatten(),
      });
    }
    const userId = extractUserId(request, repo);
    const result = repo.redeemReferralCode(userId, parsed.data.code);
    if (!result.ok) {
      return reply.status(result.statusCode).send({ error: result.error });
    }
    return {
      awardedPoints: result.awardedPoints,
      billing: result.billing,
    };
  });

  app.post('/api/billing/unlock-level', async (request, reply) => {
    const userId = extractUserId(request, repo);
    const result = repo.unlockNextLevel(userId);
    if (!result.ok) {
      return reply.status(result.statusCode).send({
        error: result.error,
        requiredPoints: result.requiredPoints,
        currentPoints: result.currentPoints,
        billing: result.billing,
      });
    }
    return {
      unlockedLevel: result.unlockedLevel,
      billing: result.billing,
    };
  });

  app.post('/api/billing/upgrade', async (request, reply) => {
    const parsed = UpgradeBillingBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Invalid billing tier payload',
        details: parsed.error.flatten(),
      });
    }
    const userId = extractUserId(request, repo);
    return repo.upgradeSubscriptionTier(userId, parsed.data.tier);
  });
}
