import type { LessonCard } from '@vivavo/shared';

export const GENAI_LESSONS: LessonCard[] = [
  {
    id: 'genai-lesson-1',
    domainSlug: 'genai',
    order: 1,
    kicker: 'LLM Inference Physics',
    title: 'Prefill (Compute-Bound) vs Decode (Memory-Bandwidth-Bound)',
    howToRead:
      'Look at the red anomaly cliff: decode stalls on HBM bandwidth until continuous batching lifts token throughput per GPU.',
    actionStep:
      'Enable chunked prefill + PagedAttention continuous batching, and quantize weights/KV-cache (FP8/AWQ) to speed up decode TPOT.',
    factSummary:
      'Autoregressive Transformer serving operates in two opposite hardware regimes. **Prefill** multiplies the entire input prompt in parallel, saturating GPU Tensor Cores (driving Time-to-First-Token, TTFT), whereas **Decode** emits one token at a time while streaming all model weights and KV cache from HBM on every step (driving Time-Per-Output-Token, TPOT).',
    keyTakeaways: [
      'TTFT scales with prompt compute (prefill tokens); TPOT at low batch scales with weight + KV bytes divided by GPU HBM bandwidth.',
      'KV-cache size grows linearly with `batch_size * seq_len * layers * kv_heads`—Grouped-Query Attention (GQA) shrinks KV footprint 4x–8x.',
      'Batching decode steps dramatically increases tokens/sec throughput with minor TPOT cost until you saturate either HBM capacity or compute.',
    ],
    productionTrap:
      'Benchmarking an LLM server at concurrency=1 and assuming throughput scales linearly ignores KV-cache VRAM ceilings and prefill-vs-decode scheduling interference under real load.',
    diagram: {
      kind: 'metric-chart',
      title: 'GPU Utilization Profile — Prefill vs Autoregressive Decode',
      chartType: 'bar',
      xLabel: 'Inference Phase',
      yLabel: 'Hardware Utilization (%)',
      series: [
        {
          name: 'Tensor Core Compute (%)',
          color: '#06E5C3',
          points: [
            { x: 'Prefill (4k)', y: 88 },
            { x: 'Decode (B=1)', y: 4, anomaly: true },
            { x: 'Decode (B=32)', y: 52 },
          ],
        },
        {
          name: 'HBM Bandwidth (%)',
          color: '#8B5CF6',
          points: [
            { x: 'Prefill (4k)', y: 34 },
            { x: 'Decode (B=1)', y: 91, anomaly: true },
            { x: 'Decode (B=32)', y: 94 },
          ],
        },
      ],
      callout: 'Decode at B=1 pegs HBM bandwidth at 91% while leaving 96% of Tensor Core compute idle.',
    },
    readTimeSec: 35,
  },
  {
    id: 'genai-lesson-2',
    domainSlug: 'genai',
    order: 2,
    kicker: 'Retrieval Architecture',
    title: 'Decoupling RAG Failures: Retrieval Recall vs Generator Faithfulness',
    howToRead:
      'Check where the pipeline breaks: if gold chunks miss Top-K (Stage 2), prompt engineering the LLM (Stage 4) fixes nothing.',
    actionStep:
      'Measure Recall@K + MRR separately from Faithfulness; add hybrid BM25+dense retrieval and a cross-encoder reranker over top 25.',
    factSummary:
      'When a RAG assistant hallucinates, teams often waste weeks tweaking the system prompt when the true evidence never even entered the top-K context window. Debugging RAG systematically requires scoring retrieval recall and generator groundedness independently.',
    keyTakeaways: [
      'Measure Retrieval independently (`Recall@K`, `MRR`, `NDCG`) before touching prompts—no LLM can ground answers on missing passages.',
      'Measure Generation independently via Context Faithfulness (every claim supported by retrieved chunks) and Answer Relevance.',
      'Enforce metadata filtering (tenant, freshness, doc version) inside the index query rather than relying on post-generation prompt rules.',
    ],
    productionTrap:
      'Stuffing 40 noisy chunks into a 128k context window degrades answer accuracy ("lost in the middle") and inflates TTFT/cost far more than retrieving 5–8 sharply reranked chunks.',
    diagram: {
      kind: 'pipeline-flow',
      title: 'Decomposed Production RAG Stack & Failure Isolation',
      stages: [
        { id: 'g1', label: 'Structured Ingest', detail: 'Clean parsing + ACL metadata', status: 'normal' },
        { id: 'g2', label: 'Recall Stage', detail: 'Target high Recall@50', status: 'normal' },
        { id: 'g3', label: 'Precision Stage', detail: 'Rerank -> tight top-K context', status: 'bottleneck' },
        { id: 'g4', label: 'Grounded Synthesis', detail: 'Strict citations + abstention', status: 'normal' },
      ],
      annotation: 'Always localize errors: Recall@K low -> fix ingest/retrieval; Recall high but wrong answer -> fix prompt/model.',
    },
    readTimeSec: 30,
  },
  {
    id: 'genai-lesson-3',
    domainSlug: 'genai',
    order: 3,
    kicker: 'Adaptation Ladder',
    title: 'When to Use Context Engineering vs SFT/LoRA vs Preference Alignment',
    howToRead:
      'Follow the escalation ladder: red-flagged SFT/LoRA adds retraining drag if the gap is merely missing fresh facts or prompt format.',
    actionStep:
      'Fix knowledge/freshness with RAG + prompts first; use SFT/LoRA for strict domain syntax/latency, and DPO for refusal/style alignment.',
    factSummary:
      'Each LLM customization layer solves a different failure mode and carries a distinct maintenance cost. Climb the adaptation ladder strictly from cheapest and most reversible (context & tools) up to parametric tuning (LoRA/SFT and DPO) only when evals prove a lower layer hit its ceiling.',
    keyTakeaways: [
      'Context & Retrieval: best for dynamic facts, per-user permissions, verifiable citations, and instant updates without retraining.',
      'SFT / LoRA: best for teaching consistent output style, specialized domain reasoning, or distilling a frontier model into a fast cheap 7B–14B model.',
      'DPO / GRPO: best for sharpening behavioral boundaries (conciseness, refusal calibration, tool-use discipline) where contrastive pairs beat single gold labels.',
    ],
    productionTrap:
      'Fine-tuning a model to patch broken prompts or stale knowledge creates an expensive retraining treadmill while often degrading general instruction-following capability.',
    diagram: {
      kind: 'architecture-graph',
      title: 'The LLM Adaptation Escalation Ladder',
      nodes: [
        {
          id: 'base',
          label: 'Pretrained LLM',
          sublabel: 'General Capabilities',
          type: 'model',
          x: 14,
          y: 50,
          status: 'healthy',
          telemetry: {
            'Rule': 'Start at top, escalate on eval gap',
            'Baseline': 'Zero-shot + golden eval set',
          },
        },
        {
          id: 'ctx',
          label: 'Context & RAG',
          sublabel: 'Non-Parametric Layer',
          type: 'cache',
          x: 56,
          y: 18,
          status: 'healthy',
          telemetry: {
            'Best For': 'Live facts, ACLs, citations',
            'Iteration Speed': 'Minutes (no GPU train)',
            'Risk': 'Context window noise',
          },
        },
        {
          id: 'sft',
          label: 'SFT / LoRA',
          sublabel: 'Supervised Adaptation',
          type: 'gpu',
          x: 56,
          y: 50,
          status: 'warning',
          telemetry: {
            'Best For': 'Format, style, small-model distillation',
            'Data Need': '500–10k curated trajectories',
            'Risk': 'Catastrophic forgetting / staleness',
          },
        },
        {
          id: 'dpo',
          label: 'DPO / RLVR',
          sublabel: 'Preference & Verifier Tuning',
          type: 'service',
          x: 56,
          y: 82,
          status: 'healthy',
          telemetry: {
            'Best For': 'Refusal, safety, verifiable reasoning',
            'Data Need': 'Chosen vs rejected pairs / verifiers',
            'Risk': 'Reward over-optimization / verbosity',
          },
        },
      ],
      edges: [
        { from: 'base', to: 'ctx', label: '1. Facts & Grounding', style: 'solid' },
        { from: 'base', to: 'sft', label: '2. Behavior & Cost', style: 'dashed' },
        { from: 'base', to: 'dpo', label: '3. Alignment Polish', style: 'dashed' },
      ],
    },
    readTimeSec: 35,
  },
  {
    id: 'genai-lesson-4',
    domainSlug: 'genai',
    order: 4,
    kicker: 'Evals & Reliability',
    title: 'Tiered CI Evals: Deterministic Checks Before LLM-as-a-Judge',
    howToRead:
      'Lines 3–6 run zero-cost JSON schema, citation-ID, and latency assertions BEFORE calling an expensive LLM judge.',
    actionStep:
      'Gate every PR with deterministic programmatic checks first, and swap A/B order on LLM judges to cancel position bias.',
    factSummary:
      'Vibe-checking 5 prompts before shipping guarantees silent regressions on edge cases. Reliable GenAI teams run a fast deterministic assertion layer on every PR and reserve calibrated LLM-as-a-Judge scoring—with bias mitigations—for open-ended semantic rubrics.',
    keyTakeaways: [
      'Gate every PR on cheap deterministic checks first: JSON schema validity, tool-arg types, citation existence, and latency/token budgets.',
      'Use rubric-anchored LLM judges on a versioned golden set, calibrating judge agreement against human raters (Cohen\'s kappa >= 0.75).',
      'Neutralize LLM-judge biases (position bias, verbosity bias, self-preference) via A/B swap testing and atomic binary claim rubrics instead of vague 1–10 scales.',
    ],
    productionTrap:
      'Asking an LLM judge to rate responses "from 1 to 10 for quality" rewards longer, fluffier answers and drifts unpredictably across model checkpoints.',
    diagram: {
      kind: 'code-cloze',
      title: 'evals/ci_gate.py — Two-Tier Deterministic + Calibrated Judge',
      language: 'python',
      lines: [
        { lineNo: 1, code: 'def eval_candidate(resp: str, retrieved_ids: set[str], golden: Case) -> bool:', highlight: 'normal' },
        { lineNo: 2, code: '    # Tier 1: Fast deterministic assertions (zero LLM cost, 100% reproducible)', highlight: 'focus' },
        { lineNo: 3, code: '    parsed = AuditSchema.model_validate_json(resp)', highlight: 'focus' },
        { lineNo: 4, code: '    assert set(parsed.citations).issubset(retrieved_ids), "Fabricated citation!"', highlight: 'focus' },
        { lineNo: 5, code: '', highlight: 'normal' },
        { lineNo: 6, code: '    # Tier 2: Pairwise judge with A/B position swap to neutralize position bias', highlight: 'normal' },
        { lineNo: 7, code: '    ab = judge_pair(golden.baseline, resp, rubric=golden.atomic_claims)', highlight: 'normal' },
        { lineNo: 8, code: '    ba = judge_pair(resp, golden.baseline, rubric=golden.atomic_claims)', highlight: 'normal' },
        { lineNo: 9, code: '    return ab == "B" and ba == "A"', highlight: 'focus' },
      ],
      blanks: [],
    },
    readTimeSec: 30,
  },
  {
    id: 'genai-lesson-5',
    domainSlug: 'genai',
    order: 5,
    kicker: 'LLM Serving Ops',
    title: 'Reading vLLM Serving Logs: KV-Cache Pressure & Preemption Thrash',
    howToRead:
      'Log shows `GPU KV cache usage: 99.4%` + `Preempted (RECOMPUTE): 14`—admitted sequences are thrashing and recomputing prompts.',
    actionStep:
      'Lower `--max-num-seqs`, enable `--enable-prefix-caching` + FP8 KV-cache, and cap max output tokens so cache stays <= 85%.',
    factSummary:
      'PagedAttention eliminates static KV fragmentation, but over-admitting concurrent long prompts still saturates physical KV blocks. Reading vLLM engine telemetry early prevents silent preemption storms that double prefill compute and ruin decode smoothness.',
    keyTakeaways: [
      'Watch `GPU KV cache usage` approaching 95–99% alongside `PreemptionMode.RECOMPUTE` warnings—every preemption discards and re-prefills thousands of tokens.',
      'Enable Automatic Prefix Caching (`--enable-prefix-caching`) and prefix-aware replica routing whenever requests share system prompts or documents.',
      'Use FP8 KV-cache quantization on H100/Ada GPUs, right-sized `--max-model-len`, and `--enable-chunked-prefill` to balance TTFT and TPOT cleanly.',
    ],
    productionTrap:
      'Raising `--max-num-seqs` when the `Waiting` queue grows counter-intuitively *reduces* throughput once KV-cache crosses 98%, because admitted requests immediately thrash in `RECOMPUTE` loops.',
    diagram: {
      kind: 'terminal-log',
      title: 'vLLM Telemetry — Healthy Saturation vs KV Preemption Thrash',
      command: 'kubectl logs vllm-worker-0 | grep -E "KV cache|Preemption|Running"',
      environment: 'prod-llm-inference',
      lines: [
        { level: 'highlight', text: 'HEALTHY:  Running: 36 | Waiting: 4  | KV cache: 78.4% | Prefix hit: 84.2% | Preemptions: 0' },
        { level: 'info', text: '  -> Steady TPOT ~24ms, zero wasted re-prefill compute' },
        { level: 'error', text: 'THRASH:   Running: 72 | Waiting: 130 | KV cache: 99.8% | Prefix hit: 0.0%  | RECOMPUTE: 19/10s' },
        { level: 'warn', text: '  -> Over-admission evicted active KV blocks; enable prefix caching, FP8 KV, and cap concurrency' },
      ],
      callout: 'Zero preemptions at 75–85% KV utilization consistently beats 99.8% thrashing in both throughput and P99 TPOT.',
    },
    readTimeSec: 30,
  },
  {
    id: 'genai-lesson-6',
    domainSlug: 'genai',
    order: 6,
    kicker: 'Context Engineering',
    title: 'Long-Context Recall Heatmaps & the Lost-in-the-Middle Curve',
    howToRead:
      'The highlighted middle-position cell drops sharply vs start/end cells once prompt length crosses 32k tokens.',
    actionStep:
      'Rerank top 5–8 chunks instead of stuffing 40, and place highest-relevance evidence at the very start or end of the prompt.',
    factSummary:
      'A model\'s advertised context window (128k–1M tokens) is an upper memory limit, not a guarantee of uniform reasoning accuracy. Empirically, attention sinks and positional decay create a U-shaped recall curve that penalizes facts buried in the middle of long prompts.',
    keyTakeaways: [
      'Keep working RAG contexts compact (typically 4k–16k high-precision reranked tokens) rather than stuffing raw 100k+ token dumps.',
      'Place the highest-relevance retrieved passages at the start and end of the prompt (primacy/recency ordering) instead of burying them mid-context.',
      'Benchmark long-context upgrades using a 2D depth × length multi-needle matrix (RULER/NIAH) rather than single-fact tests.',
    ],
    productionTrap:
      'Assuming long-context models make hybrid retrieval and reranking obsolete leads to 5×–10× higher TTFT and token spend alongside steep middle-document recall drops.',
    diagram: {
      kind: 'matrix-heatmap',
      title: 'Typical U-Shaped Positional Recall (%) Across Prompt Depth × Length',
      xAxisLabel: 'Fact Depth in Context',
      yAxisLabel: 'Prompt Length',
      colLabels: ['0% Start', '25%', '50% Mid', '75%', '100% End'],
      rowLabels: ['4k', '16k', '64k', '128k'],
      values: [
        [98, 96, 95, 96, 97],
        [96, 91, 86, 90, 95],
        [94, 79, 61, 76, 92],
        [91, 64, 43, 60, 89],
      ],
      unit: '% recall',
      highlightCell: {
        row: 3,
        col: 2,
        note: 'U-shaped trough: 50% Mid drops to 43% at 128k while Start/End stay near 90%.',
      },
      callout: 'Effective context length is defined by the middle-position recall trough—not the maximum token limit.',
    },
    readTimeSec: 30,
  },
];
