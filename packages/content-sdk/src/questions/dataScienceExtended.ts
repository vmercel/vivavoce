import type { ServerQuestion } from '@vivavo/shared';

export const DATA_SCIENCE_EXTENDED_QUESTIONS: ServerQuestion[] = [
  {
    id: 'ds-l1-sql-window-dedup',
    domainSlug: 'data-science',
    topicSlug: 'sql-analytics',
    topicName: 'Analytical SQL & Data Quality',
    level: 1,
    title: 'Deduplicating Retried Payment Webhooks in Revenue Attribution SQL',
    prompt:
      'At-least-once Stripe webhook retries caused yesterday\'s dashboard revenue to over-report by 14%. Inspect this warehouse SQL pipeline log and speak the exact window function clause missing from the blank line to keep only the latest event per `order_id`.',
    constraints: [
      'Must preserve the latest status update per `order_id` deterministically',
      'Cannot use `SELECT DISTINCT` because `event_ts` and `webhook_id` differ across retries',
    ],
    timeLimitSec: 45,
    hint: 'Use a window function partitioned by `order_id` and ordered by `event_ts DESC` (with a deterministic tie-breaker), then filter `rn = 1`.',
    diagram: {
      kind: 'terminal-log',
      title: 'dbt run --select fct_orders_daily — Duplicate Webhook Audit',
      command: 'dbt test --select fct_orders_daily && head -n 6 models/fct_orders.sql',
      environment: 'snowflake-analytics-prod',
      lines: [
        { ts: '06:01:12', level: 'error', text: 'FAIL unique_fct_orders_daily_order_id (got 18,412 duplicate order_ids | +14.2% GMV inflation)' },
        { level: 'info', text: 'WITH ranked_events AS (' },
        { level: 'info', text: '  SELECT order_id, amount_usd, status, event_ts,' },
        { level: 'blank', text: '         ___1___ AS rn' },
        { level: 'info', text: '  FROM raw.payment_webhooks' },
        { level: 'highlight', text: ') SELECT * FROM ranked_events WHERE rn = 1 AND status = \'captured\';' },
      ],
      callout: 'Webhook retries emit distinct `webhook_id` and `event_ts` values for the same `order_id`, breaking naive `SELECT DISTINCT`.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'ds-ext-l1-c1',
          label: 'Use `ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY event_ts DESC)`',
          weight: 45,
          requiredSpecificity: 'Specify `ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY event_ts DESC)` (or Snowflake `QUALIFY ROW_NUMBER() ... = 1`) to select exactly one latest row per `order_id`.',
          expectedConcepts: ['ROW_NUMBER()', 'PARTITION BY order_id', 'ORDER BY event_ts DESC', 'QUALIFY', 'window function'],
        },
        {
          id: 'ds-ext-l1-c2',
          label: 'Explain why `ROW_NUMBER()` is required over `RANK()`/`DENSE_RANK()` or `SELECT DISTINCT`',
          weight: 40,
          requiredSpecificity: 'Explain that `SELECT DISTINCT` fails because timestamps/webhook IDs differ across retries, and `RANK()`/`DENSE_RANK()` still emits duplicates when two retries share the exact same `event_ts` unless `ROW_NUMBER()` with a tie-breaker is used.',
          expectedConcepts: ['RANK', 'ties', 'SELECT DISTINCT', 'tie-breaker', 'deterministic', 'webhook_id'],
        },
      ],
      depthBonuses: [
        {
          id: 'ds-ext-l1-b1',
          label: 'Add secondary tie-breaker (`webhook_id DESC`) and check incremental watermark lookback for late retries',
          weight: 15,
          requiredSpecificity: 'Include a deterministic tie-breaker like `ORDER BY event_ts DESC, webhook_id DESC`, and note that incremental dbt models need a lookback window + `MERGE` on `order_id` so retries arriving across midnight don\'t duplicate rows.',
          expectedConcepts: ['webhook_id DESC', 'tie-breaker', 'incremental', 'MERGE', 'lookback window', 'late retries'],
        },
      ],
      redFlags: [
        {
          id: 'ds-ext-l1-rf1',
          label: 'Uses `GROUP BY order_id` with `SUM(amount_usd)` or `SELECT DISTINCT` on all columns',
          triggerPatterns: [
            'just add SELECT DISTINCT on all columns',
            'use SUM(amount_usd) GROUP BY order_id to deduplicate',
            'use RANK() without worrying about ties',
          ],
          penalty: -30,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['fix it in the BI tool', 'just trust Stripe webhooks', 'add an index'],
    },
    modelAnswer: {
      summary:
        'Fill the blank with `ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY event_ts DESC, webhook_id DESC)` so exactly one latest event survives per order even when retry timestamps tie.',
      fullAnswer:
        'Fill blank 1 with `ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY event_ts DESC, webhook_id DESC)`. `SELECT DISTINCT` cannot deduplicate at-least-once webhook retries because each retry has a different `webhook_id` and `event_ts`, and `RANK()` or `DENSE_RANK()` would still leak duplicate rows whenever two retries land on the same millisecond. Adding `webhook_id DESC` as a deterministic tie-breaker guarantees reproducible `rn = 1` selection (or using Snowflake\'s `QUALIFY ROW_NUMBER() ... = 1`). In an incremental dbt table, also apply a lookback window with `MERGE` keyed on `order_id` so late retries crossing a daily partition boundary never double-count revenue.',
      keyElements: [
        {
          id: 'ds-ext-l1-k1',
          phrase: '`ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY event_ts DESC, webhook_id DESC)`',
          category: 'mechanism',
          explanation: 'Exact SQL deduplication clause with a deterministic tie-breaker.',
        },
        {
          id: 'ds-ext-l1-k2',
          phrase: '`RANK()` or `DENSE_RANK()` would still leak duplicate rows',
          category: 'concept',
          explanation: 'Distinguishes strict 1-row-per-key semantics from tie-preserving rank functions.',
        },
        {
          id: 'ds-ext-l1-k3',
          phrase: 'lookback window with `MERGE` keyed on `order_id`',
          category: 'tradeoff',
          explanation: 'Prevents cross-day duplicate leakage in incremental warehouse runs.',
        },
      ],
    },
  },
  {
    id: 'ds-l2-postgres-explain-fanout',
    domainSlug: 'data-science',
    topicSlug: 'sql-analytics',
    topicName: 'Analytical SQL & Data Quality',
    level: 2,
    title: 'Diagnosing a 4.2x Join Fan-Out & Disk Spill in Postgres `EXPLAIN ANALYZE`',
    prompt:
      'Your experiment revenue query suddenly takes 92 seconds and reports 3.8x higher checkout revenue per user than Finance\'s ledger. Inspect this PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)` capture, diagnose BOTH the data-correctness bug and the performance bottleneck, and explain how to fix the SQL.',
    constraints: [
      'A user can appear in `exp_exposures` multiple times (one row per page view)',
      '`orders` has one row per completed purchase (`order_id`)',
      'Query must return exact user-level post-exposure revenue in under 3 seconds',
    ],
    timeLimitSec: 60,
    hint: 'Compare the input row counts of `exp_exposures` (1.0M) and `orders` (420k) against the Hash Join actual output (`rows=4,210,000`) and check `Batches: 16` + `external merge Disk`.',
    diagram: {
      kind: 'terminal-log',
      title: 'PostgreSQL 16 — EXPLAIN (ANALYZE, BUFFERS) Capture',
      command: 'psql -c "EXPLAIN (ANALYZE, BUFFERS) SELECT e.variant, SUM(o.amount) FROM exp_exposures e JOIN orders o ON e.user_id = o.user_id GROUP BY 1;"',
      environment: 'analytics-pg-replica-01 (work_mem=64MB)',
      lines: [
        { level: 'highlight', text: 'HashAggregate (actual time=88412..88414 rows=2 loops=1)' },
        { level: 'error', text: '  -> Hash Join (actual time=1420..81904 rows=4,210,000 loops=1)  Hash Cond: (e.user_id = o.user_id)' },
        { level: 'warn', text: '       Buckets: 65536  Batches: 16  Memory Usage: 65537kB  Temp Written: 108,420 blocks (847MB disk spill)' },
        { level: 'info', text: '       -> Seq Scan on exp_exposures e (actual rows=1,020,000)  [avg 4.1 exposures/user]' },
        { level: 'info', text: '       -> Hash -> Seq Scan on orders o (actual rows=420,000)   [NO timestamp filter: o.created_at >= first_exp]' },
      ],
      callout: 'Many-to-many join on user_id multiplied orders by ~4.1x (4.21M rows), spilling 847MB to disk and including pre-exposure orders.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'ds-ext-l2-c1',
          label: 'Identify the many-to-many join fan-out multiplying revenue by exposures per user',
          weight: 35,
          requiredSpecificity: 'Point to `exp_exposures` having ~4.1 rows/user joined directly to `orders` on `user_id` producing 4,210,000 joined rows—multiplying each order\'s `amount` by the number of page-view exposures.',
          expectedConcepts: ['fan-out', 'many-to-many', '4.1 exposures', '4,210,000', 'multiplied', 'double counting', 'user_id'],
        },
        {
          id: 'ds-ext-l2-c2',
          label: 'Pre-aggregate `exp_exposures` to 1 row per `user_id` (`MIN(exposed_at)`) and filter post-exposure orders',
          weight: 35,
          requiredSpecificity: 'Deduplicate `exp_exposures` in a CTE to one row per `user_id` (`MIN(exposed_at)` as `first_exposed_at`, verifying single variant), and add `o.created_at >= e.first_exposed_at` so pre-exposure orders are excluded.',
          expectedConcepts: ['MIN(exposed_at)', 'first_exposed_at', '1 row per user', 'pre-aggregate', 'o.created_at >=', 'pre-exposure'],
        },
        {
          id: 'ds-ext-l2-c3',
          label: 'Explain the 847MB hash-join disk spill (`Batches: 16`, `work_mem=64MB`) and how pre-aggregation + indexing eliminates it',
          weight: 15,
          requiredSpecificity: 'Explain that shrinking exposures to 1 row/user and pre-aggregating/filtering orders reduces the hash table to fit in `work_mem` (`Batches: 1`, zero disk spill), aided by composite indexes on `(user_id, created_at)` or partition pruning.',
          expectedConcepts: ['Batches: 16', 'work_mem', 'disk spill', '847MB', 'index', 'pre-aggregate'],
        },
      ],
      depthBonuses: [
        {
          id: 'ds-ext-l2-b1',
          label: 'Note `LEFT JOIN` to preserve zero-revenue exposed users (denominator) and flag multi-variant users',
          weight: 15,
          requiredSpecificity: 'Point out that an `INNER JOIN` drops non-purchasing exposed users (distorting revenue-per-exposed-user) so use `LEFT JOIN` with `COALESCE(rev, 0)` and audit users assigned to >1 variant (`COUNT(DISTINCT variant) > 1`).',
          expectedConcepts: ['LEFT JOIN', 'zero-revenue', 'denominator', 'COALESCE', 'multi-variant', 'COUNT(DISTINCT variant)'],
        },
      ],
      redFlags: [
        {
          id: 'ds-ext-l2-rf1',
          label: 'Only raises `work_mem` to 4GB without fixing the many-to-many join fan-out or pre-exposure attribution',
          triggerPatterns: [
            'just increase work_mem to 4GB and the query is fixed',
            'add SELECT DISTINCT on amount to fix the sum',
            'divide the final sum by 4.1 to normalize it',
          ],
          penalty: -35,
          hardScoreCap: 40,
        },
      ],
      buzzwordTraps: ['migrate to Spark immediately', 'add more CPU cores', 'run VACUUM FULL'],
    },
    modelAnswer: {
      summary:
        'Joining un-deduplicated `exp_exposures` (4.1 rows/user) directly to `orders` caused a 4.21M-row fan-out, 847MB disk spill, and pre-exposure attribution bias; deduplicate exposures to `MIN(exposed_at)` per user and `LEFT JOIN` filtered post-exposure orders.',
      fullAnswer:
        'The `EXPLAIN ANALYZE` output exposes both a severe metric bug and a memory spill. Joining `exp_exposures` (1.02M rows, ~4.1 exposures per user) directly to `orders` on `user_id` created a many-to-many join fan-out of 4,210,000 rows, multiplying every user\'s orders by their exposure count and spilling 847MB across `Batches: 16` because the hash table exceeded `work_mem=64MB`. Worse, there is no timestamp predicate, so pre-exposure orders are counted. Fix it by first collapsing `exp_exposures` in a CTE to one row per `user_id` with `MIN(exposed_at) AS first_exposed_at` (auditing any multi-variant users), then `LEFT JOIN`ing `orders` with `o.created_at >= e.first_exposed_at` (preserving zero-revenue exposed users in the denominator). Pre-aggregating to user granularity shrinks the join below `work_mem` so `Batches` drops to 1 and runtime falls under 3 seconds.',
      keyElements: [
        {
          id: 'ds-ext-l2-k1',
          phrase: 'many-to-many join fan-out of 4,210,000 rows',
          category: 'mechanism',
          explanation: 'Directly explains the 3.8x revenue inflation compared to Finance.',
        },
        {
          id: 'ds-ext-l2-k2',
          phrase: '`MIN(exposed_at) AS first_exposed_at`',
          category: 'mechanism',
          explanation: 'Enforces 1-row-per-user grain and anchors post-exposure attribution.',
        },
        {
          id: 'ds-ext-l2-k3',
          phrase: '`o.created_at >= e.first_exposed_at`',
          category: 'concept',
          explanation: 'Eliminates pre-exposure revenue leakage.',
        },
        {
          id: 'ds-ext-l2-k4',
          phrase: '`Batches: 16` because the hash table exceeded `work_mem=64MB`',
          category: 'metric',
          explanation: 'Pinpoints the exact PostgreSQL execution bottleneck causing the 847MB disk spill.',
        },
      ],
    },
  },
  {
    id: 'ds-l3-srm-segment-simpson-matrix',
    domainSlug: 'data-science',
    topicSlug: 'experimentation',
    topicName: 'A/B Testing & Experimentation',
    level: 3,
    title: 'Uncovering Hidden Segment SRM & Simpson\'s Mix Shift in a 50/50 Experiment',
    prompt:
      'Your global A/B test passes the overall 50/50 Sample Ratio Mismatch check (500,120 Control vs 499,880 Treatment) and shows +1.4% conversion (`p = 0.008`). Before shipping, you inspect the Client × Variant matrix heatmap. Diagnose what broke and design a valid re-run experiment.',
    constraints: [
      'Traffic spans Chrome Web, Safari Web (ITP 7-day cookie cap), and Native iOS App',
      'Experiment modifies checkout page rendering using a new client-side JS bundle',
      'Must reach trustworthy causal conclusion within 14 days',
    ],
    timeLimitSec: 90,
    hint: 'Compare Control vs Treatment user counts AND conversion rates row-by-row: global split is 50/50 only because opposite SRMs in Safari and iOS App cancel out!',
    diagram: {
      kind: 'matrix-heatmap',
      title: 'Segment Assignment Share (%) & Conversion Rate by Client',
      xAxisLabel: 'Metric × Arm',
      yAxisLabel: 'Client Segment',
      colLabels: ['Ctrl Share%', 'Treat Share%', 'Ctrl CVR%', 'Treat CVR%'],
      rowLabels: ['Chrome Web', 'Safari Web', 'iOS App'],
      values: [
        [50.1, 49.9, 4.2, 4.1],
        [59.4, 40.6, 2.1, 2.0],
        [43.2, 56.8, 9.5, 9.4],
      ],
      unit: '%',
      highlightCell: {
        row: 1,
        col: 1,
        note: 'Safari Treat crashed/dropped 19% of exposures (59.4/40.6 SRM), while iOS App skewed 43.2/56.8 — canceling out globally!',
      },
      callout: 'Every single client segment actually DROPPED by -0.1pp in Treatment, yet global CVR rose +1.4% due to canceling segment SRMs.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'ds-ext-l3-c1',
          label: 'Expose both Simpson\'s Paradox (every segment dropped -0.1pp) and canceling segment-level SRMs',
          weight: 35,
          requiredSpecificity: 'Point out that Treatment is actually -0.1pp WORSE in Chrome, Safari, and iOS App individually, and the +1.4% global lift is a pure compositional artifact because high-converting iOS App (9.4% CVR) is over-represented in Treatment (56.8%) while low-converting Safari (2.0% CVR) is under-represented (40.6%)—canceling out the global 50/50 SRM check.',
          expectedConcepts: ['Simpson', 'every segment dropped', 'canceling SRM', 'iOS App', 'Safari', 'mix shift', 'compositional'],
        },
        {
          id: 'ds-ext-l3-c2',
          label: 'Diagnose telemetry/bucketing root causes (Safari JS crash/ITP cookie drop + inconsistent assignment logging)',
          weight: 25,
          requiredSpecificity: 'Identify likely client-side engineering bugs: the new Treatment JS bundle failing/timing out before firing exposure beacons on Safari (or ITP cookie resets) and broken server/client bucketing parity on iOS App; block the launch immediately.',
          expectedConcepts: ['block launch', 'exposure logging', 'JS crash', 'Safari ITP', 'bucketing', 'telemetry drop'],
        },
        {
          id: 'ds-ext-l3-c3',
          label: 'Design a valid re-run with server-side deterministic bucketing, pre-render exposure logging, and automated segment SRM gates',
          weight: 25,
          requiredSpecificity: 'Move assignment to server-side deterministic hashing on durable `user_id` (not volatile Safari cookies), log exposures symmetrically at assignment/trigger before variant JS executes, and gate every experiment on per-segment Chi-Square SRM checks + stratified/post-stratified analysis.',
          expectedConcepts: ['server-side bucketing', 'user_id', 'symmetric logging', 'segment SRM', 'Chi-Square', 'stratified'],
        },
      ],
      depthBonuses: [
        {
          id: 'ds-ext-l3-b1',
          label: 'Apply multiple-testing correction (Bonferroni/BH) across segment SRM tests or run an A/A diagnostic test',
          weight: 15,
          requiredSpecificity: 'Note running Chi-Square SRM checks across key slices with Bonferroni/Benjamini-Hochberg threshold (e.g., `p < 0.001`) to avoid false alarms, and validating the fixed bucketing pipeline with an A/A test before re-running the 14-day checkout experiment.',
          expectedConcepts: ['Bonferroni', 'Benjamini-Hochberg', 'p < 0.001', 'A/A test', 'multiple testing'],
        },
      ],
      redFlags: [
        {
          id: 'ds-ext-l3-rf1',
          label: 'Recommends shipping based on the global +1.4% lift or simply re-weighting corrupted SRM data to declare a winner',
          triggerPatterns: [
            'global split is 50/50 so the experiment is valid to ship',
            'just post-stratify the broken Safari data and ship Treatment',
            'drop Safari from the analysis and ship to everyone',
          ],
          penalty: -35,
          hardScoreCap: 40,
        },
      ],
      buzzwordTraps: ['run the test longer', 'increase sample size', 'use Bayesian statistics to ignore SRM'],
    },
    modelAnswer: {
      summary:
        'Block launch immediately: every client segment dropped -0.1pp in Treatment, while opposite segment SRMs in Safari (59.4/40.6) and iOS App (43.2/56.8) canceled out globally to create a fake +1.4% Simpson\'s lift.',
      fullAnswer:
        'Do not ship—this is a textbook Simpson\'s Paradox driven by canceling segment-level SRMs. Globally the split looks 50/50, but row-by-row every single segment (Chrome, Safari, iOS App) actually dropped by -0.1 percentage points in Treatment. The apparent +1.4% global lift is pure mix shift because high-converting iOS App users (9.4% CVR) are heavily over-represented in Treatment (56.8%) while low-converting Safari users (2.0% CVR) are missing from Treatment (40.6%)—classic signs of the new Treatment JS bundle crashing before firing Safari exposure beacons or asymmetric client/server bucketing. To re-run validly within 14 days, move randomization to server-side deterministic hashing on durable `user_id` (not volatile Safari ITP cookies), log exposures symmetrically before variant code executes, validate instrumentation with a brief A/A test, and enforce automated per-segment Chi-Square SRM gates (`p < 0.001` Bonferroni-adjusted) alongside stratified analysis.',
      keyElements: [
        {
          id: 'ds-ext-l3-k1',
          phrase: 'canceling segment-level SRMs',
          category: 'concept',
          explanation: 'Explains how a 50/50 aggregate ratio still hides catastrophic randomization failure.',
        },
        {
          id: 'ds-ext-l3-k2',
          phrase: 'every single segment (Chrome, Safari, iOS App) actually dropped',
          category: 'metric',
          explanation: 'Exposes Simpson\'s Paradox directly from the heatmap values.',
        },
        {
          id: 'ds-ext-l3-k3',
          phrase: 'server-side deterministic hashing on durable `user_id`',
          category: 'mechanism',
          explanation: 'Eliminates Safari ITP cookie resets and client-side exposure drop bias.',
        },
        {
          id: 'ds-ext-l3-k4',
          phrase: 'automated per-segment Chi-Square SRM gates',
          category: 'tradeoff',
          explanation: 'Prevents aggregate SRM checks from rubber-stamping corrupted slices.',
        },
      ],
    },
  },
  {
    id: 'ds-l4-did-parallel-trends-matrix',
    domainSlug: 'data-science',
    topicSlug: 'causal-inference',
    topicName: 'Causal Inference & Quasi-Experiments',
    level: 4,
    title: 'Critiquing a Geo-Lift Difference-in-Differences Pre-Trend Violation Matrix',
    prompt:
      'Marketing spent $4M on a TV + billboard brand campaign in 2 treated metros (NYC, Austin) and ran a naive Difference-in-Differences against 4 control metros, claiming a +11.2% incremental revenue lift. Inspect the pre/post Weekly Growth Residual heatmap, expose why naive DiD fails, and redesign the causal estimator.',
    constraints: [
      'User-level randomization is impossible for TV and billboard media',
      'Treated metros are NYC (38% of national volume) and Austin (rapidly growing tech hub)',
      'Executive team needs a defensible ROI estimate with valid confidence intervals before Q3 budget lock',
    ],
    timeLimitSec: 120,
    hint: 'Examine weeks W-4 through W-1 BEFORE the campaign launched (W+1): NYC and Austin were already accelerating +4% to +7% faster than the control metros.',
    diagram: {
      kind: 'matrix-heatmap',
      title: 'Weekly Revenue Growth Residual vs National Mean (%) — Pre vs Post Launch',
      xAxisLabel: 'Week Relative to Campaign Launch',
      yAxisLabel: 'Metro Market',
      colLabels: ['W-4', 'W-3', 'W-2', 'W-1', 'W+1', 'W+2'],
      rowLabels: ['NYC (Treat)', 'Austin (Treat)', 'Chicago (Ctrl)', 'Dallas (Ctrl)', 'Denver (Ctrl)'],
      values: [
        [1.2, 2.8, 4.9, 6.4, 9.1, 10.2],
        [2.0, 3.5, 5.1, 7.2, 9.8, 10.8],
        [0.4, 0.2, -0.3, -0.5, -0.4, -0.6],
        [-0.2, 0.1, 0.0, -0.2, 0.3, 0.1],
        [0.6, 0.8, 0.9, 1.1, 1.3, 1.4],
      ],
      unit: '%',
      highlightCell: {
        row: 0,
        col: 3,
        note: 'NYC (+6.4%) and Austin (+7.2%) already surged sharply during W-4..W-1 BEFORE launch — severe parallel trends violation!',
      },
      callout: 'Treated metros were already trending upward (+1.2% -> +6.8%) pre-launch while controls stayed flat, inflating naive DiD.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'ds-ext-l4-c1',
          label: 'Expose the severe Parallel Trends assumption violation and selection bias in treated metros',
          weight: 35,
          requiredSpecificity: 'Point out that NYC (+1.2% -> +6.4%) and Austin (+2.0% -> +7.2%) were already diverging steeply upward across W-4..W-1 BEFORE launch while Chicago/Dallas/Denver stayed flat—violating the DiD Parallel Trends assumption and attributing pre-existing organic momentum (and cherry-picked high-growth metros) to the $4M ad spend.',
          expectedConcepts: ['parallel trends', 'pre-trend', 'W-4', 'W-1', 'organic momentum', 'selection bias', 'naive DiD'],
        },
        {
          id: 'ds-ext-l4-c2',
          label: 'Redesign estimation using Synthetic Control / Synthetic DiD (SDID) with convex-hull check & placebo tests',
          weight: 30,
          requiredSpecificity: 'Replace naive equal-weight DiD with Synthetic Control or Synthetic Difference-in-Differences (SDID) matching pre-period trajectories and covariates, explicitly warn about convex-hull failure for NYC (38% of volume—no donor combo matches its growth unless normalized/more donors added), and validate via in-space and in-time placebo tests.',
          expectedConcepts: ['Synthetic Control', 'Synthetic DiD', 'SDID', 'convex hull', 'placebo', 'donor pool'],
        },
        {
          id: 'ds-ext-l4-c3',
          label: 'Fix future geo-experiment design (matched-market randomization, cluster/permutation inference)',
          weight: 20,
          requiredSpecificity: 'For Q3, insist on prospective matched-market geo-randomization (e.g., GeoLift / TBR matched pairs with power analysis) instead of post-hoc cherry-picking NYC/Austin, and compute uncertainty via permutation/conformal inference rather than naive iid standard errors (which understate variance with only 2 treated clusters).',
          expectedConcepts: ['matched-market', 'randomization', 'permutation inference', 'cluster', '2 treated clusters', 'GeoLift'],
        },
      ],
      depthBonuses: [
        {
          id: 'ds-ext-l4-b1',
          label: 'Discuss linear trend extrapolation caveats, spillover/commuter contamination, or Bayesian Structural Time Series (CausalImpact)',
          weight: 15,
          requiredSpecificity: 'Note that comparing W+2 (+10.2%) against the linear pre-trend trajectory (~+8-9%) suggests true lift is likely only ~1–3% (not +11.2%), and mention checking spillover across adjacent DMAs or using CausalImpact / regularized synthetic controls when donor pools are small.',
          expectedConcepts: ['1-3%', 'trend extrapolation', 'CausalImpact', 'spillover', 'DMA', 'regularized'],
        },
      ],
      redFlags: [
        {
          id: 'ds-ext-l4-rf1',
          label: 'Accepts the +11.2% DiD lift as valid or claims adding more post-campaign weeks fixes a pre-trend violation',
          triggerPatterns: [
            'Difference-in-Differences automatically controls for different growth trends',
            'just add 4 more post-launch weeks to fix the parallel trends issue',
            'run a standard t-test across user rows in NYC vs Chicago',
          ],
          penalty: -35,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['just use Propensity Score Matching on 5 cities', 'train an XGBoost uplift model', 'trust marketing attribution'],
    },
    modelAnswer: {
      summary:
        'Naive DiD is invalid because NYC and Austin were already surging (+1.2% to +7.2%) during W-4..W-1, severely violating Parallel Trends; switch to Synthetic DiD with convex-hull checks, placebo-in-time tests, and prospective matched-market geo-randomization.',
      fullAnswer:
        'The +11.2% naive DiD estimate is heavily inflated by a textbook Parallel Trends violation. Across pre-launch weeks W-4 through W-1, NYC climbed from +1.2% to +6.4% and Austin climbed from +2.0% to +7.2%, while control metros stayed flat near 0%—meaning naive DiD misattributes pre-existing organic momentum and cherry-picked metro selection to the $4M ad spend. First, check whether true incremental lift is even positive (likely ~1–3% above the existing trajectory) using Synthetic Difference-in-Differences (SDID) or regularized Synthetic Control on a broader DMA donor pool—explicitly verifying the convex hull condition because NYC (38% of volume) sits outside the support of flat control cities—and validate with in-time and in-space placebo tests plus permutation/conformal inference rather than naive iid standard errors over 2 treated clusters. Permanently for Q3, replace post-hoc cherry-picking with prospective matched-market geo-randomization (GeoLift / TBR) sized by pre-period power simulation.',
      keyElements: [
        {
          id: 'ds-ext-l4-k1',
          phrase: 'textbook Parallel Trends violation',
          category: 'concept',
          explanation: 'Names the exact causal identification assumption broken in W-4..W-1.',
        },
        {
          id: 'ds-ext-l4-k2',
          phrase: 'Synthetic Difference-in-Differences (SDID)',
          category: 'mechanism',
          explanation: 'Modern doubly-weighted geo-lift estimator resilient to level and trend differences.',
        },
        {
          id: 'ds-ext-l4-k3',
          phrase: 'convex hull condition',
          category: 'tradeoff',
          explanation: 'Catches the subtle failure mode when treated units exceed all control donor trajectories.',
        },
        {
          id: 'ds-ext-l4-k4',
          phrase: 'prospective matched-market geo-randomization',
          category: 'mechanism',
          explanation: 'Solves metro selection bias structurally before Q3 budget commitment.',
        },
      ],
    },
    followUpPrompt:
      'If Marketing insists on keeping NYC always-treated because it is their biggest market, what does that do to your statistical power and external validity when extrapolating ROI to Tier-2 cities?',
  },
  {
    id: 'ds-l5-heavy-tail-ratio-metric-warroom',
    domainSlug: 'data-science',
    topicSlug: 'statistical-modeling',
    topicName: 'Statistical Modeling & Inference',
    level: 5,
    title: 'War-Room: Ratio-Metric Variance Collapse & Whale Outliers Driving a False-Positive Launch',
    prompt:
      'Your self-serve A/B platform just flagged a checkout redesign as a "+9.4% Revenue per Session winner (`p = 0.002`)" and the VP wants to ship at 5 PM. Your sanity-check script dumps this terminal diagnostic log. Walk the war room through why the `p = 0.002` result is mathematically broken, how to re-compute valid inference right now, and how to harden the experimentation engine permanently.',
    constraints: [
      'Randomization unit is `user_id` (40k users/arm), but analysis metric is `Revenue / Session` (~180k sessions/arm)',
      '3 B2B reseller "whale" accounts landed in Treatment and placed $410k in bulk orders',
      'Decision needed before the 5 PM release train',
    ],
    timeLimitSec: 150,
    hint: 'Spot BOTH statistical failures in the log: unit-of-randomization (`user_id`) vs unit-of-analysis (`session_id`) mismatch violating iid variance, AND heavy-tail whale skewness.',
    diagram: {
      kind: 'terminal-log',
      title: 'Experiment Engine Audit — Ratio Metric & Tail-Skew Diagnostics',
      command: 'exp-audit --id exp_checkout_v4 --check-variance --top-contributors',
      environment: 'exp-platform-prod',
      lines: [
        { ts: '15:40:01', level: 'metric', text: 'Randomization: user_id (N=40,112 Ctrl | 40,089 Treat) | Analysis: session_id (181k Ctrl | 184k Treat)' },
        { ts: '15:40:01', level: 'highlight', text: 'Platform Headline: Rev/Session +9.4% | Naive two-sample t-test on sessions: SE=$0.18, p=0.0021 (SIGNIFICANT)' },
        { ts: '15:40:02', level: 'error', text: 'WARNING: Within-user ICC=0.41 | Delta-Method cluster-robust SE=$0.79 -> corrected p=0.438 (NOT SIGNIFICANT)' },
        { ts: '15:40:02', level: 'error', text: 'OUTLIER AUDIT: Top 3 B2B whale user_ids (all in Treat) = 31.4% of total Treatment revenue ($410,200)' },
        { ts: '15:40:03', level: 'warn', text: 'Trimmed/Winsorized (P99.5 cap) Rev/User lift: -0.6% (p=0.51) | Median order value: $42.00 vs $41.80' },
      ],
      callout: 'Naive session-level t-test understated SE by 4.4x ($0.18 vs $0.79), and 3 whale users drove 31% of Treatment revenue.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'ds-ext-l5-c1',
          label: 'Expose unit-of-randomization vs unit-of-analysis mismatch inflating false-positive rate and prescribe Delta Method / cluster-robust SE',
          weight: 30,
          requiredSpecificity: 'Explain that randomizing on `user_id` while running an iid t-test over correlated `session_id` rows ignores within-user covariance (`ICC = 0.41`), understating standard error by 4.4x (`$0.18` vs `$0.79`); compute variance properly via the Delta Method (`Var(Y/X)` at user level) or cluster-robust bootstrap.',
          expectedConcepts: ['unit of randomization', 'unit of analysis', 'Delta Method', 'cluster-robust', 'within-user correlation', 'ICC', 'understated SE'],
        },
        {
          id: 'ds-ext-l5-c2',
          label: 'Diagnose heavy-tail B2B whale skewness and handle via pre-registered Winsorization / B2B stratification (never ad-hoc post-hoc deletion)',
          weight: 30,
          requiredSpecificity: 'Show that 3 bulk B2B accounts contributed 31.4% of Treatment revenue while Winsorized lift is -0.6% (`p = 0.51`), so halt the 5 PM launch; note that you must NOT cherry-pick/delete outliers post-hoc, instead use pre-registered Winsorization/capping (e.g., P99.5), CUPED with pre-experiment spend, and separate B2B whale cohorts/stratified randomization.',
          expectedConcepts: ['Winsorization', 'pre-registered', 'whale', '31.4%', 'halt launch', 'never ad-hoc delete', 'stratified', 'CUPED'],
        },
        {
          id: 'ds-ext-l5-c3',
          label: 'Harden the self-serve experimentation platform to prevent future invalid launches structurally',
          weight: 25,
          requiredSpecificity: 'Make the platform automatically detect ratio metrics (`unit_analysis != unit_randomization`) and default to Delta Method variance, surface automated top-K contributor concentration / kurtosis warnings, and pair Revenue/Session with user-level OEC + guardrail metrics.',
          expectedConcepts: ['default to Delta Method', 'ratio metric detection', 'contributor concentration', 'platform guardrail', 'user-level'],
        },
      ],
      depthBonuses: [
        {
          id: 'ds-ext-l5-b1',
          label: 'Write/explain the Delta Method covariance structure (`Var(Y) - 2R Cov(Y,X) + R^2 Var(X)`) or A/A FPR calibration test',
          weight: 15,
          requiredSpecificity: 'Recall that Delta Method linearizes `sum(Y_i) / sum(X_i)` across users `i` using `Var(Y_i) - 2*R*Cov(Y_i, X_i) + R^2*Var(X_i)` divided by `E[X]^2`, and recommend validating the platform\'s variance engine with 1,000 simulated A/A tests checking uniform p-values (5% FPR at alpha=0.05).',
          expectedConcepts: ['Cov(Y, X)', 'linearization', 'uniform p-values', 'A/A simulation', 'false positive rate'],
        },
      ],
      redFlags: [
        {
          id: 'ds-ext-l5-rf1',
          label: 'Recommends shipping based on `p = 0.002` or manually deleting the 3 Treatment whales while leaving Control untouched',
          triggerPatterns: [
            'p = 0.002 is highly significant so ship at 5 PM',
            'just delete those 3 treatment users and keep all control users',
            'use a Mann-Whitney U test to estimate mean revenue lift',
          ],
          penalty: -35,
          hardScoreCap: 40,
        },
      ],
      buzzwordTraps: ['just use a bigger sample size', 'switch to p < 0.01', 'use AI to detect anomalies'],
    },
    modelAnswer: {
      summary:
        'Halt the 5 PM launch: naive session-level t-testing violates iid independence under user-level randomization (understating SE 4.4x; Delta Method `p = 0.438`), and 3 B2B whales drove 31.4% of Treatment revenue.',
      fullAnswer:
        'Stop the 5 PM launch immediately—the `p = 0.002` headline is completely invalid for two compounding reasons. First, randomization is at `user_id` while the metric `Revenue / Session` was tested with a naive iid t-test over correlated sessions (`ICC = 0.41`), violating unit-of-randomization vs unit-of-analysis independence and understating the standard error by 4.4x (`$0.18` vs `$0.79`). Using the Delta Method at user granularity—linearizing `Var(Y_i) - 2R*Cov(Y_i, X_i) + R^2*Var(X_i)`—corrects the p-value to `0.438` (pure noise). Second, 3 B2B reseller whales landed in Treatment and drove 31.4% of revenue, whereas Winsorized P99.5 revenue per user is `-0.6%` (`p = 0.51`). Never ad-hoc delete outliers in one arm post-hoc; instead apply pre-registered Winsorization plus CUPED with pre-experiment revenue, and stratify or exclude known B2B whales prospectively. Permanently, make the experimentation engine default to Delta Method variance whenever a ratio metric\'s denominator differs from the randomization unit, surface automatic top-contributor skew alerts, and validate calibration via simulated A/A tests.',
      keyElements: [
        {
          id: 'ds-ext-l5-k1',
          phrase: 'unit-of-randomization vs unit-of-analysis independence',
          category: 'concept',
          explanation: 'Pinpoints why naive session-level t-tests collapse standard errors.',
        },
        {
          id: 'ds-ext-l5-k2',
          phrase: 'Delta Method at user granularity',
          category: 'mechanism',
          explanation: 'Correctly computes cluster-robust ratio-metric variance in closed form.',
        },
        {
          id: 'ds-ext-l5-k3',
          phrase: 'Never ad-hoc delete outliers in one arm post-hoc',
          category: 'tradeoff',
          explanation: 'Enforces statistical integrity over p-hacking when handling whale accounts.',
        },
        {
          id: 'ds-ext-l5-k4',
          phrase: 'pre-registered Winsorization plus CUPED',
          category: 'mechanism',
          explanation: 'Controls heavy-tail variance rigorously without biasing estimators.',
        },
      ],
    },
    followUpPrompt:
      'If Winsorizing revenue at P99.5 biases the estimated total revenue impact downward when Treatment genuinely lifts large enterprise orders, how do you communicate and guard against that bias?',
  },
];
