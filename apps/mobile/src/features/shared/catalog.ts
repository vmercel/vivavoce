import type { Href } from 'expo-router';
import type {
  BillingAndReferralStatus,
  DifficultyLevel,
  DomainSlug,
  EloTier,
  UserAnalyticsPayload,
} from '@vivavo/shared';
import type { DomainCatalogItem, LeaderboardResponse } from '../../core';

export interface LaunchDomainMeta {
  slug: 'python' | 'ml' | 'data-science' | 'mlops' | 'ai' | 'genai' | 'agentic-ai';
  name: string;
  shortName: string;
  tagline: string;
  defaultTopics: { slug: string; name: string; description: string }[];
}

export const LAUNCH_DOMAINS: LaunchDomainMeta[] = [
  {
    slug: 'python',
    name: 'Python Engineering',
    shortName: 'Python',
    tagline: 'GIL, asyncio, memory model, generators, typing & runtime internals',
    defaultTopics: [
      { slug: 'concurrency', name: 'GIL & Asyncio', description: 'Event loops, threads & processes' },
      { slug: 'memory', name: 'Memory & GC', description: 'Refcounting, cycles & __slots__' },
      { slug: 'internals', name: 'Data Model', description: 'Descriptors, metaclasses & MRO' },
      { slug: 'perf', name: 'Performance', description: 'Generators, NumPy & profiling' },
    ],
  },
  {
    slug: 'ml',
    name: 'Machine Learning',
    shortName: 'ML',
    tagline: 'Bias-variance, regularization, boosting, calibration & leakage',
    defaultTopics: [
      { slug: 'generalization', name: 'Generalization', description: 'Bias-variance & CV leakage' },
      { slug: 'trees', name: 'GBDT & Trees', description: 'XGBoost, LightGBM & split math' },
      { slug: 'optimization', name: 'Optimization', description: 'Losses, gradients & calibration' },
      { slug: 'features', name: 'Feature Eng', description: 'Encoding, scaling & drift' },
    ],
  },
  {
    slug: 'data-science',
    name: 'Data Science',
    shortName: 'Data Sci',
    tagline: 'A/B testing, power analysis, causal inference, SQL & metrics',
    defaultTopics: [
      { slug: 'ab-testing', name: 'A/B Testing', description: 'SRM, CUPED, peaking & power' },
      { slug: 'causal', name: 'Causal Inference', description: 'DiD, propensity & confounders' },
      { slug: 'metrics', name: 'Metric Design', description: 'North stars, guardrails & ratios' },
      { slug: 'stats', name: 'Probability', description: 'Bayes, tails & sampling bias' },
    ],
  },
  {
    slug: 'mlops',
    name: 'MLOps & Systems',
    shortName: 'MLOps',
    tagline: 'Feature stores, serving latency, shadow deploys, drift & GPUs',
    defaultTopics: [
      { slug: 'serving', name: 'Model Serving', description: 'Batching, p99 & autoscaling' },
      { slug: 'features', name: 'Feature Stores', description: 'Online/offline skew & point-in-time' },
      { slug: 'monitoring', name: 'Observability', description: 'PSI, concept drift & rollback' },
      { slug: 'pipelines', name: 'CI/CD & Data', description: 'Lineage, shadow & canary deploys' },
    ],
  },
  {
    slug: 'ai',
    name: 'AI & Deep Learning',
    shortName: 'AI / DL',
    tagline: 'Transformers, attention math, backprop, distributed training & FP8',
    defaultTopics: [
      { slug: 'transformers', name: 'Transformers', description: 'Attention, RoPE & LayerNorm' },
      { slug: 'training', name: 'Training Dynamics', description: 'AdamW, stability & vanishing grads' },
      { slug: 'distributed', name: 'Distributed DL', description: 'FSDP, TP, PP & ZeRO stages' },
      { slug: 'efficiency', name: 'Quantization', description: 'FlashAttention, LoRA & mixed precision' },
    ],
  },
  {
    slug: 'genai',
    name: 'GenAI & LLMs',
    shortName: 'GenAI',
    tagline: 'RAG retrieval, KV cache, vLLM, evals, safety & RLHF',
    defaultTopics: [
      { slug: 'rag', name: 'RAG Systems', description: 'Hybrid search, rerankers & chunking' },
      { slug: 'inference', name: 'LLM Inference', description: 'KV cache, PagedAttention & speculative' },
      { slug: 'evals', name: 'Evals & Safety', description: 'LLM-as-judge, groundedness & guardrails' },
      { slug: 'alignment', name: 'Post-Training', description: 'SFT, DPO, RLHF & tool calling' },
    ],
  },
  {
    slug: 'agentic-ai',
    name: 'Agentic AI',
    shortName: 'Agentic',
    tagline: 'ReAct loops, MCP, graph orchestration, memory, HITL & sandboxing',
    defaultTopics: [
      { slug: 'agent-core-loop-taxonomy', name: 'Agent Core Loop & Taxonomy', description: 'Workflows vs autonomous agents' },
      { slug: 'mcp-integrations', name: 'Model Context Protocol (MCP)', description: 'Tool/resource servers & auth' },
      { slug: 'multi-agent-topologies', name: 'Multi-Agent Topologies', description: 'Supervisor, handoffs & context isolation' },
      { slug: 'agent-security-privilege', name: 'Agent Security & Sandboxing', description: 'Least privilege, HITL & microVMs' },
    ],
  },
];

export const TARGET_ROLES = [
  { id: 'ML Engineer', label: 'ML Engineer', subtitle: 'Modeling, training pipelines & production ML' },
  { id: 'GenAI Engineer', label: 'GenAI Engineer', subtitle: 'RAG, LLM inference, fine-tuning & eval harnesses' },
  { id: 'Agentic AI Engineer', label: 'Agentic AI Engineer', subtitle: 'Tool calling, MCP, multi-agent graphs & safety' },
  { id: 'Data Scientist', label: 'Data Scientist', subtitle: 'Experimentation, causal inference & product metrics' },
  { id: 'MLOps Architect', label: 'MLOps Architect', subtitle: 'Serving infra, feature stores & GPU orchestration' },
  { id: 'Python Staff', label: 'Python Staff', subtitle: 'Runtime internals, concurrency & systems craft' },
] as const;

export const INTERVIEW_HORIZONS = [
  { id: '2w', label: '2 Weeks', days: 14, hint: 'High-intensity sprint' },
  { id: '1m', label: '1 Month', days: 30, hint: 'Structured bar prep' },
  { id: '3m', label: '3 Months', days: 90, hint: 'Deep mastery climb' },
  { id: 'always', label: 'Always Sharp', days: null, hint: 'Continuous calibration' },
] as const;

export interface RoleGauntlet {
  id: string;
  title: string;
  roleTag: string;
  primaryDomain: DomainSlug;
  domains: DomainSlug[];
  durationMinutes: number;
  questionCount: number;
  levelRange: string;
  description: string;
}

export const ROLE_GAUNTLETS: RoleGauntlet[] = [
  {
    id: 'mock-senior-ml',
    title: 'Senior ML Engineer',
    roleTag: 'L4–L5 Bar',
    primaryDomain: 'ml',
    domains: ['ml', 'python', 'mlops'],
    durationMinutes: 18,
    questionCount: 5,
    levelRange: 'L3 → L5',
    description: 'Feature leakage forensics, calibration under shift, and serving latency trade-offs.',
  },
  {
    id: 'mock-genai-systems',
    title: 'GenAI Systems Engineer',
    roleTag: 'High Demand',
    primaryDomain: 'genai',
    domains: ['genai', 'ai', 'mlops'],
    durationMinutes: 20,
    questionCount: 5,
    levelRange: 'L3 → L5',
    description: 'KV cache memory math, hybrid RAG reranking, hallucination evals & vLLM throughput.',
  },
  {
    id: 'mock-data-scientist',
    title: 'Data Scientist',
    roleTag: 'Product & Causal',
    primaryDomain: 'data-science',
    domains: ['data-science', 'ml', 'python'],
    durationMinutes: 15,
    questionCount: 5,
    levelRange: 'L2 → L4',
    description: 'Sample ratio mismatch, CUPED variance reduction, network interference & metric design.',
  },
  {
    id: 'mock-mlops-lead',
    title: 'MLOps Lead',
    roleTag: 'Infra & Scale',
    primaryDomain: 'mlops',
    domains: ['mlops', 'python', 'genai'],
    durationMinutes: 20,
    questionCount: 5,
    levelRange: 'L3 → L5',
    description: 'Online-offline feature skew, canary rollbacks, GPU saturation & zero-downtime deploys.',
  },
  {
    id: 'mock-staff-python',
    title: 'Staff Python Engineer',
    roleTag: 'Internals Bar',
    primaryDomain: 'python',
    domains: ['python', 'mlops'],
    durationMinutes: 15,
    questionCount: 5,
    levelRange: 'L2 → L5',
    description: 'GIL contention, asyncio starvation, cyclic GC pauses & high-throughput worker pools.',
  },
];

export const ELO_TIER_STYLES: Record<
  EloTier,
  { color: string; bg: string; border: string; label: string }
> = {
  Bronze: {
    color: '#D97706',
    bg: 'rgba(217, 119, 6, 0.14)',
    border: 'rgba(217, 119, 6, 0.42)',
    label: 'Bronze',
  },
  Silver: {
    color: '#CBD5E1',
    bg: 'rgba(203, 213, 225, 0.14)',
    border: 'rgba(203, 213, 225, 0.40)',
    label: 'Silver',
  },
  Gold: {
    color: '#FBBF24',
    bg: 'rgba(251, 191, 36, 0.15)',
    border: 'rgba(251, 191, 36, 0.45)',
    label: 'Gold',
  },
  Platinum: {
    color: '#38BDF8',
    bg: 'rgba(56, 189, 248, 0.15)',
    border: 'rgba(56, 189, 248, 0.45)',
    label: 'Platinum',
  },
  Diamond: {
    color: '#A78BFA',
    bg: 'rgba(167, 139, 250, 0.16)',
    border: 'rgba(167, 139, 250, 0.48)',
    label: 'Diamond',
  },
  Principal: {
    color: '#06E5C3',
    bg: 'rgba(6, 229, 195, 0.16)',
    border: 'rgba(6, 229, 195, 0.55)',
    label: 'Principal',
  },
};

export function buildLessonHref(
  domainSlug: string,
  params?: {
    mode?: 'domain' | 'daily-sprint' | 'weakness' | 'mock';
    level?: DifficultyLevel | null;
    lessonId?: string;
    returnToQuestionId?: string;
  }
): Href {
  const qs = new URLSearchParams();
  if (params?.mode) qs.set('mode', params.mode);
  if (params?.level) qs.set('level', String(params.level));
  if (params?.lessonId) qs.set('lessonId', params.lessonId);
  if (params?.returnToQuestionId) {
    qs.set('returnToQuestionId', params.returnToQuestionId);
  }
  const queryStr = qs.toString();
  const path = `/lesson/${encodeURIComponent(domainSlug)}${queryStr ? `?${queryStr}` : ''}`;
  return path as Href;
}

export function buildSessionHref(
  domainSlug: string,
  params?: {
    mode?: 'domain' | 'daily-sprint' | 'weakness' | 'mock';
    level?: DifficultyLevel | null;
    questionId?: string;
  }
): Href {
  const qs = new URLSearchParams();
  if (params?.mode) qs.set('mode', params.mode);
  if (params?.level) qs.set('level', String(params.level));
  if (params?.questionId) qs.set('questionId', params.questionId);
  const queryStr = qs.toString();
  const path = `/session/${encodeURIComponent(domainSlug)}${queryStr ? `?${queryStr}` : ''}`;
  return path as Href;
}

export function formatCountdownLabel(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Always Sharp';
  const target = new Date(isoDate);
  if (Number.isNaN(target.getTime())) return 'Always Sharp';
  const diffDays = Math.ceil((target.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 'Interview Ready';
  if (diffDays === 1) return '1 day left';
  return `${diffDays} days left`;
}

export function formatRelativeTime(isoDate: string): string {
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return '';
  const diffMin = Math.max(0, Math.round((Date.now() - ts) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.round(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function getFallbackDomains(): DomainCatalogItem[] {
  return LAUNCH_DOMAINS.map((d) => ({
    slug: d.slug,
    name: d.name,
    shortName: d.shortName,
    tagline: d.tagline,
    accentHex: '#06E5C3',
    secondaryHex: '#8B5CF6',
    iconName: d.slug,
    sttGlossary: [],
    topics: d.defaultTopics,
    questionCount: 15,
    lessonCompleted: false,
    lessonCount: 4,
    levelCounts: { 1: 3, 2: 3, 3: 3, 4: 3, 5: 3 },
    attemptedCount: 0,
    masteredCount: 0,
    readinessScore: 0,
    elo: 1100,
    tier: 'Silver',
    progress: {
      domainSlug: d.slug,
      elo: 1100,
      tier: 'Silver',
      readinessScore: 0,
      attemptedCount: 0,
      masteredCount: 0,
      sRankCount: 0,
      averageScore: 0,
      topicScores: d.defaultTopics.map((t) => ({
        topicSlug: t.slug,
        topicName: t.name,
        masteryPct: 0,
      })),
    },
  }));
}

export function getFallbackAnalytics(): UserAnalyticsPayload {
  return {
    overallReadiness: 0,
    totalXp: 0,
    accountLevel: 1,
    currentStreakDays: 0,
    longestStreakDays: 0,
    streakFreezes: 2,
    totalAttempts: 0,
    sRankRatePct: 0,
    rankDistribution: { S: 0, A: 0, B: 0, C: 0, D: 0, F: 0 },
    domainProgress: LAUNCH_DOMAINS.map((d) => ({
      domainSlug: d.slug,
      elo: 1100,
      tier: 'Silver',
      readinessScore: 0,
      attemptedCount: 0,
      masteredCount: 0,
      sRankCount: 0,
      averageScore: 0,
      topicScores: d.defaultTopics.map((t) => ({
        topicSlug: t.slug,
        topicName: t.name,
        masteryPct: 0,
      })),
    })),
    readinessTrend: [],
    activityHeatmap: [],
    recurringRedFlags: [],
    speakingSummary: {
      avgWpm: 0,
      avgFillerRatePct: 0,
      avgDurationSec: 0,
    },
    dueReviewCount: 0,
    recentHistory: [],
  };
}

export function getFallbackLeaderboard(displayName = 'You'): LeaderboardResponse {
  const standings: LeaderboardResponse['standings'] = [
    {
      rank: 1,
      userId: 'seed-1',
      displayName: 'Elena Rostova',
      targetRole: 'GenAI Systems Engineer',
      tier: 'Principal',
      elo: 1945,
      weeklyXp: 2480,
      sRankCount: 14,
      isCurrentUser: false,
    },
    {
      rank: 2,
      userId: 'seed-2',
      displayName: 'Marcus Vance',
      targetRole: 'Senior ML Engineer',
      tier: 'Diamond',
      elo: 1780,
      weeklyXp: 2120,
      sRankCount: 11,
      isCurrentUser: false,
    },
    {
      rank: 3,
      userId: 'seed-3',
      displayName: 'Priya Nair',
      targetRole: 'MLOps Lead',
      tier: 'Diamond',
      elo: 1690,
      weeklyXp: 1840,
      sRankCount: 9,
      isCurrentUser: false,
    },
    {
      rank: 4,
      userId: 'seed-you',
      displayName,
      targetRole: 'ML Engineer',
      tier: 'Silver',
      elo: 1120,
      weeklyXp: 320,
      sRankCount: 1,
      isCurrentUser: true,
    },
  ];
  return {
    leagueName: 'Strict Mastery League · Obsidian',
    standings,
    entries: standings,
    mockInterviewTracks: [],
    currentUserRank: 4,
  };
}

export function getFallbackBillingStatus(displayName?: string): BillingAndReferralStatus {
  const cleanName = (displayName || 'ALEX')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 4) || 'ALEX';
  return {
    tier: 'free',
    monthlyPriceUsd: 0,
    unlockedMaxLevel: 1,
    bonusPoints: 150,
    referralCode: `VIV-${cleanName}42`,
    inviteCount: 0,
    pointsPerInvite: 250,
    nextLevelUnlockCost: 250,
    nextLockedLevel: 2,
    plans: [
      {
        id: 'free',
        name: 'Starter Free',
        priceMonthlyUsd: 0,
        priceYearlyUsd: 0,
        features: [
          'Level 1 Apprentice Cloze across all 6 domains',
          'Illustrated pre-assessment cheatsheets',
          'Earn +250 bonus pts/invite to unlock L2–L5 free',
        ],
      },
      {
        id: 'pro',
        name: 'Starter Pro',
        priceMonthlyUsd: 2,
        priceYearlyUsd: 18,
        badge: 'MOST POPULAR',
        features: [
          'Unlock all 5 levels (L1 Cloze → L5 War-Room)',
          'Unlimited strict voice grading & transcripts',
          'FSRS Weakness Crusher & Role Mock Interviews',
        ],
      },
      {
        id: 'team',
        name: 'Career Accelerator',
        priceMonthlyUsd: 5,
        priceYearlyUsd: 48,
        badge: 'FAST TRACK',
        features: [
          'Everything in Starter Pro ($2/mo)',
          'Priority LLM bar-raiser rubric escalation',
          'Unlimited L5 Principal Boss War-Rooms & analytics',
        ],
      },
    ],
  };
}
