import type { ServerQuestion } from '@vivavo/shared';

export const DATA_SCIENCE_QUESTIONS: ServerQuestion[] = [
  {
    id: 'ds-l1-srm-chi-square',
    domainSlug: 'data-science',
    topicSlug: 'experimentation',
    topicName: 'A/B Testing & Experimentation',
    level: 1,
    title: 'Gating an A/B Test on Sample Ratio Mismatch',
    prompt:
      'A 50/50 checkout redesign experiment logs 518,000 users in Control and 482,000 in Treatment, showing +3.2% conversion lift. Speak the missing quality gate and exact statistical test that belong in the blank stage before anyone reads the lift, and explain why the result is invalid.',
    constraints: [
      'Configured allocation: 50% Control / 50% Treatment',
      'Total exposed users: 1,000,000',
    ],
    timeLimitSec: 45,
    hint: 'Compare observed 518k vs 482k counts against the expected 500k / 500k split using a goodness-of-fit test.',
    diagram: {
      kind: 'pipeline-flow',
      title: 'Experiment Readout Pipeline — Missing Integrity Gate',
      stages: [
        { id: 's1', label: '50/50 Hash Split', detail: 'Target: 500k / 500k', status: 'normal' },
        { id: 's2', label: 'Logged Exposure', detail: '518k Control (51.8%) vs 482k Treat (48.2%)', status: 'bug' },
        { id: 's3', label: '___ MISSING GATE ___', detail: 'Check split integrity before metric readout', status: 'blank' },
        { id: 's4', label: 'Two-Sample t-Test', detail: 'Reports +3.2% lift (p < 0.001)', status: 'bottleneck' },
      ],
      annotation: 'Do NOT ship +3.2% lift until the blank integrity stage passes.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'ds-l1-c1',
          label: 'Name Sample Ratio Mismatch (SRM) check using a Chi-Square goodness-of-fit test',
          weight: 45,
          requiredSpecificity: 'Identify the missing gate as a Sample Ratio Mismatch (SRM) check executed with a Pearson chi-square goodness-of-fit test (or exact binomial test) comparing observed 518k/482k counts against expected 500k/500k.',
          expectedConcepts: ['Sample Ratio Mismatch', 'SRM', 'chi-square', 'goodness-of-fit', 'binomial test', 'expected 500k'],
        },
        {
          id: 'ds-l1-c2',
          label: 'Explain that SRM invalidates randomization due to differential drop-off or logging bias',
          weight: 40,
          requiredSpecificity: 'Explain that a 36,000-user deficit (p << 0.001) cannot occur by chance and proves non-random selection/attrition bias (e.g., slower treatment page crashing/timing out before exposure fires), making the +3.2% lift untrustworthy and non-causal.',
          expectedConcepts: ['invalidates', 'selection bias', 'non-random', 'differential attrition', 'logging bug', 'do not ship', 'survivorship bias'],
        },
      ],
      depthBonuses: [
        {
          id: 'ds-l1-b1',
          label: 'Specify concrete SRM debugging steps (segment by browser/OS/redirect or pre-trigger assignment logs)',
          weight: 15,
          requiredSpecificity: 'Explain diagnosing the root cause by slicing SRM by client/OS/latency/bot filter and auditing assignment-time vs trigger-time logging (e.g., redirect latency dropping low-intent treatment users, inflating conversion rate among survivors).',
          expectedConcepts: ['slice by OS', 'browser', 'redirect latency', 'bot filter', 'assignment vs exposure', 'low-intent users'],
        },
      ],
      redFlags: [
        {
          id: 'ds-l1-rf1',
          label: 'Claims 51.8% vs 48.2% is close enough to 50/50 or suggests downsampling Control to fix it',
          triggerPatterns: [
            '51.8 vs 48.2 is close enough',
            'just randomly drop 36,000 control users to rebalance',
            'two-sample t-test handles unequal sample sizes so the lift is valid',
          ],
          penalty: -35,
          hardScoreCap: 40,
        },
      ],
      buzzwordTraps: ['increase sample size', 'run it longer', 'use Bayesian stats instead'],
    },
    modelAnswer: {
      summary:
        'Insert a Sample Ratio Mismatch (SRM) gate using a chi-square goodness-of-fit test; a 518k vs 482k split fails catastrophically and invalidates the +3.2% lift due to selection bias.',
      fullAnswer:
        'The missing gate is a Sample Ratio Mismatch (SRM) check using a chi-square goodness-of-fit test comparing the observed 518,000 vs 482,000 counts against the expected 500,000 / 500,000 split. With 1 million users, a 36,000-user gap yields a massive chi-square statistic and near-zero p-value, proving randomization broke—do not trust or ship the +3.2% lift, and never "fix" it by downsampling Control. That deficit usually comes from survivorship or logging bias, such as a slower Treatment checkout redirect dropping low-intent users before the exposure event fires, which artificially inflates conversion among the remaining users; debug by slicing SRM across browser, OS, app version, and bot-filtering rules.',
      keyElements: [
        {
          id: 'ds-l1-k1',
          phrase: 'Sample Ratio Mismatch (SRM) check using a chi-square goodness-of-fit test',
          category: 'mechanism',
          explanation: 'Names both the exact operational guardrail and its statistical test.',
        },
        {
          id: 'ds-l1-k2',
          phrase: 'never "fix" it by downsampling Control',
          category: 'tradeoff',
          explanation: 'Refutes the classic trap—rebalancing counts cannot remove biased attrition.',
        },
        {
          id: 'ds-l1-k3',
          phrase: 'slower Treatment checkout redirect dropping low-intent users',
          category: 'concept',
          explanation: 'Gives a concrete real-world mechanism explaining how SRM creates fake positive lift.',
        },
        {
          id: 'ds-l1-k4',
          phrase: 'slicing SRM across browser, OS, app version',
          category: 'mechanism',
          explanation: 'Shows hands-on debugging discipline to isolate the broken instrumentation.',
        },
      ],
    },
  },
  {
    id: 'ds-l2-simpsons-paradox-conversion',
    domainSlug: 'data-science',
    topicSlug: 'metrics-diagnostics',
    topicName: 'Product Metrics & Anomaly Diagnosis',
    level: 2,
    title: 'Blended Conversion Dropped While Every Platform Improved',
    prompt:
      'Execs are panicking because overall weekly conversion fell from 8.8% to 7.9% after a product release—yet iOS conversion rose from 12.0% to 13.2% and Android rose from 4.0% to 4.8%. Diagnose what happened in the chart and explain the exact analytical decomposition you present to leadership.',
    constraints: [
      'Android traffic share jumped from 40% to 65% this week due to a new paid ad campaign',
      'Need to separate true product impact from acquisition mix shift',
    ],
    timeLimitSec: 60,
    hint: 'Compute the weighted averages for both weeks and check how the 40% -> 65% Android share shift acts as a confounder.',
    diagram: {
      kind: 'metric-chart',
      title: 'Weekly Conversion Rate — Overall vs Platform Segments',
      chartType: 'bar',
      xLabel: 'Segment',
      yLabel: 'Conversion Rate (%)',
      series: [
        {
          name: 'Week 1 (60% iOS / 40% Android)',
          color: '#A855F7',
          points: [
            { x: 'iOS', y: 12.0 },
            { x: 'Android', y: 4.0 },
            { x: 'Overall Blended', y: 8.8 },
          ],
        },
        {
          name: 'Week 2 (35% iOS / 65% Android)',
          color: '#EC4899',
          points: [
            { x: 'iOS', y: 13.2 },
            { x: 'Android', y: 4.8 },
            { x: 'Overall Blended', y: 7.74, anomaly: true },
          ],
        },
      ],
      callout: 'Both platforms improved (+1.2pp iOS, +0.8pp Android), yet blended conversion dropped.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'ds-l2-c1',
          label: 'Identify Simpson\'s Paradox driven by platform traffic mix shift as a confounder',
          weight: 40,
          requiredSpecificity: 'Identify Simpson\'s Paradox (mix shift): Android has a much lower baseline conversion rate (4% vs 12%), so shifting Android\'s traffic share from 40% to 65% drags the blended weighted average down even though both segments improved.',
          expectedConcepts: ['Simpson\'s Paradox', 'mix shift', 'confounder', 'weighted average', 'baseline conversion', 'platform share'],
        },
        {
          id: 'ds-l2-c2',
          label: 'Quantify rate effect vs mix effect via stratified / fixed-weight decomposition',
          weight: 45,
          requiredSpecificity: 'Decompose the aggregate delta into a pure Rate Effect (within-segment lift holding Week 1 weights fixed: ~+1.04pp positive) and a Mix Effect (traffic share shift holding baseline rates fixed: ~-2.0pp negative), e.g., Oaxaca-Blinder / Kitagawa / fixed-weight standardization.',
          expectedConcepts: ['rate effect', 'mix effect', 'fixed-weight', 'stratification', 'decomposition', 'Oaxaca-Blinder', 'Kitagawa', 'within-segment'],
        },
      ],
      depthBonuses: [
        {
          id: 'ds-l2-b1',
          label: 'Verify causal structure (collider vs confounder) and check whether the release caused iOS traffic loss',
          weight: 15,
          requiredSpecificity: 'Point out that we must verify the mix shift truly came from exogenous Android ad spend rather than the product release crashing iOS signups (which would make platform share a post-treatment variable / mediator, not a harmless confounder).',
          expectedConcepts: ['causal DAG', 'exogenous', 'iOS volume', 'post-treatment', 'mediator', 'absolute volume'],
        },
      ],
      redFlags: [
        {
          id: 'ds-l2-rf1',
          label: 'Recommends rolling back the product release immediately based on blended conversion alone',
          triggerPatterns: [
            'roll back the product release because overall conversion dropped',
            'the segment numbers must have a SQL bug',
            'average the two segment percentages equally',
          ],
          penalty: -30,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['run an ML model on it', 'look at correlation not causation without decomposing', 'check data quality broadly'],
    },
    modelAnswer: {
      summary:
        'This is Simpson\'s Paradox caused by Android traffic mix shifting from 40% to 65%; decompose the drop into a positive Rate Effect (+1.04pp) and negative Mix Effect (-2.0pp), while verifying absolute iOS volume did not drop.',
      fullAnswer:
        'This is classic Simpson\'s Paradox driven by acquisition mix shift. Android converts at roughly one-third the baseline rate of iOS (4% vs 12%), so when the paid campaign pushed Android\'s share from 40% to 65%, the blended weighted average fell from 8.8% to 7.74% even though both segments improved. Present leadership with a fixed-weight mix-rate decomposition (Kitagawa / Oaxaca-Blinder): holding Week 1 platform weights constant, the pure product Rate Effect is +1.04 percentage points, while the Traffic Mix Effect is -2.0 percentage points (plus a small interaction term). One critical causal sanity check before declaring victory: confirm absolute iOS traffic stayed flat and the mix shift was purely exogenous Android ad volume rather than the release breaking iOS onboarding.',
      keyElements: [
        {
          id: 'ds-l2-k1',
          phrase: 'Simpson\'s Paradox driven by acquisition mix shift',
          category: 'concept',
          explanation: 'Names the exact statistical phenomenon behind the paradoxical sign flip.',
        },
        {
          id: 'ds-l2-k2',
          phrase: 'fixed-weight mix-rate decomposition',
          category: 'mechanism',
          explanation: 'Separates true product efficacy from acquisition channel composition quantitatively.',
        },
        {
          id: 'ds-l2-k3',
          phrase: 'pure product Rate Effect is +1.04 percentage points',
          category: 'metric',
          explanation: 'Demonstrates exact math (0.6*1.2% + 0.4*0.8% = +1.04pp) rather than hand-waving.',
        },
        {
          id: 'ds-l2-k4',
          phrase: 'confirm absolute iOS traffic stayed flat',
          category: 'tradeoff',
          explanation: 'Rules out the dangerous edge case where a release silently broke iOS top-of-funnel.',
        },
      ],
    },
  },
  {
    id: 'ds-l3-cuped-variance-reduction',
    domainSlug: 'data-science',
    topicSlug: 'experimentation',
    topicName: 'A/B Testing & Experimentation',
    level: 3,
    title: 'Cutting Experiment Runtime in Half with CUPED on Heavy-Tailed Revenue',
    prompt:
      'Power analysis says your checkout A/B test needs 34 days to detect a 1.5% lift in revenue-per-user because enterprise whales create massive variance, but leadership requires a decision in 14 days. Design a statistically valid variance-reduction pipeline using CUPED and outlier handling.',
    constraints: [
      'Max experiment duration: 14 days (fixed horizon)',
      'Target MDE: 1.5% relative lift in revenue/user (80% power, alpha=0.05)',
      'Heavy right-tailed distribution: top 0.1% users drive 18% of variance',
    ],
    timeLimitSec: 90,
    hint: 'Think about the exact CUPED covariate adjustment formula, what makes theta unbiased, how much variance shrinks (`1 - rho^2`), and how to handle extreme whales.',
    diagram: {
      kind: 'pipeline-flow',
      title: 'Variance-Reduced Experiment Analysis Pipeline',
      stages: [
        { id: 's1', label: 'Pre-Exp Window (-28d to 0d)', detail: 'Compute covariate X per user', status: 'normal' },
        { id: 's2', label: 'Raw Revenue Y (14d)', detail: 'Heavy right tail -> 34d required', status: 'bottleneck' },
        { id: 's3', label: 'CUPED Adjustment', detail: 'Y_cuped = Y - theta * (X - E[X])', status: 'normal' },
        { id: 's4', label: 'Outlier Guard & Inference', detail: 'Winsorization + pooled theta check', status: 'normal' },
      ],
      annotation: 'Need >= 58% variance reduction (or equivalent sensitivity gain) to fit within 14 days.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'ds-l3-c1',
          label: 'Specify CUPED formula, theta calculation, and `1 - rho^2` variance reduction',
          weight: 35,
          requiredSpecificity: 'State `Y_cuped = Y - theta * (X - E[X])` where `theta = Cov(Y, X) / Var(X)` using a strictly pre-experiment covariate `X` (e.g., pre-experiment 28-day revenue), reducing variance by factor `(1 - rho^2)` and cutting required sample size/runtime proportionally.',
          expectedConcepts: ['Y - theta', 'Cov(Y, X) / Var(X)', '1 - rho^2', 'pre-experiment', 'correlation', 'unbiased'],
        },
        {
          id: 'ds-l3-c2',
          label: 'Enforce strict pre-treatment independence and pooled theta estimation',
          weight: 25,
          requiredSpecificity: 'Require `X` to be measured strictly BEFORE randomization (zero treatment effect on `X`) and estimate a single pooled `theta` across combined Treatment + Control (or out-of-fold) so `E[Y_cuped_T - Y_cuped_C]` remains an unbiased estimator of the true ATE.',
          expectedConcepts: ['before randomization', 'pooled theta', 'unbiased', 'independent of treatment', 'same theta'],
        },
        {
          id: 'ds-l3-c3',
          label: 'Address heavy right tail via pre-registered winsorization/capping and new-user handling',
          weight: 25,
          requiredSpecificity: 'Apply symmetric, pre-registered winsorization (e.g., capping at the 99.5th/99.9th percentile from historical data) to tame enterprise whale variance while tracking uncapped total revenue as a guardrail, and handle new users with missing `X` via zero/mean imputation + missingness indicator.',
          expectedConcepts: ['winsorization', 'capping', '99.5th', '99.9th', 'whale', 'missing covariate', 'new users', 'guardrail'],
        },
      ],
      depthBonuses: [
        {
          id: 'ds-l3-b1',
          label: 'Extend to multi-covariate regression adjustment (Lin estimator / CUPAC ML predictions)',
          weight: 15,
          requiredSpecificity: 'Note that when single-metric pre-period correlation `rho` is modest (e.g., sparse buyers), combining multiple pre-experiment features via cross-fitted ML predictions (CUPAC / DoorDash method) or OLS with treatment-covariate interaction (Lin 2013 estimator) boosts `R^2` further without bias.',
          expectedConcepts: ['CUPAC', 'ML covariate', 'cross-fitting', 'Lin estimator', 'multiple covariates', 'R^2'],
        },
      ],
      redFlags: [
        {
          id: 'ds-l3-rf1',
          label: 'Uses an in-experiment covariate for CUPED or drops outliers only from Treatment/Control post-hoc',
          triggerPatterns: [
            'use in-experiment page views as X in CUPED',
            'drop whales from the treatment group after seeing the data',
            'raise alpha to 0.15 so it finishes in 14 days',
          ],
          penalty: -35,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['just use bootstrapping to reduce sample size', 'switch to Mann-Whitney for revenue total', 'run an A/A test instead'],
    },
    modelAnswer: {
      summary:
        'Apply CUPED (`Y_cuped = Y - theta*(X - E[X])`) with strictly pre-experiment covariates and a single pooled `theta` to shrink variance by `1 - rho^2`, combined with pre-registered historical winsorization for whale orders.',
      fullAnswer:
        'To compress a 34-day test into 14 days, we need roughly a 59% variance reduction without introducing bias. First, apply CUPED: compute `Y_cuped = Y - theta * (X - E[X])` using pre-experiment user revenue `X` measured strictly before randomization, with a single pooled `theta = Cov(Y, X) / Var(X)` estimated across Treatment and Control combined. Because `E[X_T] = E[X_C]` under randomization, the treatment effect estimate stays unbiased while variance drops by a factor of `1 - rho^2`. Second, tame the heavy right tail with symmetric, pre-registered winsorization at a historical cap (e.g., 99.5th percentile) while monitoring uncapped revenue as a guardrail, and handle new users cleanly with zero/mean imputation plus a missingness flag. If pre-period revenue alone has low `rho` due to sparse purchasing, upgrade to CUPAC—a cross-fitted ML prediction built strictly from pre-experiment features—or Lin\'s regression adjustment to maximize `R^2`.',
      keyElements: [
        {
          id: 'ds-l3-k1',
          phrase: 'Y_cuped = Y - theta * (X - E[X])',
          category: 'mechanism',
          explanation: 'Exact linear control-variate estimator powering CUPED.',
        },
        {
          id: 'ds-l3-k2',
          phrase: 'single pooled `theta = Cov(Y, X) / Var(X)`',
          category: 'concept',
          explanation: 'Guarantees unbiased ATE estimation without leaking treatment assignment into weights.',
        },
        {
          id: 'ds-l3-k3',
          phrase: 'variance drops by a factor of `1 - rho^2`',
          category: 'metric',
          explanation: 'Links covariate correlation directly to required runtime compression.',
        },
        {
          id: 'ds-l3-k4',
          phrase: 'upgrade to CUPAC—a cross-fitted ML prediction built strictly from pre-experiment features',
          category: 'tradeoff',
          explanation: 'Shows Staff-level mastery when single-feature correlation is too weak to hit the 14-day window.',
        },
      ],
    },
  },
  {
    id: 'ds-l4-network-interference-marketplace',
    domainSlug: 'data-science',
    topicSlug: 'causal-inference',
    topicName: 'Causal Inference & Quasi-Experiments',
    level: 4,
    title: 'Two-Sided Marketplace Experiment Leakage & SUTVA Violation',
    prompt:
      'A ride-hailing dispatch algorithm was tested via a 50/50 user-randomized A/B test. Treatment riders saw -18% ETA and +11% completed rides, so the team wants to claim +11% global bookings lift. Inspect the node telemetry, expose why the experiment is severely biased, and redesign the experimental design.',
    constraints: [
      'Driver supply utilization is 94% during peak hours across 18 metro markets',
      'Dispatch algorithm affects how drivers are matched and repositioned',
      'Must estimate true global equilibrium lift within 6 weeks',
    ],
    timeLimitSec: 120,
    hint: 'Check what happened to Control riders\' ETA (+14%) and cancellations (+9%) while sharing the same 94%-utilized driver pool.',
    diagram: {
      kind: 'architecture-graph',
      title: 'Two-Sided Ride-Hailing Experiment — Supply Spillover Telemetry',
      nodes: [
        {
          id: 'assign',
          label: 'User Hash Split',
          sublabel: '50/50 Rider Level',
          type: 'service',
          x: 12,
          y: 50,
          status: 'warning',
          telemetry: {
            'Randomization Unit': 'rider_id',
            'Split': '50% / 50%',
            'SUTVA Status': 'VIOLATED',
          },
        },
        {
          id: 'treat',
          label: 'Treatment Riders',
          sublabel: 'New Priority Dispatch',
          type: 'user',
          x: 44,
          y: 22,
          status: 'healthy',
          telemetry: {
            'ETA Delta': '-18%',
            'Completed Rides': '+11%',
            'Cancellations': '-6%',
          },
        },
        {
          id: 'control',
          label: 'Control Riders',
          sublabel: 'Baseline Dispatch',
          type: 'user',
          x: 44,
          y: 78,
          status: 'critical',
          telemetry: {
            'ETA Delta': '+14% (degraded!)',
            'Completed Rides': '-8% vs pre-period',
            'Cancellations': '+9%',
          },
        },
        {
          id: 'supply',
          label: 'Shared Driver Pool',
          sublabel: 'Supply Constrained',
          type: 'queue',
          x: 78,
          y: 50,
          status: 'critical',
          telemetry: {
            'Driver Utilization': '94% (saturated)',
            'Supply Spillover': 'Severe Cannibalization',
            'Markets': '18 Metro Areas',
          },
        },
      ],
      edges: [
        { from: 'assign', to: 'treat', label: '50% riders', style: 'solid' },
        { from: 'assign', to: 'control', label: '50% riders', style: 'solid' },
        { from: 'treat', to: 'supply', label: 'grabs nearest drivers', style: 'critical' },
        { from: 'control', to: 'supply', label: 'starved of supply', style: 'critical' },
      ],
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'ds-l4-c1',
          label: 'Diagnose SUTVA violation / supply cannibalization double-counting treatment lift',
          weight: 35,
          requiredSpecificity: 'Explain that user-level randomization violates SUTVA (Stable Unit Treatment Value Assumption) under 94% supply utilization: Treatment riders cannibalize nearby drivers from Control riders (pushing Control ETA +14% and cancellations +9%), inflating the apparent +11% lift via negative spillover.',
          expectedConcepts: ['SUTVA', 'network interference', 'cannibalization', 'spillover', 'shared driver pool', 'double counting', 'control degraded'],
        },
        {
          id: 'ds-l4-c2',
          label: 'Redesign using Switchback experiments or Geo/Market Cluster Randomization',
          weight: 30,
          requiredSpecificity: 'Switch randomization unit from user to market-time blocks (**Switchback** alternating Treatment/Control over time windows per market with washout/burn-in buffers to avoid carryover) or **Cluster Randomization** across isolated geo-markets (matched pairs/stratified across the 18 metros).',
          expectedConcepts: ['switchback', 'cluster randomization', 'washout', 'carryover', 'market-level', 'geo-cluster', 'time blocks'],
        },
        {
          id: 'ds-l4-c3',
          label: 'Account for reduced effective sample size with cluster-robust inference / variance reduction',
          weight: 20,
          requiredSpecificity: 'Explain that randomizing at market or time-block level drastically shrinks effective sample size (high intra-cluster correlation), requiring cluster-robust standard errors or randomization/permutation inference plus pre-period covariates (CUPED/matched-pair stratification) to recover power.',
          expectedConcepts: ['effective sample size', 'cluster-robust', 'randomization inference', 'permutation test', 'intra-cluster', 'matched pairs', 'power'],
        },
      ],
      depthBonuses: [
        {
          id: 'ds-l4-b1',
          label: 'Compare bias-variance trade-off between Switchbacks (carryover vs higher power) and Geo-Clusters or Two-Stage designs',
          weight: 15,
          requiredSpecificity: 'Articulate why 18 metro markets alone have low statistical power for pure geo-clustering, making stratified city-hour switchbacks (with 15-30 min washout buffers matching avg trip duration) superior for fast dispatch policies—or citing two-stage / ego-cluster designs to directly measure spillover magnitude.',
          expectedConcepts: ['18 markets low power', 'washout equals trip duration', 'bias-variance', 'two-stage', 'spillover magnitude', 'mixing time'],
        },
      ],
      redFlags: [
        {
          id: 'ds-l4-rf1',
          label: 'Claims +11% lift is real or suggests simply changing split to 90/10 user randomization',
          triggerPatterns: [
            'run a 90/10 user split to fix interference',
            'the +11% lift is valid because p-value is small',
            'randomize by device ID instead of rider ID',
          ],
          penalty: -35,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['use propensity score matching', 'just stratify by city in the user test', 'add more riders'],
    },
    modelAnswer: {
      summary:
        'User-level randomization violates SUTVA under 94% supply utilization because Treatment riders cannibalize drivers from Control; redesign as a market-level Switchback experiment with washout buffers and cluster-robust or randomization inference.',
      fullAnswer:
        'The reported +11% lift is largely an illusion caused by a SUTVA violation and supply cannibalization. Because driver utilization is 94%, Treatment and Control riders compete for the exact same scarce driver pool—Treatment grabs nearby cars while starving Control, whose ETA worsened by +14% and cancellations jumped +9%, creating artificial contrast between groups. To measure true global equilibrium lift across 18 metro markets, pure geo-cluster randomization has very low power (only 18 clusters), so redesign using a market-time Switchback experiment: randomize entire markets between Treatment and Control in multi-hour blocks (stratified by peak/off-peak) with a washout buffer matching typical trip duration (~20–30 minutes) so carryover state clears between switches. Analyze at the market-block level using randomization inference or cluster-robust standard errors, paired with pre-period historical demand covariates (CUPED) to recover statistical power within the 6-week window.',
      keyElements: [
        {
          id: 'ds-l4-k1',
          phrase: 'SUTVA violation and supply cannibalization',
          category: 'concept',
          explanation: 'Names the exact causal inference assumption broken by shared supply.',
        },
        {
          id: 'ds-l4-k2',
          phrase: 'market-time Switchback experiment',
          category: 'mechanism',
          explanation: 'Solves both supply interference and the small-N power limitation of 18 markets.',
        },
        {
          id: 'ds-l4-k3',
          phrase: 'washout buffer matching typical trip duration',
          category: 'tradeoff',
          explanation: 'Controls temporal carryover bias from drivers positioned by the prior block.',
        },
        {
          id: 'ds-l4-k4',
          phrase: 'randomization inference or cluster-robust standard errors',
          category: 'mechanism',
          explanation: 'Prevents severely understated p-values from treating correlated rides as independent.',
        },
      ],
    },
    followUpPrompt:
      'What if the algorithm you are testing changes multi-day driver retention or weekly incentive bonuses rather than single-trip dispatch? Would a 2-hour switchback still work?',
  },
  {
    id: 'ds-l5-peeking-multiple-testing-warroom',
    domainSlug: 'data-science',
    topicSlug: 'causal-inference',
    topicName: 'Causal Inference & Quasi-Experiments',
    level: 5,
    title: 'War-Room: Executive Launch Review with Peeking, 96 Slices & Observational Confounding',
    prompt:
      'In a high-stakes launch review, Growth demands shipping immediately because (1) peeking daily across 12 KPIs x 8 regions hit p=0.031 on Day 5 (now p=0.19 on Day 14), and (2) an unrandomized enterprise early-adopter rollout shows +22% retention in a simple pre/post comparison. Dismantle both claims rigorously and propose the exact inference framework to make a sound ship/no-ship call.',
    constraints: [
      '12 KPIs sliced across 8 geographic regions = 96 hypothesis tests checked daily for 14 days',
      'Enterprise rollout went to 40 opt-in strategic accounts without randomization',
      'Leadership needs a credible decision protocol this quarter',
    ],
    timeLimitSec: 150,
    hint: 'Separate the three distinct statistical failures: optional stopping (peeking), multiplicity (96 tests), and observational self-selection/seasonality in pre-post.',
    diagram: {
      kind: 'metric-chart',
      title: 'Daily Peeked p-Value Trajectory (Region EU-West, KPI #7)',
      chartType: 'line',
      xLabel: 'Experiment Day',
      yLabel: 'Nominal Two-Sided p-Value',
      series: [
        {
          name: 'Observed p-Value',
          color: '#A855F7',
          points: [
            { x: 'D1', y: 0.42 },
            { x: 'D3', y: 0.14 },
            { x: 'D5', y: 0.031, anomaly: true },
            { x: 'D7', y: 0.068 },
            { x: 'D10', y: 0.12 },
            { x: 'D14', y: 0.19 },
          ],
        },
        {
          name: 'Naive alpha = 0.05 Threshold',
          color: '#EF4444',
          points: [
            { x: 'D1', y: 0.05 },
            { x: 'D3', y: 0.05 },
            { x: 'D5', y: 0.05 },
            { x: 'D7', y: 0.05 },
            { x: 'D10', y: 0.05 },
            { x: 'D14', y: 0.05 },
          ],
        },
      ],
      callout: 'Stopping on Day 5 across 96 slices + daily peeking pushes true false-positive rate past 95%.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'ds-l5-c1',
          label: 'Expose peeking / optional stopping inflation and prescribe sequential testing (mSPRT / Group Sequential)',
          weight: 30,
          requiredSpecificity: 'Explain that daily peeking against a fixed p < 0.05 boundary dramatically inflates Type I error (optional stopping), and replace naive peeking with either a fixed-horizon pre-committed readout OR always-valid sequential methods (mSPRT / confidence sequences) or Group Sequential alpha-spending (O\'Brien-Fleming / Lan-DeMets).',
          expectedConcepts: ['peeking', 'optional stopping', 'Type I error', 'mSPRT', 'always-valid', 'Group Sequential', 'O\'Brien-Fleming', 'alpha spending'],
        },
        {
          id: 'ds-l5-c2',
          label: 'Expose 96-slice multiple testing problem and enforce OEC hierarchy + FDR/FWER control',
          weight: 25,
          requiredSpecificity: 'Show that testing 12 KPIs x 8 regions = 96 slices at alpha=0.05 expects ~4.8 false positives under the null; require pre-registering a single primary OEC + guardrails, and applying Benjamini-Hochberg (FDR) or Holm-Bonferroni (FWER) correction for exploratory slices.',
          expectedConcepts: ['multiple testing', '96', 'false positive', 'OEC', 'Benjamini-Hochberg', 'FDR', 'Bonferroni', 'pre-register'],
        },
        {
          id: 'ds-l5-c3',
          label: 'Expose pre/post selection bias in enterprise rollout and prescribe DiD or Synthetic Control',
          weight: 30,
          requiredSpecificity: 'Refute the +22% naive pre/post claim because opt-in early adopters suffer self-selection bias, seasonality, and regression to the mean; estimate causal impact via Difference-in-Differences (verifying pre-treatment parallel trends + placebo tests) or Synthetic Control / Synthetic DiD matched on pre-rollout retention trajectories.',
          expectedConcepts: ['self-selection bias', 'seasonality', 'Difference-in-Differences', 'DiD', 'parallel trends', 'Synthetic Control', 'placebo test'],
        },
      ],
      depthBonuses: [
        {
          id: 'ds-l5-b1',
          label: 'Address Day-5 novelty / day-of-week effects and staggered-adoption DiD pitfalls (Callaway-Sant\'Anna)',
          weight: 15,
          requiredSpecificity: 'Note that stopping on Day 5 misses weekly seasonality (weekday vs weekend cycles) and novelty decay, or note that if the 40 enterprise accounts onboarded on different dates, naive two-way fixed effects DiD is biased and requires staggered DiD (Callaway-Sant\'Anna) or Synthetic DiD.',
          expectedConcepts: ['day-of-week', 'novelty effect', 'staggered', 'Callaway-Sant\'Anna', 'two-way fixed effects', 'Synthetic DiD'],
        },
      ],
      redFlags: [
        {
          id: 'ds-l5-rf1',
          label: 'Approves shipping based on Day-5 p=0.031 or accepts naive pre/post enterprise lift as causal',
          triggerPatterns: [
            'ship it because it hit 0.031 on day 5',
            'the 22% enterprise pre-post jump proves it works',
            'just exclude the days where p-value went back up',
          ],
          penalty: -35,
          hardScoreCap: 40,
        },
      ],
      buzzwordTraps: ['let product intuition decide', 'just use p < 0.01 everywhere blindly', 'run a neural net on the enterprise accounts'],
    },
    modelAnswer: {
      summary:
        'Reject both claims: Day-5 p=0.031 is a classic peeking + 96-slice multiplicity artifact, and the +22% enterprise pre/post is confounded by opt-in selection bias; enforce pre-registered OEC + sequential testing (mSPRT/O\'Brien-Fleming) and evaluate the enterprise rollout with Difference-in-Differences or Synthetic Control.',
      fullAnswer:
        'Neither signal justifies shipping. First, checking 12 KPIs across 8 regions (96 tests) daily against a fixed alpha=0.05 combines multiple testing (expecting nearly 5 false positives per day under the null) with optional stopping (peeking), pushing the family-wise false-positive rate close to 100%—and stopping at Day 5 also ignores weekly day-of-week cycles and novelty decay. To allow early decisions legitimately, pre-register one primary OEC plus guardrails, apply Benjamini-Hochberg FDR or Holm-Bonferroni across exploratory segments, and switch to always-valid sequential testing (mSPRT) or Group Sequential alpha-spending like O\'Brien-Fleming. Second, the +22% enterprise pre/post gain is non-causal because opt-in strategic accounts suffer severe self-selection bias and macro seasonality. Re-estimate the enterprise effect using Difference-in-Differences—strictly validating pre-period parallel trends and running placebo-date tests—or Synthetic Control (or Callaway-Sant\'Anna staggered DiD if accounts adopted on different dates) against matched non-adopting enterprise peers.',
      keyElements: [
        {
          id: 'ds-l5-k1',
          phrase: 'combines multiple testing (expecting nearly 5 false positives per day under the null) with optional stopping',
          category: 'metric',
          explanation: 'Quantifies exactly why Day-5 p=0.031 is noise rather than real lift.',
        },
        {
          id: 'ds-l5-k2',
          phrase: 'always-valid sequential testing (mSPRT) or Group Sequential alpha-spending like O\'Brien-Fleming',
          category: 'mechanism',
          explanation: 'Gives stakeholders a constructive, statistically valid path to continuous monitoring.',
        },
        {
          id: 'ds-l5-k3',
          phrase: 'Benjamini-Hochberg FDR or Holm-Bonferroni',
          category: 'concept',
          explanation: 'Controls error rates across multi-metric and regional slice evaluations.',
        },
        {
          id: 'ds-l5-k4',
          phrase: 'Difference-in-Differences—strictly validating pre-period parallel trends',
          category: 'tradeoff',
          explanation: 'Turns an unrandomized enterprise rollout into a defensible quasi-experimental estimate.',
        },
      ],
    },
    followUpPrompt:
      'Suppose pre-treatment parallel trends fail for the 40 opt-in enterprise accounts because they were already growing faster before rollout. How does Synthetic Control or Synthetic DiD help, and when must you tell leadership the effect is unidentifiable?',
  },
];
