import { z } from 'zod';
import {
  DiagramSpecSchema,
  DifficultyLevelSchema,
  DomainSlugSchema,
  EloTierSchema,
  ModelAnswerSchema,
  RankGradeSchema,
} from './domain';

export const ClaimVerdictSchema = z.enum([
  'EXACT_MATCH',
  'PARTIAL_VAGUE',
  'MISSING',
  'CONTRADICTED',
]);
export type ClaimVerdict = z.infer<typeof ClaimVerdictSchema>;

export const EvaluatedClaimSchema = z.object({
  claimId: z.string(),
  label: z.string(),
  kind: z.enum(['must_have', 'depth_bonus']),
  verdict: ClaimVerdictSchema,
  evidenceQuote: z.string().nullable(),
  weight: z.number(),
  pointsAwarded: z.number(),
  feedbackNote: z.string(),
});
export type EvaluatedClaim = z.infer<typeof EvaluatedClaimSchema>;

export const TriggeredRedFlagSchema = z.object({
  redFlagId: z.string(),
  label: z.string(),
  evidenceQuote: z.string(),
  penalty: z.number(),
  hardScoreCap: z.number(),
});
export type TriggeredRedFlag = z.infer<typeof TriggeredRedFlagSchema>;

export const TranscriptSpanSchema = z.object({
  start: z.number().int().min(0),
  end: z.number().int().min(0),
  text: z.string(),
  status: z.enum(['hit', 'vague', 'red_flag']),
  claimId: z.string().optional(),
  note: z.string(),
});
export type TranscriptSpan = z.infer<typeof TranscriptSpanSchema>;

export const PaceBandSchema = z.enum(['slow', 'deliberate', 'optimal', 'brisk', 'rushed']);
export type PaceBand = z.infer<typeof PaceBandSchema>;

export const ArticulationSlipSchema = z.object({
  heard: z.string(),
  likelyIntended: z.string(),
  note: z.string(),
});
export type ArticulationSlip = z.infer<typeof ArticulationSlipSchema>;

export const CommunicationAssessmentSchema = z.object({
  overallScore: z.number().int().min(0).max(100),
  grade: RankGradeSchema,
  articulationScore: z.number().int().min(0).max(100),
  fluencyScore: z.number().int().min(0).max(100),
  grammarAndStyleScore: z.number().int().min(0).max(100),
  clarityAndStructureScore: z.number().int().min(0).max(100),
  confidenceScore: z.number().int().min(0).max(100),
  paceBand: PaceBandSchema,
  hesitationCount: z.number().int().min(0),
  hedgeCount: z.number().int().min(0),
  detectedFillers: z.array(z.string()).default([]),
  detectedHedges: z.array(z.string()).default([]),
  suspectedArticulationSlips: z.array(ArticulationSlipSchema).default([]),
  strengths: z.array(z.string()).default([]),
  coachingTips: z.array(z.string()).default([]),
  clarityPenaltyApplied: z.number().int().min(0).max(12).default(0),
});
export type CommunicationAssessment = z.infer<typeof CommunicationAssessmentSchema>;

export const SpeakingTelemetrySchema = z.object({
  wordCount: z.number().int().min(0),
  durationSec: z.number().min(0),
  wpm: z.number().min(0),
  fillerCount: z.number().int().min(0),
  fillerRatePct: z.number().min(0),
  hesitationCount: z.number().int().min(0).optional(),
  hedgeCount: z.number().int().min(0).optional(),
  paceBand: PaceBandSchema.optional(),
  communicationScore: z.number().int().min(0).max(100).optional(),
  articulationScore: z.number().int().min(0).max(100).optional(),
});
export type SpeakingTelemetry = z.infer<typeof SpeakingTelemetrySchema>;

/**
 * Stored attempt summary shown on Swipe Right & in Progress Attempt History.
 * STRICT ANTI-SPOILER RULE: Never includes modelAnswer!
 */
export const PreviousAttemptRecordSchema = z.object({
  attemptId: z.string(),
  questionId: z.string(),
  attemptNumber: z.number().int().positive(),
  createdAt: z.string(),
  transcript: z.string(),
  score: z.number().int().min(0).max(100),
  rank: RankGradeSchema,
  passed: z.boolean(),
  usedHint: z.boolean(),
  durationSec: z.number().min(0),
  redFlagCount: z.number().int().min(0),
  speakingTelemetry: SpeakingTelemetrySchema,
  audioUrl: z.string().nullable().optional(),
});
export type PreviousAttemptRecord = z.infer<typeof PreviousAttemptRecordSchema>;

export const PriorAttemptSummarySchema = z.object({
  attemptCount: z.number().int().min(0),
  bestScore: z.number().int().min(0).max(100).nullable(),
  bestRank: RankGradeSchema.nullable(),
  lastScore: z.number().int().min(0).max(100).nullable(),
  lastRank: RankGradeSchema.nullable(),
  recentAttempts: z.array(PreviousAttemptRecordSchema),
});
export type PriorAttemptSummary = z.infer<typeof PriorAttemptSummarySchema>;

/**
 * Client-safe Question Card delivered to the full-screen swipe deck.
 * STRICTLY omits rubric solution keys and modelAnswer.
 */
export const PublicQuestionCardSchema = z.object({
  id: z.string(),
  domainSlug: DomainSlugSchema,
  topicSlug: z.string(),
  topicName: z.string(),
  level: DifficultyLevelSchema,
  title: z.string(),
  prompt: z.string(),
  constraints: z.array(z.string()),
  timeLimitSec: z.number().int(),
  hint: z.string(),
  diagram: DiagramSpecSchema,
  claimCount: z.number().int().positive(),
  recommendedLessonId: z.string().optional(),
  recommendedLessonTitle: z.string().optional(),
  priorAttemptSummary: PriorAttemptSummarySchema,
});
export type PublicQuestionCard = z.infer<typeof PublicQuestionCardSchema>;

/**
 * Ephemeral Grade Result returned EXCLUSIVELY upon submitting a voice/text answer.
 * `ephemeralModelAnswer` must live only in volatile React memory and be purged when the
 * user swipes up or leaves the scoring/correction screen.
 */
export const EphemeralGradeResultSchema = z.object({
  attemptId: z.string(),
  questionId: z.string(),
  attemptNumber: z.number().int().positive(),
  transcript: z.string(),
  score: z.number().int().min(0).max(100),
  rank: RankGradeSchema,
  passed: z.boolean(),
  integrityViolation: z.boolean().default(false),
  isNewBest: z.boolean(),
  previousBestScore: z.number().int().nullable(),
  xpEarned: z.number().int().min(0),
  eloDelta: z.number().int(),
  newElo: z.number().int(),
  newTier: EloTierSchema,
  claimGrades: z.array(EvaluatedClaimSchema),
  triggeredRedFlags: z.array(TriggeredRedFlagSchema),
  buzzwordTrapsHit: z.array(z.string()),
  annotatedSpans: z.array(TranscriptSpanSchema),
  deltaTo100: z.array(z.string()),
  speakingTelemetry: SpeakingTelemetrySchema,
  communicationAssessment: CommunicationAssessmentSchema.optional(),
  ephemeralModelAnswer: ModelAnswerSchema,
  ephemeralLockNotice: z.string().default(
    'Visible only during this review — locks automatically when you swipe up to the next question.'
  ),
  followUpProbe: z.string().nullable().optional(),
  recommendedLessonId: z.string().optional(),
  recommendedLessonTitle: z.string().optional(),
  gradingMeta: z.object({
    provider: z.string(),
    model: z.string(),
    latencyMs: z.number(),
    costTier: z.enum(['zero-cost-deterministic', 'groq-free-dev', 'llm-escalated']).optional(),
    estimatedCostUsd: z.number().min(0).optional(),
    llmProposedScore: z.number().int().min(0).max(100).nullable().optional(),
    rubricCeilingScore: z.number().int().min(0).max(100).optional(),
    strictnessRationale: z.string().optional(),
    guardrailsApplied: z.array(z.string()).optional(),
  }),
});
export type EphemeralGradeResult = z.infer<typeof EphemeralGradeResultSchema>;

export const SubscriptionTierSchema = z.enum(['free', 'pro', 'team']);
export type SubscriptionTier = z.infer<typeof SubscriptionTierSchema>;

export const BillingAndReferralStatusSchema = z.object({
  tier: SubscriptionTierSchema,
  monthlyPriceUsd: z.number().min(0),
  unlockedMaxLevel: DifficultyLevelSchema,
  bonusPoints: z.number().int().min(0),
  referralCode: z.string(),
  inviteCount: z.number().int().min(0),
  pointsPerInvite: z.number().int().positive().default(250),
  nextLevelUnlockCost: z.number().int().nullable(),
  nextLockedLevel: DifficultyLevelSchema.nullable(),
  plans: z.array(
    z.object({
      id: SubscriptionTierSchema,
      name: z.string(),
      priceMonthlyUsd: z.number().min(0),
      priceYearlyUsd: z.number().min(0),
      badge: z.string().optional(),
      features: z.array(z.string()),
    })
  ),
});
export type BillingAndReferralStatus = z.infer<typeof BillingAndReferralStatusSchema>;

export const GradeRequestSchema = z.object({
  questionId: z.string().min(1),
  transcript: z.string().min(1).max(12000),
  durationSec: z.number().min(0).max(600),
  usedHint: z.boolean().default(false),
  withinTimebox: z.boolean().default(true),
  mode: z.enum(['practice', 'ranked', 'daily-sprint', 'mock-interview']).default('practice'),
});
export type GradeRequest = z.infer<typeof GradeRequestSchema>;

export const DomainProgressSummarySchema = z.object({
  domainSlug: DomainSlugSchema,
  elo: z.number().int(),
  tier: EloTierSchema,
  readinessScore: z.number().int().min(0).max(100),
  attemptedCount: z.number().int().min(0),
  masteredCount: z.number().int().min(0),
  sRankCount: z.number().int().min(0),
  averageScore: z.number().min(0).max(100),
  topicScores: z.array(
    z.object({
      topicSlug: z.string(),
      topicName: z.string(),
      masteryPct: z.number().min(0).max(100),
    })
  ),
});
export type DomainProgressSummary = z.infer<typeof DomainProgressSummarySchema>;

export const UserAnalyticsPayloadSchema = z.object({
  overallReadiness: z.number().int().min(0).max(100),
  totalXp: z.number().int().min(0),
  accountLevel: z.number().int().positive(),
  currentStreakDays: z.number().int().min(0),
  longestStreakDays: z.number().int().min(0),
  streakFreezes: z.number().int().min(0),
  totalAttempts: z.number().int().min(0),
  sRankRatePct: z.number().min(0).max(100),
  rankDistribution: z.record(RankGradeSchema, z.number().int().min(0)),
  domainProgress: z.array(DomainProgressSummarySchema),
  readinessTrend: z.array(
    z.object({
      date: z.string(),
      readiness: z.number().min(0).max(100),
      avgScore: z.number().min(0).max(100),
    })
  ),
  activityHeatmap: z.array(
    z.object({
      date: z.string(),
      count: z.number().int().min(0),
      hasSRank: z.boolean(),
    })
  ),
  recurringRedFlags: z.array(
    z.object({
      label: z.string(),
      domainSlug: DomainSlugSchema,
      count: z.number().int().positive(),
      questionId: z.string(),
      recommendedLessonId: z.string().optional(),
      recommendedLessonTitle: z.string().optional(),
    })
  ),
  speakingSummary: z.object({
    avgWpm: z.number(),
    avgFillerRatePct: z.number(),
    avgDurationSec: z.number(),
    avgCommunicationScore: z.number().min(0).max(100).optional(),
    avgArticulationScore: z.number().min(0).max(100).optional(),
  }),
  dueReviewCount: z.number().int().min(0),
  recentHistory: z.array(
    PreviousAttemptRecordSchema.extend({
      questionTitle: z.string(),
      domainSlug: DomainSlugSchema,
      level: DifficultyLevelSchema,
      bestScoreForQuestion: z.number().int().min(0).max(100),
      recommendedLessonId: z.string().optional(),
      recommendedLessonTitle: z.string().optional(),
    })
  ),
});
export type UserAnalyticsPayload = z.infer<typeof UserAnalyticsPayloadSchema>;

/* ============================================================================
 * Domain Proposals & Admin Portal Contracts
 * ========================================================================== */

export const DomainProposalStatusSchema = z.enum([
  'pending',
  'refining',
  'generating',
  'published',
  'rejected',
]);
export type DomainProposalStatus = z.infer<typeof DomainProposalStatusSchema>;

export const ProposedTopicSchema = z.object({
  order: z.number().int().min(1).max(30),
  slug: z.string().min(2).max(60),
  name: z.string().min(2).max(100),
  level: DifficultyLevelSchema,
  description: z.string().max(240).optional(),
});
export type ProposedTopic = z.infer<typeof ProposedTopicSchema>;

export const DomainProposalSchema = z.object({
  id: z.string(),
  proposedName: z.string().min(2).max(80),
  suggestedSlug: z.string().min(2).max(40),
  tagline: z.string().max(220).default(''),
  targetRole: z.string().max(80).default(''),
  rationale: z.string().max(500).default(''),
  accentHex: z.string().default('#06E5C3'),
  secondaryHex: z.string().default('#8B5CF6'),
  iconName: z.string().default('sparkles'),
  proposedByUserId: z.string().nullable().optional(),
  proposedByName: z.string().nullable().optional(),
  upvotes: z.number().int().min(0).default(1),
  status: DomainProposalStatusSchema.default('pending'),
  refinedCurriculum: z.array(ProposedTopicSchema).default([]),
  sttGlossary: z.array(z.string()).default([]),
  adminNotes: z.string().default(''),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type DomainProposal = z.infer<typeof DomainProposalSchema>;

export const CreateDomainProposalBodySchema = z.object({
  proposedName: z.string().min(2).max(80),
  targetRole: z.string().max(80).optional(),
  rationale: z.string().max(500).optional(),
});
export type CreateDomainProposalBody = z.infer<typeof CreateDomainProposalBodySchema>;

export const DomainGenerationJobSchema = z.object({
  id: z.string(),
  proposalId: z.string().nullable().optional(),
  domainSlug: z.string(),
  domainName: z.string(),
  status: z.enum(['queued', 'running', 'completed', 'failed']),
  stage: z.string(),
  progressPct: z.number().int().min(0).max(100),
  lessonsGenerated: z.number().int().min(0),
  questionsGenerated: z.number().int().min(0),
  targetLessons: z.number().int().min(1),
  targetQuestions: z.number().int().min(1),
  logs: z.array(
    z.object({
      ts: z.string(),
      level: z.enum(['info', 'success', 'warn', 'error']),
      message: z.string(),
    })
  ),
  errorMessage: z.string().nullable().optional(),
  startedAt: z.string(),
  completedAt: z.string().nullable().optional(),
});
export type DomainGenerationJob = z.infer<typeof DomainGenerationJobSchema>;
