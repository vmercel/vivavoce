import type { ServerQuestion } from '@vivavo/shared';

export const ML_EXTENDED_QUESTIONS: ServerQuestion[] = [
  {
    id: 'ml-l1-group-kfold-patient-leak',
    domainSlug: 'ml',
    topicSlug: 'feature-leakage',
    topicName: 'Feature Engineering & Leakage',
    level: 1,
    title: 'Eliminating Patient-ID Leakage in Clinical Readmission Cross-Validation',
    prompt:
      'A clinical readmission classifier scores 0.94 AUC in 5-fold cross-validation but drops to 0.71 AUC when deployed to new hospitals. Speak the exact fix for both blanks in this scikit-learn validation loop and explain the leakage mechanism.',
    constraints: [
      'Each patient has 3 to 18 historical admission rows in the dataset',
      'Readmission target rate is imbalanced (7% positive)',
    ],
    timeLimitSec: 45,
    hint: 'Think about what happens when rows from the exact same `patient_id` land in both train and validation folds under random K-Fold.',
    diagram: {
      kind: 'code-cloze',
      title: 'eval/clinical_cv.py — Entity-Safe Fold Splitting',
      language: 'python',
      lines: [
        { lineNo: 1, code: '# BUGGY: cv = StratifiedKFold(n_splits=5, shuffle=True)', highlight: 'bug' },
        { lineNo: 2, code: 'from sklearn.model_selection import ___1___', highlight: 'blank' },
        { lineNo: 3, code: 'cv = ___1___(n_splits=5)', highlight: 'focus' },
        { lineNo: 4, code: 'for train_idx, val_idx in cv.split(X, y, ___2___):', highlight: 'blank' },
        { lineNo: 5, code: '    model.fit(X.iloc[train_idx], y.iloc[train_idx])', highlight: 'normal' },
        { lineNo: 6, code: '    scores.append(roc_auc_score(y.iloc[val_idx], model.predict_proba(X.iloc[val_idx])[:, 1]))', highlight: 'normal' },
      ],
      blanks: [
        { id: 'blank-1', placeholder: '___1___', label: 'Entity-grouped stratified splitter' },
        { id: 'blank-2', placeholder: '___2___', label: 'Group identifier passed to split()' },
      ],
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'ml-ext-l1-c1',
          label: 'Use `StratifiedGroupKFold` (or `GroupKFold`) and pass `groups=df["patient_id"]`',
          weight: 45,
          requiredSpecificity: 'Fill blank 1 with `StratifiedGroupKFold` (preserving the 7% class balance while grouping) and blank 2 with `groups=patient_ids` / `groups=df["patient_id"]`.',
          expectedConcepts: ['StratifiedGroupKFold', 'GroupKFold', 'groups=', 'patient_id', 'imbalanced'],
        },
        {
          id: 'ml-ext-l1-c2',
          label: 'Explain entity/identity leakage across folds inflating offline AUC',
          weight: 40,
          requiredSpecificity: 'Explain that random `StratifiedKFold` splits multiple admissions of the same patient across train and validation, letting the model memorize patient-specific static features/history instead of generalizing to unseen patients.',
          expectedConcepts: ['same patient', 'memorize', 'entity leakage', 'train and validation', 'unseen patients', 'generalize'],
        },
      ],
      depthBonuses: [
        {
          id: 'ml-ext-l1-b1',
          label: 'Note hospital-level grouping (`hospital_id`) or temporal forward-chaining for production parity',
          weight: 15,
          requiredSpecificity: 'Point out that because deployment targets *new hospitals*, grouping by `hospital_id` (Leave-One-Group-Out / GroupKFold on site) and combining with temporal splits tests true cross-hospital + future generalization.',
          expectedConcepts: ['hospital_id', 'LeaveOneGroupOut', 'new hospitals', 'temporal split', 'site shift'],
        },
      ],
      redFlags: [
        {
          id: 'ml-ext-l1-rf1',
          label: 'Suggests dropping `patient_id` column is enough while keeping random `StratifiedKFold`',
          triggerPatterns: [
            'just drop the patient_id column and keep StratifiedKFold',
            'increase n_splits to 10 to fix overfitting',
            'use SMOTE before splitting to fix the 0.71 AUC',
          ],
          penalty: -30,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['add more regularization blindly', 'collect more data', 'try deep learning'],
    },
    modelAnswer: {
      summary:
        'Replace `StratifiedKFold` with `StratifiedGroupKFold` and pass `groups=df["patient_id"]` so no patient appears in both train and validation folds.',
      fullAnswer:
        'Fill blank 1 with `StratifiedGroupKFold` and blank 2 with `groups=df["patient_id"]`. With plain `StratifiedKFold`, multiple admissions from the same patient get split across training and validation folds, allowing tree models to memorize patient-specific fingerprints even when the raw `patient_id` column is dropped. `StratifiedGroupKFold` keeps all rows for a given patient strictly in one fold while preserving the 7% positive class ratio across folds. Because deployment specifically evaluates on new hospitals, you should also run a hospital-grouped (`groups=df["hospital_id"]`) and temporally ordered holdout to measure true cross-site generalization.',
      keyElements: [
        {
          id: 'ml-ext-l1-k1',
          phrase: '`StratifiedGroupKFold`',
          category: 'mechanism',
          explanation: 'Enforces entity isolation while preserving the 7% positive readmission ratio.',
        },
        {
          id: 'ml-ext-l1-k2',
          phrase: '`groups=df["patient_id"]`',
          category: 'mechanism',
          explanation: 'Passes the exact entity boundary into scikit-learn split().',
        },
        {
          id: 'ml-ext-l1-k3',
          phrase: 'memorize patient-specific fingerprints even when the raw `patient_id` column is dropped',
          category: 'concept',
          explanation: 'Refutes the common junior myth that dropping the ID column prevents entity leakage.',
        },
        {
          id: 'ml-ext-l1-k4',
          phrase: 'hospital-grouped (`groups=df["hospital_id"]`)',
          category: 'tradeoff',
          explanation: 'Aligns offline validation topology with the actual new-hospital deployment regime.',
        },
      ],
    },
  },
  {
    id: 'ml-l2-fraud-confusion-matrix-cost',
    domainSlug: 'ml',
    topicSlug: 'imbalanced-calibration',
    topicName: 'Imbalanced Data & Calibration',
    level: 2,
    title: 'Cost-Sensitive Threshold Diagnosis on an Imbalanced Fraud Confusion Matrix',
    prompt:
      'Your card-fraud classifier runs at default threshold `p >= 0.50` on 100,000 daily transactions (0.2% fraud rate). Leadership celebrates 99.64% accuracy, but support tickets exploded and net fraud losses worsened. Inspect the confusion matrix heatmap, diagnose why `0.50` fails financially, and explain how to set the optimal production threshold.',
    constraints: [
      'Average missed fraud chargeback (FN) costs $240',
      'Average false-positive customer block (FP) costs $18 in lost margin + support',
      'Model probabilities are well-calibrated on recent traffic',
    ],
    timeLimitSec: 60,
    hint: 'Compute precision, recall, and the exact Bayes-optimal probability threshold from the asymmetric FN ($240) vs FP ($18) cost ratio.',
    diagram: {
      kind: 'matrix-heatmap',
      title: 'Daily Card Fraud Confusion Matrix (Threshold = 0.50, N = 100k)',
      xAxisLabel: 'Predicted Action',
      yAxisLabel: 'Ground Truth',
      colLabels: ['Pred Legit', 'Pred Fraud (Block)'],
      rowLabels: ['Actual Legit', 'Actual Fraud'],
      values: [
        [99540, 260],
        [100, 100],
      ],
      unit: 'txns',
      highlightCell: {
        row: 1,
        col: 0,
        note: '100 missed frauds × $240 = $24,000/day loss; only 27.8% precision (100/360) and 50% recall',
      },
      callout: '99.64% accuracy hides 50% missed fraud ($24k/day FN loss) and 260 blocked good customers ($4.68k/day FP cost).',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'ml-ext-l2-c1',
          label: 'Expose why 99.64% accuracy is meaningless and compute precision/recall from the matrix',
          weight: 35,
          requiredSpecificity: 'Point out that predicting all-legit already yields 99.8% accuracy at 0.2% base rate, while the current matrix has only 50% recall (100/200 caught) and ~27.8% precision (100/360 blocks are true fraud).',
          expectedConcepts: ['99.8%', 'base rate', '50% recall', '27.8%', 'precision', '100/360', 'asymmetric cost'],
        },
        {
          id: 'ml-ext-l2-c2',
          label: 'Derive Bayes-optimal cost-sensitive threshold `t* = C_FP / (C_FP + C_FN)`',
          weight: 35,
          requiredSpecificity: 'Show that with calibrated probabilities, blocking is optimal when expected fraud loss exceeds block cost: `p * 240 > (1 - p) * 18` -> `p* = 18 / (18 + 240) ≈ 0.070`, far below 0.50.',
          expectedConcepts: ['C_FP / (C_FP + C_FN)', 'expected cost', '0.07', '7%', '18 / 258', 'calibrated', 'threshold'],
        },
        {
          id: 'ml-ext-l2-c3',
          label: 'Introduce transaction-amount scaling or tiered step-up friction (3DS/OTP) instead of binary hard blocks',
          weight: 15,
          requiredSpecificity: 'Recommend scaling the threshold per transaction dollar value (`p * amount > C_FP`) and routing mid-risk probabilities to low-cost step-up verification (OTP/3DS) rather than hard-declining every flagged user.',
          expectedConcepts: ['transaction amount', 'step-up', '3DS', 'OTP', 'tiered', 'multi-threshold'],
        },
      ],
      depthBonuses: [
        {
          id: 'ml-ext-l2-b1',
          label: 'Note false-positive ceiling constraints or delayed chargeback label feedback',
          weight: 15,
          requiredSpecificity: 'Mention optimizing expected dollar loss subject to a hard customer-decline/false-positive SLA (e.g., max 0.5% decline rate) or accounting for 30–90 day chargeback label delay when recalibrating thresholds.',
          expectedConcepts: ['false-positive SLA', 'decline rate', 'chargeback delay', '30-90 days', 'constrained optimization'],
        },
      ],
      redFlags: [
        {
          id: 'ml-ext-l2-rf1',
          label: 'Recommends keeping threshold 0.50 or oversampling with SMOTE to force 50/50 classes without recalibration',
          triggerPatterns: [
            '0.50 is always the mathematically optimal probability threshold',
            'use SMOTE to balance 50/50 and keep threshold at 0.50',
            '99.64% accuracy proves the model is already strong',
          ],
          penalty: -30,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['maximize F1 score blindly', 'switch to a transformer', 'add more features'],
    },
    modelAnswer: {
      summary:
        'At a 0.2% base rate, 99.64% accuracy is worse than predicting all-legit (99.8%); replace the arbitrary 0.50 cutoff with a cost-sensitive threshold `p* = 18 / (18 + 240) ≈ 0.07` and tiered step-up friction.',
      fullAnswer:
        'With a 0.2% fraud base rate, a trivial all-legit classifier achieves 99.8% accuracy, so 99.64% accuracy is misleading. Reading the matrix: recall is only 50% (100 of 200 frauds missed, costing $24,000/day) and precision is just 27.8% (100/360). Because probabilities are calibrated and costs are asymmetric ($240 FN vs $18 FP), the Bayes-optimal decision rule blocks when expected fraud loss exceeds false-positive cost: `t* = C_FP / (C_FP + C_FN) = 18 / (18 + 240) ≈ 0.070`, nowhere near 0.50. Better yet, condition the threshold on each transaction\'s dollar amount (`p * amount > C_FP`) and split into three bands—auto-approve, low-friction 3DS/OTP step-up for mid-risk, and hard block only at extreme risk—bounded by a customer false-positive SLA.',
      keyElements: [
        {
          id: 'ml-ext-l2-k1',
          phrase: 'trivial all-legit classifier achieves 99.8% accuracy',
          category: 'metric',
          explanation: 'Exposes why headline accuracy collapses under severe class imbalance.',
        },
        {
          id: 'ml-ext-l2-k2',
          phrase: '`t* = C_FP / (C_FP + C_FN) = 18 / (18 + 240) ≈ 0.070`',
          category: 'mechanism',
          explanation: 'Computes the exact Bayes-optimal threshold from the asymmetric cost matrix.',
        },
        {
          id: 'ml-ext-l2-k3',
          phrase: 'condition the threshold on each transaction\'s dollar amount',
          category: 'tradeoff',
          explanation: 'Avoids treating a $5 coffee and a $5,000 wire with the same probability cutoff.',
        },
        {
          id: 'ml-ext-l2-k4',
          phrase: 'low-friction 3DS/OTP step-up',
          category: 'concept',
          explanation: 'Resolves the customer friction vs chargeback trade-off in real payment systems.',
        },
      ],
    },
  },
  {
    id: 'ml-l3-calibration-prior-shift',
    domainSlug: 'ml',
    topicSlug: 'imbalanced-calibration',
    topicName: 'Imbalanced Data & Calibration',
    level: 3,
    title: 'Correcting Severe Probability Over-Estimation After 10x Negative Downsampling',
    prompt:
      'To speed up training on 400M ad-click impressions (1% true CTR), your team downsampled negatives 10x during GBDT training. Now your real-time bidding engine overbids by 4x because predicted probabilities are severely inflated across every bin. Inspect the reliability heatmap and design the exact calibration pipeline.',
    constraints: [
      'True production CTR prior is 1.0%; training set positive rate is 9.17%',
      'Bidding formula `bid = pCTR * CPC_value` requires ECE < 0.002 across every ad-format cohort',
      'Inference overhead budget for calibration: < 0.2ms per request',
    ],
    timeLimitSec: 90,
    hint: 'Use the exact analytical log-odds prior shift formula first, then verify whether cohort-level post-hoc calibration (Platt/Isotonic) is still needed.',
    diagram: {
      kind: 'matrix-heatmap',
      title: 'Observed CTR (%) vs Predicted pCTR Bin × Ad Format (Post-Downsampling)',
      xAxisLabel: 'Predicted pCTR Bin',
      yAxisLabel: 'Ad Format',
      colLabels: ['Bin 10%', 'Bin 30%', 'Bin 50%', 'Bin 70%'],
      rowLabels: ['Search', 'Feed', 'Video'],
      values: [
        [1.1, 4.1, 9.2, 19.0],
        [1.0, 3.8, 8.7, 18.2],
        [0.6, 2.2, 5.4, 11.5],
      ],
      unit: '% obs',
      highlightCell: {
        row: 2,
        col: 2,
        note: 'Video predicts 50% pCTR when true empirical CTR is only 5.4% (9.2x overbid!)',
      },
      callout: '10x negative downsampling inflated predicted odds by ~10x globally, plus Video suffers extra segment miscalibration.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'ml-ext-l3-c1',
          label: 'Apply exact analytical log-odds prior-shift recalibration (`q = p / (p + (1 - p) / w)`)',
          weight: 35,
          requiredSpecificity: 'Derive/state the Bayes odds correction for negative sampling rate `w = 0.1`: `p_true = p_hat / (p_hat + (1 - p_hat) / w)` (equivalently shifting log-odds by `+ log(w)`), which runs in O(1) nanoseconds at inference.',
          expectedConcepts: ['log-odds', 'p / (p + (1 - p) / w)', 'prior shift', 'odds ratio', 'sampling rate', 'Bayes'],
        },
        {
          id: 'ml-ext-l3-c2',
          label: 'Fit cohort-aware post-hoc calibration (Platt/Isotonic) on a held-out un-downsampled calibration set',
          weight: 30,
          requiredSpecificity: 'Explain that the Video row is STILL systematically lower than Search/Feed even after global prior correction, so fit Platt scaling or Isotonic regression per cohort (or temperature + bias per `ad_format`) on a strictly held-out, full-distribution validation slice.',
          expectedConcepts: ['Platt scaling', 'Isotonic', 'held-out', 'calibration set', 'per-cohort', 'Video', 'un-downsampled'],
        },
        {
          id: 'ml-ext-l3-c3',
          label: 'Monitor slice-level ECE / calibration ratio (`sum(pCTR) / sum(clicks)`) continuously in production',
          weight: 20,
          requiredSpecificity: 'Track Expected Calibration Error (ECE) and predicted-to-observed ratio (`COP` / `sum(pCTR)/sum(y)`) per ad format in shadow/live traffic before enabling auto-bidding.',
          expectedConcepts: ['ECE', 'predicted-to-observed', 'calibration ratio', 'slice-level', 'Brier', 'log-loss'],
        },
      ],
      depthBonuses: [
        {
          id: 'ml-ext-l3-b1',
          label: 'Recommend sample-weighted training (`sample_weight=10` for negatives) or note Isotonic overfitting on sparse tails',
          weight: 15,
          requiredSpecificity: 'Mention passing `sample_weight = 1 / w` (10.0) on downsampled negatives during GBDT log-loss training so outputs stay naturally calibrated, and caution that Isotonic regression can overfit sparse high-pCTR bins compared to regularized Platt/spline calibration.',
          expectedConcepts: ['sample_weight', 'log-loss', 'Isotonic overfit', 'sparse bins', 'spline', 'temperature scaling'],
        },
      ],
      redFlags: [
        {
          id: 'ml-ext-l3-rf1',
          label: 'Divides predicted probabilities linearly by 10 (`p / 10`) or fits calibration on the downsampled training set',
          triggerPatterns: [
            'just divide predicted probability by 10',
            'multiply pCTR by 0.1 at inference',
            'fit isotonic regression on the training set',
          ],
          penalty: -30,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['retrain with SMOTE', 'use focal loss to calibrate', 'normalize probabilities with softmax'],
    },
    modelAnswer: {
      summary:
        'Apply the analytical Bayes log-odds correction `p_true = p / (p + (1 - p) / w)` (never linear `p / 10`), then fit cohort-specific Platt/Isotonic calibration on an un-downsampled holdout set to fix Video\'s residual bias.',
      fullAnswer:
        'Downsampling negatives by `w = 0.1` shifts log-odds by `-log(w)`, which inflates probabilities non-linearly—so simply dividing `p` by 10 is mathematically wrong. First, apply the exact Bayes odds correction in O(1) time: `p_true = p_hat / (p_hat + (1 - p_hat) / w)` (or shift raw logits by `+ log(w)`), and going forward pass `sample_weight = 10` on downsampled negatives during log-loss training. Second, the heatmap shows that Video\'s observed CTR (5.4% at the 50% bin) still lags Search (9.2%) even after global prior adjustment; fit per-cohort Platt scaling (or monotonic splines/Isotonic regression) on a strictly held-out, un-downsampled calibration split to eliminate slice bias within the 0.2ms latency budget. Finally, gate bidding rollouts on slice-level ECE < 0.002 and predicted-to-observed ratio (`sum(pCTR) / sum(clicks)`) per ad format.',
      keyElements: [
        {
          id: 'ml-ext-l3-k1',
          phrase: '`p_true = p_hat / (p_hat + (1 - p_hat) / w)`',
          category: 'mechanism',
          explanation: 'Exact non-linear Bayes correction for negative downsampling.',
        },
        {
          id: 'ml-ext-l3-k2',
          phrase: 'simply dividing `p` by 10 is mathematically wrong',
          category: 'concept',
          explanation: 'Eliminates the #1 interview mistake on prior-shift correction.',
        },
        {
          id: 'ml-ext-l3-k3',
          phrase: 'per-cohort Platt scaling',
          category: 'tradeoff',
          explanation: 'Fixes Video\'s residual segment miscalibration without Isotonic tail overfitting.',
        },
        {
          id: 'ml-ext-l3-k4',
          phrase: 'predicted-to-observed ratio (`sum(pCTR) / sum(clicks)`)',
          category: 'metric',
          explanation: 'Direct production health metric for ads/bidding calibration.',
        },
      ],
    },
  },
  {
    id: 'ml-l4-recsys-fanout-trace',
    domainSlug: 'ml',
    topicSlug: 'ranking-recsys',
    topicName: 'Ranking & Recommendations',
    level: 4,
    title: 'Critiquing a 185ms Two-Tower + GBDT RecSys Fan-Out Trace',
    prompt:
      'Your home-feed ranking pipeline violates its 70ms P99 SLA, hitting 185ms P99 during evening peaks. Inspect the live distributed trace waterfall, expose every architectural bottleneck across retrieval, feature hydration, and scoring, and redesign the funnel to hit <60ms P99 without losing NDCG@10.',
    constraints: [
      'Hard end-to-end SLA: P99 < 70ms at 4,000 RPS',
      'Catalog has 8M items; 42 user+item features required by the heavy GBDT ranker',
      'Cannot degrade NDCG@10 by more than 0.2%',
    ],
    timeLimitSec: 120,
    hint: 'Look closely at how many candidates enter Feature Hydration (2,000), why Redis calls are sequential, and why the heavy ONNX ranker runs on all 2,000 items.',
    diagram: {
      kind: 'trace-capture',
      title: 'Jaeger Trace — Home-Feed RecSys Fan-Out (185ms P99)',
      serviceName: 'feed-ranker-svc',
      totalDurationMs: 185,
      traceId: 'tr_2f91ab73',
      spans: [
        {
          id: 'root',
          label: 'gRPC GetRankedFeed(user_id)',
          service: 'feed-ranker',
          startMs: 0,
          durationMs: 185,
          depth: 0,
          status: 'error',
          detail: 'Violates 70ms P99 SLA by 2.6x',
        },
        {
          id: 'user-emb',
          label: 'user_tower.encode(user_ctx)',
          service: 'torch-serve',
          startMs: 2,
          durationMs: 9,
          depth: 1,
          status: 'ok',
          detail: '128-d fp16 embedding',
        },
        {
          id: 'ann',
          label: 'hnsw.search(top_k=2000)',
          service: 'vector-db',
          startMs: 12,
          durationMs: 14,
          depth: 1,
          status: 'ok',
          detail: 'Returns 2,000 candidate IDs',
        },
        {
          id: 'hydrate',
          label: 'feast.get_online_features (2,000 items, 40 serial batches)',
          service: 'redis-cluster',
          startMs: 27,
          durationMs: 74,
          depth: 1,
          status: 'error',
          detail: 'Sequential 50-key chunks + 1.9MB payload deserialization',
        },
        {
          id: 'gbdt',
          label: 'onnx.gbdt_score (2,000 × 42 features, single thread)',
          service: 'ranker-cpu',
          startMs: 102,
          durationMs: 76,
          depth: 1,
          status: 'error',
          detail: 'Heavy 800-tree ranker run on all 2,000 candidates',
        },
        {
          id: 'rerank',
          label: 'diversity_mmr_filter(top_20)',
          service: 'feed-ranker',
          startMs: 179,
          durationMs: 5,
          depth: 1,
          status: 'ok',
          detail: 'Business rules & diversity',
        },
      ],
      callout: 'Hydrating and GBDT-scoring all 2,000 candidates consumes 150ms (81% of latency); only 20 items are returned.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'ml-ext-l4-c1',
          label: 'Introduce an L1 lightweight pre-ranker cascade to prune 2,000 candidates down to ~150–250 before heavy hydration/GBDT',
          weight: 35,
          requiredSpecificity: 'Diagnose the missing L1 pre-ranking stage: score the 2,000 ANN candidates using cheap dot-product + cached compact item priors to keep top ~150–250, cutting heavy feature hydration and 800-tree GBDT scoring volume by ~10x.',
          expectedConcepts: ['cascade', 'pre-ranker', 'L1', 'prune', '200 candidates', '10x', 'multi-stage'],
        },
        {
          id: 'ml-ext-l4-c2',
          label: 'Parallelize & pipeline feature hydration across Redis hash-slot shards with binary/in-memory item cache',
          weight: 30,
          requiredSpecificity: 'Eliminate the 40 sequential Redis batches by grouping keys per Redis Cluster slot and executing parallel pipelined MGETs—and cache hot/head item static features in local pod RAM (or protobuf/Arrow binary) to slash serialization and network hops.',
          expectedConcepts: ['parallel', 'pipeline', 'Redis Cluster', 'slot', 'local cache', 'hot items', 'MGET', 'deserialization'],
        },
        {
          id: 'ml-ext-l4-c3',
          label: 'Optimize heavy GBDT inference via vectorized/multi-threaded scoring (Treelite/LightGBM C++/ONNX batch) + deadline fallback',
          weight: 20,
          requiredSpecificity: 'Parallelize/compile the 800-tree ranker (e.g., Treelite / batched ONNX Runtime / SIMD across candidate shards) and enforce strict per-stage latency budgets with graceful fallback to L1/ANN order if L2 times out.',
          expectedConcepts: ['Treelite', 'batched', 'multi-threaded', 'parallel scoring', 'deadline', 'timeout fallback', 'graceful degradation'],
        },
      ],
      depthBonuses: [
        {
          id: 'ml-ext-l4-b1',
          label: 'Note user-feature prefetching in parallel with User Tower/ANN or hedged requests for tail latency',
          weight: 15,
          requiredSpecificity: 'Point out that user features do not depend on ANN candidate IDs, so user-feature hydration can run concurrently with `user_tower` + `hnsw.search`, and mention hedged requests or approximate early-exit tree evaluation (`early_stop`) to crush P99 spikes.',
          expectedConcepts: ['parallel user features', 'concurrent with ANN', 'hedged requests', 'early-exit', 'tail latency'],
        },
      ],
      redFlags: [
        {
          id: 'ml-ext-l4-rf1',
          label: 'Suggests dropping ANN `top_k` straight to 20 without measuring recall loss or replacing GBDT with random rules',
          triggerPatterns: [
            'just set ANN top_k to 20 and delete the GBDT ranker',
            'cache the entire ranked feed for every user for 24 hours',
            'run all 2000 items serially on a GPU without batching',
          ],
          penalty: -30,
          hardScoreCap: 50,
        },
      ],
      buzzwordTraps: ['add more Redis replicas blindly', 'rewrite everything in C++', 'use Kafka'],
    },
    modelAnswer: {
      summary:
        'Add an L1 pre-ranker cascade to prune 2,000 candidates to ~200, pipeline parallel slot-grouped Redis hydration with local hot-item caching, and parallelize/compile GBDT scoring with a strict timeout fallback.',
      fullAnswer:
        '81% of the 185ms latency comes from hydrating 42 features and running an 800-tree GBDT across all 2,000 ANN candidates even though only 20 items are served. First, insert a lightweight L1 pre-ranker cascade (dot-product score plus cheap cached popularity/freshness priors) to prune 2,000 candidates down to the top 200, slashing hydration and L2 scoring volume by 10x with negligible NDCG@10 impact. Second, kill the 40 sequential Redis batches: fetch user features in parallel with the User Tower and HNSW search, group the 200 item keys by Redis Cluster hash slot for parallel pipelined MGETs, and cache head/hot static item features in local pod memory using compact binary encoding. Third, compile/vectorize the GBDT with Treelite or multi-threaded ONNX batching across candidate chunks, and wrap L2 in a hard 55ms deadline with graceful fallback to L1 scores.',
      keyElements: [
        {
          id: 'ml-ext-l4-k1',
          phrase: 'lightweight L1 pre-ranker cascade',
          category: 'mechanism',
          explanation: 'Cuts heavy hydration and cross-ranking work by an order of magnitude.',
        },
        {
          id: 'ml-ext-l4-k2',
          phrase: 'fetch user features in parallel with the User Tower and HNSW search',
          category: 'tradeoff',
          explanation: 'Removes user-feature latency from the critical path completely.',
        },
        {
          id: 'ml-ext-l4-k3',
          phrase: 'parallel pipelined MGETs',
          category: 'mechanism',
          explanation: 'Eliminates the 40 sequential network round-trips to Redis Cluster.',
        },
        {
          id: 'ml-ext-l4-k4',
          phrase: 'graceful fallback to L1 scores',
          category: 'concept',
          explanation: 'Protects P99 SLA during downstream hiccups without empty feeds.',
        },
      ],
    },
    followUpPrompt:
      'When you introduce the L1 pre-ranker pruning 2,000 -> 200 candidates, how do you verify offline and online that L1 is not starving L2 of high-value long-tail items?',
  },
  {
    id: 'ml-l5-feature-psi-cohort-warroom',
    domainSlug: 'ml',
    topicSlug: 'serving-drift',
    topicName: 'Production ML & Distribution Shift',
    level: 5,
    title: 'War-Room: Localized Cohort Feature Drift & Schema Bug Masked by Flat Global AUC',
    prompt:
      'Your global checkout-fraud AUC stayed flat at 0.93 all week, yet European iOS chargebacks suddenly tripled and weekly auto-retraining is scheduled in 4 hours. Inspect the 24h Feature PSI × Cohort heatmap, run war-room triage, halt damage immediately, and redesign drift governance.',
    constraints: [
      'EU-iOS18 represents 14% of global volume but 48% of recent chargeback dollars',
      'Weekly automated retraining pipeline ingests the last 14 days of inference logs in 4 hours',
      'Cannot take down US checkout while fixing EU/iOS',
    ],
    timeLimitSec: 150,
    hint: 'Look at the two distinct drift signatures in the heatmap: `device_age` across ALL iOS18 cohorts (0.84, 0.88) and `cart_usd` across ALL EU cohorts (0.67, 0.71).',
    diagram: {
      kind: 'matrix-heatmap',
      title: 'Feature PSI Drift × Cohort Matrix (24h vs Training Baseline)',
      xAxisLabel: 'Model Feature',
      yAxisLabel: 'Traffic Cohort',
      colLabels: ['device_age', 'cart_usd', 'vel_1h', 'geo_dist'],
      rowLabels: ['US-Web (52%)', 'US-iOS18 (16%)', 'EU-Web (18%)', 'EU-iOS18 (14%)'],
      values: [
        [0.03, 0.04, 0.05, 0.02],
        [0.84, 0.05, 0.06, 0.04],
        [0.04, 0.67, 0.04, 0.03],
        [0.88, 0.71, 0.07, 0.05],
      ],
      unit: 'PSI',
      highlightCell: {
        row: 3,
        col: 0,
        note: 'Compounded failure on EU-iOS18: device_age PSI=0.88 (iOS18 IDFV reset/nulling) + cart_usd PSI=0.71 (EUR/cents upstream bug)',
      },
      callout: 'Global weighted AUC looked flat because US-Web (52%) is healthy, hiding dual upstream bugs colliding on EU-iOS18.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'ml-ext-l5-c1',
          label: 'Decompose the matrix into TWO independent upstream root causes colliding on EU-iOS18',
          weight: 30,
          requiredSpecificity: 'Identify two orthogonal bugs: (1) `device_age` PSI > 0.84 across BOTH US-iOS18 and EU-iOS18 (OS privacy/telemetry nulling or reset), and (2) `cart_usd` PSI > 0.67 across BOTH EU-Web and EU-iOS18 (currency conversion or unit/cents regression), explaining why global metrics looked flat due to 52% US-Web dilution.',
          expectedConcepts: ['two bugs', 'device_age', 'iOS18', 'cart_usd', 'EU', 'currency', 'US-Web dilution', 'orthogonal'],
        },
        {
          id: 'ml-ext-l5-c2',
          label: 'Execute immediate war-room containment: pause auto-retraining + route EU-iOS18 to safe fallback/rules',
          weight: 30,
          requiredSpecificity: 'Immediately halt the 4-hour auto-retraining job so corrupted features do not poison the next model weights, quarantine the bad EU/iOS18 inference logs, and protect EU-iOS18 checkout via temporary deterministic rules / currency-fix hotpatch / cohort-specific model fallback that excludes broken `device_age`.',
          expectedConcepts: ['pause retraining', 'quarantine logs', 'poison', 'fallback', 'hotfix', 'currency', 'EU-iOS18'],
        },
        {
          id: 'ml-ext-l5-c3',
          label: 'Redesign observability with slice-stratified PSI/null monitors and upstream producer schema contracts',
          weight: 25,
          requiredSpecificity: 'Add automated slice-level drift & null-rate alerts (OS × Region, not just global averages), enforce strict unit/currency schema contracts (`amount_minor_units` + ISO currency) at ingestion, and gate auto-retraining on feature data-quality checks before training starts.',
          expectedConcepts: ['slice-level', 'null-rate', 'schema contract', 'retraining gate', 'data quality', 'OS x Region'],
        },
      ],
      depthBonuses: [
        {
          id: 'ml-ext-l5-b1',
          label: 'Address missingness-robust model training (`device_age` dropout) and backfilling clean training data',
          weight: 15,
          requiredSpecificity: 'Recommend feature-dropout / missing-indicator robustness during training for volatile privacy-sensitive signals like `device_age`, and explicitly exclude or backfill-repair the corrupted 7-day window before re-enabling scheduled retraining.',
          expectedConcepts: ['feature dropout', 'missing indicator', 'privacy', 'backfill', 'exclude corrupted window'],
        },
      ],
      redFlags: [
        {
          id: 'ml-ext-l5-rf1',
          label: 'Allows scheduled auto-retraining to run immediately so the model "adapts" to the broken currency/null pipeline',
          triggerPatterns: [
            'let auto-retraining run in 4 hours so the model adapts to the drift',
            'global AUC is 0.93 so this is just normal variance',
            'roll back the ML model weights without checking upstream pipelines',
          ],
          penalty: -35,
          hardScoreCap: 40,
        },
      ],
      buzzwordTraps: ['add more GPUs', 'retrain on everything daily', 'use an LLM for fraud'],
    },
    modelAnswer: {
      summary:
        'Two orthogonal upstream bugs—iOS18 `device_age` nulling (PSI 0.84–0.88) and EU `cart_usd` currency/unit corruption (PSI 0.67–0.71)—collided on EU-iOS18 while US-Web diluted global AUC. Pause auto-retraining immediately, patch/fallback EU-iOS18, and add slice-level data contracts.',
      fullAnswer:
        'The heatmap reveals two separate upstream bugs colliding on EU-iOS18, both masked globally because healthy US-Web is 52% of volume. First, `device_age` jumped to PSI 0.84–0.88 across all iOS18 cohorts (an OS privacy/identifier reset sending nulls or zeros). Second, `cart_usd` spiked to PSI 0.67–0.71 across all EU cohorts (a currency-conversion or minor-unit bug). First in the war room: immediately pause the 4-hour auto-retraining pipeline and quarantine the last week\'s corrupted feature logs—letting training run would bake broken currency scales into the model. Second, hotfix the EU currency normalizer, route EU-iOS18 to a fallback threshold/rule layer (or a shadow model without `device_age`) while leaving US-Web untouched. Permanently, deploy slice-level PSI and null-rate monitors stratified by OS × Region, enforce strict producer schema contracts (`currency_iso` + explicit minor units), gate automated retraining on data-quality checks, and train with feature dropout on privacy-fragile signals.',
      keyElements: [
        {
          id: 'ml-ext-l5-k1',
          phrase: 'two separate upstream bugs colliding on EU-iOS18',
          category: 'mechanism',
          explanation: 'Separates the horizontal (iOS18) and vertical (EU) drift signatures in the matrix.',
        },
        {
          id: 'ml-ext-l5-k2',
          phrase: 'pause the 4-hour auto-retraining pipeline',
          category: 'tradeoff',
          explanation: 'Prevents permanently poisoning production model weights with corrupted logs.',
        },
        {
          id: 'ml-ext-l5-k3',
          phrase: 'slice-level PSI and null-rate monitors stratified by OS × Region',
          category: 'mechanism',
          explanation: 'Fixes the observability blind spot caused by global average dilution.',
        },
        {
          id: 'ml-ext-l5-k4',
          phrase: 'feature dropout on privacy-fragile signals',
          category: 'concept',
          explanation: 'Builds long-term resilience against mobile OS telemetry changes.',
        },
      ],
    },
    followUpPrompt:
      'Once the EU currency bug is fixed, iOS18 `device_age` remains permanently restricted by Apple privacy policy. How do you safely transition the model and backfill training data without creating a train-serve mismatch?',
  },
];
