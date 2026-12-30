import type { LessonCard } from '@vivavo/shared';

export const PYTHON_LESSONS: LessonCard[] = [
  {
    id: 'py-lesson-1',
    domainSlug: 'python',
    order: 1,
    kicker: 'CPython Object Model',
    title: 'Names, Aliasing & Late-Binding Closures',
    howToRead:
      'Line 2 captures the shared loop variable cell `i`, so every lambda resolves to the final value (2) at call time.',
    actionStep:
      'Bind per-iteration state eagerly via default arg `shard_id=i` (Line 5) or `functools.partial(route, shard=i)`.',
    factSummary:
      'Python variables are name bindings pointing to heap-allocated PyObjects, not typed memory slots. Assigning a mutable container copies the pointer rather than the data, and closures look up free variables dynamically when called rather than when defined.',
    keyTakeaways: [
      'Use `is` strictly for singleton identity (`None`, sentinels) and `==` for value equality.',
      'Shallow copies (`list(x)`, `x.copy()`) still share nested mutable children—use `copy.deepcopy` or immutable tuples/dataclasses when crossing boundaries.',
      'Bind loop variables early via default arguments (`lambda x, idx=i: ...`) or `functools.partial` to avoid late-binding closure bugs.',
    ],
    productionTrap:
      'Building a list of callback functions inside a `for` loop causes every callback to execute with the final loop index unless each iteration binds its value eagerly.',
    diagram: {
      kind: 'code-cloze',
      title: 'closures/callbacks.py — Late vs Early Binding',
      language: 'python',
      lines: [
        { lineNo: 1, code: '# BUG: all 3 handlers capture the SAME variable cell `i` (final value = 2)', highlight: 'bug' },
        { lineNo: 2, code: 'broken = [lambda req: route(req, shard=i) for i in range(3)]', highlight: 'bug' },
        { lineNo: 3, code: '', highlight: 'normal' },
        { lineNo: 4, code: '# FIX: capture `shard_id` eagerly as a bound parameter per iteration', highlight: 'focus' },
        { lineNo: 5, code: 'safe = [lambda req, shard_id=i: route(req, shard=shard_id) for i in range(3)]', highlight: 'focus' },
        { lineNo: 6, code: '# Or cleanly: [functools.partial(route, shard=i) for i in range(3)]', highlight: 'normal' },
      ],
      blanks: [],
    },
    readTimeSec: 30,
  },
  {
    id: 'py-lesson-2',
    domainSlug: 'python',
    order: 2,
    kicker: 'Concurrency Primitives',
    title: 'Mapping Workloads to AsyncIO, Threads & Processes',
    howToRead:
      'Notice the amber Thread Pool node: OS threads share one GIL and serialize pure Python, unlike isolated Process Pools.',
    actionStep:
      'Route 1k+ sockets to AsyncIO, GIL-releasing C/Rust/blocking SDKs to bounded Threads, and pure-Python CPU to ProcessPoolExecutor.',
    factSummary:
      'CPython serializes bytecode execution per interpreter via the GIL, so choosing the right concurrency model hinges on whether a task waits on sockets, executes C extensions that release the GIL, or burns pure-Python CPU cycles.',
    keyTakeaways: [
      'Use `asyncio` for high-fanout network I/O (1,000+ concurrent sockets) with minimal per-task memory overhead.',
      'Use bounded `ThreadPoolExecutor` for blocking legacy SDKs or C/Rust extensions (NumPy, OpenSSL, DuckDB) that release the GIL.',
      'Use `ProcessPoolExecutor` or multi-worker processes for pure-Python CPU work so each core runs its own independent interpreter and GIL.',
    ],
    productionTrap:
      'Spawning dozens of Python threads for pure-Python CPU parsing does not scale past ~1 core; context switching and GIL lock contention actually make tail latency worse than a single thread.',
    diagram: {
      kind: 'architecture-graph',
      title: 'CPython Concurrency Selection Map',
      nodes: [
        {
          id: 'workload',
          label: 'Incoming Work',
          sublabel: 'Classify Bottleneck',
          type: 'user',
          x: 14,
          y: 50,
          status: 'healthy',
          telemetry: {
            'Decision Axis': 'I/O vs C-Ext vs Pure CPU',
            'Golden Rule': 'Never block the loop',
          },
        },
        {
          id: 'asyncio-loop',
          label: 'AsyncIO Loop',
          sublabel: 'Cooperative Single Thread',
          type: 'service',
          x: 54,
          y: 20,
          status: 'healthy',
          telemetry: {
            'Best For': '1k+ non-blocking HTTP/DB sockets',
            'RAM / Task': '~2-4 KB coroutine',
            'GIL Impact': 'Single thread (no lock fight)',
          },
        },
        {
          id: 'threads',
          label: 'Thread Pool',
          sublabel: 'OS Threads (Shared Heap)',
          type: 'service',
          x: 54,
          y: 50,
          status: 'warning',
          telemetry: {
            'Best For': 'Blocking I/O & GIL-releasing C/Rust',
            'RAM / Thread': '~8 MB stack',
            'GIL Impact': 'Serializes pure Python!',
          },
        },
        {
          id: 'procs',
          label: 'Process Pool',
          sublabel: 'Isolated Interpreters',
          type: 'gpu',
          x: 54,
          y: 82,
          status: 'healthy',
          telemetry: {
            'Best For': 'Pure-Python CPU & isolation',
            'IPC Cost': 'Pickle / shared_memory',
            'GIL Impact': '1 independent GIL per core',
          },
        },
      ],
      edges: [
        { from: 'workload', to: 'asyncio-loop', label: 'Async I/O', style: 'solid' },
        { from: 'workload', to: 'threads', label: 'C-Ext / Blocking', style: 'dashed' },
        { from: 'workload', to: 'procs', label: 'Pure CPU', style: 'solid' },
      ],
    },
    readTimeSec: 35,
  },
  {
    id: 'py-lesson-3',
    domainSlug: 'python',
    order: 3,
    kicker: 'Memory Efficiency',
    title: 'Constant-Memory Streaming, __slots__ & Zero-Copy Buffers',
    howToRead:
      'Track where intermediate materialization breaks O(1) memory: calling `list()` or slicing bytes copies the full stream.',
    actionStep:
      'Chain lazy generators, add `__slots__` on high-volume DTOs, and slice binary buffers via `memoryview` for zero copies.',
    factSummary:
      'Every standard Python object carries a heap-allocated `__dict__` hash table (~104+ bytes extra), and naive list comprehensions materialize entire datasets at once. Production data pipelines stay flat in RAM by combining lazy iterators, slotted or columnar structs, and zero-copy `memoryview` slicing.',
    keyTakeaways: [
      'Chain generator expressions (`yield`) to hold `O(batch)` memory instead of `O(dataset)` during ETL and file ingestion.',
      'Declare `@dataclass(slots=True)` on high-volume record types to drop per-instance `__dict__` overhead by ~40–60%.',
      'Slice binary payloads with `memoryview(buf)[a:b]` instead of `bytes[a:b]` to avoid redundant heap allocations on large buffers.',
    ],
    productionTrap:
      'Wrapping a generator inside `len(list(stream))` for a harmless debug log silently materializes the entire upstream dataset and triggers container OOMKills.',
    diagram: {
      kind: 'pipeline-flow',
      title: 'Bounded-RAM Python Data Pipeline',
      stages: [
        { id: 'st1', label: 'Byte Stream', detail: 'memoryview zero-copy chunks', status: 'normal' },
        { id: 'st2', label: 'Lazy Generator', detail: 'yield parsed records (O(1) RAM)', status: 'normal' },
        { id: 'st3', label: 'Slotted / Columnar', detail: '@dataclass(slots=True) or Arrow', status: 'normal' },
        { id: 'st4', label: 'Bounded Sink', detail: 'Flush fixed batch + backpressure', status: 'bottleneck' },
      ],
      annotation: 'Peak RSS depends strictly on batch width, never on total input file size.',
    },
    readTimeSec: 30,
  },
  {
    id: 'py-lesson-4',
    domainSlug: 'python',
    order: 4,
    kicker: 'Production Profiling',
    title: 'Sampling vs Deterministic Profilers Under Live Load',
    howToRead:
      'Look at the red anomaly spike: deterministic `cProfile` inflates overhead on tight Python call loops, distorting hot paths.',
    actionStep:
      'Attach low-overhead sampling profilers (`py-spy` / `austin`) in prod to capture true wall-clock and native lock waits.',
    factSummary:
      'Deterministic profilers (`cProfile`) hook every single Python function entry and exit, inflating tight-loop latency by 3x–10x and skewing results toward call-heavy helpers. Out-of-process statistical samplers inspect thread stacks asynchronously with ~1–2% overhead, making them safe on live production pods.',
    keyTakeaways: [
      'Never enable `cProfile` globally on live traffic; its per-call instrumentation overhead can itself trigger SLO breaches.',
      'Use statistical sampling profilers (`py-spy`, `austin`, `scalene`) to capture CPU + native C flamegraphs without restarting workers.',
      'Always profile both wall-clock time (includes I/O & lock waits) and on-CPU time—a slow endpoint at 10% CPU is waiting, not computing.',
    ],
    productionTrap:
      'Optimizing the hottest function in a `cProfile` run often misses the real latency culprit because `cProfile` exaggerates tiny pure-Python calls while masking wall-clock lock or socket waits.',
    diagram: {
      kind: 'metric-chart',
      title: 'Typical Production Latency Overhead by Profiler Type',
      chartType: 'bar',
      xLabel: 'Profiler Approach',
      yLabel: 'Added Latency Overhead (%)',
      series: [
        {
          name: 'P95 Request Overhead (%)',
          color: '#38BDF8',
          points: [
            { x: 'Baseline', y: 0 },
            { x: 'Out-of-Proc Sampler', y: 2 },
            { x: 'eBPF / Perf', y: 3 },
            { x: 'tracemalloc', y: 38, anomaly: true },
            { x: 'cProfile (All Reqs)', y: 280, anomaly: true },
          ],
        },
      ],
      callout: 'Out-of-process sampling keeps overhead ~1-3%, while deterministic tracing multiplies call-heavy latency.',
    },
    readTimeSec: 25,
  },
  {
    id: 'py-lesson-5',
    domainSlug: 'python',
    order: 5,
    kicker: 'Latency Forensics',
    title: 'Reading AsyncIO & GIL Flamegraph Waterfalls',
    howToRead:
      'Span #2 (`event_loop.wait`, 360ms blocked) happens BEFORE Postgres runs (38ms)—the DB is fast; your local loop is starved.',
    actionStep:
      'Capture a `py-spy dump` to locate the blocking sync call, then offload it to `asyncio.to_thread()` or a process pool.',
    factSummary:
      'Span waterfalls expose whether a slow Python request is waiting on a remote database, starving behind a sibling coroutine on the event loop, or stalled in a GIL lock queue across OS threads. Looking at span overlap tells you immediately which concurrency lever to pull.',
    keyTakeaways: [
      'Non-overlapping staircase spans inside a single worker reveal cooperative event-loop starvation—not downstream service slowness.',
      'Long `blocked` waits across multiple threads while container CPU plateaus near ~100% of a single core pinpoint GIL serialization.',
      'Always separate local queueing lag from downstream RPC duration before scaling databases or adding threads.',
    ],
    productionTrap:
      'Seeing a 400ms P99 span on a database client and immediately scaling database replicas fails completely when 360ms of that span was spent queued on the local Python event loop before the TCP packet ever left the pod.',
    diagram: {
      kind: 'trace-capture',
      title: 'APM Waterfall — Local Event-Loop Queueing vs Actual DB I/O',
      serviceName: 'checkout-api-pod-7',
      totalDurationMs: 420,
      traceId: 'tr_7a19c04e',
      spans: [
        {
          id: 'pyl5-root',
          label: 'POST /v1/quote',
          service: 'uvicorn-loop',
          startMs: 0,
          durationMs: 412,
          depth: 0,
          status: 'warning',
          detail: 'End-to-end request wall time',
        },
        {
          id: 'pyl5-block',
          label: 'event_loop.queue_wait (starved)',
          service: 'uvicorn-loop',
          startMs: 4,
          durationMs: 360,
          depth: 1,
          status: 'blocked',
          detail: 'Waiting for sibling coroutine to yield CPU',
        },
        {
          id: 'pyl5-db',
          label: 'pg.select_pricing_tier',
          service: 'postgres-ro',
          startMs: 368,
          durationMs: 38,
          depth: 1,
          status: 'ok',
          detail: 'Actual database query took only 38ms',
        },
      ],
      callout: '360ms of the 412ms span was local event-loop queueing; Postgres itself responded in 38ms.',
    },
    readTimeSec: 30,
  },
  {
    id: 'py-lesson-6',
    domainSlug: 'python',
    order: 6,
    kicker: 'Memory Forensics',
    title: 'Separating Live Python Leaks from Allocator RSS Retention',
    howToRead:
      'Compare growing `tracemalloc` live object count against flat `gc.garbage=0`: reachable references—not cycles—drive the leak.',
    actionStep:
      'Diff two `tracemalloc.take_snapshot()` captures to find the growing cache/registry and bound it with `lru_cache(maxsize)` or TTL.',
    factSummary:
      'A flat or climbing Kubernetes container RSS does not automatically mean Python code is leaking objects. Comparing `tracemalloc` live object totals against OS cgroup RSS distinguishes true strong-reference leaks from allocator arena retention.',
    keyTakeaways: [
      'When `tracemalloc` grows steadily alongside RSS, hunt strong reference roots (`objgraph` backrefs, global caches, bound callbacks).',
      'When `tracemalloc` drops back to baseline after bursts while cgroup RSS stays high, inspect native allocator arenas (`ptmalloc2` vs `jemalloc`).',
      'Always snapshot two timestamps separated by steady traffic (`snap2.compare_to(snap1, "lineno")`) rather than reading a single point-in-time total.',
    ],
    productionTrap:
      'Assuming `gc.garbage == 0` proves there is no memory leak misses the most common Python leak: objects strongly referenced from module-level lists, registries, or unbounded `lru_cache` decorators.',
    diagram: {
      kind: 'terminal-log',
      title: 'Memory Triage — Comparing Cgroup RSS vs tracemalloc Snapshot Diff',
      command: 'python -m mem_triage --compare t0.snap t60.snap',
      environment: 'staging-worker-02 (Linux cgroup v2)',
      lines: [
        { ts: '10:00:01', level: 'metric', text: 'Case A (True Leak):   cgroup RSS +320 MiB | tracemalloc +312 MiB | gc.garbage=0' },
        { ts: '10:00:01', level: 'warn', text: '  -> Live Python objects growing: inspect backref roots & module registries' },
        { ts: '10:00:02', level: 'metric', text: 'Case B (Fragmented):  cgroup RSS +1.9 GiB | tracemalloc +12 MiB  | glibc arenas=48' },
        { ts: '10:00:02', level: 'highlight', text: '  -> Freed chunks trapped in native arenas: evaluate jemalloc / arena caps' },
      ],
      callout: 'Always diff tracemalloc against cgroup RSS first so you never waste hours hunting a phantom leak during allocator fragmentation.',
    },
    readTimeSec: 30,
  },
];
