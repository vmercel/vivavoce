import type { LessonCard } from '@vivavo/shared';
import { ALL_LESSONS } from './index.js';

/**
 * Explicit Question -> Specific Illustrated Lesson Card mapping.
 * Ensures clicking "Go to Lesson" from Scoring, Swipe-Right History, or Progress Red Flags
 * jumps the learner directly to the exact cheatsheet card covering what they need to master.
 */
export const QUESTION_TO_LESSON_MAP: Record<string, string> = {
  // Python (10 questions -> 6 illustrated lessons)
  'py-l1-mutable-default': 'py-lesson-1',
  'py-l2-asyncio-blocking-loop': 'py-lesson-2',
  'py-l3-streaming-parquet-oom': 'py-lesson-3',
  'py-l4-gunicorn-cow-memory': 'py-lesson-6',
  'py-l5-gil-thread-starvation-warroom': 'py-lesson-4',
  'py-l1-pydantic-frozen-validation': 'py-lesson-1',
  'py-l2-tracemalloc-reference-cycle': 'py-lesson-6',
  'py-l3-async-semaphore-backpressure': 'py-lesson-2',
  'py-l4-pyspy-eventloop-gil-waterfall': 'py-lesson-5',
  'py-l5-oom-fragmentation-warroom': 'py-lesson-6',

  // Machine Learning (10 questions -> 6 illustrated lessons)
  'ml-l1-pipeline-scaler-fit': 'ml-lesson-2',
  'ml-l2-roc-pr-fraud-trap': 'ml-lesson-5',
  'ml-l3-point-in-time-features': 'ml-lesson-2',
  'ml-l4-two-tower-recsys-staleness': 'ml-lesson-3',
  'ml-l5-feedback-loop-collapse': 'ml-lesson-4',
  'ml-l1-group-kfold-patient-leak': 'ml-lesson-2',
  'ml-l2-fraud-confusion-matrix-cost': 'ml-lesson-5',
  'ml-l3-calibration-prior-shift': 'ml-lesson-5',
  'ml-l4-recsys-fanout-trace': 'ml-lesson-6',
  'ml-l5-feature-psi-cohort-warroom': 'ml-lesson-4',

  // Data Science (10 questions -> 6 illustrated lessons)
  'ds-l1-srm-chi-square': 'ds-lesson-6',
  'ds-l2-simpsons-paradox-conversion': 'ds-lesson-6',
  'ds-l3-cuped-variance-reduction': 'ds-lesson-1',
  'ds-l4-network-interference-marketplace': 'ds-lesson-3',
  'ds-l5-peeking-multiple-testing-warroom': 'ds-lesson-2',
  'ds-l1-sql-window-dedup': 'ds-lesson-4',
  'ds-l2-postgres-explain-fanout': 'ds-lesson-5',
  'ds-l3-srm-segment-simpson-matrix': 'ds-lesson-6',
  'ds-l4-did-parallel-trends-matrix': 'ds-lesson-2',
  'ds-l5-heavy-tail-ratio-metric-warroom': 'ds-lesson-1',

  // MLOps (10 questions -> 6 illustrated lessons)
  'mlops-l1-dynamic-batching-slot': 'mlops-lesson-1',
  'mlops-l2-hpa-cpu-gpu-bug': 'mlops-lesson-2',
  'mlops-l3-shadow-canary-rollout': 'mlops-lesson-3',
  'mlops-l4-feature-skew-pipeline': 'mlops-lesson-4',
  'mlops-l5-multi-region-gpu-outage': 'mlops-lesson-4',
  'mlops-l1-readiness-probe-slot': 'mlops-lesson-3',
  'mlops-l2-kubectl-cuda-oom-nccl': 'mlops-lesson-5',
  'mlops-l3-triton-dynamic-batch-trace': 'mlops-lesson-6',
  'mlops-l4-feature-psi-drift-matrix': 'mlops-lesson-4',
  'mlops-l5-nccl-straggler-gpu-warroom': 'mlops-lesson-6',

  // Artificial Intelligence (10 questions -> 6 illustrated lessons)
  'ai-l1-astar-admissible-heuristic': 'ai-lesson-1',
  'ai-l2-rl-reward-hacking': 'ai-lesson-5',
  'ai-l3-mcts-latency-budget': 'ai-lesson-2',
  'ai-l4-agent-loop-runaway': 'ai-lesson-1',
  'ai-l5-offline-rl-ood-warroom': 'ai-lesson-6',
  'ai-l1-td-target-terminal-mask': 'ai-lesson-3',
  'ai-l2-rl-reward-hack-eval-log': 'ai-lesson-5',
  'ai-l3-calibration-uncertainty-matrix': 'ai-lesson-4',
  'ai-l4-multiagent-handoff-trace': 'ai-lesson-1',
  'ai-l5-policy-state-action-warroom': 'ai-lesson-6',

  // Generative AI (10 questions -> 6 illustrated lessons)
  'genai-l1-kv-cache-paged-attention': 'genai-lesson-1',
  'genai-l2-rag-chunk-retrieval-bug': 'genai-lesson-2',
  'genai-l3-lora-vs-rag-tradeoff': 'genai-lesson-3',
  'genai-l4-llm-serving-ttft-tpot': 'genai-lesson-5',
  'genai-l5-indirect-prompt-injection-warroom': 'genai-lesson-4',
  'genai-l1-rrf-fusion-formula': 'genai-lesson-2',
  'genai-l2-vllm-kv-preemption-log': 'genai-lesson-5',
  'genai-l3-rag-waterfall-latency-budget': 'genai-lesson-2',
  'genai-l4-attention-lost-in-middle-heatmap': 'genai-lesson-6',
  'genai-l5-rag-eval-regression-warroom': 'genai-lesson-4',

  // Agentic AI (10 questions -> 6 illustrated lessons)
  'agentic-l1-tool-idempotency': 'agentic-lesson-2',
  'agentic-l1-react-loop-cap': 'agentic-lesson-1',
  'agentic-l2-mcp-auth-scope': 'agentic-lesson-3',
  'agentic-l2-working-memory-bloat': 'agentic-lesson-4',
  'agentic-l3-state-graph-checkpoint': 'agentic-lesson-3',
  'agentic-l3-multi-agent-context-isolation': 'agentic-lesson-4',
  'agentic-l4-sandboxed-code-architecture': 'agentic-lesson-5',
  'agentic-l4-long-term-memory-retrieval': 'agentic-lesson-6',
  'agentic-l5-indirect-injection-warroom': 'agentic-lesson-5',
  'agentic-l5-trajectory-eval-warroom': 'agentic-lesson-6',
};

const LESSON_BY_ID = new Map<string, LessonCard>(ALL_LESSONS.map((l) => [l.id, l]));

export function getRecommendedLessonForQuestion(
  questionId: string,
  fallbackDomainSlug?: string
): LessonCard | undefined {
  const mappedId = QUESTION_TO_LESSON_MAP[questionId];
  if (mappedId) {
    const found = LESSON_BY_ID.get(mappedId);
    if (found) return found;
  }
  if (fallbackDomainSlug) {
    return ALL_LESSONS.find((l) => l.domainSlug === fallbackDomainSlug);
  }
  return undefined;
}
