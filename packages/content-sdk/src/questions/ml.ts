import type { ServerQuestion } from '@vivavo/shared';

export const ML_QUESTIONS: ServerQuestion[] = [
  {
    id: 'ml-l1-pipeline-scaler-fit',
    domainSlug: 'ml',
    topicSlug: 'feature-leakage',
    topicName: 'Feature Engineering & Leakage',
    level: 1,
    title: 'Stopping Validation Leakage in Feature Scaling',
    prompt:
      'Your tabular churn model scores 0.91 AUC in validation but drops to 0.78 on live data. Speak the exact fix for the two blanks in this preprocessing code and explain why fitting before splitting corrupts evaluation.',
    constraints: [
      'Must work seamlessly inside k-fold cross-validation',
      'Zero test/validation statistics may leak into training transforms',
    ],
    timeLimitSec: 45,
    hint: 'Think about which split should compute the mean and standard deviation, and what scikit-learn wrapper guarantees zero fold leakage.',
    diagram: {
      kind: 'code-cloze',
      title: 'train/preprocess.py — Scaling Before Split',
      language: 'python',
      lines: [
        { lineNo: 1, code: '# BUGGY: X_scaled = StandardScaler().fit_transform(X)', highlight: 'bug' },
        { lineNo: 2, code: 'X_train, X_val, y_train, y_val = train_test_split(X, y, test_size=0.2)', highlight: 'normal' },
        { lineNo: 3, code: 'pipe = ___1___([("scaler", StandardScaler()), ("clf", LogisticRegression())])', highlight: 'blank' },
        { lineNo: 4, code: 'pipe.___2___(X_train, y_train)', highlight: 'blank' },
        { lineNo: 5, code: 'val_probs = pipe.predict_proba(X_val)[:, 1]', highlight: 'focus' },
      ],
      blanks: [
        { id: 'blank-1', placeholder: '___1___', label: 'Leakage-safe sklearn wrapper' },
        { id: 'blank-2', placeholder: '___2___', label: 'Method invoked only on training fold' },
      ],
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'ml-l1-c1',
          label: 'Wrap preprocessing and estimator in a Pipeline and call fit only on training data',
          weight: 45,
          requiredSpecificity: 'Specify `Pipeline` (or `make_pipeline`) for blank 1 and `fit` on `(X_train, y_train)` for blank 2 so `predict_proba(X_val)` only calls `transform`.',
          expectedConcepts: ['Pipeline', 'make_pipeline', 'fit', 'transform only', 'X_train'],
        },
        {
          id: 'ml-l1-c2',
          label: 'Explain distribution/data leakage from computing global mean and variance across val/test',
          weight: 40,
          requiredSpecificity: 'Explain that calling `fit_transform(X)` before splitting leaks validation/test mean and standard deviation into training, producing optimistically biased validation metrics.',
          expectedConcepts: ['data leakage', 'mean and variance', 'standard deviation', 'optimistic', 'validation statistics', 'train_test_split'],
        },
      ],
      depthBonuses: [
        {
          id: 'ml-l1-b1',
          label: 'Connect Pipeline to per-fold refitting in cross_val_score and ColumnTransformer / target encoding',
          weight: 15,
          requiredSpecificity: 'Explain that passing the `Pipeline` into `cross_val_score` refits the scaler/imputer/target encoder independently inside every CV fold, which matters even more for high-cardinality target encoding or imputation.',
          expectedConcepts: ['cross_val_score', 'every fold', 'ColumnTransformer', 'target encoding', 'imputer'],
        },
      ],
      redFlags: [
        {
          id: 'ml-l1-rf1',
          label: 'Recommends calling fit_transform independently on X_val or X_test',
          triggerPatterns: [
            'call fit_transform on X_val separately',
            'fit a second scaler on the test set',
            'scaling before split does not leak labels so it is fine',
          ],
          penalty: -35,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['normalize everything cleanly', 'add regularization', 'just get more data'],
    },
    modelAnswer: {
      summary:
        'Use `Pipeline` and call `fit` strictly on `X_train` so validation and test rows are transformed using training-only statistics without data leakage.',
      fullAnswer:
        'Fill blank 1 with `Pipeline` and blank 2 with `fit`. Calling `StandardScaler().fit_transform(X)` before `train_test_split` causes data leakage because the validation set\'s mean and standard deviation contaminate the training features, inflating offline AUC. By wrapping the scaler and classifier in a `Pipeline` and calling `pipe.fit(X_train, y_train)`, `predict_proba(X_val)` runs only `transform` using training parameters. Even better, passing that `Pipeline` (along with a `ColumnTransformer` for imputers or target encoders) directly into `cross_val_score` guarantees every cross-validation fold refits all preprocessing steps from scratch.',
      keyElements: [
        {
          id: 'ml-l1-k1',
          phrase: 'validation set\'s mean and standard deviation contaminate the training features',
          category: 'mechanism',
          explanation: 'Names the exact statistical information leaked across the split.',
        },
        {
          id: 'ml-l1-k2',
          phrase: 'wrapping the scaler and classifier in a `Pipeline`',
          category: 'concept',
          explanation: 'Standard production safeguard preventing training-serving and CV leakage.',
        },
        {
          id: 'ml-l1-k3',
          phrase: 'runs only `transform` using training parameters',
          category: 'mechanism',
          explanation: 'Contrasts cleanly with the red-flag mistake of refitting on validation data.',
        },
        {
          id: 'ml-l1-k4',
          phrase: 'every cross-validation fold refits all preprocessing steps',
          category: 'tradeoff',
          explanation: 'Highlights why Pipelines are essential when extending to imputers and target encoders.',
        },
      ],
    },
  },
  {
    id: 'ml-l2-roc-pr-fraud-trap',
    domainSlug: 'ml',
    topicSlug: 'imbalanced-calibration',
    topicName: 'Imbalanced Data & Calibration',
    level: 2,
    title: '0.99 ROC-AUC Fraud Model Blocking Legitimate Customers',
    prompt:
      'Your card-fraud classifier (0.05% positive prevalence) ships with 0.991 ROC-AUC after 10x negative downsampling, yet ops gets flooded with false declines and only 18% of flagged transactions are actual fraud. Diagnose why ROC-AUC misled the team and specify the exact metric and calibration fixes.',
    constraints: [
      'True fraud base rate: 0.05% (5 in 10,000 transactions)',
      'Ops team can review at most 0.5% of daily transaction volume',
    ],
    timeLimitSec: 60,
    hint: 'Look at the denominator of False Positive Rate when 99.95% of transactions are legitimate, and check what downsampling does to predicted probabilities.',
    diagram: {
      kind: 'metric-chart',
      title: 'Fraud Classifier Evaluation — 0.05% Base Rate',
      chartType: 'bar',
      xLabel: 'Evaluation Metric',
      yLabel: 'Score (0 - 1.0)',
      series: [
        {
          name: 'Reported Value',
          color: '#10B981',
          points: [
            { x: 'ROC-AUC', y: 0.991 },
            { x: 'PR-AUC', y: 0.18, anomaly: true },
            { x: 'Precision@0.5% Vol', y: 0.14, anomaly: true },
            { x: 'Calibration (1-ECE)', y: 0.52, anomaly: true },
          ],
        },
      ],
      callout: '1% False Positive Rate at 0.05% fraud prevalence produces ~20 false declines per 1 caught fraudster.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'ml-l2-c1',
          label: 'Explain why ROC-AUC is inflated under extreme class imbalance',
          weight: 35,
          requiredSpecificity: 'Explain that FPR = FP / (FP + TN) has a massive True Negative denominator at 0.05% prevalence, so a tiny 1% FPR still generates ~20x more false positives than true fraud cases.',
          expectedConcepts: ['FPR', 'True Negatives', 'TN denominator', 'class imbalance', 'false positives', 'base rate'],
        },
        {
          id: 'ml-l2-c2',
          label: 'Switch primary evaluation to PR-AUC / Precision@K / cost-weighted threshold',
          weight: 30,
          requiredSpecificity: 'Use PR-AUC (Average Precision), Recall@Precision or Precision@0.5% alert volume, and optimize the operating threshold using asymmetric business cost (chargeback vs false-decline friction).',
          expectedConcepts: ['PR-AUC', 'Average Precision', 'Precision@K', 'Precision@0.5%', 'operating threshold', 'cost matrix'],
        },
        {
          id: 'ml-l2-c3',
          label: 'Correct probability shift from negative downsampling via prior recalibration',
          weight: 20,
          requiredSpecificity: 'Explain that 10x negative downsampling inflates raw predicted probabilities, requiring analytical log-odds prior correction or post-hoc calibration (Platt scaling / Isotonic regression) on an un-downsampled validation set.',
          expectedConcepts: ['downsampling', 'prior correction', 'log-odds', 'Platt scaling', 'isotonic', 'calibration', 'un-downsampled'],
        },
      ],
      depthBonuses: [
        {
          id: 'ml-l2-b1',
          label: 'Provide the Bayes / log-odds recalibration formula or dollar-weighted Recall',
          weight: 15,
          requiredSpecificity: 'State the analytical odds adjustment `p_true = p / (p + (1-p)/w)` (or shifting logit by `log(sampling_rate)`) or optimize Dollar-Recall@0.5% volume rather than unweighted transaction count.',
          expectedConcepts: ['log(w)', 'logit shift', 'Bayes', 'Dollar-Recall', 'transaction amount', 'expected loss'],
        },
      ],
      redFlags: [
        {
          id: 'ml-l2-rf1',
          label: 'Suggests using Accuracy or SMOTE on the test set to fix the metric',
          triggerPatterns: [
            'use accuracy instead of ROC-AUC',
            'apply SMOTE to the validation and test sets',
            '0.99 ROC-AUC means the model is already accurate',
          ],
          penalty: -35,
          hardScoreCap: 40,
        },
      ],
      buzzwordTraps: ['just use XGBoost', 'balance the test set', 'tune hyperparameters randomly'],
    },
    modelAnswer: {
      summary:
        'At 0.05% prevalence, ROC-AUC hides massive false-positive volume in its True Negative denominator; evaluate with PR-AUC and Precision@0.5% review volume, and recalibrate downsampled probabilities back to the true prior.',
      fullAnswer:
        'ROC-AUC is misleading at 0.05% fraud prevalence because False Positive Rate divides by FP + TN, and the massive True Negative denominator makes even a 1% FPR look stellar while producing 20 false declines for every real fraudster. Switch model selection to PR-AUC (Average Precision) and directly optimize Recall and Precision at the exact 0.5% ops review capacity using a cost-weighted operating threshold. In addition, 10x negative downsampling distorts predicted probabilities upward, so recalibrate outputs on an un-downsampled validation set via analytical log-odds prior correction (shifting the logit by `log(sampling_rate)`) or Platt/Isotonic calibration, and weight recall by dollar exposure rather than raw transaction count.',
      keyElements: [
        {
          id: 'ml-l2-k1',
          phrase: 'massive True Negative denominator',
          category: 'mechanism',
          explanation: 'Pinpoints the exact algebraic reason ROC-AUC breaks under extreme class imbalance.',
        },
        {
          id: 'ml-l2-k2',
          phrase: 'PR-AUC (Average Precision)',
          category: 'metric',
          explanation: 'Focuses strictly on positive-class precision and recall without TN dilution.',
        },
        {
          id: 'ml-l2-k3',
          phrase: 'analytical log-odds prior correction',
          category: 'mechanism',
          explanation: 'Restores calibrated probabilities after training-time negative downsampling.',
        },
        {
          id: 'ml-l2-k4',
          phrase: 'weight recall by dollar exposure',
          category: 'tradeoff',
          explanation: 'Aligns fraud review capacity with actual financial loss prevention.',
        },
      ],
    },
  },
  {
    id: 'ml-l3-point-in-time-features',
    domainSlug: 'ml',
    topicSlug: 'feature-leakage',
    topicName: 'Feature Engineering & Leakage',
    level: 3,
    title: 'Point-in-Time Correctness for 80M-Event Churn Backfill',
    prompt:
      'You are building a 14-day subscription churn model from 80M historical user events, where churn labels mature 14 days after each prediction timestamp. A naive SQL join gave 0.96 offline AUC that collapsed to 0.61 in prod. Design a point-in-time correct training and serving pipeline.',
    constraints: [
      '80M historical user events across 2 years',
      'Labels arrive 14 days after prediction timestamp',
      'Online serving latency budget: <50ms P99 with offline-online parity',
    ],
    timeLimitSec: 90,
    hint: 'Trace how a standard `JOIN ON user_id` pulls future updates into past training rows, and think about `ASOF JOIN`, temporal splits, and label maturity windows.',
    diagram: {
      kind: 'pipeline-flow',
      title: 'Churn Training Backfill — Temporal Leakage Points',
      stages: [
        { id: 's1', label: 'Entity Spine', detail: '(user_id, prediction_ts, label_14d)', status: 'normal' },
        { id: 's2', label: 'Naive SQL Join', detail: 'JOIN user_features ON user_id (reads latest state!)', status: 'bug' },
        { id: 's3', label: 'Random 80/20 Split', detail: 'Mixes future & past timestamps', status: 'bug' },
        { id: 's4', label: 'Online Inference', detail: 'Computes real-time rolling 7d counts (<50ms)', status: 'bottleneck' },
      ],
      annotation: 'Stage 2 pulls post-cancellation support tickets and zero-usage weeks into T0 features.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'ml-l3-c1',
          label: 'Use point-in-time ASOF join bounded strictly by event_ts <= prediction_ts',
          weight: 35,
          requiredSpecificity: 'Replace the naive join with a point-in-time (`ASOF JOIN` / backward time-travel join) over an immutable event/feature changelog enforcing `feature_event_ts <= prediction_ts` (plus accounting for ingestion delay/watermark).',
          expectedConcepts: ['ASOF JOIN', 'point-in-time', 'event_ts <= prediction_ts', 'time-travel', 'temporal leakage', 'watermark'],
        },
        {
          id: 'ml-l3-c2',
          label: 'Enforce out-of-time validation split with a 14-day embargo / maturity gap',
          weight: 25,
          requiredSpecificity: 'Replace random splitting with chronological train/val/test splits separated by at least the 14-day label maturity window (embargo/purge gap) and drop immature recent rows whose 14-day window has not closed.',
          expectedConcepts: ['chronological split', 'out-of-time', 'temporal split', '14-day gap', 'embargo', 'label maturity'],
        },
        {
          id: 'ml-l3-c3',
          label: 'Guarantee offline-online feature parity within <50ms serving budget',
          weight: 25,
          requiredSpecificity: 'Use a shared feature definition (feature store like Feast/Tecton or inference-time feature logging) writing precomputed rolling aggregates to a low-latency online store (Redis/DynamoDB) so training and serving compute identical logic.',
          expectedConcepts: ['feature store', 'training-serving skew', 'inference logging', 'Redis', 'shared definition', 'precomputed'],
        },
      ],
      depthBonuses: [
        {
          id: 'ml-l3-b1',
          label: 'Distinguish event_timestamp vs ingestion/availability_timestamp for late-arriving data',
          weight: 15,
          requiredSpecificity: 'Explain filtering by `available_at_ts <= prediction_ts` (not just `event_ts`) when billing or mobile events arrive hours late, otherwise offline training sees data that online serving did not yet have.',
          expectedConcepts: ['ingestion timestamp', 'available_at', 'late-arriving', 'bitemporal', 'processing time'],
        },
      ],
      redFlags: [
        {
          id: 'ml-l3-rf1',
          label: 'Defends random K-fold CV on time-series churn or joins against mutable current-state tables',
          triggerPatterns: [
            'random k-fold cross validation is fine for churn',
            'join on the current user table and filter by signup date',
            'include the last 3 days as non-churned negatives',
          ],
          penalty: -30,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['use a better neural network', 'add dropout to fix leakage', 'clean the data'],
    },
    modelAnswer: {
      summary:
        'Eliminate temporal leakage with a point-in-time `ASOF JOIN` against append-only logs, chronological splits with a 14-day embargo gap, and shared offline-online feature materialization.',
      fullAnswer:
        'The 0.96 offline AUC came from temporal leakage: joining on `user_id` against a mutable user table reads post-churn state back into T0, and a random split leaks future behavior across folds. First, construct an entity spine of `(user_id, prediction_ts, label)` excluding the most recent 14 days whose labels have not matured, and perform a point-in-time `ASOF JOIN` against append-only feature logs enforcing `feature_ts <= prediction_ts`—ideally using bitemporal `available_at_ts` so late-arriving billing events are never seen earlier offline than online. Second, use chronological out-of-time train/val/test splits with a 14-day embargo gap between train and validation. Third, eliminate training-serving skew by sharing one declarative feature pipeline that materializes rolling aggregates to Redis for <50ms online lookups and logs served feature vectors for future retraining.',
      keyElements: [
        {
          id: 'ml-l3-k1',
          phrase: 'point-in-time `ASOF JOIN` against append-only feature logs',
          category: 'mechanism',
          explanation: 'Prevents future attributes from contaminating historical prediction snapshots.',
        },
        {
          id: 'ml-l3-k2',
          phrase: 'bitemporal `available_at_ts`',
          category: 'tradeoff',
          explanation: 'Accounts for real-world late-arriving data between event time and system visibility.',
        },
        {
          id: 'ml-l3-k3',
          phrase: 'chronological out-of-time train/val/test splits with a 14-day embargo gap',
          category: 'mechanism',
          explanation: 'Prevents overlapping label horizons from leaking across train and validation.',
        },
        {
          id: 'ml-l3-k4',
          phrase: 'logs served feature vectors',
          category: 'concept',
          explanation: 'Creates gold-standard parity between online serving and future training datasets.',
        },
      ],
    },
  },
  {
    id: 'ml-l4-two-tower-recsys-staleness',
    domainSlug: 'ml',
    topicSlug: 'ranking-recsys',
    topicName: 'Ranking & Recommendations',
    level: 4,
    title: 'Two-Tower Retrieval & GBDT Ranking Architecture Critique',
    prompt:
      'Your home-feed recommender runs a Two-Tower retrieval stage followed by a 420-feature GBDT ranker. Newly uploaded videos get near-zero impressions for hours, and end-to-end P99 latency breached 280ms (SLA: 120ms). Inspect the node telemetry, expose the architectural bottlenecks, and redesign the funnel.',
    constraints: [
      'End-to-end serving SLA: <120ms P99 at 6,000 QPS',
      '4,200 new catalog items ingested every hour requiring <5 min time-to-serve',
      'Must preserve ranking NDCG@20 within 0.5% of current offline peak',
    ],
    timeLimitSec: 120,
    hint: 'Tap each node to compare the HNSW rebuild interval, the 38% feature-store cache miss rate, and the 420-feature GBDT scoring 1,000 candidates directly.',
    diagram: {
      kind: 'architecture-graph',
      title: 'Two-Tower + GBDT Feed Serving — Live Telemetry',
      nodes: [
        {
          id: 'user-tower',
          label: 'User Tower',
          sublabel: 'Real-time Encoder',
          type: 'model',
          x: 12,
          y: 45,
          status: 'healthy',
          telemetry: {
            'P99 Latency': '14 ms',
            'Embedding Dim': '128d FP16',
            'QPS': '6,000',
          },
        },
        {
          id: 'ann-index',
          label: 'HNSW ANN Index',
          sublabel: 'Batch-Rebuilt',
          type: 'db',
          x: 38,
          y: 25,
          status: 'critical',
          telemetry: {
            'Last Rebuild': '18 hours ago',
            'Recall@1000': '71% (fresh items: 4%)',
            'Candidates Out': '1,000 items',
            'P99 Latency': '18 ms',
          },
        },
        {
          id: 'catalog',
          label: 'Item Catalog',
          sublabel: 'Streaming Uploads',
          type: 'queue',
          x: 38,
          y: 78,
          status: 'warning',
          telemetry: {
            'New Items / hr': '4,200',
            'Index Lag': '18 hours',
          },
        },
        {
          id: 'feature-store',
          label: 'Online Feature Store',
          sublabel: 'Redis + DB Fallback',
          type: 'cache',
          x: 64,
          y: 75,
          status: 'critical',
          telemetry: {
            'Cache Miss Rate': '38%',
            'Features / Item': '420',
            'Batch Fetch P99': '88 ms',
          },
        },
        {
          id: 'ranker',
          label: 'GBDT Heavy Ranker',
          sublabel: '1,000 items x 420 feats',
          type: 'model',
          x: 82,
          y: 35,
          status: 'critical',
          telemetry: {
            'P99 Latency': '165 ms',
            'End-to-End P99': '285 ms (SLA 120ms)',
            'CPU Util': '92%',
          },
        },
      ],
      edges: [
        { from: 'user-tower', to: 'ann-index', label: '128d query', style: 'solid' },
        { from: 'catalog', to: 'ann-index', label: '18h batch sync', style: 'critical' },
        { from: 'ann-index', to: 'ranker', label: '1,000 candidates', style: 'critical' },
        { from: 'feature-store', to: 'ranker', label: '420k lookups/req', style: 'critical' },
      ],
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'ml-l4-c1',
          label: 'Fix 18-hour HNSW staleness with streaming ANN upserts or a dedicated fresh-item retrieval lane',
          weight: 30,
          requiredSpecificity: 'Identify the 18-hour batch ANN rebuild as the cause of 4% fresh-item recall, and add streaming item-tower embedding + incremental ANN upsert (or a separate real-time fresh-content candidate generator merged before ranking).',
          expectedConcepts: ['18 hours', 'streaming upsert', 'fresh-item lane', 'incremental index', 'cold-start', 'item tower'],
        },
        {
          id: 'ml-l4-c2',
          label: 'Introduce a lightweight pre-ranker stage to narrow 1,000 candidates before the 420-feature GBDT',
          weight: 30,
          requiredSpecificity: 'Add a fast L1 pre-ranker (e.g., dot-product/small MLP/pruned GBDT using ~20-40 cached features) to cut 1,000 candidates down to ~100-150 before invoking the heavy 420-feature ranker, slashing both feature fetch and inference latency.',
          expectedConcepts: ['pre-ranker', 'L1 ranker', 'multi-stage funnel', '1000 to 100', 'pruned features', 'feature selection'],
        },
        {
          id: 'ml-l4-c3',
          label: 'Eliminate the 38% feature-store cache miss bottleneck via pipelined reads and feature pruning',
          weight: 25,
          requiredSpecificity: 'Fix the 88ms P99 feature fetch by reducing 420 features (pruning low-importance/expensive DB-backed features), warming/sizing Redis for active catalog items, pipelining/batching multi-get calls, and using bounded timeouts with default fallbacks instead of synchronous DB fallback.',
          expectedConcepts: ['38% cache miss', 'feature pruning', 'MGET', 'pipelined', 'warm cache', 'fallback', 'DB fallback'],
        },
      ],
      depthBonuses: [
        {
          id: 'ml-l4-b1',
          label: 'Address fresh-item cold-start exploration and feature-store serialization/embedding quantization',
          weight: 15,
          requiredSpecificity: 'Mention boosting/exploring cold-start items (Thompson sampling / content-based item-tower embeddings without ID memorization) or compacting online features (Protobuf/FlatBuffers + INT8/PQ vector compression) to keep Redis hit rate >98%.',
          expectedConcepts: ['Thompson sampling', 'exploration', 'content features', 'ID memorization', 'Product Quantization', 'INT8', 'FlatBuffers'],
        },
      ],
      redFlags: [
        {
          id: 'ml-l4-rf1',
          label: 'Suggests removing the ANN index and scoring the entire catalog with GBDT, or ignoring the 18h rebuild',
          triggerPatterns: [
            'run the GBDT over the whole catalog',
            'rebuild HNSW once a day is fine',
            'just fetch features synchronously from Postgres',
          ],
          penalty: -30,
          hardScoreCap: 50,
        },
      ],
      buzzwordTraps: ['use Transformers for everything', 'just add more GPUs without fixing funnel', 'switch to GraphQL'],
    },
    modelAnswer: {
      summary:
        'Fix fresh-item starvation with streaming item-tower embedding + a real-time fresh-item retrieval lane, and slash 285ms P99 below 120ms by inserting a lightweight pre-ranker (1,000 -> 100 items) and eliminating the 38% Redis cache miss fallback.',
      fullAnswer:
        'The telemetry exposes three compounding bottlenecks. First, the HNSW ANN index is rebuilt only every 18 hours, leaving 4,200 new items per hour invisible (4% fresh-item recall); add a streaming item-tower pipeline that incrementally upserts new content-based embeddings into the ANN index within 2 minutes plus a dedicated fresh-item retrieval lane with cold-start exploration (e.g., Thompson sampling). Second, running a 420-feature GBDT over all 1,000 candidates pegs CPU at 92% and takes 165ms; insert a lightweight pre-ranker using ~30 hot features to narrow 1,000 candidates down to 100 before the heavy ranker. Third, fetching 420 features across 1,000 items triggers a 38% Redis cache miss rate falling back synchronously to the database (88ms P99); prune low-gain features, size and pre-warm Redis on item ingestion, batch reads with pipelined MGET, and replace synchronous DB fallbacks with fast timeout defaults.',
      keyElements: [
        {
          id: 'ml-l4-k1',
          phrase: 'streaming item-tower pipeline that incrementally upserts',
          category: 'mechanism',
          explanation: 'Closes the 18-hour catalog staleness window down to under 5 minutes.',
        },
        {
          id: 'ml-l4-k2',
          phrase: 'lightweight pre-ranker using ~30 hot features to narrow 1,000 candidates down to 100',
          category: 'tradeoff',
          explanation: 'Cuts heavy GBDT compute and feature-store payload by ~10x with negligible NDCG loss.',
        },
        {
          id: 'ml-l4-k3',
          phrase: '38% Redis cache miss rate falling back synchronously to the database',
          category: 'metric',
          explanation: 'Isolates the hidden 88ms tail-latency multiplier in the feature store.',
        },
        {
          id: 'ml-l4-k4',
          phrase: 'cold-start exploration (e.g., Thompson sampling)',
          category: 'concept',
          explanation: 'Ensures newly indexed items gather interaction labels rather than starving in ranking.',
        },
      ],
    },
    followUpPrompt:
      'If you introduce a pre-ranker distilled from the heavy GBDT ranker, what training label and sampling bias pitfall occurs when training it only on items shown to users?',
  },
  {
    id: 'ml-l5-feedback-loop-collapse',
    domainSlug: 'ml',
    topicSlug: 'serving-drift',
    topicName: 'Production ML & Distribution Shift',
    level: 5,
    title: 'War-Room: Self-Reinforcing Feedback Loop Collapse After Auto-Retraining',
    prompt:
      'Six weeks after launching automated weekly retraining on your marketplace ranking/conversion model, offline AUC looks steady and predicted conversion stays flat at 0.42, yet actual marketplace GMV dropped 19% and Expected Calibration Error (ECE) tripled on mid-tier inventory. Diagnose the failure mode and architect the recovery + permanent counterfactual training loop.',
    constraints: [
      'Weekly retraining ingests only logged impression-click-purchase events',
      '14-day purchase attribution window on big-ticket mid-tier items',
      'Must recover GMV without taking the recommender offline',
    ],
    timeLimitSec: 150,
    hint: 'Examine what happens when a model only retrains on the items it chose to display, and notice the 14-day attribution lag colliding with a 7-day retraining window.',
    diagram: {
      kind: 'metric-chart',
      title: '6-Week Auto-Retraining Divergence — Predicted vs Actual Conversion',
      chartType: 'line',
      xLabel: 'Weeks Post Auto-Retrain Launch',
      yLabel: 'Rate / Normalized GMV',
      series: [
        {
          name: 'Predicted Conv (Logged)',
          color: '#06B6D4',
          points: [
            { x: 'W1', y: 0.41 },
            { x: 'W2', y: 0.42 },
            { x: 'W3', y: 0.42 },
            { x: 'W4', y: 0.43 },
            { x: 'W5', y: 0.42 },
            { x: 'W6', y: 0.42 },
          ],
        },
        {
          name: 'Actual Mid-Tier Conv',
          color: '#EF4444',
          points: [
            { x: 'W1', y: 0.39 },
            { x: 'W2', y: 0.35 },
            { x: 'W3', y: 0.30, anomaly: true },
            { x: 'W4', y: 0.25, anomaly: true },
            { x: 'W5', y: 0.21, anomaly: true },
            { x: 'W6', y: 0.18, anomaly: true },
          ],
        },
        {
          name: 'Mid-Tier Impression Share',
          color: '#F59E0B',
          points: [
            { x: 'W1', y: 0.45 },
            { x: 'W2', y: 0.37 },
            { x: 'W3', y: 0.28, anomaly: true },
            { x: 'W4', y: 0.20, anomaly: true },
            { x: 'W5', y: 0.14, anomaly: true },
            { x: 'W6', y: 0.09, anomaly: true },
          ],
        },
      ],
      callout: 'Weekly retraining on censored logged data + unmatured 14d labels created a collapse spiral.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'ml-l5-c1',
          label: 'Diagnose selection bias / closed feedback loop and delayed-label censoring',
          weight: 30,
          requiredSpecificity: 'Explain both mechanisms: (1) closed feedback loop / selection bias where the model stops exposing mid-tier items so they accumulate zero/biased observations and get pushed lower each week, and (2) 7-day retraining ingesting unmatured 14-day attribution labels (false negatives on slower-converting mid-tier items).',
          expectedConcepts: ['feedback loop', 'selection bias', 'delayed attribution', '14-day', 'right-censored', 'false negatives', 'impression share'],
        },
        {
          id: 'ml-l5-c2',
          label: 'Introduce logged randomized exploration and counterfactual debiasing (IPS / Doubly Robust)',
          weight: 30,
          requiredSpecificity: 'Break the feedback loop by allocating a small randomized/epsilon-greedy or Thompson-sampling exploration slice (e.g., 2-5%) that logs exact serving propensities `p(a|x)`, and train/evaluate with clipped Inverse Propensity Scoring (IPS) or Doubly Robust estimators.',
          expectedConcepts: ['exploration', 'propensity', 'IPS', 'Inverse Propensity Scoring', 'Doubly Robust', 'counterfactual', 'epsilon-greedy'],
        },
        {
          id: 'ml-l5-c3',
          label: 'Stabilize immediately via rollback + persistent holdout and add calibration/maturity promotion gates',
          weight: 25,
          requiredSpecificity: 'Halt automated promotion, roll back to the pre-spiral baseline checkpoint, enforce a 14-day label maturity cutoff (or delayed-feedback survival weighting), maintain a long-term holdout control slice, and block model promotion on slice-level ECE calibration and online GMV guardrails.',
          expectedConcepts: ['rollback', 'halt auto-retraining', 'maturity cutoff', 'long-term holdout', 'slice ECE', 'promotion gate', 'calibration gate'],
        },
      ],
      depthBonuses: [
        {
          id: 'ml-l5-b1',
          label: 'Mention Self-Normalized IPS (SNIPS) / clipping variance trade-off or survival-model delayed-feedback correction',
          weight: 15,
          requiredSpecificity: 'Note clipping propensities / using Self-Normalized IPS (SNIPS) to prevent extreme variance when propensities are tiny, or modeling conversion delay distribution (Chapelle delayed-feedback model) to include recent data without false-negative bias.',
          expectedConcepts: ['SNIPS', 'propensity clipping', 'variance', 'Chapelle', 'delayed feedback model', 'survival'],
        },
      ],
      redFlags: [
        {
          id: 'ml-l5-rf1',
          label: 'Recommends retraining even more frequently (daily) on the same logged data to fix drift',
          triggerPatterns: [
            'retrain daily instead of weekly on the same logs',
            'predicted conversion is 0.42 so the model is fine',
            'drop mid-tier items since they convert less',
          ],
          penalty: -35,
          hardScoreCap: 40,
        },
      ],
      buzzwordTraps: ['switch to deep learning', 'use AutoML', 'monitor only global AUC'],
    },
    modelAnswer: {
      summary:
        'Weekly retraining on unmatured 14-day labels plus zero-exploration logged impressions created a self-reinforcing selection-bias spiral; freeze auto-promotion, roll back, enforce label maturity + slice ECE gates, and inject propensity-logged exploration trained with clipped IPS/Doubly Robust weighting.',
      fullAnswer:
        'This is a textbook closed feedback loop compounded by right-censored delayed labels. Mid-tier items take up to 14 days to convert, so weekly retraining treated recent unmatured impressions as negative labels, lowering mid-tier scores; lower scores shrank mid-tier impression share from 45% to 9%, starving those items of positive observations each cycle while global offline AUC looked artificially healthy on biased logged data. Immediately freeze automated retraining and roll back to the pre-W1 checkpoint to stop the GMV bleed. Next, fix the training window by enforcing a 14-day label maturity cutoff (or applying a Chapelle delayed-feedback survival model) and maintain a persistent 2–5% randomized exploration slice that logs exact serving propensities. Retrain and evaluate offline using clipped Inverse Propensity Scoring (or Self-Normalized IPS / Doubly Robust estimators) to debias exposure, and gate every future promotion on a long-term holdout and slice-level ECE calibration checks across inventory tiers.',
      keyElements: [
        {
          id: 'ml-l5-k1',
          phrase: 'closed feedback loop compounded by right-censored delayed labels',
          category: 'mechanism',
          explanation: 'Names both compounding root causes behind the 6-week collapse.',
        },
        {
          id: 'ml-l5-k2',
          phrase: '14-day label maturity cutoff',
          category: 'mechanism',
          explanation: 'Stops recent unmatured big-ticket interactions from turning into false negatives.',
        },
        {
          id: 'ml-l5-k3',
          phrase: 'clipped Inverse Propensity Scoring (or Self-Normalized IPS / Doubly Robust estimators)',
          category: 'concept',
          explanation: 'Corrects logged selection bias while controlling importance-weight variance.',
        },
        {
          id: 'ml-l5-k4',
          phrase: 'slice-level ECE calibration checks across inventory tiers',
          category: 'metric',
          explanation: 'Catches localized miscalibration that global AUC and mean predicted conversion mask.',
        },
      ],
    },
    followUpPrompt:
      'Your product VP resists giving 3% of top-slot impressions to randomized exploration because it hurts short-term revenue. How do you design a lower-regret exploration policy that still guarantees unbiased propensity logging?',
  },
];
