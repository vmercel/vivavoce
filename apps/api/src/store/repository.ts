import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  ALL_QUESTIONS,
  DOMAINS,
  getDomainBySlug,
  getLessonsByDomain,
  getQuestionById,
  getQuestionsByDomain,
  getRecommendedLessonForQuestion,
  resolveCanonicalTopicRank,
} from '@vivavo/content-sdk';
import {
  computeEloDelta,
  computeReadinessScore,
  computeSpeakingTelemetry,
  computeXpEarned,
  eloToTier,
  orderQuestionsWithSpacedRepetition,
  scheduleNextFsrsReview,
  scoreToRank,
  type BillingAndReferralStatus,
  type DifficultyLevel,
  type DomainDefinition,
  type DomainGenerationJob,
  type DomainProgressSummary,
  type DomainProposal,
  type DomainProposalStatus,
  type EloTier,
  type EphemeralGradeResult,
  type FsrsCardState,
  type GradeRequest,
  type PreviousAttemptRecord,
  type PriorAttemptSummary,
  type ProposedTopic,
  type PublicQuestionCard,
  type RankGrade,
  type ServerQuestion,
  type SpacedRepetitionCandidate,
  type SpeakingTelemetry,
  type SubscriptionTier,
  type UserAnalyticsPayload,
} from '@vivavo/shared';
import { loadEnv } from '../config/env.js';
import type { StrictGradeOutput } from '../grading/strictGrader.js';
import { SupabaseContentCatalog } from './supabaseCatalog.js';

export const DEMO_USER_ID = 'demo-user';
export const DEMO_SESSION_TOKEN = 'vivavo-demo-token';

export const POINTS_PER_INVITE = 250;

export const LEVEL_UNLOCK_COSTS: Record<DifficultyLevel, number> = {
  1: 0,
  2: 250,
  3: 500,
  4: 750,
  5: 1000,
};

export const TIER_MONTHLY_PRICE_USD: Record<SubscriptionTier, number> = {
  free: 0,
  pro: 2,
  team: 5,
};

export const BILLING_PLANS: BillingAndReferralStatus['plans'] = [
  {
    id: 'free',
    name: 'Starter Free',
    priceMonthlyUsd: 0,
    priceYearlyUsd: 0,
    features: [
      'Unlimited Level 1 (Fill-in-the-Blank)',
      'All Illustrated Domain Cheatsheets',
      'Invite friends (+250 pts) to unlock upper levels free',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    priceMonthlyUsd: 2,
    priceYearlyUsd: 18,
    badge: 'MOST POPULAR',
    features: [
      'Unlock ALL Levels (L1–L5 War-Room)',
      'Unlimited Voice Grading',
      'FSRS Weakness Crusher',
      'Timed Mock Interviews',
    ],
  },
  {
    id: 'team',
    name: 'Team',
    priceMonthlyUsd: 5,
    priceYearlyUsd: 48,
    badge: 'CAREER ACCELERATOR',
    features: [
      'Everything in Pro',
      'Custom Domain & JD Packs',
      'Verified Readiness Certificates',
      'Priority Multi-Model Grading',
    ],
  },
];

const REFERRAL_CODE_REGEX = /^VIV-[A-Z0-9]{4,16}$/;

function generateReferralCode(userId: string): string {
  if (userId === DEMO_USER_ID) {
    return 'VIV-ALEX42';
  }
  const digest = crypto.createHash('sha256').update(userId).digest('hex').slice(0, 6).toUpperCase();
  return `VIV-${digest}`;
}

export interface UserPreferences {
  holdToSpeak: boolean;
  showLiveTranscript: boolean;
  autoReadTts: boolean;
  hapticsEnabled: boolean;
  sfxEnabled: boolean;
  theme: 'dark' | 'light' | 'system';
}

export interface UserProfileRecord {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  targetRole: string;
  targetDomains: string[];
  completedLessons: string[];
  targetInterviewDate: string | null;
  dailyGoalMinutes: number;
  totalXp: number;
  accountLevel: number;
  currentStreakDays: number;
  longestStreakDays: number;
  streakFreezes: number;
  lastActiveDate: string | null;
  comboCount: number;
  audioRetentionDays: number;
  subscriptionTier: SubscriptionTier;
  unlockedMaxLevel: DifficultyLevel;
  earnedUnlockedMaxLevel?: DifficultyLevel;
  bonusPoints: number;
  referralCode: string;
  inviteCount: number;
  redeemedReferralCodes: string[];
  preferences: UserPreferences;
  isGuest: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateProfileInput {
  displayName?: string;
  avatarUrl?: string | null;
  targetRole?: string;
  targetDomains?: string[];
  targetInterviewDate?: string | null;
  dailyGoalMinutes?: number;
  audioRetentionDays?: number;
  preferences?: Partial<UserPreferences>;
}

/**
 * Stored attempt record in local JSON store.
 * STRICT ANTI-SPOILER INVARIANT: NEVER includes modelAnswer or rubric!
 */
export interface StoredAttemptRecord {
  attemptId: string;
  userId: string;
  questionId: string;
  domainSlug: string;
  topicSlug: string;
  level: DifficultyLevel;
  attemptNumber: number;
  createdAt: string;
  transcript: string;
  score: number;
  rank: RankGrade;
  passed: boolean;
  integrityViolation: boolean;
  usedHint: boolean;
  withinTimebox: boolean;
  durationSec: number;
  eloDelta: number;
  xpEarned: number;
  redFlagCount: number;
  triggeredRedFlagLabels: string[];
  speakingTelemetry: SpeakingTelemetry;
  audioUrl: string | null;
}

export interface StoredDomainProgress {
  elo: number;
  updatedAt: string;
}

interface SessionRecord {
  token: string;
  userId: string;
  isGuest: boolean;
  createdAt: string;
}

interface LocalDatabaseSchema {
  version: number;
  users: Record<string, UserProfileRecord>;
  sessions: Record<string, SessionRecord>;
  attempts: StoredAttemptRecord[];
  domainProgress: Record<string, StoredDomainProgress>; // key: `${userId}:${domainSlug}`
  fsrsMemory: Record<string, FsrsCardState>; // key: `${userId}:${questionId}`
  domainProposals?: DomainProposal[];
  generationJobs?: DomainGenerationJob[];
}

export interface DomainCatalogItem extends DomainDefinition {
  questionCount: number;
  levelCounts: Record<DifficultyLevel, number>;
  lessonCount: number;
  lessonCompleted: boolean;
  progress: DomainProgressSummary;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  displayName: string;
  targetRole: string;
  elo: number;
  tier: EloTier;
  weeklyXp: number;
  sRankCount: number;
  isCurrentUser: boolean;
}

export interface MockInterviewTrack {
  id: string;
  title: string;
  levelLabel: string;
  durationMinutes: number;
  domains: string[];
  questionIds: string[];
  description: string;
}

export interface ArenaLeaderboardPayload {
  leagueName: string;
  weekEndsAt: string;
  standings: LeaderboardEntry[];
  mockInterviewTracks: MockInterviewTrack[];
}

const DEFAULT_PREFERENCES: UserPreferences = {
  holdToSpeak: false,
  showLiveTranscript: true,
  autoReadTts: true,
  hapticsEnabled: true,
  sfxEnabled: true,
  theme: 'dark',
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isoDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function daysAgoDate(daysAgo: number, hoursOffset = 0): Date {
  const d = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000 - hoursOffset * 60 * 60 * 1000);
  return d;
}

function xpToAccountLevel(totalXp: number): number {
  return Math.max(1, Math.floor(totalXp / 250) + 1);
}

function buildSeededDomainProposals(): DomainProposal[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'prop-system-design',
      proposedName: 'System Design & Distributed Systems',
      suggestedSlug: 'system-design',
      tagline: 'Consensus, sharding, consistent hashing, backpressure, and multi-region failover under Staff-level scrutiny.',
      targetRole: 'Staff Backend & Platform Engineer',
      rationale: 'Every senior/staff loop tests distributed storage, caching invalidation, and tail-latency incident triage.',
      accentHex: '#38BDF8',
      secondaryHex: '#6366F1',
      iconName: 'server',
      proposedByUserId: DEMO_USER_ID,
      proposedByName: 'Alex Rivera',
      upvotes: 42,
      status: 'pending',
      refinedCurriculum: [],
      sttGlossary: ['consistent hashing', 'Raft', 'quorum', 'backpressure', 'circuit breaker', 'idempotency', 'CAP theorem', 'sharding'],
      adminNotes: '',
      createdAt: daysAgoDate(3).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'prop-kubernetes-cloud',
      proposedName: 'Kubernetes & Cloud-Native Reliability',
      suggestedSlug: 'kubernetes-sre',
      tagline: 'Pod scheduling, CNI networking, CrashLoopBackOff forensics, HPA/KEDA autoscaling, and zero-downtime rollouts.',
      targetRole: 'Site Reliability & Platform Engineer',
      rationale: 'Need hands-on kubectl trace reading, OOMKilled diagnostics, and production ingress failure drills.',
      accentHex: '#3B82F6',
      secondaryHex: '#06E5C3',
      iconName: 'layers',
      proposedByUserId: 'peer-priya',
      proposedByName: 'Priya Nair',
      upvotes: 29,
      status: 'refining',
      refinedCurriculum: [],
      sttGlossary: ['Kubernetes', 'CrashLoopBackOff', 'OOMKilled', 'etcd', 'HPA', 'KEDA', 'PodDisruptionBudget', 'CNI'],
      adminNotes: 'High learner demand — ready for 15-topic L1-L5 curriculum refinement.',
      createdAt: daysAgoDate(2).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'prop-rust-systems',
      proposedName: 'Rust Systems & Concurrency',
      suggestedSlug: 'rust-systems',
      tagline: 'Ownership, borrow checker lifetimes, Pin/Unpin async internals, lock-free atomics, and zero-copy FFI.',
      targetRole: 'Systems & Infrastructure Engineer',
      rationale: 'Hardest language concepts to articulate aloud clearly without hand-waving lifetimes and Send/Sync bounds.',
      accentHex: '#F97316',
      secondaryHex: '#EF4444',
      iconName: 'cpu',
      proposedByUserId: 'peer-marcus',
      proposedByName: 'Marcus Chen',
      upvotes: 18,
      status: 'pending',
      refinedCurriculum: [],
      sttGlossary: ['borrow checker', 'lifetimes', 'Send', 'Sync', 'Tokio', 'Arc', 'Mutex', 'zero-copy'],
      adminNotes: '',
      createdAt: daysAgoDate(1).toISOString(),
      updatedAt: nowIso,
    },
  ];
}

function buildSeededDatabase(): LocalDatabaseSchema {
  const now = new Date();
  const todayIso = isoDateOnly(now);

  const demoUser: UserProfileRecord = {
    id: DEMO_USER_ID,
    email: 'alex.rivera@vivavo.dev',
    displayName: 'Alex Rivera',
    avatarUrl: null,
    targetRole: 'Senior ML & GenAI Engineer',
    targetDomains: ['python', 'ml', 'genai'],
    completedLessons: [],
    targetInterviewDate: isoDateOnly(new Date(now.getTime() + 28 * 24 * 60 * 60 * 1000)),
    dailyGoalMinutes: 15,
    totalXp: 420,
    accountLevel: xpToAccountLevel(420),
    currentStreakDays: 4,
    longestStreakDays: 7,
    streakFreezes: 2,
    lastActiveDate: todayIso,
    comboCount: 1,
    audioRetentionDays: 30,
    subscriptionTier: 'free',
    unlockedMaxLevel: 1,
    earnedUnlockedMaxLevel: 1,
    bonusPoints: 150,
    referralCode: 'VIV-ALEX42',
    inviteCount: 0,
    redeemedReferralCodes: [],
    preferences: { ...DEFAULT_PREFERENCES },
    isGuest: true,
    createdAt: daysAgoDate(10).toISOString(),
    updatedAt: now.toISOString(),
  };

  const pythonQ = getQuestionsByDomain('python', 1)[0] ?? getQuestionsByDomain('python')[0];
  const genaiQ = getQuestionsByDomain('genai', 1)[0] ?? getQuestionsByDomain('genai')[0];
  const mlQ = getQuestionsByDomain('ml', 1)[0] ?? getQuestionsByDomain('ml')[0];

  const attempts: StoredAttemptRecord[] = [];
  const domainProgress: Record<string, StoredDomainProgress> = {};
  const fsrsMemory: Record<string, FsrsCardState> = {};

  for (const domain of DOMAINS) {
    domainProgress[`${DEMO_USER_ID}:${domain.slug}`] = {
      elo: 1000,
      updatedAt: daysAgoDate(3).toISOString(),
    };
  }

  // Seed Attempt 1: 68% (C) on first Python L1 question
  if (pythonQ) {
    const transcript =
      'The bug happens because the default parameter is shared across function calls, so appending mutates the same object. You should change the default to None and create a fresh object inside the function.';
    const durationSec = 34;
    const createdAt = daysAgoDate(2, 3).toISOString();
    attempts.push({
      attemptId: 'seed-attempt-python-1',
      userId: DEMO_USER_ID,
      questionId: pythonQ.id,
      domainSlug: pythonQ.domainSlug,
      topicSlug: pythonQ.topicSlug,
      level: pythonQ.level,
      attemptNumber: 1,
      createdAt,
      transcript,
      score: 68,
      rank: 'C',
      passed: false,
      integrityViolation: false,
      usedHint: false,
      withinTimebox: true,
      durationSec,
      eloDelta: -4,
      xpEarned: 45,
      redFlagCount: 0,
      triggeredRedFlagLabels: [],
      speakingTelemetry: computeSpeakingTelemetry(transcript, durationSec),
      audioUrl: null,
    });
    domainProgress[`${DEMO_USER_ID}:${pythonQ.domainSlug}`] = {
      elo: 1042,
      updatedAt: createdAt,
    };
    fsrsMemory[`${DEMO_USER_ID}:${pythonQ.id}`] = {
      stabilityDays: 1.0,
      difficulty: 5.4,
      lapses: 0,
      dueAtIso: daysAgoDate(0, 4).toISOString(), // Due now for Weakness Drill
    };
  }

  // Seed Attempt 2: 74% (B) on first GenAI L1 question
  if (genaiQ) {
    const transcript =
      'After checking the hint, the key fix is to ground retrieval with tighter chunking and semantic similarity plus reranking before passing context into the prompt window, though I did not specify exact latency trade-offs.';
    const durationSec = 41;
    const createdAt = daysAgoDate(1, 2).toISOString();
    attempts.push({
      attemptId: 'seed-attempt-genai-1',
      userId: DEMO_USER_ID,
      questionId: genaiQ.id,
      domainSlug: genaiQ.domainSlug,
      topicSlug: genaiQ.topicSlug,
      level: genaiQ.level,
      attemptNumber: 1,
      createdAt,
      transcript,
      score: 74,
      rank: 'B',
      passed: false,
      integrityViolation: false,
      usedHint: true,
      withinTimebox: true,
      durationSec,
      eloDelta: -2,
      xpEarned: 58,
      redFlagCount: 0,
      triggeredRedFlagLabels: [],
      speakingTelemetry: computeSpeakingTelemetry(transcript, durationSec),
      audioUrl: null,
    });
    domainProgress[`${DEMO_USER_ID}:${genaiQ.domainSlug}`] = {
      elo: 1085,
      updatedAt: createdAt,
    };
    fsrsMemory[`${DEMO_USER_ID}:${genaiQ.id}`] = {
      stabilityDays: 1.5,
      difficulty: 5.2,
      lapses: 0,
      dueAtIso: new Date(now.getTime() + 12 * 60 * 60 * 1000).toISOString(),
    };
  }

  // Seed Attempt 3: 45% (D) Red-Flag attempt on first ML L1 question
  if (mlQ) {
    const firstRedFlagLabel =
      mlQ.rubric.redFlags[0]?.label ?? 'Critical training/validation methodology leakage';
    const transcript =
      'Um I would basically normalize and scale the entire dataset up front before splitting into train and test so all features share the same distribution, and then optimize raw accuracy.';
    const durationSec = 28;
    const createdAt = daysAgoDate(0, 6).toISOString();
    attempts.push({
      attemptId: 'seed-attempt-ml-1',
      userId: DEMO_USER_ID,
      questionId: mlQ.id,
      domainSlug: mlQ.domainSlug,
      topicSlug: mlQ.topicSlug,
      level: mlQ.level,
      attemptNumber: 1,
      createdAt,
      transcript,
      score: 45,
      rank: 'D',
      passed: false,
      integrityViolation: false,
      usedHint: false,
      withinTimebox: true,
      durationSec,
      eloDelta: -12,
      xpEarned: 24,
      redFlagCount: 1,
      triggeredRedFlagLabels: [firstRedFlagLabel],
      speakingTelemetry: computeSpeakingTelemetry(transcript, durationSec),
      audioUrl: null,
    });
    domainProgress[`${DEMO_USER_ID}:${mlQ.domainSlug}`] = {
      elo: 968,
      updatedAt: createdAt,
    };
    fsrsMemory[`${DEMO_USER_ID}:${mlQ.id}`] = {
      stabilityDays: 0.5,
      difficulty: 6.2,
      lapses: 1,
      dueAtIso: daysAgoDate(0, 1).toISOString(), // Due now for Weakness Drill
    };
  }

  return {
    version: 1,
    users: {
      [DEMO_USER_ID]: demoUser,
    },
    sessions: {
      [DEMO_SESSION_TOKEN]: {
        token: DEMO_SESSION_TOKEN,
        userId: DEMO_USER_ID,
        isGuest: true,
        createdAt: demoUser.createdAt,
      },
    },
    attempts,
    domainProgress,
    fsrsMemory,
    domainProposals: buildSeededDomainProposals(),
    generationJobs: [],
  };
}

export interface RepositoryOptions {
  dbPath?: string;
  persistToDisk?: boolean;
}

export class VivavoRepository {
  private db: LocalDatabaseSchema;
  private readonly dbPath: string;
  private readonly persistToDisk: boolean;
  private readonly supabase: SupabaseClient | null;
  public readonly catalog: SupabaseContentCatalog;
  private supabaseSyncTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(options: RepositoryOptions = {}) {
    const env = loadEnv();
    this.dbPath = options.dbPath ?? env.localDbPath;
    this.persistToDisk = options.persistToDisk ?? true;
    this.supabase =
      env.supabaseUrl && env.supabaseServiceRoleKey
        ? createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
            auth: { autoRefreshToken: false, persistSession: false },
          })
        : null;
    this.catalog = new SupabaseContentCatalog(
      env.supabaseUrl,
      env.supabaseServiceRoleKey
    );

    this.db = this.loadOrInitialize();
  }

  public getContentSource(): 'supabase-postgres' | 'bundled-fallback' {
    return this.catalog.getSource();
  }

  public async reloadCatalog() {
    return this.catalog.reloadFromSupabase();
  }

  /**
   * Hydrates the live catalog (domains, topics, lessons, questions, protected solutions)
   * AND user state (profiles, attempts, Elo, FSRS) directly from real Supabase PostgreSQL.
   */
  public async hydrateFromSupabase(): Promise<void> {
    await this.catalog.reloadFromSupabase();
    if (!this.supabase) return;

    try {
      const [profilesRes, attemptsRes, progressRes, fsrsRes] = await Promise.all([
        this.supabase.from('vivavo_state_profiles').select('*'),
        this.supabase
          .from('vivavo_state_attempts')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(2000),
        this.supabase.from('vivavo_state_domain_progress').select('*'),
        this.supabase.from('vivavo_state_fsrs').select('*'),
      ]);

      if (profilesRes.data && profilesRes.data.length > 0) {
        for (const row of profilesRes.data as Array<Record<string, unknown>>) {
          const id = String(row.user_id);
          const profile: UserProfileRecord = {
            id,
            email: String(row.email ?? `${id}@vivavo.dev`),
            displayName: String(row.display_name ?? 'Engineer'),
            avatarUrl: (row.avatar_url as string | null) ?? null,
            targetRole: String(row.target_role ?? 'Senior ML & GenAI Engineer'),
            targetDomains: Array.isArray(row.target_domains)
              ? (row.target_domains as string[])
              : ['python', 'ml', 'genai'],
            completedLessons: Array.isArray(row.completed_lessons)
              ? (row.completed_lessons as string[])
              : [],
            targetInterviewDate: (row.target_interview_date as string | null) ?? null,
            dailyGoalMinutes: Number(row.daily_goal_minutes ?? 15),
            totalXp: Number(row.total_xp ?? 0),
            accountLevel: Number(row.account_level ?? 1),
            currentStreakDays: Number(row.current_streak_days ?? 0),
            longestStreakDays: Number(row.longest_streak_days ?? 0),
            streakFreezes: Number(row.streak_freezes ?? 1),
            lastActiveDate: (row.last_active_date as string | null) ?? null,
            comboCount: Number(row.combo_count ?? 0),
            audioRetentionDays: Number(row.audio_retention_days ?? 30),
            subscriptionTier: (row.subscription_tier as SubscriptionTier) ?? 'free',
            unlockedMaxLevel: (Number(row.unlocked_max_level ?? 1) as DifficultyLevel),
            earnedUnlockedMaxLevel: (Number(row.earned_unlocked_max_level ?? 1) as DifficultyLevel),
            bonusPoints: Number(row.bonus_points ?? 0),
            referralCode: String(row.referral_code ?? generateReferralCode(id)),
            inviteCount: Number(row.invite_count ?? 0),
            redeemedReferralCodes: Array.isArray(row.redeemed_referral_codes)
              ? (row.redeemed_referral_codes as string[])
              : [],
            preferences: {
              ...DEFAULT_PREFERENCES,
              ...((row.preferences_json as Partial<UserPreferences>) ?? {}),
            },
            isGuest: Boolean(row.is_guest ?? true),
            createdAt: String(row.created_at ?? new Date().toISOString()),
            updatedAt: String(row.updated_at ?? new Date().toISOString()),
          };
          this.hydrateUserDefaults(profile);
          this.db.users[id] = profile;
        }
      }

      if (attemptsRes.data && attemptsRes.data.length > 0) {
        const seen = new Set<string>();
        const merged: StoredAttemptRecord[] = [];
        for (const row of attemptsRes.data as Array<Record<string, unknown>>) {
          const attemptId = String(row.attempt_id);
          if (seen.has(attemptId)) continue;
          seen.add(attemptId);
          merged.push({
            attemptId,
            userId: String(row.user_id),
            questionId: String(row.question_id),
            domainSlug: String(row.domain_slug),
            topicSlug: String(row.topic_slug),
            level: Number(row.level ?? 1) as DifficultyLevel,
            attemptNumber: Number(row.attempt_number ?? 1),
            createdAt: String(row.created_at ?? new Date().toISOString()),
            transcript: String(row.transcript ?? ''),
            score: Number(row.score ?? 0),
            rank: (row.rank as RankGrade) ?? 'F',
            passed: Boolean(row.passed),
            integrityViolation: Boolean(row.integrity_violation),
            usedHint: Boolean(row.used_hint),
            withinTimebox: Boolean(row.within_timebox ?? true),
            durationSec: Number(row.duration_sec ?? 0),
            eloDelta: Number(row.elo_delta ?? 0),
            xpEarned: Number(row.xp_earned ?? 0),
            redFlagCount: Number(row.red_flag_count ?? 0),
            triggeredRedFlagLabels: Array.isArray(row.triggered_red_flag_labels)
              ? (row.triggered_red_flag_labels as string[])
              : [],
            speakingTelemetry: (row.speaking_telemetry_json as SpeakingTelemetry) ?? {
              wordCount: 0,
              durationSec: 0,
              wpm: 0,
              fillerCount: 0,
              fillerRatePct: 0,
            },
            audioUrl: (row.audio_url as string | null) ?? null,
          });
        }
        this.db.attempts = merged;
      }

      if (progressRes.data && progressRes.data.length > 0) {
        for (const row of progressRes.data as Array<Record<string, unknown>>) {
          const key = `${row.user_id}:${row.domain_slug}`;
          this.db.domainProgress[key] = {
            elo: Number(row.elo ?? 1000),
            updatedAt: String(row.updated_at ?? new Date().toISOString()),
          };
        }
      }

      if (fsrsRes.data && fsrsRes.data.length > 0) {
        for (const row of fsrsRes.data as Array<Record<string, unknown>>) {
          const key = `${row.user_id}:${row.question_id}`;
          this.db.fsrsMemory[key] = {
            stabilityDays: Number(row.stability_days ?? 1),
            difficulty: Number(row.difficulty ?? 5),
            lapses: Number(row.lapses ?? 0),
            dueAtIso: String(row.due_at_iso ?? new Date().toISOString()),
          };
        }
      }

      // If Supabase state tables are brand new, push initial seeded demo state once
      if (!profilesRes.data || profilesRes.data.length === 0) {
        void this.persistStateToSupabase();
      }
    } catch {
      // Non-fatal: keep running cleanly
    }
  }

  private async persistStateToSupabase(): Promise<void> {
    if (!this.supabase) return;
    try {
      const profileRows = Object.values(this.db.users).map((u) => ({
        user_id: u.id,
        email: u.email,
        display_name: u.displayName,
        avatar_url: u.avatarUrl,
        target_role: u.targetRole,
        target_domains: u.targetDomains,
        target_interview_date: u.targetInterviewDate,
        daily_goal_minutes: u.dailyGoalMinutes,
        total_xp: u.totalXp,
        account_level: u.accountLevel,
        current_streak_days: u.currentStreakDays,
        longest_streak_days: u.longestStreakDays,
        streak_freezes: u.streakFreezes,
        last_active_date: u.lastActiveDate,
        combo_count: u.comboCount,
        audio_retention_days: u.audioRetentionDays,
        preferences_json: u.preferences,
        completed_lessons: u.completedLessons,
        subscription_tier: u.subscriptionTier,
        unlocked_max_level: u.unlockedMaxLevel,
        earned_unlocked_max_level: u.earnedUnlockedMaxLevel,
        bonus_points: u.bonusPoints,
        referral_code: u.referralCode,
        invite_count: u.inviteCount,
        redeemed_referral_codes: u.redeemedReferralCodes,
        is_guest: u.isGuest,
        updated_at: u.updatedAt,
      }));
      if (profileRows.length > 0) {
        await this.supabase
          .from('vivavo_state_profiles')
          .upsert(profileRows, { onConflict: 'user_id' });
      }

      const attemptRows = this.db.attempts.slice(0, 200).map((a) => ({
        attempt_id: a.attemptId,
        user_id: a.userId,
        question_id: a.questionId,
        domain_slug: a.domainSlug,
        topic_slug: a.topicSlug,
        level: a.level,
        attempt_number: a.attemptNumber,
        transcript: a.transcript,
        score: a.score,
        rank: a.rank,
        passed: a.passed,
        integrity_violation: a.integrityViolation,
        used_hint: a.usedHint,
        within_timebox: a.withinTimebox,
        duration_sec: a.durationSec,
        elo_delta: a.eloDelta,
        xp_earned: a.xpEarned,
        red_flag_count: a.redFlagCount,
        triggered_red_flag_labels: a.triggeredRedFlagLabels,
        speaking_telemetry_json: a.speakingTelemetry,
        audio_url: a.audioUrl,
        created_at: a.createdAt,
      }));
      if (attemptRows.length > 0) {
        await this.supabase
          .from('vivavo_state_attempts')
          .upsert(attemptRows, { onConflict: 'attempt_id' });
      }

      const progressRows = Object.entries(this.db.domainProgress).map(([k, v]) => {
        const [user_id, domain_slug] = k.split(':');
        return { user_id, domain_slug, elo: v.elo, updated_at: v.updatedAt };
      });
      if (progressRows.length > 0) {
        await this.supabase
          .from('vivavo_state_domain_progress')
          .upsert(progressRows, { onConflict: 'user_id,domain_slug' });
      }

      const fsrsRows = Object.entries(this.db.fsrsMemory).map(([k, v]) => {
        const idx = k.indexOf(':');
        return {
          user_id: k.slice(0, idx),
          question_id: k.slice(idx + 1),
          stability_days: v.stabilityDays,
          difficulty: v.difficulty,
          lapses: v.lapses,
          due_at_iso: v.dueAtIso,
        };
      });
      if (fsrsRows.length > 0) {
        await this.supabase
          .from('vivavo_state_fsrs')
          .upsert(fsrsRows, { onConflict: 'user_id,question_id' });
      }
    } catch {
      // Non-fatal async sync
    }
  }

  private hydrateUserDefaults(user: UserProfileRecord): void {
    if (!Array.isArray(user.completedLessons)) {
      user.completedLessons = [];
    }
    if (
      user.subscriptionTier !== 'free' &&
      user.subscriptionTier !== 'pro' &&
      user.subscriptionTier !== 'team'
    ) {
      user.subscriptionTier = 'free';
    }
    if (
      typeof user.unlockedMaxLevel !== 'number' ||
      user.unlockedMaxLevel < 1 ||
      user.unlockedMaxLevel > 5
    ) {
      user.unlockedMaxLevel = user.subscriptionTier === 'free' ? 1 : 5;
    }
    if (
      typeof user.earnedUnlockedMaxLevel !== 'number' ||
      user.earnedUnlockedMaxLevel < 1 ||
      user.earnedUnlockedMaxLevel > 5
    ) {
      user.earnedUnlockedMaxLevel =
        user.subscriptionTier === 'free' ? user.unlockedMaxLevel : 1;
    }
    if (
      typeof user.bonusPoints !== 'number' ||
      !Number.isFinite(user.bonusPoints) ||
      user.bonusPoints < 0
    ) {
      user.bonusPoints = user.id === DEMO_USER_ID ? 150 : 0;
    }
    if (typeof user.referralCode !== 'string' || user.referralCode.trim().length === 0) {
      user.referralCode = generateReferralCode(user.id);
    }
    if (
      typeof user.inviteCount !== 'number' ||
      !Number.isFinite(user.inviteCount) ||
      user.inviteCount < 0
    ) {
      user.inviteCount = 0;
    }
    if (!Array.isArray(user.redeemedReferralCodes)) {
      user.redeemedReferralCodes = [];
    }
  }

  private loadOrInitialize(): LocalDatabaseSchema {
    if (this.persistToDisk && fs.existsSync(this.dbPath)) {
      try {
        const raw = fs.readFileSync(this.dbPath, 'utf-8');
        const parsed = JSON.parse(raw) as LocalDatabaseSchema;
        if (parsed && typeof parsed === 'object' && parsed.users && Array.isArray(parsed.attempts)) {
          // Safely hydrate new profile fields for existing local DB files
          for (const existingUser of Object.values(parsed.users)) {
            this.hydrateUserDefaults(existingUser);
          }
          // Ensure demo user is always available
          if (!parsed.users[DEMO_USER_ID]) {
            const seeded = buildSeededDatabase();
            parsed.users[DEMO_USER_ID] = seeded.users[DEMO_USER_ID]!;
            parsed.sessions[DEMO_SESSION_TOKEN] = seeded.sessions[DEMO_SESSION_TOKEN]!;
          }
          if (!Array.isArray(parsed.domainProposals)) {
            parsed.domainProposals = buildSeededDomainProposals();
          }
          if (!Array.isArray(parsed.generationJobs)) {
            parsed.generationJobs = [];
          }
          return parsed;
        }
      } catch {
        // Corrupted local DB file; re-seed cleanly
      }
    }

    const fresh = buildSeededDatabase();
    this.db = fresh;
    this.save();
    return fresh;
  }

  private save(): void {
    if (this.supabase) {
      if (this.supabaseSyncTimer) clearTimeout(this.supabaseSyncTimer);
      this.supabaseSyncTimer = setTimeout(() => {
        void this.persistStateToSupabase();
      }, 250);
    }
    if (!this.persistToDisk) return;
    try {
      fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
      fs.writeFileSync(this.dbPath, JSON.stringify(this.db, null, 2), 'utf-8');
    } catch {
      // Avoid crashing API on transient local FS errors
    }
  }

  public getSupabaseClient(): SupabaseClient | null {
    return this.supabase;
  }

  public ensureUser(userId: string): UserProfileRecord {
    const existing = this.db.users[userId];
    if (existing) {
      this.hydrateUserDefaults(existing);
      return existing;
    }

    if (userId === DEMO_USER_ID) {
      const seeded = buildSeededDatabase();
      this.db.users[DEMO_USER_ID] = seeded.users[DEMO_USER_ID]!;
      this.save();
      return this.db.users[DEMO_USER_ID]!;
    }

    const nowIso = new Date().toISOString();
    const created: UserProfileRecord = {
      id: userId,
      email: `${userId}@guest.vivavo.dev`,
      displayName: 'Guest Engineer',
      avatarUrl: null,
      targetRole: 'ML Engineer',
      targetDomains: ['python', 'ml', 'genai'],
      completedLessons: [],
      targetInterviewDate: null,
      dailyGoalMinutes: 15,
      totalXp: 0,
      accountLevel: 1,
      currentStreakDays: 0,
      longestStreakDays: 0,
      streakFreezes: 1,
      lastActiveDate: null,
      comboCount: 0,
      audioRetentionDays: 30,
      subscriptionTier: 'free',
      unlockedMaxLevel: 1,
      earnedUnlockedMaxLevel: 1,
      bonusPoints: 0,
      referralCode: generateReferralCode(userId),
      inviteCount: 0,
      redeemedReferralCodes: [],
      preferences: { ...DEFAULT_PREFERENCES },
      isGuest: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.db.users[userId] = created;
    for (const domain of DOMAINS) {
      this.db.domainProgress[`${userId}:${domain.slug}`] = {
        elo: 1000,
        updatedAt: nowIso,
      };
    }
    this.save();
    return created;
  }

  public resolveUserIdFromToken(token?: string | null, explicitUserId?: string | null): string {
    if (token) {
      const session = this.db.sessions[token];
      if (session && this.db.users[session.userId]) {
        return session.userId;
      }
      if (this.db.users[token]) {
        return token;
      }
    }
    if (explicitUserId && explicitUserId.trim().length > 0) {
      this.ensureUser(explicitUserId.trim());
      return explicitUserId.trim();
    }
    this.ensureUser(DEMO_USER_ID);
    return DEMO_USER_ID;
  }

  public createGuestSession(options?: { fresh?: boolean; displayName?: string }): {
    token: string;
    user: UserProfileRecord;
  } {
    if (!options?.fresh) {
      const demoUser = this.ensureUser(DEMO_USER_ID);
      this.db.sessions[DEMO_SESSION_TOKEN] = {
        token: DEMO_SESSION_TOKEN,
        userId: DEMO_USER_ID,
        isGuest: true,
        createdAt: new Date().toISOString(),
      };
      this.save();
      return { token: DEMO_SESSION_TOKEN, user: demoUser };
    }

    const userId = `guest-${crypto.randomUUID().slice(0, 8)}`;
    const user = this.ensureUser(userId);
    if (options.displayName) {
      user.displayName = options.displayName;
    }
    const token = `vivavo-guest-${crypto.randomUUID()}`;
    this.db.sessions[token] = {
      token,
      userId,
      isGuest: true,
      createdAt: new Date().toISOString(),
    };
    this.save();
    return { token, user };
  }

  public findUserByEmail(email: string): UserProfileRecord | undefined {
    const normalized = email.trim().toLowerCase();
    return Object.values(this.db.users).find(
      (u) => !u.isGuest && u.email.toLowerCase() === normalized
    );
  }

  /**
   * Creates or signs into a confirmed email account AFTER 6-digit OTP verification succeeds.
   * When Supabase is configured, creates a real confirmed `auth.users` account via Admin API.
   */
  public async completeVerifiedEmailSignup(params: {
    email: string;
    password?: string;
    displayName?: string;
    referralCode?: string;
  }): Promise<{
    token: string;
    user: UserProfileRecord;
    isNewUser: boolean;
    referralAwarded: boolean;
    provider: 'supabase-otp' | 'local-otp';
  }> {
    const normalizedEmail = params.email.trim().toLowerCase();
    const fallbackName = params.displayName?.trim() || normalizedEmail.split('@')[0] || 'Engineer';
    const existing = this.findUserByEmail(normalizedEmail);
    const isNewUser = !existing;
    let userId: string | null = existing?.id ?? null;
    let provider: 'supabase-otp' | 'local-otp' = 'local-otp';
    let accessToken: string | null = null;

    if (this.supabase && isNewUser) {
      try {
        const { data: created, error: createErr } = await this.supabase.auth.admin.createUser({
          email: normalizedEmail,
          password: params.password || crypto.randomBytes(18).toString('hex'),
          email_confirm: true,
          user_metadata: { display_name: fallbackName },
        });
        if (!createErr && created.user) {
          userId = created.user.id;
          provider = 'supabase-otp';
          if (params.password) {
            const signInRes = await this.supabase.auth.signInWithPassword({
              email: normalizedEmail,
              password: params.password,
            });
            if (!signInRes.error && signInRes.data.session) {
              accessToken = signInRes.data.session.access_token;
            }
          }
        }
      } catch {
        // Non-fatal; fall back cleanly to local verified user id
      }
    } else if (this.supabase && existing) {
      provider = 'supabase-otp';
    }

    const finalUserId =
      userId ??
      `user-${crypto.createHash('sha256').update(normalizedEmail).digest('hex').slice(0, 12)}`;

    const user = this.ensureUser(finalUserId);
    user.email = normalizedEmail;
    user.displayName = params.displayName?.trim() || user.displayName || fallbackName;
    user.isGuest = false;
    user.updatedAt = new Date().toISOString();

    let referralAwarded = false;
    if (isNewUser && params.referralCode && params.referralCode.trim().length > 0) {
      const redeemRes = this.redeemReferralCode(user.id, params.referralCode);
      if (redeemRes.ok) {
        referralAwarded = true;
      }
    }

    const token = accessToken ?? `vivavo-otp-${crypto.randomUUID()}`;
    this.db.sessions[token] = {
      token,
      userId: user.id,
      isGuest: false,
      createdAt: new Date().toISOString(),
    };
    this.save();

    return {
      token,
      user,
      isNewUser,
      referralAwarded,
      provider,
    };
  }

  public async login(params: { email: string; password?: string; displayName?: string }): Promise<{
    token: string;
    user: UserProfileRecord;
    provider: 'supabase' | 'local';
  }> {
    const normalizedEmail = params.email.trim().toLowerCase();

    // Try real Supabase auth if configured and password is supplied
    if (this.supabase && params.password) {
      try {
        const { data, error } = await this.supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password: params.password,
        });
        if (!error && data.user && data.session) {
          const user = this.ensureUser(data.user.id);
          user.email = data.user.email ?? normalizedEmail;
          user.isGuest = false;
          if (params.displayName) user.displayName = params.displayName;
          user.updatedAt = new Date().toISOString();

          const token = data.session.access_token;
          this.db.sessions[token] = {
            token,
            userId: user.id,
            isGuest: false,
            createdAt: new Date().toISOString(),
          };
          this.save();
          return { token, user, provider: 'supabase' };
        }
      } catch {
        // Fall through cleanly to local auth
      }
    }

    // Local auth mode: match existing user by email or create a new local user
    const existing = Object.values(this.db.users).find(
      (u) => u.email.toLowerCase() === normalizedEmail
    );
    let user: UserProfileRecord;
    if (existing) {
      user = existing;
      user.isGuest = false;
      if (params.displayName) user.displayName = params.displayName;
      user.updatedAt = new Date().toISOString();
    } else {
      const userId = `user-${crypto.createHash('sha256').update(normalizedEmail).digest('hex').slice(0, 12)}`;
      user = this.ensureUser(userId);
      user.email = normalizedEmail;
      user.displayName = params.displayName ?? normalizedEmail.split('@')[0] ?? 'Engineer';
      user.isGuest = false;
      user.updatedAt = new Date().toISOString();
    }

    const token = `vivavo-local-${crypto.randomUUID()}`;
    this.db.sessions[token] = {
      token,
      userId: user.id,
      isGuest: false,
      createdAt: new Date().toISOString(),
    };
    this.save();
    return { token, user, provider: 'local' };
  }

  public getUserProfile(userId: string): UserProfileRecord {
    return this.ensureUser(userId);
  }

  public updateUserProfile(userId: string, patch: UpdateProfileInput): UserProfileRecord {
    const user = this.ensureUser(userId);
    if (patch.displayName !== undefined) user.displayName = patch.displayName;
    if (patch.avatarUrl !== undefined) user.avatarUrl = patch.avatarUrl;
    if (patch.targetRole !== undefined) user.targetRole = patch.targetRole;
    if (patch.targetDomains !== undefined) user.targetDomains = patch.targetDomains;
    if (patch.targetInterviewDate !== undefined) user.targetInterviewDate = patch.targetInterviewDate;
    if (patch.dailyGoalMinutes !== undefined) user.dailyGoalMinutes = patch.dailyGoalMinutes;
    if (patch.audioRetentionDays !== undefined) user.audioRetentionDays = patch.audioRetentionDays;
    if (patch.preferences) {
      user.preferences = { ...user.preferences, ...patch.preferences };
    }
    user.updatedAt = new Date().toISOString();
    this.save();
    return user;
  }

  public deleteUser(userId: string): { deleted: boolean; resetDemo: boolean } {
    this.db.attempts = this.db.attempts.filter((a) => a.userId !== userId);
    for (const key of Object.keys(this.db.domainProgress)) {
      if (key.startsWith(`${userId}:`)) delete this.db.domainProgress[key];
    }
    for (const key of Object.keys(this.db.fsrsMemory)) {
      if (key.startsWith(`${userId}:`)) delete this.db.fsrsMemory[key];
    }

    if (userId === DEMO_USER_ID) {
      const fresh = buildSeededDatabase();
      this.db.users[DEMO_USER_ID] = {
        ...fresh.users[DEMO_USER_ID]!,
        completedLessons: [],
        totalXp: 0,
        accountLevel: 1,
        currentStreakDays: 0,
        longestStreakDays: 0,
        comboCount: 0,
      };
      for (const domain of DOMAINS) {
        this.db.domainProgress[`${DEMO_USER_ID}:${domain.slug}`] = {
          elo: 1000,
          updatedAt: new Date().toISOString(),
        };
      }
      this.save();
      return { deleted: true, resetDemo: true };
    }

    delete this.db.users[userId];
    for (const [token, session] of Object.entries(this.db.sessions)) {
      if (session.userId === userId) delete this.db.sessions[token];
    }
    this.save();
    return { deleted: true, resetDemo: false };
  }

  private toPreviousAttemptRecord(a: StoredAttemptRecord): PreviousAttemptRecord {
    // STRICT ANTI-SPOILER: explicitly pick ONLY safe attempt telemetry fields
    return {
      attemptId: a.attemptId,
      questionId: a.questionId,
      attemptNumber: a.attemptNumber,
      createdAt: a.createdAt,
      transcript: a.transcript,
      score: a.score,
      rank: a.rank,
      passed: a.passed,
      usedHint: a.usedHint,
      durationSec: a.durationSec,
      redFlagCount: a.redFlagCount,
      speakingTelemetry: a.speakingTelemetry,
      audioUrl: a.audioUrl,
    };
  }

  public getPriorAttemptSummary(questionId: string, userId: string): PriorAttemptSummary {
    const userAttempts = this.db.attempts
      .filter((a) => a.userId === userId && a.questionId === questionId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    if (userAttempts.length === 0) {
      return {
        attemptCount: 0,
        bestScore: null,
        bestRank: null,
        lastScore: null,
        lastRank: null,
        recentAttempts: [],
      };
    }

    let bestScore = -1;
    let bestRank: RankGrade = 'F';
    for (const att of userAttempts) {
      if (att.score > bestScore) {
        bestScore = att.score;
        bestRank = att.rank;
      }
    }

    const latest = userAttempts[0]!;

    return {
      attemptCount: userAttempts.length,
      bestScore,
      bestRank,
      lastScore: latest.score,
      lastRank: latest.rank,
      recentAttempts: userAttempts.slice(0, 5).map((a) => this.toPreviousAttemptRecord(a)),
    };
  }

  /**
   * STRICT ANTI-SPOILER BOUNDARY:
   * Explicitly constructs PublicQuestionCard omitting `rubric` and `modelAnswer`.
   */
  public toPublicQuestionCard(question: ServerQuestion, userId: string): PublicQuestionCard {
    const recommendedLesson = this.catalog.getRecommendedLessonForQuestion(
      question.id,
      question.domainSlug
    );
    return {
      id: question.id,
      domainSlug: question.domainSlug,
      topicSlug: question.topicSlug,
      topicName: question.topicName,
      level: question.level,
      title: question.title,
      prompt: question.prompt,
      constraints: [...question.constraints],
      timeLimitSec: question.timeLimitSec,
      hint: question.hint,
      diagram: question.diagram,
      claimCount: question.rubric.mustHaveClaims.length + question.rubric.depthBonuses.length,
      recommendedLessonId: recommendedLesson?.id,
      recommendedLessonTitle: recommendedLesson?.title,
      priorAttemptSummary: this.getPriorAttemptSummary(question.id, userId),
    };
  }

  public hasCompletedLesson(userId: string, domainSlug: string): boolean {
    const user = this.ensureUser(userId);
    const completed = user.completedLessons ?? [];
    return completed.includes(domainSlug);
  }

  public markLessonCompleted(
    userId: string,
    domainSlug: string
  ): { domainSlug: string; lessonCompleted: true } {
    const user = this.ensureUser(userId);
    if (!Array.isArray(user.completedLessons)) {
      user.completedLessons = [];
    }
    if (!user.completedLessons.includes(domainSlug)) {
      user.completedLessons.push(domainSlug);
      user.updatedAt = new Date().toISOString();
      this.save();
    }
    return { domainSlug, lessonCompleted: true };
  }

  private buildSpacedRepetitionCandidates(
    questions: ServerQuestion[],
    userId: string
  ): SpacedRepetitionCandidate<PublicQuestionCard>[] {
    const attemptsByQuestion = new Map<string, StoredAttemptRecord[]>();
    for (const att of this.db.attempts) {
      if (att.userId !== userId) continue;
      const list = attemptsByQuestion.get(att.questionId);
      if (list) {
        list.push(att);
      } else {
        attemptsByQuestion.set(att.questionId, [att]);
      }
    }

    return questions.map((q, idx) => {
      const qAttempts = attemptsByQuestion.get(q.id) ?? [];
      qAttempts.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      const attemptCount = qAttempts.length;
      const hasPassedBefore = qAttempts.some((a) => a.passed);
      let bestScore: number | null = null;
      for (const att of qAttempts) {
        if (bestScore === null || att.score > bestScore) {
          bestScore = att.score;
        }
      }
      const latest = qAttempts[0];
      const lastPassed = latest ? latest.passed : false;
      const hasRecentRedFlag = latest
        ? latest.redFlagCount > 0 || latest.integrityViolation
        : false;
      const fsrsDueAtIso = this.db.fsrsMemory[`${userId}:${q.id}`]?.dueAtIso ?? null;

      // Progressive curriculum sequence: prioritize user's 15 core checklist topics (#1 -> #15)
      // FIRST in exact order of appearance, followed by any bonus topics (rank 99).
      const canonical = resolveCanonicalTopicRank(q.domainSlug, {
        topicSlug: q.topicSlug,
        topicName: q.topicName,
        title: q.title,
        prompt: q.prompt,
      });
      const linkedLesson = this.catalog.getRecommendedLessonForQuestion(q.id);
      const curriculumOrder =
        canonical.rank * 10000 + (linkedLesson?.order ?? 999) * 10 + idx;

      return {
        item: this.toPublicQuestionCard(q, userId),
        id: q.id,
        level: q.level,
        curriculumOrder,
        attemptCount,
        hasPassedBefore,
        bestScore,
        lastPassed,
        hasRecentRedFlag,
        fsrsDueAtIso,
      };
    });
  }

  public getEffectiveMaxLevel(userId: string): DifficultyLevel {
    const user = this.ensureUser(userId);
    return user.subscriptionTier !== 'free' ? 5 : user.unlockedMaxLevel;
  }

  public getBillingAndReferralStatus(userId: string): BillingAndReferralStatus {
    const user = this.ensureUser(userId);
    const effectiveMaxLevel = this.getEffectiveMaxLevel(userId);
    const nextLockedLevel: DifficultyLevel | null =
      effectiveMaxLevel < 5 ? ((effectiveMaxLevel + 1) as DifficultyLevel) : null;
    const nextLevelUnlockCost =
      nextLockedLevel !== null ? LEVEL_UNLOCK_COSTS[nextLockedLevel] : null;

    return {
      tier: user.subscriptionTier,
      monthlyPriceUsd: TIER_MONTHLY_PRICE_USD[user.subscriptionTier],
      unlockedMaxLevel: effectiveMaxLevel,
      bonusPoints: user.bonusPoints,
      referralCode: user.referralCode,
      inviteCount: user.inviteCount,
      pointsPerInvite: POINTS_PER_INVITE,
      nextLevelUnlockCost,
      nextLockedLevel,
      plans: BILLING_PLANS,
    };
  }

  public recordReferralInvite(
    userId: string,
    _inviteeEmail?: string
  ): { awardedPoints: number; billing: BillingAndReferralStatus } {
    const user = this.ensureUser(userId);
    user.inviteCount += 1;
    user.bonusPoints += POINTS_PER_INVITE;
    user.updatedAt = new Date().toISOString();
    this.save();

    return {
      awardedPoints: POINTS_PER_INVITE,
      billing: this.getBillingAndReferralStatus(userId),
    };
  }

  public redeemReferralCode(
    userId: string,
    rawCode: string
  ):
    | { ok: true; awardedPoints: number; billing: BillingAndReferralStatus }
    | { ok: false; statusCode: 400 | 409; error: string } {
    const user = this.ensureUser(userId);
    const normalized = rawCode.trim().toUpperCase();

    if (!REFERRAL_CODE_REGEX.test(normalized)) {
      return {
        ok: false,
        statusCode: 400,
        error: 'Invalid referral code format. Expected VIV-XXXXXX.',
      };
    }

    if (normalized === user.referralCode.toUpperCase()) {
      return {
        ok: false,
        statusCode: 400,
        error: 'You cannot redeem your own referral code.',
      };
    }

    if (user.redeemedReferralCodes.includes(normalized)) {
      return {
        ok: false,
        statusCode: 409,
        error: 'This referral code has already been redeemed.',
      };
    }

    user.redeemedReferralCodes.push(normalized);
    user.bonusPoints += POINTS_PER_INVITE;
    user.updatedAt = new Date().toISOString();

    // Credit referrer if they exist in local DB
    const referrer = Object.values(this.db.users).find(
      (u) => u.id !== user.id && u.referralCode?.toUpperCase() === normalized
    );
    if (referrer) {
      this.hydrateUserDefaults(referrer);
      referrer.inviteCount += 1;
      referrer.bonusPoints += POINTS_PER_INVITE;
      referrer.updatedAt = new Date().toISOString();
    }

    this.save();

    return {
      ok: true,
      awardedPoints: POINTS_PER_INVITE,
      billing: this.getBillingAndReferralStatus(userId),
    };
  }

  public unlockNextLevel(
    userId: string
  ):
    | { ok: true; unlockedLevel: DifficultyLevel; billing: BillingAndReferralStatus }
    | {
        ok: false;
        statusCode: 400;
        error: string;
        requiredPoints?: number;
        currentPoints?: number;
        billing: BillingAndReferralStatus;
      } {
    const user = this.ensureUser(userId);
    const effectiveMaxLevel = this.getEffectiveMaxLevel(userId);

    if (effectiveMaxLevel >= 5) {
      return {
        ok: false,
        statusCode: 400,
        error: 'All difficulty levels (L1–L5) are already unlocked.',
        billing: this.getBillingAndReferralStatus(userId),
      };
    }

    const nextLevel = (effectiveMaxLevel + 1) as DifficultyLevel;
    const cost = LEVEL_UNLOCK_COSTS[nextLevel];

    if (user.bonusPoints < cost) {
      return {
        ok: false,
        statusCode: 400,
        error: `Need ${cost} bonus points to unlock Level ${nextLevel} (you have ${user.bonusPoints}).`,
        requiredPoints: cost,
        currentPoints: user.bonusPoints,
        billing: this.getBillingAndReferralStatus(userId),
      };
    }

    user.bonusPoints -= cost;
    user.unlockedMaxLevel = nextLevel;
    user.earnedUnlockedMaxLevel = nextLevel;
    user.updatedAt = new Date().toISOString();
    this.save();

    return {
      ok: true,
      unlockedLevel: nextLevel,
      billing: this.getBillingAndReferralStatus(userId),
    };
  }

  public upgradeSubscriptionTier(
    userId: string,
    tier: SubscriptionTier
  ): { billing: BillingAndReferralStatus } {
    const user = this.ensureUser(userId);
    user.subscriptionTier = tier;
    if (tier === 'pro' || tier === 'team') {
      user.unlockedMaxLevel = 5;
    } else {
      // Cleanly recalculate unlockedMaxLevel when switching back to free (dev testing / downgrade)
      user.unlockedMaxLevel = user.earnedUnlockedMaxLevel ?? 1;
    }
    user.updatedAt = new Date().toISOString();
    this.save();

    return {
      billing: this.getBillingAndReferralStatus(userId),
    };
  }

  public getDomainDeck(
    domainSlug: string,
    userId: string,
    level?: DifficultyLevel,
    pinFirstQuestionId?: string,
    maxLevel?: DifficultyLevel
  ): PublicQuestionCard[] {
    let questions = this.catalog.getQuestionsByDomain(domainSlug, level);
    if (level === undefined && !pinFirstQuestionId && maxLevel !== undefined) {
      questions = questions.filter((q) => q.level <= maxLevel);
    }
    const candidates = this.buildSpacedRepetitionCandidates(questions, userId);
    return orderQuestionsWithSpacedRepetition(candidates, {
      pinFirstId: pinFirstQuestionId ?? null,
    });
  }

  public getDailySprint(userId: string): {
    date: string;
    title: string;
    subtitle: string;
    questions: PublicQuestionCard[];
  } {
    const today = isoDateOnly(new Date());
    const user = this.ensureUser(userId);
    const allDomains = this.catalog.getDomains();
    const allQuestions = this.catalog.getAllQuestions();
    const preferredDomains =
      user.targetDomains.length > 0 ? user.targetDomains : allDomains.map((d) => d.slug);

    const orderedDomains = [
      ...preferredDomains.filter((slug) => Boolean(this.catalog.getDomainBySlug(slug))),
      ...allDomains.map((d) => d.slug).filter((slug) => !preferredDomains.includes(slug)),
    ];

    const selected: ServerQuestion[] = [];
    const seenIds = new Set<string>();

    // Pick 3 spaced-repetition weighted questions across distinct domains (L1/L2 -> L2/L3 -> L3/L4)
    const desiredLevels: DifficultyLevel[] = [1, 2, 3];
    for (let i = 0; i < orderedDomains.length && selected.length < 3; i++) {
      const domainSlug = orderedDomains[i]!;
      const targetLevel = desiredLevels[selected.length] ?? 2;
      const levelPool = this.catalog.getQuestionsByDomain(domainSlug, targetLevel);
      const fallbackPool = this.catalog.getQuestionsByDomain(domainSlug);
      const pool = levelPool.length > 0 ? levelPool : fallbackPool;
      if (pool.length === 0) continue;

      const orderedPool = orderQuestionsWithSpacedRepetition(
        this.buildSpacedRepetitionCandidates(pool, userId)
      );
      const pickCard = orderedPool.find((card) => !seenIds.has(card.id));
      if (pickCard) {
        const serverQ = this.catalog.getQuestionById(pickCard.id);
        if (serverQ) {
          seenIds.add(serverQ.id);
          selected.push(serverQ);
        }
      }
    }

    // Backfill if fewer than 3 domains have questions
    if (selected.length < 3) {
      const remaining = allQuestions.filter((q) => !seenIds.has(q.id));
      const orderedRemaining = orderQuestionsWithSpacedRepetition(
        this.buildSpacedRepetitionCandidates(remaining, userId)
      );
      for (const card of orderedRemaining) {
        if (selected.length >= 3) break;
        const serverQ = this.catalog.getQuestionById(card.id);
        if (serverQ && !seenIds.has(serverQ.id)) {
          seenIds.add(serverQ.id);
          selected.push(serverQ);
        }
      }
    }

    const orderedQuestions = orderQuestionsWithSpacedRepetition(
      this.buildSpacedRepetitionCandidates(selected, userId)
    );

    return {
      date: today,
      title: 'Daily Bar-Raiser Sprint',
      subtitle: '3 voice drills across your target stack — zero hints for S-Rank.',
      questions: orderedQuestions,
    };
  }

  public getWeaknessDrill(userId: string, limit = 6): {
    dueCount: number;
    questions: PublicQuestionCard[];
  } {
    const now = new Date();
    const nowMs = now.getTime();
    const allCandidates = this.buildSpacedRepetitionCandidates(
      this.catalog.getAllQuestions(),
      userId
    );

    let dueCount = 0;
    const primaryWeakCandidates: SpacedRepetitionCandidate<PublicQuestionCard>[] = [];
    const otherAttemptedCandidates: SpacedRepetitionCandidate<PublicQuestionCard>[] = [];
    const unseenWarmupCandidates: SpacedRepetitionCandidate<PublicQuestionCard>[] = [];

    for (const candidate of allCandidates) {
      const dueMs = candidate.fsrsDueAtIso ? Date.parse(candidate.fsrsDueAtIso) : Number.NaN;
      const isDue = Number.isFinite(dueMs) && dueMs <= nowMs;
      if (isDue) dueCount += 1;

      const hasHistory = candidate.attemptCount > 0 || candidate.fsrsDueAtIso !== null;
      if (hasHistory) {
        const isWeakOrDue =
          isDue ||
          !candidate.lastPassed ||
          candidate.hasRecentRedFlag ||
          (candidate.bestScore !== null && candidate.bestScore < 85);
        if (isWeakOrDue) {
          primaryWeakCandidates.push(candidate);
        } else {
          otherAttemptedCandidates.push(candidate);
        }
      } else if (candidate.item.level <= 2) {
        unseenWarmupCandidates.push(candidate);
      }
    }

    const orderedPrimary = orderQuestionsWithSpacedRepetition(primaryWeakCandidates, { now });
    const chosen: PublicQuestionCard[] = orderedPrimary.slice(0, limit);
    const chosenIds = new Set(chosen.map((q) => q.id));

    if (chosen.length < limit && otherAttemptedCandidates.length > 0) {
      const orderedOther = orderQuestionsWithSpacedRepetition(otherAttemptedCandidates, { now });
      for (const card of orderedOther) {
        if (chosen.length >= limit) break;
        if (!chosenIds.has(card.id)) {
          chosenIds.add(card.id);
          chosen.push(card);
        }
      }
    }

    // If user has fewer attempted/due items than limit, supplement with L1-L2 high-signal questions
    const minTarget = Math.min(3, limit);
    if (chosen.length < minTarget && unseenWarmupCandidates.length > 0) {
      const orderedWarmup = orderQuestionsWithSpacedRepetition(unseenWarmupCandidates, { now });
      for (const card of orderedWarmup) {
        if (chosen.length >= minTarget) break;
        if (!chosenIds.has(card.id)) {
          chosenIds.add(card.id);
          chosen.push(card);
        }
      }
    }

    return {
      dueCount,
      questions: chosen,
    };
  }

  public recordGradedAttempt(params: {
    userId: string;
    question: ServerQuestion;
    request: GradeRequest;
    gradeOutput: StrictGradeOutput;
  }): EphemeralGradeResult {
    const { userId, question, request, gradeOutput } = params;
    const user = this.ensureUser(userId);
    const now = new Date();
    const nowIso = now.toISOString();
    const todayStr = isoDateOnly(now);

    const priorForQuestion = this.db.attempts.filter(
      (a) => a.userId === userId && a.questionId === question.id
    );
    const attemptNumber = priorForQuestion.length + 1;
    const isFirstAttempt = priorForQuestion.length === 0;
    const previousBestScore =
      priorForQuestion.length > 0
        ? Math.max(...priorForQuestion.map((a) => a.score))
        : null;
    const isNewBest = previousBestScore === null || gradeOutput.score > previousBestScore;

    const progressKey = `${userId}:${question.domainSlug}`;
    const currentProgress = this.db.domainProgress[progressKey] ?? {
      elo: 1000,
      updatedAt: nowIso,
    };

    const hasRedFlag =
      gradeOutput.triggeredRedFlags.length > 0 || gradeOutput.integrityViolation;

    const eloDelta = computeEloDelta({
      currentElo: currentProgress.elo,
      score: gradeOutput.score,
      level: question.level,
      hasRedFlag,
      isFirstAttempt,
      mode: request.mode,
    });
    const newElo = Math.max(600, currentProgress.elo + eloDelta);
    const newTier = eloToTier(newElo);

    // Update combo & streak
    if (gradeOutput.passed) {
      user.comboCount += 1;
    } else {
      user.comboCount = 0;
    }

    const xpEarned = gradeOutput.integrityViolation
      ? 0
      : computeXpEarned({
          score: gradeOutput.score,
          rank: gradeOutput.rank,
          level: question.level,
          comboCount: user.comboCount,
          isNewBest,
        });

    user.totalXp += xpEarned;
    user.accountLevel = xpToAccountLevel(user.totalXp);

    if (user.lastActiveDate !== todayStr) {
      const yesterdayStr = isoDateOnly(daysAgoDate(1));
      if (user.lastActiveDate === yesterdayStr || user.currentStreakDays === 0) {
        user.currentStreakDays += 1;
      } else {
        user.currentStreakDays = 1;
      }
      user.longestStreakDays = Math.max(user.longestStreakDays, user.currentStreakDays);
      user.lastActiveDate = todayStr;
    }
    user.updatedAt = nowIso;

    // Update Domain Elo
    this.db.domainProgress[progressKey] = {
      elo: newElo,
      updatedAt: nowIso,
    };

    // Update FSRS Spaced Repetition schedule
    const fsrsKey = `${userId}:${question.id}`;
    const nextFsrs = scheduleNextFsrsReview(
      this.db.fsrsMemory[fsrsKey] ?? null,
      gradeOutput.score,
      now
    );
    this.db.fsrsMemory[fsrsKey] = nextFsrs;

    // Persist attempt record (STRICTLY WITHOUT modelAnswer or rubric!)
    const attemptId = crypto.randomUUID();
    const storedAttempt: StoredAttemptRecord = {
      attemptId,
      userId,
      questionId: question.id,
      domainSlug: question.domainSlug,
      topicSlug: question.topicSlug,
      level: question.level,
      attemptNumber,
      createdAt: nowIso,
      transcript: request.transcript,
      score: gradeOutput.score,
      rank: gradeOutput.rank,
      passed: gradeOutput.passed,
      integrityViolation: gradeOutput.integrityViolation,
      usedHint: request.usedHint,
      withinTimebox: request.withinTimebox,
      durationSec: request.durationSec,
      eloDelta,
      xpEarned,
      redFlagCount: gradeOutput.triggeredRedFlags.length,
      triggeredRedFlagLabels: gradeOutput.triggeredRedFlags.map((rf) => rf.label),
      speakingTelemetry: gradeOutput.speakingTelemetry,
      audioUrl: null,
    };

    this.db.attempts.push(storedAttempt);
    this.save();

    // Best-effort async Supabase write-through when configured and userId is a valid UUID
    if (this.supabase && UUID_REGEX.test(userId)) {
      void this.writeThroughToSupabase(storedAttempt, gradeOutput, newElo, newTier, nextFsrs);
    }

    // Construct EphemeralGradeResult (ONLY place ephemeralModelAnswer is returned!)
    return {
      attemptId,
      questionId: question.id,
      attemptNumber,
      transcript: request.transcript,
      score: gradeOutput.score,
      rank: gradeOutput.rank,
      passed: gradeOutput.passed,
      integrityViolation: gradeOutput.integrityViolation,
      isNewBest,
      previousBestScore,
      xpEarned,
      eloDelta,
      newElo,
      newTier,
      claimGrades: gradeOutput.claimGrades,
      triggeredRedFlags: gradeOutput.triggeredRedFlags,
      buzzwordTrapsHit: gradeOutput.buzzwordTrapsHit,
      annotatedSpans: gradeOutput.annotatedSpans,
      deltaTo100: gradeOutput.deltaTo100,
      speakingTelemetry: gradeOutput.speakingTelemetry,
      communicationAssessment: gradeOutput.communicationAssessment,
      ephemeralModelAnswer: question.modelAnswer,
      ephemeralLockNotice:
        'Visible only during this review — locks automatically when you swipe up to the next question.',
      followUpProbe: question.followUpPrompt ?? null,
      recommendedLessonId: this.catalog.getRecommendedLessonForQuestion(question.id, question.domainSlug)?.id,
      recommendedLessonTitle: this.catalog.getRecommendedLessonForQuestion(question.id, question.domainSlug)?.title,
      gradingMeta: gradeOutput.gradingMeta,
    };
  }

  private async writeThroughToSupabase(
    attempt: StoredAttemptRecord,
    gradeOutput: StrictGradeOutput,
    newElo: number,
    newTier: EloTier,
    nextFsrs: FsrsCardState
  ): Promise<void> {
    if (!this.supabase) return;
    try {
      await this.supabase.from('attempts').insert({
        id: attempt.attemptId,
        user_id: attempt.userId,
        question_id: attempt.questionId,
        attempt_number: attempt.attemptNumber,
        transcript_text: attempt.transcript,
        duration_sec: attempt.durationSec,
        used_hint: attempt.usedHint,
        within_timebox: attempt.withinTimebox,
        computed_score: attempt.score,
        rank_grade: attempt.rank,
        passed: attempt.passed,
        integrity_violation: attempt.integrityViolation,
        elo_delta: attempt.eloDelta,
        xp_earned: attempt.xpEarned,
        red_flag_count: attempt.redFlagCount,
        claim_grades_json: gradeOutput.claimGrades,
        triggered_red_flags_json: gradeOutput.triggeredRedFlags,
        speaking_telemetry_json: attempt.speakingTelemetry,
      });

      await this.supabase.from('user_domain_progress').upsert({
        user_id: attempt.userId,
        domain_slug: attempt.domainSlug,
        elo_rating: newElo,
        rank_tier: newTier,
        updated_at: attempt.createdAt,
      });

      await this.supabase.from('user_concept_memory').upsert({
        user_id: attempt.userId,
        question_id: attempt.questionId,
        stability_days: nextFsrs.stabilityDays,
        difficulty: nextFsrs.difficulty,
        lapses: nextFsrs.lapses,
        due_at: nextFsrs.dueAtIso,
        updated_at: attempt.createdAt,
      });
    } catch {
      // Non-fatal write-through failure; local JSON remains consistent
    }
  }

  public computeDomainProgressSummary(domain: DomainDefinition, userId: string): DomainProgressSummary {
    const domainQuestions = this.catalog.getQuestionsByDomain(domain.slug);
    const domainAttempts = this.db.attempts.filter(
      (a) => a.userId === userId && a.domainSlug === domain.slug
    );

    const progressRec = this.db.domainProgress[`${userId}:${domain.slug}`];
    const elo = progressRec?.elo ?? 1000;
    const tier = eloToTier(elo);

    const bestByQuestion = new Map<string, number>();
    let totalRedFlagAttempts = 0;
    let latestAttemptMs = 0;

    for (const att of domainAttempts) {
      const prev = bestByQuestion.get(att.questionId);
      if (prev === undefined || att.score > prev) {
        bestByQuestion.set(att.questionId, att.score);
      }
      if (att.redFlagCount > 0) totalRedFlagAttempts += 1;
      const ms = Date.parse(att.createdAt);
      if (ms > latestAttemptMs) latestAttemptMs = ms;
    }

    const attemptedCount = bestByQuestion.size;
    let masteredCount = 0;
    let sRankCount = 0;
    let sumBest = 0;

    for (const best of bestByQuestion.values()) {
      sumBest += best;
      if (best >= 75) masteredCount += 1;
      if (best >= 95) sRankCount += 1;
    }

    const averageScore =
      attemptedCount > 0 ? Math.round((sumBest / attemptedCount) * 10) / 10 : 0;

    const coverageRatio =
      domainQuestions.length > 0 ? attemptedCount / domainQuestions.length : 0;
    const redFlagRate =
      domainAttempts.length > 0 ? totalRedFlagAttempts / domainAttempts.length : 0;
    const daysSinceLastPractice =
      latestAttemptMs > 0 ? Math.max(0, (Date.now() - latestAttemptMs) / (24 * 60 * 60 * 1000)) : 7;

    const readinessScore =
      attemptedCount > 0
        ? computeReadinessScore({
            avgScore: averageScore,
            coverageRatio,
            redFlagRate,
            daysSinceLastPractice,
          })
        : 0;

    const topicScores = domain.topics.map((topic) => {
      const topicQs = domainQuestions.filter((q) => q.topicSlug === topic.slug);
      const attemptedScores = topicQs
        .map((q) => bestByQuestion.get(q.id))
        .filter((s): s is number => s !== undefined);
      const masteryPct =
        attemptedScores.length > 0
          ? Math.round(
              attemptedScores.reduce((acc, s) => acc + s, 0) / attemptedScores.length
            )
          : 0;
      return {
        topicSlug: topic.slug,
        topicName: topic.name,
        masteryPct,
      };
    });

    return {
      domainSlug: domain.slug,
      elo,
      tier,
      readinessScore,
      attemptedCount,
      masteredCount,
      sRankCount,
      averageScore,
      topicScores,
    };
  }

  public getDomainsWithProgress(userId: string): DomainCatalogItem[] {
    this.ensureUser(userId);
    return this.catalog.getDomains().map((domain) => {
      const qs = this.catalog.getQuestionsByDomain(domain.slug);
      const levelCounts: Record<DifficultyLevel, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      for (const q of qs) {
        levelCounts[q.level] += 1;
      }
      const lessons = this.catalog.getLessonsByDomain(domain.slug);
      return {
        ...domain,
        questionCount: qs.length,
        levelCounts,
        lessonCount: lessons.length,
        lessonCompleted: this.hasCompletedLesson(userId, domain.slug),
        progress: this.computeDomainProgressSummary(domain, userId),
      };
    });
  }

  public getDomainCatalog(userId: string): DomainCatalogItem[] {
    return this.getDomainsWithProgress(userId);
  }

  public getUserAnalytics(userId: string): UserAnalyticsPayload {
    const user = this.ensureUser(userId);
    const userAttempts = this.db.attempts
      .filter((a) => a.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const domainProgress = this.catalog
      .getDomains()
      .map((domain) => this.computeDomainProgressSummary(domain, userId));

    const activeDomains = domainProgress.filter((d) => d.attemptedCount > 0);
    const overallReadiness =
      activeDomains.length > 0
        ? Math.round(
            activeDomains.reduce((acc, d) => acc + d.readinessScore, 0) / activeDomains.length
          )
        : 0;

    const rankDistribution: Record<RankGrade, number> = {
      S: 0,
      A: 0,
      B: 0,
      C: 0,
      D: 0,
      F: 0,
    };
    for (const att of userAttempts) {
      rankDistribution[att.rank] += 1;
    }

    const totalAttempts = userAttempts.length;
    const sRankRatePct =
      totalAttempts > 0
        ? Math.round((rankDistribution.S / totalAttempts) * 1000) / 10
        : 0;

    // 28-day Activity Heatmap
    const attemptsByDate = new Map<string, StoredAttemptRecord[]>();
    for (const att of userAttempts) {
      const dateStr = att.createdAt.slice(0, 10);
      const list = attemptsByDate.get(dateStr) ?? [];
      list.push(att);
      attemptsByDate.set(dateStr, list);
    }

    const activityHeatmap: Array<{ date: string; count: number; hasSRank: boolean }> = [];
    for (let i = 27; i >= 0; i--) {
      const dateStr = isoDateOnly(daysAgoDate(i));
      const dayAttempts = attemptsByDate.get(dateStr) ?? [];
      activityHeatmap.push({
        date: dateStr,
        count: dayAttempts.length,
        hasSRank: dayAttempts.some((a) => a.rank === 'S'),
      });
    }

    // 7-day Readiness Trend
    const readinessTrend: Array<{ date: string; readiness: number; avgScore: number }> = [];
    let runningScores: number[] = [];
    for (let i = 6; i >= 0; i--) {
      const dateStr = isoDateOnly(daysAgoDate(i));
      const dayAttempts = attemptsByDate.get(dateStr) ?? [];
      for (const a of dayAttempts) runningScores.push(a.score);
      const avg =
        runningScores.length > 0
          ? Math.round(
              runningScores.reduce((acc, s) => acc + s, 0) / runningScores.length
            )
          : 0;
      const readiness =
        runningScores.length > 0
          ? Math.min(100, Math.round(avg * 0.75 + Math.min(25, runningScores.length * 4)))
          : 0;
      readinessTrend.push({
        date: dateStr,
        readiness,
        avgScore: avg,
      });
    }

    // Recurring Red Flags
    const redFlagCounts = new Map<
      string,
      {
        label: string;
        domainSlug: string;
        count: number;
        questionId: string;
        recommendedLessonId?: string;
        recommendedLessonTitle?: string;
      }
    >();
    for (const att of userAttempts) {
      for (const label of att.triggeredRedFlagLabels) {
        const key = `${att.domainSlug}::${label}`;
        const existing = redFlagCounts.get(key);
        if (existing) {
          existing.count += 1;
        } else {
          const recLesson = this.catalog.getRecommendedLessonForQuestion(
            att.questionId,
            att.domainSlug
          );
          redFlagCounts.set(key, {
            label,
            domainSlug: att.domainSlug,
            count: 1,
            questionId: att.questionId,
            recommendedLessonId: recLesson?.id,
            recommendedLessonTitle: recLesson?.title,
          });
        }
      }
    }

    const recurringRedFlags = Array.from(redFlagCounts.values()).sort(
      (a, b) => b.count - a.count
    );

    // Speaking Summary
    const avgWpm =
      totalAttempts > 0
        ? Math.round(
            userAttempts.reduce((acc, a) => acc + a.speakingTelemetry.wpm, 0) / totalAttempts
          )
        : 0;
    const avgFillerRatePct =
      totalAttempts > 0
        ? Math.round(
            (userAttempts.reduce((acc, a) => acc + a.speakingTelemetry.fillerRatePct, 0) /
              totalAttempts) *
              10
          ) / 10
        : 0;
    const avgDurationSec =
      totalAttempts > 0
        ? Math.round(
            (userAttempts.reduce((acc, a) => acc + a.speakingTelemetry.durationSec, 0) /
              totalAttempts) *
              10
          ) / 10
        : 0;
    const attemptsWithComm = userAttempts.filter(
      (a) => typeof a.speakingTelemetry.communicationScore === 'number'
    );
    const avgCommunicationScore =
      attemptsWithComm.length > 0
        ? Math.round(
            attemptsWithComm.reduce(
              (acc, a) => acc + (a.speakingTelemetry.communicationScore ?? 0),
              0
            ) / attemptsWithComm.length
          )
        : undefined;
    const attemptsWithArtic = userAttempts.filter(
      (a) => typeof a.speakingTelemetry.articulationScore === 'number'
    );
    const avgArticulationScore =
      attemptsWithArtic.length > 0
        ? Math.round(
            attemptsWithArtic.reduce(
              (acc, a) => acc + (a.speakingTelemetry.articulationScore ?? 0),
              0
            ) / attemptsWithArtic.length
          )
        : undefined;

    // Due Review Count
    const nowMs = Date.now();
    let dueReviewCount = 0;
    for (const [key, state] of Object.entries(this.db.fsrsMemory)) {
      if (key.startsWith(`${userId}:`) && Date.parse(state.dueAtIso) <= nowMs) {
        dueReviewCount += 1;
      }
    }

    // Best score map for recent history
    const bestByQuestion = new Map<string, number>();
    for (const att of userAttempts) {
      const prev = bestByQuestion.get(att.questionId);
      if (prev === undefined || att.score > prev) {
        bestByQuestion.set(att.questionId, att.score);
      }
    }

    const recentHistory = userAttempts.slice(0, 25).map((att) => {
      const q = this.catalog.getQuestionById(att.questionId);
      const recLesson = this.catalog.getRecommendedLessonForQuestion(
        att.questionId,
        att.domainSlug
      );
      return {
        ...this.toPreviousAttemptRecord(att),
        questionTitle: q?.title ?? att.questionId,
        domainSlug: att.domainSlug,
        level: att.level,
        bestScoreForQuestion: bestByQuestion.get(att.questionId) ?? att.score,
        recommendedLessonId: recLesson?.id,
        recommendedLessonTitle: recLesson?.title,
      };
    });

    return {
      overallReadiness,
      totalXp: user.totalXp,
      accountLevel: user.accountLevel,
      currentStreakDays: user.currentStreakDays,
      longestStreakDays: user.longestStreakDays,
      streakFreezes: user.streakFreezes,
      totalAttempts,
      sRankRatePct,
      rankDistribution,
      domainProgress,
      readinessTrend,
      activityHeatmap,
      recurringRedFlags,
      speakingSummary: {
        avgWpm,
        avgFillerRatePct,
        avgDurationSec,
        avgCommunicationScore,
        avgArticulationScore,
      },
      dueReviewCount,
      recentHistory,
    };
  }

  public getArenaLeaderboard(userId: string): ArenaLeaderboardPayload {
    const user = this.ensureUser(userId);
    const domainProgress = this.catalog
      .getDomains()
      .map((d) => this.computeDomainProgressSummary(d, userId));
    const userAvgElo =
      domainProgress.length > 0
        ? Math.round(
            domainProgress.reduce((acc, d) => acc + d.elo, 0) / domainProgress.length
          )
        : 1000;
    const userSRanks = domainProgress.reduce((acc, d) => acc + d.sRankCount, 0);

    const peers: Array<Omit<LeaderboardEntry, 'rank'>> = [
      {
        userId: 'peer-priya',
        displayName: 'Priya Nair',
        targetRole: 'Staff ML Systems Engineer',
        elo: 1680,
        tier: eloToTier(1680),
        weeklyXp: 1420,
        sRankCount: 9,
        isCurrentUser: false,
      },
      {
        userId: 'peer-marcus',
        displayName: 'Marcus Chen',
        targetRole: 'Senior GenAI Architect',
        elo: 1510,
        tier: eloToTier(1510),
        weeklyXp: 1180,
        sRankCount: 6,
        isCurrentUser: false,
      },
      {
        userId: 'peer-elena',
        displayName: 'Elena Vance',
        targetRole: 'Principal Data Scientist',
        elo: 1340,
        tier: eloToTier(1340),
        weeklyXp: 910,
        sRankCount: 4,
        isCurrentUser: false,
      },
      {
        userId: 'peer-devon',
        displayName: 'Devon Brooks',
        targetRole: 'MLOps Infrastructure Lead',
        elo: 1190,
        tier: eloToTier(1190),
        weeklyXp: 640,
        sRankCount: 2,
        isCurrentUser: false,
      },
      {
        userId: user.id,
        displayName: user.displayName,
        targetRole: user.targetRole,
        elo: userAvgElo,
        tier: eloToTier(userAvgElo),
        weeklyXp: user.totalXp,
        sRankCount: userSRanks,
        isCurrentUser: true,
      },
      {
        userId: 'peer-kenji',
        displayName: 'Kenji Sato',
        targetRole: 'Python Backend Engineer',
        elo: 985,
        tier: eloToTier(985),
        weeklyXp: 310,
        sRankCount: 0,
        isCurrentUser: false,
      },
    ];

    peers.sort((a, b) => b.elo - a.elo || b.weeklyXp - a.weeklyXp);
    const standings: LeaderboardEntry[] = peers.map((entry, idx) => ({
      ...entry,
      rank: idx + 1,
    }));

    const allQs = this.catalog.getAllQuestions();
    const pickIds = (domainSlugs: string[], minLevel: DifficultyLevel, count: number): string[] => {
      const matches = allQs.filter(
        (q) => domainSlugs.includes(q.domainSlug) && q.level >= minLevel
      );
      const fallback = allQs.filter((q) => domainSlugs.includes(q.domainSlug));
      const pool = matches.length >= count ? matches : fallback;
      return pool.slice(0, count).map((q) => q.id);
    };

    const mockInterviewTracks: MockInterviewTrack[] = [
      {
        id: 'track-senior-ml',
        title: 'Senior ML Engineer Loop',
        levelLabel: 'L4 · 45 min',
        durationMinutes: 45,
        domains: ['python', 'ml', 'mlops'],
        questionIds: pickIds(['python', 'ml', 'mlops'], 2, 5),
        description:
          'End-to-end screening covering Python internals, statistical leakage traps, and production feature serving.',
      },
      {
        id: 'track-genai-systems',
        title: 'Staff GenAI & LLM Systems Loop',
        levelLabel: 'L5 · 50 min',
        durationMinutes: 50,
        domains: ['genai', 'ai', 'mlops'],
        questionIds: pickIds(['genai', 'ai', 'mlops'], 2, 5),
        description:
          'High-pressure RAG architecture, KV-cache memory math, hallucination evals, and GPU inference routing.',
      },
      {
        id: 'track-data-science',
        title: 'Applied Data Science & Experimentation',
        levelLabel: 'L4 · 40 min',
        durationMinutes: 40,
        domains: ['data-science', 'ml', 'python'],
        questionIds: pickIds(['data-science', 'ml', 'python'], 2, 5),
        description:
          'A/B testing pitfalls, causal inference, imbalanced metrics, and SQL/Python analytical correctness.',
      },
      {
        id: 'track-python-core',
        title: 'Python Internals & Concurrency Gauntlet',
        levelLabel: 'L3–L5 · 30 min',
        durationMinutes: 30,
        domains: ['python'],
        questionIds: pickIds(['python'], 1, 5),
        description:
          'Rapid-fire GIL mechanics, asyncio traps, memory lifecycle, and algorithmic complexity under strict timeboxes.',
      },
    ];

    const endOfWeek = new Date();
    const daysUntilSunday = (7 - endOfWeek.getUTCDay()) % 7 || 7;
    endOfWeek.setUTCDate(endOfWeek.getUTCDate() + daysUntilSunday);
    endOfWeek.setUTCHours(23, 59, 59, 0);

    return {
      leagueName: 'Bar-Raiser Platinum League',
      weekEndsAt: endOfWeek.toISOString(),
      standings,
      mockInterviewTracks,
    };
  }

  // =========================================================================
  // DOMAIN PROPOSALS, SKILL GENERATION JOBS & ADMIN OPERATIONS
  // =========================================================================

  private ensureProposalsAndJobs(): {
    proposals: DomainProposal[];
    jobs: DomainGenerationJob[];
  } {
    if (!Array.isArray(this.db.domainProposals)) {
      this.db.domainProposals = buildSeededDomainProposals();
    }
    if (!Array.isArray(this.db.generationJobs)) {
      this.db.generationJobs = [];
    }
    return {
      proposals: this.db.domainProposals,
      jobs: this.db.generationJobs,
    };
  }

  private async syncProposalToSupabase(proposal: DomainProposal): Promise<void> {
    if (!this.supabase) return;
    try {
      await this.supabase.from('domain_proposals').upsert(
        {
          id: proposal.id,
          proposed_name: proposal.proposedName,
          suggested_slug: proposal.suggestedSlug,
          tagline: proposal.tagline,
          target_role: proposal.targetRole,
          rationale: proposal.rationale,
          accent_hex: proposal.accentHex,
          secondary_hex: proposal.secondaryHex,
          icon_name: proposal.iconName,
          proposed_by_user_id: proposal.proposedByUserId,
          proposed_by_name: proposal.proposedByName,
          upvotes: proposal.upvotes,
          status: proposal.status,
          refined_curriculum_json: proposal.refinedCurriculum,
          stt_glossary: proposal.sttGlossary,
          admin_notes: proposal.adminNotes,
          created_at: proposal.createdAt,
          updated_at: proposal.updatedAt,
        },
        { onConflict: 'id' }
      );
    } catch {
      // Table may not yet exist on remote; local persistence guarantees durability
    }
  }

  private async syncJobToSupabase(job: DomainGenerationJob): Promise<void> {
    if (!this.supabase) return;
    try {
      await this.supabase.from('domain_generation_jobs').upsert(
        {
          id: job.id,
          proposal_id: job.proposalId,
          domain_slug: job.domainSlug,
          domain_name: job.domainName,
          status: job.status,
          stage: job.stage,
          progress_pct: job.progressPct,
          lessons_generated: job.lessonsGenerated,
          questions_generated: job.questionsGenerated,
          logs_json: job.logs,
          error_message: job.errorMessage,
          started_at: job.startedAt,
          completed_at: job.completedAt,
        },
        { onConflict: 'id' }
      );
    } catch {
      // Best-effort sync
    }
  }

  public listDomainProposals(status?: DomainProposalStatus): DomainProposal[] {
    const { proposals } = this.ensureProposalsAndJobs();
    const filtered = status ? proposals.filter((p) => p.status === status) : proposals;
    return [...filtered].sort(
      (a, b) => b.upvotes - a.upvotes || b.updatedAt.localeCompare(a.updatedAt)
    );
  }

  public getDomainProposalById(id: string): DomainProposal | undefined {
    const { proposals } = this.ensureProposalsAndJobs();
    return proposals.find((p) => p.id === id);
  }

  public createDomainProposal(input: {
    proposedName: string;
    targetRole?: string;
    rationale?: string;
    userId?: string | null;
    userName?: string;
  }): DomainProposal {
    const { proposals } = this.ensureProposalsAndJobs();
    const cleanName = input.proposedName.trim();
    const suggestedSlug =
      cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || `domain-${Date.now()}`;

    // If an identical slug/name is already proposed, upvote & return it rather than duplicating
    const existing = proposals.find(
      (p) =>
        p.suggestedSlug === suggestedSlug ||
        p.proposedName.toLowerCase() === cleanName.toLowerCase()
    );
    if (existing) {
      existing.upvotes += 1;
      existing.updatedAt = new Date().toISOString();
      this.save();
      void this.syncProposalToSupabase(existing);
      return existing;
    }

    const nowIso = new Date().toISOString();
    const palette: Array<[string, string]> = [
      ['#06E5C3', '#8B5CF6'],
      ['#38BDF8', '#6366F1'],
      ['#F59E0B', '#EC4899'],
      ['#10B981', '#0EA5E9'],
      ['#F97316', '#EF4444'],
    ];
    const [accentHex, secondaryHex] = palette[proposals.length % palette.length]!;

    const proposal: DomainProposal = {
      id: `prop-${crypto.randomUUID().slice(0, 10)}`,
      proposedName: cleanName,
      suggestedSlug,
      tagline: '',
      targetRole: input.targetRole?.trim() || 'Senior Software / AI Engineer',
      rationale: input.rationale?.trim() || '',
      accentHex,
      secondaryHex,
      iconName: 'sparkles',
      proposedByUserId: input.userId ?? null,
      proposedByName: input.userName?.trim() || 'Vivavo Learner',
      upvotes: 1,
      status: 'pending',
      refinedCurriculum: [],
      sttGlossary: [],
      adminNotes: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    proposals.unshift(proposal);
    this.save();
    void this.syncProposalToSupabase(proposal);
    return proposal;
  }

  public upvoteDomainProposal(id: string): DomainProposal | undefined {
    const { proposals } = this.ensureProposalsAndJobs();
    const found = proposals.find((p) => p.id === id);
    if (!found) return undefined;
    found.upvotes += 1;
    found.updatedAt = new Date().toISOString();
    this.save();
    void this.syncProposalToSupabase(found);
    return found;
  }

  public updateDomainProposal(
    id: string,
    patch: {
      proposedName?: string;
      suggestedSlug?: string;
      tagline?: string;
      targetRole?: string;
      rationale?: string;
      accentHex?: string;
      secondaryHex?: string;
      iconName?: string;
      status?: DomainProposalStatus;
      refinedCurriculum?: ProposedTopic[];
      sttGlossary?: string[];
      adminNotes?: string;
    }
  ): DomainProposal | undefined {
    const { proposals } = this.ensureProposalsAndJobs();
    const found = proposals.find((p) => p.id === id);
    if (!found) return undefined;

    if (patch.proposedName !== undefined) found.proposedName = patch.proposedName.trim();
    if (patch.suggestedSlug !== undefined) {
      found.suggestedSlug = patch.suggestedSlug
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40);
    }
    if (patch.tagline !== undefined) found.tagline = patch.tagline;
    if (patch.targetRole !== undefined) found.targetRole = patch.targetRole;
    if (patch.rationale !== undefined) found.rationale = patch.rationale;
    if (patch.accentHex !== undefined) found.accentHex = patch.accentHex;
    if (patch.secondaryHex !== undefined) found.secondaryHex = patch.secondaryHex;
    if (patch.iconName !== undefined) found.iconName = patch.iconName;
    if (patch.status !== undefined) found.status = patch.status;
    if (patch.refinedCurriculum !== undefined) found.refinedCurriculum = patch.refinedCurriculum;
    if (patch.sttGlossary !== undefined) found.sttGlossary = patch.sttGlossary;
    if (patch.adminNotes !== undefined) found.adminNotes = patch.adminNotes;
    found.updatedAt = new Date().toISOString();

    this.save();
    void this.syncProposalToSupabase(found);
    return found;
  }

  public listGenerationJobs(): DomainGenerationJob[] {
    const { jobs } = this.ensureProposalsAndJobs();
    return [...jobs].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }

  public getGenerationJobById(id: string): DomainGenerationJob | undefined {
    const { jobs } = this.ensureProposalsAndJobs();
    return jobs.find((j) => j.id === id);
  }

  public upsertGenerationJob(job: DomainGenerationJob): DomainGenerationJob {
    const { jobs } = this.ensureProposalsAndJobs();
    const idx = jobs.findIndex((j) => j.id === job.id);
    if (idx >= 0) {
      jobs[idx] = job;
    } else {
      jobs.unshift(job);
    }
    this.save();
    void this.syncJobToSupabase(job);
    return job;
  }

  public getAdminOverviewStats() {
    const users = Object.values(this.db.users);
    const { proposals, jobs } = this.ensureProposalsAndJobs();
    const attempts = this.db.attempts;
    const avgScore =
      attempts.length > 0
        ? Math.round(attempts.reduce((sum, a) => sum + a.score, 0) / attempts.length)
        : 0;
    const commScores = attempts
      .map((a) => a.speakingTelemetry.communicationScore)
      .filter((s): s is number => typeof s === 'number');
    const avgCommunicationScore =
      commScores.length > 0
        ? Math.round(commScores.reduce((sum, s) => sum + s, 0) / commScores.length)
        : null;

    return {
      totalUsers: users.length,
      proUsers: users.filter((u) => u.subscriptionTier !== 'free').length,
      totalDomains: this.catalog.getDomains().length,
      totalLessons: this.catalog.getAllLessons().length,
      totalQuestions: this.catalog.getAllQuestions().length,
      totalAttempts: attempts.length,
      avgScore,
      avgCommunicationScore,
      pendingProposals: proposals.filter((p) => p.status === 'pending' || p.status === 'refining').length,
      publishedProposals: proposals.filter((p) => p.status === 'published').length,
      activeJobs: jobs.filter((j) => j.status === 'running' || j.status === 'queued').length,
    };
  }

  public listAllUsersForAdmin() {
    return Object.values(this.db.users)
      .map((u) => {
        this.hydrateUserDefaults(u);
        const userAttempts = this.db.attempts.filter((a) => a.userId === u.id);
        const avgScore =
          userAttempts.length > 0
            ? Math.round(userAttempts.reduce((sum, a) => sum + a.score, 0) / userAttempts.length)
            : 0;
        return {
          id: u.id,
          email: u.email,
          displayName: u.displayName,
          targetRole: u.targetRole,
          subscriptionTier: u.subscriptionTier,
          unlockedMaxLevel: u.unlockedMaxLevel,
          bonusPoints: u.bonusPoints,
          totalXp: u.totalXp,
          accountLevel: u.accountLevel,
          currentStreakDays: u.currentStreakDays,
          inviteCount: u.inviteCount,
          completedLessonsCount: u.completedLessons.length,
          attemptsCount: userAttempts.length,
          avgScore,
          isGuest: u.isGuest,
          updatedAt: u.updatedAt,
        };
      })
      .sort((a, b) => b.totalXp - a.totalXp);
  }

  public adminUpdateUserBilling(
    userId: string,
    patch: {
      tier?: SubscriptionTier;
      unlockedMaxLevel?: DifficultyLevel;
      addBonusPoints?: number;
    }
  ) {
    const user = this.db.users[userId];
    if (!user) return undefined;
    this.hydrateUserDefaults(user);

    if (patch.tier !== undefined) {
      user.subscriptionTier = patch.tier;
      if (patch.tier !== 'free') {
        user.unlockedMaxLevel = 5;
      } else {
        user.unlockedMaxLevel = user.earnedUnlockedMaxLevel ?? 1;
      }
    }
    if (patch.unlockedMaxLevel !== undefined) {
      user.unlockedMaxLevel = patch.unlockedMaxLevel;
      if (user.subscriptionTier === 'free') {
        user.earnedUnlockedMaxLevel = patch.unlockedMaxLevel;
      }
    }
    if (typeof patch.addBonusPoints === 'number' && patch.addBonusPoints !== 0) {
      user.bonusPoints = Math.max(0, user.bonusPoints + patch.addBonusPoints);
    }
    user.updatedAt = new Date().toISOString();
    this.save();
    return user;
  }
}

export function getRankForScore(score: number): RankGrade {
  return scoreToRank(score);
}
