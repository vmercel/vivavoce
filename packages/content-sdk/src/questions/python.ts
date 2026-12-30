import type { ServerQuestion } from '@vivavo/shared';

export const PYTHON_QUESTIONS: ServerQuestion[] = [
  {
    id: 'py-l1-mutable-default',
    domainSlug: 'python',
    topicSlug: 'internals-memory',
    topicName: 'CPython Internals & Memory',
    level: 1,
    title: 'Cross-Request State Leak via Mutable Default Argument',
    prompt:
      'A FastAPI helper leaks payload items from Tenant A into Tenant B requests in production. Speak the exact code needed for the two blanks and explain the CPython runtime mechanism that caused the bug.',
    constraints: [
      'Must preserve optional batch argument for existing callers',
      'Zero shared mutable state across invocations',
    ],
    timeLimitSec: 45,
    hint: 'Think about when Python evaluates default parameter expressions and what lives on the function object.',
    diagram: {
      kind: 'code-cloze',
      title: 'worker/batch_helper.py — Leaking Default List',
      language: 'python',
      lines: [
        { lineNo: 1, code: '# BUGGY: def enqueue_item(item: str, batch: list[str] = []):', highlight: 'bug' },
        { lineNo: 2, code: 'def enqueue_item(item: str, batch: list[str] | None = ___1___) -> list[str]:', highlight: 'blank' },
        { lineNo: 3, code: '    if ___2___:', highlight: 'blank' },
        { lineNo: 4, code: '        batch = []', highlight: 'focus' },
        { lineNo: 5, code: '    batch.append(item)', highlight: 'normal' },
        { lineNo: 6, code: '    return batch', highlight: 'normal' },
      ],
      blanks: [
        { id: 'blank-1', placeholder: '___1___', label: 'Safe default sentinel' },
        { id: 'blank-2', placeholder: '___2___', label: 'Identity check before allocating list' },
      ],
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'py-l1-c1',
          label: 'Use None sentinel and allocate fresh list inside function body',
          weight: 45,
          requiredSpecificity: 'Specify default batch=None and check `if batch is None:` before assigning `batch = []`.',
          expectedConcepts: ['None', 'is None', 'batch = []', 'sentinel', 'allocate inside'],
        },
        {
          id: 'py-l1-c2',
          label: 'Explain def-time evaluation on the function object',
          weight: 40,
          requiredSpecificity: 'Explain that Python evaluates default expressions once at function definition time and stores them on __defaults__, not per call.',
          expectedConcepts: ['definition time', 'def time', 'evaluated once', '__defaults__', 'function object', 'shared across calls'],
        },
      ],
      depthBonuses: [
        {
          id: 'py-l1-b1',
          label: 'Distinguish `is None` vs truthiness or cite `default_factory`',
          weight: 15,
          requiredSpecificity: 'Note why `if not batch:` breaks callers passing an explicit empty list, or reference `dataclasses.field(default_factory=list)` for class attributes.',
          expectedConcepts: ['if not batch', 'empty list', 'truthiness', 'default_factory', 'dataclass', 'Pydantic'],
        },
      ],
      redFlags: [
        {
          id: 'py-l1-rf1',
          label: 'Claims Python re-evaluates defaults on every call or blames garbage collection',
          triggerPatterns: [
            'garbage collector keeps it alive',
            'default is re-created each call',
            'use tuple and append to it',
          ],
          penalty: -30,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['memory leak in general', 'just make it thread-safe', 'use global lock'],
    },
    modelAnswer: {
      summary:
        'Default the parameter to `None` and check `if batch is None:` inside the function because CPython evaluates defaults once at function definition time.',
      fullAnswer:
        'Fill blank 1 with `None` and blank 2 with `batch is None`. In CPython, default parameter expressions are evaluated once at function definition time and stored in the function object\'s `__defaults__` tuple, so `batch=[]` mutates the exact same list across every request. Using `if batch is None:` instead of `if not batch:` is critical so a caller passing an explicit empty list keeps its reference, and for dataclasses or Pydantic models you avoid the same trap with `field(default_factory=list)`.',
      keyElements: [
        {
          id: 'py-l1-k1',
          phrase: 'evaluated once at function definition time',
          category: 'mechanism',
          explanation: 'Pinpoints exact CPython lifecycle semantics rather than treating it as a mysterious bug.',
        },
        {
          id: 'py-l1-k2',
          phrase: '`__defaults__` tuple',
          category: 'concept',
          explanation: 'Names the concrete CPython attribute holding the persistent mutable object.',
        },
        {
          id: 'py-l1-k3',
          phrase: 'if batch is None:',
          category: 'mechanism',
          explanation: 'Prevents breaking callers who intentionally pass an empty list by avoiding truthiness checks.',
        },
        {
          id: 'py-l1-k4',
          phrase: 'field(default_factory=list)',
          category: 'tradeoff',
          explanation: 'Connects the function pattern to production schema models like dataclasses and Pydantic.',
        },
      ],
    },
  },
  {
    id: 'py-l2-asyncio-blocking-loop',
    domainSlug: 'python',
    topicSlug: 'async-concurrency',
    topicName: 'AsyncIO & Concurrency',
    level: 2,
    title: 'Event Loop Starvation in Async FastAPI Worker',
    prompt:
      'Under 200 concurrent users, your single-worker Uvicorn FastAPI endpoint stalls all health checks and P99 latency hits 9 seconds despite low CPU. Diagnose the two bugs in this endpoint and explain how to fix each.',
    constraints: [
      'Endpoint must remain async under Uvicorn',
      'Must keep health-check P99 under 20ms while serving 200 concurrent requests',
    ],
    timeLimitSec: 60,
    hint: 'Trace what happens on the single asyncio event loop thread when synchronous network I/O and password hashing run directly inside an `async def`.',
    diagram: {
      kind: 'code-cloze',
      title: 'api/routes/reports.py — Starving Event Loop',
      language: 'python',
      lines: [
        { lineNo: 1, code: 'import requests, hashlib', highlight: 'normal' },
        { lineNo: 2, code: '@app.post("/reports/export")', highlight: 'normal' },
        { lineNo: 3, code: 'async def export_report(req: ExportReq):', highlight: 'focus' },
        { lineNo: 4, code: '    resp = requests.get(req.upstream_url, timeout=5)', highlight: 'bug' },
        { lineNo: 5, code: '    sig = hashlib.pbkdf2_hmac("sha256", resp.content, SALT, 600_000)', highlight: 'bug' },
        { lineNo: 6, code: '    return {"signature": sig.hex()}', highlight: 'normal' },
      ],
      blanks: [],
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'py-l2-c1',
          label: 'Identify blocking synchronous HTTP I/O starving the single-threaded event loop',
          weight: 35,
          requiredSpecificity: 'Call out `requests.get` as blocking I/O inside `async def` that prevents the event loop from yielding to other coroutines, and replace with an async client like `httpx.AsyncClient` or `aiohttp`.',
          expectedConcepts: ['requests.get', 'blocking I/O', 'event loop', 'httpx', 'aiohttp', 'AsyncClient', 'yield control'],
        },
        {
          id: 'py-l2-c2',
          label: 'Identify CPU-bound PBKDF2 hashing blocking the loop and offload it',
          weight: 30,
          requiredSpecificity: 'Identify `pbkdf2_hmac` with 600,000 iterations as CPU-bound work that blocks the loop and offload via `asyncio.to_thread` or `loop.run_in_executor` (thread/process pool).',
          expectedConcepts: ['pbkdf2_hmac', 'CPU-bound', 'to_thread', 'run_in_executor', 'ThreadPoolExecutor', 'ProcessPoolExecutor'],
        },
        {
          id: 'py-l2-c3',
          label: 'Reuse a pooled async HTTP client across requests',
          weight: 20,
          requiredSpecificity: 'Explain creating a shared `httpx.AsyncClient` in FastAPI lifespan to reuse TCP/TLS connections instead of opening a new client per request.',
          expectedConcepts: ['connection pool', 'lifespan', 'shared client', 'keep-alive', 'reuse client'],
        },
      ],
      depthBonuses: [
        {
          id: 'py-l2-b1',
          label: 'Note OpenSSL GIL release in hashlib or asyncio slow-callback diagnostics',
          weight: 15,
          requiredSpecificity: 'Mention that `hashlib.pbkdf2_hmac` releases the GIL in C/OpenSSL so `asyncio.to_thread` truly parallelizes across cores, or cite `PYTHONASYNCIODEBUG=1` / `slow_callback_duration` to detect loop stalls.',
          expectedConcepts: ['releases the GIL', 'OpenSSL', 'PYTHONASYNCIODEBUG', 'slow_callback_duration', 'uvloop'],
        },
      ],
      redFlags: [
        {
          id: 'py-l2-rf1',
          label: 'Claims wrapping requests.get in async def makes it non-blocking',
          triggerPatterns: [
            'async def automatically makes requests non-blocking',
            'just add await before requests.get',
            'asyncio runs each request in its own thread',
          ],
          penalty: -35,
          hardScoreCap: 40,
        },
      ],
      buzzwordTraps: ['just add more workers blindly', 'use microservices', 'scale Kubernetes horizontally'],
    },
    modelAnswer: {
      summary:
        'Both `requests.get` (blocking I/O) and `pbkdf2_hmac` (CPU-bound work) freeze the single-threaded event loop; switch to a shared `httpx.AsyncClient` and offload hashing via `asyncio.to_thread`.',
      fullAnswer:
        'The endpoint freezes the single-threaded asyncio event loop in two places. First, `requests.get` performs synchronous blocking I/O without ever yielding control back to the loop, starving health checks and all 200 concurrent coroutines; replace it with a shared `httpx.AsyncClient` initialized in FastAPI lifespan so TCP and TLS connections stay pooled. Second, `hashlib.pbkdf2_hmac` with 600,000 iterations is heavy CPU-bound work; offload it with `await asyncio.to_thread(...)` (bounded executor). Because OpenSSL inside `hashlib` releases the GIL, `asyncio.to_thread` runs cleanly across cores, and you can catch regressions early with `PYTHONASYNCIODEBUG=1` slow-callback warnings.',
      keyElements: [
        {
          id: 'py-l2-k1',
          phrase: 'synchronous blocking I/O without ever yielding control',
          category: 'mechanism',
          explanation: 'Explains the exact cooperative multitasking failure mode in asyncio.',
        },
        {
          id: 'py-l2-k2',
          phrase: 'shared `httpx.AsyncClient` initialized in FastAPI lifespan',
          category: 'mechanism',
          explanation: 'Fixes both non-blocking I/O and connection pool exhaustion.',
        },
        {
          id: 'py-l2-k3',
          phrase: 'await asyncio.to_thread(...)',
          category: 'mechanism',
          explanation: 'Correctly offloads blocking CPU work off the event loop thread.',
        },
        {
          id: 'py-l2-k4',
          phrase: 'OpenSSL inside `hashlib` releases the GIL',
          category: 'tradeoff',
          explanation: 'Shows Staff-level CPython awareness of when threads beat process pools.',
        },
      ],
    },
  },
  {
    id: 'py-l3-streaming-parquet-oom',
    domainSlug: 'python',
    topicSlug: 'data-structures-perf',
    topicName: 'High-Performance Data Pipelines',
    level: 3,
    title: 'OOM-Safe 40GB JSONL-to-Parquet Streaming Pipeline',
    prompt:
      'Your nightly ETL job converts 40GB of gzipped JSONL logs into Parquet, but `pd.read_json()` gets OOMKilled at 2GB RAM. Design a streaming Python pipeline that fits inside the container limit and finishes within 10 minutes.',
    constraints: [
      'Hard container memory limit: 2GB RSS',
      'Input size: 40GB compressed JSONL (~180GB uncompressed)',
      'Wall-clock SLA: under 10 minutes on 4 vCPU',
    ],
    timeLimitSec: 90,
    hint: 'Think about streaming generators, explicit schema definition, columnar Arrow batches, and Parquet row-group sizing.',
    diagram: {
      kind: 'pipeline-flow',
      title: 'Nightly Log ETL — OOM Bottleneck',
      stages: [
        { id: 's1', label: 'S3 Gzip JSONL', detail: '40GB compressed stream', status: 'normal' },
        { id: 's2', label: 'pd.read_json()', detail: 'Loads full 180GB into RAM -> OOMKill', status: 'bug' },
        { id: 's3', label: 'Row Normalization', detail: 'Type coercion & schema check', status: 'bottleneck' },
        { id: 's4', label: 'Parquet Output', detail: 'Partitioned S3 sink', status: 'normal' },
      ],
      annotation: 'Container RSS spikes past 2GB within 14 seconds during stage 2.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'py-l3-c1',
          label: 'Stream compressed input incrementally in bounded chunks using generators or iterators',
          weight: 30,
          requiredSpecificity: 'Stream line-by-line or chunk-by-chunk from gzip/S3 (using Python generators, `orjson`, or `pyarrow.json.open_json`) without materializing the dataset in memory.',
          expectedConcepts: ['stream', 'generator', 'yield', 'chunk', 'bounded batch', 'orjson', 'pyarrow.json'],
        },
        {
          id: 'py-l3-c2',
          label: 'Write incrementally with PyArrow ParquetWriter and fixed schema',
          weight: 30,
          requiredSpecificity: 'Convert each bounded batch to a `pyarrow.Table` or `RecordBatch` with an explicit `pyarrow.Schema` and flush sequentially via `pq.ParquetWriter` (or DuckDB/Polars streaming sink).',
          expectedConcepts: ['ParquetWriter', 'PyArrow', 'RecordBatch', 'explicit schema', 'DuckDB', 'Polars sink_parquet', 'row group'],
        },
        {
          id: 'py-l3-c3',
          label: 'Control memory ceiling via batch size, row-group sizing, and backpressure',
          weight: 25,
          requiredSpecificity: 'Size batches/row groups (e.g., 64MB-128MB or ~100k rows) so Parquet compression stays efficient while peak RSS stays well below 2GB, bounding any producer-consumer queues.',
          expectedConcepts: ['row group size', '64MB', '128MB', 'backpressure', 'bounded queue', 'peak RSS', 'memory ceiling'],
        },
      ],
      depthBonuses: [
        {
          id: 'py-l3-b1',
          label: 'Address CPython/PyArrow allocator retention or parallelize across shard files',
          weight: 15,
          requiredSpecificity: 'Mention calling `pa.default_memory_pool().release_unused()` / jemalloc tuning to avoid RSS creep, or splitting multiple S3 objects across 4 worker processes with `isal`/`pigz` fast decompression.',
          expectedConcepts: ['release_unused', 'jemalloc', 'memory_pool', 'fragmentation', 'shard', 'isal', 'decompress'],
        },
      ],
      redFlags: [
        {
          id: 'py-l3-rf1',
          label: 'Loads full dataset into pandas or relies only on gc.collect after full read',
          triggerPatterns: [
            'read everything into pandas then drop columns',
            'just increase container RAM to 256GB',
            'call gc.collect after pd.read_json',
          ],
          penalty: -30,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['use big data', 'just rewrite in Spark without explaining memory', 'optimize pandas'],
    },
    modelAnswer: {
      summary:
        'Replace `pd.read_json()` with a bounded streaming pipeline using `orjson` + `pyarrow.ParquetWriter` (or Polars/DuckDB streaming) with an explicit schema and 64–128MB row groups.',
      fullAnswer:
        'Never materialize the 180GB uncompressed JSONL in pandas. Stream the S3 gzip body incrementally through a Python generator yielding bounded chunks of ~50k–100k rows parsed with `orjson` (or use DuckDB / Polars `scan_ndjson().sink_parquet()`). Convert each chunk into a `pyarrow.RecordBatch` against an explicit `pyarrow.Schema` so column types never drift between chunks, and append directly to `pq.ParquetWriter` targeting 64MB to 128MB row groups for strong Snappy/Zstd compression while keeping peak RSS under 600MB. If parallelizing across 4 vCPUs, use a bounded queue for backpressure and periodically call `pa.default_memory_pool().release_unused()` so Arrow\'s jemalloc arena does not hold peak RSS.',
      keyElements: [
        {
          id: 'py-l3-k1',
          phrase: 'Python generator yielding bounded chunks',
          category: 'mechanism',
          explanation: 'Guarantees O(batch_size) memory instead of O(dataset_size).',
        },
        {
          id: 'py-l3-k2',
          phrase: 'explicit `pyarrow.Schema`',
          category: 'concept',
          explanation: 'Prevents chunk-to-chunk schema inference mismatch that crashes ParquetWriter.',
        },
        {
          id: 'py-l3-k3',
          phrase: '64MB to 128MB row groups',
          category: 'metric',
          explanation: 'Balances Parquet query pruning and compression against the 2GB container limit.',
        },
        {
          id: 'py-l3-k4',
          phrase: 'pa.default_memory_pool().release_unused()',
          category: 'tradeoff',
          explanation: 'Addresses real-world Arrow/allocator RSS retention inside tight cgroups.',
        },
      ],
    },
  },
  {
    id: 'py-l4-gunicorn-cow-memory',
    domainSlug: 'python',
    topicSlug: 'internals-memory',
    topicName: 'CPython Internals & Memory',
    level: 4,
    title: 'Gunicorn `--preload` Copy-on-Write Memory Bleed',
    prompt:
      'You enabled `gunicorn --preload` to share a 1.2GB read-only NLP lookup dictionary across 4 forked workers on a 12GB host. Within 20 minutes, every worker grows to 2.9GB RSS and the container gets OOMKilled. Inspect the telemetry nodes, expose why shared memory broke, and redesign the architecture.',
    constraints: [
      '12GB host cgroup memory ceiling',
      '1.2GB lookup table queried on every HTTP request at 1,500 RPS',
      'Cannot drop below 4 concurrent worker processes',
    ],
    timeLimitSec: 120,
    hint: 'Inspect what happens to CPython object headers (`ob_refcnt` and GC generation pointers) when a forked worker merely READS a preloaded Python dict.',
    diagram: {
      kind: 'architecture-graph',
      title: 'Gunicorn Forked Workers — CoW Page Fault Telemetry',
      nodes: [
        {
          id: 'master',
          label: 'Gunicorn Master',
          sublabel: '--preload active',
          type: 'service',
          x: 16,
          y: 50,
          status: 'healthy',
          telemetry: {
            'RSS': '1.4 GB',
            'Preloaded Dict': '1.2 GB (read-only)',
            'Fork Count': '4 workers',
          },
        },
        {
          id: 'workers',
          label: '4x Worker Procs',
          sublabel: 'CPython 3.11',
          type: 'service',
          x: 52,
          y: 28,
          status: 'critical',
          telemetry: {
            'RSS / Worker': '2.9 GB',
            'Private Dirty': '2.7 GB / worker',
            'CoW Page Faults': '18,400 / sec',
            'GC Gen2 Runs': '14 / min',
          },
        },
        {
          id: 'cgroup',
          label: 'Host Cgroup Limit',
          sublabel: 'OOMKiller',
          type: 'alert',
          x: 84,
          y: 50,
          status: 'critical',
          telemetry: {
            'Total RSS': '11.8 GB / 12.0 GB',
            'OOM Kills (1h)': '3',
            'Swap': 'Disabled',
          },
        },
        {
          id: 'shared-store',
          label: 'Optional External/Mmap',
          sublabel: 'Not currently used',
          type: 'cache',
          x: 52,
          y: 78,
          status: 'warning',
          telemetry: {
            'Current Usage': '0%',
            'Candidate': 'LMDB / mmap / Redis',
          },
        },
      ],
      edges: [
        { from: 'master', to: 'workers', label: 'fork() CoW pages', style: 'critical' },
        { from: 'workers', to: 'cgroup', label: '11.8GB RSS spike', style: 'critical' },
        { from: 'workers', to: 'shared-store', label: 'unused bypass', style: 'dashed' },
      ],
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'py-l4-c1',
          label: 'Explain CPython reference counting mutating read-only pages via Copy-on-Write',
          weight: 35,
          requiredSpecificity: 'Explain that merely reading a Python object increments/decrements `ob_refcnt` (`Py_INCREF`/`Py_DECREF`), which writes to the 4KB memory page and triggers OS Copy-on-Write duplication in every worker.',
          expectedConcepts: ['Copy-on-Write', 'CoW', 'ob_refcnt', 'reference count', 'Py_INCREF', '4KB page', 'private dirty'],
        },
        {
          id: 'py-l4-c2',
          label: 'Explain cyclic GC header mutations and `gc.freeze()` mitigation',
          weight: 25,
          requiredSpecificity: 'Identify that CPython cyclic GC walks Gen2 objects and mutates `PyGC_Head` flags/links, causing massive CoW faults; calling `gc.freeze()` in master before `fork()` moves preloaded objects out of GC tracking.',
          expectedConcepts: ['gc.freeze', 'cyclic GC', 'Gen2', 'PyGC_Head', 'before fork', 'post_fork'],
        },
        {
          id: 'py-l4-c3',
          label: 'Move large read-only data out of Python heap into mmap / LMDB / shared memory',
          weight: 25,
          requiredSpecificity: 'Propose moving the 1.2GB lookup table out of CPython objects into OS-shared `mmap` (LMDB, SQLite read-only mmap, Arrow/NumPy memmap, or Redis/shared_memory) so OS pages stay genuinely shared with zero refcount writes.',
          expectedConcepts: ['mmap', 'LMDB', 'shared_memory', 'memmap', 'off-heap', 'Redis', 'zero refcount'],
        },
      ],
      depthBonuses: [
        {
          id: 'py-l4-b1',
          label: 'Cite Python 3.12+ Immortal Objects (PEP 683) or Gunicorn `max_requests` jitter',
          weight: 15,
          requiredSpecificity: 'Mention PEP 683 immortal objects avoiding refcount writes for core singletons (though not arbitrary user dicts) or pairing `gc.freeze()` with `--max-requests` + `--max-requests-jitter` to bound long-term heap fragmentation.',
          expectedConcepts: ['PEP 683', 'immortal objects', 'max-requests', 'max_requests_jitter', 'heap fragmentation', 'jemalloc'],
        },
      ],
      redFlags: [
        {
          id: 'py-l4-rf1',
          label: 'Claims Python dicts stay shared because workers never write to dictionary keys',
          triggerPatterns: [
            'reads never trigger copy-on-write',
            'dictionary is read-only so memory stays shared',
            'just disable garbage collection completely forever',
          ],
          penalty: -30,
          hardScoreCap: 50,
        },
      ],
      buzzwordTraps: ['Python just leaks memory', 'switch to async without fixing heap', 'tune Linux swap'],
    },
    modelAnswer: {
      summary:
        'CPython reference counting (`ob_refcnt`) and Gen2 cyclic GC mutate object headers on read, shattering Linux Copy-on-Write; mitigate with `gc.freeze()` before fork and move the 1.2GB table off-heap into `mmap`/LMDB.',
      fullAnswer:
        'In CPython, reading a preloaded dictionary is not read-only at the OS page level: every lookup executes `Py_INCREF` and `Py_DECREF` on `ob_refcnt`, and every Gen2 cyclic GC sweep mutates `PyGC_Head` pointers. Writing even one byte dirties the 4KB page and triggers Linux Copy-on-Write, duplicating the 1.2GB table into private dirty memory across all 4 workers until the 12GB cgroup OOMKills. Short term, call `gc.collect()` and `gc.freeze()` in the Gunicorn `when_ready` hook before workers fork to stop Gen2 sweeps from touching preloaded pages, and add `--max-requests` with `--max-requests-jitter`. Permanently, move the 1.2GB lookup table off the CPython heap into an OS-shared `mmap` store like LMDB or Arrow memory-mapped files so the kernel shares physical pages with zero refcount writes.',
      keyElements: [
        {
          id: 'py-l4-k1',
          phrase: 'executes `Py_INCREF` and `Py_DECREF` on `ob_refcnt`',
          category: 'mechanism',
          explanation: 'Explains why read-only Python workloads still dirty OS memory pages.',
        },
        {
          id: 'py-l4-k2',
          phrase: 'Gen2 cyclic GC sweep mutates `PyGC_Head` pointers',
          category: 'mechanism',
          explanation: 'Connects directly to the telemetry showing 14 Gen2 runs/min and 18.4k CoW page faults/sec.',
        },
        {
          id: 'py-l4-k3',
          phrase: '`gc.freeze()` in the Gunicorn `when_ready` hook',
          category: 'tradeoff',
          explanation: 'High-leverage immediate mitigation before re-architecting storage.',
        },
        {
          id: 'py-l4-k4',
          phrase: 'OS-shared `mmap` store like LMDB',
          category: 'concept',
          explanation: 'Eliminates per-worker Python object header duplication completely.',
        },
      ],
    },
    followUpPrompt:
      'If you migrate the lookup table to LMDB over `mmap`, how does Linux page cache count toward your Kubernetes container memory cgroup limit, and how do you avoid false OOM alerts?',
  },
  {
    id: 'py-l5-gil-thread-starvation-warroom',
    domainSlug: 'python',
    topicSlug: 'debugging-profiling',
    topicName: 'Production Profiling & Debugging',
    level: 5,
    title: 'War-Room: GIL Convoy & Tail-Latency Collapse in Inference Gateway',
    prompt:
      'P50 latency on your multi-tenant Python inference gateway is 28ms, but P99.9 exploded from 120ms to 4,200ms after adding JSON schema validation and custom feature normalization inside an `asyncio` + 32-thread `ThreadPoolExecutor` service. Walk the war room through live profiling, root cause, immediate stabilization, and permanent architecture.',
    constraints: [
      'Cannot restart-wipe live traffic; zero-downtime triage required',
      '8 vCPU container running Python 3.11; P99.9 SLA is <200ms',
      'Enterprise tenants send up to 2MB JSON payloads concurrently with tiny 2KB requests',
    ],
    timeLimitSec: 150,
    hint: 'Look at the CPU utilization (105% on an 8-core box), thread count (32), and pure-Python regex/JSON parsing fighting the event loop for the GIL.',
    diagram: {
      kind: 'architecture-graph',
      title: 'War-Room Telemetry — Hybrid AsyncIO + ThreadPool Gateway',
      nodes: [
        {
          id: 'ingress',
          label: 'Multi-Tenant Ingress',
          sublabel: '2KB & 2MB JSON mix',
          type: 'user',
          x: 12,
          y: 50,
          status: 'warning',
          telemetry: {
            'RPS': '900 req/s',
            'Payload P50/P99': '4KB / 2.1MB',
            'P50 Latency': '28 ms',
            'P99.9 Latency': '4,200 ms',
          },
        },
        {
          id: 'event-loop',
          label: 'Uvicorn Event Loop',
          sublabel: 'Single Process',
          type: 'service',
          x: 42,
          y: 30,
          status: 'critical',
          telemetry: {
            'Loop Lag P99': '1,950 ms',
            'GIL Wait Time': '82% of wall time',
            'Switch Interval': '5 ms (default)',
          },
        },
        {
          id: 'thread-pool',
          label: 'ThreadPoolExecutor',
          sublabel: '32 Python Threads',
          type: 'service',
          x: 42,
          y: 74,
          status: 'critical',
          telemetry: {
            'Active Threads': '32 / 32 pegged',
            'Container CPU': '105% / 800% (8 vCPU)',
            'Task': 'Pure-Python JSON + Regex',
          },
        },
        {
          id: 'model-backend',
          label: 'gRPC Model Backend',
          sublabel: 'Healthy upstream',
          type: 'model',
          x: 84,
          y: 50,
          status: 'healthy',
          telemetry: {
            'P50 / P99': '14 ms / 38 ms',
            'Errors': '0.00%',
          },
        },
      ],
      edges: [
        { from: 'ingress', to: 'event-loop', label: '900 RPS', style: 'solid' },
        { from: 'event-loop', to: 'thread-pool', label: 'GIL convoy thrash', style: 'critical' },
        { from: 'event-loop', to: 'model-backend', label: 'gRPC call', style: 'solid' },
      ],
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'py-l5-c1',
          label: 'Diagnose GIL contention and convoy starvation between 32 CPU threads and the event loop',
          weight: 30,
          requiredSpecificity: 'Point to 105% CPU on an 8-vCPU host + 32 active pure-Python threads proving GIL serialization, where CPU-bound threads starve the asyncio event loop thread trying to re-acquire the GIL (GIL convoy effect).',
          expectedConcepts: ['GIL', 'GIL contention', 'convoy', '105% CPU', 'serialized', 'starve the event loop', 'pure Python'],
        },
        {
          id: 'py-l5-c2',
          label: 'Run low-overhead production profiling before changing code',
          weight: 25,
          requiredSpecificity: 'Use `py-spy top` / `py-spy record --gil` (or `perf` / `austin`) out-of-process with `--gil` flamegraphs to confirm exact functions holding the GIL without restarting or adding heavy tracing overhead.',
          expectedConcepts: ['py-spy', '--gil', 'flamegraph', 'sampling profiler', 'austin', 'perf', 'without restarting'],
        },
        {
          id: 'py-l5-c3',
          label: 'Eliminate GIL bottleneck via multi-process isolation and C/Rust extensions + tenant bulkheading',
          weight: 30,
          requiredSpecificity: 'Replace pure-Python validation/parsing with Rust/C-backed `orjson` and `Pydantic v2` (`pydantic-core`), scale across multiple processes (`ProcessPoolExecutor` or multi-worker Uvicorn/Gunicorn across all 8 cores), and bulkhead/cap large 2MB payloads with admission control.',
          expectedConcepts: ['ProcessPoolExecutor', 'multi-process', 'orjson', 'Pydantic v2', 'Rust', 'bulkhead', 'admission control', 'payload size'],
        },
      ],
      depthBonuses: [
        {
          id: 'py-l5-b1',
          label: 'Address immediate incident mitigation and thread-pool downsizing / switch interval nuance',
          weight: 15,
          requiredSpecificity: 'Detail immediate mitigation (shrink thread pool from 32 to avoid GIL thrashing, rate-limit/isolate 2MB payloads, scale replicas) and note why raising `sys.setswitchinterval` worsens tail latency while reducing thread count cuts GIL ping-pong.',
          expectedConcepts: ['shrink thread pool', 'setswitchinterval', 'rate limit', 'noisy neighbor', 'rollback', 'free-threaded', 'PEP 703'],
        },
      ],
      redFlags: [
        {
          id: 'py-l5-rf1',
          label: 'Recommends increasing ThreadPoolExecutor workers to 64+ or running cProfile on live traffic',
          triggerPatterns: [
            'increase thread pool to 64',
            'add more threads to use all 8 cores',
            'attach cProfile to every production request',
          ],
          penalty: -35,
          hardScoreCap: 40,
        },
      ],
      buzzwordTraps: ['rewrite the whole company in Go', 'just add Redis caching', 'tune TCP buffers'],
    },
    modelAnswer: {
      summary:
        '105% CPU across 8 cores with 32 pegged pure-Python threads is classic GIL convoy starvation; confirm with `py-spy record --gil`, shed/bulkhead 2MB payloads immediately, and move to multi-process workers plus Rust-backed `orjson` and `Pydantic v2`.',
      fullAnswer:
        'Look at the telemetry: 32 active threads on an 8-vCPU host are stuck at 105% CPU while event-loop lag hits 1,950ms. That is classic GIL contention and convoy starvation—pure-Python JSON parsing and regex validation hold the GIL across 5ms switch intervals, starving the single asyncio I/O thread whenever 2MB payloads arrive. First, confirm live with zero restarts by attaching `py-spy record --gil` to generate a GIL-filtered flamegraph. For immediate stabilization, shrink the thread pool dramatically so fewer threads fight over the GIL, enforce payload-size bulkheading/rate limits on the 2MB noisy-neighbor tenant, and roll back or bypass the new pure-Python validator. Permanently, replace the validator with Rust-backed `orjson` and `Pydantic v2`, run 8 process-isolated workers (or a separate `ProcessPoolExecutor`/CPU worker tier) to utilize all 8 cores independently of the GIL, and add admission control with separate queues for large payloads.',
      keyElements: [
        {
          id: 'py-l5-k1',
          phrase: 'classic GIL contention and convoy starvation',
          category: 'mechanism',
          explanation: 'Directly explains why 8 cores sit idle at 105% while P99.9 hits 4,200ms.',
        },
        {
          id: 'py-l5-k2',
          phrase: 'py-spy record --gil',
          category: 'mechanism',
          explanation: 'Safe, out-of-process sampling profiler that proves GIL ownership in production.',
        },
        {
          id: 'py-l5-k3',
          phrase: 'Rust-backed `orjson` and `Pydantic v2`',
          category: 'tradeoff',
          explanation: 'Cuts CPU time by an order of magnitude and minimizes GIL hold duration.',
        },
        {
          id: 'py-l5-k4',
          phrase: '8 process-isolated workers',
          category: 'concept',
          explanation: 'Unlocks true multi-core parallelism while isolating I/O from heavy payloads.',
        },
      ],
    },
    followUpPrompt:
      'Suppose leadership asks whether migrating to Python 3.13/3.14 free-threaded (no-GIL) mode eliminates the need for tenant bulkheading. How do you push back?',
  },
];
