import type { ServerQuestion } from '@vivavo/shared';

export const PYTHON_EXTENDED_QUESTIONS: ServerQuestion[] = [
  {
    id: 'py-l1-pydantic-frozen-validation',
    domainSlug: 'python',
    topicSlug: 'typing-packaging',
    topicName: 'Type Systems & Reliability',
    level: 1,
    title: 'Preventing Silent Coercion & In-Place Mutation in Pydantic v2 Configs',
    prompt:
      'A payments risk service silently coerced `"false"` or `"100.9"` into unintended types and let middleware mutate a shared `RiskPolicy` config in-place across requests. Speak the exact code for both blanks in this Pydantic v2 model and explain why each flag matters.',
    constraints: [
      'Must reject implicit string-to-int/bool coercion at API boundaries',
      'Policy instances must be immutable and safe to hash or cache across requests',
    ],
    timeLimitSec: 45,
    hint: 'Recall the Pydantic v2 `ConfigDict` flags that disable loose type coercion and block attribute reassignment.',
    diagram: {
      kind: 'code-cloze',
      title: 'schemas/risk_policy.py — Hardening Pydantic v2 Model',
      language: 'python',
      lines: [
        { lineNo: 1, code: 'from pydantic import BaseModel, ConfigDict, Field', highlight: 'normal' },
        { lineNo: 2, code: 'class RiskPolicy(BaseModel):', highlight: 'focus' },
        { lineNo: 3, code: '    model_config = ConfigDict(___1___, ___2___)', highlight: 'blank' },
        { lineNo: 4, code: '    max_amount_cents: int = Field(gt=0)', highlight: 'normal' },
        { lineNo: 5, code: '    require_3ds: bool = True', highlight: 'normal' },
        { lineNo: 6, code: '    blocked_bins: tuple[str, ...] = ()', highlight: 'normal' },
      ],
      blanks: [
        { id: 'blank-1', placeholder: '___1___', label: 'Reject implicit type coercion' },
        { id: 'blank-2', placeholder: '___2___', label: 'Prevent post-init attribute mutation' },
      ],
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'py-ext-l1-c1',
          label: 'Specify `strict=True` in `ConfigDict` to block silent coercion',
          weight: 45,
          requiredSpecificity: 'Specify `strict=True` inside `ConfigDict(...)` so Pydantic v2 raises a `ValidationError` instead of coercing strings/floats into `int` or `bool`.',
          expectedConcepts: ['strict=True', 'ConfigDict', 'ValidationError', 'coercion', 'strict mode'],
        },
        {
          id: 'py-ext-l1-c2',
          label: 'Specify `frozen=True` to block in-place mutation and enable hashing',
          weight: 40,
          requiredSpecificity: 'Specify `frozen=True` so post-initialization attribute writes raise `ValidationError` and the model becomes hashable for caches like `lru_cache`.',
          expectedConcepts: ['frozen=True', 'immutable', 'attribute assignment', 'hashable', 'mutation'],
        },
      ],
      depthBonuses: [
        {
          id: 'py-ext-l1-b1',
          label: 'Explain shallow immutability (why `tuple` beats `list`) or `extra="forbid"`',
          weight: 15,
          requiredSpecificity: 'Point out that `frozen=True` only prevents attribute rebinding (not mutating an inner `list`), which is why `blocked_bins` uses `tuple[str, ...]`, or recommend `extra="forbid"` to reject typos in config keys.',
          expectedConcepts: ['tuple', 'shallow', 'rebinding', 'extra="forbid"', 'forbid', 'inner list'],
        },
      ],
      redFlags: [
        {
          id: 'py-ext-l1-rf1',
          label: 'Claims `frozen=True` deeply freezes nested lists or uses deprecated v1 `allow_mutation` without noticing coercion',
          triggerPatterns: [
            'frozen makes nested lists immutable too',
            'Python type hints enforce strict types at runtime automatically',
            'just cast everything with str and int manually',
          ],
          penalty: -30,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['use TypeScript instead', 'just write unit tests', 'add a decorator'],
    },
    modelAnswer: {
      summary:
        'Set `model_config = ConfigDict(strict=True, frozen=True)` so Pydantic v2 rejects implicit type coercion and blocks attribute mutation across requests.',
      fullAnswer:
        'Fill blank 1 with `strict=True` and blank 2 with `frozen=True` inside `ConfigDict`. Setting `strict=True` disables Pydantic v2 lax coercion so malformed strings or floats raise a `ValidationError` instead of silently turning into booleans or truncated integers. Setting `frozen=True` blocks post-init attribute reassignment across shared requests and makes the model hashable for caches. Note that `frozen=True` is shallow—it stops attribute rebinding, not mutating a nested list—which is why `blocked_bins` is a `tuple[str, ...]`, and pairing it with `extra="forbid"` catches mistyped config keys at startup.',
      keyElements: [
        {
          id: 'py-ext-l1-k1',
          phrase: '`strict=True`',
          category: 'mechanism',
          explanation: 'Stops silent lax coercion of strings/floats at runtime boundaries.',
        },
        {
          id: 'py-ext-l1-k2',
          phrase: '`frozen=True`',
          category: 'mechanism',
          explanation: 'Enforces immutability and hashability for cached policy objects.',
        },
        {
          id: 'py-ext-l1-k3',
          phrase: '`frozen=True` is shallow',
          category: 'tradeoff',
          explanation: 'Explains why immutable containers like tuples are still required for nested fields.',
        },
        {
          id: 'py-ext-l1-k4',
          phrase: '`extra="forbid"`',
          category: 'concept',
          explanation: 'Prevents silent config drift when callers send unrecognized fields.',
        },
      ],
    },
  },
  {
    id: 'py-l2-tracemalloc-reference-cycle',
    domainSlug: 'python',
    topicSlug: 'internals-memory',
    topicName: 'CPython Internals & Memory',
    level: 2,
    title: 'Diagnosing Unbounded Request-Buffer Leak via `tracemalloc` Capture',
    prompt:
      'Your long-lived FastAPI worker climbs by 45MB every hour until Kubernetes OOMKills it at 2GB. Inspect this production `tracemalloc` diff and `gc` terminal capture, pinpoint the exact leak mechanism, and explain how to fix it cleanly.',
    constraints: [
      'Must keep per-session callback registration without breaking existing hooks',
      'RSS must stay flat over 7-day uptime without periodic pod restarts',
    ],
    timeLimitSec: 60,
    hint: 'Look at the top `tracemalloc` allocation site (`SessionRegistry`), `bound method` closures, and why objects survive Gen2 GC.',
    diagram: {
      kind: 'terminal-log',
      title: 'Live Worker — tracemalloc Snapshot Diff (+60 min)',
      command: 'python -m tools.heap_probe --pid 412 --top 5',
      environment: "prod-api-worker-04 (CPython 3.11)",
      lines: [
        { ts: '11:00:02', level: 'info', text: '[Snapshot T0 -> T+60m] RSS: 412 MiB -> 698 MiB | Traced Python heap: +241.6 MiB' },
        { ts: '11:00:02', level: 'highlight', text: '#1 hooks/registry.py:44: +198.4 MiB (count=18,420, avg=11.0 KiB) -> _callbacks[tenant].append(self.on_event)' },
        { ts: '11:00:03', level: 'warn', text: '#2 middleware/ctx.py:19: +41.2 MiB (count=18,420) -> RequestContext(raw_body=bytes(...))' },
        { ts: '11:00:03', level: 'metric', text: 'gc.get_count()=(12, 4, 91) | Gen2 survivors: +36,840 | gc.garbage: 0' },
        { ts: '11:00:03', level: 'error', text: 'objgraph.find_backref_chain(RequestContext): module.SessionRegistry._callbacks -> bound method -> RequestContext' },
      ],
      callout: 'gc.garbage is 0, yet 18,420 completed RequestContext objects remain strongly reachable from module-level _callbacks.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'py-ext-l2-c1',
          label: 'Identify strong references from module-level `_callbacks` via bound methods pinning `RequestContext`',
          weight: 45,
          requiredSpecificity: 'Explain that appending `self.on_event` (a bound method) into a module-global `_callbacks` registry holds a strong reference to `self` (`RequestContext` and its `raw_body`), keeping completed requests permanently reachable so neither refcounting nor cyclic GC can collect them.',
          expectedConcepts: ['bound method', 'strong reference', 'module-level', '_callbacks', 'reachable', 'RequestContext', 'self'],
        },
        {
          id: 'py-ext-l2-c2',
          label: 'Fix via explicit deregistration (`try/finally` / context manager) or `weakref.WeakMethod` / `WeakSet`',
          weight: 40,
          requiredSpecificity: 'Unregister callbacks deterministically in a `try/finally` block or context manager when the request finishes, and/or store weak references using `weakref.WeakMethod` (because plain `weakref.ref(self.on_event)` dies immediately on temporary bound methods).',
          expectedConcepts: ['weakref.WeakMethod', 'WeakSet', 'unregister', 'finally', 'context manager', 'weak reference'],
        },
      ],
      depthBonuses: [
        {
          id: 'py-ext-l2-b1',
          label: 'Explain why `gc.garbage == 0` and why `weakref.ref(bound_method)` fails silently',
          weight: 15,
          requiredSpecificity: 'Clarify that `gc.garbage` is 0 because these objects are not uncollectable cycles—they are live strongly-rooted objects—and note that plain `weakref.ref(self.on_event)` immediately becomes dead because the bound method wrapper has refcount 1 unless `WeakMethod` is used.',
          expectedConcepts: ['gc.garbage', 'strongly rooted', 'WeakMethod', 'temporary bound method', 'PEP 442'],
        },
      ],
      redFlags: [
        {
          id: 'py-ext-l2-rf1',
          label: 'Recommends calling `gc.collect()` in a cron loop or blames Python GC being disabled',
          triggerPatterns: [
            'call gc.collect after every request to free it',
            'Python garbage collector is broken so restart pods hourly',
            'gc.garbage is zero so there is no Python leak',
          ],
          penalty: -30,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['increase pod memory limit', 'tune garbage collector thresholds', 'switch to Go'],
    },
    modelAnswer: {
      summary:
        'A module-level `_callbacks` list stores bound methods (`self.on_event`), pinning every completed `RequestContext` strongly in memory; unregister in `try/finally` and use `weakref.WeakMethod`.',
      fullAnswer:
        'This is a classic strong-reference retention leak, not an uncollectable GC cycle—which is why `gc.garbage` is 0. Each request appends the bound method `self.on_event` into the module-global `SessionRegistry._callbacks` registry. Because a bound method holds a strong reference to `self`, every finished `RequestContext` and its `raw_body` payload stay permanently reachable from module globals, surviving Gen2 GC forever. Fix it by pairing registration with deterministic deregistration in a `try/finally` context manager at request end, and store listener references via `weakref.WeakMethod` (not plain `weakref.ref`, which dies immediately on ephemeral bound-method wrappers) so leaked registrations cannot pin request graphs.',
      keyElements: [
        {
          id: 'py-ext-l2-k1',
          phrase: 'bound method holds a strong reference to `self`',
          category: 'mechanism',
          explanation: 'Reveals exactly how `_callbacks` keeps `RequestContext` and `raw_body` alive.',
        },
        {
          id: 'py-ext-l2-k2',
          phrase: 'permanently reachable from module globals',
          category: 'concept',
          explanation: 'Explains why calling `gc.collect()` cannot reclaim a single byte.',
        },
        {
          id: 'py-ext-l2-k3',
          phrase: 'deterministic deregistration in a `try/finally` context manager',
          category: 'mechanism',
          explanation: 'Guarantees cleanup even when request handlers raise exceptions.',
        },
        {
          id: 'py-ext-l2-k4',
          phrase: '`weakref.WeakMethod`',
          category: 'tradeoff',
          explanation: 'Prevents plain `weakref.ref` dead-callback pitfalls while eliminating retention leaks.',
        },
      ],
    },
  },
  {
    id: 'py-l3-async-semaphore-backpressure',
    domainSlug: 'python',
    topicSlug: 'async-concurrency',
    topicName: 'AsyncIO & Concurrency',
    level: 3,
    title: 'Bounding AsyncIO Fan-Out to Stop PostgreSQL Connection Pool Collapse',
    prompt:
      'Your async batch enrichment endpoint fires `await asyncio.gather(*(enrich(id) for id in ids))` over 2,000 IDs per webhook. Inspect the Datadog trace waterfall showing `PoolTimeout` cascades and design a backpressure-safe Python concurrency architecture.',
    constraints: [
      'PostgreSQL pool hard cap: 20 connections per worker pod',
      'Webhook payload can contain up to 5,000 item IDs per call',
      'Zero `PoolTimeout` errors; single failing item must not leak orphan tasks',
    ],
    timeLimitSec: 90,
    hint: 'Compare unbounded `asyncio.gather` task creation against `asyncio.Semaphore`, structured concurrency (`asyncio.TaskGroup`), and batching SQL lookups.',
    diagram: {
      kind: 'trace-capture',
      title: 'Datadog Trace — Unbounded asyncio.gather() Pool Exhaustion',
      serviceName: 'enrichment-worker-py',
      totalDurationMs: 5200,
      traceId: 'tr_9c21f408',
      spans: [
        {
          id: 'root',
          label: 'POST /webhooks/enrich (2,000 IDs)',
          service: 'fastapi-worker',
          startMs: 0,
          durationMs: 5200,
          depth: 0,
          status: 'error',
          detail: '500 Internal Error (PoolTimeout)',
        },
        {
          id: 'spawn',
          label: 'asyncio.gather(2000 coroutines)',
          service: 'fastapi-worker',
          startMs: 5,
          durationMs: 42,
          depth: 1,
          status: 'warning',
          detail: 'All 2,000 tasks scheduled immediately',
        },
        {
          id: 'active-20',
          label: 'asyncpg.acquire (slots 1..20)',
          service: 'pg-pool',
          startMs: 48,
          durationMs: 620,
          depth: 2,
          status: 'ok',
          detail: '20/20 pool slots saturated',
        },
        {
          id: 'wait-1980',
          label: 'asyncpg.acquire (1,980 queued tasks)',
          service: 'pg-pool',
          startMs: 50,
          durationMs: 5000,
          depth: 2,
          status: 'blocked',
          detail: 'Blocked waiting for connection -> timeout=5s',
        },
        {
          id: 'timeout',
          label: 'PoolTimeoutError + orphan tasks',
          service: 'fastapi-worker',
          startMs: 5050,
          durationMs: 145,
          depth: 1,
          status: 'error',
          detail: '1,420 tasks aborted mid-flight',
        },
      ],
      callout: 'Scheduling 2,000 concurrent coroutines against a 20-slot pool stalls 1,980 tasks until the 5s PoolTimeout fires.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'py-ext-l3-c1',
          label: 'Bound in-flight concurrency using `asyncio.Semaphore` or fixed async worker queue',
          weight: 30,
          requiredSpecificity: 'Cap concurrent DB/HTTP work below the 20-connection ceiling (e.g., `asyncio.Semaphore(16)` or bounded `asyncio.Queue` with N workers) so tasks never stampede the pool.',
          expectedConcepts: ['asyncio.Semaphore', 'bounded queue', 'worker pool', 'backpressure', 'cap concurrency'],
        },
        {
          id: 'py-ext-l3-c2',
          label: 'Eliminate N+1 per-ID queries via chunked bulk SQL (`WHERE id = ANY($1)`)',
          weight: 30,
          requiredSpecificity: 'Batch the 5,000 IDs into chunks (e.g., 200–500 IDs per query) using `WHERE id = ANY($1)` / `IN` so 5,000 IDs become ~10–25 bulk queries instead of 5,000 round-trips.',
          expectedConcepts: ['batch', 'chunk', 'ANY($1)', 'bulk query', 'N+1', 'round-trips'],
        },
        {
          id: 'py-ext-l3-c3',
          label: 'Prevent orphan tasks and partial leaks via `asyncio.TaskGroup` or clean cancellation + error isolation',
          weight: 25,
          requiredSpecificity: 'Use `asyncio.TaskGroup` (structured concurrency) or `return_exceptions` with per-item error capture and explicit timeouts (`asyncio.timeout`) so a single failing item does not leave background tasks leaking connections.',
          expectedConcepts: ['TaskGroup', 'structured concurrency', 'orphan tasks', 'cancellation', 'asyncio.timeout', 'error isolation'],
        },
      ],
      depthBonuses: [
        {
          id: 'py-ext-l3-b1',
          label: 'Address multi-request pod-wide semaphore / PgBouncer / async job offload for 5k webhooks',
          weight: 15,
          requiredSpecificity: 'Point out that a per-request semaphore still allows 10 concurrent webhooks × 16 = 160 waiters, so the semaphore must be shared at pod/pool scope (or webhooks offloaded to a durable queue) alongside PgBouncer transaction pooling.',
          expectedConcepts: ['pod-wide semaphore', 'shared semaphore', 'PgBouncer', 'concurrent webhooks', 'durable queue', 'admission control'],
        },
      ],
      redFlags: [
        {
          id: 'py-ext-l3-rf1',
          label: 'Suggests raising PostgreSQL max_connections to 5,000 or setting pool timeout to infinite',
          triggerPatterns: [
            'increase postgres pool size to 5000 connections',
            'remove the pool timeout so tasks wait forever',
            'use threading instead of asyncio for 5000 connections',
          ],
          penalty: -30,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['just use Kafka without fixing concurrency', 'add more database RAM', 'switch to uvloop'],
    },
    modelAnswer: {
      summary:
        'Eliminate the 2,000-query N+1 stampede by chunking IDs into bulk `WHERE id = ANY($1)` queries, cap in-flight execution with a pod-scoped `asyncio.Semaphore`, and enforce structured concurrency via `asyncio.TaskGroup`.',
      fullAnswer:
        'Unbounded `asyncio.gather` schedules all 2,000 coroutines simultaneously against a 20-connection PostgreSQL pool, causing 1,980 waiters to breach the 5-second `PoolTimeout`. First, eliminate the N+1 pattern by chunking the 5,000 IDs into batches of 250–500 and running bulk SQL `WHERE id = ANY($1)` lookups, turning 5,000 round-trips into 10–20 fast queries. Second, gate in-flight coroutines with a shared pod-scoped `asyncio.Semaphore` sized below the 20-connection pool (e.g., 12–16) or a fixed worker `asyncio.Queue`, because a per-request semaphore would still oversubscribe the pool when multiple webhooks arrive concurrently. Third, wrap batch execution in `asyncio.TaskGroup` with per-batch `asyncio.timeout` and structured exception handling so no orphan tasks outlive a request failure.',
      keyElements: [
        {
          id: 'py-ext-l3-k1',
          phrase: 'bulk SQL `WHERE id = ANY($1)` lookups',
          category: 'mechanism',
          explanation: 'Collapses thousands of connection acquisitions into a handful of batch round-trips.',
        },
        {
          id: 'py-ext-l3-k2',
          phrase: 'shared pod-scoped `asyncio.Semaphore`',
          category: 'mechanism',
          explanation: 'Enforces true backpressure across concurrent incoming webhook requests.',
        },
        {
          id: 'py-ext-l3-k3',
          phrase: '`asyncio.TaskGroup` with per-batch `asyncio.timeout`',
          category: 'concept',
          explanation: 'Prevents leaked orphan tasks and zombie DB connections on failure.',
        },
        {
          id: 'py-ext-l3-k4',
          phrase: '10–20 fast queries',
          category: 'metric',
          explanation: 'Quantifies the 250x reduction in pool contention.',
        },
      ],
    },
  },
  {
    id: 'py-l4-pyspy-eventloop-gil-waterfall',
    domainSlug: 'python',
    topicSlug: 'debugging-profiling',
    topicName: 'Production Profiling & Debugging',
    level: 4,
    title: 'Critiquing a Live AsyncIO + GIL Contention Trace Waterfall',
    prompt:
      'Your real-time pricing API serves `/health` and `/price` on a single Uvicorn worker with a background cache refresher thread. P99 latency spikes to 1.4s every 60 seconds. Inspect the Py-Spy / OpenTelemetry waterfall, expose both blocking mechanisms, and redesign the architecture.',
    constraints: [
      'Pricing catalog snapshot is 45MB compressed, refreshed every 60 seconds',
      'P99 `/price` latency must remain under 35ms even during catalog refreshes',
      'Zero stale reads longer than 65 seconds',
    ],
    timeLimitSec: 120,
    hint: 'Compare the two stalled spans: one inside the event loop thread itself (`pickle.loads`) and one background thread holding the GIL during pure-Python deserialization.',
    diagram: {
      kind: 'trace-capture',
      title: 'Py-Spy + OTel Waterfall — Periodic 1.4s Tail-Latency Spike',
      serviceName: 'pricing-api-pod-2',
      totalDurationMs: 1450,
      traceId: 'tr_5e0a81d4',
      spans: [
        {
          id: 'bg-refresh',
          label: 'Thread-2: refresh_catalog() -> pickle.loads(45MB)',
          service: 'bg-refresher',
          startMs: 10,
          durationMs: 920,
          depth: 0,
          status: 'error',
          detail: 'Holds GIL 89% wall time building 1.8M PyObjects',
        },
        {
          id: 'gc-pause',
          label: 'CPython Gen2 GC sweep (post-deserialization)',
          service: 'cpython-runtime',
          startMs: 930,
          durationMs: 280,
          depth: 1,
          status: 'error',
          detail: 'Stop-the-world cyclic GC over 1.8M new dicts',
        },
        {
          id: 'req-a',
          label: 'GET /price (queued waiting on GIL + loop)',
          service: 'uvicorn-loop',
          startMs: 40,
          durationMs: 1185,
          depth: 0,
          status: 'blocked',
          detail: 'Handler CPU only 4ms; 1,181ms GIL + GC stall',
        },
        {
          id: 'req-b',
          label: 'GET /health (starved behind /price)',
          service: 'uvicorn-loop',
          startMs: 180,
          durationMs: 1060,
          depth: 0,
          status: 'blocked',
          detail: 'K8s readiness probe timed out at 1,000ms',
        },
        {
          id: 'req-exec',
          label: 'price_lookup() actual compute',
          service: 'uvicorn-loop',
          startMs: 1225,
          durationMs: 6,
          depth: 1,
          status: 'ok',
          detail: 'Normal 6ms lookup once GIL/GC clears',
        },
      ],
      callout: 'A background thread deserializing 1.8M pickled dicts holds the GIL for 920ms and triggers a 280ms Gen2 GC pause, killing K8s probes.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'py-ext-l4-c1',
          label: 'Expose why moving `pickle.loads` to a background thread still froze the event loop (GIL + Gen2 GC pause)',
          weight: 35,
          requiredSpecificity: 'Explain that unpickling 1.8M pure-Python dicts holds the GIL inside CPython object allocation and then triggers a 280ms stop-the-world Gen2 cyclic GC sweep, starving both `/price` and K8s `/health` probes on the event loop.',
          expectedConcepts: ['GIL', 'pickle.loads', 'Gen2 GC', 'stop-the-world', '1.8M objects', 'background thread', 'readiness probe'],
        },
        {
          id: 'py-ext-l4-c2',
          label: 'Eliminate Python-heap deserialization using out-of-process building + memory-mapped columnar/KV format',
          weight: 30,
          requiredSpecificity: 'Replace `pickle.loads` of 1.8M Python dicts with a sidecar/builder process writing a compact memory-mapped store (LMDB, SQLite mmap, Arrow IPC/Parquet, or atomic file swap of a binary index) so serving workers swap file descriptors in <1ms with zero Python object churn.',
          expectedConcepts: ['mmap', 'LMDB', 'Arrow', 'atomic swap', 'out-of-process', 'sidecar', 'zero object churn', 'SQLite'],
        },
        {
          id: 'py-ext-l4-c3',
          label: 'Avoid full-snapshot rebuilds via incremental delta updates or double-buffered process isolation',
          weight: 20,
          requiredSpecificity: 'Use incremental key updates (or Redis/embedded RocksDB/LMDB MVCC readers) instead of replacing all 1.8M objects every 60s, plus decouple liveness probes from heavy application routes.',
          expectedConcepts: ['incremental delta', 'MVCC', 'double buffer', 'atomic pointer swap', 'readiness', 'multi-worker'],
        },
      ],
      depthBonuses: [
        {
          id: 'py-ext-l4-b1',
          label: 'Cite security risk of `pickle.loads` and GC tuning (`gc.disable` during load or `gc.set_threshold`)',
          weight: 15,
          requiredSpecificity: 'Call out that `pickle.loads` allows arbitrary code execution on compromised artifacts (prefer Arrow/FlatBuffers/msgpack/LMDB), and note how allocating 1.8M container objects blows past default GC threshold `(700, 10, 10)` immediately.',
          expectedConcepts: ['arbitrary code execution', 'pickle security', 'gc.set_threshold', 'FlatBuffers', 'container objects', '700'],
        },
      ],
      redFlags: [
        {
          id: 'py-ext-l4-rf1',
          label: 'Claims background threads never affect asyncio latency or advises running `pickle.loads` inside `asyncio.to_thread`',
          triggerPatterns: [
            'wrap pickle.loads in asyncio.to_thread to avoid blocking',
            'background threads run in parallel without affecting the event loop',
            'just increase readiness probe timeout to 10 seconds',
          ],
          penalty: -35,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['switch to FastAPI async', 'add more threads', 'just use uvloop'],
    },
    modelAnswer: {
      summary:
        'Unpickling 1.8M Python dicts in a background thread still holds the GIL for 920ms and triggers a 280ms stop-the-world Gen2 GC sweep; move catalog building out-of-process and atomically swap an `mmap`/LMDB or Arrow binary snapshot.',
      fullAnswer:
        'Moving `pickle.loads` to a background thread did not isolate the event loop because constructing 1.8 million Python dicts holds the GIL for 920ms and floods CPython\'s cyclic allocator, immediately triggering a 280ms stop-the-world Gen2 GC sweep. That starves both `/price` (which only needs 6ms of compute) and the K8s `/health` readiness probe. Redesign by eliminating in-process Python-object deserialization entirely: have a separate sidecar or builder process materialize the 45MB catalog into a read-only memory-mapped store like LMDB, SQLite mmap, or Arrow IPC, then atomically swap the file pointer in <1ms using MVCC or incremental delta updates. That drops Python heap churn and GC pauses to zero, keeps P99 under 10ms, and removes the arbitrary code execution risk inherent in `pickle.loads`.',
      keyElements: [
        {
          id: 'py-ext-l4-k1',
          phrase: 'holds the GIL for 920ms',
          category: 'mechanism',
          explanation: 'Explains why background threads still block single-process asyncio workers.',
        },
        {
          id: 'py-ext-l4-k2',
          phrase: '280ms stop-the-world Gen2 GC sweep',
          category: 'metric',
          explanation: 'Ties the secondary latency cliff directly to container object allocation.',
        },
        {
          id: 'py-ext-l4-k3',
          phrase: 'read-only memory-mapped store like LMDB',
          category: 'mechanism',
          explanation: 'Moves the 1.8M-entry catalog off the CPython heap completely.',
        },
        {
          id: 'py-ext-l4-k4',
          phrase: 'arbitrary code execution risk inherent in `pickle.loads`',
          category: 'tradeoff',
          explanation: 'Highlights production security hygiene alongside latency engineering.',
        },
      ],
    },
    followUpPrompt:
      'If you replace `pickle` with an LMDB memory-mapped file updated by a sidecar container on the same pod, how do you guarantee zero torn reads and prevent reader lock table exhaustion across 8 Gunicorn workers?',
  },
  {
    id: 'py-l5-oom-fragmentation-warroom',
    domainSlug: 'python',
    topicSlug: 'internals-memory',
    topicName: 'CPython Internals & Memory',
    level: 5,
    title: 'War-Room: 7.8GB Container RSS with Only 900MB Live Python Objects',
    prompt:
      'Your ML feature-prep Python service runs in an 8GB Kubernetes container. After traffic bursts finish, `tracemalloc` reports only 890MB of live Python objects, yet container RSS stays pinned at 7.8GB and pods keep getting OOMKilled overnight. Inspect the war-room terminal diagnostics, explain the discrepancy, stabilize production now, and design the permanent fix.',
    constraints: [
      'Cannot double cluster RAM budget (CFO freeze)',
      'Service handles spiky 50MB pandas/NumPy payloads mixed with tiny JSON dicts',
      'Must survive 24/7 spiky workloads under 4GB steady-state RSS',
    ],
    timeLimitSec: 150,
    hint: 'Compare `tracemalloc` (890MB) vs `cgroup memory.current` (7.8GB) vs `malloc_stats` (64 glibc arenas, 6.4GB free-but-unreturned chunks).',
    diagram: {
      kind: 'terminal-log',
      title: 'War-Room Diagnostics — Cgroup RSS vs tracemalloc vs glibc Arenas',
      command: 'kubectl exec feat-prep-7b9 -- python -m diag.mem_audit',
      environment: 'prod-k8s-us-east-1 (glibc 2.35, 16 vCPU, 8Gi limit)',
      lines: [
        { ts: '02:14:01', level: 'metric', text: 'cgroup memory.current: 7.82 GiB / 8.00 GiB (97.8%) | OOMKills(24h): 14' },
        { ts: '02:14:01', level: 'metric', text: 'tracemalloc current/peak: 892 MiB / 5.41 GiB | gc.collect() freed: 4.1 MiB' },
        { ts: '02:14:02', level: 'warn', text: 'glibc malloc_info(): arenas=64 | total_mapped_heaps=7.31 GiB | free_fastbins_unsorted=6.18 GiB' },
        { ts: '02:14:02', level: 'highlight', text: 'pymalloc arenas: 1,420 allocated | 1,190 partially filled (1 live object pins 256KiB arena)' },
        { ts: '02:14:03', level: 'error', text: 'Worker threads=32 | MALLOC_ARENA_MAX=(unset, default 8*cores=128) | allocator=glibc ptmalloc2' },
      ],
      callout: '6.18 GiB is already freed by Python/NumPy but trapped inside 64 fragmented glibc arenas and pinned 256KiB PyMalloc arenas.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'py-ext-l5-c1',
          label: 'Diagnose allocator fragmentation (glibc `ptmalloc2` multi-arena retention + PyMalloc 256KB arena pinning) vs real leak',
          weight: 30,
          requiredSpecificity: 'Explain that `tracemalloc` (892MB) proves there is no huge live Python leak; instead, 6.18GB is trapped in glibc `ptmalloc2` per-thread arenas (64 arenas on 16 vCPU) that fail to return fragmented pages to the OS, compounded by PyMalloc keeping 256KB arenas alive if even one long-lived small object remains.',
          expectedConcepts: ['glibc', 'ptmalloc2', 'allocator fragmentation', 'arenas', 'PyMalloc', '256KiB', 'not a leak', 'unreturned pages'],
        },
        {
          id: 'py-ext-l5-c2',
          label: 'Prescribe immediate war-room stabilization (`jemalloc`/`mimalloc`, `MALLOC_ARENA_MAX`, `malloc_trim`)',
          weight: 30,
          requiredSpecificity: 'Switch the container allocator via `LD_PRELOAD` to `jemalloc` (with aggressive `dirty_decay_ms`) or `mimalloc`—or immediately cap `MALLOC_ARENA_MAX=2` and call `ctypes.CDLL("libc.so.6").malloc_trim(0)` after bursts—plus add jittered worker recycling (`--max-requests`).',
          expectedConcepts: ['jemalloc', 'mimalloc', 'LD_PRELOAD', 'MALLOC_ARENA_MAX', 'malloc_trim', 'dirty_decay_ms', 'max-requests'],
        },
        {
          id: 'py-ext-l5-c3',
          label: 'Design permanent architectural isolation for spiky 50MB payloads and memory lifecycle hygiene',
          weight: 25,
          requiredSpecificity: 'Separate bursty large-payload processing into dedicated short-lived subprocesses or Arrow/Polars streaming pools (with `pa.default_memory_pool().release_unused()`), cap concurrent heavy payloads via admission control, and avoid interleaving long-lived cache objects with transient burst allocations.',
          expectedConcepts: ['subprocess isolation', 'admission control', 'interleaving', 'Arrow', 'release_unused', 'dedicated pool', 'streaming'],
        },
      ],
      depthBonuses: [
        {
          id: 'py-ext-l5-b1',
          label: 'Explain `MALLOC_MMAP_THRESHOLD_` or why `tracemalloc` misses C-extension/NumPy/glibc overhead',
          weight: 15,
          requiredSpecificity: 'Note that `tracemalloc` only tracks allocations going through Python memory hooks (missing raw `malloc` inside C/C++ extensions unless hooked) and explain how lowering `MALLOC_MMAP_THRESHOLD_` forces large chunks onto `mmap`/`munmap` so they return immediately to the kernel on free.',
          expectedConcepts: ['MALLOC_MMAP_THRESHOLD', 'mmap', 'munmap', 'C extension', 'tracemalloc hooks', 'brk heap'],
        },
      ],
      redFlags: [
        {
          id: 'py-ext-l5-rf1',
          label: 'Calls `gc.collect()` repeatedly to shrink glibc RSS or insists `tracemalloc` is lying because of a Python leak',
          triggerPatterns: [
            'run gc.collect every 10 seconds to return RSS to Kubernetes',
            'delete variables with del to immediately shrink container RSS',
            'just increase thread count to clear arenas faster',
          ],
          penalty: -35,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['just add more RAM nodes', 'rewrite in Rust tomorrow', 'enable Linux swap in Kubernetes'],
    },
    modelAnswer: {
      summary:
        'Only 892MB is live Python memory; 6.18GB is trapped in fragmented glibc `ptmalloc2` arenas and pinned 256KiB PyMalloc pools. Stabilize immediately with `LD_PRELOAD` `jemalloc` (or `MALLOC_ARENA_MAX=2` + `malloc_trim(0)`), then isolate bursty 50MB workloads.',
      fullAnswer:
        'The discrepancy between 892MB in `tracemalloc` and 7.82GB cgroup RSS proves this is allocator fragmentation, not an unbounded Python object leak. On a 16-vCPU host with 32 threads, glibc `ptmalloc2` spawned 64 arenas holding 6.18GB of freed-but-unreturned chunks, while PyMalloc pins entire 256KiB arenas whenever a single long-lived cache object sits inside a burst-allocated arena. For immediate war-room stabilization, deploy `LD_PRELOAD` with `jemalloc` (tuned with low `dirty_decay_ms`) or `mimalloc`—or set `MALLOC_ARENA_MAX=2` and lower `MALLOC_MMAP_THRESHOLD_` so large buffers use `mmap`/`munmap` and return directly to the kernel, paired with `malloc_trim(0)` and jittered worker recycling (`--max-requests`). Permanently, isolate spiky 50MB payloads into bounded worker subprocesses with admission control so transient C-extension allocations never interleave with long-lived heap objects, and release Arrow pools explicitly.',
      keyElements: [
        {
          id: 'py-ext-l5-k1',
          phrase: 'allocator fragmentation, not an unbounded Python object leak',
          category: 'concept',
          explanation: 'Correctly interprets `tracemalloc` vs cgroup RSS instead of chasing phantom leaks.',
        },
        {
          id: 'py-ext-l5-k2',
          phrase: 'glibc `ptmalloc2` spawned 64 arenas',
          category: 'mechanism',
          explanation: 'Explains why 6.18GB of freed memory remains mapped in Kubernetes RSS.',
        },
        {
          id: 'py-ext-l5-k3',
          phrase: '`LD_PRELOAD` with `jemalloc`',
          category: 'mechanism',
          explanation: 'Highest-leverage zero-code-change production fix for Python/C++ RSS bloat.',
        },
        {
          id: 'py-ext-l5-k4',
          phrase: 'use `mmap`/`munmap` and return directly to the kernel',
          category: 'tradeoff',
          explanation: 'Explains the kernel-level mechanism behind `MALLOC_MMAP_THRESHOLD_` tuning.',
        },
      ],
    },
    followUpPrompt:
      'After switching to `jemalloc`, steady-state RSS drops from 7.8GB to 2.4GB, but P99 latency rises by 8ms during `dirty_decay_ms=0`. How do you tune `jemalloc` decay parameters and validate the CPU-vs-RAM trade-off?',
  },
];
