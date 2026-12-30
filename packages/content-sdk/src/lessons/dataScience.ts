import type { LessonCard } from '@vivavo/shared';

export const DATA_SCIENCE_LESSONS: LessonCard[] = [
  {
    id: 'ds-lesson-1',
    domainSlug: 'data-science',
    order: 1,
    kicker: 'Statistical Power',
    title: 'MDE, Variance & the Inverse-Square Sample Size Law',
    howToRead:
      'Notice the sharp hockey-stick curve: halving Minimum Detectable Effect (MDE) quadruples required users (`N ~ 1/MDE^2`).',
    actionStep:
      'Apply CUPED pre-experiment variance reduction and compute user-clustered SEs instead of naive page-view z-tests.',
    factSummary:
      'Required experiment sample size scales inversely with the square of the Minimum Detectable Effect (`n ~ 16 * sigma^2 / MDE^2`) and linearly with metric variance. Cutting your MDE target in half quadruples the traffic or runtime needed—and ratio metrics (like clicks per session) violate row-level independence unless analyzed with the Delta Method.',
    keyTakeaways: [
      'Halving MDE demands 4x sample size; shrinking metric variance by 50% cuts runtime in half with zero extra traffic.',
      'Trigger analysis strictly on users who actually reached the modified flow (triggered population) to avoid diluting the effect with unexposed noise.',
      'For user-randomized ratio metrics (`sum(Y) / sum(X)`), compute variance via the Delta Method or user-level linearization instead of naive event-level z-tests.',
    ],
    productionTrap:
      'Computing a standard binomial z-test on page-view-level CTR when randomization is by `user_id` ignores within-user correlation, dramatically understating standard errors and flooding you with false positives.',
    diagram: {
      kind: 'metric-chart',
      title: 'Sample Size Explosion as Target MDE Shrinks (80% Power)',
      chartType: 'line',
      xLabel: 'Relative MDE Target',
      yLabel: 'Users Needed per Arm (k)',
      series: [
        {
          name: 'Required Users / Arm (k)',
          color: '#A855F7',
          points: [
            { x: '5.0%', y: 12 },
            { x: '3.0%', y: 34 },
            { x: '2.0%', y: 76 },
            { x: '1.0%', y: 305, anomaly: true },
            { x: '0.5%', y: 1220, anomaly: true },
          ],
        },
      ],
      callout: 'Moving from 2% MDE to 0.5% MDE (4x smaller) multiplies required users by 16x.',
    },
    readTimeSec: 30,
  },
  {
    id: 'ds-lesson-2',
    domainSlug: 'data-science',
    order: 2,
    kicker: 'Causal DAGs',
    title: 'Confounders, Mediators & Colliders: What Never to Control For',
    howToRead:
      'Arrows point INTO the red Collider node from both Treatment and Outcome—conditioning on it opens a spurious bias path.',
    actionStep:
      'Adjust ONLY for pre-treatment Confounders; never filter or stratify an A/B readout on post-treatment Mediators or Colliders.',
    factSummary:
      'Throwing every column in the warehouse into a regression does not make an observational estimate "more causal." Drawing the Causal DAG tells you which variables block bias (confounders) and which variables actively destroy your estimate if you condition on them (mediators and colliders).',
    keyTakeaways: [
      'DO adjust for Confounders (`T <- Z -> Y`): they open non-causal backdoor paths between treatment and outcome.',
      'DO NOT adjust for Mediators (`T -> M -> Y`): controlling for post-treatment outcomes blocks the very causal effect you want to estimate.',
      'NEVER adjust for Colliders (`T -> C <- Y`): conditioning on a common effect induces spurious correlation (Berkson / selection bias).',
    ],
    productionTrap:
      'Filtering an experiment readout to "only users who completed onboarding" conditions on a post-treatment mediator/collider and can make a harmful onboarding change look positive.',
    diagram: {
      kind: 'architecture-graph',
      title: 'Causal DAG Conditioning Rules (Click Nodes to Inspect)',
      nodes: [
        {
          id: 'confounder',
          label: 'Confounder (Z)',
          sublabel: 'T <- Z -> Y',
          type: 'cache',
          x: 50,
          y: 18,
          status: 'healthy',
          telemetry: {
            'Action': 'CONTROL / ADJUST',
            'Effect': 'Closes backdoor bias path',
            'Example': 'User tenure / prior spend',
          },
        },
        {
          id: 'treatment',
          label: 'Treatment (T)',
          sublabel: 'Intervention',
          type: 'user',
          x: 16,
          y: 50,
          status: 'healthy',
          telemetry: {
            'Role': 'Causal exposure variable',
            'Goal': 'Estimate total effect T -> Y',
          },
        },
        {
          id: 'mediator',
          label: 'Mediator (M)',
          sublabel: 'T -> M -> Y',
          type: 'service',
          x: 50,
          y: 50,
          status: 'warning',
          telemetry: {
            'Action': 'DO NOT CONTROL',
            'Effect': 'Blocks true causal path',
            'Example': 'Post-click engagement',
          },
        },
        {
          id: 'outcome',
          label: 'Outcome (Y)',
          sublabel: 'Target KPI',
          type: 'model',
          x: 84,
          y: 50,
          status: 'healthy',
          telemetry: {
            'Role': 'Response variable',
            'Example': '30-day retention / GMV',
          },
        },
        {
          id: 'collider',
          label: 'Collider (C)',
          sublabel: 'T -> C <- Y',
          type: 'alert',
          x: 50,
          y: 82,
          status: 'critical',
          telemetry: {
            'Action': 'NEVER FILTER / CONTROL',
            'Effect': 'Opens fake bias path!',
            'Example': 'Support ticket filed',
          },
        },
      ],
      edges: [
        { from: 'confounder', to: 'treatment', label: 'backdoor', style: 'dashed' },
        { from: 'confounder', to: 'outcome', label: 'backdoor', style: 'dashed' },
        { from: 'treatment', to: 'mediator', label: 'causal', style: 'solid' },
        { from: 'mediator', to: 'outcome', label: 'causal', style: 'solid' },
        { from: 'treatment', to: 'collider', label: 'danger', style: 'critical' },
        { from: 'outcome', to: 'collider', label: 'danger', style: 'critical' },
      ],
    },
    readTimeSec: 35,
  },
  {
    id: 'ds-lesson-3',
    domainSlug: 'data-science',
    order: 3,
    kicker: 'Metric Design',
    title: 'Structuring an OEC with Countervailing Guardrails',
    howToRead:
      'The amber Guardrail Gate blocks shipment even when the primary OEC rises if latency, crash rate, or churn regresses.',
    actionStep:
      'Pre-register 1 primary OEC + hard guardrail thresholds before launch and apply Benjamini-Hochberg FDR across secondary metrics.',
    factSummary:
      'Optimizing a single local metric invites Goodhart\'s Law—clickbait lifts CTR while eroding user trust, and aggressive promos lift short-term orders while destroying margin. Production experimentation frameworks enforce a clear hierarchy separating decision authority from diagnostic explanation.',
    keyTakeaways: [
      'Commit to 1–2 primary OEC metrics pre-launch that balance short-term sensitivity with long-term customer value.',
      'Pair every launch with non-negotiable Guardrails (crash rate, P99 latency, unsubscribe rate, gross margin) that can veto a ship.',
      'Keep secondary/diagnostic metrics strictly for explaining *why* the OEC moved—never cherry-pick them into post-hoc ship criteria.',
    ],
    productionTrap:
      'Shipping a feature because 2 out of 15 unranked dashboard metrics turned green while the pre-registered primary OEC stayed flat institutionalizes false-positive launches.',
    diagram: {
      kind: 'pipeline-flow',
      title: 'Experiment Decision Hierarchy',
      stages: [
        { id: 'm1', label: 'Integrity Checks', detail: 'Data quality & assignment health', status: 'normal' },
        { id: 'm2', label: 'Primary OEC', detail: '1 pre-registered ship criterion', status: 'normal' },
        { id: 'm3', label: 'Guardrail Gates', detail: 'Latency, crashes, margin vetoes', status: 'bottleneck' },
        { id: 'm4', label: 'Diagnostics', detail: 'Funnel steps & segment telemetry', status: 'normal' },
      ],
      annotation: 'Guardrails protect long-term ecosystem health; diagnostics explain mechanisms without inflating ship decisions.',
    },
    readTimeSec: 25,
  },
  {
    id: 'ds-lesson-4',
    domainSlug: 'data-science',
    order: 4,
    kicker: 'Analytical SQL',
    title: 'Preventing Join Fan-Out & Pre-Exposure Attribution Bugs',
    howToRead:
      'Putting `o.order_ts >= e.first_exposed_ts` in `WHERE` turns `LEFT JOIN` into `INNER JOIN`, silently dropping $0 users.',
    actionStep:
      'Move timestamp & post-exposure filters inside the `LEFT JOIN ... ON` clause and deduplicate exposures to 1 row per `user_id`.',
    factSummary:
      'Most "surprising" experiment SQL queries trace back to two silent join bugs: joining an exposures table with multiple rows per user directly to an orders table (multiplying revenue by exposure count), or counting purchases that occurred hours before the user ever entered the experiment.',
    keyTakeaways: [
      'Deduplicate exposures to exactly ONE row per randomization unit (`MIN(exposed_at)`) before joining any outcome table.',
      'Pre-aggregate outcomes at the unit grain (`GROUP BY user_id`) and enforce `order_ts >= first_exposed_ts` inside the join predicate.',
      'Always `LEFT JOIN` from the exposed population so non-converting users remain as `COALESCE(rev, 0)` instead of vanishing via `INNER JOIN`.',
    ],
    productionTrap:
      'Putting `WHERE o.order_ts >= e.first_exposed_ts` instead of inside the `LEFT JOIN ... ON` clause silently converts your `LEFT JOIN` into an `INNER JOIN`, dropping every zero-revenue user and inflating ARPU.',
    diagram: {
      kind: 'code-cloze',
      title: 'sql/clean_attribution.sql — Fan-Out-Free Unit Grain',
      language: 'sql',
      lines: [
        { lineNo: 1, code: 'WITH exp AS (', highlight: 'normal' },
        { lineNo: 2, code: '  SELECT user_id, variant, MIN(exposed_at) AS t0 FROM exposures GROUP BY 1, 2', highlight: 'focus' },
        { lineNo: 3, code: ')', highlight: 'normal' },
        { lineNo: 4, code: 'SELECT e.variant, COUNT(DISTINCT e.user_id) AS users,', highlight: 'normal' },
        { lineNo: 5, code: '       AVG(COALESCE(o.rev, 0)) AS arpu_14d', highlight: 'focus' },
        { lineNo: 6, code: 'FROM exp e', highlight: 'normal' },
        { lineNo: 7, code: 'LEFT JOIN (SELECT user_id, order_ts, amount AS rev FROM orders) o', highlight: 'normal' },
        { lineNo: 8, code: '  ON o.user_id = e.user_id AND o.order_ts BETWEEN e.t0 AND e.t0 + INTERVAL 14 DAY', highlight: 'focus' },
        { lineNo: 9, code: 'GROUP BY 1;', highlight: 'normal' },
      ],
      blanks: [],
    },
    readTimeSec: 35,
  },
  {
    id: 'ds-lesson-5',
    domainSlug: 'data-science',
    order: 5,
    kicker: 'Query Forensics',
    title: 'Reading `EXPLAIN ANALYZE` for Join Fan-Out & Disk Spills',
    howToRead:
      'Spot `actual rows` exploding 10x over `planned rows` alongside `external merge Disk:`—duplicate join keys are fanning out.',
    actionStep:
      'Deduplicate or pre-aggregate the many-side table BEFORE joining rather than masking the bug by raising `work_mem`.',
    factSummary:
      'PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)` is both a performance profiler and a metric-correctness detector. Whenever a Join node emits dramatically more actual rows than its larger child table, an unintended many-to-many join is almost certainly duplicating metrics.',
    keyTakeaways: [
      'Compare `actual rows` entering vs leaving every Join node—an unexpected multiplier reveals duplicate join keys before wrong numbers hit dashboards.',
      'Watch `Batches: >1` and `Temp Written` on Hash/Sort nodes: spilling to disk happens when intermediate tables exceed `work_mem`.',
      'Pre-aggregate and filter tables down to unit grain in CTEs before joining so both row count and hash-table footprint collapse.',
    ],
    productionTrap:
      'Treating a slow analytics query purely as a hardware issue and bumping `work_mem` masks an underlying duplicate-key join fan-out that silently inflates revenue or conversion metrics.',
    diagram: {
      kind: 'terminal-log',
      title: 'Anatomy of a Healthy vs Spilling Hash Join in EXPLAIN ANALYZE',
      command: 'psql -c "EXPLAIN (ANALYZE, BUFFERS) <query>"',
      environment: 'warehouse-pg-16',
      lines: [
        { level: 'error', text: 'RED FLAG:  Hash Join (actual rows=4,100,000) from 1M × 400k inputs | Batches: 16 | Temp Written: 820MB' },
        { level: 'warn', text: '  -> Row count > max(left, right) proves duplicate keys (fan-out); Batches > 1 proves disk spill' },
        { level: 'highlight', text: 'HEALTHY:   Hash Left Join (actual rows=250,000) from 250k deduped × 180k agg | Batches: 1 | Memory: 18MB' },
        { level: 'metric', text: '  -> Output grain matches left table (1 row/unit), fits in work_mem, 30x faster' },
      ],
      callout: 'Always verify `actual rows` conservation across every Join node—not just total execution time.',
    },
    readTimeSec: 30,
  },
  {
    id: 'ds-lesson-6',
    domainSlug: 'data-science',
    order: 6,
    kicker: 'Experiment Hygiene',
    title: 'Spotting Segment SRM & Mix Shift in Cohort Matrices',
    howToRead:
      'The highlighted cell reveals an imbalanced split inside one cohort—a localized Sample Ratio Mismatch masked by the global 50/50.',
    actionStep:
      'Halt the readout, audit treatment client-side exposure logging or crash rates in that segment, and re-run after fixing telemetry.',
    factSummary:
      'An experiment can pass a global 50/50 Sample Ratio Mismatch check while suffering severe randomization failures inside individual platforms or regions. When opposing segment imbalances cancel out in aggregate, Simpson\'s Paradox can flip a negative feature into an apparent global winner.',
    keyTakeaways: [
      'Always run Chi-Square SRM checks across key orthogonal strata (OS, browser, geography, new vs returning)—never rely solely on the global split.',
      'Inspect treatment effect direction inside every stratum before celebrating a positive global average.',
      'Fix client-side beacon drops and cookie resets structurally by bucketing server-side on durable IDs and logging exposures symmetrically before variant execution.',
    ],
    productionTrap:
      'Applying post-stratification re-weighting to salvage an experiment with broken client-side exposure logging still produces biased estimates because missing users are rarely Missing At Random (MAR).',
    diagram: {
      kind: 'matrix-heatmap',
      title: 'Diagnostic Pattern — Balanced Global Split Hiding Opposite Segment SRMs',
      xAxisLabel: 'Diagnostic Metric',
      yAxisLabel: 'Traffic Slice',
      colLabels: ['Treat Share%', 'SRM p-val', 'Slice Lift%'],
      rowLabels: ['Desktop', 'Mobile Web', 'Native App', 'Global Agg'],
      values: [
        [50.0, 0.91, -0.2],
        [41.5, 0.0001, -0.3],
        [57.8, 0.0001, -0.1],
        [50.1, 0.74, 1.1],
      ],
      unit: '',
      highlightCell: {
        row: 3,
        col: 2,
        note: 'Global Agg looks healthy (50.1%, p=0.74, +1.1% lift) even though EVERY individual slice is negative!',
      },
      callout: 'Opposing SRMs in Mobile Web (41.5%) and Native App (57.8%) canceled globally and manufactured a +1.1% mirage.',
    },
    readTimeSec: 30,
  },
];
