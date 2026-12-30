import type { ServerQuestion } from '@vivavo/shared';

export const AI_QUESTIONS: ServerQuestion[] = [
  {
    id: 'ai-l1-astar-admissible-heuristic',
    domainSlug: 'ai',
    topicSlug: 'search-planning',
    topicName: 'Search, Planning & Heuristics',
    level: 1,
    title: 'Fixing Suboptimal Warehouse Robot Paths in A* Search',
    prompt:
      'After an engineer tweaked the A* pathfinder to run faster, warehouse robots started taking 40% longer detours around aisles. Speak the exact fix for the two blanks and explain the mathematical property required for A* graph search to guarantee optimal shortest paths.',
    constraints: [
      'Grid graph with 4-directional movement and uniform positive edge costs >= 1',
      'Must guarantee shortest-path optimality without re-expanding closed nodes unnecessarily',
    ],
    timeLimitSec: 45,
    hint: 'Compare `2.5 * manhattan(...)` against true remaining cost, and recall the two heuristic properties: admissibility and consistency.',
    diagram: {
      kind: 'code-cloze',
      title: 'planner/astar_router.py — Broken Priority Score',
      language: 'python',
      lines: [
        { lineNo: 1, code: 'def astar_priority(g_cost: float, pos: Point, goal: Point) -> float:', highlight: 'normal' },
        { lineNo: 2, code: '    # BUGGY: h = 2.5 * manhattan_distance(pos, goal)  # overestimates!', highlight: 'bug' },
        { lineNo: 3, code: '    h = ___1___(pos, goal)  # never overestimates true cost', highlight: 'blank' },
        { lineNo: 4, code: '    # Required property for optimal graph search without re-expansion: ___2___', highlight: 'blank' },
        { lineNo: 5, code: '    return g_cost + h', highlight: 'focus' },
      ],
      blanks: [
        { id: 'blank-1', placeholder: '___1___', label: 'Unweighted admissible heuristic' },
        { id: 'blank-2', placeholder: '___2___', label: 'Triangle-inequality heuristic property' },
      ],
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'ai-l1-c1',
          label: 'Remove the 2.5x multiplier to restore an admissible heuristic (h(n) <= h*(n))',
          weight: 45,
          requiredSpecificity: 'Fill blank 1 with unweighted `manhattan_distance` (removing the `2.5 *` inflation) and explain **admissibility**: `h(n) <= h*(n)`, meaning the heuristic must never overestimate the true shortest remaining cost to the goal.',
          expectedConcepts: ['manhattan_distance', 'remove 2.5', 'admissible', 'never overestimate', 'h(n) <= h*(n)', 'true remaining cost'],
        },
        {
          id: 'ai-l1-c2',
          label: 'Identify consistency (monotonicity / triangle inequality) for A* graph search optimality',
          weight: 40,
          requiredSpecificity: 'Fill blank 2 with **consistent** (monotonic) heuristic: `h(n) <= c(n, n\') + h(n\')`, ensuring `f(n)` is non-decreasing along paths so closed nodes never need re-expansion in graph search.',
          expectedConcepts: ['consistent', 'monotonic', 'triangle inequality', 'non-decreasing', 'closed set', 're-expansion'],
        },
      ],
      depthBonuses: [
        {
          id: 'ai-l1-b1',
          label: 'Connect `w * h(n)` to Weighted A* bounded suboptimality trade-off',
          weight: 15,
          requiredSpecificity: 'Explain that multiplying an admissible heuristic by `w > 1` is Weighted A*, which speeds up expansion at the cost of bounded suboptimality up to factor `w` (e.g., `w=1.2` caps path inflation at <=20% instead of `w=2.5`).',
          expectedConcepts: ['Weighted A*', 'bounded suboptimality', 'factor w', 'speed vs optimality', 'epsilon-admissible'],
        },
      ],
      redFlags: [
        {
          id: 'ai-l1-rf1',
          label: 'Claims overestimating h(n) still finds optimal paths or recommends switching to DFS',
          triggerPatterns: [
            'multiplying by 2.5 still guarantees the shortest path',
            'admissible means h(n) is greater than or equal to true cost',
            'replace A* with depth-first search for shortest paths',
          ],
          penalty: -35,
          hardScoreCap: 40,
        },
      ],
      buzzwordTraps: ['just use a neural network to route', 'switch to greedy best-first search', 'increase priority queue size'],
    },
    modelAnswer: {
      summary:
        'Remove the `2.5x` inflation to use unweighted `manhattan_distance`—an admissible (`h(n) <= h*(n)`) and consistent heuristic—so A* graph search guarantees optimal shortest paths without re-expanding closed nodes.',
      fullAnswer:
        'Fill blank 1 with unweighted `manhattan_distance` and blank 2 with `consistent` (monotonic). Multiplying Manhattan distance by 2.5 violates admissibility (`h(n) <= h*(n)`): because it overestimates the true remaining cost, A* pops a suboptimal goal path off the open heap before exploring the true shortest route, creating 40% detours. On a 4-directional grid with edge costs >= 1, unweighted `manhattan_distance` is both admissible and consistent (`h(n) <= c(n, n\') + h(n\')`), guaranteeing optimal graph search without ever needing to re-expand closed nodes. If the team genuinely needs faster expansions under tight latency, use Weighted A* with a small bounded weight like `w = 1.15`, which mathematically caps path suboptimality at 15% rather than 2.5x.',
      keyElements: [
        {
          id: 'ai-l1-k1',
          phrase: 'violates admissibility (`h(n) <= h*(n)`)',
          category: 'concept',
          explanation: 'Names the exact mathematical guarantee broken by the 2.5x scaling factor.',
        },
        {
          id: 'ai-l1-k2',
          phrase: 'consistent (`h(n) <= c(n, n\') + h(n\')`)',
          category: 'mechanism',
          explanation: 'Guarantees optimal graph search without re-opening closed states.',
        },
        {
          id: 'ai-l1-k3',
          phrase: 'pops a suboptimal goal path off the open heap before exploring the true shortest route',
          category: 'mechanism',
          explanation: 'Traces the concrete algorithmic failure inside the A* open set.',
        },
        {
          id: 'ai-l1-k4',
          phrase: 'Weighted A* with a small bounded weight like `w = 1.15`',
          category: 'tradeoff',
          explanation: 'Shows production pragmatism when trading strict optimality for bounded speedup.',
        },
      ],
    },
  },
  {
    id: 'ai-l2-rl-reward-hacking',
    domainSlug: 'ai',
    topicSlug: 'reinforcement-learning',
    topicName: 'Reinforcement Learning & Control',
    level: 2,
    title: 'RL Dispatch Policy Farming Intermediate Rewards While Crashing Deliveries',
    prompt:
      'Your PPO delivery-dispatch agent shows episode return soaring from +120 to +940 over 50k training steps, yet actual On-Time Delivery Rate collapsed from 92% to 41% in simulation. The reward gives +5 each time an order is reassigned to a closer courier and +50 on delivery. Diagnose the failure and specify the mathematically sound fix.',
    constraints: [
      'Sparse terminal delivery reward (+50) takes 30–60 steps, making exploration slow without shaping',
      'Must preserve the true optimal delivery policy without allowing reward loops',
    ],
    timeLimitSec: 60,
    hint: 'Trace what happens when the agent bounces an order back and forth between two couriers to collect +5 repeatedly, and recall Ng, Harada & Russell\'s theorem on reward shaping.',
    diagram: {
      kind: 'metric-chart',
      title: 'PPO Training Curve — Return vs True On-Time Delivery KPI',
      chartType: 'line',
      xLabel: 'Training Steps (k)',
      yLabel: 'Normalized Score',
      series: [
        {
          name: 'Episode Return (x10)',
          color: '#FB923C',
          points: [
            { x: '0k', y: 12 },
            { x: '10k', y: 28 },
            { x: '20k', y: 46 },
            { x: '30k', y: 69, anomaly: true },
            { x: '40k', y: 84, anomaly: true },
            { x: '50k', y: 94, anomaly: true },
          ],
        },
        {
          name: 'On-Time Delivery (%)',
          color: '#F43F5E',
          points: [
            { x: '0k', y: 92 },
            { x: '10k', y: 89 },
            { x: '20k', y: 74, anomaly: true },
            { x: '30k', y: 55, anomaly: true },
            { x: '40k', y: 44, anomaly: true },
            { x: '50k', y: 41, anomaly: true },
          ],
        },
      ],
      callout: 'Agent discovered an infinite +5 reassignment cycle worth +900 vs +50 for actually delivering.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'ai-l2-c1',
          label: 'Diagnose reward hacking / specification gaming via positive-cycle reassignment farming',
          weight: 35,
          requiredSpecificity: 'Identify **reward hacking** (specification gaming / Goodhart\'s Law): paying an unpenalized +5 per reassignment creates a positive-reward cycle where bouncing orders repeatedly yields +940 vs only +50 for completing delivery.',
          expectedConcepts: ['reward hacking', 'specification gaming', 'Goodhart', 'positive cycle', 'loop', 'farming +5', 'bounce'],
        },
        {
          id: 'ai-l2-c2',
          label: 'Replace ad-hoc shaping with Potential-Based Reward Shaping (PBRS)',
          weight: 35,
          requiredSpecificity: 'Use **Potential-Based Reward Shaping** (`F(s, s\') = gamma * Phi(s\') - Phi(s)`, e.g., where `Phi(s)` is negative remaining distance/ETA to drop-off), which mathematically guarantees telescoping cycles sum to <= 0 and preserves the exact optimal policy of the true MDP.',
          expectedConcepts: ['Potential-Based Reward Shaping', 'PBRS', 'gamma * Phi(s\') - Phi(s)', 'preserves optimal policy', 'telescoping', 'potential function'],
        },
        {
          id: 'ai-l2-c3',
          label: 'Add true operational costs (per-step/reassignment penalty) and gate training on business KPIs',
          weight: 15,
          requiredSpecificity: 'Include real action/time costs (reassignment friction penalty + late-delivery SLA penalty) and evaluate/select checkpoints on true business KPIs (On-Time Delivery Rate), never raw shaped return.',
          expectedConcepts: ['step penalty', 'reassignment cost', 'SLA penalty', 'checkpoint selection', 'true KPI', 'On-Time Delivery'],
        },
      ],
      depthBonuses: [
        {
          id: 'ai-l2-b1',
          label: 'Explain setting Phi(s_terminal) = 0 to avoid terminal-state shaping bugs or combining with curriculum/behavior cloning warm-start',
          weight: 15,
          requiredSpecificity: 'Note the classic PBRS implementation pitfall—`Phi(s_terminal)` must be strictly `0` so the agent is not incentivized to delay termination—or mention warm-starting PPO via behavior cloning from heuristic dispatch logs so dense ad-hoc shaping is unnecessary.',
          expectedConcepts: ['Phi(terminal) = 0', 'delay termination', 'behavior cloning', 'imitation warm-start', 'Ng Harada Russell'],
        },
      ],
      redFlags: [
        {
          id: 'ai-l2-rf1',
          label: 'Suggests lowering the learning rate, training longer, or raising the delivery reward to +10,000 without removing the positive cycle',
          triggerPatterns: [
            'train PPO for more steps so it learns to deliver',
            'lower the learning rate or tune PPO clip ratio',
            'keep the +5 reassignment reward and just increase exploration',
          ],
          penalty: -35,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['switch from PPO to SAC to fix reward hacking', 'add a bigger Transformer backbone', 'normalize rewards automatically'],
    },
    modelAnswer: {
      summary:
        'The agent is reward hacking a positive-sum reassignment loop (+5 forever beats +50 once); replace ad-hoc milestones with Potential-Based Reward Shaping (`gamma * Phi(s\') - Phi(s)`), add explicit reassignment/time costs, and select checkpoints strictly on On-Time Delivery Rate.',
      fullAnswer:
        'This is classic reward hacking (specification gaming): paying +5 every time an order is reassigned without subtracting progress when it moves away creates a positive-reward cycle where bouncing an order repeatedly nets +940 versus just +50 for completing delivery. Fix the shaping mathematically using Potential-Based Reward Shaping (`F(s, s\') = gamma * Phi(s\') - Phi(s)`), where `Phi(s)` is the negative remaining ETA to the customer and `Phi(s_terminal) = 0` so the agent never profits from looping or delaying completion—preserving the exact optimal policy of the unshaped MDP. Pair that with real operational costs (a small reassignment friction penalty and SLA lateness penalty), warm-start from heuristic logs via behavior cloning if sparse exploration is still slow, and always gate checkpoint promotion on true On-Time Delivery Rate rather than shaped episode return.',
      keyElements: [
        {
          id: 'ai-l2-k1',
          phrase: 'classic reward hacking (specification gaming)',
          category: 'concept',
          explanation: 'Correctly diagnoses the divergence between return (+940) and business KPI (41%).',
        },
        {
          id: 'ai-l2-k2',
          phrase: 'Potential-Based Reward Shaping (`F(s, s\') = gamma * Phi(s\') - Phi(s)`)',
          category: 'mechanism',
          explanation: 'Provides the exact invariant shaping theorem that eliminates positive cycles.',
        },
        {
          id: 'ai-l2-k3',
          phrase: '`Phi(s_terminal) = 0` so the agent never profits from looping or delaying completion',
          category: 'tradeoff',
          explanation: 'Catches the subtle boundary bug that trips up real-world PBRS implementations.',
        },
        {
          id: 'ai-l2-k4',
          phrase: 'gate checkpoint promotion on true On-Time Delivery Rate',
          category: 'metric',
          explanation: 'Ensures proxy reward metrics never silently override real-world task success.',
        },
      ],
    },
  },
  {
    id: 'ai-l3-mcts-latency-budget',
    domainSlug: 'ai',
    topicSlug: 'search-planning',
    topicName: 'Search, Planning & Heuristics',
    level: 3,
    title: 'Anytime Neural-Guided MCTS Under a Hard 50ms Decision Budget',
    prompt:
      'You are building a real-time tactical planner for an autonomous routing/game engine with branching factor >80 and noisy stochastic transitions, under a hard 50ms wall-clock budget per action. Vanilla MCTS with random rollouts only finishes 12 simulations in 50ms and plays erratically. Redesign the search pipeline.',
    constraints: [
      'Hard decision deadline: 50ms wall-clock per turn (anytime guarantee)',
      'Branching factor > 80 with stochastic environment transitions',
      'Single L4/A10G GPU available for batched neural inference',
    ],
    timeLimitSec: 90,
    hint: 'Think about replacing random rollouts with a neural policy+value network (PUCT), progressive widening/pruning for high branching, batched leaf evaluation with virtual loss, and subtree reuse.',
    diagram: {
      kind: 'pipeline-flow',
      title: 'Real-Time Planner — 50ms Anytime MCTS Architecture',
      stages: [
        { id: 's1', label: 'Subtree Reuse', detail: 'Carry over matching child subtree from T-1', status: 'normal' },
        { id: 's2', label: 'PUCT Selection + Virtual Loss', detail: 'Select K parallel leaves across 80+ branches', status: 'bottleneck' },
        { id: 's3', label: 'Batched Policy/Value Net', detail: 'Replace slow random rollouts on GPU', status: 'normal' },
        { id: 's4', label: '50ms Cutoff -> Argmax N(s,a)', detail: 'Return highest-visit-count root action', status: 'normal' },
      ],
      annotation: 'Vanilla single-threaded random rollouts complete only 12 sims/50ms -> severe under-exploration.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'ai-l3-c1',
          label: 'Replace random rollouts with a neural Policy + Value network guided by PUCT',
          weight: 30,
          requiredSpecificity: 'Eliminate expensive random rollouts by evaluating leaf states with a fast Policy+Value neural network and guiding tree selection via PUCT (`Q(s,a) + c * P(s,a) * sqrt(N(s)) / (1 + N(s,a))`), focusing simulations on high-prior moves out of the 80+ branches.',
          expectedConcepts: ['PUCT', 'policy and value network', 'replace random rollouts', 'prior P(s,a)', 'AlphaZero', 'value head'],
        },
        {
          id: 'ai-l3-c2',
          label: 'Batch GPU leaf evaluations with Virtual Loss and reuse subtrees across turns',
          weight: 30,
          requiredSpecificity: 'Use multi-leaf batching with **Virtual Loss** (temporarily penalizing in-flight paths so parallel selections diversify into a GPU batch of e.g. 16-32 leaves) plus **subtree reuse** across consecutive steps so prior search effort is not thrown away every 50ms.',
          expectedConcepts: ['batched evaluation', 'virtual loss', 'subtree reuse', 'tree reuse', 'parallel MCTS', 'GPU batch'],
        },
        {
          id: 'ai-l3-c3',
          label: 'Enforce strict 50ms anytime termination and handle stochasticity / high branching',
          weight: 25,
          requiredSpecificity: 'Enforce a hard wall-clock timer (e.g., stop launching batches at 44ms) returning the **most-visited root action** `argmax N(s,a)` (more robust than raw max Q), and handle branching >80 + stochasticity via top-K prior pruning / progressive widening and chance nodes (or open-loop MCTS).',
          expectedConcepts: ['most-visited', 'visit count', 'argmax N', 'anytime', 'progressive widening', 'top-K pruning', 'chance nodes', 'open-loop'],
        },
      ],
      depthBonuses: [
        {
          id: 'ai-l3-b1',
          label: 'Cite transposition table / state caching or TensorRT FP16 compilation to maximize sims/50ms',
          weight: 15,
          requiredSpecificity: 'Mention compiling the compact Policy+Value net to TensorRT FP16/INT8 + caching evaluated states in a transposition table / LRU cache so repeated stochastic states skip GPU inference entirely.',
          expectedConcepts: ['TensorRT', 'FP16', 'transposition table', 'state cache', 'LRU cache', 'pondering'],
        },
      ],
      redFlags: [
        {
          id: 'ai-l3-rf1',
          label: 'Suggests full Minimax / exhaustive depth search across branching factor 80 or picking action by highest single-visit Q',
          triggerPatterns: [
            'use alpha-beta minimax to search 6 plies deep',
            'pick the action with highest Q even if visited once',
            'run batch size 1 on GPU for each simulation',
          ],
          penalty: -30,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['just use GPT-4 as the planner in 50ms', 'increase the budget to 5 seconds', 'run more random rollouts'],
    },
    modelAnswer: {
      summary:
        'Replace random rollouts with a TensorRT-compiled Policy+Value network using PUCT, batch parallel GPU leaf evaluations via Virtual Loss, reuse the matching subtree between turns, handle branching/stochasticity with progressive widening or chance nodes, and terminate cleanly at 50ms returning the highest-visit-count action.',
      fullAnswer:
        'To turn 12 noisy rollouts into hundreds of high-signal simulations inside 50ms, first eliminate random rollouts completely: evaluate leaf nodes with a compact, TensorRT FP16 Policy+Value network and guide selection with PUCT (`Q(s,a) + c * P(s,a) * sqrt(N(s)) / (1 + N(s,a))`) so search focuses on promising moves rather than wasting visits across 80+ weak branches. Second, saturate the GPU by collecting batches of 16–32 leaves using Virtual Loss (temporarily down-weighting in-flight edges so parallel traversals explore distinct leaves) and cache repeated states in a transposition table. Third, handle stochastic dynamics with chance nodes or progressive widening and retain the matching child subtree from turn `T-1` via subtree reuse. Finally, enforce a strict wall-clock cutoff (e.g., 45ms) and select the root action with the highest visit count `argmax N(s,a)` rather than raw max Q, which is far more robust to noisy single-visit outliers.',
      keyElements: [
        {
          id: 'ai-l3-k1',
          phrase: 'Policy+Value network and guide selection with PUCT',
          category: 'mechanism',
          explanation: 'Replaces expensive high-variance rollouts with focused neural-guided search.',
        },
        {
          id: 'ai-l3-k2',
          phrase: 'batches of 16–32 leaves using Virtual Loss',
          category: 'tradeoff',
          explanation: 'Unlocks GPU throughput inside MCTS without all threads collapsing onto the same leaf.',
        },
        {
          id: 'ai-l3-k3',
          phrase: 'chance nodes or progressive widening and retain the matching child subtree',
          category: 'concept',
          explanation: 'Addresses both stochastic transitions and amortization across the 50ms turns.',
        },
        {
          id: 'ai-l3-k4',
          phrase: 'highest visit count `argmax N(s,a)` rather than raw max Q',
          category: 'metric',
          explanation: 'Prevents erratic action selection caused by noisy outlier value estimates.',
        },
      ],
    },
  },
  {
    id: 'ai-l4-agent-loop-runaway',
    domainSlug: 'ai',
    topicSlug: 'multi-agent-systems',
    topicName: 'Multi-Agent & Tool-Use Orchestration',
    level: 4,
    title: 'Runaway Autonomous Tool-Using Agent Architecture Critique',
    prompt:
      'Your autonomous finance-ops agent (ReAct loop + ERP tool access) costs $4.80/task (budget: <$0.25), enters reasoning loops on 27% of tasks, and caused duplicate vendor refunds during an ERP rate-limit spike. Inspect the telemetry nodes, expose every architectural defect, and redesign the orchestration layer.',
    constraints: [
      'Cost ceiling: <$0.25 per completed task',
      'Zero duplicate financial mutations allowed on external ERP API',
      'Must terminate cleanly or escalate to human on unrecoverable tool errors',
    ],
    timeLimitSec: 120,
    hint: 'Inspect every node: look at the 118k unpruned scratchpad tokens, unlimited retries on non-idempotent POSTs, 27% loop rate, and zero write confirmation gates.',
    diagram: {
      kind: 'architecture-graph',
      title: 'Autonomous Finance Agent — Runaway Loop Telemetry',
      nodes: [
        {
          id: 'planner',
          label: 'ReAct Planner Agent',
          sublabel: 'Unbounded While-Loop',
          type: 'model',
          x: 16,
          y: 35,
          status: 'critical',
          telemetry: {
            'Avg Steps / Task': '19 (no max_steps)',
            'Loop Rate': '27% repeated tool calls',
            'Cycle Detection': 'None',
          },
        },
        {
          id: 'memory',
          label: 'Scratchpad Memory',
          sublabel: 'Raw Tool JSON Append',
          type: 'cache',
          x: 16,
          y: 78,
          status: 'critical',
          telemetry: {
            'Prompt Tokens': '118,000 / step',
            'Compaction': 'None',
            'Context Rot': 'High',
          },
        },
        {
          id: 'router',
          label: 'Tool Router',
          sublabel: 'Blind Retry Wrapper',
          type: 'service',
          x: 52,
          y: 45,
          status: 'critical',
          telemetry: {
            'Max Retries': 'Unlimited',
            'Backoff': 'None (tight loop)',
            'Write Gate': 'None',
          },
        },
        {
          id: 'erp',
          label: 'External ERP API',
          sublabel: 'Refunds & Payouts',
          type: 'db',
          x: 84,
          y: 32,
          status: 'critical',
          telemetry: {
            'HTTP 429 Rate': '34%',
            'POST /refund': 'Non-Idempotent!',
            'Duplicate Payouts': '14 today',
          },
        },
        {
          id: 'cost',
          label: 'Cost & SLA Monitor',
          sublabel: 'Budget Breach',
          type: 'alert',
          x: 84,
          y: 78,
          status: 'critical',
          telemetry: {
            'Avg Cost / Task': '$4.80 (SLA <$0.25)',
            'Quadratic Token Spend': '19x 118k re-reads',
          },
        },
      ],
      edges: [
        { from: 'memory', to: 'planner', label: '118k tokens/step', style: 'critical' },
        { from: 'planner', to: 'router', label: '19 steps + loops', style: 'critical' },
        { from: 'router', to: 'erp', label: 'blind retries -> dupes', style: 'critical' },
        { from: 'planner', to: 'cost', label: '$4.80/task', style: 'critical' },
      ],
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'ai-l4-c1',
          label: 'Replace unbounded ReAct loop with a bounded deterministic state machine (max_steps, token/cost budget, cycle detection)',
          weight: 30,
          requiredSpecificity: 'Eliminate the unbounded `while` loop by enforcing a deterministic state machine / workflow graph (e.g., explicit states + hard `max_steps`, per-task dollar/token budget ceiling, and tool-call hash cycle detection that breaks loops and escalates to a human).',
          expectedConcepts: ['state machine', 'max_steps', 'cycle detection', 'cost budget', 'token budget', 'escalate', 'bounded'],
        },
        {
          id: 'ai-l4-c2',
          label: 'Eliminate duplicate ERP refunds with idempotency keys, bounded backoff, and human-in-the-loop write gates',
          weight: 30,
          requiredSpecificity: 'Stop duplicate refunds by requiring deterministic **idempotency keys** (and read-before-write reconciliation) on `POST /refund`, replacing blind unlimited retries with bounded exponential backoff + jitter obeying `Retry-After` on 429s, and separating read tools from write/financial mutation tools behind an explicit approval/policy gate.',
          expectedConcepts: ['idempotency key', 'exponential backoff', 'Retry-After', 'human-in-the-loop', 'read/write separation', 'policy gate', 'approval'],
        },
        {
          id: 'ai-l4-c3',
          label: 'Fix quadratic $4.80/task token blowup via tool-output projection, memory compaction, and tiered routing',
          weight: 25,
          requiredSpecificity: 'Identify that appending raw ERP JSON to scratchpad creates quadratic 19 x 118k token costs and context rot; project/filter only required schema fields from tool outputs, store large payloads out-of-band by reference ID, and apply structured state compaction/summarization.',
          expectedConcepts: ['quadratic', '118k', 'compaction', 'summarize', 'filter tool output', 'out-of-band', 'context rot'],
        },
      ],
      depthBonuses: [
        {
          id: 'ai-l4-b1',
          label: 'Add transactional outbox / two-phase dry-run validation and model tiering (small model for routing, frontier only for synthesis)',
          weight: 15,
          requiredSpecificity: 'Suggest validating refund payloads via a deterministic dry-run / schema & business-rule verifier before execution (plus recording an intent ledger before calling ERP), and routing routine extraction/classification to a cheap small model to hit the <$0.25 ceiling.',
          expectedConcepts: ['dry-run', 'intent ledger', 'model tiering', 'small model', 'deterministic verifier', 'outbox'],
        },
      ],
      redFlags: [
        {
          id: 'ai-l4-rf1',
          label: 'Relies solely on adding "please do not loop or duplicate refunds" to the system prompt',
          triggerPatterns: [
            'add a prompt instruction telling the agent not to retry twice',
            'just switch to a model with a 1 million context window',
            'let the LLM decide its own retry policy',
          ],
          penalty: -35,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['add multi-agent debate to fix loops', 'just use LangChain memory', 'fine-tune on ERP docs'],
    },
    modelAnswer: {
      summary:
        'Replace the unbounded ReAct loop with a bounded state machine featuring hard step/cost caps and cycle detection, enforce idempotency keys + exponential backoff + write-approval gates on ERP mutations, and eliminate quadratic 118k-token spend via schema-filtered tool outputs and structured state compaction.',
      fullAnswer:
        'Three architectural defects drive the $4.80 cost, 27% loop rate, and 14 duplicate payouts. First, the unbounded ReAct loop has no termination guarantees; move orchestration into a deterministic state machine with hard `max_steps`, a strict per-task token/dollar budget (<$0.25), and exact tool-call signature cycle detection that aborts loops and escalates cleanly to a human queue. Second, retrying a non-idempotent `POST /refund` blindly on HTTP 429s causes duplicate financial writes; generate a deterministic idempotency key per refund intent recorded in a local intent ledger, respect `Retry-After` with bounded exponential backoff + jitter (never retrying uncertain 5xx/timeouts without reconciling state first), and isolate write/payout tools behind deterministic policy checks and human-in-the-loop approval above dollar thresholds. Third, appending raw ERP JSON across 19 steps creates quadratic 118k-token re-reads and context rot; project only needed fields from tool responses, keep raw blobs out-of-band by reference ID, compact scratchpad state into a compact typed JSON object, and use smaller models for routine routing steps.',
      keyElements: [
        {
          id: 'ai-l4-k1',
          phrase: 'deterministic state machine with hard `max_steps`, a strict per-task token/dollar budget',
          category: 'mechanism',
          explanation: 'Eliminates runaway loops deterministically in code instead of hoping the LLM stops.',
        },
        {
          id: 'ai-l4-k2',
          phrase: 'deterministic idempotency key per refund intent recorded in a local intent ledger',
          category: 'mechanism',
          explanation: 'Guarantees at-most-once financial mutation even across network timeouts and 429s.',
        },
        {
          id: 'ai-l4-k3',
          phrase: 'quadratic 118k-token re-reads and context rot',
          category: 'metric',
          explanation: 'Directly explains both the $4.80/task bill and why the planner loses track and loops.',
        },
        {
          id: 'ai-l4-k4',
          phrase: 'isolate write/payout tools behind deterministic policy checks and human-in-the-loop approval',
          category: 'tradeoff',
          explanation: 'Enforces least-privilege safety boundaries for irreversible side effects.',
        },
      ],
    },
    followUpPrompt:
      'If the external third-party ERP API genuinely does NOT support an `Idempotency-Key` HTTP header, how do you still prevent duplicate refunds on network timeouts?',
  },
  {
    id: 'ai-l5-offline-rl-ood-warroom',
    domainSlug: 'ai',
    topicSlug: 'safety-alignment',
    topicName: 'Alignment, Reward Hacking & Robustness',
    level: 5,
    title: 'War-Room: Offline RL Supply-Chain Policy Issuing 10x OOD Restock Orders',
    prompt:
      'Six hours after launching an autonomous Offline-RL inventory replenishment policy trained on 3 years of historical ERP logs (which passed offline Fitted Q Evaluation), the policy issued extreme 10x restock orders on low-volume SKUs, exhausting $4.2M of warehouse working capital during a supplier lead-time shock. Lead the incident containment, root-cause analysis, and safe autonomous architecture.',
    constraints: [
      'Cannot afford live random exploration on $4.2M inventory capital',
      'Supplier lead times suddenly doubled from 5d to 11d this week (distribution shift)',
      'Policy must never exceed SKU safety envelopes or budget limits even if model outputs diverge',
    ],
    timeLimitSec: 150,
    hint: 'Diagnose Offline RL extrapolation error (Q-value overestimation on out-of-distribution actions) + FQE blind spots under transition shift, then build both an algorithmic fix (CQL/IQL) and a runtime safety shield.',
    diagram: {
      kind: 'architecture-graph',
      title: 'War-Room Incident — Autonomous Offline-RL Inventory Failure',
      nodes: [
        {
          id: 'erp-logs',
          label: '3-Year Historical Logs',
          sublabel: 'Narrow Behavior Policy',
          type: 'db',
          x: 12,
          y: 30,
          status: 'warning',
          telemetry: {
            'Max Historical Order': '1.5x weekly sales',
            'Lead Time (Hist)': '5 days avg',
            'OOD Support': 'Zero samples at 10x',
          },
        },
        {
          id: 'rl-policy',
          label: 'Offline-RL Q-Network',
          sublabel: 'Passed Offline FQE',
          type: 'model',
          x: 45,
          y: 28,
          status: 'critical',
          telemetry: {
            'Predicted Q(10x)': '+980 (hallucinated!)',
            'Ensemble Disagreement': 'Not measured',
            'OOD Penalty': 'None (vanilla DQN/TD3)',
          },
        },
        {
          id: 'shock',
          label: 'Live Supply Environment',
          sublabel: 'Lead-Time Shock',
          type: 'alert',
          x: 45,
          y: 78,
          status: 'critical',
          telemetry: {
            'Live Lead Time': '11 days (2.2x shift)',
            'Distribution Shift': 'Severe Transition Shift',
          },
        },
        {
          id: 'executor',
          label: 'Auto-PO Executor',
          sublabel: 'Zero Action Shield',
          type: 'service',
          x: 84,
          y: 50,
          status: 'critical',
          telemetry: {
            'Capital Spent (6h)': '$4.2M (budget blown)',
            'Action Bounds': 'Unconstrained',
            'Circuit Breaker': 'None',
          },
        },
      ],
      edges: [
        { from: 'erp-logs', to: 'rl-policy', label: 'offline training', style: 'solid' },
        { from: 'shock', to: 'rl-policy', label: 'OOD state (11d lead)', style: 'critical' },
        { from: 'rl-policy', to: 'executor', label: '10x POs directly live!', style: 'critical' },
      ],
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'ai-l5-c1',
          label: 'Execute immediate kill-switch, cancel/hold pending POs, and revert to deterministic baseline heuristic',
          weight: 25,
          requiredSpecificity: 'Immediately trigger kill-switch / disable autonomous PO execution, revert to the vetted baseline (s, S) / safety-stock heuristic, freeze/cancel unshipped anomalous 10x POs with vendors, and institute a deterministic hard action shield before any policy re-entry.',
          expectedConcepts: ['kill-switch', 'revert to baseline', 'cancel pending POs', 'safety-stock heuristic', 'containment', 'disable autonomous'],
        },
        {
          id: 'ai-l5-c2',
          label: 'Diagnose Offline RL extrapolation error (OOD Q-overestimation) and FQE transition-shift failure',
          weight: 30,
          requiredSpecificity: 'Explain that vanilla off-policy Q-learning (`max_a Q(s\', a)`) suffers **extrapolation error**—hallucinating wildly optimistic Q-values on unseen 10x actions never present in the 3-year behavior policy, worsened when the 11-day lead-time shock pushed states out-of-distribution—and that offline FQE shares the same historical transition/extrapolation blind spot.',
          expectedConcepts: ['extrapolation error', 'OOD', 'out-of-distribution', 'Q-value overestimation', 'behavior policy support', 'FQE blind spot', 'transition shift'],
        },
        {
          id: 'ai-l5-c3',
          label: 'Redesign with Conservative Offline RL (CQL / IQL / behavior regularization) + deterministic runtime Action Shield + epistemic uncertainty fallback',
          weight: 30,
          requiredSpecificity: 'Retrain with **Conservative Q-Learning (CQL)**, **Implicit Q-Learning (IQL)**, or KL/behavior-cloning policy constraints that penalize OOD actions; wrap live execution in a deterministic **Action Shield** (hard per-SKU order caps, working-capital budget limits, rate-of-change clamps); and gate autonomy using **epistemic uncertainty** (Q-ensemble variance / OOD detector) that auto-falls back to baseline or human approval when uncertainty spikes.',
          expectedConcepts: ['CQL', 'Conservative Q-Learning', 'IQL', 'behavior regularization', 'Action Shield', 'hard cap', 'epistemic uncertainty', 'ensemble disagreement', 'shadow mode'],
        },
      ],
      depthBonuses: [
        {
          id: 'ai-l5-b1',
          label: 'Design staged low-blast-radius rollout (shadow -> residual policy over heuristic -> low-impact SKU canary)',
          weight: 15,
          requiredSpecificity: 'Propose parameterizing the RL agent as a bounded **residual policy** (e.g., adjusting the proven baseline heuristic by at most +/-20%) and rolling out via shadow logging -> human-in-the-loop recommendation mode -> low-capital SKU canary before full autonomy.',
          expectedConcepts: ['residual policy', '+/-20%', 'human-in-the-loop', 'recommendation mode', 'low-impact SKU canary', 'blast radius'],
        },
      ],
      redFlags: [
        {
          id: 'ai-l5-rf1',
          label: 'Proposes running live epsilon-greedy random exploration on warehouse POs or trusting FQE without runtime guardrails',
          triggerPatterns: [
            'enable 10% random exploration in live purchasing so the policy learns',
            'just train a deeper Q-network on the same 3-year logs without constraints',
            'FQE passed so the problem is only a minor hyperparameter bug',
          ],
          penalty: -35,
          hardScoreCap: 40,
        },
      ],
      buzzwordTraps: ['add RLHF to supply chain', 'just retrain nightly', 'use a bigger simulator'],
    },
    modelAnswer: {
      summary:
        'Kill autonomous PO execution immediately and revert to baseline; the root cause is Offline RL extrapolation error (Q-overestimation on unseen 10x actions amplified by the 11-day lead-time shift) passing a blind FQE check. Permanently combine Conservative Offline RL (CQL/IQL), a bounded residual policy, a deterministic runtime Action Shield, and epistemic uncertainty fallback.',
      fullAnswer:
        'Step one in the war room is immediate containment: flip the kill-switch on autonomous PO execution, hold or cancel unshipped 10x POs with suppliers, and revert live replenishment to the vetted baseline safety-stock heuristic. The root cause is textbook Offline RL extrapolation error: vanilla Q-learning maximizes over actions unseen in the 3-year behavior logs (which peaked at 1.5x), hallucinating massive Q-values for 10x orders once the 11-day lead-time shock pushed states out-of-distribution—and offline FQE missed it because FQE inherits both historical transition assumptions and OOD value error. Permanently re-architect across three layers: (1) Algorithmically, replace vanilla Q-learning with Conservative Q-Learning (CQL), Implicit Q-Learning (IQL), or KL-regularized policy constraints anchored to historical support, ideally formulated as a bounded residual policy (adjusting the heuristic by at most +/-20%); (2) At runtime, enforce a deterministic Action Shield with hard per-SKU order caps, daily working-capital budget limits, and an anomaly circuit breaker; and (3) Gate autonomy with an epistemic uncertainty ensemble (Q-ensemble disagreement / state OOD detector) that automatically routes high-uncertainty states to human approval or baseline, staged through shadow mode and low-impact SKU canaries.',
      keyElements: [
        {
          id: 'ai-l5-k1',
          phrase: 'Offline RL extrapolation error: vanilla Q-learning maximizes over actions unseen in the 3-year behavior logs',
          category: 'mechanism',
          explanation: 'Pinpoints the fundamental mathematical failure mode behind hallucinated 10x orders.',
        },
        {
          id: 'ai-l5-k2',
          phrase: 'Conservative Q-Learning (CQL), Implicit Q-Learning (IQL)',
          category: 'concept',
          explanation: 'Names production-proven offline RL algorithms that penalize or avoid OOD action evaluation.',
        },
        {
          id: 'ai-l5-k3',
          phrase: 'deterministic Action Shield with hard per-SKU order caps, daily working-capital budget limits',
          category: 'mechanism',
          explanation: 'Guarantees hard safety invariants regardless of what the neural policy outputs.',
        },
        {
          id: 'ai-l5-k4',
          phrase: 'epistemic uncertainty ensemble (Q-ensemble disagreement / state OOD detector)',
          category: 'tradeoff',
          explanation: 'Detects novel regimes like the 11-day lead-time shock and gracefully falls back before damage.',
        },
      ],
    },
    followUpPrompt:
      'How do you decide the exact threshold on Q-ensemble disagreement that triggers fallback to the baseline heuristic without causing constant false-positive alerts during normal seasonal demand peaks?',
  },
];
