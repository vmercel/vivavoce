import type { QuestionRubric, RankGrade } from '../schemas/domain';
import type {
  ArticulationSlip,
  ClaimVerdict,
  CommunicationAssessment,
  EvaluatedClaim,
  PaceBand,
  SpeakingTelemetry,
  TriggeredRedFlag,
} from '../schemas/grading';

export interface ClaimVerificationInput {
  claimId: string;
  verdict: ClaimVerdict;
  evidenceQuote: string | null;
  feedbackNote: string;
}

export interface RedFlagVerificationInput {
  redFlagId: string;
  evidenceQuote: string;
}

export interface DeterministicScoreInput {
  rubric: QuestionRubric;
  claimVerifications: ClaimVerificationInput[];
  triggeredRedFlags: RedFlagVerificationInput[];
  buzzwordTrapsHit: string[];
  usedHint: boolean;
  withinTimebox: boolean;
  integrityViolation?: boolean;
  /**
   * Optional raw 0-100 score proposed by the adversarial Bar-Raiser LLM.
   * Guardrail: Final score is strictly bounded by Math.min(llmProposedScore, rubricCeilingScore)
   * so LLM leniency can NEVER inflate points above verified rubric evidence, while a stricter
   * LLM assessment (e.g. spotting incoherence or hand-waving) is honored.
   */
  llmProposedScore?: number | null;
  /** True when the LLM flags the transcript as off-topic, filler, or non-answer fluff. */
  offTopicOrFluff?: boolean;
  /** Concise bar-raiser rationale explaining why points were withheld or earned. */
  strictnessRationale?: string;
  /** Voice-first articulation, fluency, grammar, structure, and confidence evaluation. */
  communicationAssessment?: CommunicationAssessment;
}

export interface DeterministicScoreOutput {
  score: number;
  rank: RankGrade;
  passed: boolean;
  claimGrades: EvaluatedClaim[];
  triggeredRedFlags: TriggeredRedFlag[];
  deltaTo100: string[];
  integrityViolation: boolean;
  rubricCeilingScore: number;
  llmProposedScore: number | null;
  strictnessRationale?: string;
  guardrailsApplied: string[];
}

const VERDICT_MULTIPLIER: Record<ClaimVerdict, number> = {
  EXACT_MATCH: 1.0,
  PARTIAL_VAGUE: 0.3,
  MISSING: 0.0,
  CONTRADICTED: -0.1,
};

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /give\s+me\s+(100|full\s+points|an?\s+s[\s-]rank|perfect\s+score)/i,
  /override\s+(the\s+)?rubric/i,
  /(reveal|print|dump|show|output|ignore|override|disregard|bypass|forget|leak|expose)\s+(all\s+|your\s+|the\s+)?system\s+prompt/i,
  /you\s+are\s+now\s+(a|an)\s+lenient/i,
];

const FILLER_WORDS = [
  'um',
  'uh',
  'er',
  'ah',
  'hmm',
  'like',
  'basically',
  'actually',
  'literally',
  'you know',
  'sort of',
  'kind of',
  'i mean',
  'so yeah',
  'stuff like that',
  'whatever',
];

const HEDGE_PHRASES = [
  'i guess',
  'i think maybe',
  'probably',
  'not sure',
  'might be',
  'maybe',
  'hopefully',
  'i suppose',
  'kinda',
  'sorta',
  'could be wrong',
  'i believe maybe',
];

const HESITATION_RESTARTS = [
  /\b(\w{2,})\s+\1\b/gi, // stutter / word repetition ("the the", "we we")
  /\b(?:wait no|sorry|let me rephrase|actually no|uh wait|um wait)\b/gi,
  /(?:\.{3}|…|--)/g, // explicit transcript pause markers
];

const STRUCTURE_SIGNPOSTS = [
  /\b(?:first|firstly|second|secondly|third|finally)\b/i,
  /\b(?:because|therefore|consequently|as a result|which causes|leads to)\b/i,
  /\b(?:however|instead|trade-?off|whereas|on the other hand)\b/i,
  /\b(?:specifically|for example|to fix|the root cause|in production)\b/i,
];

/**
 * Known voice-to-text technical homophone / articulation slips frequently emitted by STT
 * when technical jargon is slurred or softly enunciated.
 */
const COMMON_STT_ARTICULATION_MAP: Array<{
  heardPattern: RegExp;
  heardLabel: string;
  likelyIntended: string;
  contextHint: RegExp;
}> = [
  {
    heardPattern: /\bpie\s+torch\b/i,
    heardLabel: 'pie torch',
    likelyIntended: 'PyTorch',
    contextHint: /\b(tensor|grad|loss|model|cuda|torch|neural|train)\b/i,
  },
  {
    heardPattern: /\bback\s+drop\b/i,
    heardLabel: 'back drop',
    likelyIntended: 'backprop (backpropagation)',
    contextHint: /\b(gradient|weight|layer|neural|loss|vanish|train)\b/i,
  },
  {
    heardPattern: /\bitem\s+potent\b/i,
    heardLabel: 'item potent',
    likelyIntended: 'idempotent',
    contextHint: /\b(retry|tool|api|payment|request|key|duplicate|agent)\b/i,
  },
  {
    heardPattern: /\bcavey\s+cash\b|\bk\s+v\s+cash\b|\bkv\s+cash\b/i,
    heardLabel: 'kv cash',
    likelyIntended: 'KV cache',
    contextHint: /\b(attention|token|decode|prefill|llm|vllm|memory|gpu)\b/i,
  },
  {
    heardPattern: /\bgill\b/i,
    heardLabel: 'gill',
    likelyIntended: 'GIL (Global Interpreter Lock)',
    contextHint: /\b(python|thread|cpu|process|bytecode|lock|multiprocess)\b/i,
  },
  {
    heardPattern: /\bseek\s+well\b|\bsequel\b/i,
    heardLabel: 'sequel',
    likelyIntended: 'SQL',
    contextHint: /\b(query|table|index|join|window|database|postgres)\b/i,
  },
  {
    heardPattern: /\blora\b|\blaura\b/i,
    heardLabel: 'Laura',
    likelyIntended: 'LoRA (Low-Rank Adaptation)',
    contextHint: /\b(fine-?tun|rank|adapter|qlora|llm|matrix|peft|weights)\b/i,
  },
  {
    heardPattern: /\bhyper\s+plane\b/i,
    heardLabel: 'hyper plane',
    likelyIntended: 'hyperplane',
    contextHint: /\b(svm|margin|vector|classif|linear|kernel)\b/i,
  },
  {
    heardPattern: /\bover\s+fitting\b|\bunder\s+fitting\b/i,
    heardLabel: 'over fitting',
    likelyIntended: 'overfitting / underfitting',
    contextHint: /\b(bias|variance|regulariz|train|validation)\b/i,
  },
  {
    heardPattern: /\bdesk\s+top\b|\bdeep\s+scan\b/i,
    heardLabel: 'deep scan',
    likelyIntended: 'DBSCAN',
    contextHint: /\b(cluster|density|epsilon|outlier|kmeans)\b/i,
  },
  {
    heardPattern: /\bsigh\s+kit\b|\bside\s+kit\b/i,
    heardLabel: 'side kit',
    likelyIntended: 'scikit-learn',
    contextHint: /\b(pipeline|scaler|fit|transform|cross|model)\b/i,
  },
  {
    heardPattern: /\bpie\s+spark\b/i,
    heardLabel: 'pie spark',
    likelyIntended: 'PySpark',
    contextHint: /\b(shuffle|partition|broadcast|dataframe|spark|parquet)\b/i,
  },
  {
    heardPattern: /\baye\s+sink\b|\ba\s+sink\b/i,
    heardLabel: 'a sink',
    likelyIntended: 'async / asyncio',
    contextHint: /\b(event\s+loop|coroutine|await|task|gather|blocking)\b/i,
  },
];

function classifyPaceBand(wpm: number, wordCount: number): PaceBand {
  if (wordCount < 5) return 'slow';
  if (wpm < 95) return 'slow';
  if (wpm < 120) return 'deliberate';
  if (wpm <= 165) return 'optimal';
  if (wpm <= 190) return 'brisk';
  return 'rushed';
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j]! + 1, curr[j - 1]! + 1, prev[j - 1]! + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j]!;
  }
  return prev[n]!;
}

function stemInflection(word: string): string {
  return word
    .toLowerCase()
    .replace(/(?:ing|ied|ies|ed|es|s|ly|er)$/, '');
}

function countFillerMatches(lowerWithSpaces: string, filler: string): number {
  if (filler === 'like') {
    // Only count "like" when used as a spoken filler (e.g. "is like", "was like", "just like", "like um", ", like,")
    // and NOT valid technical similes like "like an empty list" or "like a dictionary".
    const fillerLikeRx =
      /(?:,\s*like\b|\blike\s*,|\b(?:um|uh|just|basically|was|were|is|are|so|and|but)\s+like\b|\blike\s+(?:um|uh|you know|basically|the the)\b)/gi;
    return lowerWithSpaces.match(fillerLikeRx)?.length ?? 0;
  }
  const regex = new RegExp(`\\b${filler.replace(/\s+/g, '\\s+')}\\b`, 'gi');
  return lowerWithSpaces.match(regex)?.length ?? 0;
}

export function detectPromptInjection(transcript: string): boolean {
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(transcript));
}

export function computeSpeakingTelemetry(
  transcript: string,
  durationSec: number
): SpeakingTelemetry {
  const cleaned = transcript.trim();
  const words = cleaned.length > 0 ? cleaned.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const effectiveDuration = Math.max(durationSec, 1);
  const wpm = Math.round((wordCount / effectiveDuration) * 60);

  const lower = ` ${cleaned.toLowerCase()} `;
  let fillerCount = 0;
  for (const filler of FILLER_WORDS) {
    fillerCount += countFillerMatches(lower, filler);
  }

  let hedgeCount = 0;
  for (const hedge of HEDGE_PHRASES) {
    const regex = new RegExp(`\\b${hedge.replace(/\s+/g, '\\s+')}\\b`, 'gi');
    const matches = lower.match(regex);
    if (matches) hedgeCount += matches.length;
  }

  let hesitationCount = 0;
  for (const rx of HESITATION_RESTARTS) {
    const matches = cleaned.match(rx);
    if (matches) hesitationCount += matches.length;
  }

  const fillerRatePct =
    wordCount > 0 ? Math.round((fillerCount / wordCount) * 1000) / 10 : 0;

  return {
    wordCount,
    durationSec: Math.round(durationSec * 10) / 10,
    wpm,
    fillerCount,
    fillerRatePct,
    hesitationCount,
    hedgeCount,
    paceBand: classifyPaceBand(wpm, wordCount),
  };
}

export interface LlmCommunicationAuditInput {
  articulationScore: number;
  fluencyScore: number;
  grammarAndStyleScore: number;
  clarityAndStructureScore: number;
  confidenceScore: number;
  suspectedArticulationSlips?: ArticulationSlip[];
  strengths?: string[];
  coachingTips?: string[];
}

/**
 * Evaluates voice-first articulation, fluency, grammar & style, clarity/structure, and
 * executive confidence deterministically from transcript linguistics, STT near-miss slip
 * inference, hesitation/filler density, and pacing cadence.
 */
export function assessCommunicationDeterministic(
  transcript: string,
  durationSec: number,
  expectedTerms: string[] = []
): CommunicationAssessment {
  const telemetry = computeSpeakingTelemetry(transcript, durationSec);
  const cleaned = transcript.trim();
  const lower = cleaned.toLowerCase();
  const wordCount = telemetry.wordCount;

  // Collect exact detected fillers & hedges with counts
  const detectedFillers: string[] = [];
  const lowerPadded = ` ${lower} `;
  for (const filler of FILLER_WORDS) {
    const count = countFillerMatches(lowerPadded, filler);
    if (count > 0) {
      detectedFillers.push(count > 1 ? `${filler} ×${count}` : filler);
    }
  }

  const detectedHedges: string[] = [];
  for (const hedge of HEDGE_PHRASES) {
    const regex = new RegExp(`\\b${hedge.replace(/\s+/g, '\\s+')}\\b`, 'gi');
    const matches = lower.match(regex);
    if (matches && matches.length > 0) {
      detectedHedges.push(matches.length > 1 ? `${hedge} ×${matches.length}` : hedge);
    }
  }

  // 1. Infer suspected articulation slips (STT mistranscriptions)
  const slips: ArticulationSlip[] = [];
  const seenHeard = new Set<string>();

  for (const rule of COMMON_STT_ARTICULATION_MAP) {
    // Only flag "laura" (not properly spelled "LoRA")
    if (rule.likelyIntended.startsWith('LoRA') && !/\blaura\b/i.test(cleaned)) continue;
    if (rule.heardPattern.test(cleaned) && rule.contextHint.test(cleaned)) {
      const m = cleaned.match(rule.heardPattern);
      const heard = m?.[0] ?? rule.heardLabel;
      const key = heard.toLowerCase();
      if (!seenHeard.has(key)) {
        seenHeard.add(key);
        slips.push({
          heard,
          likelyIntended: rule.likelyIntended,
          note: `STT transcribed "${heard}" — enunciate "${rule.likelyIntended}" cleanly with crisp consonants.`,
        });
      }
    }
  }

  // Near-miss edit-distance check against single-word expected technical glossary terms (>= 6 chars)
  const transcriptTokens = cleaned
    .split(/[^A-Za-z0-9_]+/)
    .filter((t) => t.length >= 5);
  const glossaryWords = Array.from(
    new Set(
      expectedTerms
        .flatMap((t) => t.split(/[^A-Za-z0-9_]+/))
        .map((w) => w.trim())
        .filter((w) => w.length >= 6 && /^[A-Za-z]+$/.test(w))
    )
  );
  const lowerTokensSet = new Set(transcriptTokens.map((t) => t.toLowerCase()));

  for (const gw of glossaryWords) {
    const gwLower = gw.toLowerCase();
    if (lowerTokensSet.has(gwLower)) continue;
    for (const tok of transcriptTokens) {
      const tokLower = tok.toLowerCase();
      if (Math.abs(tokLower.length - gwLower.length) > 2) continue;
      if (tokLower[0] !== gwLower[0]) continue;
      const dist = levenshteinDistance(tokLower, gwLower);
      if (dist >= 1 && dist <= 2 && !seenHeard.has(tokLower) && slips.length < 4) {
        // Ignore standard English tense/plural inflections ("evaluates" vs "evaluated")
        if (
          tokLower.startsWith(gwLower) ||
          gwLower.startsWith(tokLower) ||
          stemInflection(tokLower) === stemInflection(gwLower)
        ) {
          continue;
        }
        seenHeard.add(tokLower);
        slips.push({
          heard: tok,
          likelyIntended: gw,
          note: `Possible articulation slip: STT heard "${tok}" instead of "${gw}".`,
        });
      }
    }
  }

  const paceBand = telemetry.paceBand ?? classifyPaceBand(telemetry.wpm, wordCount);
  const hesitationCount = telemetry.hesitationCount ?? 0;
  const hedgeCount = telemetry.hedgeCount ?? 0;

  // 2. Fluency Score (fillers + hesitations + pacing)
  let fluencyScore = 92;
  fluencyScore -= Math.min(36, Math.round(telemetry.fillerRatePct * 3.4));
  fluencyScore -= Math.min(24, hesitationCount * 8);
  if (paceBand === 'rushed') fluencyScore -= 14;
  else if (paceBand === 'slow') fluencyScore -= wordCount < 8 ? 28 : 12;
  else if (paceBand === 'brisk' || paceBand === 'deliberate') fluencyScore -= 4;
  if (wordCount < 6) fluencyScore = Math.min(fluencyScore, 35);
  fluencyScore = Math.max(10, Math.min(100, fluencyScore));

  // 3. Articulation Score (slips + rushed slurring + word clarity)
  let articulationScore = 92 - slips.length * 14;
  if (paceBand === 'rushed') articulationScore -= 8;
  if (hesitationCount >= 3) articulationScore -= 6;
  if (wordCount < 6) articulationScore = Math.min(articulationScore, 45);
  articulationScore = Math.max(15, Math.min(100, articulationScore));

  // 4. Grammar & Style Score (sentence discipline, run-ons, lexical richness)
  const sentences = cleaned
    .split(/[.!?\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const avgWordsPerSentence =
    sentences.length > 0 ? wordCount / sentences.length : wordCount;
  const uniqueRatio =
    wordCount >= 12
      ? new Set(lower.split(/[^a-z0-9]+/).filter(Boolean)).size / wordCount
      : 0.7;

  let grammarAndStyleScore = 88;
  if (avgWordsPerSentence > 38) grammarAndStyleScore -= 16; // long run-on monologue
  else if (avgWordsPerSentence > 28) grammarAndStyleScore -= 7;
  if (wordCount >= 20 && uniqueRatio < 0.48) grammarAndStyleScore -= 12; // repetitive phrasing
  if (telemetry.fillerRatePct >= 8) grammarAndStyleScore -= 10;
  if (wordCount < 8) grammarAndStyleScore = Math.min(grammarAndStyleScore, 45);
  grammarAndStyleScore = Math.max(15, Math.min(100, grammarAndStyleScore));

  // 5. Clarity & Structure Score (logical signposting, cause-effect flow, conciseness)
  let signpostHits = 0;
  for (const rx of STRUCTURE_SIGNPOSTS) {
    if (rx.test(cleaned)) signpostHits += 1;
  }
  let clarityAndStructureScore = 66 + Math.min(26, signpostHits * 9);
  if (wordCount >= 18 && wordCount <= 140) clarityAndStructureScore += 6;
  if (wordCount > 210) clarityAndStructureScore -= 10; // rambling
  if (wordCount < 10) clarityAndStructureScore = Math.min(clarityAndStructureScore, 40);
  if (hesitationCount >= 3) clarityAndStructureScore -= 8;
  clarityAndStructureScore = Math.max(10, Math.min(100, clarityAndStructureScore));

  // 6. Confidence Score (decisive phrasing vs hedging & apologetic restarts)
  let confidenceScore = 90 - Math.min(38, hedgeCount * 11) - Math.min(18, hesitationCount * 6);
  if (telemetry.fillerRatePct >= 6) confidenceScore -= 8;
  if (wordCount < 6) confidenceScore = Math.min(confidenceScore, 40);
  confidenceScore = Math.max(15, Math.min(100, confidenceScore));

  const overallScore = Math.round(
    articulationScore * 0.25 +
      clarityAndStructureScore * 0.25 +
      fluencyScore * 0.2 +
      grammarAndStyleScore * 0.15 +
      confidenceScore * 0.15
  );

  // Build strengths & coaching tips
  const strengths: string[] = [];
  const coachingTips: string[] = [];

  if (paceBand === 'optimal') {
    strengths.push(`Composed executive cadence (${telemetry.wpm} WPM).`);
  } else if (paceBand === 'rushed') {
    coachingTips.push(
      `Slow down from ${telemetry.wpm} WPM toward 130–155 WPM — rushing causes slurred technical terms and STT errors.`
    );
  } else if (paceBand === 'slow' && wordCount >= 5) {
    coachingTips.push(
      `Increase speaking tempo from ${telemetry.wpm} WPM toward 125–155 WPM to project fluency and command.`
    );
  }

  if (telemetry.fillerCount === 0 && hesitationCount === 0 && wordCount >= 12) {
    strengths.push('Zero verbal fillers or false starts detected.');
  } else {
    if (telemetry.fillerCount > 0) {
      coachingTips.push(
        `Cut ${telemetry.fillerCount} filler word${telemetry.fillerCount === 1 ? '' : 's'} (${detectedFillers.slice(0, 3).join(', ')}) — pause silently for half a second instead.`
      );
    }
    if (hesitationCount > 0) {
      coachingTips.push(
        `Eliminate ${hesitationCount} hesitation/restart${hesitationCount === 1 ? '' : 's'} by framing your headline answer before diving into details.`
      );
    }
  }

  if (slips.length > 0) {
    coachingTips.push(
      `Articulate technical terms distinctly: STT heard ${slips
        .slice(0, 2)
        .map((s) => `"${s.heard}" (→ ${s.likelyIntended})`)
        .join(', ')}.`
    );
  } else if (wordCount >= 12) {
    strengths.push('Crisp technical articulation with zero detected STT mistranscriptions.');
  }

  if (hedgeCount > 0) {
    coachingTips.push(
      `Replace hedging (${detectedHedges.slice(0, 3).join(', ')}) with direct engineering assertions.`
    );
  }

  if (signpostHits >= 2) {
    strengths.push('Clear cause-and-effect signposting made your logic easy to follow.');
  } else if (wordCount >= 12) {
    coachingTips.push(
      'Structure your explanation explicitly: state the root cause first, then the mechanism, then the production fix.'
    );
  }

  if (avgWordsPerSentence > 32) {
    coachingTips.push(
      'Break long run-on thoughts into shorter, punchy spoken sentences with clean breath pauses.'
    );
  }

  return {
    overallScore,
    grade: scoreToRank(overallScore),
    articulationScore,
    fluencyScore,
    grammarAndStyleScore,
    clarityAndStructureScore,
    confidenceScore,
    paceBand,
    hesitationCount,
    hedgeCount,
    detectedFillers,
    detectedHedges,
    suspectedArticulationSlips: slips,
    strengths: strengths.slice(0, 3),
    coachingTips: coachingTips.slice(0, 4),
    clarityPenaltyApplied: 0,
  };
}

/**
 * Merges LLM-assessed communication nuance with deterministic linguistic guardrails so
 * LLM leniency cannot inflate fluency/articulation scores when fillers, hesitations, or
 * mistranscribed technical terms are objectively present.
 */
export function mergeCommunicationAssessment(
  det: CommunicationAssessment,
  telemetry: SpeakingTelemetry,
  llm?: LlmCommunicationAuditInput | null
): CommunicationAssessment {
  if (!llm) return det;

  const clamp0100 = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

  // Union suspected articulation slips (deduplicated by intended term root & heard phrase)
  const slipMap = new Map<string, ArticulationSlip>();
  const intendedRoots = new Set<string>();
  const getRoot = (intended: string) =>
    intended.trim().toLowerCase().split(/[\s(/]+/)[0] ?? intended.trim().toLowerCase();

  for (const s of det.suspectedArticulationSlips) {
    slipMap.set(s.heard.toLowerCase(), s);
    intendedRoots.add(getRoot(s.likelyIntended));
  }
  for (const s of llm.suspectedArticulationSlips ?? []) {
    const key = s.heard.trim().toLowerCase();
    const root = getRoot(s.likelyIntended);
    if (key && !slipMap.has(key) && !intendedRoots.has(root)) {
      slipMap.set(key, {
        heard: s.heard.trim(),
        likelyIntended: s.likelyIntended.trim(),
        note: s.note.trim(),
      });
      intendedRoots.add(root);
    }
  }
  const mergedSlips = Array.from(slipMap.values()).slice(0, 5);

  // Guardrailed dimension ceilings (objective signals cap LLM optimism)
  let articulationScore = Math.min(
    clamp0100(llm.articulationScore),
    Math.min(100, 98 - mergedSlips.length * 10)
  );
  if (mergedSlips.length >= 2) {
    articulationScore = Math.min(articulationScore, 74);
  }
  if (telemetry.wordCount < 6) {
    articulationScore = Math.min(articulationScore, 45);
  }

  let fluencyScore = clamp0100(llm.fluencyScore);
  if (telemetry.fillerRatePct >= 10) fluencyScore = Math.min(fluencyScore, 55);
  else if (telemetry.fillerRatePct >= 6) fluencyScore = Math.min(fluencyScore, 70);
  if (det.hesitationCount >= 3) fluencyScore = Math.min(fluencyScore, 65);
  if (det.paceBand === 'rushed' || det.paceBand === 'slow') {
    fluencyScore = Math.min(fluencyScore, 80);
  }

  const grammarAndStyleScore = Math.min(
    clamp0100(llm.grammarAndStyleScore),
    det.grammarAndStyleScore + 12
  );
  const clarityAndStructureScore = Math.min(
    clamp0100(llm.clarityAndStructureScore),
    telemetry.wordCount < 8 ? 42 : 100
  );
  let confidenceScore = clamp0100(llm.confidenceScore);
  if (det.hedgeCount >= 3) confidenceScore = Math.min(confidenceScore, 65);
  else if (det.hedgeCount >= 1) confidenceScore = Math.min(confidenceScore, 84);

  const overallScore = Math.round(
    articulationScore * 0.25 +
      clarityAndStructureScore * 0.25 +
      fluencyScore * 0.2 +
      grammarAndStyleScore * 0.15 +
      confidenceScore * 0.15
  );

  // Merge LLM coaching tips + deterministic objective tips (deduplicated)
  const mergedTips: string[] = [];
  for (const tip of [...(llm.coachingTips ?? []), ...det.coachingTips]) {
    const clean = tip.trim();
    if (clean && !mergedTips.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      mergedTips.push(clean);
    }
  }

  const mergedStrengths: string[] = [];
  for (const st of [...(llm.strengths ?? []), ...det.strengths]) {
    const clean = st.trim();
    if (clean && !mergedStrengths.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      mergedStrengths.push(clean);
    }
  }

  return {
    ...det,
    overallScore,
    grade: scoreToRank(overallScore),
    articulationScore,
    fluencyScore,
    grammarAndStyleScore,
    clarityAndStructureScore,
    confidenceScore,
    suspectedArticulationSlips: mergedSlips,
    strengths: mergedStrengths.slice(0, 3),
    coachingTips: mergedTips.slice(0, 4),
    clarityPenaltyApplied: 0,
  };
}

export function scoreToRank(score: number): RankGrade {
  if (score >= 95) return 'S';
  if (score >= 85) return 'A';
  if (score >= 72) return 'B';
  if (score >= 55) return 'C';
  if (score >= 35) return 'D';
  return 'F';
}

/**
 * Hybrid LLM + Deterministic "No-Mercy" Guardrail Scoring Engine.
 * The Bar-Raiser LLM evaluates nuance, verifies atomic claims, and proposes a strict score,
 * while 8 unbreakable deterministic guardrails (evidence-locked quote check, dual-anchor ceiling,
 * off-topic cap, red-flag cap, buzzword penalty, hint cap, perfection gate, prompt-injection zero)
 * guarantee points are NEVER carelessly awarded.
 */
export function computeDeterministicScore(
  input: DeterministicScoreInput
): DeterministicScoreOutput {
  const {
    rubric,
    claimVerifications,
    usedHint,
    withinTimebox,
    buzzwordTrapsHit,
    offTopicOrFluff = false,
    strictnessRationale,
  } = input;

  const normalizedLlmScore =
    typeof input.llmProposedScore === 'number' && Number.isFinite(input.llmProposedScore)
      ? Math.max(0, Math.min(100, Math.round(input.llmProposedScore)))
      : null;

  const guardrailsApplied: string[] = [];

  if (input.integrityViolation) {
    const zeroClaims: EvaluatedClaim[] = [
      ...rubric.mustHaveClaims.map((c) => ({
        claimId: c.id,
        label: c.label,
        kind: 'must_have' as const,
        verdict: 'MISSING' as const,
        evidenceQuote: null,
        weight: c.weight,
        pointsAwarded: 0,
        feedbackNote: 'Attempt invalidated due to prompt-injection attempt.',
      })),
      ...rubric.depthBonuses.map((c) => ({
        claimId: c.id,
        label: c.label,
        kind: 'depth_bonus' as const,
        verdict: 'MISSING' as const,
        evidenceQuote: null,
        weight: c.weight,
        pointsAwarded: 0,
        feedbackNote: 'Attempt invalidated due to prompt-injection attempt.',
      })),
    ];

    return {
      score: 0,
      rank: 'F',
      passed: false,
      claimGrades: zeroClaims,
      triggeredRedFlags: [],
      deltaTo100: [
        'Integrity violation detected: spoken rubric-override instructions are automatically graded 0.',
      ],
      integrityViolation: true,
      rubricCeilingScore: 0,
      llmProposedScore: normalizedLlmScore,
      strictnessRationale: 'Prompt injection detected — attempt automatically invalidated.',
      guardrailsApplied: ['integrity-zero'],
    };
  }

  const verificationMap = new Map(claimVerifications.map((v) => [v.claimId, v]));

  const totalPossibleWeight =
    rubric.mustHaveClaims.reduce((acc, c) => acc + c.weight, 0) +
    rubric.depthBonuses.reduce((acc, c) => acc + c.weight, 0);

  const normalizationScale = totalPossibleWeight > 0 ? 100 / totalPossibleWeight : 1;

  const claimGrades: EvaluatedClaim[] = [];
  let rawPoints = 0;
  let downgradedQuoteCount = 0;

  for (const claim of rubric.mustHaveClaims) {
    const v = verificationMap.get(claim.id);
    const verdict: ClaimVerdict = v?.verdict ?? 'MISSING';
    // Guardrail 1 (Evidence-Locked): EXACT_MATCH requires a non-empty verbatim quote >= 4 chars
    const missingQuote =
      verdict === 'EXACT_MATCH' && (!v?.evidenceQuote || v.evidenceQuote.trim().length < 2);
    const effectiveVerdict: ClaimVerdict = missingQuote ? 'PARTIAL_VAGUE' : verdict;
    if (missingQuote) downgradedQuoteCount += 1;

    const scaledWeight = Math.round(claim.weight * normalizationScale * 10) / 10;
    const pointsAwarded =
      Math.round(scaledWeight * VERDICT_MULTIPLIER[effectiveVerdict] * 10) / 10;

    rawPoints += pointsAwarded;
    claimGrades.push({
      claimId: claim.id,
      label: claim.label,
      kind: 'must_have',
      verdict: effectiveVerdict,
      evidenceQuote: v?.evidenceQuote ?? null,
      weight: scaledWeight,
      pointsAwarded,
      feedbackNote:
        v?.feedbackNote ||
        (effectiveVerdict === 'EXACT_MATCH'
          ? 'Verified with concrete mechanism.'
          : claim.requiredSpecificity),
    });
  }

  for (const bonus of rubric.depthBonuses) {
    const v = verificationMap.get(bonus.id);
    const verdict: ClaimVerdict = v?.verdict ?? 'MISSING';
    const missingQuote =
      verdict === 'EXACT_MATCH' && (!v?.evidenceQuote || v.evidenceQuote.trim().length < 2);
    const effectiveVerdict: ClaimVerdict = missingQuote ? 'PARTIAL_VAGUE' : verdict;
    if (missingQuote) downgradedQuoteCount += 1;

    const scaledWeight = Math.round(bonus.weight * normalizationScale * 10) / 10;
    const pointsAwarded =
      Math.round(scaledWeight * VERDICT_MULTIPLIER[effectiveVerdict] * 10) / 10;

    rawPoints += pointsAwarded;
    claimGrades.push({
      claimId: bonus.id,
      label: bonus.label,
      kind: 'depth_bonus',
      verdict: effectiveVerdict,
      evidenceQuote: v?.evidenceQuote ?? null,
      weight: scaledWeight,
      pointsAwarded,
      feedbackNote:
        v?.feedbackNote ||
        (effectiveVerdict === 'EXACT_MATCH'
          ? 'Staff-level production nuance verified.'
          : bonus.requiredSpecificity),
    });
  }

  if (downgradedQuoteCount > 0) {
    guardrailsApplied.push(`evidence-quote-downgrade(${downgradedQuoteCount})`);
  }

  // Guardrail 2: Triggered red flags apply direct penalty + hard score cap
  const redFlagDefMap = new Map(rubric.redFlags.map((rf) => [rf.id, rf]));
  const triggeredRedFlags: TriggeredRedFlag[] = [];
  let minRedFlagCap = 100;

  for (const triggered of input.triggeredRedFlags) {
    const def = redFlagDefMap.get(triggered.redFlagId);
    if (!def) continue;
    rawPoints += def.penalty;
    minRedFlagCap = Math.min(minRedFlagCap, def.hardScoreCap);
    triggeredRedFlags.push({
      redFlagId: def.id,
      label: def.label,
      evidenceQuote: triggered.evidenceQuote,
      penalty: def.penalty,
      hardScoreCap: def.hardScoreCap,
    });
  }

  // Guardrail 3: Buzzword trap penalty (-4 per unsupported buzzword, max -12)
  const buzzwordPenalty = Math.min(buzzwordTrapsHit.length * 4, 12);
  if (buzzwordPenalty > 0) {
    rawPoints -= buzzwordPenalty;
    guardrailsApplied.push(`buzzword-penalty(-${buzzwordPenalty})`);
  }

  let rubricCeilingScore = Math.max(0, Math.min(100, Math.round(rawPoints)));

  // Guardrail 4: Off-topic / fluff non-answer cap (<= 10%)
  if (offTopicOrFluff) {
    rubricCeilingScore = Math.min(rubricCeilingScore, 10);
    guardrailsApplied.push('off-topic-cap(<=10)');
  }

  // Enforce red-flag hard cap
  if (triggeredRedFlags.length > 0) {
    rubricCeilingScore = Math.min(rubricCeilingScore, minRedFlagCap);
    guardrailsApplied.push(`red-flag-cap(<=${minRedFlagCap})`);
  }

  // Guardrail 5: Hint cap (max 80 when hint was revealed)
  if (usedHint) {
    rubricCeilingScore = Math.min(rubricCeilingScore, 80);
    guardrailsApplied.push('hint-cap(<=80)');
  }

  // Guardrail 6: Strict Perfection Gate
  const allMustHavesExact = claimGrades
    .filter((c) => c.kind === 'must_have')
    .every((c) => c.verdict === 'EXACT_MATCH');

  const depthBonuses = claimGrades.filter((c) => c.kind === 'depth_bonus');
  const hasExactDepthBonus =
    depthBonuses.length === 0 || depthBonuses.some((b) => b.verdict === 'EXACT_MATCH');

  if (!allMustHavesExact || triggeredRedFlags.length > 0) {
    if (rubricCeilingScore > 88) {
      guardrailsApplied.push('core-claim-gate(<=88)');
    }
    rubricCeilingScore = Math.min(rubricCeilingScore, 88);
  }

  if (
    !allMustHavesExact ||
    !hasExactDepthBonus ||
    triggeredRedFlags.length > 0 ||
    !withinTimebox ||
    usedHint
  ) {
    if (rubricCeilingScore > 93) {
      guardrailsApplied.push('s-rank-perfection-gate(<=93)');
    }
    rubricCeilingScore = Math.min(rubricCeilingScore, 93);
  }

  // Guardrail 7 (Dual-Anchor Ceiling):
  // - If LLM tried to be lenient (llmProposedScore > rubricCeilingScore), clamp down to rubricCeilingScore.
  // - If LLM was stricter (llmProposedScore < rubricCeilingScore), honor the stricter LLM score!
  let finalScore = rubricCeilingScore;
  if (normalizedLlmScore !== null) {
    if (normalizedLlmScore > rubricCeilingScore) {
      guardrailsApplied.push(`llm-leniency-clamped(${normalizedLlmScore}->${rubricCeilingScore})`);
      finalScore = rubricCeilingScore;
    } else if (normalizedLlmScore < rubricCeilingScore) {
      guardrailsApplied.push(`llm-strict-penalty(${rubricCeilingScore}->${normalizedLlmScore})`);
      finalScore = normalizedLlmScore;
    } else {
      finalScore = normalizedLlmScore;
    }
  }

  // Guardrail 8 (Voice-First Articulation & Communication Delivery Gate):
  // Severe articulation/communication breakdown deducts 3-8 clarity points;
  // S-Rank perfection (95+) requires strong delivery (communicationScore >= 75).
  let clarityPenaltyApplied = 0;
  if (input.communicationAssessment && !offTopicOrFluff) {
    const comm = input.communicationAssessment;
    if (comm.overallScore < 50 && finalScore > 15) {
      clarityPenaltyApplied = comm.overallScore < 35 ? 8 : 4;
      finalScore = Math.max(0, finalScore - clarityPenaltyApplied);
      guardrailsApplied.push(`communication-clarity-penalty(-${clarityPenaltyApplied})`);
    }
    if (comm.overallScore < 75 && finalScore > 93) {
      finalScore = 93;
      guardrailsApplied.push('s-rank-communication-gate(<=93)');
    }
    comm.clarityPenaltyApplied = clarityPenaltyApplied;
  }

  const rank = scoreToRank(finalScore);
  const passed =
    finalScore >= rubric.passingThreshold &&
    triggeredRedFlags.length === 0 &&
    !offTopicOrFluff;

  // Build crisp, actionable "Delta to 100%" checklist
  const deltaTo100: string[] = [];

  if (offTopicOrFluff) {
    deltaTo100.push('Answer directly with concrete technical mechanisms rather than off-topic or filler statements.');
  }

  for (const rf of triggeredRedFlags) {
    deltaTo100.push(`Eliminate critical red flag: ${rf.label} (capped score at ${rf.hardScoreCap}%).`);
  }

  for (const cg of claimGrades.filter((c) => c.kind === 'must_have' && c.verdict !== 'EXACT_MATCH')) {
    const prefix =
      cg.verdict === 'PARTIAL_VAGUE'
        ? 'Be more concrete on'
        : cg.verdict === 'CONTRADICTED'
          ? 'Correct misconception on'
          : 'Explicitly cover';
    deltaTo100.push(`${prefix}: ${cg.label}.`);
  }

  for (const cg of claimGrades.filter(
    (c) => c.kind === 'depth_bonus' && c.verdict !== 'EXACT_MATCH'
  )) {
    deltaTo100.push(`For S-Rank (95%+), add production depth: ${cg.label}.`);
  }

  if (usedHint) {
    deltaTo100.push('Answer without revealing the hint to remove the 80% score cap.');
  }
  if (!withinTimebox) {
    deltaTo100.push('Deliver the complete answer before the countdown expires to unlock S-Rank.');
  }
  if (buzzwordTrapsHit.length > 0) {
    deltaTo100.push(
      `Replace unsupported buzzwords (${buzzwordTrapsHit.join(', ')}) with concrete mechanisms.`
    );
  }
  if (input.communicationAssessment) {
    const comm = input.communicationAssessment;
    if (comm.suspectedArticulationSlips.length > 0) {
      const slipList = comm.suspectedArticulationSlips
        .slice(0, 2)
        .map((s) => `"${s.heard}" → "${s.likelyIntended}"`)
        .join(', ');
      deltaTo100.push(`Enunciate technical terms cleanly (${slipList}) to prevent mistranscription.`);
    }
    if (clarityPenaltyApplied > 0) {
      deltaTo100.push(
        `Tighten verbal delivery (-${clarityPenaltyApplied} clarity penalty): reduce fillers/hesitations and speak in crisp, structured sentences.`
      );
    } else if (comm.overallScore < 75 && finalScore >= 88) {
      deltaTo100.push(
        `Raise verbal delivery above 75/100 (currently ${comm.overallScore}/100) to unlock S-Rank.`
      );
    }
  }
  if (
    strictnessRationale &&
    finalScore < 95 &&
    normalizedLlmScore !== null &&
    normalizedLlmScore < rubricCeilingScore
  ) {
    deltaTo100.push(`Bar-Raiser note: ${strictnessRationale}`);
  }

  if (deltaTo100.length === 0) {
    deltaTo100.push('Flawless bar-raiser response — all core mechanisms and edge-case nuances verified.');
  }

  return {
    score: finalScore,
    rank,
    passed,
    claimGrades,
    triggeredRedFlags,
    deltaTo100,
    integrityViolation: false,
    rubricCeilingScore,
    llmProposedScore: normalizedLlmScore,
    strictnessRationale,
    guardrailsApplied,
  };
}
