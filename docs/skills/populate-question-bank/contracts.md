# Vivavo Content SDK — Exact TypeScript & JSON Contracts

This reference mirrors the authoritative Zod schemas in [`packages/shared/src/schemas/domain.ts`](../../../packages/shared/src/schemas/domain.ts). Use these exact interfaces and copy-paste JSON templates when authoring domains, illustrated lessons, server questions, rubrics, model answers, and all 9 `DiagramSpec` visual artifacts.

> **Tangible Visual Value Rule:** Never draw `architecture-graph` or `pipeline-flow` for simple concept contrasts, formulas, or non-system topics. Reserve `architecture-graph` (`>= 3` real system components) and `pipeline-flow` strictly for multi-component system-design or dataflow architectures (e.g., load balancing, RAG pipelines, RecSys funnels, GPU clusters). Use `comparison-table` for side-by-side factual contrasts and `worked-example` for concrete step-by-step math/formulas.

---

## 1. `DomainDefinition`

### TypeScript Contract
```ts
export interface DomainDefinition {
  slug: string;          // 2-40 chars, kebab-case (e.g. "distributed-systems")
  name: string;          // Full display name (e.g. "Distributed Systems")
  shortName: string;     // Compact tab/chip label (e.g. "DistSys")
  tagline: string;       // 1-sentence production focus summary
  accentHex: string;     // Primary hex color (e.g. "#38BDF8")
  secondaryHex: string;  // Gradient partner hex color (e.g. "#6366F1")
  iconName: string;      // Lucide icon name (e.g. "server", "cpu", "workflow")
  sttGlossary: string[]; // >= 15 domain terms/acronyms for speech-to-text biasing
  topics: Array<{        // 4-5 topics per domain
    slug: string;        // kebab-case unique within domain
    name: string;        // MUST match ServerQuestion.topicName verbatim
    description: string;
  }>;
}
```

### Copy-Paste JSON Template
```json
{
  "slug": "distributed-systems",
  "name": "Distributed Systems",
  "shortName": "DistSys",
  "tagline": "Consensus protocols, quorum replication, backpressure, and partition-tolerant storage.",
  "accentHex": "#0EA5E9",
  "secondaryHex": "#6366F1",
  "iconName": "network",
  "sttGlossary": [
    "Raft", "Paxos", "Linearizability", "Split-Brain", "Fencing Token",
    "Quorum", "Sloppy Quorum", "Read Repair", "Merkle Tree", "WAL",
    "Idempotency Key", "Outbox Pattern", "Circuit Breaker", "Backpressure", "Tail Latency"
  ],
  "topics": [
    {
      "slug": "consensus-coordination",
      "name": "Consensus & Coordination",
      "description": "Raft leader elections, lease safety, fencing tokens, and split-brain prevention."
    },
    {
      "slug": "replication-consistency",
      "name": "Replication & Consistency Models",
      "description": "Quorum tuning, read-your-writes, monotonic reads, and anti-entropy repair."
    },
    {
      "slug": "messaging-delivery",
      "name": "Event Streaming & Delivery Semantics",
      "description": "Idempotent consumers, transactional outbox, consumer lag, and backpressure."
    },
    {
      "slug": "resilience-fault-tolerance",
      "name": "Resilience, Shedding & Failure Modes",
      "description": "Retry storms, adaptive concurrency limits, bulkheads, and grey failures."
    }
  ]
}
```

---

## 2. `LessonCard` (Illustrated Pre-Assessment Cheatsheet)

### TypeScript Contract
```ts
export interface LessonCard {
  id: string;                 // e.g. "python-l1-lesson-01"
  domainSlug: string;         // Must match a DomainDefinition.slug
  order: number;              // Positive contiguous integer: 1..50+ (strictly progressive L1->L5)
  level?: DifficultyLevel;    // 1=Basic, 2=Applied, 3=Engineer, 4=Senior, 5=Principal (10 slides/level)
  moduleName?: string;        // Cohesive curriculum chapter name (e.g. "Models & Graph Search")
  kicker: string;             // 2-3 word technical subsystem tag (e.g. "Mutability", "AsyncIO Profiling")
  title: string;              // Crisp factual topic title <= 58 chars
  howToRead?: string;         // DEFINE / MECHANISM (main slide): core definition, formula, or mechanism (expand acronyms on first use, <= 175 chars)
  actionStep?: string;        // Deep Dive ONLY (optional): clean prose real-world usage note (NEVER semicolon-crushed code duplicating the diagram!)
  factSummary: string;        // Deep Dive ONLY: deeper under-the-hood internals/complexity that does NOT repeat howToRead
  keyTakeaways: string[];     // Deep Dive ONLY: EXACTLY 3 distinct factual rules that do NOT repeat howToRead or productionTrap
  productionTrap: string;     // Main slide amber KEY FACT pill: concrete misconception or failure fact (<= 155 chars)
  diagram: DiagramSpec;       // 100% Self-sufficient tangible visual showing concrete application/output (and both bug + fix on pitfall code cards)
  checkpoint?: {              // Optional 10-second active recall micro-check (every 3-4 slides)
    prompt: string;
    options: [string, string];
    correctIndex: 0 | 1;
    explanation: string;
  };
  readTimeSec: number;        // 15-45 (default 25)
}
```

### Copy-Paste JSON Template
```json
{
  "id": "py-lesson-5",
  "domainSlug": "python",
  "order": 5,
  "kicker": "Latency Forensics",
  "title": "Isolate Local Loop Queueing vs Slow DB in APM Trace",
  "howToRead": "Span #2 (360ms blocked) happens inside uvicorn-loop BEFORE Postgres runs (38ms)—your local event loop is starved, not the DB.",
  "actionStep": "Run py-spy dump to catch the blocking sync call, then move it to asyncio.to_thread() or a ProcessPoolExecutor.",
  "factSummary": "Distributed traces and sampling waterfalls distinguish cooperative event-loop stalls from OS-level GIL contention. When one coroutine runs blocking CPU or synchronous I/O, sibling coroutines stack up behind it with zero overlap.",
  "keyTakeaways": [
    "Staircase-shaped non-overlapping spans inside one process signal event-loop starvation, not downstream slowness.",
    "Long `blocked` spans across multiple worker threads while CPU sits near 100% of one core indicate GIL convoy contention.",
    "Always compare client span duration against server-side handler duration to isolate queueing delay before tuning code."
  ],
  "productionTrap": "Engineers frequently scale downstream database replicas after seeing high P99 client spans, when the actual delay is local asyncio loop queueing before the socket write even leaves the pod.",
  "diagram": {
    "kind": "trace-capture",
    "title": "Datadog APM — AsyncIO Loop Queueing vs Downstream I/O",
    "serviceName": "checkout-api-pod-7",
    "totalDurationMs": 420,
    "traceId": "tr_7a19c04e",
    "spans": [
      {
        "id": "sp-root",
        "label": "POST /v1/quote",
        "service": "uvicorn-loop",
        "startMs": 0,
        "durationMs": 412,
        "depth": 0,
        "status": "warning",
        "detail": "Total request wall time"
      },
      {
        "id": "sp-block",
        "label": "event_loop.wait (blocked by sibling)",
        "service": "uvicorn-loop",
        "startMs": 4,
        "durationMs": 360,
        "depth": 1,
        "status": "blocked",
        "detail": "Coroutine starved while sibling ran sync parse"
      },
      {
        "id": "sp-db",
        "label": "pg.select_pricing_tier",
        "service": "postgres-ro",
        "startMs": 368,
        "durationMs": 38,
        "depth": 1,
        "status": "ok",
        "detail": "Actual DB query took only 38ms"
      }
    ],
    "callout": "360ms of the 412ms request was spent queued on the local event loop before Postgres was even called."
  },
  "readTimeSec": 30
}
```

---

## 3. `ServerQuestion`, `QuestionRubric` & `ModelAnswer`

### TypeScript Contract
```ts
export type DifficultyLevel = 1 | 2 | 3 | 4 | 5;

export interface RubricClaim {
  id: string;                  // Unique within question rubric
  label: string;               // Human-readable atomic criterion
  weight: number;              // Positive number; all claims + bonus should sum to 100
  requiredSpecificity: string; // Exact concrete mechanism required for EXACT_MATCH
  expectedConcepts: string[];  // >= 1 canonical keywords/phrases (not exhaustive, guides verifier)
}

export interface RubricRedFlag {
  id: string;
  label: string;               // Clear description of the dangerous misconception
  triggerPatterns: string[];   // >= 1 phrases/ideas that trigger this red flag
  penalty: number;             // Strictly negative (e.g. -30 or -35)
  hardScoreCap: number;        // MUST be <= 55 (typically 40-50)
}

export interface QuestionRubric {
  rubricVersion: string;       // Default "1.0.0"
  passingThreshold: number;    // 50-95 (use 75 for L1-L3, 78 for L4-L5)
  mustHaveClaims: RubricClaim[]; // 2-3 items (recommended total weight: 85)
  depthBonuses: RubricClaim[];   // EXACTLY 1 item (recommended weight: 15)
  redFlags: RubricRedFlag[];     // 1-2 items (each hardScoreCap <= 55)
  buzzwordTraps: string[];       // 2-3 vague clichés (-4 each, max -12)
}

export interface ModelAnswerKeyElement {
  id: string;
  phrase: string;              // MUST appear VERBATIM (case-insensitive) inside fullAnswer
  category: 'concept' | 'mechanism' | 'tradeoff' | 'metric';
  explanation: string;
}

export interface ModelAnswer {
  summary: string;             // 1-2 sentence executive takeaway
  fullAnswer: string;          // Spoken-ready gold-standard answer containing all keyElement phrases verbatim
  keyElements: ModelAnswerKeyElement[]; // 3-4 items
}

export interface ServerQuestion {
  id: string;                  // Unique kebab-case ID: "{prefix}-l{1-5}-{slug}"
  domainSlug: string;          // Matches DomainDefinition.slug
  topicSlug: string;           // Matches DomainDefinition.topics[].slug
  topicName: string;           // Matches DomainDefinition.topics[].name EXACTLY
  level: DifficultyLevel;      // 1 | 2 | 3 | 4 | 5
  title: string;               // Concrete incident/task headline
  prompt: string;              // Spoken interview prompt with real production context
  constraints: string[];       // Concrete constraints (>= 2 required on L3; recommended on all)
  timeLimitSec: number;        // 20-240 (L1: 45, L2: 60, L3: 90, L4: 120, L5: 150)
  hint: string;                // Nudge toward mechanism without giving away the answer
  diagram: DiagramSpec;        // Interactive visual artifact
  rubric: QuestionRubric;      // Stored in RLS-protected public.question_solutions
  modelAnswer: ModelAnswer;    // Stored in RLS-protected public.question_solutions
  followUpPrompt?: string;     // REQUIRED (>= 10 chars) for L4 and L5
}
```

### Copy-Paste JSON Template (`ServerQuestion`)
```json
{
  "id": "mlops-l2-kubectl-cuda-oom-nccl",
  "domainSlug": "mlops",
  "topicSlug": "gpu-orchestration",
  "topicName": "GPU Infrastructure & Cost Ops",
  "level": 2,
  "title": "Diagnosing Exit Code 137 & NCCL Watchdog Timeout on 8x H100 Pod",
  "prompt": "Your 8-GPU PyTorch DDP training pod crashes every epoch boundary with an Exit Code 137 on Rank 3 and an NCCL watchdog timeout across the remaining ranks. Read the captured pod description and logs, diagnose the root causes, and explain the exact Kubernetes and PyTorch fixes.",
  "constraints": [
    "Must run 8 DDP workers with num_workers=8 DataLoader per rank",
    "Zero host RAM OOMKills or /dev/shm bus errors"
  ],
  "timeLimitSec": 60,
  "hint": "Check the difference between CUDA VRAM OOM and container host-memory / shared-memory limits (`Exit Code 137` and `/dev/shm`).",
  "diagram": {
    "kind": "terminal-log",
    "title": "kubectl describe pod train-ddp-0 + Rank Logs",
    "command": "kubectl describe pod train-ddp-0 && kubectl logs train-ddp-0 --tail=6",
    "environment": "eks-gpu-prod-us-west-2",
    "lines": [
      { "level": "info", "text": "State: Terminated | Reason: OOMKilled | Exit Code: 137" },
      { "level": "warn", "text": "Mounts: /dev/shm -> emptyDir (default 64Mi) | Host RAM Limit: 128Gi" },
      { "ts": "04:12:08", "level": "error", "text": "[Rank 3] Bus error (SIGBUS) / DataLoader worker exited unexpectedly (shm full)" },
      { "ts": "04:22:08", "level": "error", "text": "[Rank 0..7] RuntimeError: [Rank 0] Watchdog caught collective operation timeout: WorkNCCL(AllReduce) ran for 600000ms" }
    ],
    "callout": "Exit Code 137 + /dev/shm 64Mi exhaustion killed one rank; the other 7 hung for 10 minutes waiting at AllReduce."
  },
  "rubric": {
    "rubricVersion": "1.0.0",
    "passingThreshold": 75,
    "mustHaveClaims": [
      {
        "id": "mlops-l2-oom-c1",
        "label": "Distinguish host RAM / /dev/shm exhaustion (Exit Code 137 / SIGBUS) from GPU VRAM OOM",
        "weight": 45,
        "requiredSpecificity": "Identify that Exit Code 137 and SIGBUS come from host cgroup OOMKill and Kubernetes' default 64MB `/dev/shm` being exhausted by PyTorch DataLoader shared-memory IPC—not GPU VRAM.",
        "expectedConcepts": ["Exit Code 137", "host RAM", "cgroup", "/dev/shm", "64MB", "SIGBUS", "DataLoader", "not VRAM"]
      },
      {
        "id": "mlops-l2-oom-c2",
        "label": "Explain why one dead rank triggers NCCL Watchdog Timeout and prescribe concrete K8s/DDP fixes",
        "weight": 40,
        "requiredSpecificity": "Explain that surviving ranks stall at the synchronous `AllReduce` barrier until the 600s NCCL timeout fires; mount a memory-backed `emptyDir` (`medium: Memory`, e.g., 32Gi) at `/dev/shm`, size host RAM limits, and enable `TORCH_NCCL_ASYNC_ERROR_HANDLING=1`.",
        "expectedConcepts": ["AllReduce", "emptyDir", "medium: Memory", "TORCH_NCCL_ASYNC_ERROR_HANDLING", "NCCL timeout", "num_workers"]
      }
    ],
    "depthBonuses": [
      {
        "id": "mlops-l2-oom-b1",
        "label": "Cite `persistent_workers`, `pin_memory` host RAM overhead, or elastic restart with `torchrun`",
        "weight": 15,
        "requiredSpecificity": "Note that `pin_memory=True` with 64 total DataLoader workers multiplies page-locked host RAM pressure, or configure `torchrun` / Elastic fault tolerance to fail fast instead of burning 10 minutes of 8x H100 idle time.",
        "expectedConcepts": ["pin_memory", "page-locked", "torchrun", "elastic", "fail fast", "prefetch_factor"]
      }
    ],
    "redFlags": [
      {
        "id": "mlops-l2-oom-rf1",
        "label": "Misdiagnoses Exit Code 137 as GPU VRAM OOM and only reduces model batch size or adds gradient checkpointing",
        "triggerPatterns": [
          "exit code 137 means CUDA out of memory",
          "just turn on gradient checkpointing to fix SIGBUS",
          "increase NCCL timeout to 30 minutes"
        ],
        "penalty": -30,
        "hardScoreCap": 45
      }
    ],
    "buzzwordTraps": [
      "upgrade to bigger GPUs",
      "just restart the cluster",
      "tune Kubernetes networking blindly"
    ]
  },
  "modelAnswer": {
    "summary": "Exit Code 137 and SIGBUS are host-memory and `/dev/shm` failures—not GPU VRAM OOM; mount a memory-backed `emptyDir` at `/dev/shm`, tune DataLoader workers/RAM, and enable async NCCL error handling.",
    "fullAnswer": "This crash is a host-memory and shared-memory failure, not a CUDA VRAM OOM. Kubernetes defaults `/dev/shm` to 64Mi, so 8 DDP ranks each spawning 8 PyTorch DataLoader workers immediately exhaust shared-memory IPC tensors and host cgroup RAM, triggering SIGBUS and Linux OOMKiller Exit Code 137 on Rank 3. Because DDP `AllReduce` is a synchronous collective barrier, the surviving 7 ranks hang until the 600-second NCCL watchdog timeout fires. Fix it by mounting a dedicated `emptyDir` with `medium: Memory` sized to 16–32Gi at `/dev/shm`, raising host RAM requests/limits (accounting for `pin_memory=True` page-locked buffers and `prefetch_factor`), and setting `TORCH_NCCL_ASYNC_ERROR_HANDLING=1` with `torchrun` so rank deaths fail fast instead of burning 10 minutes of H100 idle time.",
    "keyElements": [
      {
        "id": "mlops-l2-oom-k1",
        "phrase": "defaults `/dev/shm` to 64Mi",
        "category": "mechanism",
        "explanation": "Pinpoints the exact Kubernetes default that causes PyTorch DataLoader SIGBUS crashes."
      },
      {
        "id": "mlops-l2-oom-k2",
        "phrase": "Linux OOMKiller Exit Code 137",
        "category": "concept",
        "explanation": "Separates host cgroup RAM exhaustion from CUDA VRAM OOM."
      },
      {
        "id": "mlops-l2-oom-k3",
        "phrase": "`emptyDir` with `medium: Memory`",
        "category": "mechanism",
        "explanation": "Exact Kubernetes volume spec required to expand `/dev/shm`."
      },
      {
        "id": "mlops-l2-oom-k4",
        "phrase": "`TORCH_NCCL_ASYNC_ERROR_HANDLING=1`",
        "category": "tradeoff",
        "explanation": "Prevents surviving GPUs from idling for 10 minutes on a dead peer."
      }
    ]
  }
}
```

---

## 4. All 9 `DiagramSpec` Templates

### 4.1 `code-cloze`
```json
{
  "kind": "code-cloze",
  "title": "retrieval/hybrid_ranker.py — Reciprocal Rank Fusion",
  "language": "python",
  "lines": [
    { "lineNo": 1, "code": "def rrf_merge(bm25_ids: list[str], dense_ids: list[str], k: int = 60):", "highlight": "focus" },
    { "lineNo": 2, "code": "    scores: dict[str, float] = {}", "highlight": "normal" },
    { "lineNo": 3, "code": "    for ranking in (bm25_ids, dense_ids):", "highlight": "normal" },
    { "lineNo": 4, "code": "        for rank, doc_id in enumerate(ranking, start=1):", "highlight": "normal" },
    { "lineNo": 5, "code": "            scores[doc_id] = scores.get(doc_id, 0.0) + ___1___", "highlight": "blank" },
    { "lineNo": 6, "code": "    return sorted(scores, key=scores.__getitem__, reverse=True)", "highlight": "normal" }
  ],
  "blanks": [
    { "id": "b1", "placeholder": "___1___", "label": "RRF rank-decay contribution" }
  ]
}
```

### 4.2 `architecture-graph`
```json
{
  "kind": "architecture-graph",
  "title": "Multi-Tenant Serving Blueprint",
  "nodes": [
    {
      "id": "gateway",
      "label": "API Gateway",
      "sublabel": "Admission Control",
      "type": "service",
      "x": 16,
      "y": 50,
      "status": "healthy",
      "telemetry": { "RPS": "2,400", "P99": "18 ms" }
    },
    {
      "id": "gpu-pool",
      "label": "vLLM Workers",
      "sublabel": "4x H100",
      "type": "gpu",
      "x": 82,
      "y": 50,
      "status": "critical",
      "telemetry": { "KV Cache": "99.4%", "Waiting": "94 reqs" }
    }
  ],
  "edges": [
    { "from": "gateway", "to": "gpu-pool", "label": "gRPC stream", "style": "critical" }
  ]
}
```
*Allowed `node.type`*: `'service' | 'db' | 'cache' | 'gpu' | 'queue' | 'model' | 'user' | 'alert'`.
*Allowed `node.status`*: `'healthy' | 'warning' | 'critical' | 'blank'`.
*Allowed `edge.style`*: `'solid' | 'dashed' | 'critical'`.

### 4.3 `pipeline-flow`
```json
{
  "kind": "pipeline-flow",
  "title": "Streaming Feature Ingestion Pipeline",
  "stages": [
    { "id": "s1", "label": "Kafka Events", "detail": "120k msg/s raw clicks", "status": "normal" },
    { "id": "s2", "label": "Flink Window Agg", "detail": "Missing watermark -> late drops", "status": "bug" },
    { "id": "s3", "label": "Redis Online Store", "detail": "P99 MGET 4ms", "status": "normal" }
  ],
  "annotation": "Unbounded late events silently corrupt rolling 1h counters."
}
```
*Allowed `stage.status`*: `'normal' | 'blank' | 'bug' | 'bottleneck'`.

### 4.4 `metric-chart`
```json
{
  "kind": "metric-chart",
  "title": "Fraud Model ROC-AUC vs Precision@Top1%",
  "chartType": "line",
  "xLabel": "Model Release",
  "yLabel": "Score (%)",
  "series": [
    {
      "name": "ROC-AUC",
      "color": "#10B981",
      "points": [
        { "x": "v1", "y": 98.4 },
        { "x": "v2", "y": 99.1 }
      ]
    },
    {
      "name": "Precision@1%",
      "color": "#F43F5E",
      "points": [
        { "x": "v1", "y": 62.0 },
        { "x": "v2", "y": 14.5, "anomaly": true }
      ]
    }
  ],
  "callout": "ROC-AUC rose to 99.1% while Precision@1% collapsed to 14.5%."
}
```

### 4.5 `trace-capture` (NEW — Distributed Trace / Flamegraph / Profiler Waterfall)
```json
{
  "kind": "trace-capture",
  "title": "Production RAG Pipeline — 2,505ms TTFT Breakdown",
  "serviceName": "rag-orchestrator-prod",
  "totalDurationMs": 2505,
  "traceId": "tr_4b8e11a9",
  "spans": [
    {
      "id": "root",
      "label": "POST /v1/chat/rag",
      "service": "rag-gateway",
      "startMs": 0,
      "durationMs": 2505,
      "depth": 0,
      "status": "error",
      "detail": "SLA breach (>900ms TTFT)"
    },
    {
      "id": "rewrite",
      "label": "llm.query_rewrite (GPT-4o)",
      "service": "query-rewriter",
      "startMs": 10,
      "durationMs": 420,
      "depth": 1,
      "status": "warning",
      "detail": "Serial LLM hop before search"
    },
    {
      "id": "rerank",
      "label": "cross_encoder.rerank(top_k=100)",
      "service": "reranker-gpu",
      "startMs": 585,
      "durationMs": 780,
      "depth": 1,
      "status": "error",
      "detail": "100 full 1k-tok chunks scored serially"
    },
    {
      "id": "prefill",
      "label": "vllm.prefill (14,200 prompt toks)",
      "service": "vllm-70b",
      "startMs": 1370,
      "durationMs": 1130,
      "depth": 1,
      "status": "blocked",
      "detail": "Uncached system+docs prefill"
    }
  ],
  "callout": "Serial query rewrite (420ms) + top-100 rerank (780ms) + 14k-tok prefill (1,130ms) blow past the 900ms TTFT budget."
}
```
*Invariant*: `spans.length >= 2`, `depth` in `0..4`, `status` in `'ok' | 'warning' | 'error' | 'blocked'`, and `startMs + durationMs <= totalDurationMs` on every span.

### 4.6 `terminal-log` (NEW — Production Incident / K8s / SQL EXPLAIN / vLLM / Profiler Capture)
```json
{
  "kind": "terminal-log",
  "title": "vLLM 0.6 — Live Serving Engine Preemption Log",
  "command": "kubectl logs vllm-llama70b-2 --tail=6",
  "environment": "prod-gpu-us-east-1",
  "lines": [
    { "ts": "14:02:11", "level": "metric", "text": "Avg prompt throughput: 1420 tok/s | Avg gen: 310 tok/s | Running: 42 | Waiting: 118" },
    { "ts": "14:02:11", "level": "warn", "text": "GPU KV cache usage: 99.8% | Prefix cache hit rate: 0.0% (disabled)" },
    { "ts": "14:02:12", "level": "error", "text": "WARNING scheduler: Sequence group req_8821 is preempted by PreemptionMode.RECOMPUTE" },
    { "ts": "14:02:12", "level": "highlight", "text": "Config: max_model_len=131072, max_num_seqs=256, kv_cache_dtype=fp16" }
  ],
  "callout": "KV-cache hit 99.8%, triggering continuous RECOMPUTE preemptions that double prefill compute and stall TPOT."
}
```
*Allowed `line.level`*: `'info' | 'warn' | 'error' | 'metric' | 'highlight' | 'blank'`. (Use `'blank'` for L1 terminal-log cloze questions!)

### 4.7 `matrix-heatmap` (NEW — 2D Numeric Matrix / Confusion / Attention / Drift / Cohort Heatmap)
```json
{
  "kind": "matrix-heatmap",
  "title": "Feature PSI Drift × Cohort Matrix (24h Window)",
  "xAxisLabel": "Production Feature",
  "yAxisLabel": "User Cohort",
  "colLabels": ["device_age", "cart_usd", "vel_1h", "geo_dist"],
  "rowLabels": ["US-Web", "US-iOS18", "EU-Web", "EU-iOS18"],
  "values": [
    [0.03, 0.04, 0.05, 0.02],
    [0.84, 0.05, 0.06, 0.04],
    [0.04, 0.67, 0.04, 0.03],
    [0.88, 0.71, 0.07, 0.05]
  ],
  "unit": "PSI",
  "highlightCell": {
    "row": 3,
    "col": 0,
    "note": "EU-iOS18 device_age PSI=0.88 (privacy nulling) + cart_usd PSI=0.71 (cents vs EUR bug)"
  },
  "callout": "Global PSI looks mild (0.14), masking severe >0.65 drift localized to iOS18 and EU cohorts."
}
```
*Invariants*: `values.length === rowLabels.length`, every `values[r].length === colLabels.length`, and `highlightCell` (if present) satisfies `0 <= row < rowLabels.length` and `0 <= col < colLabels.length`.

### 4.8 `comparison-table` (Structured Side-by-Side Factual Contrast — Replaces Decorative 2-Box Diagrams)
```json
{
  "kind": "comparison-table",
  "title": "Discriminative vs Generative Models",
  "columns": ["Discriminative", "Generative"],
  "rows": [
    { "aspect": "Learns", "values": ["Conditional P(y|x)", "Joint P(x, y) or P(x)"], "highlight": true },
    { "aspect": "Goal", "values": ["Class boundary", "Full data distribution"] },
    { "aspect": "Output", "values": ["Label or probability", "New synthetic samples"] },
    { "aspect": "Examples", "values": ["Logistic Reg, BERT", "GPT, Diffusion, Naive Bayes"] }
  ],
  "callout": "Discriminative models classify directly; generative models learn how data is created and can sample new outputs."
}
```
*Invariants*: `columns.length` in `2..3`, `rows.length` in `2..5`, every `row.values.length === columns.length`.

### 4.9 `worked-example` (Formula + Concrete Inputs + Step-by-Step Calculation + Result)
```json
{
  "kind": "worked-example",
  "title": "A* Priority Score: f(n) = g(n) + h(n)",
  "formula": "f(n) = g(n) + h(n)",
  "given": "Start->A cost g=4, straight-line to Goal h=6; Start->B cost g=5, h=2",
  "steps": [
    { "label": "Node A", "expression": "f(A) = 4 + 6 = 10 (cheap so far, far from goal)" },
    { "label": "Node B", "expression": "f(B) = 5 + 2 = 7 (higher g, much closer to goal)", "highlight": true },
    { "label": "Pick", "expression": "min(10, 7) = 7 -> Expand Node B first" }
  ],
  "result": "A* expands Node B first (f=7 < 10) and guarantees the shortest path when h(n) never overestimates."
}
```
*Invariants*: `steps.length` in `2..4`, non-empty `given` and `result`; `formula` optional.
