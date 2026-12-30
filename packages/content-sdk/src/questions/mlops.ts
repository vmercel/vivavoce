import type { ServerQuestion } from '@vivavo/shared';

export const MLOPS_QUESTIONS: ServerQuestion[] = [
  {
    id: 'mlops-l1-dynamic-batching-slot',
    domainSlug: 'mlops',
    topicSlug: 'serving-scaling',
    topicName: 'Model Serving & Autoscaling',
    level: 1,
    title: 'Fixing 8% GPU Utilization on Burst Inference Traffic',
    prompt:
      'Your NVIDIA Triton embedding server runs at 8% GPU SM utilization while P99 latency spikes during traffic bursts because every HTTP request executes as batch size 1. Speak the missing serving stage and its two core tuning knobs, and explain the latency-throughput trade-off.',
    constraints: [
      'A10G GPU serving 400 RPS bursty text embedding traffic',
      'P99 latency budget: <35ms end-to-end',
    ],
    timeLimitSec: 45,
    hint: 'Think about how Triton groups independent incoming requests on the server within a tiny millisecond window before launching a CUDA kernel.',
    diagram: {
      kind: 'pipeline-flow',
      title: 'Triton GPU Inference Path — Underutilized SMs',
      stages: [
        { id: 's1', label: 'gRPC Ingress', detail: '400 RPS individual requests (batch=1)', status: 'normal' },
        { id: 's2', label: '___ MISSING STAGE ___', detail: 'Coalesce concurrent requests with bounded wait', status: 'blank' },
        { id: 's3', label: 'TensorRT Forward Pass', detail: '8% GPU SM util (memory/launch bound)', status: 'bottleneck' },
        { id: 's4', label: 'Response Fan-Out', detail: 'Return per-request embeddings', status: 'normal' },
      ],
      annotation: 'Batch=1 is dominated by CUDA kernel launch & PCIe transfer overhead instead of Tensor Core compute.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'mlops-l1-c1',
          label: 'Name Dynamic Batching with max_batch_size and max_queue_delay knobs',
          weight: 45,
          requiredSpecificity: 'Identify the missing stage as `Dynamic Batching` and name its two primary controls: maximum/preferred batch size (`max_batch_size` / `preferred_batch_size`) and maximum queue wait timeout (`max_queue_delay_microseconds`).',
          expectedConcepts: ['Dynamic Batching', 'max_batch_size', 'preferred_batch_size', 'max_queue_delay', 'queue timeout', 'Triton'],
        },
        {
          id: 'mlops-l1-c2',
          label: 'Explain amortizing CUDA kernel launch/PCIe overhead and the latency vs throughput trade-off',
          weight: 40,
          requiredSpecificity: 'Explain that batching amortizes host-to-device PCIe transfers and CUDA kernel launch overhead so Tensor Cores saturate, while `max_queue_delay` strictly bounds tail latency during low-traffic lulls (trading a few ms of queue wait for huge throughput gains).',
          expectedConcepts: ['kernel launch', 'PCIe', 'Tensor Core', 'amortize', 'latency vs throughput', 'tail latency', 'low traffic'],
        },
      ],
      depthBonuses: [
        {
          id: 'mlops-l1-b1',
          label: 'Address padding waste on variable-length sequences (bucketing / ragged batching)',
          weight: 15,
          requiredSpecificity: 'Mention that batching variable-length text inputs causes wasted compute on padding tokens unless you use sequence-length bucketing or ragged/unpadded batching (e.g., BetterTransformer / FlashAttention varlen).',
          expectedConcepts: ['padding', 'bucketing', 'variable length', 'ragged batching', 'FlashAttention', 'unpadded'],
        },
      ],
      redFlags: [
        {
          id: 'mlops-l1-rf1',
          label: 'Suggests waiting indefinitely until a fixed batch size fills or moving to larger GPUs while keeping batch=1',
          triggerPatterns: [
            'always wait until 64 requests arrive before running',
            'upgrade to H100 while keeping batch size 1',
            'dynamic batching reduces single-request latency at zero traffic',
          ],
          penalty: -30,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['just use Kubernetes autoscaling', 'add more CUDA streams blindly', 'quantize without batching'],
    },
    modelAnswer: {
      summary:
        'Insert `Dynamic Batching` tuned with `max_batch_size` and `max_queue_delay_microseconds` to saturate Tensor Cores while strictly capping low-traffic tail latency.',
      fullAnswer:
        'The missing stage is `Dynamic Batching` inside Triton, configured with two critical knobs: `preferred_batch_size` / `max_batch_size` (e.g., 16 or 32) and `max_queue_delay_microseconds` (e.g., 2,000–5,000 us). Running at batch size 1 leaves GPU SMs at 8% because execution is dominated by CUDA kernel launch and PCIe transfer overhead; coalescing concurrent requests amortizes that overhead and saturates Tensor Cores, while `max_queue_delay_microseconds` caps the latency-vs-throughput trade-off so single requests never stall during quiet traffic periods. For variable-length text inputs, pair dynamic batching with sequence-length bucketing or ragged unpadded batching so one long prompt does not force wasted padding compute across the entire batch.',
      keyElements: [
        {
          id: 'mlops-l1-k1',
          phrase: '`Dynamic Batching` inside Triton',
          category: 'concept',
          explanation: 'Standard serving-layer primitive that turns batch=1 requests into efficient GPU batches.',
        },
        {
          id: 'mlops-l1-k2',
          phrase: '`max_queue_delay_microseconds`',
          category: 'metric',
          explanation: 'Prevents unbounded wait times during low-QPS periods to protect the 35ms SLA.',
        },
        {
          id: 'mlops-l1-k3',
          phrase: 'dominated by CUDA kernel launch and PCIe transfer overhead',
          category: 'mechanism',
          explanation: 'Explains why GPU SM utilization sits at 8% even under heavy burst load.',
        },
        {
          id: 'mlops-l1-k4',
          phrase: 'sequence-length bucketing or ragged unpadded batching',
          category: 'tradeoff',
          explanation: 'Eliminates hidden padding compute blowup in real-world NLP embedding workloads.',
        },
      ],
    },
  },
  {
    id: 'mlops-l2-hpa-cpu-gpu-bug',
    domainSlug: 'mlops',
    topicSlug: 'gpu-orchestration',
    topicName: 'GPU Infrastructure & Cost Ops',
    level: 2,
    title: 'Kubernetes GPU HPA Never Scaling & Dropping Traffic on Cold Starts',
    prompt:
      'During traffic spikes, your Triton GPU Deployment on Kubernetes drops 18% of requests with 502/504 errors: the HPA stays stuck at 2 replicas until manual scaling, and when new pods finally spin up, they immediately fail requests for 2.5 minutes. Diagnose both bugs in the manifest and specify the production fixes.',
    constraints: [
      'Triton pod loads a 14GB TensorRT engine from S3 on startup (~150s cold start)',
      'Peak traffic doubles in 90 seconds',
    ],
    timeLimitSec: 60,
    hint: 'Check what metric the HPA watches on a GPU pod, and look at what happens to traffic routing when a pod lacks a model-ready probe.',
    diagram: {
      kind: 'code-cloze',
      title: 'k8s/triton-hpa-and-deploy.yaml — Broken GPU Scaling',
      language: 'yaml',
      lines: [
        { lineNo: 1, code: 'kind: HorizontalPodAutoscaler', highlight: 'normal' },
        { lineNo: 2, code: 'metrics: [{ type: Resource, resource: { name: cpu, target: { averageUtilization: 70 } } }]', highlight: 'bug' },
        { lineNo: 3, code: 'behavior: { scaleDown: { stabilizationWindowSeconds: 0 } }', highlight: 'bug' },
        { lineNo: 4, code: '--- # Deployment container spec', highlight: 'normal' },
        { lineNo: 5, code: 'containers: [{ name: triton, image: triton:24.08, command: ["tritonserver", "--model-repository=s3://models"] }]', highlight: 'focus' },
        { lineNo: 6, code: '# readinessProbe: NONE  |  startupProbe: NONE', highlight: 'bug' },
      ],
      blanks: [],
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'mlops-l2-c1',
          label: 'Replace CPU HPA metric with GPU/inference-queue custom metrics via Prometheus/KEDA',
          weight: 35,
          requiredSpecificity: 'Explain that GPU inference pods saturate GPU SMs/queue depth while host CPU stays low (e.g., 10-20%), so CPU-based HPA never triggers; switch to custom/external metrics via KEDA or Prometheus Adapter scaling on `nv_inference_queue_duration_us`, pending queue depth, or DCGM GPU duty cycle.',
          expectedConcepts: ['CPU stays low', 'GPU utilization', 'queue depth', 'nv_inference_queue_duration', 'DCGM', 'KEDA', 'Prometheus Adapter', 'custom metric'],
        },
        {
          id: 'mlops-l2-c2',
          label: 'Add readinessProbe + startupProbe wired to Triton /v2/health/ready and fix scaleDown thrashing',
          weight: 30,
          requiredSpecificity: 'Configure a `startupProbe` (covering the 150s download) and `readinessProbe` hitting Triton\'s `/v2/health/ready` so Kubernetes Service endpoints hold traffic until the 14GB model finishes loading, and raise `scaleDown.stabilizationWindowSeconds` (e.g., 300s) to stop replica flapping.',
          expectedConcepts: ['readinessProbe', 'startupProbe', '/v2/health/ready', 'stabilizationWindowSeconds', '300', 'flapping', '502'],
        },
        {
          id: 'mlops-l2-c3',
          label: 'Eliminate the 150s S3 cold-start bottleneck for 90s traffic ramps',
          weight: 20,
          requiredSpecificity: 'Note that a 150s cold start cannot react to a 90s traffic doubling; keep weights warm locally via NVMe hostPath/DaemonSet model cache, shared fast PVC/EFS/FSx Lustre, or pre-baked/lazy-streamed container images (SOCI/Seekable OCI) plus warm headroom replicas.',
          expectedConcepts: ['150s cold start', 'NVMe cache', 'DaemonSet', 'PVC', 'pre-baked', 'warm headroom', 'Lustre'],
        },
      ],
      depthBonuses: [
        {
          id: 'mlops-l2-b1',
          label: 'Add graceful shutdown (`preStop` hook + `terminationGracePeriodSeconds`) and predictive/headroom scaling',
          weight: 15,
          requiredSpecificity: 'Include a `preStop` sleep hook so kube-proxy/EndpointSlice drains before Triton terminates in-flight requests on scale-down, and keep buffer headroom (or GPU node over-provisioning via low-priority pause pods) since GPU node provisioning itself takes 2-4 minutes.',
          expectedConcepts: ['preStop', 'graceful shutdown', 'pause pods', 'over-provisioning', 'Karpenter', 'node provisioning'],
        },
      ],
      redFlags: [
        {
          id: 'mlops-l2-rf1',
          label: 'Suggests lowering CPU target to 10% or only adding a livenessProbe pointing at TCP port',
          triggerPatterns: [
            'lower the CPU target to 5% or 10%',
            'use a TCP livenessProbe so Kubernetes restarts slow pods',
            'CPU utilization tracks GPU load accurately',
          ],
          penalty: -35,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['switch to serverless Lambda for 14GB GPU', 'just use Istio', 'increase pod CPU limits'],
    },
    modelAnswer: {
      summary:
        'CPU-based HPA stays blind while GPUs saturate, missing readiness/startup probes route traffic to unloading pods, and a 150s S3 download cannot keep up with 90s bursts; scale on Triton queue/DCGM metrics via KEDA, gate traffic on `/v2/health/ready`, raise scale-down stabilization, and cache models on local NVMe.',
      fullAnswer:
        'There are three production failures here. First, scaling on `cpu: 70%` fails because Triton saturates GPU SMs and inference queues while host CPU sits around 15%; replace CPU HPA with KEDA or Prometheus Adapter scaling on `nv_inference_queue_duration_us`, pending request count, or DCGM GPU duty cycle, and change `scaleDown.stabilizationWindowSeconds` from `0` to `300` to prevent flapping. Second, without a `startupProbe` and `readinessProbe` wired to Triton\'s `/v2/health/ready` endpoint, Kubernetes adds brand-new pods to the Service immediately while they are still downloading 14GB from S3, causing 2.5 minutes of 502s. Third, a 150-second S3 download plus GPU node boot cannot outrun a 90-second traffic spike; cache model artifacts on node-local NVMe via a DaemonSet (or FSx Lustre / pre-warmed images), keep GPU warm headroom with low-priority pause pods, and add a `preStop` drain hook for zero-drop scale-downs.',
      keyElements: [
        {
          id: 'mlops-l2-k1',
          phrase: 'scaling on `nv_inference_queue_duration_us`, pending request count, or DCGM GPU duty cycle',
          category: 'metric',
          explanation: 'Targets the true GPU saturation signal instead of idle host CPU.',
        },
        {
          id: 'mlops-l2-k2',
          phrase: '`startupProbe` and `readinessProbe` wired to Triton\'s `/v2/health/ready`',
          category: 'mechanism',
          explanation: 'Guarantees zero traffic hits a pod until model weights are resident in VRAM.',
        },
        {
          id: 'mlops-l2-k3',
          phrase: 'cache model artifacts on node-local NVMe via a DaemonSet',
          category: 'tradeoff',
          explanation: 'Cuts cold-start time from 150s down to seconds so autoscaling beats 90s traffic ramps.',
        },
        {
          id: 'mlops-l2-k4',
          phrase: 'keep GPU warm headroom with low-priority pause pods',
          category: 'concept',
          explanation: 'Solves the multi-minute cloud GPU VM provisioning bottleneck during sudden spikes.',
        },
      ],
    },
  },
  {
    id: 'mlops-l3-shadow-canary-rollout',
    domainSlug: 'mlops',
    topicSlug: 'cicd-deployment',
    topicName: 'Model CI/CD & Rollouts',
    level: 3,
    title: 'Zero-Downtime Shadow-to-Canary Rollout for 25k RPS Fraud Scoring',
    prompt:
      'You must promote a new GBDT fraud model that adds 6 new features into a 25,000 RPS payment-authorization API with a strict <30ms P99 SLA and zero tolerance for silent score regression. Design the end-to-end promotion pipeline from registry artifact to 100% traffic.',
    constraints: [
      '25,000 RPS payment API; P99 latency budget <30ms',
      'New model requires 6 newly added features (schema evolution)',
      'Zero customer impact during validation + deterministic rollback in <60s',
    ],
    timeLimitSec: 90,
    hint: 'Walk through immutable artifact lineage, schema expand-and-contract, non-blocking shadow mirroring, progressive canary traffic splitting, and automated rollback metrics.',
    diagram: {
      kind: 'pipeline-flow',
      title: 'Safe Model Promotion Pipeline — 25k RPS Payments',
      stages: [
        { id: 's1', label: 'Immutable Registry', detail: 'Model SHA + Data Hash + Feature Schema v2', status: 'normal' },
        { id: 's2', label: 'Async Shadow Mirror', detail: 'Forks live traffic; non-blocking PSI & P99 diff', status: 'normal' },
        { id: 's3', label: 'Progressive Canary', detail: '1% -> 10% -> 50% -> 100% with auto-rollback', status: 'bottleneck' },
        { id: 's4', label: 'Live Serving + Audit', detail: 'Dual-logged feature/score lineage', status: 'normal' },
      ],
      annotation: 'Must handle the 6 new features without breaking the current v1 production model during rollback.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'mlops-l3-c1',
          label: 'Pin immutable model-data-schema lineage and decouple the 6 new features via expand-and-contract',
          weight: 25,
          requiredSpecificity: 'Register an immutable artifact (model weights SHA, container digest, training dataset version, feature schema contract) and deploy the 6 new features into the online feature store BEFORE the model (expand-and-contract / backward-compatible schema) so v1 and v2 coexist cleanly during canary and instant rollback.',
          expectedConcepts: ['immutable', 'digest', 'lineage', 'expand-and-contract', 'backward compatible', 'deploy features first', 'schema contract'],
        },
        {
          id: 'mlops-l3-c2',
          label: 'Run asynchronous Shadow (dark) mirroring comparing latency, errors, and score distribution (PSI/KS)',
          weight: 30,
          requiredSpecificity: 'Mirror a sampled slice of live traffic asynchronously (fire-and-forget, zero blocking on the 30ms payment path) to the v2 candidate, validating P99 latency, null feature rates, and score distribution shift (PSI / KS / top-decile overlap) against v1 before serving a single real decision.',
          expectedConcepts: ['shadow', 'dark launch', 'asynchronous', 'non-blocking', 'PSI', 'KS', 'score distribution', 'null feature rate'],
        },
        {
          id: 'mlops-l3-c3',
          label: 'Execute progressive Canary rollout with automated SLO and business-metric rollback triggers',
          weight: 30,
          requiredSpecificity: 'Promote progressively (e.g., 1% -> 10% -> 50% -> 100%) using sticky routing/user-bucket hashing with automated rollback gates on P99 latency (>30ms), 5xx errors, decline-rate spike, and prediction drift—keeping v1 warm for <60s instant traffic shift.',
          expectedConcepts: ['canary', '1%', 'progressive', 'automated rollback', 'decline rate', 'P99', 'keep v1 warm', 'sticky routing'],
        },
      ],
      depthBonuses: [
        {
          id: 'mlops-l3-b1',
          label: 'Address shadow-traffic side-effect isolation and downstream feedback-loop/chargeback lag',
          weight: 15,
          requiredSpecificity: 'Ensure shadow requests never trigger downstream side effects (no real card blocks, write-isolated feature counters/audit logs tagged `shadow=true`) and note that true fraud chargebacks lag by weeks, so canary gates use proxy business guardrails (decline rate, manual-review queue spike, score calibration) first.',
          expectedConcepts: ['side effects', 'shadow=true', 'chargeback lag', 'proxy guardrail', 'decline rate', 'no real blocks'],
        },
      ],
      redFlags: [
        {
          id: 'mlops-l3-rf1',
          label: 'Blocks live payment response waiting for shadow model or swaps 100% traffic in place',
          triggerPatterns: [
            'wait for both v1 and v2 in the request path before responding',
            'deploy straight to 100% after unit tests pass',
            'mutate the feature schema in place breaking v1',
          ],
          penalty: -30,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['just use CI/CD best practices', 'blue-green without metrics', 'rely on manual QA'],
    },
    modelAnswer: {
      summary:
        'Decouple the 6 new features first via expand-and-contract, validate an immutable v2 artifact under non-blocking async Shadow traffic (checking P99, null rates, and PSI), then ramp a progressive Canary with automated latency and decline-rate rollbacks.',
      fullAnswer:
        'Start by pinning an immutable release artifact in the model registry tying together container digest, weights hash, training snapshot, and feature schema v2. Roll out the 6 new features to the online feature store first using expand-and-contract backward compatibility so v1 stays untouched and <60s rollback remains safe. Next, run asynchronous Shadow traffic mirroring—forking live requests off the critical 30ms payment path with side effects isolated (`shadow=true`, no card declines or counter mutations)—to verify v2 P99 latency, zero null-feature spikes, and score distribution alignment (PSI/KS and overlap with v1). Once shadow checks pass, run a progressive Canary (1% -> 10% -> 50% -> 100%) keeping v1 warm, with automated rollback triggers on P99 latency, 5xx errors, and proxy business guardrails like sudden decline-rate spikes (since true fraud chargebacks lag by weeks).',
      keyElements: [
        {
          id: 'mlops-l3-k1',
          phrase: 'expand-and-contract backward compatibility so v1 stays untouched',
          category: 'mechanism',
          explanation: 'Prevents feature schema changes from breaking instant rollback.',
        },
        {
          id: 'mlops-l3-k2',
          phrase: 'asynchronous Shadow traffic mirroring—forking live requests off the critical 30ms payment path',
          category: 'tradeoff',
          explanation: 'Validates live production distributions with zero latency or customer risk.',
        },
        {
          id: 'mlops-l3-k3',
          phrase: 'score distribution alignment (PSI/KS and overlap with v1)',
          category: 'metric',
          explanation: 'Catches silent feature-pipeline skew before real payments are scored.',
        },
        {
          id: 'mlops-l3-k4',
          phrase: 'proxy business guardrails like sudden decline-rate spikes (since true fraud chargebacks lag by weeks)',
          category: 'concept',
          explanation: 'Addresses real-world delayed ground truth during automated canary gating.',
        },
      ],
    },
  },
  {
    id: 'mlops-l4-feature-skew-pipeline',
    domainSlug: 'mlops',
    topicSlug: 'feature-pipelines',
    topicName: 'Feature Stores & Data Pipelines',
    level: 4,
    title: 'Real-Time vs Batch Feature Pipeline Silent Degradation Critique',
    prompt:
      'Production AUC on your risk model dropped -0.07 overnight even though serving latency (41ms) and HTTP 200 rates look completely green. Inspect the architecture telemetry, pinpoint the three compounding failures across Kafka, Flink, Redis, and Spark, and redesign for parity and observability.',
    constraints: [
      'Real-time 1-hour sliding velocity features + nightly offline retraining',
      'Redis cluster budget fixed at 64GB RAM',
      'Must alert on silent feature degradation within 2 minutes',
    ],
    timeLimitSec: 120,
    hint: 'Tap every node: compare Kafka consumer lag (9m), Flink checkpoint failures, Redis 30m TTL + 1.2k/s evictions, Spark SQL vs Flink Java logic, and the 19% null feature rate.',
    diagram: {
      kind: 'architecture-graph',
      title: 'Dual Batch/Streaming Feature Store — Silent AUC Drop Telemetry',
      nodes: [
        {
          id: 'kafka',
          label: 'Kafka Events',
          sublabel: 'Click & Txn Stream',
          type: 'queue',
          x: 12,
          y: 28,
          status: 'warning',
          telemetry: {
            'Consumer Lag': '420,000 msgs',
            'Time Lag': '9 min behind',
            'Partitions': '16',
          },
        },
        {
          id: 'flink',
          label: 'Flink Streaming Agg',
          sublabel: 'Java 1h Sliding Window',
          type: 'service',
          x: 42,
          y: 25,
          status: 'critical',
          telemetry: {
            'Checkpoints': 'FAILING (timeout)',
            'State Backend': 'RocksDB',
            'Logic': 'Custom Java',
          },
        },
        {
          id: 'redis',
          label: 'Redis Online Store',
          sublabel: '64GB Fixed Cluster',
          type: 'cache',
          x: 68,
          y: 28,
          status: 'critical',
          telemetry: {
            'Key TTL': '30 min',
            'Evictions': '1,200 keys/sec (allkeys-lru)',
            'Memory': '99.4% full',
          },
        },
        {
          id: 'spark',
          label: 'Spark Nightly Batch',
          sublabel: 'Offline Training SQL',
          type: 'db',
          x: 42,
          y: 78,
          status: 'warning',
          telemetry: {
            'Logic': 'Separate Spark SQL',
            'Schedule': '02:00 UTC nightly',
            'Null Rate': '0.4%',
          },
        },
        {
          id: 'model',
          label: 'Risk Model Server',
          sublabel: 'Silent Zero Imputation',
          type: 'model',
          x: 84,
          y: 68,
          status: 'critical',
          telemetry: {
            'HTTP 200 Rate': '99.99%',
            'P99 Latency': '41 ms',
            'Null Feature Rate': '19% (imputed as 0!)',
            'Live AUC Delta': '-0.07',
          },
        },
      ],
      edges: [
        { from: 'kafka', to: 'flink', label: '9m lag', style: 'critical' },
        { from: 'flink', to: 'redis', label: 'writes 1h counts', style: 'critical' },
        { from: 'redis', to: 'model', label: '19% cache misses', style: 'critical' },
        { from: 'spark', to: 'model', label: 'trains offline weights', style: 'dashed' },
      ],
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'mlops-l4-c1',
          label: 'Expose silent 19% null-to-zero imputation driven by Redis evictions/TTL and Flink lag/checkpoint failure',
          weight: 35,
          requiredSpecificity: 'Connect the dots across telemetry: Redis at 99.4% memory with 1,200 evictions/sec and 30m TTL (shorter than the 1h window!) plus 9-minute Kafka lag and failing Flink checkpoints cause 19% missing online features, which the model server silently imputes as 0 (making active risky users look brand new/zero-velocity).',
          expectedConcepts: ['19% null', 'imputed as 0', 'evictions', '30m TTL', '1h window', 'Kafka lag', 'Flink checkpoints'],
        },
        {
          id: 'mlops-l4-c2',
          label: 'Eliminate dual-code training-serving skew between Spark SQL and Flink Java',
          weight: 25,
          requiredSpecificity: 'Identify that maintaining separate Spark SQL (0.4% nulls) and Flink Java implementations creates silent semantic drift; unify with a single declarative feature definition (e.g., Feast/Tecton/Flink unified batch+stream) and log served feature vectors at inference time for training parity.',
          expectedConcepts: ['training-serving skew', 'Spark SQL vs Flink', 'single definition', 'unified', 'inference logging', 'Feast', 'Tecton'],
        },
        {
          id: 'mlops-l4-c3',
          label: 'Redesign Redis memory/TTL, Flink backpressure/checkpoints, and feature-quality alerting',
          weight: 25,
          requiredSpecificity: 'Fix Flink checkpointing (incremental RocksDB checkpoints, tune parallelism/watermark backpressure to clear 9m lag), compact Redis keys/values (hashes/float32/TTL > window duration, no blind LRU evictions of active entities), and add real-time alerts on null/default-imputation rate, feature freshness lag, and input PSI (not just HTTP 200).',
          expectedConcepts: ['incremental checkpoints', 'TTL > 1h', 'compact keys', 'alert on null rate', 'freshness SLO', 'PSI', 'not just HTTP 200'],
        },
      ],
      depthBonuses: [
        {
          id: 'mlops-l4-b1',
          label: 'Distinguish missingness vs true zero in the model (explicit NaN/missingness indicator) and add freshness timestamps',
          weight: 15,
          requiredSpecificity: 'Explain passing explicit `NaN`/missingness flags (GBDT native missing split) instead of coercing cache misses to `0`, and storing `feature_updated_at` in Redis so serving can distinguish stale/evicted values from genuine zero activity.',
          expectedConcepts: ['explicit NaN', 'missingness indicator', 'true zero vs missing', 'feature_updated_at', 'staleness timestamp'],
        },
      ],
      redFlags: [
        {
          id: 'mlops-l4-rf1',
          label: 'Suggests ignoring the issue because HTTP 200 is 99.99% or simply retraining on zeros',
          triggerPatterns: [
            'retrain the model with 19% zeros so it adapts',
            'HTTP 200 is 99.99% so the pipeline is healthy',
            'shorten Redis TTL to 5 minutes to free memory',
          ],
          penalty: -35,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['add more observability dashboards without specifying metrics', 'replace Kafka with RabbitMQ', 'switch to NoSQL'],
    },
    modelAnswer: {
      summary:
        'HTTP 200 masks a 19% silent null-to-zero imputation caused by 99.4%-full Redis evicting keys (1.2k/s) with a 30m TTL shorter than the 1h window, compounded by failing Flink checkpoints and dual Spark/Flink skew; fix memory/TTL + checkpointing, unify definitions with inference logging, separate NaN from zero, and alert on null/freshness SLOs.',
      fullAnswer:
        'Green HTTP 200s are masking three compounding failures. First, Redis is at 99.4% RAM evicting 1,200 keys/sec under a 30-minute TTL—shorter than the 1-hour sliding window—while Flink checkpoints are failing and Kafka lags 9 minutes behind; together they produce a 19% missing-feature rate that the model server silently imputes as `0`, making high-velocity fraudsters look completely inactive. Second, maintaining separate Spark SQL (0.4% nulls) and Flink Java logic guarantees training-serving skew. To fix this permanently: enable incremental RocksDB checkpoints and scale Flink parallelism to drain the 9m lag; compact Redis payloads (binary/float32) and align TTL above the 1-hour window so active keys are not evicted; unify feature definitions (or log served feature vectors at inference time for training parity); pass explicit `NaN` plus a `feature_updated_at` staleness flag instead of coercing cache misses to zero; and page on-call within 2 minutes on null-feature rate, feature freshness lag, and input PSI spikes.',
      keyElements: [
        {
          id: 'mlops-l4-k1',
          phrase: 'silently imputes as `0`, making high-velocity fraudsters look completely inactive',
          category: 'mechanism',
          explanation: 'Explains why -0.07 AUC occurred despite 99.99% HTTP 200 responses.',
        },
        {
          id: 'mlops-l4-k2',
          phrase: '30-minute TTL—shorter than the 1-hour sliding window',
          category: 'metric',
          explanation: 'Catches the subtle architectural mismatch inside the Redis telemetry.',
        },
        {
          id: 'mlops-l4-k3',
          phrase: 'pass explicit `NaN` plus a `feature_updated_at` staleness flag',
          category: 'tradeoff',
          explanation: 'Separates genuine zero activity from infrastructure cache misses.',
        },
        {
          id: 'mlops-l4-k4',
          phrase: 'page on-call within 2 minutes on null-feature rate, feature freshness lag, and input PSI',
          category: 'concept',
          explanation: 'Replaces blind infra-only monitoring with ML data-contract alerting.',
        },
      ],
    },
    followUpPrompt:
      'If Redis is hard-capped at 64GB and active entities grow 2x next quarter, how do you redesign the online store tiering without bringing back LRU evictions on hot risk features?',
  },
  {
    id: 'mlops-l5-multi-region-gpu-outage',
    domainSlug: 'mlops',
    topicSlug: 'observability-drift',
    topicName: 'Observability & Drift Detection',
    level: 5,
    title: 'War-Room: Multi-Region GPU Spot Preemption, Cascading Failover & Silent FP8 NaNs',
    prompt:
      'You are Incident Commander: US-East loses 60% of its A100 inference cluster to a spot preemption storm plus NVLink ECC errors on remaining nodes. Global DNS shifted 100% traffic to US-West, which is now saturated (P99 3.8s, 22% timeouts). Simultaneously, an FP8 container promoted 30 minutes ago is silently returning NaN logits coerced to 0.5 on 8% of requests. Command the immediate stabilization and permanent architecture.',
    constraints: [
      'Global P99 SLA: <250ms; current US-West P99 is 3,800ms with 22% 504 timeouts',
      'Distilled INT8/CPU fallback model exists and handles 100% load at -3% offline quality',
      'Zero silent corrupted predictions allowed in payment/ranking downstream consumers',
    ],
    timeLimitSec: 150,
    hint: 'Sequence your incident actions like a Principal SRE/MLOps lead: stop the silent corruption and cascading overload FIRST, then fix multi-region capacity, GPU health checks, and output invariant gates.',
    diagram: {
      kind: 'architecture-graph',
      title: 'War-Room Incident — Cascading GPU Failover & Silent FP8 NaNs',
      nodes: [
        {
          id: 'glb',
          label: 'Global Load Balancer',
          sublabel: 'All-or-Nothing Failover',
          type: 'service',
          x: 12,
          y: 50,
          status: 'warning',
          telemetry: {
            'US-East Share': '0% (drained)',
            'US-West Share': '100% (overloaded)',
            'Circuit Breaker': 'Disabled',
          },
        },
        {
          id: 'us-east',
          label: 'US-East A100 Pool',
          sublabel: '80% Spot Instances',
          type: 'gpu',
          x: 48,
          y: 22,
          status: 'critical',
          telemetry: {
            'Capacity': '40% (60% preempted)',
            'GPU Health': 'NVLink Xid / ECC Errors',
            'Auto-Cordon': 'None',
          },
        },
        {
          id: 'us-west',
          label: 'US-West A100 Pool',
          sublabel: 'FP8 v4.2 Just Promoted',
          type: 'gpu',
          x: 48,
          y: 78,
          status: 'critical',
          telemetry: {
            'Queue P99': '3,800 ms (22% 504s)',
            'FP8 NaN Rate': '8% coerced to 0.5!',
            'VRAM / SM': '99% pegged',
          },
        },
        {
          id: 'fallback',
          label: 'Distilled INT8/CPU Tier',
          sublabel: 'Standby Fallback',
          type: 'model',
          x: 84,
          y: 50,
          status: 'healthy',
          telemetry: {
            'Capacity': '100% Global RPS',
            'P99 Latency': '45 ms',
            'Quality Delta': '-3% offline NDCG',
          },
        },
      ],
      edges: [
        { from: 'glb', to: 'us-east', label: '0% (failed)', style: 'dashed' },
        { from: 'glb', to: 'us-west', label: '100% cascading overload', style: 'critical' },
        { from: 'us-west', to: 'fallback', label: 'not wired!', style: 'dashed' },
      ],
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'mlops-l5-c1',
          label: 'Execute immediate incident triage: rollback FP8 v4.2, route overflow to distilled INT8/CPU fallback, and shed load',
          weight: 30,
          requiredSpecificity: 'Immediately freeze deployments and roll back the suspect FP8 v4.2 container to eliminate the 8% NaN->0.5 corruption, route overflow traffic (or shed low-priority traffic) to the healthy distilled INT8/CPU fallback tier to restore <250ms P99, and cordon Xid/ECC-failing US-East nodes so healthy 40% capacity can serve safely.',
          expectedConcepts: ['rollback FP8', 'freeze deployments', 'INT8', 'CPU fallback', 'load shedding', 'cordon', 'restore SLA'],
        },
        {
          id: 'mlops-l5-c2',
          label: 'Redesign GPU capacity resilience (base on-demand + diversified spot + automated DCGM/NPD node remediation)',
          weight: 25,
          requiredSpecificity: 'Eliminate 80% single-family spot fragility by running reserved/on-demand base capacity for peak baseline + diversified spot instance types/AZs, and deploy NVIDIA DCGM / Node Problem Detector to automatically detect Xid/uncorrectable ECC errors, taint/cordon faulty GPUs, and replace nodes.',
          expectedConcepts: ['on-demand baseline', 'diversified spot', 'AZ', 'DCGM', 'Node Problem Detector', 'Xid', 'ECC', 'auto-cordon'],
        },
        {
          id: 'mlops-l5-c3',
          label: 'Add serving circuit breakers, weighted partial failover, and strict output-invariant / NaN monitors',
          weight: 30,
          requiredSpecificity: 'Replace all-or-nothing DNS failover with weighted traffic shifting + per-region queue-depth circuit breakers that automatically degrade excess load to the distilled fallback (preventing cascading overload), and add runtime output invariant guards (rejecting/counting NaN/Inf/degenerate 0.5 spikes instead of coercing) plus FP8 numerical calibration gates in CI/CD.',
          expectedConcepts: ['circuit breaker', 'weighted failover', 'cascading', 'NaN monitor', 'output invariant', 'never coerce to 0.5', 'quantization gate'],
        },
      ],
      depthBonuses: [
        {
          id: 'mlops-l5-b1',
          label: 'Address client retry-storm amplification during 22% timeouts and brownout priority tiers',
          weight: 15,
          requiredSpecificity: 'Note that 22% 504 timeouts trigger upstream retry storms multiplying load on US-West unless bounded by retry budgets + exponential backoff with jitter, and implement brownout tiering (serving A100 to high-value requests while routing lower-priority traffic to the distilled tier).',
          expectedConcepts: ['retry storm', 'retry budget', 'jitter', 'brownout', 'priority tier', 'token bucket'],
        },
      ],
      redFlags: [
        {
          id: 'mlops-l5-rf1',
          label: 'Leaves FP8 NaN coercion running or attempts to wait for new spot A100s without degrading to fallback',
          triggerPatterns: [
            'keep coercing NaNs to 0.5 so requests do not fail',
            'wait for AWS spot capacity to return before using the fallback',
            'keep routing 100% traffic to US-West and increase timeouts to 30 seconds',
          ],
          penalty: -35,
          hardScoreCap: 40,
        },
      ],
      buzzwordTraps: ['add multi-cloud instantly', 'just use autoscaling', 'blame the cloud provider'],
    },
    modelAnswer: {
      summary:
        'Stabilize immediately by rolling back FP8 v4.2, cordoning ECC-broken US-East GPUs, and shedding US-West overflow to the distilled INT8/CPU fallback; permanently harden with on-demand base capacity, DCGM auto-cordon, weighted circuit-breaker failover, and strict NaN output invariants.',
      fullAnswer:
        'As Incident Commander, stop silent data corruption and cascading overload in the first 5 minutes. First, freeze deployments and roll back FP8 v4.2 immediately—silently coercing 8% NaN logits to 0.5 poisons downstream decisions worse than a clean fallback. Second, enable graceful degradation by shifting US-West overflow onto the healthy distilled INT8/CPU fallback tier (45ms P99, -3% NDCG) and enforce client retry budgets to stop the 22% timeout retry storm, while cordoning the Xid/ECC-failing US-East nodes so its healthy 40% A100 capacity can take partial traffic back. Permanently: replace 80% single-pool spot reliance with on-demand/reserved base capacity plus diversified spot families across AZs; run NVIDIA DCGM with Kubernetes Node Problem Detector to automatically taint and replace GPUs on Xid/ECC faults; swap all-or-nothing failover for weighted shifting + queue-depth circuit breakers with brownout priority routing to the distilled tier; and enforce runtime NaN/Inf/entropy output-invariant guards plus FP8 numerical validation in shadow before any future promotion.',
      keyElements: [
        {
          id: 'mlops-l5-k1',
          phrase: 'roll back FP8 v4.2 immediately—silently coercing 8% NaN logits to 0.5 poisons downstream decisions',
          category: 'mechanism',
          explanation: 'Prioritizes stopping silent model corruption alongside latency recovery.',
        },
        {
          id: 'mlops-l5-k2',
          phrase: 'shifting US-West overflow onto the healthy distilled INT8/CPU fallback tier',
          category: 'tradeoff',
          explanation: 'Trades 3% offline NDCG to immediately eliminate 3.8s P99 latency and 22% timeouts.',
        },
        {
          id: 'mlops-l5-k3',
          phrase: 'NVIDIA DCGM with Kubernetes Node Problem Detector to automatically taint and replace GPUs',
          category: 'mechanism',
          explanation: 'Automates hardware fault isolation for NVLink/ECC/Xid GPU failures.',
        },
        {
          id: 'mlops-l5-k4',
          phrase: 'runtime NaN/Inf/entropy output-invariant guards',
          category: 'concept',
          explanation: 'Turns silent quantization regressions into immediate, blockable alerts.',
        },
      ],
    },
    followUpPrompt:
      'Post-incident, leadership asks why the FP8 container passed offline evals on an H100 dev box yet produced NaNs on production A100 GPUs. What numerical and hardware factors do you investigate?',
  },
];
