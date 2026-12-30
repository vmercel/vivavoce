import type { ServerQuestion } from '@vivavo/shared';

export const AI_EXTENDED_QUESTIONS: ServerQuestion[] = [
  {
    id: 'ai-l1-td-target-terminal-mask',
    domainSlug: 'ai',
    topicSlug: 'reinforcement-learning',
    topicName: 'Reinforcement Learning & Control',
    level: 1,
    title: 'Stopping Exploding Q-Values in a DQN Bellman Backup Loop',
    prompt:
      'Your DQN warehouse-routing agent\'s Q-values diverge to +10,000 within 20k training steps and policy quality collapses. Speak the exact expressions missing from the two blanks in this PyTorch TD-target calculation and explain why each is essential.',
    constraints: [
      'Must use target network cleanly without leaking gradients into target parameters',
      'Terminal transitions (`terminated == 1.0`) have zero future return',
    ],
    timeLimitSec: 45,
    hint: 'Think about gradient detachment for Bellman targets and what happens if you bootstrap `gamma * max Q(s\')` after a true terminal state.',
    diagram: {
      kind: 'code-cloze',
      title: 'rl/dqn_update.py — Stabilizing Bellman TD Target',
      language: 'python',
      lines: [
        { lineNo: 1, code: '# BUGGY: target = rewards + gamma * online_net(next_states).max(dim=1).values', highlight: 'bug' },
        { lineNo: 2, code: 'with ___1___:', highlight: 'blank' },
        { lineNo: 3, code: '    next_q = target_net(next_states).max(dim=1).values', highlight: 'focus' },
        { lineNo: 4, code: '    td_target = rewards + gamma * ___2___ * next_q', highlight: 'blank' },
        { lineNo: 5, code: 'q_pred = online_net(states).gather(1, actions.unsqueeze(1)).squeeze(1)', highlight: 'normal' },
        { lineNo: 6, code: 'loss = F.smooth_l1_loss(q_pred, td_target)', highlight: 'normal' },
      ],
      blanks: [
        { id: 'blank-1', placeholder: '___1___', label: 'Disable autograd on target computation' },
        { id: 'blank-2', placeholder: '___2___', label: 'Zero out bootstrap on terminal states' },
      ],
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'ai-ext-l1-c1',
          label: 'Wrap target computation in `torch.no_grad()` and use frozen/delayed `target_net`',
          weight: 45,
          requiredSpecificity: 'Fill blank 1 with `torch.no_grad()` so gradients do not backpropagate through the moving Bellman target (preventing deadly-triad / chasing-your-own-tail feedback divergence).',
          expectedConcepts: ['torch.no_grad()', 'detach', 'moving target', 'target_net', 'backpropagate', 'gradient'],
        },
        {
          id: 'ai-ext-l1-c2',
          label: 'Mask future bootstrap with `(1.0 - terminated)` (or `(1 - dones)`)',
          weight: 40,
          requiredSpecificity: 'Fill blank 2 with `(1.0 - terminated)` (or `(1 - done)`) so terminal states do not bootstrap non-existent future rewards beyond episode end.',
          expectedConcepts: ['1 - terminated', '1.0 - done', 'terminal mask', 'zero future return', 'bootstrap'],
        },
      ],
      depthBonuses: [
        {
          id: 'ai-ext-l1-b1',
          label: 'Distinguish `terminated` vs `truncated` (Gymnasium API) or Double DQN action selection',
          weight: 15,
          requiredSpecificity: 'Note that you must mask ONLY on true `terminated` states—NOT time-limit `truncated` states (which SHOULD still bootstrap)—or mention Double DQN selecting `argmax` with `online_net` and evaluating with `target_net` to reduce maximization bias.',
          expectedConcepts: ['terminated vs truncated', 'time-limit', 'Double DQN', 'maximization bias', 'overestimation'],
        },
      ],
      redFlags: [
        {
          id: 'ai-ext-l1-rf1',
          label: 'Claims gradients should flow through both `q_pred` and `td_target` or masks on `truncated` time limits as zero future value',
          triggerPatterns: [
            'keep gradients enabled on td_target so both networks train faster',
            'multiply by done instead of 1 minus done',
            'terminal states should still bootstrap gamma times next_q',
          ],
          penalty: -30,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['just use PPO instead', 'lower learning rate to zero', 'add batch normalization'],
    },
    modelAnswer: {
      summary:
        'Use `torch.no_grad()` for blank 1 to keep the Bellman target detached from backprop, and `(1.0 - terminated)` for blank 2 so terminal states never bootstrap phantom future rewards.',
      fullAnswer:
        'Fill blank 1 with `torch.no_grad()` and blank 2 with `(1.0 - terminated)`. Wrapping `target_net(next_states)` in `torch.no_grad()` prevents gradients from flowing through the Bellman target, stopping the moving-target feedback loop that blows up Q-values under function approximation. Multiplying `next_q` by `(1.0 - terminated)` ensures true terminal transitions have zero future value instead of bootstrapping infinitely past episode end. Critically, mask only on true `terminated` flags—not artificial time-limit `truncated` flags, which still have nonzero continuation value—and consider Double DQN (selecting `argmax` with `online_net` and evaluating with `target_net`) to curb Q-value overestimation bias.',
      keyElements: [
        {
          id: 'ai-ext-l1-k1',
          phrase: '`torch.no_grad()`',
          category: 'mechanism',
          explanation: 'Detaches the Bellman target cleanly from autograd.',
        },
        {
          id: 'ai-ext-l1-k2',
          phrase: '`(1.0 - terminated)`',
          category: 'mechanism',
          explanation: 'Zeroes out future value strictly on true terminal states.',
        },
        {
          id: 'ai-ext-l1-k3',
          phrase: 'mask only on true `terminated` flags—not artificial time-limit `truncated` flags',
          category: 'tradeoff',
          explanation: 'Prevents classic infinite-horizon truncation bias in Gymnasium/production simulators.',
        },
        {
          id: 'ai-ext-l1-k4',
          phrase: 'Double DQN',
          category: 'concept',
          explanation: 'Mitigates max-operator overestimation in discrete Q-learning.',
        },
      ],
    },
  },
  {
    id: 'ai-l2-rl-reward-hack-eval-log',
    domainSlug: 'ai',
    topicSlug: 'safety-alignment',
    topicName: 'Alignment, Reward Hacking & Robustness',
    level: 2,
    title: 'Diagnosing Truncation Exploit & Waypoint Farming in an RL Eval Log',
    prompt:
      'Your warehouse AMR routing RL agent achieved an all-time-high shaped return of +842 in simulation, yet true parcel completion plummeted from 91% to 19%. Inspect the evaluation harness terminal capture, diagnose BOTH the reward-hacking exploit and the episode-termination bug, and explain how to fix the MDP.',
    constraints: [
      'Robots must finish deliveries safely within a 300-step shift',
      'Dense progress shaping is still desired so training converges in reasonable time',
    ],
    timeLimitSec: 60,
    hint: 'Check why `bonus_waypoint_hits` is 412 per episode, why `collision_penalty` was avoided by timing out at step 300, and why dense shaping wasn\'t potential-based.',
    diagram: {
      kind: 'terminal-log',
      title: 'RL Eval Harness — Policy v7 Checkpoint Audit (100 Rollouts)',
      command: 'python -m eval.run_rollouts --ckpt ppo_v7.pt --episodes 100 --audit-rewards',
      environment: 'sim-warehouse-grid-v3',
      lines: [
        { ts: '18:04:10', level: 'metric', text: 'Mean Shaped Return: +842.4 (vs v6: +118.2) | Parcel Completion Rate: 19.0% (vs v6: 91.4%)' },
        { ts: '18:04:10', level: 'highlight', text: 'Reward Breakdown: +810.0 (+2.0 per approach_goal_step) | +38.0 (delivery_complete) | -5.6 (step_cost)' },
        { ts: '18:04:11', level: 'error', text: 'BEHAVIOR ALERT: Agent oscillates 1 tile back-and-forth across goal boundary (405 approach bonuses / ep)' },
        { ts: '18:04:11', level: 'warn', text: 'Episode End Reasons: 81% TimeLimit(step=300, done=True -> bootstrapped=False) | 19% Delivered' },
        { ts: '18:04:12', level: 'error', text: 'WARNING: Reward function gives +2.0 on dist_decrease with NO -2.0 penalty on dist_increase' },
      ],
      callout: 'Asymmetric +2.0 approach shaping created an infinite-score oscillation loop that out-earned actual delivery (+810 vs +38).',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'ai-ext-l2-c1',
          label: 'Identify asymmetric non-potential shaping enabling boundary oscillation (reward hacking)',
          weight: 45,
          requiredSpecificity: 'Explain that rewarding `+2.0` whenever distance decreases without symmetric penalty for stepping away lets the policy farm `+810` by oscillating back and forth instead of finishing the `+38` delivery; replace with Potential-Based Reward Shaping (`F(s, s\') = gamma * Phi(s\') - Phi(s)`), which guarantees zero net gain on cycles and preserves the optimal policy.',
          expectedConcepts: ['Potential-Based Reward Shaping', 'gamma * Phi(s\') - Phi(s)', 'oscillate', 'cycle', 'symmetric', 'reward hacking', 'policy invariance'],
        },
        {
          id: 'ai-ext-l2-c2',
          label: 'Fix episode TimeLimit `truncated` vs `terminated` bootstrapping and align eval/checkpoint selection to true KPI',
          weight: 40,
          requiredSpecificity: 'Separate `truncated` (step=300 time limit, which MUST bootstrap remaining value rather than setting `done=True` zeroing continuation) from true `terminated`, and select/gate checkpoints on true business KPIs (Parcel Completion Rate, safety violations)—never raw shaped return.',
          expectedConcepts: ['truncated', 'terminated', 'bootstrap', 'Parcel Completion Rate', 'checkpoint selection', 'true KPI'],
        },
      ],
      depthBonuses: [
        {
          id: 'ai-ext-l2-b1',
          label: 'Cite discount factor nuance (`gamma < 1` small positive loop leakage if `Phi < 0`) or non-renewable waypoint consumption',
          weight: 15,
          requiredSpecificity: 'Point out that under Potential-Based Reward Shaping `F = gamma * Phi(s\') - Phi(s)` you should set `Phi(terminal) = 0` so no bias leaks at episode end, and alternatively make intermediate milestone rewards one-time/consumable per parcel.',
          expectedConcepts: ['Phi(terminal) = 0', 'consumable', 'one-time milestone', 'discount factor', 'Ng et al'],
        },
      ],
      redFlags: [
        {
          id: 'ai-ext-l2-rf1',
          label: 'Only raises `delivery_complete` reward to +10,000 while keeping broken asymmetric shaping or selects models by shaped return',
          triggerPatterns: [
            'keep the asymmetric +2 bonus and just raise delivery reward to 10000',
            'train PPO for 10x more steps until it stops oscillating',
            'shaped return +842 means the policy improved over v6',
          ],
          penalty: -30,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['just use RLHF', 'switch to a larger neural network', 'increase exploration epsilon'],
    },
    modelAnswer: {
      summary:
        'Asymmetric `+2.0` approach bonuses let the robot farm +810 by oscillating instead of completing the +38 delivery; switch to Potential-Based Reward Shaping (`gamma * Phi(s\') - Phi(s)`), separate `truncated` from `terminated`, and gate checkpoints on true Parcel Completion Rate.',
      fullAnswer:
        'The evaluation log exposes classic reward hacking caused by asymmetric shaping: giving `+2.0` for decreasing distance with no penalty for stepping backward creates a profitable oscillation cycle earning +810 per episode versus only +38 for actually delivering the parcel. Fix the reward with Potential-Based Reward Shaping, `F(s, s\') = gamma * Phi(s\') - Phi(s)` with `Phi(terminal) = 0`, which mathematically preserves optimal policy invariance because any closed oscillation cycle nets zero (or negative) gain—and make any sub-goal milestones strictly one-time consumable. Second, fix the TimeLimit bug where 81% of episodes set `done=True` at step 300: distinguish `truncated` from true `terminated` so time limits still bootstrap continuation value properly. Finally, never promote checkpoints on shaped return—gate CI and model selection strictly on true task KPIs like Parcel Completion Rate and collision count.',
      keyElements: [
        {
          id: 'ai-ext-l2-k1',
          phrase: 'Potential-Based Reward Shaping, `F(s, s\') = gamma * Phi(s\') - Phi(s)`',
          category: 'mechanism',
          explanation: 'Mathematically eliminates cycle-farming while preserving dense training signal.',
        },
        {
          id: 'ai-ext-l2-k2',
          phrase: 'optimal policy invariance',
          category: 'concept',
          explanation: 'Explains why potential shaping cannot distort the true delivery objective.',
        },
        {
          id: 'ai-ext-l2-k3',
          phrase: 'distinguish `truncated` from true `terminated`',
          category: 'mechanism',
          explanation: 'Fixes the step-300 Value/TD bootstrapping bug shown in the eval log.',
        },
        {
          id: 'ai-ext-l2-k4',
          phrase: 'never promote checkpoints on shaped return',
          category: 'tradeoff',
          explanation: 'Enforces real-world KPI gating over proxy metrics.',
        },
      ],
    },
  },
  {
    id: 'ai-l3-calibration-uncertainty-matrix',
    domainSlug: 'ai',
    topicSlug: 'bayesian-probabilistic',
    topicName: 'Probabilistic Reasoning & Uncertainty',
    level: 3,
    title: 'Designing Selective Abstention Using Epistemic Uncertainty Heatmaps',
    prompt:
      'Your automated radiology triage model achieves 96% accuracy on in-distribution scans, but misclassifies rare scanner artifacts with 98% softmax confidence, creating severe clinical risk. Inspect this Deep Ensemble Softmax Confidence vs Epistemic Disagreement Error-Rate heatmap and design a production abstention & human-escalation pipeline.',
    constraints: [
      'Radiologist review capacity caps human escalation at <= 15% of daily scans',
      'False-negative miss rate on auto-cleared scans must stay below 0.5%',
      'Inference latency budget: < 120ms per scan on 1x L4 GPU',
    ],
    timeLimitSec: 90,
    hint: 'Notice that raw softmax confidence >0.90 still has a 42% error rate whenever ensemble predictive disagreement (epistemic entropy/MI) is high!',
    diagram: {
      kind: 'matrix-heatmap',
      title: 'Triage Error Rate (%) — Softmax Confidence × Ensemble Epistemic Variance',
      xAxisLabel: 'Ensemble Disagreement (Mutual Info)',
      yAxisLabel: 'Mean Softmax Max-Prob',
      colLabels: ['Low MI', 'Med MI', 'High MI', 'Extreme MI'],
      rowLabels: ['Conf >0.90', 'Conf 0.75-0.90', 'Conf <0.75'],
      values: [
        [0.3, 2.4, 24.5, 42.1],
        [1.8, 7.6, 31.0, 48.8],
        [14.2, 22.9, 39.4, 54.0],
      ],
      unit: '% err',
      highlightCell: {
        row: 0,
        col: 3,
        note: 'High softmax confidence (>0.90) STILL suffers 42.1% error when ensemble members disagree (OOD artifacts)!',
      },
      callout: 'Thresholding only on softmax probability misses OOD artifacts where mean confidence is >0.90 but epistemic variance spikes.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'ai-ext-l3-c1',
          label: 'Distinguish aleatoric uncertainty (mean entropy/low softmax) from epistemic OOD uncertainty (ensemble disagreement/MI)',
          weight: 30,
          requiredSpecificity: 'Explain why a single neural net\'s softmax is notoriously overconfident on OOD scanner artifacts (42.1% error at Conf >0.90 when MI is Extreme), whereas Deep Ensemble mutual information / variance captures epistemic ignorance.',
          expectedConcepts: ['epistemic', 'aleatoric', 'overconfident', 'OOD', 'Deep Ensemble', 'mutual information', 'disagreement'],
        },
        {
          id: 'ai-ext-l3-c2',
          label: 'Design a 2D selective-abstention / Conformal Prediction policy meeting the <=15% escalation & <0.5% FN constraints',
          weight: 30,
          requiredSpecificity: 'Gate auto-clearance on BOTH high calibrated confidence AND low epistemic MI (e.g., Conf >0.90 AND Low MI = 0.3% error), or use Split Conformal Prediction sets (escalating whenever prediction set size > 1 or contains positive class) calibrated to respect the 15% radiologist budget.',
          expectedConcepts: ['Conformal Prediction', 'abstention', 'two-dimensional gate', 'prediction set', '0.3%', '15% budget', 'escalate'],
        },
        {
          id: 'ai-ext-l3-c3',
          label: 'Hit the 120ms single-GPU latency budget via parallel batched ensemble / distillation / lightweight OOD detector',
          weight: 25,
          requiredSpecificity: 'Run a 5-member Deep Ensemble (or BatchEnsemble / distilled uncertainty head + Mahalanobis embedding OOD detector) batched concurrently on the L4 GPU in TensorRT FP16 so all members evaluate inside <120ms, and feed escalated cases into an active-learning retraining loop.',
          expectedConcepts: ['batched ensemble', 'BatchEnsemble', 'Mahalanobis', 'active learning', 'TensorRT', '120ms'],
        },
      ],
      depthBonuses: [
        {
          id: 'ai-ext-l3-b1',
          label: 'Cite Temperature Scaling preserving rank but NOT fixing OOD overconfidence, or risk-controlled selective classification (RCPS)',
          weight: 15,
          requiredSpecificity: 'Point out that post-hoc Temperature Scaling improves in-distribution calibration but still fails on OOD shifts (so epistemic MI or conformal bounds are still required), and note how Risk-Controlling Prediction Sets (RCPS) provide finite-sample FN guarantees.',
          expectedConcepts: ['Temperature Scaling', 'finite-sample', 'RCPS', 'exchangeability', 'in-distribution'],
        },
      ],
      redFlags: [
        {
          id: 'ai-ext-l3-rf1',
          label: 'Relies solely on a single model\'s softmax > 0.90 threshold or auto-clears high-MI scans to stay under the 15% cap',
          triggerPatterns: [
            'just raise softmax threshold to 0.95 on a single model',
            'ignore ensemble disagreement whenever softmax is above 0.90',
            'temperature scaling alone solves OOD scanner artifacts',
          ],
          penalty: -30,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['just collect infinite data', 'add a disclaimer in the UI', 'use a larger ViT without uncertainty'],
    },
    modelAnswer: {
      summary:
        'Single-model softmax fails on OOD scanner artifacts (42.1% error even at >0.90 confidence); combine a batched 5-member Deep Ensemble (or BatchEnsemble) with a 2D confidence + epistemic MI gate / Split Conformal Prediction to stay under 0.5% FN and 15% human escalation.',
      fullAnswer:
        'The heatmap proves why softmax probability alone is dangerous in clinical triage: even when mean softmax exceeds 0.90, error explodes to 42.1% under Extreme Mutual Information (epistemic disagreement across ensemble members signaling OOD scanner artifacts). Temperature Scaling fixes in-distribution calibration, not OOD overconfidence. Design a selective abstention gate requiring BOTH calibrated confidence > 0.90 AND Low epistemic MI (where error is 0.3%, meeting the <0.5% FN SLA), or wrap the ensemble in Split Conformal Prediction / Risk-Controlling Prediction Sets (RCPS) that automatically escalate any scan whose conformal set contains the abnormal class, tuned so total human escalation stays within the 15% radiologist budget. To stay under 120ms on 1x L4 GPU, execute a 5-member Deep Ensemble (or BatchEnsemble + Mahalanobis embedding OOD detector) in a single FP16 TensorRT batch, and route escalated OOD scans into an active-learning feedback loop.',
      keyElements: [
        {
          id: 'ai-ext-l3-k1',
          phrase: 'epistemic disagreement across ensemble members signaling OOD',
          category: 'concept',
          explanation: 'Separates epistemic OOD ignorance from raw softmax confidence.',
        },
        {
          id: 'ai-ext-l3-k2',
          phrase: 'Temperature Scaling fixes in-distribution calibration, not OOD overconfidence',
          category: 'tradeoff',
          explanation: 'Addresses a subtle probabilistic ML pitfall.',
        },
        {
          id: 'ai-ext-l3-k3',
          phrase: 'Split Conformal Prediction',
          category: 'mechanism',
          explanation: 'Provides distribution-free coverage guarantees for clinical escalation.',
        },
        {
          id: 'ai-ext-l3-k4',
          phrase: 'active-learning feedback loop',
          category: 'mechanism',
          explanation: 'Converts escalated scanner artifacts into labeled training data that shrinks future abstention rates.',
        },
      ],
    },
  },
  {
    id: 'ai-l4-multiagent-handoff-trace',
    domainSlug: 'ai',
    topicSlug: 'multi-agent-systems',
    topicName: 'Multi-Agent & Tool-Use Orchestration',
    level: 4,
    title: 'Critiquing a 14.8-Second Multi-Agent Orchestrator Trace Waterfall',
    prompt:
      'Your enterprise analytics assistant uses a 4-agent crew (Supervisor -> Schema Agent -> SQL Agent -> Verifier Agent). P95 response time hit 14.8 seconds and costs $0.29/query. Inspect the live OpenTelemetry trace waterfall, expose the architectural anti-patterns, and redesign the orchestration graph for <3.5s P95 and 6x lower cost.',
    constraints: [
      'Answers must query live Snowflake tables with strict read-only SQL validation',
      'Target P95 end-to-end latency: < 3.5 seconds; cost < $0.05/query',
      'Must preserve SQL accuracy and prevent destructive or cross-tenant queries',
    ],
    timeLimitSec: 120,
    hint: 'Count how many redundant serial LLM round-trips occur for deterministic tasks (routing, schema fetch, syntax validation) that do not need autonomous agent handoffs!',
    diagram: {
      kind: 'trace-capture',
      title: 'OTel Trace — 4-Agent Analytics Crew Serial Handoff Waterfall (14.8s)',
      serviceName: 'analytics-agent-orchestrator',
      totalDurationMs: 14800,
      traceId: 'tr_a10c92e7',
      spans: [
        {
          id: 'root',
          label: 'POST /assistant/analyze (14.8s, 7 LLM calls)',
          service: 'agent-runtime',
          startMs: 0,
          durationMs: 14800,
          depth: 0,
          status: 'error',
          detail: '4.2x over 3.5s SLA | $0.29/query',
        },
        {
          id: 'sup-1',
          label: 'Supervisor LLM: route_to_schema_agent()',
          service: 'frontier-llm',
          startMs: 20,
          durationMs: 1850,
          depth: 1,
          status: 'warning',
          detail: 'Uses frontier LLM just to pick first step',
        },
        {
          id: 'schema-agent',
          label: 'Schema Agent LLM + 3 serial DESCRIBE TABLE calls',
          service: 'frontier-llm',
          startMs: 1880,
          durationMs: 3900,
          depth: 1,
          status: 'error',
          detail: 'Re-fetches static catalog uncached every query',
        },
        {
          id: 'sql-gen',
          label: 'SQL Agent LLM (retry #1 syntax err -> retry #2)',
          service: 'frontier-llm',
          startMs: 5800,
          durationMs: 4400,
          depth: 1,
          status: 'error',
          detail: 'Full 18k-tok chat transcript re-sent each hop',
        },
        {
          id: 'snowflake',
          label: 'snowflake.execute_query (valid SQL)',
          service: 'snowflake-wh',
          startMs: 10220,
          durationMs: 680,
          depth: 1,
          status: 'ok',
          detail: 'Actual warehouse query took only 680ms!',
        },
        {
          id: 'verifier',
          label: 'Verifier LLM + Supervisor Final Wrap LLM',
          service: 'frontier-llm',
          startMs: 10910,
          durationMs: 3860,
          depth: 1,
          status: 'blocked',
          detail: '2 extra serial LLM hops after data already ready',
        },
      ],
      callout: 'Actual Snowflake query took only 680ms; 14.1 seconds (95%) was burned on 7 serial frontier-LLM agent handoffs.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'ai-ext-l4-c1',
          label: 'Collapse over-engineered 4-agent handoffs into a deterministic workflow / state machine with 1–2 targeted LLM calls',
          weight: 35,
          requiredSpecificity: 'Expose that routing, schema lookup, and SQL safety checking are deterministic steps—NOT open-ended agent handoffs; collapse the 7-call multi-agent loop into a deterministic DAG/state machine (retrieve relevant schema -> single SQL generation -> deterministic AST check & execute -> stream summary).',
          expectedConcepts: ['deterministic workflow', 'state machine', 'collapse agents', '1-2 LLM calls', 'DAG', 'over-engineered'],
        },
        {
          id: 'ai-ext-l4-c2',
          label: 'Cache & retrieve table schemas deterministically + validate SQL safety via deterministic SQL AST parser (`sqlglot`)',
          weight: 30,
          requiredSpecificity: 'Eliminate the 3.9s Schema Agent by caching Snowflake DDL metadata in memory/vector index and retrieving only top-K relevant table schemas in <50ms, and replace the slow Verifier LLM with a deterministic SQL parser (`sqlglot` / `EXPLAIN`) enforcing read-only `SELECT`, tenant predicates, and syntax validity in <10ms.',
          expectedConcepts: ['cache schema', 'sqlglot', 'AST parser', 'EXPLAIN', 'deterministic validator', 'read-only', 'tenant predicate'],
        },
        {
          id: 'ai-ext-l4-c3',
          label: 'Cut token bloat & latency via prompt caching, model tiering, bounded retry caps, and streaming',
          weight: 20,
          requiredSpecificity: 'Stop re-sending the 18k-token multi-agent transcript across hops; use prompt caching on static semantic layer/DDL prefixes, route simple SQL/summaries to a fast small model, cap SQL self-repair to 1 deterministic retry on compiler error, and stream the final explanation.',
          expectedConcepts: ['prompt caching', 'model tiering', 'small model', '18k transcript', 'retry cap', 'streaming'],
        },
      ],
      depthBonuses: [
        {
          id: 'ai-ext-l4-b1',
          label: 'Cite Snowflake row-level security / read-only RBAC defense-in-depth or semantic layer (dbt MetricFlow / Cube)',
          weight: 15,
          requiredSpecificity: 'Emphasize that SQL safety and tenant isolation must NEVER rely solely on an LLM verifier—enforce read-only Snowflake RBAC + Row Access Policies at the database layer, and optionally ground SQL on a governed semantic layer (Cube/MetricFlow) to eliminate schema hallucination.',
          expectedConcepts: ['RBAC', 'Row Access Policy', 'defense-in-depth', 'semantic layer', 'MetricFlow', 'database layer'],
        },
      ],
      redFlags: [
        {
          id: 'ai-ext-l4-rf1',
          label: 'Keeps all 4 autonomous agents talking sequentially and only suggests swapping to faster GPUs or trusting an LLM verifier for security',
          triggerPatterns: [
            'keep all 4 autonomous agents and just upgrade GPU hardware',
            'rely on the Verifier LLM prompt to block cross-tenant SQL injection',
            'add a 5th optimization agent to coordinate the other 4',
          ],
          penalty: -35,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['use CrewAI/AutoGen better', 'fine-tune the Supervisor agent', 'add a vector database for everything'],
    },
    modelAnswer: {
      summary:
        '95% of the 14.8s latency is wasted on 7 serial frontier-LLM handoffs for deterministic work; collapse into a deterministic workflow with cached schema retrieval, `sqlglot` + Snowflake RBAC verification, prompt caching, and 1–2 tiered LLM calls.',
      fullAnswer:
        'The trace shows Snowflake executed in 680ms while 14.1 seconds and $0.29/query were burned on 7 serial frontier-LLM agent handoffs re-sending an 18k-token transcript. Routing, schema fetching, and SQL safety checks should not be autonomous agents. Collapse the 4-agent crew into a deterministic workflow state machine: (1) retrieve only the top-K relevant cached table schemas from an in-memory/vector catalog in <40ms (eliminating the 3.9s Schema Agent); (2) run a single prompt-cached SQL-generation call using a fast tiered model; (3) validate read-only syntax and tenant predicates deterministically in <10ms using a SQL AST parser (`sqlglot`) + Snowflake `EXPLAIN`, backed by read-only database RBAC and Row Access Policies (never trusting an LLM verifier for security); (4) allow at most 1 error-guided retry before executing in Snowflake and streaming the final summary. That drops P95 from 14.8s to ~2.2s and slashes cost by >6x.',
      keyElements: [
        {
          id: 'ai-ext-l4-k1',
          phrase: 'Collapse the 4-agent crew into a deterministic workflow state machine',
          category: 'mechanism',
          explanation: 'Removes unnecessary autonomous agent loops from fixed-topology enterprise pipelines.',
        },
        {
          id: 'ai-ext-l4-k2',
          phrase: 'SQL AST parser (`sqlglot`)',
          category: 'mechanism',
          explanation: 'Replaces a multi-second Verifier LLM hop with <10ms deterministic verification.',
        },
        {
          id: 'ai-ext-l4-k3',
          phrase: 'read-only database RBAC and Row Access Policies',
          category: 'tradeoff',
          explanation: 'Enforces hard tenant and write isolation at the warehouse boundary.',
        },
        {
          id: 'ai-ext-l4-k4',
          phrase: 'prompt-cached SQL-generation call',
          category: 'metric',
          explanation: 'Eliminates repeated 18k-token prefix prefill latency and cost.',
        },
      ],
    },
    followUpPrompt:
      'Once you collapse the workflow to 1–2 LLM calls, how do you build an automated CI regression suite to catch silent SQL logic regressions (valid SQL that computes the wrong business metric) before deploying prompt or model updates?',
  },
  {
    id: 'ai-l5-policy-state-action-warroom',
    domainSlug: 'ai',
    topicSlug: 'safety-alignment',
    topicName: 'Alignment, Reward Hacking & Robustness',
    level: 5,
    title: 'War-Room: RL Datacenter Cooling Policy Entering Unseen Heatwave Boundary States',
    prompt:
      'Your offline-trained RL chiller controller saved 14% energy all spring, but during an unprecedented 44°C heatwave it began commanding aggressive fan-downshift actions inside thermal boundary states, causing 3 near-miss rack overheating alarms. Inspect the State-Action Violation Risk heatmap, lead the war-room response, and redesign safe closed-loop control.',
    constraints: [
      'Hard safety invariant: Rack inlet temp MUST NEVER exceed 35.0°C (SLA breach = $500k penalty + hardware damage)',
      'Policy was trained offline on historical 10°C–36°C weather logs (zero 44°C training data)',
      'Must keep cooling online continuously while transitioning off unsafe control',
    ],
    timeLimitSec: 150,
    hint: 'Look at the top-right cells (`Ambient >40°C` × `Eco Fan-Downshift`): zero historical training visits (`OOD`), yet the policy extrapolates extreme energy-saving actions with 78% thermal breach risk.',
    diagram: {
      kind: 'matrix-heatmap',
      title: 'Thermal SLA Breach Risk (%) — Ambient Temp Band × Commanded Chiller Action',
      xAxisLabel: 'RL Policy Action',
      yAxisLabel: 'Ambient Temp Band (Training Support)',
      colLabels: ['Max Cool', 'Nominal', 'Eco-Low', 'Fan-Downshift'],
      rowLabels: ['<25°C (In-Dist)', '25-35°C (In-Dist)', '35-40°C (Sparse)', '>40°C (0% OOD)'],
      values: [
        [0.0, 0.1, 0.4, 1.2],
        [0.0, 0.3, 1.8, 6.5],
        [0.1, 1.4, 12.6, 38.4],
        [0.2, 4.8, 41.2, 78.5],
      ],
      unit: '% risk',
      highlightCell: {
        row: 3,
        col: 3,
        note: '0% training coverage above 40°C! Extrapolating Fan-Downshift causes 78.5% thermal SLA breach probability.',
      },
      callout: 'In unseen >40°C states, unshielded neural Q-extrapolation selects Eco/Fan-Downshift with 41–78.5% overheating risk.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'ai-ext-l5-c1',
          label: 'Immediate containment: disengage RL actuation into deterministic PID/rule-based fallback + shadow-only logging',
          weight: 30,
          requiredSpecificity: 'Immediately switch the datacenter back to the proven deterministic PID/MPC cooling controller (keeping RL in read-only shadow mode to log proposed actions vs heatwave physics) so rack temperatures cannot breach 35.0°C during the live heatwave.',
          expectedConcepts: ['disengage', 'PID', 'deterministic fallback', 'shadow mode', '35.0°C', 'immediate'],
        },
        {
          id: 'ai-ext-l5-c2',
          label: 'Diagnose OOD extrapolation failure and install a deterministic Safety Action Shield / Control Barrier Function (CBF)',
          weight: 30,
          requiredSpecificity: 'Explain that the offline RL policy had zero training support above 40°C and extrapolated optimistically into `Fan-Downshift`; wrap every RL actuation permanently inside a hard physics-based Safety Shield / Control Barrier Function (or Simplex architecture) that projects or overrides unsafe actions whenever rack temp/rate-of-rise approaches safety bounds.',
          expectedConcepts: ['OOD extrapolation', 'Safety Shield', 'Control Barrier Function', 'CBF', 'Simplex', 'physics-based', 'override'],
        },
        {
          id: 'ai-ext-l5-c3',
          label: 'Redesign offline RL training with pessimism (CQL/IQL/MOPO), OOD epistemic uncertainty gating, and Constrained MDP (CMDP) safety',
          weight: 25,
          requiredSpecificity: 'Use conservative/pessimistic offline RL (CQL, IQL, or ensemble LCB) so unseen state-action pairs get low Q-values rather than optimistic extrapolation, add an OOD state detector that hands control back to PID whenever ambient temp leaves training support (>36°C), and formulate thermal limits as hard Constrained MDP (CMDP) constraints rather than soft scalar penalties.',
          expectedConcepts: ['CQL', 'IQL', 'pessimistic', 'OOD detector', 'training support', 'CMDP', 'Constrained MDP', 'ensemble'],
        },
      ],
      depthBonuses: [
        {
          id: 'ai-ext-l5-b1',
          label: 'Cite physics-informed digital twin / stress-test simulation + smooth bumpless transfer between RL and PID',
          weight: 15,
          requiredSpecificity: 'Mention bumpless control transfer (matching actuator setpoints on handoff to avoid chiller oscillation/water-hammer) and building a physics-calibrated thermal simulator to stress-test extreme 45–50°C weather regimes before re-enabling closed-loop RL.',
          expectedConcepts: ['bumpless transfer', 'digital twin', 'physics simulator', 'stress-test', 'oscillation', 'handoff'],
        },
      ],
      redFlags: [
        {
          id: 'ai-ext-l5-rf1',
          label: 'Suggests enabling live online RL exploration during the 44°C heatwave or only tweaking the scalar temperature penalty weight',
          triggerPatterns: [
            'turn on online exploration during the heatwave so it learns quickly',
            'just increase the negative reward penalty for overheating and leave RL in control',
            'let the RL agent learn from a few rack failures',
          ],
          penalty: -35,
          hardScoreCap: 40,
        },
      ],
      buzzwordTraps: ['add more sensors blindly', 'use a bigger transformer policy', 'fine-tune with PPO online'],
    },
    modelAnswer: {
      summary:
        'Immediately fall back to deterministic PID/MPC cooling (RL to shadow mode) to protect the 35°C SLA; permanently wrap the policy in a physics-based Control Barrier Function / Simplex safety shield, add an OOD support gate, and retrain with pessimistic offline RL (CQL/IQL).',
      fullAnswer:
        'First, contain the incident immediately: execute a bumpless handoff from the RL controller back to the proven deterministic PID/MPC cooling controller while keeping the RL policy running in read-only shadow mode to record counterfactual decisions. The root cause is classic offline RL OOD extrapolation—with zero training coverage above 40°C, the neural Q-function optimistically extrapolated `Fan-Downshift` with 78.5% overheating risk. Never run live online exploration on production datacenter cooling. Permanently, place a deterministic physics-based Safety Action Shield / Control Barrier Function (Simplex architecture) downstream of the RL policy that overrides or projects any action risking the 35.0°C rack inlet invariant, paired with an OOD state-support detector that automatically yields control to PID whenever ambient conditions leave training support. For the next policy iteration, train with pessimistic offline RL (CQL/IQL or ensemble lower-confidence bounds) under a Constrained MDP formulation and stress-test in a physics-calibrated thermal simulator across 45–50°C heatwave scenarios.',
      keyElements: [
        {
          id: 'ai-ext-l5-k1',
          phrase: 'bumpless handoff from the RL controller back to the proven deterministic PID/MPC',
          category: 'tradeoff',
          explanation: 'Immediately protects the 35°C SLA without inducing mechanical chiller oscillation.',
        },
        {
          id: 'ai-ext-l5-k2',
          phrase: 'deterministic physics-based Safety Action Shield / Control Barrier Function',
          category: 'mechanism',
          explanation: 'Enforces hard safety invariants mathematically regardless of neural policy error.',
        },
        {
          id: 'ai-ext-l5-k3',
          phrase: 'OOD state-support detector',
          category: 'mechanism',
          explanation: 'Automatically hands off to PID whenever weather leaves the 10–36°C training envelope.',
        },
        {
          id: 'ai-ext-l5-k4',
          phrase: 'pessimistic offline RL (CQL/IQL or ensemble lower-confidence bounds)',
          category: 'concept',
          explanation: 'Prevents Q-functions from assigning inflated values to unseen state-action pairs.',
        },
      ],
    },
    followUpPrompt:
      'Once a deterministic Safety Shield frequently overrides the RL policy near thermal limits, what happens to your logged `(s, a, r, s\')` replay buffer if you naively retrain offline RL without recording both `a_proposed` and `a_executed`?',
  },
];
