import type { LessonCard } from '@vivavo/shared';

export const AI_LESSONS: LessonCard[] = [
  {
    id: 'ai-lesson-1',
    domainSlug: 'ai',
    order: 1,
    kicker: 'Search & Planning',
    title: 'Priority Anatomy: Dijkstra, Greedy Best-First, A* & Beam Search',
    howToRead:
      'Compare priority formulas: red Greedy ignores path cost `g(n)` (suboptimal), while A* balances `g(n) + h(n)` optimally.',
    actionStep:
      'Use A* with an admissible heuristic (`h(n) <= true cost`) for exact shortest paths; widen beam or add backtracking on dead ends.',
    factSummary:
      'Informed and uninformed search algorithms share the same frontier loop—their behavior comes entirely from the priority function `f(n)` and frontier pruning strategy. Understanding the tension between true cost-so-far `g(n)` and heuristic cost-to-go `h(n)` lets you pick the exact planner for latency vs optimality budgets.',
    keyTakeaways: [
      'Dijkstra (`f = g`) guarantees optimality on non-negative weights but expands radially in all directions regardless of goal location.',
      'Greedy Best-First (`f = h`) races toward the goal fast, but ignores path cost accrued so far and gets trapped in costly detours.',
      'Beam Search bounds memory to width `K` per depth step—ideal for huge sequence/decoding graphs where exact optimality is intractable.',
    ],
    productionTrap:
      'Using Beam Search with a tiny beam width on planning problems with dead-end corridors discards the only feasible path early, causing complete search failure.',
    diagram: {
      kind: 'architecture-graph',
      title: 'Graph Search Frontier Priority Spectrum',
      nodes: [
        {
          id: 'frontier',
          label: 'Open Frontier',
          sublabel: 'Priority Queue f(n)',
          type: 'queue',
          x: 14,
          y: 50,
          status: 'healthy',
          telemetry: {
            'Core Loop': 'Pop min f(n) -> Expand',
            'Knob': 'Balance g(n) vs h(n)',
          },
        },
        {
          id: 'dijkstra',
          label: 'Dijkstra',
          sublabel: 'f(n) = g(n)',
          type: 'service',
          x: 56,
          y: 18,
          status: 'healthy',
          telemetry: {
            'Optimal': 'Yes (edges >= 0)',
            'Speed': 'Slow (blind expansion)',
            'Memory': 'O(|V|) frontier',
          },
        },
        {
          id: 'astar',
          label: 'A* Search',
          sublabel: 'f(n) = g(n) + h(n)',
          type: 'model',
          x: 56,
          y: 48,
          status: 'healthy',
          telemetry: {
            'Optimal': 'If h(n) valid',
            'Speed': 'Goal-directed & tight',
            'Best For': 'Routing & Robotics',
          },
        },
        {
          id: 'greedy',
          label: 'Greedy / Beam',
          sublabel: 'f(n) = h(n) / Top-K',
          type: 'service',
          x: 56,
          y: 80,
          status: 'warning',
          telemetry: {
            'Optimal': 'No (heuristic-only)',
            'Speed': 'Very fast / Fixed RAM',
            'Risk': 'Local minima / dead-ends',
          },
        },
      ],
      edges: [
        { from: 'frontier', to: 'dijkstra', label: 'exact cost only', style: 'solid' },
        { from: 'frontier', to: 'astar', label: 'cost + estimate', style: 'solid' },
        { from: 'frontier', to: 'greedy', label: 'estimate / prune K', style: 'dashed' },
      ],
    },
    readTimeSec: 30,
  },
  {
    id: 'ai-lesson-2',
    domainSlug: 'ai',
    order: 2,
    kicker: 'Bandits & Exploration',
    title: 'Regret Scaling: Epsilon-Greedy vs UCB vs Thompson Sampling',
    howToRead:
      'Red Epsilon-Greedy climbs linearly forever because fixed epsilon keeps wasting traffic on losing arms; Thompson flattens.',
    actionStep:
      'Use Thompson Sampling for delayed/batch updates so randomized posterior draws explore in parallel without traffic herding.',
    factSummary:
      'Sequential decision systems must balance gathering information about uncertain actions against exploiting known high-reward ones. Fixed epsilon-greedy wastes constant traffic on provably bad arms forever, whereas uncertainty-aware policies concentrate exploration strictly on plausible contenders.',
    keyTakeaways: [
      'Constant epsilon-greedy incurs linear cumulative regret `O(T)` because it never stops sampling dominated arms.',
      'UCB adds an explicit upper confidence bonus (`mean + c * sqrt(ln(t) / n_a)`) to explore uncertain arms deterministically with `O(log T)` regret.',
      'Thompson Sampling draws from each arm\'s posterior reward distribution—naturally resilient to batched updates and delayed feedback.',
    ],
    productionTrap:
      'Deploying deterministic UCB with hourly batch updates causes every user in that hour to hit the exact same arm, creating massive traffic spikes and zero parallel exploration.',
    diagram: {
      kind: 'metric-chart',
      title: 'Cumulative Regret Over Time — 10-Arm Bandit',
      chartType: 'line',
      xLabel: 'Decision Rounds',
      yLabel: 'Cumulative Regret (Lower is Better)',
      series: [
        {
          name: 'Constant Eps-Greedy (0.1)',
          color: '#F43F5E',
          points: [
            { x: '2k', y: 95 },
            { x: '6k', y: 270 },
            { x: '10k', y: 450, anomaly: true },
            { x: '15k', y: 675, anomaly: true },
            { x: '20k', y: 900, anomaly: true },
          ],
        },
        {
          name: 'UCB1',
          color: '#FB923C',
          points: [
            { x: '2k', y: 78 },
            { x: '6k', y: 122 },
            { x: '10k', y: 148 },
            { x: '15k', y: 168 },
            { x: '20k', y: 182 },
          ],
        },
        {
          name: 'Thompson Sampling',
          color: '#10B981',
          points: [
            { x: '2k', y: 55 },
            { x: '6k', y: 82 },
            { x: '10k', y: 96 },
            { x: '15k', y: 108 },
            { x: '20k', y: 116 },
          ],
        },
      ],
      callout: 'Fixed epsilon-greedy accumulates linear regret forever; UCB and Thompson flatten logarithmically.',
    },
    readTimeSec: 30,
  },
  {
    id: 'ai-lesson-3',
    domainSlug: 'ai',
    order: 3,
    kicker: 'RL Architecture',
    title: 'On-Policy Stability vs Off-Policy Sample Efficiency',
    howToRead:
      'Notice the amber off-policy Replay/Target stage: stale replay + single Q-net drives runaway maximization overestimation.',
    actionStep:
      'Use clipped double-Q (`min(Q1, Q2)`) + Polyak target networks (SAC/TD3) for off-policy, or PPO clip for cheap simulators.',
    factSummary:
      'Choosing between PPO (on-policy) and SAC/TD3 (off-policy) is a direct trade-off between simulator cost and training stability. Off-policy replay buffers reuse every transition dozens of times, but trigger Sutton\'s "Deadly Triad" (function approximation + bootstrapping + off-policy data) that can cause Q-values to diverge.',
    keyTakeaways: [
      'Use On-Policy (PPO) when rollouts are cheap and parallelizable (simulators, RLHF); clipped surrogate objectives keep updates rock-solid.',
      'Use Off-Policy (SAC, TD3) when environment steps are expensive (robotics, physical ops) and you need 10x better sample efficiency.',
      'Stabilize off-policy critics with twin clipped Q-networks (mitigating max-operator overestimation bias) and slow Polyak target networks.',
    ],
    productionTrap:
      'Using a single Q-network with aggressive update-to-data ratios in continuous control causes runaway Q-value overestimation long before episode reward collapses.',
    diagram: {
      kind: 'pipeline-flow',
      title: 'RL Policy Optimization Loop — Stability vs Efficiency',
      stages: [
        { id: 'rl1', label: 'Rollout Worker', detail: 'Collect (s, a, r, s\') tuples', status: 'normal' },
        { id: 'rl2', label: 'Buffer Policy', detail: 'On-policy discard vs Off-policy replay', status: 'bottleneck' },
        { id: 'rl3', label: 'Critic / Advantage', detail: 'GAE (PPO) vs Twin-Q target (SAC)', status: 'normal' },
        { id: 'rl4', label: 'Policy Update', detail: 'Clipped trust region / Entropy reg', status: 'normal' },
      ],
      annotation: 'Cheap sim -> PPO stability; Expensive real/slow steps -> Off-policy replay + twin critics.',
    },
    readTimeSec: 30,
  },
  {
    id: 'ai-lesson-4',
    domainSlug: 'ai',
    order: 4,
    kicker: 'Uncertainty Quantification',
    title: 'Separating Aleatoric Noise from Epistemic Ignorance',
    howToRead:
      'Focus lines decompose total entropy: high ensemble disagreement (`epistemic`) proves the input is Out-of-Distribution.',
    actionStep:
      'Gate high-stakes actions on ensemble variance / mutual information rather than raw `max(softmax)`, which overfires on OOD.',
    factSummary:
      'A single point prediction cannot tell an autonomous controller whether a risk comes from inherent randomness or from entering completely uncharted territory. Decomposing predictive variance via deep ensembles separates irreducible **aleatoric** noise from reducible **epistemic** uncertainty.',
    keyTakeaways: [
      'Aleatoric uncertainty = irreducible environment noise (e.g., coin flip or sensor static); collecting more data will not shrink it.',
      'Epistemic uncertainty = model disagreement caused by sparse training coverage; more data shrinks it, and spikes signal OOD states.',
      'Trigger human handoff or conservative fallback specifically on high *epistemic* disagreement—not merely on noisy high-aleatoric regimes.',
    ],
    productionTrap:
      'Using raw softmax confidence (`max(probs)`) as an OOD detector fails catastrophically: deep neural networks routinely output 0.99 confidence on completely out-of-distribution inputs.',
    diagram: {
      kind: 'code-cloze',
      title: 'safety/uncertainty_gate.py — Ensemble Variance Decomposition',
      language: 'python',
      lines: [
        { lineNo: 1, code: 'def route_with_uncertainty(ensemble, x, epistemic_cap: float):', highlight: 'normal' },
        { lineNo: 2, code: '    # Each member predicts (mean_i, variance_i) for input state x', highlight: 'normal' },
        { lineNo: 3, code: '    means, vars_ = zip(*(m.predict_dist(x) for m in ensemble))', highlight: 'normal' },
        { lineNo: 4, code: '    aleatoric = float(np.mean(vars_))   # irreducible data noise', highlight: 'normal' },
        { lineNo: 5, code: '    epistemic = float(np.var(means))    # model disagreement (OOD signal!)', highlight: 'focus' },
        { lineNo: 6, code: '    if epistemic > epistemic_cap:', highlight: 'focus' },
        { lineNo: 7, code: '        return safe_fallback_policy(x)  # defer before acting blindly', highlight: 'focus' },
        { lineNo: 8, code: '    return act_from_mean(float(np.mean(means)), aleatoric)', highlight: 'normal' },
      ],
      blanks: [],
    },
    readTimeSec: 35,
  },
  {
    id: 'ai-lesson-5',
    domainSlug: 'ai',
    order: 5,
    kicker: 'RL Diagnostics',
    title: 'Auditing RL Eval Logs: Terminated vs Truncated & Proxy Gaming',
    howToRead:
      'Log shows `truncated=True` masked as `done=1` (zeroing bootstrap value) while proxy reward spikes as true KPI drops.',
    actionStep:
      'Bootstrap critic targets on `truncated` time-limits (`mask = 1 - terminated`) and audit proxy vs true business KPI separately.',
    factSummary:
      'High shaped training return frequently masks catastrophic real-world policy bugs. Auditing per-component reward breakdowns alongside episode end reasons catches asymmetric shaping exploits and time-limit bootstrapping errors before deployment.',
    keyTakeaways: [
      'Always separate `terminated` (true absorbing end state: zero future return) from `truncated` (artificial horizon cutoff: must still bootstrap `V(s\')`).',
      'Use Potential-Based Reward Shaping (`F = gamma * Phi(s\') - Phi(s)`) so dense intermediate signals never create profitable oscillation cycles.',
      'Gate checkpoint promotion strictly on true task KPIs and safety violation counters—never on aggregate shaped reward.',
    ],
    productionTrap:
      'Combining `terminated or truncated` into a single `done` mask teaches the critic that states near the shift timeout have zero value, distorting behavior throughout the episode.',
    diagram: {
      kind: 'terminal-log',
      title: 'RL Policy Audit — Spotting Proxy Gaming & Bootstrapping Bugs',
      command: 'rl-audit --decompose-rewards --check-termination',
      environment: 'rl-eval-harness',
      lines: [
        { level: 'metric', text: 'Rule 1: Decompose reward terms -> if shaping > 50% of total return, check for cycle farming' },
        { level: 'warn', text: 'Rule 2: Compare Shaped Return vs True Business KPI -> diverging curves signal reward hacking' },
        { level: 'highlight', text: 'Rule 3: Verify TD mask uses (1 - terminated), NOT (1 - (terminated or truncated))' },
        { level: 'info', text: 'Rule 4: Inspect episode end distribution (Goal vs Collision vs TimeLimit) every checkpoint' },
      ],
      callout: 'Decomposing reward components and episode-end types catches reward hacking orders of magnitude earlier than scalar return curves.',
    },
    readTimeSec: 30,
  },
  {
    id: 'ai-lesson-6',
    domainSlug: 'ai',
    order: 6,
    kicker: 'Safe Control',
    title: 'State-Action Coverage Heatmaps & Deterministic Action Shields',
    howToRead:
      'The highlighted zero-support cell (`0` visits) shows where offline RL extrapolates optimistically into dangerous boundary actions.',
    actionStep:
      'Add a deterministic runtime Safety Shield clamping out-of-support actions to vetted fallback bounds plus conservative Q penalties.',
    factSummary:
      'Neural policies trained offline extrapolate unpredictably outside their historical state-action support. Production control systems visualize visitation coverage and enforce hard safety invariants with a deterministic shield outside the learned network.',
    keyTakeaways: [
      'Never rely solely on soft negative reward penalties to enforce hard safety or regulatory invariants—wrap policies in a deterministic Action Shield / Control Barrier Function.',
      'Combine pessimistic offline RL (CQL/IQL) with an OOD state-support detector that hands off smoothly to a vetted PID/rule fallback.',
      'When a shield overrides an action, log both `a_proposed` and `a_executed` so downstream offline retraining accurately understands safe boundaries.',
    ],
    productionTrap:
      'Allowing an unshielded offline RL controller to act in zero-support boundary states lets optimistic Q-value extrapolation trigger extreme, never-observed actions during tail events.',
    diagram: {
      kind: 'matrix-heatmap',
      title: 'Offline Dataset Support Density (%) — Operating Regime × Action Band',
      xAxisLabel: 'Actuator Command',
      yAxisLabel: 'Operating Regime',
      colLabels: ['Safe-Max', 'Nominal', 'Aggressive', 'Extreme'],
      rowLabels: ['Normal Load', 'High Load', 'Peak Stress', 'Unseen OOD'],
      values: [
        [18, 52, 24, 6],
        [26, 48, 21, 5],
        [44, 39, 14, 3],
        [0, 0, 0, 0],
      ],
      unit: '% data',
      highlightCell: {
        row: 3,
        col: 3,
        note: '0% historical coverage in Unseen OOD -> enforce Action Shield + automatic fallback to deterministic controller!',
      },
      callout: 'Zero-support cells require hard runtime action shields and OOD handoff—never unguarded neural extrapolation.',
    },
    readTimeSec: 30,
  },
];
