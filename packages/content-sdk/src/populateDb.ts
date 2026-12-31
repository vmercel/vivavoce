import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LessonCardSchema,
  ServerQuestionSchema,
  type DiagramSpec,
  type DifficultyLevel,
  type DomainDefinition,
  type LessonCard,
  type ServerQuestion,
} from '@vivavo/shared';
import { DOMAINS } from './index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type ArtifactKind = DiagramSpec['kind'];

/**
 * Domain-native artifact distributions per level band — strictly matching visual format to
 * actual pedagogical value:
 * - Conceptual comparisons -> "comparison-table" (NEVER pointless 2-node flowcharts!)
 * - Formulas / probability / algorithms -> "worked-example"
 * - Code / syntax -> "code-cloze"
 * - System design / multi-component topologies ONLY -> "architecture-graph" / "pipeline-flow"
 */
const DOMAIN_LEVEL_ARTIFACTS: Record<string, Record<DifficultyLevel, ArtifactKind[]>> = {
  python: {
    1: ['code-cloze', 'comparison-table', 'comparison-table', 'code-cloze', 'code-cloze'],
    2: ['code-cloze', 'code-cloze', 'comparison-table', 'terminal-log', 'code-cloze'],
    3: ['comparison-table', 'code-cloze', 'terminal-log', 'trace-capture', 'code-cloze'],
    4: ['trace-capture', 'terminal-log', 'metric-chart', 'code-cloze', 'worked-example'],
    5: ['trace-capture', 'terminal-log', 'architecture-graph', 'metric-chart', 'trace-capture'],
  },
  ml: {
    1: ['worked-example', 'comparison-table', 'metric-chart', 'comparison-table', 'worked-example'],
    2: ['matrix-heatmap', 'code-cloze', 'metric-chart', 'worked-example', 'comparison-table'],
    3: ['worked-example', 'metric-chart', 'matrix-heatmap', 'code-cloze', 'pipeline-flow'],
    4: ['matrix-heatmap', 'metric-chart', 'trace-capture', 'code-cloze', 'worked-example'],
    5: ['comparison-table', 'matrix-heatmap', 'metric-chart', 'trace-capture', 'terminal-log'],
  },
  'data-science': {
    1: ['worked-example', 'comparison-table', 'worked-example', 'comparison-table', 'metric-chart'],
    2: ['matrix-heatmap', 'worked-example', 'code-cloze', 'comparison-table', 'metric-chart'],
    3: ['worked-example', 'code-cloze', 'comparison-table', 'terminal-log', 'metric-chart'],
    4: ['terminal-log', 'matrix-heatmap', 'metric-chart', 'code-cloze', 'worked-example'],
    5: ['comparison-table', 'worked-example', 'matrix-heatmap', 'terminal-log', 'code-cloze'],
  },
  mlops: {
    1: ['code-cloze', 'comparison-table', 'architecture-graph', 'worked-example', 'comparison-table'],
    2: ['terminal-log', 'code-cloze', 'comparison-table', 'architecture-graph', 'metric-chart'],
    3: ['architecture-graph', 'pipeline-flow', 'terminal-log', 'trace-capture', 'comparison-table'],
    4: ['trace-capture', 'terminal-log', 'architecture-graph', 'metric-chart', 'worked-example'],
    5: ['terminal-log', 'trace-capture', 'architecture-graph', 'comparison-table', 'terminal-log'],
  },
  ai: {
    1: ['comparison-table', 'comparison-table', 'worked-example', 'worked-example', 'matrix-heatmap'],
    2: ['worked-example', 'comparison-table', 'code-cloze', 'metric-chart', 'matrix-heatmap'],
    3: ['worked-example', 'comparison-table', 'code-cloze', 'trace-capture', 'architecture-graph'],
    4: ['matrix-heatmap', 'trace-capture', 'architecture-graph', 'terminal-log', 'worked-example'],
    5: ['architecture-graph', 'matrix-heatmap', 'trace-capture', 'terminal-log', 'metric-chart'],
  },
  genai: {
    1: ['worked-example', 'worked-example', 'comparison-table', 'comparison-table', 'pipeline-flow'],
    2: ['code-cloze', 'comparison-table', 'matrix-heatmap', 'worked-example', 'terminal-log'],
    3: ['architecture-graph', 'trace-capture', 'code-cloze', 'comparison-table', 'worked-example'],
    4: ['trace-capture', 'terminal-log', 'matrix-heatmap', 'metric-chart', 'comparison-table'],
    5: ['terminal-log', 'trace-capture', 'architecture-graph', 'matrix-heatmap', 'worked-example'],
  },
};

/**
 * Strictly Progressive 5-Tier Skill Curriculum (10 skills per level × 5 levels = 50/domain).
 * Level 1 directly covers high-frequency real technical interview fundamentals
 * (informed by the 2026 Python/ML/Stats/RAG/Agentic AI interview guide), progressing smoothly
 * to L2 Applied Debugging -> L3 Engineer Build -> L4 Senior Diagnostics -> L5 Principal War-Room.
 */
const PROGRESSIVE_SKILL_LADDER: Record<string, Record<DifficultyLevel, string[]>> = {
  python: {
    1: [
      'Python Core Data Types (int, float, list, tuple, set, dict) & Where Each Shines',
      'List vs Tuple: Mutability, Safety & Using Tuples as Dict Keys',
      'Set vs Dict vs List: When to Use O(1) Hash Lookups',
      'True Division (/) vs Floor Division (//) on Positives & Negatives',
      'For Loops, While Loops & Clean List Comprehensions',
      'Lambda & Passing Functions as Arguments (sorted, map, filter)',
      'Unpacking *args and **kwargs in Flexible Functions',
      'Exception Handling Flow: try / except / else / finally',
      'Shallow Copy vs Deep Copy on Nested Data Structures',
      'Decorators (@functools.wraps), Inheritance & super()',
    ],
    2: [
      'Catch Mutable Default Argument State Leak Across Function Calls',
      'Fix Late-Binding Closure Bug Inside List Comprehension Callbacks',
      'Fix Dataclass Mutable Field Crash Using field(default_factory=list)',
      'Fix Broken __hash__ / __eq__ Contract Losing Custom Dict Keys',
      'Avoid String/List Concatenation O(n^2) Copies — Use join() & Generators',
      'Spot Generator Exhaustion Returning Silent Empty Results on 2nd Pass',
      'Fix Timezone-Naive datetime Subtraction Failing Across DST Boundary',
      'Spot Float Precision Drift in Billing Totals — Switch to Decimal',
      'Prevent File Descriptor Exhaustion (EMFILE) with Context Managers',
      'Use contextvars Instead of threading.local for Async Request Context',
    ],
    3: [
      'Map Workloads Correctly: AsyncIO vs ThreadPool vs ProcessPool',
      'Spot Blocking requests.get() Starving Uvicorn AsyncIO Event Loop',
      'Shrink High-Cardinality Object RAM by 60% Using __slots__',
      'Use memoryview Zero-Copy Slicing on Large Binary Payloads',
      'Cap Unbounded asyncio.Queue Backpressure Before Container OOMKill',
      'Prevent AsyncIO Fire-and-Forget Task Garbage Collection Loss',
      'Catch Silent Exception Swallowing in asyncio.gather(return_exceptions)',
      'Use asyncio.Semaphore to Prevent Downstream API Connection Storms',
      'Spot N+1 ORM Queries in SQLAlchemy Session Logs & Fix with joinedload',
      'Detect Slow JSON Parsing Bottleneck — Switch to orjson Bytes',
    ],
    4: [
      'Read APM Waterfall to Separate AsyncIO Loop Queueing vs Slow DB',
      'Read tracemalloc Snapshot Diff to Isolate Unbounded lru_cache Leak',
      'Read cProfile tottime vs cumtime vs py-spy Sampling Under Live Load',
      'Diagnose SQLAlchemy QueuePool Timeout from Unclosed DB Session',
      'Detect Reference Cycle Blocking __del__ Finalizer in gc.garbage',
      'Use weakref.WeakValueDictionary to Prevent Cache Memory Pinning',
      'Detect Catastrophic Regex Backtracking Freezing API Workers',
      'Diagnose DNS Resolution Blocking Async Loop Without aiodns',
      'Isolate SSL Handshake Churn from Missing httpx.AsyncClient Pooling',
      'Fix Blocking File I/O in FastAPI async def vs sync def Threadpool',
    ],
    5: [
      'Diagnose GIL Thread Convoy Collapsing P99 in CPU ThreadPoolExecutor',
      'Separate Live Python Heap Leaks from pymalloc Arena RSS Retention',
      'Isolate Fork-After-Threads Deadlock in Gunicorn Preload Workers',
      'Fix Multiprocessing Pickle Bottleneck with SharedMemory Buffers',
      'Catch Missing CancelledError Cleanup Leaving Distributed Lock Held',
      'Identify Subprocess Pipe Buffer Deadlock Using communicate()',
      'Read py-spy Native Flamegraph to Split C-Extension vs Python Time',
      'Eliminate Pandas/NumPy Copy-on-Slice Overhead Inside Hot Serving Loops',
      'Diagnose Import-Time Circular Dependency & Cold-Start Startup Spike',
      'Enforce Strict Mypy Narrowing & Constant-RAM Streaming Generators at Scale',
    ],
  },
  ml: {
    1: [
      'Why F1 Score Uses Harmonic Mean Instead of Arithmetic Mean',
      'Precision vs Recall Trade-Off in Medical Diagnosis & Fraud Screening',
      'Why Non-Linear Activations (ReLU/Sigmoid/Softmax) Prevent Linear Collapse',
      'Random Forest vs Logistic Regression on Unscaled Feature Ranges',
      'Impact of Right-Skewed Features & Log Transform on Linear Models',
      'Read Learning Curves to Separate High Bias (Underfit) vs High Variance',
      'L1 (Lasso) vs L2 (Ridge) Regularization: Sparsity vs Weight Shrinkage',
      'Train / Validation / Test Split & K-Fold Cross-Validation Basics',
      'PCA Dimensionality Reduction: Explained Variance & Mandatory Scaling',
      'Grid Search vs Random Search vs Bayesian Optimization Trade-Offs',
    ],
    2: [
      'Spot Train-Val Leakage from Fitting StandardScaler Before CV Split',
      'Diagnose ROC-AUC Illusion vs PR-AUC Collapse on 0.3% Imbalanced Data',
      'Catch Entity/Group Leakage: Switch StratifiedKFold to StratifiedGroupKFold',
      'Fix Temporal Lookahead Leakage Using TimeSeriesSplit + Embargo Gap',
      'Spot Missing model.eval() Causing BatchNorm/Dropout Inference Jitter',
      'Fix Missing optimizer.zero_grad() Causing Gradient Accumulation Bug',
      'Fix PyTorch Autograd RAM Leak from Storing Loss Tensor Without .item()',
      'Read Confusion Matrix Off-Diagonal Cluster to Find Mislabeled Classes',
      'Choose Huber vs MSE Loss When Heavy-Tailed Outliers Skew Regressors',
      'Catch Silent PyTorch Broadcasting Bug (B,1) + (B,) -> (B,B) Loss',
    ],
    3: [
      'Tune Decision Threshold via Cost Matrix Instead of Default 0.50 or SMOTE',
      'Read Reliability Diagram to Fix Overconfident Uncalibrated Probabilities',
      'Fix High-Cardinality Target Encoding Overfit with Out-of-Fold Encoding',
      'Identify Target Leakage When One Feature Holds 92% Gain Importance',
      'Detect Collinear Features Splitting Linear/Tree Attribution Weights',
      'Choose Focal Loss Gamma to Down-Weight Easy Negatives in Detection',
      'Fix Entity Embedding Cold-Start Collapse with OOV Hashing Bucket',
      'Read SHAP Dependence Plot to Catch Non-Monotonic Feature Inversion',
      'Diagnose Tree Depth Overfit — Tune min_child_weight & Subsample',
      'Structure a 4-Stage RecSys Funnel: Retrieve -> L1 -> L2 -> Re-Rank',
    ],
    4: [
      'Catch Exploding Gradient Norm Spike Before Training Loss Turns NaN',
      'Diagnose Dead ReLU / Vanishing Gradients from Flat Early Layer Norms',
      'Diagnose Mixed-Precision FP16 Underflow — Switch to BF16 or GradScaler',
      'Detect DataLoader Bottleneck When GPU Util Oscillates 0% to 95%',
      'Diagnose Covariate Shift via Adversarial Validation AUC > 0.85',
      'Identify Spurious Shortcut Feature via Slice Error Heatmap by Device',
      'Diagnose Ranking Model Position Bias in Click-Through Training Logs',
      'Diagnose Multi-Task Loss Dominance via Per-Task Gradient Ratio',
      'Read Calibration ECE Before & After Platt / Isotonic Scaling',
      'Read Multi-Stage Ranking Trace to Trim L2 Feature Hydration Latency',
    ],
    5: [
      'Separate Covariate Shift P(X), Label Shift P(Y) & Concept Drift P(Y|X)',
      'Read Embedding Collapse via Singular Value Spectrum Rank Drop',
      'Detect Post-Training Quantization Accuracy Cliff on Outlier Channels',
      'Spot Catastrophic Forgetting During Continual Fine-Tuning on New Slice',
      'Fix Distilled Student Model Lag by Matching Softmax Temperature Logits',
      'Spot Selection Bias When Training Churn Model Only on Contacted Users',
      'Diagnose Residual Heteroscedasticity Breaking Confidence Bounds in Prod',
      'Fix Label Smoothing Calibration Hurt on Expected-Value Ad Bidding',
      'Catch Silent NaN Propagation in Cosine Similarity with Zero Vectors',
      'Audit Precision-Recall at Fixed Human Alert Capacity Under Drift',
    ],
  },
  'data-science': {
    1: [
      'Bayesian Inference & Base-Rate Paradox (Monty Hall / Rare Disease Test)',
      'Poisson vs Binomial Distribution: Picking the Right Count Model',
      'Central Limit Theorem (CLT): Why Sample Means Normalize Skewed Revenue',
      'Stratified Sampling vs Simple Random Sampling (SRS) on Rare Cohorts',
      'Law of Large Numbers vs Gambler Fallacy in Experiment Runs',
      'What a P-Value Actually Measures (and Does NOT Measure) in NHST',
      'Type I (False Positive α) vs Type II (False Negative β) Errors & Power',
      'Confidence Interval (Mean) vs Prediction Interval (Single Outcome)',
      'A/B Test Sample Sizing: MDE, Variance & the 1/MDE^2 Law',
      'Parametric (t-Test) vs Non-Parametric (Mann-Whitney U) & Imputation (MCAR/MAR/MNAR)',
    ],
    2: [
      'Spot Simpson Paradox Reversing Overall A/B Lift Across Mobile vs Desktop',
      'Spot Berkson Paradox (Selection Bias) from Filtering on Hospitalized/Active Users',
      'Detect Sample Ratio Mismatch (SRM) via Chi-Square p < 0.001 Before Lift',
      'Diagnose Peeking False-Positive Inflation — Apply Group Sequential Bounds',
      'Catch Silent NULL Exclusion Bug in SQL COUNT(col) vs COUNT(*)',
      'Fix LEFT JOIN Turning Into INNER JOIN When Filtering Right Table in WHERE',
      'Fix Double-Counting Attribution in SQL Many-to-Many Join Fan-Out',
      'Diagnose Heavy-Tailed Revenue Outliers Breaking Standard t-Test Power',
      'Spot Missing Multiple-Testing Correction (Benjamini-Hochberg FDR)',
      'Diagnose Novelty Effect Decay Turning Week-1 Lift Flat by Week-3',
    ],
    3: [
      'Cut Experiment Variance 45% Using CUPED Pre-Experiment Covariates',
      'Structure an OEC with Hard Countervailing Guardrail Metrics',
      'Distinguish Confounders, Mediators & Colliders in a Causal DAG',
      'Fix Point-in-Time Join Leakage Using ASOF / Windowed Inequality Join',
      'Fix Ratio Metric Variance Underestimation Using Delta Method SE',
      'Use Cluster-Robust Standard Errors When Randomizing by Geo or Store',
      'Fix Cohort Survival Right-Censoring Bias with Kaplan-Meier Estimator',
      'Fix SQL Window Frame Bug (RANGE vs ROWS BETWEEN) in Running Totals',
      'Diagnose Metric Cannibalization Hidden Behind Primary Click Lift',
      'Catch Bot Traffic Spike Corrupting Conversion Funnel Denominator',
    ],
    4: [
      'Read Postgres EXPLAIN ANALYZE to Catch Join Fan-Out & Disk Spill Sort',
      'Check Parallel Trends Violation Invalidating Difference-in-Differences',
      'Read Covariate Balance SMD Heatmap (> 0.1) After Propensity Matching',
      'Read Autocorrelation Plot (ACF) to Prevent Spurious Time-Series Fit',
      'Spotting Segment SRM & Mix Shift Masked by Balanced 50/50 Global Split',
      'Diagnose DuckDB/Spark Skewed Join Key Straggling a Single Partition',
      'Diagnose Metric Goodharting Where Proxy Clicks Rise as Retention Drops',
      'Fix Carryover Effect in Switchback Experiment with Washout Buffer',
      'Read Residual Q-Q Plot to Detect Severe Non-Normality in Small Samples',
      'Catch Instrumentation Logging Drop Creating Fake 8% Funnel Regression',
    ],
    5: [
      'Diagnose Network Interference (SUTVA Violation) in Marketplace A/B Tests',
      'Identify Instrumental Variable Weak-First-Stage Bias (F-Stat < 10)',
      'Fix Synthetic Control Pre-Period Overfit with Donor Weight Constraints',
      'Spot Triggered-Analysis Selection Bias Filtering on Post-Exposure Events',
      'Read Lift-by-Decile Chart to Validate Uplift / CATE Targeting Policy',
      'Detect Metric Latency Delay Requiring Validated Early Surrogate Index',
      'Spot Survivorship Bias Omitting Churned Accounts from LTV Regression',
      'Catch Ecological Fallacy Applying Aggregate Regional Correlation to Users',
      'Diagnose Long-Term Holdout Drift Over 90-Day Experiment Maintenance',
      'Audit Winsorization Cutoff Bias & Idempotent Event Deduplication at Scale',
    ],
  },
  mlops: {
    1: [
      'Pin Dependencies & Container @sha256 Digests Instead of Mutable :latest',
      'Shrink 8GB ML Docker Images Using Multi-Stage Builds & Slim Bases',
      'Model Registry Lineage: Linking Weights, Code SHA & Dataset Snapshot',
      'Batch vs Real-Time Online Serving: Choosing by Latency SLA & Freshness',
      'Read P50 vs P95 vs P99 Latency: Why Averages Hide Broken Tail Users',
      'Configure Kubernetes readinessProbe vs livenessProbe for Model Loading',
      'Shadow Deployment vs Canary Rollout for Safe Model Promotion',
      'Online vs Offline Feature Store Basics: Preventing Training-Serving Skew',
      'Monitor Input Data Drift (PSI) vs Prediction Output Drift in Prod',
      'Run Automated Golden-Input Parity Tests in CI Before Promoting Weights',
    ],
    2: [
      'Distinguish Linux Host OOMKilled (Exit 137) vs CUDA HBM OOM in kubectl',
      'Spot PyTorch DataLoader SIGBUS Crash from 64Mi Default /dev/shm Limit',
      'Add Inference Output Invariant Guard to Catch Silent NaN Logits',
      'Fix ONNX Runtime Memory Leak from Creating Session Per Request',
      'Fix Feast Redis Online Store TTL Expiration Returning Silent Nulls',
      'Diagnose Kubernetes HPA Thrashing from Slow 90s Model Cold-Start',
      'Fix Airflow Backfill Overwriting Live Partition Without Idempotency',
      'Catch Silent Prediction Drift When Upstream Schema Renames Enum Field',
      'Fix Canary Traffic Split Leakage Assigning Same User to Both Models',
      'Fix MLflow/W&B Synchronous Logging Blocking Training Loop Main Thread',
    ],
    3: [
      'Isolate Online Feature Store N+1 Row Lookups Causing 340ms P99 Spike',
      'Spot CPU Throttling (CFS Quota) Inside Feature-Prep Sidecar Container',
      'Fix Ray Serve Actor Backpressure Queue Overflow During Traffic Burst',
      'Diagnose KServe / Istio 504 Timeout Mismatch vs Batch Queue Delay',
      'Fix S3 Model Weight Download Throttling Across 40 Scaling Pods',
      'Diagnose Spot Instance Preemption Wiping 4 Hours of Uncheckpointed Steps',
      'Enforce Four-Way Immutable Artifact Contract for <60s Rollback',
      'Read Circuit Breaker State Transitions Protecting Inference from Store Outage',
      'Fix Stale Embedding Index Refresh Locking Online ANN Queries',
      'Catch Late-Arriving Feature Events Dropping Yesterday Aggregates',
    ],
    4: [
      'Read Triton Trace to Separate Dynamic Batch Queue Wait vs GPU Kernel',
      'Spot Unpinned PCIe H2D Transfer Stalling TensorRT Kernel Stream',
      'Read PyTorch Profiler Trace Showing CPU-to-GPU .item() Sync Barrier',
      'Read GPU Roofline Chart: Memory-Bandwidth Bound (B=1) vs Compute Bound',
      'Read Shadow vs Canary Error Budget Burn Rate Before Auto-Rollback',
      'Read Canary Slice Latency Heatmap Exposing Tail Collapse on Mobile',
      'Diagnose Data Warehouse Cost Explosion from Unpartitioned Backfills',
      'Catch Dual-Write Divergence Between Kafka Stream and Batch Lakehouse',
      'Read Cost-per-1M-Inferences Chart Comparing A10G vs L4 vs T4 Batching',
      'Diagnose Mixed TensorRT Engine Plan Incompatibility Across GPU Gen',
    ],
    5: [
      'Catch NCCL Watchdog Timeout Root Cause: Grey-Failing Straggler Rank',
      'Decode DCGM Xid 74/79 Hardware Faults — Cordon & Drain Bad GPU Node',
      'Spot CPU Kernel-Launch Overhead — Capture Static Shapes in CUDA Graph',
      'Pack Shared GPUs Safely: NVIDIA MIG vs MPS vs K8s Time-Slicing',
      'Read Distributed AllReduce Skew Waterfall Across 8-GPU NVLink Node',
      'Diagnose GPU Fragmentation Blocking Multi-GPU Pod Scheduling in K8s',
      'Fix Broken Blue-Green Switch Leaving GPU VRAM Double-Allocated',
      'Spot Stale Feature Normalization Constants Drifting After Retrain',
      'Catch Silent Label Delay Lag Breaking Automated Weekly Retrain Gate',
      'Fix Unbounded Model Cache Disk Eviction Loop on Ephemeral Node Volume',
    ],
  },
  ai: {
    1: [
      'Discriminative P(y|x) vs Generative P(x,y) Models',
      'Graph Search: BFS vs DFS vs Dijkstra Shortest Path',
      'A* Search f(n)=g(n)+h(n) & Admissible Heuristics',
      'Exploration vs Exploitation: Multi-Armed Bandits',
      'MDP Anatomy: State, Action, Reward, Policy & Discount γ',
      'State Value V(s) vs Action-Value Q(s,a) & Bellman Backup',
      'On-Policy (PPO) vs Off-Policy (DQN/SAC) Replay Buffers',
      'Vanishing Gradients & Residual Skip Connections (y = F(x) + x)',
      'Tool Calling with JSON Schema Input Validation',
      'Agentic ReAct Loop: Reason -> Act -> Observe',
    ],
    2: [
      'Spot Inadmissible Heuristic Overestimating Cost & Breaking A* Optimality',
      'Compare Regret Curves: Epsilon-Greedy vs UCB vs Thompson Sampling',
      'Fix Missing Cycle Detection in Graph Search Entering Infinite Loop',
      'Fix Dead-End State Trap in Greedy Best-First & Tiny Beam Width',
      'Audit RL Logs: Separate terminated=True vs truncated=True Done Masks',
      'Catch Discount Factor γ=0.999 Slowing Convergence on Short Horizons',
      'Catch Heuristic Tie-Breaking Bug Expanding 10x Redundant Grid Nodes',
      'Catch Priority Queue Stale Entry Bug in Dijkstra / A* Open Set',
      'Fix Deterministic Policy Getting Stuck in Cycle — Add Entropy Bonus',
      'Spot Missing Idempotency Guard When Re-Executing Side-Effect Agent Tool',
    ],
    3: [
      'Separate Aleatoric Noise from Epistemic OOD Uncertainty via Ensembles',
      'Fix Bellman Target Instability Using Clipped Double-Q & Polyak Targets',
      'Diagnose Reward Hacking Where RL Agent Loops Bonus State Forever',
      'Read MCTS UCT Exploration Imbalance Starving Deep High-Value Branches',
      'Fix Alpha-Beta Pruning Move-Ordering Bug Wasting 90% of Cutoffs',
      'Fix Sparse-Reward Exploration Failure with Potential-Based Shaping',
      'Read CSP Backtracking Explosion — Add MRV Heuristic + AC-3 Pruning',
      'Diagnose Tool-Call Retry Storm Inside Autonomous Agent Loop',
      'Read Agent Tool-Failure Fallback Tree Preventing Full Workflow Abort',
      'Fix Observation Normalization Drift Between Training Rollouts and Eval',
    ],
    4: [
      'Catch Multi-Agent Cyclic Delegation Deadlock Exhausting Step Budget',
      'Diagnose PPO Policy Collapse from Oversized Clip Epsilon & KL Spike',
      'Read Q-Value Heatmap Exposing Bootstrapping Overestimation Divergence',
      'Read Planner vs Verifier Latency Waterfall to Bound Reflection Loops',
      'Diagnose Anytime Search Quality Plateau Under Hard 80ms Planning SLA',
      'Spot Partial Observability (POMDP) Aliasing Two States Into Wrong Action',
      'Diagnose Off-Policy Importance Sampling Variance Explosion in Replay',
      'Read Beam Search Diversity Collapse Producing Near-Duplicate Paths',
      'Fix Unbounded Agent Scratchpad Context Overflowing Decision Window',
      'Diagnose Contextual Bandit Propensity Bug Corrupting IPS Evaluation',
    ],
    5: [
      'Audit Offline RL State-Action Coverage Heatmap & Add Action Shields',
      'Read Multi-Agent Resource Contention Graph Causing Livelock Starvation',
      'Fix World-Model Compounding Rollout Error by Capping Dream Horizon k=5',
      'Spot Sim-to-Real Dynamics Gap Breaking Control Under Friction Shift',
      'Catch Non-Stationary Replay Buffer Breaking Multi-Agent Q-Learning',
      'Read Pareto Frontier Chart Balancing Safety Risk vs Completion Speed',
      'Fix Experience Replay Priority SumTree NaN Weight Corruption',
      'Diagnose Hierarchical Subgoal Drift When Low-Level Policy Ignores Goal',
      'Diagnose Credit Assignment Delay in Long-Horizon Episodic Trajectories',
      'Read Knowledge-Graph Multi-Hop Explosion — Prune by Relation Score',
    ],
  },
  genai: {
    1: [
      'BPE Tokenization: Why LLMs Split Numbers, Rare Words & Code Differently',
      'Embeddings & Vector Math: Cosine Similarity vs Dot Product vs L2',
      'Self-Attention & Multi-Head Attention: Why Transformers Replaced RNNs',
      'Decoding Parameters: Temperature vs Top-P (Nucleus) vs Top-K Sampling',
      'Prompt Engineering Mechanics: System Rules, Few-Shot & Chain-of-Thought',
      'RAG Pipeline Basics: Chunk -> Embed -> Retrieve -> Grounded Answer',
      'Chunking Strategies: Fixed-Size vs Recursive vs Semantic Overlap',
      'Vector DBs & ANN Search: Exact Flat vs HNSW vs IVF-PQ (FAISS/pgvector)',
      'RAG vs Fine-Tuning (SFT/LoRA) Decision Matrix: Facts vs Behavior',
      'RAG Evaluation Basics: Faithfulness, Context Recall (RAGAS) & Grounding',
    ],
    2: [
      'Decouple RAG Failures: Separate Retrieval Recall from Generator Faithfulness',
      'Fix Semantic Chunking Splitting Markdown Tables & Destroying Recall',
      'Catch Dense Vector Search Failing Exact SKU/Error Codes — Add BM25',
      'Catch Volatile Timestamp at Top of System Prompt Breaking Prefix Cache',
      'Spot High Temperature Breaking Deterministic JSON Tool-Call Arguments',
      'Diagnose Embedding Model Mismatch Between Offline Index & Online Query',
      'Fix Broken Function-Calling Schema Omitting Enum & Parameter Descriptions',
      'Run Deterministic CI Assertions (JSON/Citations) Before LLM-as-a-Judge',
      'Fix Hallucinated Citations with Verbatim Chunk-ID Grounding Gate',
      'Catch Indirect Prompt Injection Hidden Inside Retrieved Web Metadata',
    ],
    3: [
      'Fix JSON Output Parsing Failures Using Constrained Grammar Decoding',
      'Spot RAG Cross-Encoder Reranker Latency Blowup When Top-K Exceeds 50',
      'Diagnose LLM-as-a-Judge Position Bias Flipping A/B Winner on Swap',
      'Fix Context-Window Cost Explosion with Hierarchical Rolling Memory',
      'Spot Missing Semantic Cache Threshold Returning Wrong User Answer',
      'Catch Streaming SSE Buffering in Reverse Proxy Destroying TTFT',
      'Diagnose HNSW efSearch Too Low Causing Silent Recall@10 Drop to 62%',
      'Read Hybrid RRF Fusion Weight Imbalance Over-Weighting Keyword Noise',
      'Fix Missing Idempotency on LLM Tool Write Calls During Network Retry',
      'Catch PII Leakage Into External LLM Provider Logs — Add Redaction Proxy',
    ],
    4: [
      'Read Prefill (Compute-Bound) vs Decode (Memory-Bound) GPU Utilization',
      'Separate Prefill TTFT Spike vs Decode TPOT Stall in LLM Serving Trace',
      'Read Long-Context Heatmap & Fix Lost-in-the-Middle Recall Drop',
      'Read Agentic RAG Trace Revealing 4 Redundant Re-Retrieval Loops (3.2s)',
      'Read Guardrail Classifier Waterfall: Serial Blocking vs Parallel Checks',
      'Diagnose DPO/RLHF Length Bias Producing Verbose Low-Density Outputs',
      'Diagnose Fine-Tuning Catastrophic Forgetting — Mix Instruction Replay',
      'Diagnose LoRA Rank Too Low Underfitting Syntax — Tune r & Target Modules',
      'Read Hallucination vs Refusal Trade-Off Heatmap Across Confidence Thresholds',
      'Fix Unbounded Recursive Sub-Agent Spawning Burning $40 in One Run',
    ],
    5: [
      'Read vLLM Logs to Spot KV-Cache 99% Pressure & Preemption Thrashing',
      'Catch Missing Chunked-Prefill Causing Decode Stutter Under Long Prompts',
      'Read Speculative Decoding Draft Acceptance Collapse on Code Prompts',
      'Read LoRA Multi-Adapter VRAM Fragmentation Across Concurrent Tenants',
      'Diagnose FP8/AWQ Quantization Degradation on Math & Tool-Use Evals',
      'Read Attention Sink & Sliding-Window Eviction Dropping Early Rules',
      'Diagnose Disaggregated Prefill-Decode Queue Imbalance Under Long Inputs',
      'Read Token/s vs Concurrency Curve to Right-Size Tensor Parallelism',
      'Fix Stale Vector DB Tombstones Slowing HNSW Graph Traversal P99',
      'Design Cost-Routing Cascade Sending Easy Queries to 8B & Hard to 70B',
    ],
  },
};

const L1_ARTIFACT_KINDS: ArtifactKind[] = ['code-cloze', 'pipeline-flow', 'terminal-log'];
const L2_ARTIFACT_KINDS: ArtifactKind[] = [
  'code-cloze',
  'metric-chart',
  'trace-capture',
  'terminal-log',
  'matrix-heatmap',
];
const L3_ARTIFACT_KINDS: ArtifactKind[] = [
  'pipeline-flow',
  'architecture-graph',
  'trace-capture',
  'terminal-log',
  'matrix-heatmap',
];
const L4_ARTIFACT_KINDS: ArtifactKind[] = [
  'architecture-graph',
  'trace-capture',
  'matrix-heatmap',
  'metric-chart',
  'terminal-log',
];
const L5_ARTIFACT_KINDS: ArtifactKind[] = [
  'architecture-graph',
  'trace-capture',
  'terminal-log',
  'metric-chart',
  'matrix-heatmap',
];

function artifactKindsForLevel(level: DifficultyLevel): ArtifactKind[] {
  switch (level) {
    case 1:
      return L1_ARTIFACT_KINDS;
    case 2:
      return L2_ARTIFACT_KINDS;
    case 3:
      return L3_ARTIFACT_KINDS;
    case 4:
      return L4_ARTIFACT_KINDS;
    case 5:
      return L5_ARTIFACT_KINDS;
  }
}

/** Cohesive module/chapter mapping to eliminate topic whiplash across 50-slide tracks */
function getCohesiveModuleName(
  domainSlug: string,
  level: DifficultyLevel,
  withinLevelIdx: number
): string {
  const byDomain: Record<string, Record<DifficultyLevel, [string, string, string]>> = {
    python: {
      1: ['Core Types & Ops', 'Functions & Flow', 'Copies, Decorators & OOP'],
      2: ['State & Mutability Traps', 'Collections & Precision', 'Context & Resource Safety'],
      3: ['Concurrency Models', 'Memory & Zero-Copy', 'AsyncIO & ORM Scaling'],
      4: ['Latency & Heap Profiling', 'Pool & GC Forensics', 'I/O & Network Bottlenecks'],
      5: ['GIL & Process Isolation', 'C-Ext & IPC Tuning', 'Production Runtime Scale'],
    },
    ml: {
      1: ['Metrics & Activations', 'Features & Regularization', 'Validation, PCA & Tuning'],
      2: ['Leakage Prevention', 'PyTorch Training Hygiene', 'Error & Loss Diagnostics'],
      3: ['Calibration & Thresholds', 'Feature & Loss Engineering', 'Multi-Stage Ranking'],
      4: ['Gradient & Precision Health', 'Shift & Bias Forensics', 'Serving Latency & ECE'],
      5: ['Distribution Shift Physics', 'Quantization & Distillation', 'Production Drift Audits'],
    },
    'data-science': {
      1: ['Probability & Sampling', 'Hypothesis Testing Core', 'Intervals, Power & Imputation'],
      2: ['Statistical Paradoxes', 'SQL Join & NULL Traps', 'Outliers & Multiple Testing'],
      3: ['Variance & Causal DAGs', 'Point-in-Time & Ratio SE', 'Survival & Funnel Integrity'],
      4: ['Query & DiD Forensics', 'Propensity & Time Series', 'Segment SRM & Goodharting'],
      5: ['Interference & IVs', 'Uplift & Surrogate Metrics', 'Long-Term Holdout Scale'],
    },
    mlops: {
      1: ['Reproducible Packaging', 'Serving & Latency SLAs', 'Rollouts, Stores & Drift'],
      2: ['Container & GPU OOMs', 'Runtime & Store Hygiene', 'Canary & Logging Safety'],
      3: ['Store & Queue Latency', 'Resilience & Checkpoints', 'Lineage & Freshness'],
      4: ['GPU Trace & Roofline', 'Canary & Cost Telemetry', 'Streaming & Engine Parity'],
      5: ['NCCL & Hardware Xids', 'CUDA Graphs & Multi-GPU', 'Cluster & Retrain Ops'],
    },
    ai: {
      1: ['Models & Graph Search', 'Reinforcement Learning', 'Neural Nets & Agent Tools'],
      2: ['Search & Bandit Traps', 'RL Masking & Convergence', 'Loop & Tool Idempotency'],
      3: ['Uncertainty & Q-Stability', 'Search & Reward Shaping', 'Agent Resilience'],
      4: ['Multi-Agent & PPO Failure', 'Planning & POMDP Limits', 'Diversity & Off-Policy Eval'],
      5: ['Safe RL & Contention', 'World Models & Sim2Real', 'Long-Horizon Control'],
    },
    genai: {
      1: ['Tokens, Vectors & Attention', 'Decoding, Prompts & RAG', 'Chunking, LoRA & Evals'],
      2: ['RAG Retrieval Fixes', 'Prompt & Schema Hygiene', 'Grounding & Injection Guard'],
      3: ['Structured & Rerank Ops', 'Evals, Cache & Streaming', 'Index, Tools & PII Safety'],
      4: ['Inference & Long Context', 'Agentic & Alignment Tuning', 'Guardrails & Budgets'],
      5: ['vLLM KV-Cache Physics', 'Speculative & Quantization', 'Disaggregated & Routing Scale'],
    },
  };
  const triples = byDomain[domainSlug]?.[level] ?? ['Core Foundations', 'Applied Mechanics', 'Production Mastery'];
  if (withinLevelIdx <= 2) return triples[0];
  if (withinLevelIdx <= 6) return triples[1];
  return triples[2];
}

/** Banned generic textbook fluff, preachy advice, meta-interview talk, AND schema-speak */
const BANNED_FLUFF_PATTERNS: RegExp[] = [
  /\bunderstand(?:ing)?\s+(?:trace|logging|metrics?|heatmaps?|diagrams?|charts?)\b/i,
  /\btrace\s+captures?\s+help\b/i,
  /\bhelps?\s+(?:to\s+)?visualiz(?:e|ing)\b/i,
  /\bprovides?\s+a\s+clear\s+visual\b/i,
  /\bneglecting\b/i,
  /\boverlooking\b/i,
  /\bfailing\s+to\s+(?:monitor|track|allocate|analyze|check|log)\b/i,
  /\bignoring\b/i,
  /\bensuring\s+efficient\b/i,
  /\beffective\s+logging\b/i,
  /\baids?\s+in\s+debugging\b/i,
  /\bdive\s+into\b/i,
  /\blearn\s+to\s+log\b/i,
  /\bvisualizing\s+key\s+metrics\b/i,
  /\bmaster\s+.*\bfundamentals\b/i,
  /\bstreamlin(?:e|ing)\s+(?:decision|experiment|your)\b/i,
  /\bcan\s+lead\s+to\s+(?:unseen|suboptimal|poor|inconclusive|data\s+inconsistencies)\b/i,
  // Banned vague advice & meta-interview talk (learners need DEFINITIONS, FACTS & APPLICATIONS!)
  /\bin\s+interview(?:s|\s+answers|\s+code|\s+pseudocode)\b/i,
  /\bcan\s+(?:degrade|stall|waste\s+resources|cause\s+runtime\s+errors)\b/i,
  /\bin\s+uncertain\s+environments\b/i,
  /\bto\s+prevent\s+errors\b/i,
  /\bimprove\s+training\b/i,
  /\beffectively\b/i,
  // Banned robotic UI/schema meta-language
  /\bbug\s+line\b/i,
  /\bfocus\s+line\b/i,
  /\bspan\s+sp\d+\b/i,
  /\bstage\s+\d+\s+shows\b/i,
  /\b#\s*bug\b/i,
  /\b#\s*focus\b/i,
];

/** Banned passive meta-verbs in DEFINE/MECHANISM */
const BANNED_META_STARTER_RX =
  /^(?:explore|understand|learn|discover|see\s+how|master|dive\s+into|examine|review|check\s+out|compare\s+the\s+differences)\b/i;

/** Banned imperative advice starters in APPLIED/IN PROD (must be a real-world application or worked example!) */
const BANNED_ADVICE_STARTER_RX =
  /^(?:use\s+|apply\s+|implement\s+|define\s+|choose\s+|pick\s+|ensure\s+|always\s+|never\s+|make\s+sure|opt\s+for|design\s+|insert\s+|when\s+designing|to\s+improve|in\s+interviews)/i;

function hasConcreteVisualValue(diagram: DiagramSpec, level: DifficultyLevel): boolean {
  const isFoundational = level === 1;
  switch (diagram.kind) {
    case 'trace-capture': {
      if (diagram.traceId === 'tr_a1b2c3' || diagram.serviceName === 'realistic-svc-pod') return false;
      const hasDetail = diagram.spans.some((s) => (s.detail?.trim().length ?? 0) >= 8);
      if (isFoundational) return hasDetail && (diagram.callout?.trim().length ?? 0) >= 12;
      const hasProblemSpan = diagram.spans.some(
        (s) => s.status === 'warning' || s.status === 'error' || s.status === 'blocked'
      );
      return hasProblemSpan && hasDetail && (diagram.callout?.trim().length ?? 0) >= 15;
    }
    case 'terminal-log':
      return (
        diagram.lines.some(
          (l) => l.level === 'error' || l.level === 'warn' || l.level === 'highlight' || l.level === 'metric'
        ) && (diagram.callout?.trim().length ?? 0) >= 12
      );
    case 'metric-chart':
      return (
        (isFoundational || diagram.series.some((s) => s.points.some((p) => p.anomaly === true))) &&
        (diagram.callout?.trim().length ?? 0) >= 12
      );
    case 'matrix-heatmap': {
      const hasPlaceholderLabel = [...diagram.rowLabels, ...diagram.colLabels].some((lbl) =>
        /^[RC]\d+$/i.test(lbl.trim())
      );
      if (hasPlaceholderLabel) return false;
      return Boolean(
        (diagram.callout?.trim().length ?? 0) >= 12 &&
          (isFoundational || (diagram.highlightCell && diagram.highlightCell.note.trim().length >= 8))
      );
    }
    case 'architecture-graph':
      // Reject pointless 2-box "A --Contrast--> B" filler diagrams! Architecture graphs are ONLY
      // for genuine 3+ component system topologies (e.g. load balancers, caches, queues, GPUs).
      if (diagram.nodes.length < 3) return false;
      if (diagram.edges.some((e) => /^(contrast|vs|compare)$/i.test((e.label ?? '').trim()))) {
        return false;
      }
      return diagram.nodes.some(
        (n) =>
          (isFoundational || n.status === 'warning' || n.status === 'critical') &&
          n.telemetry &&
          Object.keys(n.telemetry).length >= 1
      );
    case 'comparison-table':
      return (
        diagram.columns.length >= 2 &&
        diagram.rows.length >= 3 &&
        diagram.rows.every((r) => r.values.length === diagram.columns.length)
      );
    case 'worked-example':
      return (
        diagram.steps.length >= 2 &&
        diagram.given.trim().length >= 8 &&
        diagram.result.trim().length >= 10
      );
    case 'concept-diagram':
      return diagram.title.trim().length >= 4;
    case 'visual-scene':
      return diagram.title.trim().length >= 4 && diagram.items.length >= 2;
    case 'pipeline-flow':
      return (
        (isFoundational || diagram.stages.some((s) => s.status === 'bug' || s.status === 'bottleneck')) &&
        (diagram.annotation?.trim().length ?? 0) >= 12
      );
    case 'code-cloze': {
      // Never allow raw schema comments like "# bug" or "# focus"
      const hasRawTagComment = diagram.lines.some((l) => /#\s*(bug|focus)\b/i.test(l.code));
      if (hasRawTagComment) return false;
      // Never allow plotting API snippets (plt.show, plot_acf, shap.dependence_plot) in place of an actual graph!
      const codeJoined = diagram.lines.map((l) => l.code).join('\n');
      if (/(plt\.|matplotlib|plot_acf|plot_pacf|probplot|qqplot|seaborn|sns\.|shap\.(summary|dependence|waterfall)_plot)/i.test(codeJoined)) {
        return false;
      }
      // Reject broken split Python imports (`from pkg` / `import fn`)
      for (let i = 0; i < diagram.lines.length - 1; i++) {
        if (
          /^from\s+[\w.]+\s*$/.test(diagram.lines[i]!.code.trim()) &&
          /^import\s+/.test(diagram.lines[i + 1]!.code.trim())
        ) {
          return false;
        }
      }
      // Mobile-first width hygiene: reject overly long code lines that force awkward scrolling
      const hasTooLongLine = diagram.lines.some((l) => l.code.length > 46);
      if (hasTooLongLine) return false;
      // Require concrete observable scenario outputs/yields (e.g. `# -> ValueError!`, `# -> [1] []`)
      const hasConcreteOutput = /(?:#|--|\/\/).*(?:->|→|=>|raises|Error)/i.test(codeJoined);
      if (!hasConcreteOutput) return false;
      return diagram.lines.some((l) => l.highlight === 'focus' || l.highlight === 'bug');
    }
  }
}

export function validateLessonSkillQuality(lesson: LessonCard): string | null {
  const combinedText = [
    lesson.kicker,
    lesson.title,
    lesson.factSummary,
    lesson.howToRead ?? '',
    lesson.actionStep ?? '',
    lesson.productionTrap,
  ].join(' | ');

  for (const rx of BANNED_FLUFF_PATTERNS) {
    if (rx.test(combinedText)) {
      return `Contains banned fluff or schema-speak pattern: ${rx.source}`;
    }
  }

  if (
    /causes bugs|unexpected behavior|poor.*performance|misleading results/i.test(
      lesson.productionTrap
    )
  ) {
    return 'productionTrap uses vague filler instead of naming the exact concrete error, metric distortion, or failure mechanism';
  }

  if (!lesson.howToRead || lesson.howToRead.trim().length < 28) {
    return 'Missing crisp definition/mechanism in howToRead';
  }
  // Visual-Semantic Consistency Guardrail: never talk about a plot/curve/heatmap while rendering code!
  if (
    /\b(acf|pacf|q-q|qq\s*plot|dependence\s*plot|roc[\s-]auc|pr[\s-]auc|roc\s*curve|pr\s*curve|learning\s*curve|calibration\s*curve|calibration\s*ece|lift-by-decile|pareto\s*frontier|token\/s\s*vs|plot\b|curve\b|chart\b)\b/i.test(
      lesson.title
    ) &&
    lesson.diagram.kind !== 'metric-chart' &&
    lesson.diagram.kind !== 'matrix-heatmap'
  ) {
    return `Visual-semantic mismatch: title "${lesson.title}" describes a plot/curve but uses "${lesson.diagram.kind}" instead of "metric-chart".`;
  }
  if (
    /\b(confusion\s*matrix|correlation\s*matrix|heatmap|smd\s*heatmap)\b/i.test(lesson.title) &&
    lesson.diagram.kind !== 'matrix-heatmap'
  ) {
    return `Visual-semantic mismatch: title "${lesson.title}" describes a matrix/heatmap but uses "${lesson.diagram.kind}" instead of "matrix-heatmap".`;
  }
  if (BANNED_META_STARTER_RX.test(lesson.howToRead.trim()) || BANNED_ADVICE_STARTER_RX.test(lesson.howToRead.trim())) {
    return 'howToRead starts with a meta-verb or advice instead of a clear definition/fact';
  }
  if (!lesson.actionStep || lesson.actionStep.trim().length < 28) {
    return 'Missing concrete real-world application or worked example in actionStep';
  }
  if (BANNED_META_STARTER_RX.test(lesson.actionStep.trim()) || BANNED_ADVICE_STARTER_RX.test(lesson.actionStep.trim())) {
    return 'actionStep reads like imperative advice ("Use/Apply/Define...") instead of a real-world application or worked example';
  }
  const lvl = (lesson.level ?? Math.min(5, Math.max(1, Math.ceil(lesson.order / 10)))) as DifficultyLevel;
  if (!hasConcreteVisualValue(lesson.diagram, lvl)) {
    return `Diagram (${lesson.diagram.kind}) lacks clear teaching value for L${lvl}`;
  }

  return null;
}

interface EnvKeys {
  supabaseUrl: string;
  serviceRoleKey: string;
  groqApiKey?: string;
  openaiApiKey?: string;
}

function loadEnvKeys(): EnvKeys {
  const envPath = path.resolve(__dirname, '../../../apps/api/.env');
  const vars: Record<string, string> = {};
  if (fs.existsSync(envPath)) {
    for (const raw of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const idx = line.indexOf('=');
      if (idx > 0) vars[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    }
  }
  const supabaseUrl = process.env.SUPABASE_URL ?? vars.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? vars.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.');
  }
  return {
    supabaseUrl,
    serviceRoleKey,
    groqApiKey: process.env.GROQ_API_KEY ?? vars.GROQ_API_KEY,
    openaiApiKey: process.env.OPENAI_API_KEY ?? vars.OPENAI_API_KEY,
  };
}

async function fetchAllRows<T>(env: EnvKeys, table: string, select: string): Promise<T[]> {
  const all: T[] = [];
  let offset = 0;
  const pageSize = 1000;
  while (true) {
    const res = await fetch(`${env.supabaseUrl}/rest/v1/${table}?select=${select}`, {
      headers: {
        apikey: env.serviceRoleKey,
        Authorization: `Bearer ${env.serviceRoleKey}`,
        Range: `${offset}-${offset + pageSize - 1}`,
        'Range-Unit': 'items',
      },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      throw new Error(`Fetch ${table} failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
    }
    const batch = (await res.json()) as T[];
    all.push(...batch);
    if (batch.length < pageSize) break;
    offset += pageSize;
  }
  return all;
}

async function upsertRows(
  env: EnvKeys,
  table: string,
  rows: unknown[],
  onConflict: string
): Promise<void> {
  if (rows.length === 0) return;
  const res = await fetch(
    `${env.supabaseUrl}/rest/v1/${table}?on_conflict=${encodeURIComponent(onConflict)}`,
    {
      method: 'POST',
      headers: {
        apikey: env.serviceRoleKey,
        Authorization: `Bearer ${env.serviceRoleKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(rows),
      signal: AbortSignal.timeout(25_000),
    }
  );
  if (!res.ok) {
    throw new Error(`Upsert ${table} failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  }
}

async function deleteLessonsForDomains(
  env: EnvKeys,
  domainSlugs: string[],
  minOrder = 1
): Promise<void> {
  for (const slug of domainSlugs) {
    const filter =
      minOrder > 1
        ? `domain_slug=eq.${encodeURIComponent(slug)}&sort_order=gte.${minOrder}`
        : `domain_slug=eq.${encodeURIComponent(slug)}`;
    const res = await fetch(`${env.supabaseUrl}/rest/v1/lessons?${filter}`, {
      method: 'DELETE',
      headers: {
        apikey: env.serviceRoleKey,
        Authorization: `Bearer ${env.serviceRoleKey}`,
        Prefer: 'return=minimal',
      },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      throw new Error(`Delete lessons for ${slug} failed (${res.status}): ${await res.text()}`);
    }
  }
}

async function callJsonLlm(
  env: EnvKeys,
  systemPrompt: string,
  userPrompt: string,
  preferOpenAI = false
): Promise<unknown> {
  const providers: Array<{ name: string; endpoint: string; apiKey: string; model: string }> = [];
  if (!preferOpenAI && env.groqApiKey) {
    providers.push({
      name: 'groq',
      endpoint: 'https://api.groq.com/openai/v1/chat/completions',
      apiKey: env.groqApiKey,
      model: 'openai/gpt-oss-120b',
    });
  }
  if (env.openaiApiKey) {
    providers.push({
      name: 'openai',
      endpoint: 'https://api.openai.com/v1/chat/completions',
      apiKey: env.openaiApiKey,
      model: 'gpt-4o',
    });
  }
  if (preferOpenAI && env.groqApiKey) {
    providers.push({
      name: 'groq',
      endpoint: 'https://api.groq.com/openai/v1/chat/completions',
      apiKey: env.groqApiKey,
      model: 'openai/gpt-oss-120b',
    });
  }

  let lastErr: unknown = new Error('No LLM provider configured');
  for (const p of providers) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(p.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${p.apiKey}`,
          },
          body: JSON.stringify({
            model: p.model,
            temperature: 0.5,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
          }),
          signal: AbortSignal.timeout(75_000),
        });
        if (res.status === 429) {
          await new Promise((r) => setTimeout(r, 1800 * (attempt + 1)));
          continue;
        }
        if (!res.ok) {
          throw new Error(`${p.name} HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
        }
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content;
        if (!content) throw new Error(`${p.name} empty content`);
        return JSON.parse(content);
      } catch (err) {
        lastErr = err;
      }
    }
  }
  throw lastErr;
}

const DIAGRAM_CONTRACT_COMPACT = `
Supported diagram.kind JSON shapes (pick the requested kind EXACTLY — write clean, realistic domain content, NEVER placeholder names or "# bug"/"# focus" comments!):
1. "code-cloze": {"kind":"code-cloze","title":"examples/types.py","language":"python|sql|yaml|bash","lines":[{"lineNo":1,"code":"...","highlight":"normal|focus|bug|blank"}],"blanks":[]} (MOBILE-FIRST: keep EVERY code line <= 42 chars so it fits cleanly with ZERO horizontal scroll! Split dicts/calls across 4-6 short lines. For L1 conceptual knowledge, use highlight:"focus" and NEVER highlight:"bug". NEVER write "# bug" or "# focus" comments.)
2. "pipeline-flow": {"kind":"pipeline-flow","title":"...","stages":[{"id":"s1","label":"...","detail":"...","status":"normal|blank|bug|bottleneck"}],"annotation":"Clear 1-sentence takeaway"} (3-5 stages)
3. "architecture-graph": {"kind":"architecture-graph","title":"...","nodes":[{"id":"n1","label":"...","sublabel":"...","type":"service|db|cache|gpu|queue|model|user|alert","x":15,"y":50,"status":"healthy|warning|critical","telemetry":{"Key":"Value"}}],"edges":[{"from":"n1","to":"n2","label":"...","style":"solid|dashed|critical"}]} (3-4 nodes, x in 12..88, y in 20..82, concrete telemetry on nodes)
4. "metric-chart": {"kind":"metric-chart","title":"...","chartType":"line|bar","xLabel":"...","yLabel":"...","series":[{"name":"...","color":"#06E5C3","points":[{"x":"X1","y":12,"anomaly":false}]}],"callout":"Clear numeric insight"} (4-6 points)
5. "trace-capture": {"kind":"trace-capture","title":"...","serviceName":"<domain-realistic-service>","totalDurationMs":480,"traceId":"<unique-8-hex-id>","spans":[{"id":"sp1","label":"...","service":"...","startMs":0,"durationMs":465,"depth":0,"status":"warning","detail":"..."},{"id":"sp2","label":"...","service":"...","startMs":8,"durationMs":385,"depth":1,"status":"blocked","detail":"Concrete latency cause"}],"callout":"Clear takeaway from the span widths"} (3-5 spans, EVERY span MUST satisfy startMs + durationMs <= totalDurationMs)
6. "terminal-log": {"kind":"terminal-log","title":"...","command":"real CLI command","environment":"prod-cluster","lines":[{"ts":"14:02:01","level":"info|warn|error|metric|highlight","text":"..."}],"callout":"What the output reveals"} (4-6 lines)
7. "matrix-heatmap": {"kind":"matrix-heatmap","title":"...","xAxisLabel":"...","yAxisLabel":"...","colLabels":["<RealCol1>","<RealCol2>","<RealCol3>"],"rowLabels":["<RealRow1>","<RealRow2>","<RealRow3>"],"values":[[92,6,2],[8,84,8],[3,5,92]],"unit":"%","highlightCell":{"row":1,"col":0,"note":"Clear insight about this cell"},"callout":"Key pattern shown by the matrix"} (Use REAL meaningful row/column labels—NEVER R1/R2/R3 or C1/C2/C3! values rows === rowLabels.length, every row length === colLabels.length)
8. "comparison-table": {"kind":"comparison-table","title":"...","columns":["Option A","Option B"],"rows":[{"aspect":"Learns","values":["Fact A","Fact B"],"highlight":true},{"aspect":"Examples","values":["Ex A","Ex B"]},{"aspect":"Trade-Off","values":["Cost A","Cost B"]}],"callout":"Core distinction"} (2-3 columns, 3-4 compact factual rows; BEST for contrasting concepts/algorithms/types—NEVER draw a 2-box flowchart for comparisons!)
9. "worked-example": {"kind":"worked-example","title":"...","formula":"F1 = 2·(P·R)/(P+R)","given":"Precision = 0.90, Recall = 0.10","steps":[{"label":"Arithmetic Mean","expression":"(0.90 + 0.10) / 2 = 0.50"},{"label":"Harmonic Mean (F1)","expression":"2 × (0.90 × 0.10) / 1.00 = 0.18","highlight":true}],"result":"F1 = 0.18 exposes the 10% recall that 0.50 mean hides."} (2-3 crisp numeric steps; BEST for math, probability, tokenization, search costs, and formulas!)
NOTE: Reserve "architecture-graph" (>=3 system components) and "pipeline-flow" STRICTLY for real multi-component system/dataflow architectures (e.g., load balancer, RAG stack, RecSys funnel, GPU cluster)—NEVER for simple concept contrasts!
`.trim();

function sanitizeDiagram(diagram: DiagramSpec, domainSlug: string): DiagramSpec {
  if (diagram.kind === 'trace-capture') {
    let maxEnd = diagram.totalDurationMs;
    const fixedSpans = diagram.spans.map((s) => {
      const startMs = Math.max(0, Number(s.startMs) || 0);
      const durationMs = Math.max(1, Number(s.durationMs) || 10);
      if (startMs + durationMs > maxEnd) maxEnd = startMs + durationMs;
      return {
        ...s,
        startMs,
        durationMs,
        depth: Math.max(0, Math.min(4, Math.round(Number(s.depth) || 0))),
      };
    });
    const safeTraceId =
      !diagram.traceId || diagram.traceId === 'tr_a1b2c3' || diagram.traceId.includes('<')
        ? `tr_${Math.random().toString(16).slice(2, 10)}`
        : diagram.traceId;
    const safeService =
      !diagram.serviceName ||
      diagram.serviceName === 'realistic-svc-pod' ||
      diagram.serviceName.includes('<')
        ? `${domainSlug}-worker-01`
        : diagram.serviceName;
    return {
      ...diagram,
      serviceName: safeService,
      traceId: safeTraceId,
      totalDurationMs: Math.max(10, Math.ceil(maxEnd)),
      spans: fixedSpans,
    };
  }
  if (diagram.kind === 'architecture-graph') {
    const validIds = new Set(diagram.nodes.map((n) => n.id));
    const fixedNodes = diagram.nodes.map((n) => ({
      ...n,
      x: Math.max(5, Math.min(95, Number(n.x) || 50)),
      y: Math.max(10, Math.min(90, Number(n.y) || 50)),
    }));
    const fixedEdges = diagram.edges.filter((e) => validIds.has(e.from) && validIds.has(e.to));
    return { ...diagram, nodes: fixedNodes, edges: fixedEdges };
  }
  if (diagram.kind === 'matrix-heatmap') {
    const rows = diagram.rowLabels.length;
    const cols = diagram.colLabels.length;
    const fixedValues = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => Number(diagram.values[r]?.[c] ?? 0))
    );
    const hc = diagram.highlightCell
      ? {
          row: Math.max(0, Math.min(rows - 1, diagram.highlightCell.row)),
          col: Math.max(0, Math.min(cols - 1, diagram.highlightCell.col)),
          note: diagram.highlightCell.note,
        }
      : undefined;
    return { ...diagram, values: fixedValues, highlightCell: hc };
  }
  return diagram;
}

function sanitizeQuestion(
  raw: unknown,
  domain: DomainDefinition,
  level: DifficultyLevel,
  id: string
): ServerQuestion | null {
  try {
    const obj = raw as Record<string, unknown>;
    const validTopic =
      domain.topics.find((t) => t.slug === obj.topicSlug) ??
      domain.topics[Math.floor(Math.random() * domain.topics.length)]!;

    const timeLimitByLevel: Record<DifficultyLevel, number> = {
      1: 45,
      2: 60,
      3: 90,
      4: 120,
      5: 150,
    };

    const rawModel = (obj.modelAnswer ?? {}) as Record<string, unknown>;
    let fullAnswer = String(rawModel.fullAnswer ?? '').trim();
    const rawKeyElements = Array.isArray(rawModel.keyElements)
      ? (rawModel.keyElements as Array<Record<string, unknown>>)
      : [];

    const fixedKeyElements = rawKeyElements.slice(0, 4).map((el, idx) => {
      const phrase = String(el.phrase ?? '').trim();
      if (phrase && !fullAnswer.toLowerCase().includes(phrase.toLowerCase())) {
        fullAnswer = `${fullAnswer} Key detail: ${phrase}.`;
      }
      const cat = el.category;
      const validCat =
        cat === 'concept' || cat === 'mechanism' || cat === 'tradeoff' || cat === 'metric'
          ? cat
          : 'mechanism';
      return {
        id: String(el.id ?? `ke-${idx + 1}`),
        phrase: phrase || validTopic.name,
        category: validCat,
        explanation: String(el.explanation ?? 'Critical production mechanism.'),
      };
    });

    const rawRubric = (obj.rubric ?? {}) as Record<string, unknown>;
    const rawRedFlags = Array.isArray(rawRubric.redFlags)
      ? (rawRubric.redFlags as Array<Record<string, unknown>>)
      : [];
    const fixedRedFlags = rawRedFlags.slice(0, 2).map((rf, idx) => ({
      id: String(rf.id ?? `${id}-rf${idx + 1}`),
      label: String(rf.label ?? 'Dangerous production anti-pattern'),
      triggerPatterns:
        Array.isArray(rf.triggerPatterns) && rf.triggerPatterns.length > 0
          ? rf.triggerPatterns.map(String)
          : ['ignore metrics'],
      penalty: -Math.min(35, Math.max(20, Math.abs(Number(rf.penalty) || 25))),
      hardScoreCap: Math.min(55, Math.max(35, Number(rf.hardScoreCap) || 45)),
    }));

    const candidate = {
      id,
      domainSlug: domain.slug,
      topicSlug: validTopic.slug,
      topicName: validTopic.name,
      level,
      title: String(obj.title ?? '').trim(),
      prompt: String(obj.prompt ?? '').trim(),
      constraints: Array.isArray(obj.constraints) ? obj.constraints.map(String).slice(0, 4) : [],
      timeLimitSec: timeLimitByLevel[level],
      hint: String(obj.hint ?? '').trim(),
      diagram: sanitizeDiagram(obj.diagram as DiagramSpec, domain.slug),
      rubric: {
        rubricVersion: '1.0.0',
        passingThreshold: level >= 4 ? 78 : 75,
        mustHaveClaims: Array.isArray(rawRubric.mustHaveClaims)
          ? (rawRubric.mustHaveClaims as Array<Record<string, unknown>>).slice(0, 3).map((c, idx) => ({
              id: String(c.id ?? `${id}-c${idx + 1}`),
              label: String(c.label ?? 'Core mechanism'),
              weight: Math.max(15, Number(c.weight) || 40),
              requiredSpecificity: String(c.requiredSpecificity ?? 'Explain concrete runtime mechanism.'),
              expectedConcepts:
                Array.isArray(c.expectedConcepts) && c.expectedConcepts.length > 0
                  ? c.expectedConcepts.map(String)
                  : [validTopic.name.toLowerCase()],
            }))
          : [],
        depthBonuses: Array.isArray(rawRubric.depthBonuses)
          ? (rawRubric.depthBonuses as Array<Record<string, unknown>>).slice(0, 1).map((b, idx) => ({
              id: String(b.id ?? `${id}-b${idx + 1}`),
              label: String(b.label ?? 'Production edge-case nuance'),
              weight: Math.max(10, Number(b.weight) || 15),
              requiredSpecificity: String(b.requiredSpecificity ?? 'Concrete production nuance.'),
              expectedConcepts:
                Array.isArray(b.expectedConcepts) && b.expectedConcepts.length > 0
                  ? b.expectedConcepts.map(String)
                  : ['production'],
            }))
          : [],
        redFlags: fixedRedFlags,
        buzzwordTraps: Array.isArray(rawRubric.buzzwordTraps)
          ? rawRubric.buzzwordTraps.map(String).slice(0, 3)
          : ['best practices', 'just scale it'],
      },
      modelAnswer: {
        summary: String(rawModel.summary ?? '').trim() || String(obj.title ?? ''),
        fullAnswer,
        keyElements: fixedKeyElements,
      },
      followUpPrompt:
        level >= 4
          ? String(obj.followUpPrompt ?? 'How would you monitor and prove this fix worked under 5x peak load?')
          : undefined,
    };

    const parsed = ServerQuestionSchema.safeParse(candidate);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function sanitizeLesson(
  raw: unknown,
  domain: DomainDefinition,
  order: number,
  level: DifficultyLevel,
  moduleName: string,
  requireCheckpoint: boolean,
  id: string
): LessonCard | null {
  try {
    const obj = raw as Record<string, unknown>;
    const rawCp = obj.checkpoint as Record<string, unknown> | undefined;
    let checkpoint: LessonCard['checkpoint'] = undefined;
    if (
      rawCp &&
      typeof rawCp.prompt === 'string' &&
      Array.isArray(rawCp.options) &&
      rawCp.options.length >= 2 &&
      typeof rawCp.explanation === 'string'
    ) {
      const opts = rawCp.options.map(String).filter(Boolean).slice(0, 3);
      if (opts.length >= 2) {
        const cIdx = Math.max(0, Math.min(opts.length - 1, Math.round(Number(rawCp.correctIndex) || 0)));
        checkpoint = {
          prompt: rawCp.prompt.trim().slice(0, 150),
          options: opts,
          correctIndex: cIdx,
          explanation: rawCp.explanation.trim().slice(0, 170),
        };
      }
    }
    if (requireCheckpoint && !checkpoint) return null;

    const candidate = {
      id,
      domainSlug: domain.slug,
      order,
      level,
      moduleName,
      kicker: String(obj.kicker ?? domain.shortName).trim().slice(0, 32),
      title: String(obj.title ?? '').trim().slice(0, 64),
      factSummary: String(obj.factSummary ?? '').trim(),
      howToRead: String(obj.howToRead ?? '').trim().slice(0, 165),
      actionStep: String(obj.actionStep ?? '').trim().slice(0, 165),
      keyTakeaways: Array.isArray(obj.keyTakeaways)
        ? obj.keyTakeaways.map(String).filter(Boolean).slice(0, 3)
        : [],
      productionTrap: String(obj.productionTrap ?? '').trim(),
      diagram: sanitizeDiagram(obj.diagram as DiagramSpec, domain.slug),
      ...(checkpoint ? { checkpoint } : {}),
      readTimeSec: Math.min(45, Math.max(15, Number(obj.readTimeSec) || 20)),
    };
    const parsed = LessonCardSchema.safeParse(candidate);
    if (!parsed.success) return null;
    const qualityErr = validateLessonSkillQuality(parsed.data);
    if (qualityErr) {
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function bestLessonForQuestion(
  qTitle: string,
  qTopic: string,
  qLevel: number,
  pool: Array<{ id: string; title: string; kicker?: string; level?: number }>
): string | null {
  if (pool.length === 0) return null;
  // Prefer same-level progressive lessons first so L1 questions link to L1 Basic lessons!
  const sameLevelPool = pool.filter((l) => l.level === qLevel);
  const candidates = sameLevelPool.length > 0 ? sameLevelPool : pool;

  const qTokens = new Set(
    `${qTitle} ${qTopic}`
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3)
  );
  let best = candidates[0]!;
  let bestScore = -1;
  for (const l of candidates) {
    const lTokens = `${l.title} ${l.kicker ?? ''}`
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/);
    let score = 0;
    for (const t of lTokens) {
      if (qTokens.has(t)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = l;
    }
  }
  return best.id;
}

async function runWithConcurrency<T>(
  tasks: Array<() => Promise<T>>,
  concurrency: number
): Promise<void> {
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, tasks.length) }, async () => {
    while (cursor < tasks.length) {
      const idx = cursor++;
      const task = tasks[idx];
      if (task) await task();
    }
  });
  await Promise.all(workers);
}

const LESSON_LEVEL_GUIDE: Record<DifficultyLevel, string> = {
  1: 'LEVEL 1 (BASIC FOUNDATIONS — PRESENT CLEAR KNOWLEDGE): Teach core concepts clearly, simply, and practically! Show WHAT each concept/type/tool is, HOW it behaves with clean real-world examples, and WHERE it is useful in code and interviews. Do NOT frame normal syntax or concepts as bugs (never mark valid operators/types with highlight:"bug")!',
  2: 'LEVEL 2 (APPLIED MECHANICS & COMMON TRAPS): Show practical behavior, edge cases, paradoxes, and common coding/modeling mistakes engineers encounter—explaining clearly why they happen and how to handle them.',
  3: 'LEVEL 3 (ENGINEER BUILD & TRADE-OFFS): Teach how to choose and build production solutions under real constraints (latency, memory, accuracy, cost) by comparing concrete options.',
  4: 'LEVEL 4 (SENIOR DIAGNOSTICS): Teach how to interpret real profilers, flamegraphs, EXPLAIN plans, serving traces, and eval heatmaps to pinpoint bottlenecks and act on them.',
  5: 'LEVEL 5 (PRINCIPAL WAR-ROOM): Teach high-stakes distributed system trade-offs, hardware/GPU physics, cluster contention, and outage mitigation at scale.',
};

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const getArg = (prefix: string, fallback: string): string => {
    const found = args.find((a) => a.startsWith(prefix));
    return found ? found.slice(prefix.length) : fallback;
  };

  const targetLessonsPerDomain = Number.parseInt(getArg('--lessons-per-domain=', '50'), 10);
  const targetQuestionsPerLevel = Number.parseInt(getArg('--questions-per-level=', '30'), 10);
  const domainFilter = getArg('--domain=', '');
  const concurrency = Math.max(1, Math.min(10, Number.parseInt(getArg('--concurrency=', '6'), 10)));
  const lessonsOnly = args.includes('--lessons-only');
  const questionsOnly = args.includes('--questions-only');
  const progressiveLessons = args.includes('--progressive-lessons');
  const refreshLessons = args.includes('--refresh-lessons');
  const seedInterviewL1 = args.includes('--seed-interview-l1');

  const env = loadEnvKeys();
  const runTag = Date.now().toString(36).slice(-4);
  const targetDomains = domainFilter
    ? DOMAINS.filter((d) => d.slug === domainFilter)
    : DOMAINS;

  if (progressiveLessons) {
    console.log(
      `[populateDb] --progressive-lessons enabled: rebuilding strictly progressive L1->L5 lessons (orders 1..50) for ${targetDomains.map((d) => d.slug).join(', ')}...`
    );
    await deleteLessonsForDomains(
      env,
      targetDomains.map((d) => d.slug),
      1
    );
  } else if (refreshLessons) {
    console.log(
      `[populateDb] --refresh-lessons enabled: removing generated lessons (sort_order >= 7) for ${targetDomains.map((d) => d.slug).join(', ')}...`
    );
    await deleteLessonsForDomains(
      env,
      targetDomains.map((d) => d.slug),
      7
    );
  }

  console.log(
    `[populateDb] Target: ${targetDomains.length} domains × ${targetLessonsPerDomain} progressive lessons (10/level L1->L5) + ${targetQuestionsPerLevel} questions/level (concurrency=${concurrency})`
  );

  // 1. Load existing lessons & questions from Supabase to resume idempotently
  const existingLessons = await fetchAllRows<{
    id: string;
    domain_slug: string;
    sort_order: number;
    level: number;
    title: string;
    kicker: string;
  }>(env, 'lessons', 'id,domain_slug,sort_order,level,title,kicker');

  const existingQuestions = await fetchAllRows<{
    id: string;
    domain_slug: string;
    level: number;
    title: string;
    topic_name: string;
    recommended_lesson_id: string | null;
  }>(env, 'questions', 'id,domain_slug,level,title,topic_name,recommended_lesson_id');

  const lessonPoolByDomain = new Map<
    string,
    Array<{ id: string; title: string; kicker: string; level: number }>
  >();
  for (const l of existingLessons) {
    const arr = lessonPoolByDomain.get(l.domain_slug) ?? [];
    arr.push({ id: l.id, title: l.title, kicker: l.kicker, level: l.level ?? Math.ceil(l.sort_order / 10) });
    lessonPoolByDomain.set(l.domain_slug, arr);
  }

  // =========================================================================
  // PHASE A: Populate Strictly Progressive L1->L5 Diagnostic Lessons (10/level)
  // =========================================================================
  if (!questionsOnly) {
    const lessonTasks: Array<() => Promise<void>> = [];

    for (const domain of targetDomains) {
      const domainLessons = existingLessons.filter((l) => l.domain_slug === domain.slug);
      const existingTitles = new Set(domainLessons.map((l) => l.title.toLowerCase()));
      const existingOrders = new Set(domainLessons.map((l) => l.sort_order));
      const neededOrders: number[] = [];
      for (let o = 1; o <= targetLessonsPerDomain; o++) {
        if (!existingOrders.has(o)) neededOrders.push(o);
      }

      if (neededOrders.length === 0) {
        console.log(`[lessons] ${domain.slug}: already at ${domainLessons.length}/${targetLessonsPerDomain}`);
        continue;
      }

      const ladder = PROGRESSIVE_SKILL_LADDER[domain.slug];
      const levelArtifacts = DOMAIN_LEVEL_ARTIFACTS[domain.slug];

      // Group needed orders by progressive level (orders 1-10 -> L1, 11-20 -> L2, ..., 41-50 -> L5)
      const byLevel = new Map<DifficultyLevel, number[]>();
      for (const order of neededOrders) {
        const lvl = Math.min(5, Math.max(1, Math.ceil(order / 10))) as DifficultyLevel;
        const arr = byLevel.get(lvl) ?? [];
        arr.push(order);
        byLevel.set(lvl, arr);
      }

      console.log(
        `[lessons] ${domain.slug}: queuing ${neededOrders.length} progressive slides across levels ${Array.from(byLevel.keys()).join(',')}`
      );

      for (const [lvl, orders] of byLevel.entries()) {
        const batchSize = 5;
        const levelSkills = ladder?.[lvl] ?? [];
        const kinds = levelArtifacts?.[lvl] ?? ['code-cloze', 'metric-chart', 'pipeline-flow', 'matrix-heatmap'];

        for (let b = 0; b < Math.ceil(orders.length / batchSize); b++) {
          const orderSlice = orders.slice(b * batchSize, (b + 1) * batchSize);
          const skillSlice = orderSlice.map((order) => {
            const withinLevelIdx = (order - 1) % 10;
            const skillFocus =
              levelSkills[withinLevelIdx] ?? `${domain.name} Level ${lvl} Practical Skill #${order}`;
            const kind = kinds[withinLevelIdx % kinds.length]!;
            const moduleName = getCohesiveModuleName(domain.slug, lvl, withinLevelIdx);
            // Inject a 10-second active-recall checkpoint on slides #3, #6, #10 of every 10-slide level!
            const requireCheckpoint =
              withinLevelIdx === 2 || withinLevelIdx === 5 || withinLevelIdx === 9;
            return { order, level: lvl, skillFocus, kind, moduleName, requireCheckpoint };
          });

          lessonTasks.push(async () => {
            const systemPrompt = [
              'You are a world-class Computer Science / AI Professor & Staff Engineer writing ULTRA-CLEAR KNOWLEDGE CARDS (Definitions, Formulas, Concrete Facts, Real-World Applications) for Vivavo.',
              LESSON_LEVEL_GUIDE[lvl],
              'CRITICAL PEDAGOGY RULE — TEACH REAL KNOWLEDGE, ZERO ADVICE (violations are automatically rejected):',
              '1. NEVER write advice or imperatives ("Use X to improve Y", "Apply exploration strategies", "Implement residual connections", "Define clear components", "In interviews, mention..."). Learners CANNOT acquire knowledge from advice!',
              '2. ALWAYS give concrete DEFINITIONS, FORMULAS, NUMBERS, and REAL-WORLD APPLICATIONS:',
              '   GOOD EXAMPLE 1 (Multi-Armed Bandit):',
              '   - howToRead (DEFINE): "A Multi-Armed Bandit selects repeatedly among K arms with unknown payouts to maximize total reward; ε-greedy explores randomly with prob ε and exploits the best arm with 1-ε."',
              '   - actionStep (APPLIED): "Netflix thumbnail ranking & ad bidding: with ε=0.1, 90% of users see the winning cover while 10% test fresh variants to discover higher CTR."',
              '   - productionTrap (KEY FACT): "Fixed ε explores forever (linear regret); UCB and Thompson Sampling shrink exploration automatically as certainty grows."',
              '   GOOD EXAMPLE 2 (F1 Score):',
              '   - howToRead (DEFINE): "F1 = 2·P·R / (P+R) is the harmonic mean of Precision TP/(TP+FP) and Recall TP/(TP+FN), heavily penalizing extreme gaps between them."',
              '   - actionStep (APPLIED): "In 0.5% fraud detection, predicting 100% legit gets 99.5% accuracy; a model with P=1.0 and R=0.02 has arithmetic mean 0.51 but F1 = 0.039."',
              '   - productionTrap (KEY FACT): "Harmonic mean is always <= arithmetic mean, so F1 stays low unless BOTH Precision and Recall are high."',
              '3. NEVER start howToRead or actionStep with "Explore", "Understand", "Learn", "Use", "Apply", "Implement", "Define", "Choose", "Pick", "Ensure", "Always", or "In interviews".',
              '4. NON-EXPERT ACRONYM RULE: Always spell out EVERY technical abbreviation or Greek symbol on first use on the slide (e.g. "Markov Decision Process (MDP)", "discount factor gamma (γ)", "Retrieval-Augmented Generation (RAG)", "Principal Component Analysis (PCA)"). Never drop raw undefined acronyms on learners.',
              '5. DOUBLE-CHECK TECHNICAL ACCURACY (e.g. raising recall REDUCES false negatives, NOT raises them!).',
              '6. MOBILE-FIRST VISUALS: Keep EVERY code-cloze line <= 42 chars; NEVER use highlight:"bug" on L1 conceptual slides; NEVER use placeholder matrix labels like R1/R2/R3 or C1/C2/C3.',
              '6. EVERY lesson MUST include:',
              '   - kicker: 2-3 word topic tag',
              '   - title: Clear concept title <= 58 chars',
              '   - howToRead: Crisp DEFINITION, FORMULA, or EXACT MECHANISM (<= 165 chars).',
              '   - actionStep: Concrete REAL-WORLD APPLICATION or WORKED NUMERIC/CODE EXAMPLE (<= 165 chars; NEVER imperative advice!).',
              '   - productionTrap: One sharp, memorable KEY FACT, MATHEMATICAL PROPERTY, or CONCRETE EDGE CASE (<= 135 chars; NEVER vague "can degrade/waste").',
              '   - factSummary: 2-sentence thorough conceptual explanation for Deep Dive.',
              '   - keyTakeaways: 3 concrete factual takeaways (definitions, formulas, complexities, or contrasts).',
              '   - checkpoint (REQUIRED when includeCheckpoint=true): {"prompt":"10-second concrete conceptual or numeric question?","options":["Option A","Option B"],"correctIndex":0,"explanation":"1-sentence factual proof."}',
              DIAGRAM_CONTRACT_COMPACT,
              'Return strict JSON: {"lessons": [ ... ]}',
            ].join('\n');

            let remaining = [...skillSlice];
            for (let pass = 0; pass < 3 && remaining.length > 0; pass++) {
              const specLines = remaining
                .map(
                  (item, idx) =>
                    `${idx + 1}. Module: "${item.moduleName}" | Level L${item.level} Skill: "${item.skillFocus}" | diagram.kind: "${item.kind}" | includeCheckpoint: ${item.requireCheckpoint}`
                )
                .join('\n');

              const userPrompt = [
                `Domain: ${domain.name} (${domain.slug}) | Difficulty Tier: L${lvl}`,
                `Generate EXACTLY ${remaining.length} high-retention one-screen lesson slides matching these exact skills, diagram kinds, and checkpoint flags in order:`,
                specLines,
                'Every howToRead MUST state the real mechanism directly (never "Explore/Understand/Learn"). Every code-cloze line MUST be <= 42 characters.',
                'Each lesson JSON must include: kicker, title, howToRead, actionStep, factSummary, keyTakeaways (3 items), productionTrap, diagram, readTimeSec (18..30), and checkpoint when includeCheckpoint=true.',
              ].join('\n');

              try {
                const raw = (await callJsonLlm(env, systemPrompt, userPrompt, pass === 2)) as {
                  lessons?: unknown[];
                };
                const items = Array.isArray(raw?.lessons) ? raw.lessons : [];
                const accepted: LessonCard[] = [];
                const nextRemaining: typeof remaining = [];

                for (let i = 0; i < remaining.length; i++) {
                  const target = remaining[i]!;
                  const rawItem = items[i];
                  const id = `${domain.slug}-l${target.level}-lesson-${String(target.order).padStart(2, '0')}`;
                  const parsed = rawItem
                    ? sanitizeLesson(
                        rawItem,
                        domain,
                        target.order,
                        target.level,
                        target.moduleName,
                        target.requireCheckpoint,
                        id
                      )
                    : null;
                  if (parsed && !existingTitles.has(parsed.title.toLowerCase())) {
                    existingTitles.add(parsed.title.toLowerCase());
                    accepted.push(parsed);
                  } else {
                    nextRemaining.push(target);
                  }
                }

                if (accepted.length > 0) {
                  await upsertRows(
                    env,
                    'lessons',
                    accepted.map((l) => ({
                      id: l.id,
                      domain_slug: l.domainSlug,
                      sort_order: l.order,
                      level: l.level ?? lvl,
                      module_name: l.moduleName ?? null,
                      kicker: l.kicker,
                      title: l.title,
                      fact_summary: l.factSummary,
                      how_to_read: l.howToRead ?? null,
                      action_step: l.actionStep ?? null,
                      key_takeaways: l.keyTakeaways,
                      production_trap: l.productionTrap,
                      diagram_spec_json: l.diagram,
                      checkpoint_json: l.checkpoint ?? null,
                      read_time_sec: l.readTimeSec,
                    })),
                    'id'
                  );
                  const pool = lessonPoolByDomain.get(domain.slug) ?? [];
                  for (const l of accepted) {
                    pool.push({ id: l.id, title: l.title, kicker: l.kicker, level: l.level ?? lvl });
                  }
                  lessonPoolByDomain.set(domain.slug, pool);
                  console.log(
                    `[lessons] +${accepted.length} L${lvl} slides seeded for ${domain.slug} (orders ${accepted.map((a) => a.order).join(',')})`
                  );
                }

                remaining = nextRemaining;
              } catch (err) {
                console.warn(
                  `[lessons] L${lvl} batch pass ${pass + 1} failed for ${domain.slug}:`,
                  (err as Error).message
                );
              }
            }
          });
        }
      }
    }

    await runWithConcurrency(lessonTasks, concurrency);

    // Re-link ALL questions in target domains to their exact level-matched progressive lesson!
    if (progressiveLessons || refreshLessons) {
      const freshLessons = await fetchAllRows<{
        id: string;
        domain_slug: string;
        sort_order: number;
        level: number;
        title: string;
        kicker: string;
      }>(env, 'lessons', 'id,domain_slug,sort_order,level,title,kicker');
      const byDomain = new Map<
        string,
        Array<{ id: string; title: string; kicker: string; level: number }>
      >();
      for (const l of freshLessons) {
        const arr = byDomain.get(l.domain_slug) ?? [];
        arr.push({
          id: l.id,
          title: l.title,
          kicker: l.kicker,
          level: l.level ?? Math.ceil(l.sort_order / 10),
        });
        byDomain.set(l.domain_slug, arr);
      }

      const targetSlugSet = new Set(targetDomains.map((d) => d.slug));
      const questionsToLink = existingQuestions.filter((q) => targetSlugSet.has(q.domain_slug));
      console.log(
        `[lessons] Re-linking ${questionsToLink.length} questions to level-matched progressive lessons...`
      );
      const patchChunkSize = 50;
      for (let i = 0; i < questionsToLink.length; i += patchChunkSize) {
        const chunk = questionsToLink.slice(i, i + patchChunkSize);
        await Promise.all(
          chunk.map(async (q) => {
            const matchedId = bestLessonForQuestion(
              q.title,
              q.topic_name,
              q.level,
              byDomain.get(q.domain_slug) ?? []
            );
            if (!matchedId) return;
            await fetch(`${env.supabaseUrl}/rest/v1/questions?id=eq.${encodeURIComponent(q.id)}`, {
              method: 'PATCH',
              headers: {
                apikey: env.serviceRoleKey,
                Authorization: `Bearer ${env.serviceRoleKey}`,
                'Content-Type': 'application/json',
                Prefer: 'return=minimal',
              },
              body: JSON.stringify({ recommended_lesson_id: matchedId }),
              signal: AbortSignal.timeout(15_000),
            });
          })
        );
      }
      console.log(`[lessons] Re-linked ${questionsToLink.length} questions cleanly by level.`);
    }
  }

  // =========================================================================
  // PHASE B: High-Frequency Interview L1 Enrichment (--seed-interview-l1)
  // Adds 10 classic real-interview L1 fill-in-the-blank & core-mechanic questions per domain
  // directly modeled on the video's Python, ML, Stats, RAG, & Agentic AI interview questions!
  // =========================================================================
  if (seedInterviewL1) {
    const l1Tasks: Array<() => Promise<void>> = [];
    const freshLessons = await fetchAllRows<{
      id: string;
      domain_slug: string;
      sort_order: number;
      level: number;
      title: string;
      kicker: string;
    }>(env, 'lessons', 'id,domain_slug,sort_order,level,title,kicker');
    const lessonsByDom = new Map<
      string,
      Array<{ id: string; title: string; kicker: string; level: number }>
    >();
    for (const l of freshLessons) {
      const arr = lessonsByDom.get(l.domain_slug) ?? [];
      arr.push({ id: l.id, title: l.title, kicker: l.kicker, level: l.level ?? Math.ceil(l.sort_order / 10) });
      lessonsByDom.set(l.domain_slug, arr);
    }

    for (const domain of targetDomains) {
      const l1Skills = PROGRESSIVE_SKILL_LADDER[domain.slug]?.[1] ?? [];
      const domainPool = lessonsByDom.get(domain.slug) ?? [];
      const batchSize = 5;

      for (let b = 0; b < Math.ceil(l1Skills.length / batchSize); b++) {
        const slice = l1Skills.slice(b * batchSize, (b + 1) * batchSize);
        l1Tasks.push(async () => {
          const systemPrompt = [
            'You are a Technical Interview Bar-Raiser creating Level 1 (Apprentice / Fill-in-the-Blank & Core Interview Fundamentals) spoken questions for Vivavo.',
            'Each question tests a HIGH-FREQUENCY real technical interview concept (like list vs tuple, / vs //, shallow vs deep copy, F1 harmonic mean, L1 vs L2, Bayes theorem, CLT, P-values, Simpson paradox, BPE, self-attention vs RNN, RAG vs fine-tuning, LoRA, ReAct agents) via a concrete hands-on fill-in-the-blank code/pipeline/log snippet.',
            'STRICT RULES:',
            '1. Diagram MUST be code-cloze (with "___1___" in a highlight:"blank" line + blanks entry), pipeline-flow (with one status:"blank" stage), or terminal-log (with one level:"blank" line).',
            '2. Rubric: 2 mustHaveClaims (weights 45 & 40) + 1 depthBonus (weight 15), 1-2 redFlags (penalty -25, hardScoreCap 45), 2-3 buzzwordTraps. Every claim needs 3-5 concrete expectedConcepts.',
            '3. modelAnswer: summary (1 sentence), fullAnswer (clear spoken interview answer), keyElements (3 items whose phrase appears VERBATIM inside fullAnswer).',
            DIAGRAM_CONTRACT_COMPACT,
            'Return strict JSON: {"questions": [ ... ]}',
          ].join('\n');

          const kinds: ArtifactKind[] = ['code-cloze', 'code-cloze', 'pipeline-flow', 'code-cloze', 'terminal-log'];
          const specLines = slice
            .map((skill, idx) => `${idx + 1}. Interview Concept: "${skill}" | diagram.kind: "${kinds[idx % kinds.length]}"`)
            .join('\n');

          const userPrompt = [
            `Domain: ${domain.name} (${domain.slug}) | Level 1 High-Frequency Interview Classics`,
            `Topics available: ${domain.topics.map((t) => `${t.slug} (${t.name})`).join(', ')}`,
            `Generate EXACTLY ${slice.length} Level 1 hands-on spoken interview questions:`,
            specLines,
            'Each question JSON must include: topicSlug, title, prompt, constraints (2 strings), hint, diagram, rubric, modelAnswer.',
          ].join('\n');

          try {
            const raw = (await callJsonLlm(env, systemPrompt, userPrompt, false)) as {
              questions?: unknown[];
            };
            const items = Array.isArray(raw?.questions) ? raw.questions : [];
            const valid: ServerQuestion[] = [];
            for (let i = 0; i < items.length; i++) {
              const num = b * batchSize + i + 1;
              const id = `${domain.slug}-l1-classic-${String(num).padStart(2, '0')}`;
              const parsed = sanitizeQuestion(items[i], domain, 1, id);
              if (parsed) valid.push(parsed);
            }
            if (valid.length > 0) {
              await upsertRows(
                env,
                'questions',
                valid.map((q, idx) => {
                  const orderNum = b * batchSize + idx + 1;
                  const exactL1Lesson =
                    domainPool.find((l) => l.level === 1 && l.id.endsWith(`-${String(orderNum).padStart(2, '0')}`)) ??
                    bestLessonForQuestion(q.title, q.topicName, 1, domainPool);
                  const matchedId = typeof exactL1Lesson === 'string' ? exactL1Lesson : exactL1Lesson?.id ?? null;
                  return {
                    id: q.id,
                    domain_slug: q.domainSlug,
                    topic_slug: q.topicSlug,
                    topic_name: q.topicName,
                    level: 1,
                    title: q.title,
                    prompt: q.prompt,
                    constraints: q.constraints,
                    time_limit_sec: q.timeLimitSec,
                    hint: q.hint,
                    diagram_spec_json: q.diagram,
                    follow_up_prompt: null,
                    recommended_lesson_id: matchedId,
                  };
                }),
                'id'
              );
              await upsertRows(
                env,
                'question_solutions',
                valid.map((q) => ({
                  question_id: q.id,
                  rubric_version: q.rubric.rubricVersion,
                  rubric_json: q.rubric,
                  model_answer_json: q.modelAnswer,
                })),
                'question_id'
              );
              console.log(`[interview-l1] +${valid.length} classic L1 interview questions seeded for ${domain.slug}`);
            }
          } catch (err) {
            console.warn(`[interview-l1] failed for ${domain.slug} batch #${b + 1}:`, (err as Error).message);
          }
        });
      }
    }

    await runWithConcurrency(l1Tasks, concurrency);
  }

  // =========================================================================
  // PHASE C: Populate General Questions up to targetQuestionsPerLevel × 5 levels
  // =========================================================================
  if (!lessonsOnly && !seedInterviewL1) {
    const questionTasks: Array<() => Promise<void>> = [];

    for (const domain of targetDomains) {
      const domainLessonPool = lessonPoolByDomain.get(domain.slug) ?? [];
      for (const level of [1, 2, 3, 4, 5] as DifficultyLevel[]) {
        const existingForLevel = existingQuestions.filter(
          (q) => q.domain_slug === domain.slug && q.level === level
        );
        const existingTitles = new Set(existingForLevel.map((q) => q.title.toLowerCase()));
        const missingCount = Math.max(0, targetQuestionsPerLevel - existingForLevel.length);

        if (missingCount === 0) {
          console.log(`[questions] ${domain.slug} L${level}: already at ${existingForLevel.length}/${targetQuestionsPerLevel}`);
          continue;
        }

        const batchSize = 3;
        const totalBatches = Math.ceil(missingCount / batchSize);
        const allowedKinds = artifactKindsForLevel(level);
        console.log(`[questions] ${domain.slug} L${level}: queuing ${missingCount} new questions (${totalBatches} batches)`);

        for (let b = 0; b < totalBatches; b++) {
          const countInBatch = Math.min(batchSize, missingCount - b * batchSize);
          const startNum = existingForLevel.length + b * batchSize + 1;
          const topic = domain.topics[(b + level) % domain.topics.length]!;
          const kindsForBatch = Array.from(
            { length: countInBatch },
            (_, i) => allowedKinds[(startNum + i) % allowedKinds.length]!
          );

          questionTasks.push(async () => {
            const levelGuide: Record<DifficultyLevel, string> = {
              1: 'Level 1 Apprentice (Fill-in-the-Blank): Concrete production snippet/pipeline/log with a glowing blank slot. User speaks exact missing fix + why.',
              2: 'Level 2 Practitioner (Bug Hunt & Diagnosis): Failing code/chart/trace/log/heatmap. User diagnoses exact root cause and fix.',
              3: 'Level 3 Engineer (Hands-On Build & Trade-Offs): Concrete production build under 2+ numeric constraints (latency, memory, QPS).',
              4: 'Level 4 Senior (Architecture Critique): Multi-component system or trace with telemetry bottlenecks; include followUpPrompt.',
              5: 'Level 5 Principal (War-Room Scenario): High-stakes ambiguous production outage with conflicting infra/metric trade-offs; include followUpPrompt.',
            };

            const systemPrompt = [
              'You are a Principal Engineering Bar-Raiser authoring hands-on spoken interview questions for Vivavo.',
              'STRICT RULES:',
              '1. Zero textbook trivia — ONLY real production incidents, bugs, latency/memory/drift scenarios.',
              '2. Rubric: 2 mustHaveClaims (weights 45 & 40) + 1 depthBonus (weight 15), 1-2 redFlags (penalty -25, hardScoreCap 45), 2-3 buzzwordTraps. Every claim needs expectedConcepts (3-5 concrete technical keywords/phrases).',
              '3. modelAnswer: summary (1 sentence), fullAnswer (concise expert spoken answer), keyElements (3 items whose phrase appears VERBATIM inside fullAnswer).',
              DIAGRAM_CONTRACT_COMPACT,
              'Return strict JSON: {"questions": [ ... ]}',
            ].join('\n');

            const avoid = Array.from(existingTitles).slice(-18).join('; ');
            const userPrompt = [
              `Domain: ${domain.name} (${domain.slug}) | Topic: ${topic.name} (slug: ${topic.slug})`,
              levelGuide[level],
              `Generate ${countInBatch} UNIQUE hands-on questions (batch #${b + 1}).`,
              `Assigned diagram.kind in order: ${JSON.stringify(kindsForBatch)}`,
              avoid ? `Do NOT repeat these existing scenarios: ${avoid}` : '',
              'Each question JSON must include: topicSlug, title, prompt, constraints (2-3 strings), hint, diagram, rubric, modelAnswer, followUpPrompt (required for L4/L5).',
            ].join('\n');

            try {
              const raw = (await callJsonLlm(env, systemPrompt, userPrompt, b % 3 === 2)) as {
                questions?: unknown[];
              };
              const items = Array.isArray(raw?.questions) ? raw.questions : [];
              const valid: ServerQuestion[] = [];
              for (let i = 0; i < items.length; i++) {
                const seq = startNum + i;
                const id = `${domain.slug}-l${level}-gen-${runTag}-${String(seq).padStart(3, '0')}`;
                const parsed = sanitizeQuestion(items[i], domain, level, id);
                if (parsed && !existingTitles.has(parsed.title.toLowerCase())) {
                  existingTitles.add(parsed.title.toLowerCase());
                  valid.push(parsed);
                }
              }

              if (valid.length > 0) {
                await upsertRows(
                  env,
                  'questions',
                  valid.map((q) => {
                    const matchedLessonId = bestLessonForQuestion(
                      q.title,
                      q.topicName,
                      q.level,
                      domainLessonPool
                    );
                    return {
                      id: q.id,
                      domain_slug: q.domainSlug,
                      topic_slug: q.topicSlug,
                      topic_name: q.topicName,
                      level: q.level,
                      title: q.title,
                      prompt: q.prompt,
                      constraints: q.constraints,
                      time_limit_sec: q.timeLimitSec,
                      hint: q.hint,
                      diagram_spec_json: q.diagram,
                      follow_up_prompt: q.followUpPrompt ?? null,
                      recommended_lesson_id: matchedLessonId,
                    };
                  }),
                  'id'
                );

                await upsertRows(
                  env,
                  'question_solutions',
                  valid.map((q) => ({
                    question_id: q.id,
                    rubric_version: q.rubric.rubricVersion,
                    rubric_json: q.rubric,
                    model_answer_json: q.modelAnswer,
                  })),
                  'question_id'
                );

                console.log(
                  `[questions] +${valid.length} seeded for ${domain.slug} L${level} (#${startNum}..#${startNum + valid.length - 1})`
                );
              }
            } catch (err) {
              console.warn(
                `[questions] batch failed for ${domain.slug} L${level} #${b + 1}:`,
                (err as Error).message
              );
            }
          });
        }
      }
    }

    await runWithConcurrency(questionTasks, concurrency);
  }

  // Trigger live API catalog reload if running locally
  try {
    const r = await fetch('http://localhost:4000/api/admin/reload-catalog', { method: 'POST' });
    if (r.ok) {
      console.log('[populateDb] Reloaded live API catalog:', await r.text());
    }
  } catch {
    // API not running locally; ignore
  }

  const finalLessons = await fetchAllRows<{ id: string }>(env, 'lessons', 'id');
  const finalQuestions = await fetchAllRows<{ id: string }>(env, 'questions', 'id');
  console.log(
    `[populateDb] DONE! Live Supabase totals: ${finalLessons.length} lessons, ${finalQuestions.length} questions.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
