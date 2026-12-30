import type { LessonCard } from '@vivavo/shared';

export const ML_LESSONS: LessonCard[] = [
  {
    id: 'ml-lesson-1',
    domainSlug: 'ml',
    order: 1,
    kicker: 'Generalization Dynamics',
    title: 'Reading Learning Curves: Bias, Variance & Regularization',
    howToRead:
      'Past D=6, training loss drops toward 0.06 while validation loss hooks sharply upward (0.46 -> 0.61 anomaly)—classic overfitting.',
    actionStep:
      'Cap max_depth near the D=6 inflection, enable early stopping, and strengthen L2/subsample regularization before adding data.',
    factSummary:
      'Model diagnostics start with the gap between training error and validation error, not blind hyperparameter sweeps. Regularization geometry also matters: L1 drives irrelevant weights to exact zero for sparsity, L2 shrinks correlated weights smoothly, and Huber loss dampens outlier gradients without losing smooth convexity near zero.',
    keyTakeaways: [
      'High train error + high val error = high bias (underfitting): add expressive features, increase depth/capacity, or relax regularization.',
      'Low train error + rising val error = high variance (overfitting): add data, stronger L2/tree pruning, feature subsampling, or early stopping.',
      'Prefer Huber/Log-Cosh over MSE on heavy-tailed regression targets so extreme outlier labels do not hijack gradient updates.',
    ],
    productionTrap:
      'Throwing 5x more training rows at a high-bias model barely moves validation loss; diagnose bias vs variance via learning curves before paying for larger datasets.',
    diagram: {
      kind: 'metric-chart',
      title: 'Bias-Variance Trade-Off Across Tree Depth',
      chartType: 'line',
      xLabel: 'Model Complexity (Max Depth)',
      yLabel: 'Log Loss (Lower is Better)',
      series: [
        {
          name: 'Training Loss',
          color: '#10B981',
          points: [
            { x: 'D=2', y: 0.62 },
            { x: 'D=4', y: 0.44 },
            { x: 'D=6', y: 0.33 },
            { x: 'D=10', y: 0.19 },
            { x: 'D=16', y: 0.06 },
          ],
        },
        {
          name: 'Validation Loss',
          color: '#06B6D4',
          points: [
            { x: 'D=2', y: 0.64 },
            { x: 'D=4', y: 0.47 },
            { x: 'D=6', y: 0.39 },
            { x: 'D=10', y: 0.46, anomaly: true },
            { x: 'D=16', y: 0.61, anomaly: true },
          ],
        },
      ],
      callout: 'Sweet spot sits at D=6; beyond D=10, memorization drives validation log-loss sharply upward.',
    },
    readTimeSec: 30,
  },
  {
    id: 'ml-lesson-2',
    domainSlug: 'ml',
    order: 2,
    kicker: 'Validation Hygiene',
    title: 'Matching Split Topology to Entity & Time Dependencies',
    howToRead:
      'Line 2 uses random `StratifiedKFold`, leaking the same `patient_id` into both train and val folds and inflating offline AUC.',
    actionStep:
      'Switch to `StratifiedGroupKFold` keyed on `groups=df["patient_id"]` (Line 5), or `TimeSeriesSplit` for temporal data.',
    factSummary:
      'Standard random K-Fold assumes rows are independent and identically distributed—an assumption violated in nearly every production dataset. Whenever multiple records share a user, patient, merchant, or timestamp, random splitting leaks entity identity across train and validation folds.',
    keyTakeaways: [
      'Use `StratifiedGroupKFold` when entities appear multiple times and classes are imbalanced so no entity spans train and val.',
      'Use expanding or rolling `TimeSeriesSplit` whenever labels or features evolve over calendar time.',
      'Treat your offline validation split as a faithful simulator of production serving conditions—never optimize for an easier split.',
    ],
    productionTrap:
      'A medical imaging classifier evaluated with random image-level splits can memorize patient anatomy across train/val scans and score 0.98 AUC while failing on unseen hospitals.',
    diagram: {
      kind: 'code-cloze',
      title: 'eval/cv_splitter.py — Entity-Safe Cross-Validation',
      language: 'python',
      lines: [
        { lineNo: 1, code: '# BUG: same patient_id appears in both train and val folds', highlight: 'bug' },
        { lineNo: 2, code: 'leaky_cv = StratifiedKFold(n_splits=5, shuffle=True)', highlight: 'bug' },
        { lineNo: 3, code: '', highlight: 'normal' },
        { lineNo: 4, code: '# FIX: keep every entity strictly isolated to a single fold', highlight: 'focus' },
        { lineNo: 5, code: 'safe_cv = StratifiedGroupKFold(n_splits=5)', highlight: 'focus' },
        { lineNo: 6, code: 'for tr, va in safe_cv.split(X, y, groups=df["patient_id"]):', highlight: 'normal' },
        { lineNo: 7, code: '    evaluate_fold(X.iloc[tr], y.iloc[tr], X.iloc[va], y.iloc[va])', highlight: 'normal' },
      ],
      blanks: [],
    },
    readTimeSec: 30,
  },
  {
    id: 'ml-lesson-3',
    domainSlug: 'ml',
    order: 3,
    kicker: 'Multi-Stage Ranking',
    title: 'The Production RecSys Funnel: Retrieve, Score, Re-Rank',
    howToRead:
      'Stage 3 (Multi-Task Ranker, amber bottleneck) is the latency pinch point because cross-features scale linearly with candidate count.',
    actionStep:
      'Keep ANN retrieval <= 500 candidates in <15ms, run calibrated pCTR/pCVR only on top ~50, and enforce diversity in re-ranking.',
    factSummary:
      'Scoring millions of catalog items with a heavy multi-task neural or GBDT ranker per request is computationally impossible under a 100ms SLA. Production recommender systems factor the problem into progressively narrower, richer stages balancing recall, precision, and business constraints.',
    keyTakeaways: [
      'Retrieval optimizes Recall@K across millions of items in <15ms using decoupled embeddings or inverted indexes.',
      'Ranking optimizes calibrated multi-task objectives (click, dwell, conversion) over hundreds of candidates using cross-features.',
      'Re-Ranking enforces session diversity (MMR/DPP), creator fairness, deduplication, and policy rules over the final top 20–50.',
    ],
    productionTrap:
      'Optimizing only for single-item click probability in the ranker without a diversity re-ranker creates monotonous feeds that spike short-term CTR while hurting 7-day retention.',
    diagram: {
      kind: 'pipeline-flow',
      title: '4-Stage Industrial Recommendation Funnel',
      stages: [
        { id: 'r1', label: '10M Catalog', detail: 'Multi-source candidate pools', status: 'normal' },
        { id: 'r2', label: 'Retrieval (<15ms)', detail: 'Top ~500 (Recall-optimized)', status: 'normal' },
        { id: 'r3', label: 'Multi-Task Ranker', detail: 'Top ~50 (Calibrated pCTR/pCVR)', status: 'bottleneck' },
        { id: 'r4', label: 'Re-Ranker (<10ms)', detail: 'Top 20 (Diversity & Policy)', status: 'normal' },
      ],
      annotation: 'Each stage trades 10x fewer items for 10x richer feature interactions within a fixed latency budget.',
    },
    readTimeSec: 30,
  },
  {
    id: 'ml-lesson-4',
    domainSlug: 'ml',
    order: 4,
    kicker: 'Distribution Shift',
    title: 'Covariate Shift, Label Shift & Concept Drift Taxonomy',
    howToRead:
      'Inspect which distribution moved: `P(X)` (input features), `P(Y)` (class prior), or `P(Y|X)` (red concept drift—same X, new Y).',
    actionStep:
      'Reweight samples for covariate shift, adjust prior odds for label shift, and retrain on fresh labeled windows for concept drift.',
    factSummary:
      'Not all "model drift" is the same, and blindly retraining on the wrong shift can make accuracy worse. Decomposing the joint distribution `P(X, Y)` tells you whether inputs moved, class priors shifted, or the true underlying relationship between features and outcomes changed.',
    keyTakeaways: [
      'Covariate shift (`P(X)` moves, `P(Y|X)` stable): caught immediately by input PSI/KS before labels arrive; fix via importance weighting or OOD handling.',
      'Prior / label shift (`P(Y)` moves): changes base rates (e.g., holiday fraud surge) and breaks decision thresholds; fix via prior recalibration.',
      'Concept drift (`P(Y|X)` changes): features mean something new (e.g., macro rate shock); only caught via ground-truth/proxy evaluation and requires fresh labeled retraining.',
    ],
    productionTrap:
      'Monitoring only input feature drift (PSI) completely misses Concept Drift—inputs can look statistically identical while real-world conversion or fraud behavior shifts underneath.',
    diagram: {
      kind: 'architecture-graph',
      title: 'Diagnostic Map of P(X, Y) Distribution Shifts',
      nodes: [
        {
          id: 'px',
          label: 'Covariate Shift',
          sublabel: 'P(X) changes',
          type: 'queue',
          x: 16,
          y: 28,
          status: 'warning',
          telemetry: {
            'Signal': 'Input PSI / KS / Null Rate',
            'Speed': 'Instant (no labels needed)',
            'Fix': 'Domain adaptation / OOD guard',
          },
        },
        {
          id: 'py',
          label: 'Prior / Label Shift',
          sublabel: 'P(Y) changes',
          type: 'cache',
          x: 16,
          y: 74,
          status: 'warning',
          telemetry: {
            'Signal': 'Mean predicted rate vs prior',
            'Impact': 'Threshold & calibration drift',
            'Fix': 'Log-odds prior adjustment',
          },
        },
        {
          id: 'pyx',
          label: 'Concept Drift',
          sublabel: 'P(Y|X) changes',
          type: 'model',
          x: 56,
          y: 50,
          status: 'critical',
          telemetry: {
            'Signal': 'Slice ECE / Live AUC / Proxy KPI',
            'Blind Spot': 'Input PSI stays green!',
            'Fix': 'Windowed retrain + new features',
          },
        },
        {
          id: 'action',
          label: 'Remediation Gate',
          sublabel: 'Targeted Response',
          type: 'service',
          x: 86,
          y: 50,
          status: 'healthy',
          telemetry: {
            'Principle': 'Match fix to shift type',
            'Guardrail': 'Holdout slice validation',
          },
        },
      ],
      edges: [
        { from: 'px', to: 'pyx', label: 'feature dist', style: 'solid' },
        { from: 'py', to: 'pyx', label: 'base rate', style: 'dashed' },
        { from: 'pyx', to: 'action', label: 'diagnose -> act', style: 'critical' },
      ],
    },
    readTimeSec: 35,
  },
  {
    id: 'ml-lesson-5',
    domainSlug: 'ml',
    order: 5,
    kicker: 'Decision Economics',
    title: 'Reading Confusion & Cost-Weighted Threshold Matrices',
    howToRead:
      'Spotlight the highlighted cell: missing one high-value fraud costs 15x more than reviewing one false positive.',
    actionStep:
      'Keep probabilities calibrated (no SMOTE) and set threshold `t* = C_FP / (C_FP + C_FN)` directly from business unit costs.',
    factSummary:
      'A probabilistic classifier outputs risk estimates, not business decisions. Turning probabilities into production actions requires translating confusion-matrix cells into asymmetric dollar costs and ensuring probabilities remain well-calibrated across cohorts.',
    keyTakeaways: [
      'Never evaluate rare-event models (<1% positive rate) on accuracy—always inspect Precision-Recall, lift, and expected dollar cost.',
      'When false-negative cost `C_FN` far exceeds false-positive cost `C_FP`, the Bayes-optimal threshold sits far below 0.50 (`C_FP / (C_FP + C_FN)`).',
      'Negative downsampling shifts log-odds non-linearly, so probability recalibration must operate in log-odds space rather than multiplying by a constant.',
    ],
    productionTrap:
      'Shipping a model at default threshold `0.50` when FN costs 15× more than FP leaves massive expected value on the table—or worse, prompts teams to corrupt calibration with synthetic oversampling.',
    diagram: {
      kind: 'matrix-heatmap',
      title: 'Expected Cost Surface ($k/day) — Threshold × Positive Base Rate',
      xAxisLabel: 'Decision Threshold',
      yAxisLabel: 'True Event Base Rate',
      colLabels: ['t=0.05', 't=0.10', 't=0.25', 't=0.50'],
      rowLabels: ['0.2% Rare', '1.0% Low', '5.0% Mod'],
      values: [
        [9.4, 8.2, 14.8, 28.6],
        [18.2, 14.5, 19.1, 34.0],
        [31.0, 22.4, 20.8, 29.5],
      ],
      unit: '$k loss',
      highlightCell: {
        row: 0,
        col: 1,
        note: 'Optimal expected loss ($8.2k) occurs near t=0.10—3.5x cheaper than default t=0.50 ($28.6k)!',
      },
      callout: 'Optimal operating thresholds move dramatically with both class base rate and FN/FP cost asymmetry.',
    },
    readTimeSec: 30,
  },
  {
    id: 'ml-lesson-6',
    domainSlug: 'ml',
    order: 6,
    kicker: 'Serving Latency',
    title: 'Anatomy of a Low-Latency Multi-Stage Ranking Trace',
    howToRead:
      'Check the widest child span: feature hydration + deep L2 scoring blow the latency budget when run across too many ANN hits.',
    actionStep:
      'Prune candidates via a fast L1 linear/two-tower pre-scorer and batch-fetch L2 features via pipelined Redis MGET.',
    factSummary:
      'Production recommendation and search systems hit sub-70ms P99 budgets by cascading compute across progressively smaller candidate sets and parallelizing independent RPCs. Reading a distributed span waterfall immediately exposes serial fan-out waste.',
    keyTakeaways: [
      'Compute budget should scale inversely with candidate count: cheap ANN over millions, light L1 scorer over ~1,000, heavy cross-ranker over ~100–200.',
      'Parallelize independent stages—user feature lookups do not depend on candidate IDs and should overlap candidate retrieval.',
      'Wrap the heavy L2 ranker in a hard deadline budget with automatic fallback to L1 scores so tail spikes never blank out feeds.',
    ],
    productionTrap:
      'Fetching full feature vectors and scoring every raw ANN candidate through a deep GBDT or neural cross-ranker wastes >80% of P99 latency on bottom-ranked items users will never see.',
    diagram: {
      kind: 'trace-capture',
      title: 'Healthy 48ms Multi-Stage RecSys Cascade Waterfall',
      serviceName: 'recsys-gateway',
      totalDurationMs: 50,
      traceId: 'tr_6d12bc40',
      spans: [
        {
          id: 'mll6-root',
          label: 'GetFeed (48ms total P99)',
          service: 'recsys-gateway',
          startMs: 0,
          durationMs: 48,
          depth: 0,
          status: 'ok',
          detail: 'Cleanly inside 70ms SLA',
        },
        {
          id: 'mll6-user',
          label: 'user_features.mget (parallel)',
          service: 'redis-user',
          startMs: 2,
          durationMs: 8,
          depth: 1,
          status: 'ok',
          detail: 'Overlaps ANN retrieval',
        },
        {
          id: 'mll6-ann',
          label: 'ann.search(1000) -> L1 prune(150)',
          service: 'vector-tier',
          startMs: 2,
          durationMs: 16,
          depth: 1,
          status: 'ok',
          detail: 'Prunes 85% before heavy hydration',
        },
        {
          id: 'mll6-hyd',
          label: 'item_features.pipelined_mget(150)',
          service: 'redis-item',
          startMs: 19,
          durationMs: 9,
          depth: 1,
          status: 'ok',
          detail: 'Parallel slot-grouped batch',
        },
        {
          id: 'mll6-l2',
          label: 'l2_ranker.batched_score(150) + MMR',
          service: 'ranker-pool',
          startMs: 29,
          durationMs: 18,
          depth: 1,
          status: 'ok',
          detail: 'Compiled SIMD inference + diversity',
        },
      ],
      callout: 'Overlapping user hydration with ANN + pruning to 150 candidates keeps total P99 at 48ms.',
    },
    readTimeSec: 30,
  },
];
