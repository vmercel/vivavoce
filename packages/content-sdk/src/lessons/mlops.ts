import type { LessonCard } from '@vivavo/shared';

export const MLOPS_LESSONS: LessonCard[] = [
  {
    id: 'mlops-lesson-1',
    domainSlug: 'mlops',
    order: 1,
    kicker: 'Hardware Economics',
    title: 'Arithmetic Intensity & the GPU Roofline Model',
    howToRead:
      'At B=1 (red anomaly), GPU hits only 18/312 TFLOPS—94% of compute sits idle waiting on HBM memory bandwidth.',
    actionStep:
      'Enable dynamic batching toward B=16–32 or quantize FP16->INT8/FP8 to halve HBM bytes moved per forward pass.',
    factSummary:
      'GPU serving performance is bounded by whichever limit hits first: HBM memory bandwidth (moving weights/tensors onto registers) or Tensor Core compute throughput (FLOP/s). Low-batch inference sits on the memory-bandwidth slope, meaning moving bytes—not math—dominates wall-clock latency.',
    keyTakeaways: [
      'On the memory-bandwidth slope, cutting weight/activation precision (FP16 -> INT8/FP8) speeds up latency nearly linearly by shrinking bytes read from HBM.',
      'Increasing batch size raises arithmetic intensity (FLOPs per byte loaded) until throughput hits the horizontal compute roofline.',
      'Operator fusion (TensorRT / `torch.compile`) eliminates intermediate HBM round-trips between elementwise layers like LayerNorm, bias, and GeLU.',
    ],
    productionTrap:
      'Buying a GPU with 2x higher peak TFLOPS barely improves a batch=1 memory-bound model if HBM bandwidth stayed flat—always inspect bandwidth saturation first.',
    diagram: {
      kind: 'metric-chart',
      title: 'GPU Roofline: Achieved Throughput vs Batch Size',
      chartType: 'line',
      xLabel: 'Concurrent Batch Size',
      yLabel: 'Achieved Throughput (TFLOPS)',
      series: [
        {
          name: 'Achieved TFLOPS (FP16)',
          color: '#F59E0B',
          points: [
            { x: 'B=1', y: 18, anomaly: true },
            { x: 'B=4', y: 68 },
            { x: 'B=16', y: 245 },
            { x: 'B=32', y: 310 },
            { x: 'B=64', y: 315 },
          ],
        },
        {
          name: 'Compute Roofline Ceiling',
          color: '#EF4444',
          points: [
            { x: 'B=1', y: 312 },
            { x: 'B=4', y: 312 },
            { x: 'B=16', y: 312 },
            { x: 'B=32', y: 312 },
            { x: 'B=64', y: 312 },
          ],
        },
      ],
      callout: 'B=1 wastes >90% of Tensor Cores waiting on HBM; compute saturates around the B=16–32 ridge point.',
    },
    readTimeSec: 30,
  },
  {
    id: 'mlops-lesson-2',
    domainSlug: 'mlops',
    order: 2,
    kicker: 'GPU Multi-Tenancy',
    title: 'Packing Models on Shared GPUs: MIG vs MPS vs Time-Slicing',
    howToRead:
      'Compare red K8s Time-Slicing (zero VRAM isolation, high jitter) against green MIG (hardware-isolated SMs & HBM).',
    actionStep:
      'Assign MIG slices for strict prod P99 SLAs, MPS only for trusted co-tenants, and limit time-slicing to dev/CI.',
    factSummary:
      'Running one small 2GB model per 80GB GPU burns cloud budget, but naive container sharing turns one tenant\'s traffic spike into another tenant\'s OOM or P99 collapse. Pick the GPU partitioning layer based on your exact latency and fault-isolation SLA.',
    keyTakeaways: [
      'MIG (Multi-Instance GPU) carves hardware SMs, L2 cache, and HBM into strictly isolated slices—zero noisy-neighbor jitter, fixed profile sizes.',
      'MPS (Multi-Process Service) lets concurrent kernels share SMs for higher average utilization, but a single fault or VRAM spike can impact co-tenants.',
      'Kubernetes Time-Slicing multiplexes GPUs via context switching with zero memory protection—fine for dev/notebooks, risky for strict latency SLOs.',
    ],
    productionTrap:
      'Enabling Kubernetes GPU time-slicing for latency-sensitive production microservices causes hidden VRAM OOM crashes and unpredictable context-switch tail spikes during burst traffic.',
    diagram: {
      kind: 'architecture-graph',
      title: 'GPU Partitioning Modes — Isolation vs Utilization',
      nodes: [
        {
          id: 'gpu-host',
          label: 'Physical A100/H100',
          sublabel: '80 GB HBM3',
          type: 'gpu',
          x: 14,
          y: 50,
          status: 'healthy',
          telemetry: {
            'Goal': 'Pack small models safely',
            'Trade-off': 'Isolation vs Elasticity',
          },
        },
        {
          id: 'mig',
          label: 'NVIDIA MIG',
          sublabel: 'Hardware Partitioning',
          type: 'service',
          x: 56,
          y: 20,
          status: 'healthy',
          telemetry: {
            'SM & VRAM Isolation': 'Hard (Hardware)',
            'Fault Blast Radius': 'Isolated to slice',
            'Best For': 'Strict Prod P99 SLAs',
          },
        },
        {
          id: 'mps',
          label: 'NVIDIA MPS',
          sublabel: 'Concurrent Compute',
          type: 'service',
          x: 56,
          y: 50,
          status: 'warning',
          telemetry: {
            'SM & VRAM Isolation': 'Soft (Shared HBM)',
            'Utilization': 'High elastic packing',
            'Best For': 'Trusted multi-model pods',
          },
        },
        {
          id: 'timeslice',
          label: 'K8s Time-Slicing',
          sublabel: 'Context Multiplexing',
          type: 'alert',
          x: 56,
          y: 82,
          status: 'critical',
          telemetry: {
            'SM & VRAM Isolation': 'None (OOM risk)',
            'Tail Latency': 'High jitter',
            'Best For': 'Dev / CI / Interactive',
          },
        },
      ],
      edges: [
        { from: 'gpu-host', to: 'mig', label: 'hard slices', style: 'solid' },
        { from: 'gpu-host', to: 'mps', label: 'shared queues', style: 'dashed' },
        { from: 'gpu-host', to: 'timeslice', label: 'sw context switch', style: 'critical' },
      ],
    },
    readTimeSec: 35,
  },
  {
    id: 'mlops-lesson-3',
    domainSlug: 'mlops',
    order: 3,
    kicker: 'Reproducible Lineage',
    title: 'The Four-Way Immutable Artifact Contract in Model CI/CD',
    howToRead:
      'Stage 3 (Golden Parity Gate) blocks promotion unless code SHA, image @sha256, and Iceberg snapshot reproduce within 1e-5.',
    actionStep:
      'Pin digests instead of :latest tags and promote the exact signed bundle unchanged from shadow to canary to prod.',
    factSummary:
      'Unlike stateless web binaries, a trained model\'s behavior is a pure function of four inputs: training code, runtime environment, dataset snapshot, and feature schema. If even one reference points to a mutable tag (`:latest` or a live table), rollbacks and post-mortem reproductions fail.',
    keyTakeaways: [
      'Pin every candidate release by cryptographic digest: Git SHA + Container `@sha256` + Lakehouse Snapshot ID + Feature Schema Version.',
      'Promote the exact same immutable artifact from staging -> shadow -> canary -> prod; never rebuild weights per environment.',
      'Run automated parity tests (saved golden input vectors vs expected scores within `1e-5` tolerance) inside CI before registry promotion.',
    ],
    productionTrap:
      'Rebuilding a model image with `pip install` or querying an unversioned SQL table during incident rollback produces subtly different weights than the last known-good production checkpoint.',
    diagram: {
      kind: 'pipeline-flow',
      title: 'Immutable ML Release Bundle Lineage',
      stages: [
        { id: 'c1', label: 'Code + Image Digest', detail: 'Git SHA & @sha256 runtime', status: 'normal' },
        { id: 'c2', label: 'Data Snapshot ID', detail: 'Iceberg/Delta time-travel hash', status: 'normal' },
        { id: 'c3', label: 'Golden Parity Gate', detail: 'Schema + numerical diff < 1e-5', status: 'bottleneck' },
        { id: 'c4', label: 'Signed Bundle', detail: 'Promoted unchanged across envs', status: 'normal' },
      ],
      annotation: 'Zero mutable tags (`latest`) anywhere in the lineage graph ensures deterministic <60s rollback.',
    },
    readTimeSec: 25,
  },
  {
    id: 'mlops-lesson-4',
    domainSlug: 'mlops',
    order: 4,
    kicker: 'Runtime Safety',
    title: 'Inference Output Invariants & Graceful Fallback Wrappers',
    howToRead:
      'Lines 4–6 catch NaN/Inf or out-of-range logits before returning HTTP 200 and increment an explicit invariant alert metric.',
    actionStep:
      'Guard every predictor with math.isfinite + range bounds and route violations to an in-process heuristic fallback.',
    factSummary:
      'ML models rarely crash loudly—they fail silently by returning `NaN`, constant scores, or garbage logits when an upstream feature schema drifts or a quantized kernel overflows. Production serving endpoints enforce hard runtime contracts and fail closed to a vetted fallback.',
    keyTakeaways: [
      'Assert finite, in-range outputs (`math.isfinite`, probability in `[0, 1]`) on every inference response before emitting downstream.',
      'Track fallback invocation rate and null-feature rate as first-class PagerDuty SLOs alongside HTTP 5xx and P99 latency.',
      'Keep a fast, zero-dependency heuristic or distilled fallback model warmed in-process so upstream timeouts degrade gracefully instead of cascading.',
    ],
    productionTrap:
      'Replacing `NaN` predictions with `0.0` or `0.5` inside a `try/except` block keeps HTTP 200 graphs green while quietly corrupting pricing, ranking, or risk decisions for hours.',
    diagram: {
      kind: 'code-cloze',
      title: 'serving/safe_predictor.py — Runtime Invariant Guard',
      language: 'python',
      lines: [
        { lineNo: 1, code: 'def score_with_guard(model, feats: dict, deadline_ms: int = 25) -> ScoreResult:', highlight: 'normal' },
        { lineNo: 2, code: '    prob = model.predict_one(feats, timeout_ms=deadline_ms)', highlight: 'normal' },
        { lineNo: 3, code: '    # NEVER coerce NaN/Inf silently to 0.5 — emit metric & route to safe fallback', highlight: 'bug' },
        { lineNo: 4, code: '    if not math.isfinite(prob) or not (0.0 <= prob <= 1.0):', highlight: 'focus' },
        { lineNo: 5, code: '        metrics.inc("model.output_invariant_violation")', highlight: 'focus' },
        { lineNo: 6, code: '        return ScoreResult(value=heuristic_fallback(feats), degraded=True)', highlight: 'focus' },
        { lineNo: 7, code: '    return ScoreResult(value=prob, degraded=False)', highlight: 'normal' },
      ],
      blanks: [],
    },
    readTimeSec: 30,
  },
  {
    id: 'mlops-lesson-5',
    domainSlug: 'mlops',
    order: 5,
    kicker: 'GPU Incident Triage',
    title: 'Decoding `kubectl describe pod` GPU, Host-RAM & NCCL Failures',
    howToRead:
      'Match Exit 137 to host RAM, SIGBUS (135) to 64Mi /dev/shm, CUDA OOM to HBM VRAM, and Xid 74/79 to failed GPU hardware.',
    actionStep:
      'Raise pod RAM or mount memory emptyDir for /dev/shm; cordon & drain the node immediately on DCGM Xid 74/79.',
    factSummary:
      'GPU pods fail in distinct memory and hardware domains that look deceptively similar from a high-level alert. Reading exit codes, mount sizes, and DCGM Xid telemetry separates Linux host-cgroup OOMKills from CUDA VRAM exhaustion and shared-memory crashes in seconds.',
    keyTakeaways: [
      'Exit Code `137` (`OOMKilled`) is a Linux host-RAM cgroup kill, NOT a PyTorch CUDA VRAM OOM (`torch.cuda.OutOfMemoryError`).',
      '`SIGBUS` inside PyTorch DataLoader workers almost always signals Kubernetes\' default 64Mi `/dev/shm` tmpfs filling up.',
      'An `NCCL Watchdog Timeout` is usually a symptom, not the root cause—find the single crashed or grey-failing peer rank first.',
    ],
    productionTrap:
      'Shrinking neural network batch size or turning on activation checkpointing after seeing `OOMKilled (Exit Code 137)` wastes hours when host DataLoader workers or `/dev/shm` caused the kill.',
    diagram: {
      kind: 'terminal-log',
      title: 'GPU Pod Failure Signatures — Fast Triage Reference',
      command: 'kubectl describe pod <gpu-pod> | grep -E "Reason|Exit Code|Xid|SIGBUS"',
      environment: 'eks-gpu-cluster-ops',
      lines: [
        { level: 'error', text: 'Signature 1: Reason=OOMKilled, Exit Code=137 -> Host cgroup RAM limit exceeded (NOT GPU VRAM)' },
        { level: 'warn', text: 'Signature 2: Signal SIGBUS (Exit 135)        -> /dev/shm 64Mi default full (mount memory emptyDir)' },
        { level: 'highlight', text: 'Signature 3: RuntimeError: CUDA out of memory -> GPU HBM VRAM exhausted (tune batch/precision/KV)' },
        { level: 'error', text: 'Signature 4: DCGM Xid 74 / 79 / 48           -> Hardware NVLink/ECC/GPU fallen off bus (cordon node!)' },
      ],
      callout: 'Match the exact exit code and signal to the right memory plane (Host RAM vs /dev/shm vs GPU HBM vs NVLink hardware).',
    },
    readTimeSec: 30,
  },
  {
    id: 'mlops-lesson-6',
    domainSlug: 'mlops',
    order: 6,
    kicker: 'GPU Waterfalls',
    title: 'Spot Batch Queue Stall vs TensorRT Kernel in Triton Trace',
    howToRead:
      'Span #2 (queue_wait 48ms amber) + synchronous pageable H2D copy (22ms) eat 74% of 95ms while the GPU kernel only takes 21ms.',
    actionStep:
      'Cap Triton max_queue_delay_microseconds to 6000 and switch host buffers to pinned memory on async CUDA streams.',
    factSummary:
      'High GPU serving latency rarely stems from slow matrix math alone. Profiler waterfalls expose non-compute stalls: oversized dynamic-batch queueing, pageable PCIe copies, or a single straggler GPU blocking collective barriers.',
    keyTakeaways: [
      'Dynamic batching balances utilization against tail latency: oversized `max_queue_delay` punishes off-peak requests while GPU compute sits idle.',
      'Overlap H2D/D2H PCIe transfers with CUDA compute using pinned host memory and multiple async streams (`instance_group`).',
      'In synchronous distributed training (`AllReduce`), cluster step time equals the *slowest* GPU—monitor per-rank collective wait skew to catch grey failures.',
    ],
    productionTrap:
      'Monitoring only average cluster GPU utilization hides grey-failing straggler nodes burning 100% spin-wait cycles inside NCCL polling loops.',
    diagram: {
      kind: 'trace-capture',
      title: 'Triton Inference Waterfall — Batch Wait & Pageable H2D Stall',
      serviceName: 'triton-a100-pod-04',
      totalDurationMs: 98,
      traceId: 'tr_3c9e0a15',
      spans: [
        {
          id: 'mlopsl6-root',
          label: 'ModelInfer Batch=8 (95ms total)',
          service: 'triton-server',
          startMs: 0,
          durationMs: 95,
          depth: 0,
          status: 'warning',
          detail: 'Exceeds 45ms P99 serving SLA',
        },
        {
          id: 'mlopsl6-q',
          label: 'dynamic_batch.queue_wait',
          service: 'triton-scheduler',
          startMs: 1,
          durationMs: 48,
          depth: 1,
          status: 'blocked',
          detail: 'max_queue_delay=50ms starving off-peak batch',
        },
        {
          id: 'mlopsl6-h2d',
          label: 'cudaMemcpy H2D (pageable sync)',
          service: 'pcie-gen4',
          startMs: 49,
          durationMs: 22,
          depth: 1,
          status: 'error',
          detail: 'Unpinned host buffer blocks GPU stream start',
        },
        {
          id: 'mlopsl6-gpu',
          label: 'TensorRT FP16 Kernel',
          service: 'gpu-sm-stream-1',
          startMs: 71,
          durationMs: 21,
          depth: 1,
          status: 'ok',
          detail: 'Actual GPU math is fast (21ms)',
        },
        {
          id: 'mlopsl6-d2h',
          label: 'cudaMemcpyAsync D2H',
          service: 'pcie-gen4',
          startMs: 92,
          durationMs: 3,
          depth: 1,
          status: 'ok',
          detail: 'Response copy',
        },
      ],
      callout: '70ms of the 95ms request is batch-queue wait + unpinned H2D copy; actual TensorRT GPU math is only 21ms.',
    },
    readTimeSec: 30,
  },
];
