import type { DifficultyLevel } from '@vivavo/shared';

export interface CurriculumTopicSpec {
  order: number; // 1..15
  slug: string;
  name: string;
  description: string;
  targetLevel: DifficultyLevel; // 1..5 (3 topics per tier)
}

export const MASTER_CURRICULUM_15: Record<string, CurriculumTopicSpec[]> = {
  python: [
    {
      order: 1,
      slug: 'gil-internals',
      name: 'The Global Interpreter Lock (GIL)',
      description: 'How the GIL restricts CPU-bound threads, why I/O-bound tasks bypass it, and free-threaded no-GIL Python builds.',
      targetLevel: 1,
    },
    {
      order: 2,
      slug: 'memory-gc',
      name: 'Memory Management & Garbage Collection',
      description: 'Reference counting, generational garbage collection for cyclic references, and memory profiling with tracemalloc.',
      targetLevel: 1,
    },
    {
      order: 3,
      slug: 'mutability-binding',
      name: 'Mutability & Variable Binding',
      description: 'Pass-by-object-reference semantics, shallow vs. deep copies (copy module), and mutable default argument traps.',
      targetLevel: 1,
    },
    {
      order: 4,
      slug: 'data-structures-internals',
      name: 'Built-in Data Structures & Internals',
      description: 'Hash table collisions in dict/set, dynamic array resizing in list, and O(1) operations in collections.deque.',
      targetLevel: 2,
    },
    {
      order: 5,
      slug: 'iterators-generators',
      name: 'Iterators, Generators & Lazy Evaluation',
      description: 'The iterator protocol (__iter__, __next__), yield/yield from, and streaming massive datasets without OOM errors.',
      targetLevel: 2,
    },
    {
      order: 6,
      slug: 'decorators-closures',
      name: 'Decorators & Closures',
      description: 'Lexical scoping, LEGB resolution rule, functools.wraps, parameterized decorators, and class decorators.',
      targetLevel: 2,
    },
    {
      order: 7,
      slug: 'context-managers',
      name: 'Context Managers',
      description: 'Resource cleanup guarantees using __enter__/__exit__ and contextlib.contextmanager.',
      targetLevel: 3,
    },
    {
      order: 8,
      slug: 'asyncio-programming',
      name: 'Asynchronous Programming (asyncio)',
      description: 'Event loops, coroutines, tasks, asyncio.gather vs. TaskGroup, and avoiding blocking calls inside async functions.',
      targetLevel: 3,
    },
    {
      order: 9,
      slug: 'threads-vs-processes',
      name: 'Multithreading vs. Multiprocessing',
      description: 'concurrent.futures (ThreadPoolExecutor vs. ProcessPoolExecutor), inter-process communication (IPC), and pickle overhead.',
      targetLevel: 3,
    },
    {
      order: 10,
      slug: 'oop-dunder-mro',
      name: 'Object-Oriented Internals & Dunder Methods',
      description: 'Method Resolution Order (MRO / C3 linearization), @classmethod vs. @staticmethod, __slots__, and descriptors.',
      targetLevel: 4,
    },
    {
      order: 11,
      slug: 'metaclasses-abc-protocol',
      name: 'Metaclasses & Abstract Base Classes',
      description: 'abc.ABC, @abstractmethod, dynamic class creation, and structural subtyping with typing.Protocol.',
      targetLevel: 4,
    },
    {
      order: 12,
      slug: 'typing-pydantic',
      name: 'Type Hinting & Runtime Validation',
      description: 'typing module (Generic, TypeVar, Union, Annotated), mypy/pyright static checking, and Pydantic v2 validation.',
      targetLevel: 4,
    },
    {
      order: 13,
      slug: 'exceptions-hierarchies',
      name: 'Exception Handling & Custom Hierarchies',
      description: 'EAFP vs. LBYL paradigms, exception chaining (raise ... from ...), and structuring domain-specific error classes.',
      targetLevel: 5,
    },
    {
      order: 14,
      slug: 'testing-mocking-pytest',
      name: 'Testing & Mocking',
      description: 'pytest fixtures, parameterization, monkeypatching, and isolating external API/database dependencies with unittest.mock.',
      targetLevel: 5,
    },
    {
      order: 15,
      slug: 'packaging-profiling',
      name: 'Packaging, Dependency Management & Profiling',
      description: 'Virtual environments, pyproject.toml, uv/poetry, and CPU/line profiling with cProfile and line_profiler.',
      targetLevel: 5,
    },
  ],

  'data-science': [
    {
      order: 1,
      slug: 'probability-distributions',
      name: 'Probability Distributions',
      description: 'Properties and real-world use cases for Normal, Binomial, Poisson, Exponential, Beta, and Log-Normal distributions.',
      targetLevel: 1,
    },
    {
      order: 2,
      slug: 'bayesian-inference',
      name: 'Bayesian Inference',
      description: 'Prior, likelihood, posterior distributions, conjugate priors, and updating beliefs vs. frequentist point estimates.',
      targetLevel: 1,
    },
    {
      order: 3,
      slug: 'hypothesis-testing-errors',
      name: 'Hypothesis Testing & Error Rates',
      description: 'Null/alternative hypotheses, p-values, statistical power, Type I (alpha) vs. Type II (beta) errors, and Cohen\'s d.',
      targetLevel: 1,
    },
    {
      order: 4,
      slug: 'multiple-testing-corrections',
      name: 'Multiple Testing Corrections',
      description: 'Family-wise error rate (FWER) vs. false discovery rate (FDR), Bonferroni correction, and Benjamini-Hochberg.',
      targetLevel: 2,
    },
    {
      order: 5,
      slug: 'ab-testing-pitfalls',
      name: 'A/B Testing Design & Pitfalls',
      description: 'Minimum Detectable Effect (MDE), sample size estimation, randomization units, peeking problems, and Sample Ratio Mismatch (SRM).',
      targetLevel: 2,
    },
    {
      order: 6,
      slug: 'advanced-experimentation',
      name: 'Advanced Experimentation',
      description: 'CUPED variance reduction, network/spillover effects, novelty/primacy effects, and multi-armed bandits vs. static A/B tests.',
      targetLevel: 2,
    },
    {
      order: 7,
      slug: 'causal-inference-methods',
      name: 'Causal Inference Methods',
      description: 'Randomized Controlled Trials (RCTs), Difference-in-Differences (DiD), Propensity Score Matching (PSM), and Instrumental Variables (IV).',
      targetLevel: 3,
    },
    {
      order: 8,
      slug: 'regression-diagnostics',
      name: 'Regression Analysis & Diagnostics',
      description: 'Ordinary Least Squares (OLS) assumptions, multicollinearity (VIF), heteroscedasticity, residual analysis, and GLMs.',
      targetLevel: 3,
    },
    {
      order: 9,
      slug: 'time-series-analysis',
      name: 'Time Series Analysis',
      description: 'Stationarity (ADF test), seasonality/trend decomposition, ARIMA/SARIMAX, Prophet, and autocorrelation (ACF/PACF).',
      targetLevel: 3,
    },
    {
      order: 10,
      slug: 'missing-data-outliers',
      name: 'Missing Data & Outlier Handling',
      description: 'Identifying MCAR, MAR, and MNAR mechanisms, MICE imputation, and robust statistics (median/IQR, Winsorization).',
      targetLevel: 4,
    },
    {
      order: 11,
      slug: 'eda-dimensionality-reduction',
      name: 'EDA & Dimensionality Reduction',
      description: 'Correlation vs. causation, Spearman vs. Pearson correlation, PCA variance explained, and clustering diagnostics (silhouette, elbow).',
      targetLevel: 4,
    },
    {
      order: 12,
      slug: 'advanced-sql-analytics',
      name: 'Advanced SQL',
      description: 'Window functions (ROW_NUMBER, LAG/LEAD, running totals), recursive CTEs, EXPLAIN ANALYZE query plans, indexing, and partitioning.',
      targetLevel: 4,
    },
    {
      order: 13,
      slug: 'large-scale-wrangling',
      name: 'Large-Scale Data Wrangling',
      description: 'Vectorized Pandas/Polars, distributed PySpark (shuffles, partitioning, broadcast joins), and Parquet/Arrow columnar formats.',
      targetLevel: 5,
    },
    {
      order: 14,
      slug: 'metric-design-frameworks',
      name: 'Metric Design & Experimentation Frameworks',
      description: 'North Star metrics, counter/guardrail metrics, ratio metrics (delta method for variance), and funnel conversion analysis.',
      targetLevel: 5,
    },
    {
      order: 15,
      slug: 'executive-storytelling',
      name: 'Executive Storytelling & Decision Framing',
      description: 'Translating statistical uncertainty into business risk, quantifying ROI, and structuring data-backed recommendations.',
      targetLevel: 5,
    },
  ],

  ml: [
    {
      order: 1,
      slug: 'bias-variance-tradeoff',
      name: 'Bias-Variance Trade-off',
      description: 'Diagnosing underfitting vs. overfitting using learning curves and adjusting model complexity accordingly.',
      targetLevel: 1,
    },
    {
      order: 2,
      slug: 'loss-functions-objectives',
      name: 'Loss Functions & Optimization Objectives',
      description: 'MSE, MAE, Huber loss, Binary/Categorical Cross-Entropy, Focal loss for extreme class imbalance, and Hinge loss.',
      targetLevel: 1,
    },
    {
      order: 3,
      slug: 'gradient-descent-optimizers',
      name: 'Gradient Descent & Optimizers',
      description: 'Batch vs. Stochastic vs. Mini-batch GD, Momentum, RMSProp, Adam, AdamW (decoupled weight decay), and LR schedulers.',
      targetLevel: 1,
    },
    {
      order: 4,
      slug: 'regularization-techniques',
      name: 'Regularization Techniques',
      description: 'L1 (Lasso sparsity), L2 (Ridge shrinkage), ElasticNet, Dropout, Early Stopping, and Data Augmentation.',
      targetLevel: 2,
    },
    {
      order: 5,
      slug: 'linear-generalized-models',
      name: 'Linear & Generalized Models',
      description: 'Logistic regression log-odds interpretation, multinomial softmax, and Support Vector Machines (kernel trick, margin maximization).',
      targetLevel: 2,
    },
    {
      order: 6,
      slug: 'tree-models-ensembles',
      name: 'Tree-Based Models & Ensembles',
      description: 'Information gain/Gini impurity, Bagging (Random Forests), Boosting (XGBoost, LightGBM, CatBoost), and stacking ensembles.',
      targetLevel: 2,
    },
    {
      order: 7,
      slug: 'unsupervised-learning',
      name: 'Unsupervised Learning',
      description: 'K-Means++ initialization, DBSCAN density-based clustering, Hierarchical clustering, and Gaussian Mixture Models (EM algorithm).',
      targetLevel: 3,
    },
    {
      order: 8,
      slug: 'feature-engineering-encoding',
      name: 'Feature Engineering & Encoding',
      description: 'Out-of-fold target encoding to prevent leakage, one-hot vs. frequency encoding, interaction terms, and cyclical time features.',
      targetLevel: 3,
    },
    {
      order: 9,
      slug: 'feature-selection',
      name: 'Feature Selection',
      description: 'Filter methods (mutual information, chi-square), wrapper methods (RFE), embedded methods (tree importance, L1), and permutation importance.',
      targetLevel: 3,
    },
    {
      order: 10,
      slug: 'class-imbalance',
      name: 'Handling Class Imbalance',
      description: 'Cost-sensitive learning (class_weight), resampling (SMOTE, ADASYN, undersampling), and post-hoc decision threshold calibration.',
      targetLevel: 4,
    },
    {
      order: 11,
      slug: 'cross-validation-strategies',
      name: 'Cross-Validation Strategies',
      description: 'K-Fold, Stratified K-Fold, Group K-Fold (preventing entity leakage), and Time-Series Split (expanding/rolling windows).',
      targetLevel: 4,
    },
    {
      order: 12,
      slug: 'classification-ranking-metrics',
      name: 'Classification & Ranking Metrics',
      description: 'Precision, Recall, F1, ROC-AUC vs. PR-AUC, Log-Loss, Calibration curves (Brier score), and ranking metrics (NDCG, MAP, MRR).',
      targetLevel: 4,
    },
    {
      order: 13,
      slug: 'regression-metrics',
      name: 'Regression Metrics',
      description: 'RMSE vs. MAE vs. MAPE, R-squared vs. Adjusted R-squared, and residual distribution checks.',
      targetLevel: 5,
    },
    {
      order: 14,
      slug: 'hyperparameter-optimization',
      name: 'Hyperparameter Optimization',
      description: 'Grid Search, Random Search, Bayesian Optimization (Optuna, TPE), and Hyperband/Successive Halving.',
      targetLevel: 5,
    },
    {
      order: 15,
      slug: 'explainability-interpretability',
      name: 'Model Explainability & Interpretability',
      description: 'Global vs. local interpretability, SHAP values (TreeSHAP, KernelSHAP), LIME, and Partial Dependence Plots (PDP).',
      targetLevel: 5,
    },
  ],

  ai: [
    {
      order: 1,
      slug: 'perceptrons-mlps',
      name: 'Perceptrons & Multi-Layer Perceptrons (MLPs)',
      description: 'Activation functions (ReLU, GELU, SwiGLU, Sigmoid), universal approximation theorem, and forward/backward passes.',
      targetLevel: 1,
    },
    {
      order: 2,
      slug: 'deep-training-stability',
      name: 'Training Stability in Deep Networks',
      description: 'Vanishing/exploding gradients, Xavier/He weight initialization, Batch Normalization vs. Layer Normalization vs. RMSNorm.',
      targetLevel: 1,
    },
    {
      order: 3,
      slug: 'cnns-vision',
      name: 'Convolutional Neural Networks (CNNs)',
      description: 'Convolutions, stride, padding, pooling, receptive fields, residual connections (ResNet), and modern vision backbones.',
      targetLevel: 1,
    },
    {
      order: 4,
      slug: 'sequence-models',
      name: 'Sequence Models (RNN, LSTM, GRU)',
      description: 'Recurrent Neural Networks, LSTMs, GRUs, gating mechanisms, and sequence-to-sequence encoder-decoder bottlenecks.',
      targetLevel: 2,
    },
    {
      order: 5,
      slug: 'transformer-architecture',
      name: 'The Transformer Architecture',
      description: 'Scaled dot-product attention, multi-head self-attention, causal masking, and feed-forward sublayers.',
      targetLevel: 2,
    },
    {
      order: 6,
      slug: 'positional-encodings',
      name: 'Positional Encodings',
      description: 'Sinusoidal encodings, learned embeddings, Rotary Position Embeddings (RoPE), and ALiBi for context-length extrapolation.',
      targetLevel: 2,
    },
    {
      order: 7,
      slug: 'representation-learning',
      name: 'Representation Learning & Embeddings',
      description: 'Contrastive learning (InfoNCE, Triplet loss), vector geometry, cosine similarity vs. dot product vs. L2 distance.',
      targetLevel: 3,
    },
    {
      order: 8,
      slug: 'search-planning-algorithms',
      name: 'Search & Planning Algorithms',
      description: 'Uninformed search (BFS, DFS), informed heuristic search (A*, admissibility), and Monte Carlo Tree Search (MCTS).',
      targetLevel: 3,
    },
    {
      order: 9,
      slug: 'mdps-bellman',
      name: 'Markov Decision Processes (MDPs)',
      description: 'States, actions, transition probabilities, reward functions, discount factor gamma, and Bellman equations.',
      targetLevel: 3,
    },
    {
      order: 10,
      slug: 'rl-fundamentals',
      name: 'Reinforcement Learning Fundamentals',
      description: 'Exploration vs. exploitation (epsilon-greedy, UCB), value-based methods (Q-Learning, DQN), and policy gradients (PPO, GRPO).',
      targetLevel: 4,
    },
    {
      order: 11,
      slug: 'knowledge-graphs-gnns',
      name: 'Knowledge Representation & Graphs',
      description: 'Knowledge graphs, ontologies, Graph Neural Networks (GNNs) basics, and symbolic vs. sub-symbolic AI.',
      targetLevel: 4,
    },
    {
      order: 12,
      slug: 'csp-optimization',
      name: 'Constraint Satisfaction & Optimization',
      description: 'Backtracking search, linear/integer programming basics, and evolutionary/genetic algorithms.',
      targetLevel: 4,
    },
    {
      order: 13,
      slug: 'multimodal-architectures',
      name: 'Multimodal AI Architectures',
      description: 'Vision-Language Models (CLIP, SigLIP), cross-attention fusion, and unified tokenization across text, image, and audio.',
      targetLevel: 5,
    },
    {
      order: 14,
      slug: 'ai-fairness-bias',
      name: 'AI Fairness & Algorithmic Bias',
      description: 'Demographic parity, equalized odds, disparate impact, and bias mitigation across pre-, in-, and post-processing stages.',
      targetLevel: 5,
    },
    {
      order: 15,
      slug: 'ai-safety-privacy-robustness',
      name: 'AI Safety, Privacy & Robustness',
      description: 'Adversarial examples, data poisoning, differential privacy, federated learning, and model watermarking.',
      targetLevel: 5,
    },
  ],

  genai: [
    {
      order: 1,
      slug: 'tokenization-algorithms',
      name: 'Tokenization Algorithms',
      description: 'Byte-Pair Encoding (BPE), WordPiece, Unigram, vocabulary size trade-offs, and multilingual/code tokenization quirks.',
      targetLevel: 1,
    },
    {
      order: 2,
      slug: 'llm-architectures-moe',
      name: 'LLM Architectures & Mixture-of-Experts',
      description: 'Decoder-only (GPT, Llama) vs. Encoder-only (BERT) vs. Encoder-Decoder (T5), and MoE routing & load balancing.',
      targetLevel: 1,
    },
    {
      order: 3,
      slug: 'inference-kv-cache',
      name: 'Inference Mechanics & KV Cache',
      description: 'Prefill vs. decode phases, memory bandwidth bottlenecks, KV caching, Grouped-Query Attention (GQA), and FlashAttention.',
      targetLevel: 1,
    },
    {
      order: 4,
      slug: 'decoding-sampling',
      name: 'Decoding & Sampling Strategies',
      description: 'Greedy decoding, Beam search, Temperature scaling, Top-k, Top-p (nucleus sampling), and repetition penalties.',
      targetLevel: 2,
    },
    {
      order: 5,
      slug: 'prompt-engineering',
      name: 'Prompt Engineering Techniques',
      description: 'Zero-shot, Few-shot exemplars, Chain-of-Thought (CoT), Tree-of-Thoughts, system vs. user hierarchy, and prompt compression.',
      targetLevel: 2,
    },
    {
      order: 6,
      slug: 'structured-outputs',
      name: 'Structured Outputs & Constrained Decoding',
      description: 'Grammar-based FSMs/regex constrained decoding, JSON Schema enforcement, and handling schema validation failures.',
      targetLevel: 2,
    },
    {
      order: 7,
      slug: 'peft-lora-qlora',
      name: 'Parameter-Efficient Fine-Tuning (PEFT)',
      description: 'Full fine-tuning vs. LoRA (low-rank decomposition, rank r, alpha), QLoRA (4-bit NormalFloat), and DoRA.',
      targetLevel: 3,
    },
    {
      order: 8,
      slug: 'alignment-post-training',
      name: 'Alignment & Post-Training',
      description: 'Supervised Fine-Tuning (SFT), RLHF (Reward Modeling + PPO), Direct Preference Optimization (DPO), and GRPO.',
      targetLevel: 3,
    },
    {
      order: 9,
      slug: 'rag-chunking',
      name: 'RAG Architecture & Chunking',
      description: 'Fixed-size, recursive character, semantic, and document-structure-aware chunking; parent-document retrieval.',
      targetLevel: 3,
    },
    {
      order: 10,
      slug: 'embeddings-vector-dbs',
      name: 'Embedding Models & Vector Databases',
      description: 'Dense vs. sparse embeddings, bi-encoders vs. cross-encoders, HNSW vs. IVF-PQ indexing, and metadata filtering.',
      targetLevel: 4,
    },
    {
      order: 11,
      slug: 'advanced-rag-patterns',
      name: 'Advanced RAG Patterns',
      description: 'Hybrid search (BM25 + dense with Reciprocal Rank Fusion), query expansion/HyDE, multi-hop retrieval, and GraphRAG.',
      targetLevel: 4,
    },
    {
      order: 12,
      slug: 'context-engineering',
      name: 'Context Engineering & Long-Context Trade-offs',
      description: '"Lost in the Middle" phenomenon, RAG vs. long-context models (latency, cost, recall), and prompt caching.',
      targetLevel: 4,
    },
    {
      order: 13,
      slug: 'hallucination-mitigation',
      name: 'Hallucination Mitigation',
      description: 'Grounding constraints, citation verification, abstention prompting, and self-consistency sampling.',
      targetLevel: 5,
    },
    {
      order: 14,
      slug: 'genai-evaluation-frameworks',
      name: 'GenAI Evaluation Frameworks',
      description: 'Deterministic metrics (BLEU, ROUGE, BERTScore), RAGAS (faithfulness, relevance, recall), and LLM-as-a-Judge bias mitigation.',
      targetLevel: 5,
    },
    {
      order: 15,
      slug: 'genai-security-guardrails',
      name: 'GenAI Security & Guardrails',
      description: 'Direct/indirect prompt injection, jailbreak detection, PII redaction, output toxicity filtering, and data leakage prevention.',
      targetLevel: 5,
    },
  ],

  'agentic-ai': [
    {
      order: 1,
      slug: 'agent-core-loop-taxonomy',
      name: 'Agent Core Loop & Taxonomy',
      description: 'Deterministic workflows vs. autonomous LLM-directed agents and deciding when NOT to use an autonomous agent.',
      targetLevel: 1,
    },
    {
      order: 2,
      slug: 'reasoning-acting-patterns',
      name: 'Reasoning & Acting Patterns',
      description: 'ReAct (Thought-Action-Observation cycles), Plan-and-Execute, and Reflexion self-critique loops.',
      targetLevel: 1,
    },
    {
      order: 3,
      slug: 'tool-calling-execution',
      name: 'Tool Calling & Function Execution',
      description: 'Designing unambiguous tool docstrings/schemas, parameter validation, parallel tool execution, and idempotency.',
      targetLevel: 1,
    },
    {
      order: 4,
      slug: 'mcp-integrations',
      name: 'Model Context Protocol (MCP) & Integrations',
      description: 'Standardizing tool/resource exposure via MCP servers/clients, authentication delegation, and dynamic tool discovery.',
      targetLevel: 2,
    },
    {
      order: 5,
      slug: 'state-machines-graph-orchestration',
      name: 'State Machines & Graph Orchestration',
      description: 'Modeling cyclic agent workflows using directed graphs (nodes, edges, conditional routing, state reducers like LangGraph).',
      targetLevel: 2,
    },
    {
      order: 6,
      slug: 'short-term-working-memory',
      name: 'Short-Term & Working Memory',
      description: 'Context window management, sliding windows, rolling summarization, and selective scratchpad pruning.',
      targetLevel: 2,
    },
    {
      order: 7,
      slug: 'long-term-memory-systems',
      name: 'Long-Term Memory Systems',
      description: 'Episodic memory (past interaction logs), semantic memory (user facts/preferences), procedural memory, and vector/graph retrieval.',
      targetLevel: 3,
    },
    {
      order: 8,
      slug: 'multi-agent-topologies',
      name: 'Multi-Agent Topologies',
      description: 'Supervisor/orchestrator-worker, hierarchical teams, peer-to-peer handoffs, and debate/consensus architectures.',
      targetLevel: 3,
    },
    {
      order: 9,
      slug: 'context-isolation-handoffs',
      name: 'Context Isolation & Handoff Protocols',
      description: 'Passing minimal scoped state between sub-agents to prevent context pollution and exponential token bloat.',
      targetLevel: 3,
    },
    {
      order: 10,
      slug: 'human-in-the-loop',
      name: 'Human-in-the-Loop (HITL) Patterns',
      description: 'Interrupting execution for approval gates on high-stakes actions (writes, payments, emails), checkpointing, and time-travel debugging.',
      targetLevel: 4,
    },
    {
      order: 11,
      slug: 'error-recovery-resilience',
      name: 'Error Recovery & Resilience',
      description: 'Handling transient API errors (exponential backoff), feeding malformed tool validation errors back to the LLM, and fallback models.',
      targetLevel: 4,
    },
    {
      order: 12,
      slug: 'loop-runaway-prevention',
      name: 'Loop & Runaway Prevention',
      description: 'Max step limits, token/cost budget caps, duplicate tool-call detection, and circuit breakers.',
      targetLevel: 4,
    },
    {
      order: 13,
      slug: 'sandboxed-code-execution',
      name: 'Sandboxed Code Execution',
      description: 'Safely executing agent-generated Python/bash code in isolated containers/microVMs (E2B, Docker) with restricted network/filesystem access.',
      targetLevel: 5,
    },
    {
      order: 14,
      slug: 'agent-evals-benchmarking',
      name: 'Agent Evaluation & Benchmarking',
      description: 'Evaluating final outcome accuracy vs. trajectory efficiency (step count, tool selection precision), and synthetic user simulation.',
      targetLevel: 5,
    },
    {
      order: 15,
      slug: 'agent-security-privilege',
      name: 'Agent Security & Privilege Control',
      description: 'Principle of least privilege for tool credentials, defending against indirect prompt injection from retrieved data, and action auditing.',
      targetLevel: 5,
    },
  ],

  mlops: [
    {
      order: 1,
      slug: 'ml-lifecycle-architecture',
      name: 'End-to-End ML Lifecycle & Architecture',
      description: 'Designing modular pipelines separating data ingestion, validation, feature engineering, training, evaluation, and serving.',
      targetLevel: 1,
    },
    {
      order: 2,
      slug: 'data-artifact-versioning',
      name: 'Data & Artifact Versioning',
      description: 'Immutable datasets, DVC, LakeFS, Delta Lake/Iceberg time travel, and end-to-end lineage tracking.',
      targetLevel: 1,
    },
    {
      order: 3,
      slug: 'feature-stores',
      name: 'Feature Stores',
      description: 'Solving training-serving skew, offline batch stores vs. online low-latency stores (Redis/DynamoDB), and point-in-time joins.',
      targetLevel: 1,
    },
    {
      order: 4,
      slug: 'experiment-tracking-registry',
      name: 'Experiment Tracking & Model Registry',
      description: 'Logging hyperparameters, metrics, and artifacts (MLflow, W&B), staging transitions (Staging -> Production), and approvals.',
      targetLevel: 2,
    },
    {
      order: 5,
      slug: 'automated-data-validation',
      name: 'Automated Data Validation',
      description: 'Schema enforcement, statistical distribution checks (Great Expectations, TFDV), and halting corrupted upstream pipelines.',
      targetLevel: 2,
    },
    {
      order: 6,
      slug: 'cicd-continuous-training',
      name: 'CI/CD/CT (Continuous Training)',
      description: 'Automated ML unit/integration tests, shadow/champion-challenger evaluation gates, and event- or schedule-driven retraining triggers.',
      targetLevel: 2,
    },
    {
      order: 7,
      slug: 'containerization-orchestration',
      name: 'Containerization & Orchestration',
      description: 'Multi-stage Dockerfiles for lean ML images, NVIDIA Container Toolkit GPU runtime, and Kubernetes (Pods, HPA, KEDA).',
      targetLevel: 3,
    },
    {
      order: 8,
      slug: 'workflow-orchestrators',
      name: 'Workflow Orchestrators',
      description: 'DAG design, task retries, backfills, and dependency management in Airflow, Prefect, Dagster, or Kubeflow Pipelines.',
      targetLevel: 3,
    },
    {
      order: 9,
      slug: 'model-serving-patterns',
      name: 'Model Serving Patterns',
      description: 'Real-time REST/gRPC endpoints, asynchronous queue-based inference, batch prediction pipelines, and edge deployment trade-offs.',
      targetLevel: 3,
    },
    {
      order: 10,
      slug: 'high-throughput-llm-serving',
      name: 'High-Throughput LLM Serving',
      description: 'Continuous batching, PagedAttention (vLLM, TensorRT-LLM, TGI), speculative decoding, and multi-LoRA adapter serving.',
      targetLevel: 4,
    },
    {
      order: 11,
      slug: 'model-optimization-compression',
      name: 'Model Optimization & Compression',
      description: 'Post-training quantization (PTQ: INT8, FP8, AWQ, GPTQ), Quantization-Aware Training (QAT), pruning, and knowledge distillation.',
      targetLevel: 4,
    },
    {
      order: 12,
      slug: 'hardware-compute-scaling',
      name: 'Hardware & Compute Scaling',
      description: 'GPU memory sizing (weights + KV cache + activations), distributed training (DDP, FSDP, tensor/pipeline parallelism), and spot fault tolerance.',
      targetLevel: 4,
    },
    {
      order: 13,
      slug: 'deployment-rollout-strategies',
      name: 'Deployment & Rollout Strategies',
      description: 'Blue-green deployments, canary releases, shadow (dark) launches, A/B model routing, and automated instant rollbacks.',
      targetLevel: 5,
    },
    {
      order: 14,
      slug: 'drift-monitoring',
      name: 'Data & Concept Drift Monitoring',
      description: 'Detecting covariate shift (PSI, KS-test, Wasserstein distance), concept drift, prediction drift, and delayed ground-truth labels.',
      targetLevel: 5,
    },
    {
      order: 15,
      slug: 'llmops-observability-finops',
      name: 'LLMOps Observability & FinOps',
      description: 'Distributed tracing across multi-step chains/agents (OpenTelemetry, Langfuse, Arize Phoenix), TTFT, TPOT, token cost attribution, and semantic caching.',
      targetLevel: 5,
    },
  ],
};

export const DOMAIN_DISPLAY_ORDER: string[] = [
  'python',
  'data-science',
  'ml',
  'ai',
  'genai',
  'agentic-ai',
  'mlops',
];

const TOPIC_STOP_WORDS = new Set([
  'and', 'the', 'for', 'with', 'from', 'into', 'using', 'how', 'why', 'its', 'via',
  'based', 'core', 'methods', 'strategies', 'techniques', 'patterns', 'systems',
  'models', 'analysis', 'design', 'handling', 'management', 'fundamentals',
  'advanced', 'built', 'large', 'scale', 'end', 'high', 'throughput', 'learning',
  'engineering', 'evaluation', 'architecture', 'architectures', 'data', 'model',
  'python', 'agent', 'agents', 'llm', 'llms', 'training', 'production', 'preventing',
  'prevent', 'solving', 'real', 'world', 'use', 'cases', 'basic', 'basics',
  // Generic technical words that collide across unrelated topics
  'variance', 'error', 'errors', 'pass', 'passes', 'forward', 'backward', 'rate',
  'rates', 'score', 'scores', 'sync', 'buffer', 'pipeline', 'pipelines', 'feature',
  'features', 'latency', 'cache', 'token', 'tokens', 'drift', 'loss', 'state',
  'loop', 'loops', 'graph', 'graphs', 'query', 'context', 'network', 'networks',
  'layer', 'layers', 'memory', 'metric', 'metrics', 'size', 'split', 'splits',
  'search', 'tree', 'trees', 'time', 'series', 'cost', 'check', 'checks', 'bias',
]);

const TOPIC_KEYWORDS_CACHE = new Map<string, Array<{ topic: CurriculumTopicSpec; titleTokens: string[]; descTokens: string[] }>>();

function getIndexedTopics(domainSlug: string) {
  let cached = TOPIC_KEYWORDS_CACHE.get(domainSlug);
  if (cached) return cached;
  const topics = MASTER_CURRICULUM_15[domainSlug] ?? [];
  const tokenize = (text: string) =>
    Array.from(
      new Set(
        text
          .toLowerCase()
          .split(/[^a-z0-9_+#]+/)
          .filter((w) => w.length >= 2 && !TOPIC_STOP_WORDS.has(w))
      )
    );
  cached = topics.map((topic) => ({
    topic,
    titleTokens: tokenize(topic.name),
    descTokens: tokenize(topic.description),
  }));
  TOPIC_KEYWORDS_CACHE.set(domainSlug, cached);
  return cached;
}

export interface CanonicalTopicMatch {
  /** 1..15 for topics in the 15-topic checklist; 99 for extra/bonus content */
  rank: number;
  topic: CurriculumTopicSpec | null;
}

/**
 * Resolves a lesson or question to its canonical position (1..15) in the user's
 * 15-topic interview mastery checklist so core topics ALWAYS appear first in
 * exact checklist order (#1 -> #15) across both Learning and Evaluation.
 */
export function resolveCanonicalTopicRank(
  domainSlug: string,
  meta: {
    topicSlug?: string | null;
    topicName?: string | null;
    moduleName?: string | null;
    kicker?: string | null;
    title?: string | null;
    prompt?: string | null;
    howToRead?: string | null;
    factSummary?: string | null;
  }
): CanonicalTopicMatch {
  const indexed = getIndexedTopics(domainSlug);
  if (indexed.length === 0) return { rank: 99, topic: null };

  // 1. Exact canonical topic slug match
  if (meta.topicSlug) {
    const slugLower = meta.topicSlug.toLowerCase().trim();
    const bySlug = indexed.find((entry) => entry.topic.slug === slugLower);
    if (bySlug) return { rank: bySlug.topic.order, topic: bySlug.topic };
  }

  // 2. Exact moduleName or topicName match
  const exactLabels = [meta.topicName, meta.moduleName]
    .filter((v): v is string => Boolean(v && v.trim()))
    .map((v) => v.toLowerCase().trim());
  for (const label of exactLabels) {
    const byName = indexed.find(
      (entry) =>
        entry.topic.name.toLowerCase() === label ||
        entry.topic.name.toLowerCase().startsWith(`${label} (`)
    );
    if (byName) return { rank: byName.topic.order, topic: byName.topic };
  }

  // 3. Weighted keyword match against title/kicker/module/prompt/summary
  const primaryText = `${meta.title ?? ''} ${meta.moduleName ?? ''} ${meta.kicker ?? ''} ${meta.topicName ?? ''}`.toLowerCase();
  const secondaryText = `${meta.howToRead ?? ''} ${meta.prompt ?? ''} ${meta.factSummary ?? ''}`.toLowerCase();

  let bestScore = 0;
  let bestTopic: CurriculumTopicSpec | null = null;

  for (const entry of indexed) {
    let score = 0;
    const shortName = entry.topic.name.toLowerCase().split('(')[0]!.trim();
    if (shortName.length >= 4 && primaryText.includes(shortName)) {
      score += 10;
    }
    for (const tok of entry.titleTokens) {
      const re = new RegExp(`(?<![a-z0-9_])${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9_])`, 'i');
      if (re.test(primaryText)) score += 3;
      else if (re.test(secondaryText)) score += 1.5;
    }
    for (const tok of entry.descTokens) {
      const re = new RegExp(`(?<![a-z0-9_])${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9_])`, 'i');
      if (re.test(primaryText)) score += 2;
      else if (re.test(secondaryText)) score += 1;
    }

    if (score > bestScore) {
      bestScore = score;
      bestTopic = entry.topic;
    }
  }

  if (bestTopic && bestScore >= 4) {
    return { rank: bestTopic.order, topic: bestTopic };
  }
  return { rank: 99, topic: null };
}
