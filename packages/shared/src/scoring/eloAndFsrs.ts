import type { DifficultyLevel, EloTier, RankGrade } from '../schemas/domain';

export function eloToTier(elo: number): EloTier {
  if (elo >= 1900) return 'Principal';
  if (elo >= 1650) return 'Diamond';
  if (elo >= 1450) return 'Platinum';
  if (elo >= 1250) return 'Gold';
  if (elo >= 1050) return 'Silver';
  return 'Bronze';
}

export function computeEloDelta(params: {
  currentElo: number;
  score: number;
  level: DifficultyLevel;
  hasRedFlag: boolean;
  isFirstAttempt: boolean;
  mode: 'practice' | 'ranked' | 'daily-sprint' | 'mock-interview';
}): number {
  const { currentElo, score, level, hasRedFlag, isFirstAttempt, mode } = params;
  // Practice retries still reward small Elo bumps only if breaking new ground; ranked hits full K-factor
  const modeMultiplier = mode === 'ranked' || mode === 'mock-interview' ? 1.0 : 0.6;
  const retryMultiplier = isFirstAttempt ? 1.0 : 0.4;
  const questionDifficultyElo = 900 + level * 220; // L1=1120 .. L5=2000

  const expectedScore =
    1 / (1 + Math.pow(10, (questionDifficultyElo - currentElo) / 400));

  // Strict mapping: <72 is a clear loss; 75 is slim win; 95+ is strong win
  let actualPerformance = 0;
  if (score >= 95) actualPerformance = 1.0;
  else if (score >= 85) actualPerformance = 0.82;
  else if (score >= 75) actualPerformance = 0.6;
  else if (score >= 60) actualPerformance = 0.3;
  else actualPerformance = 0.0;

  if (hasRedFlag) {
    actualPerformance = Math.min(actualPerformance, 0.15);
  }

  const kFactor = 36 * modeMultiplier * retryMultiplier;
  let delta = Math.round(kFactor * (actualPerformance - expectedScore));

  // Enforce strict rule: never gain Elo on a failing score (<75) or red flag
  if (score < 75 || hasRedFlag) {
    delta = Math.min(delta, mode === 'practice' ? -2 : -8);
  } else {
    delta = Math.max(delta, 3);
  }

  return delta;
}

export function computeXpEarned(params: {
  score: number;
  rank: RankGrade;
  level: DifficultyLevel;
  comboCount: number;
  isNewBest: boolean;
}): number {
  const { score, rank, level, comboCount, isNewBest } = params;
  const base = Math.round((score / 100) * (35 + level * 18));
  const rankBonus = rank === 'S' ? 40 : rank === 'A' ? 20 : rank === 'B' ? 10 : 0;
  const comboMultiplier = comboCount >= 4 ? 2.0 : comboCount >= 2 ? 1.5 : 1.0;
  const bestBonus = isNewBest ? 15 : 0;
  return Math.max(10, Math.round((base + rankBonus + bestBonus) * comboMultiplier));
}

export interface FsrsCardState {
  stabilityDays: number;
  difficulty: number; // 1..10
  lapses: number;
  dueAtIso: string;
}

/**
 * Lightweight Free Spaced Repetition Scheduler (FSRS-inspired) for missed interview concepts.
 */
export function scheduleNextFsrsReview(
  prev: FsrsCardState | null,
  score: number,
  now: Date = new Date()
): FsrsCardState {
  // Rating: 1=Again (<60), 2=Hard (60-74), 3=Good (75-89), 4=Easy (90-100)
  const rating = score >= 90 ? 4 : score >= 75 ? 3 : score >= 60 ? 2 : 1;

  let stabilityDays = prev?.stabilityDays ?? 1;
  let difficulty = prev?.difficulty ?? 5;
  let lapses = prev?.lapses ?? 0;

  if (rating === 1) {
    lapses += 1;
    stabilityDays = 0.5; // Review again in 12 hours
    difficulty = Math.min(10, difficulty + 1.2);
  } else if (rating === 2) {
    stabilityDays = Math.max(1, stabilityDays * 1.2);
    difficulty = Math.min(10, difficulty + 0.4);
  } else if (rating === 3) {
    stabilityDays = Math.max(2, stabilityDays * 2.2);
    difficulty = Math.max(1, difficulty - 0.3);
  } else {
    stabilityDays = Math.max(5, stabilityDays * 3.4);
    difficulty = Math.max(1, difficulty - 0.8);
  }

  const dueMs = now.getTime() + stabilityDays * 24 * 60 * 60 * 1000;
  return {
    stabilityDays: Math.round(stabilityDays * 10) / 10,
    difficulty: Math.round(difficulty * 10) / 10,
    lapses,
    dueAtIso: new Date(dueMs).toISOString(),
  };
}

export function computeReadinessScore(params: {
  avgScore: number;
  coverageRatio: number; // 0..1
  redFlagRate: number; // 0..1
  daysSinceLastPractice: number;
}): number {
  const { avgScore, coverageRatio, redFlagRate, daysSinceLastPractice } = params;
  const decayFactor = Math.exp(-Math.max(0, daysSinceLastPractice - 2) / 28);
  const raw =
    (avgScore * 0.62 + coverageRatio * 100 * 0.38 - redFlagRate * 28) * decayFactor;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

export interface SpacedRepetitionCandidate<T> {
  item: T;
  id: string;
  /** Progressive difficulty tier (1..5) for deterministic curriculum ordering. */
  level?: number;
  /** Curriculum sequence position (e.g. topic index or recommended lesson order). */
  curriculumOrder?: number;
  attemptCount: number;
  hasPassedBefore: boolean;
  bestScore: number | null;
  lastPassed: boolean;
  hasRecentRedFlag: boolean;
  fsrsDueAtIso: string | null;
}

/**
 * Computes a probabilistic sampling weight for Arena question selection:
 * - Failed / Red-Flag questions: highest weight (10.0 - 12.0)
 * - Unseen questions: high weight (8.0)
 * - Previously correct AND FSRS spaced-repetition due: reinforcement boost (5.5)
 * - Previously correct AND NOT yet due: lowest weight (0.25 for S-Rank, 0.65 for passed)
 */
export function computeArenaSamplingWeight(
  candidate: Omit<SpacedRepetitionCandidate<unknown>, 'item' | 'id'>,
  now: Date = new Date()
): number {
  const {
    attemptCount,
    hasPassedBefore,
    bestScore,
    lastPassed,
    hasRecentRedFlag,
    fsrsDueAtIso,
  } = candidate;

  // Never seen -> strong priority in randomized discovery
  if (attemptCount === 0) {
    return 8.0;
  }

  // Last attempt failed or triggered a critical red flag -> highest priority to repair gaps
  if (!lastPassed || hasRecentRedFlag || (bestScore !== null && bestScore < 75)) {
    return hasRecentRedFlag ? 12.0 : 10.0;
  }

  // User has answered correctly before: check FSRS spaced-repetition due timestamp
  const dueMs = fsrsDueAtIso ? Date.parse(fsrsDueAtIso) : Number.NaN;
  const isFsrsDue = Number.isFinite(dueMs) && dueMs <= now.getTime();

  if (hasPassedBefore && isFsrsDue) {
    // Spaced repetition window arrived -> resurface to reinforce long-term memory
    return 5.5;
  }

  // Previously correct & NOT due for spaced repetition -> least chance of appearing
  if (bestScore !== null && bestScore >= 95) {
    return 0.2;
  }
  if (bestScore !== null && bestScore >= 85) {
    return 0.45;
  }
  return 0.7;
}

/**
 * Deterministic Progressive Curriculum Ordering with FSRS Reinforcement (Zero Randomization).
 *
 * Ensures structured, progressive learning and long-term retention:
 * 1. Pinned question (`pinFirstId`) always stays at index 0.
 * 2. Active Progressive Queue (unattempted, failed/red-flag retries, or FSRS-due reviews)
 *    appears first, strictly ordered by difficulty tier (`level ASC`) and curriculum sequence
 *    (`curriculumOrder ASC`), so learners progress systematically without random topic whiplash.
 * 3. Already-mastered questions whose FSRS review window is not yet due sit at the back
 *    in progressive order until they become due for spaced-repetition reinforcement.
 */
export function orderQuestionsWithSpacedRepetition<T>(
  candidates: SpacedRepetitionCandidate<T>[],
  options: {
    now?: Date;
    /** Kept for backward compatibility; ignored now that ordering is strictly deterministic. */
    rng?: () => number;
    pinFirstId?: string | null;
  } = {}
): T[] {
  const now = options.now ?? new Date();
  const pinFirstId = options.pinFirstId ?? null;

  const pinned = pinFirstId ? candidates.find((c) => c.id === pinFirstId) : undefined;
  const pool = pinned ? candidates.filter((c) => c.id !== pinned.id) : candidates;

  const ranked = pool.map((candidate, originalIndex) => {
    const dueMs = candidate.fsrsDueAtIso ? Date.parse(candidate.fsrsDueAtIso) : Number.NaN;
    const isFsrsDue = Number.isFinite(dueMs) && dueMs <= now.getTime();
    const isMasteredNotDue =
      candidate.attemptCount > 0 &&
      candidate.hasPassedBefore &&
      candidate.lastPassed &&
      !candidate.hasRecentRedFlag &&
      (candidate.bestScore === null || candidate.bestScore >= 75) &&
      !isFsrsDue;

    // Queue 0: Active progressive learning (unseen, retry/failed, or FSRS-due reinforcement)
    // Queue 1: Mastered & not yet due for review (deferred to end)
    const queueBucket = isMasteredNotDue ? 1 : 0;
    const level = candidate.level ?? 1;
    const curriculumOrder = candidate.curriculumOrder ?? originalIndex;

    return {
      item: candidate.item,
      queueBucket,
      level,
      curriculumOrder,
      originalIndex,
    };
  });

  ranked.sort(
    (a, b) =>
      a.queueBucket - b.queueBucket ||
      a.level - b.level ||
      a.curriculumOrder - b.curriculumOrder ||
      a.originalIndex - b.originalIndex
  );

  const ordered = ranked.map((entry) => entry.item);
  return pinned ? [pinned.item, ...ordered] : ordered;
}
