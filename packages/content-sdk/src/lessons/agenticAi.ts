import type { LessonCard } from '@vivavo/shared';

export const AGENTIC_AI_LESSONS: LessonCard[] = [
  {
    id: 'agentic-lesson-1',
    domainSlug: 'agentic-ai',
    order: 1,
    level: 1,
    moduleName: 'Core Loops & Tool Execution',
    kicker: 'Workflows vs Agents',
    title: 'Deterministic Workflows vs Autonomous Agents',
    howToRead:
      'Workflows follow code-defined branches with predictable latency and cost; autonomous agents let the Large Language Model (LLM) choose the next tool call dynamically at runtime.',
    actionStep:
      'Use fixed workflows whenever steps are known upfront (extraction, routing, classification) and reserve autonomous agent loops for open-ended multi-step problem solving.',
    factSummary:
      'Adding autonomous control flow multiplies latency, token spend, and failure surface. Production teams start with deterministic directed graphs and introduce LLM-directed loops only where branching paths cannot be enumerated in code.',
    keyTakeaways: [
      'Deterministic workflows guarantee bounded steps, fixed cost envelopes, and straightforward regression testing.',
      'Autonomous agents trade predictability for adaptability when tool selection depends on intermediate observations.',
      'Hybrid architectures wrap deterministic validation and approval nodes around bounded LLM reasoning steps.',
    ],
    productionTrap:
      'Wrapping a predictable 3-step pipeline in an unconstrained ReAct agent adds 4x latency and erratic tool-call loops with zero accuracy gain.',
    diagram: {
      kind: 'comparison-table',
      title: 'Deterministic Workflow vs Autonomous Agent',
      columns: ['Workflow', 'Autonomous Agent'],
      rows: [
        { aspect: 'Control Flow', values: ['Fixed in code', 'Chosen by LLM per step'], highlight: true },
        { aspect: 'Cost & Steps', values: ['Bounded & predictable', 'Variable (needs step cap)'] },
        { aspect: 'Best Fit', values: ['ETL, routing, triage', 'Open-ended debugging/research'] },
        { aspect: 'Failure Mode', values: ['Explicit exception', 'Silent loops & wrong tools'] },
      ],
      callout: 'Start with a deterministic workflow; escalate to an autonomous agent only when paths cannot be hardcoded.',
    },
    readTimeSec: 25,
  },
  {
    id: 'agentic-lesson-2',
    domainSlug: 'agentic-ai',
    order: 2,
    level: 1,
    moduleName: 'Core Loops & Tool Execution',
    kicker: 'Tool Idempotency',
    title: 'Idempotent Tool Execution & Schema Validation',
    howToRead:
      'Retrying a non-idempotent side-effect tool (like charging a card or sending an email) after a network timeout duplicates real-world actions unless every call carries an idempotency key.',
    actionStep:
      'Validate every LLM-generated tool argument against a strict Pydantic/JSON schema and require a deterministic `idempotency_key` on every state-mutating tool.',
    factSummary:
      'LLMs frequently retry tools when transient 504 timeouts hide a succeeded upstream write. Returning structured validation errors back into the observation channel lets the model self-correct malformed arguments cleanly.',
    keyTakeaways: [
      'Separate read-only tools from write/mutating tools so retries never duplicate external side effects.',
      'Pass deterministic `idempotency_key` hashes derived from `(run_id, step_id, target_id)` to payment and write APIs.',
      'Feed schema validation errors back as concise tool observations instead of crashing the entire agent run.',
    ],
    productionTrap:
      'Blindly retrying a timed-out `charge_customer` tool call without an idempotency key double-charges users when the first request actually succeeded.',
    diagram: {
      kind: 'code-cloze',
      title: 'tools/payments.py — Idempotent Tool Guard',
      language: 'python',
      lines: [
        { lineNo: 1, code: '# BUG: retry duplicates charge on 504', highlight: 'normal' },
        { lineNo: 2, code: 'def refund(order_id, amount):', highlight: 'bug' },
        { lineNo: 3, code: '    return stripe.refund(order_id, amount)', highlight: 'normal' },
        { lineNo: 4, code: '# SAFE: schema + idempotency key', highlight: 'normal' },
        { lineNo: 5, code: 'def refund_safe(req: RefundReq):', highlight: 'focus' },
        { lineNo: 6, code: '    key = f"{req.run_id}:{req.order_id}"', highlight: 'focus' },
        { lineNo: 7, code: '    return stripe.refund(req, idem=key)', highlight: 'normal' },
      ],
      blanks: [],
    },
    readTimeSec: 25,
  },
  {
    id: 'agentic-lesson-3',
    domainSlug: 'agentic-ai',
    order: 3,
    level: 2,
    moduleName: 'MCP & Graph Orchestration',
    kicker: 'Multi-Agent Systems',
    title: 'Supervisor-Worker Multi-Agent Graph & Context Isolation',
    howToRead:
      'A Supervisor node delegates narrow subtasks to specialized worker agents (SQL, Code, Web) and passes only minimal scoped state back, keeping each worker context clean and fast.',
    actionStep:
      'Pass explicit typed handoff payloads (task goal + required IDs) instead of forwarding the entire raw message transcript between sub-agents.',
    factSummary:
      'Forwarding raw 40k-token tool logs between sub-agents triggers quadratic token billing and distracts downstream planners. Scoped state reducers merge only concise structured results back into the parent graph.',
    keyTakeaways: [
      'Each sub-agent should receive only the minimal scoped context and least-privilege tool subset needed for its subtask.',
      'State reducers (e.g., LangGraph typed state) enforce deterministic merges when parallel workers return results.',
      'Supervisor routing prevents uncontrolled peer-to-peer ping-pong loops across specialized agents.',
    ],
    productionTrap:
      'Forwarding raw HTML and full multi-turn scratchpads across 4 sub-agents explodes input tokens 6x and causes downstream agents to hallucinate over stale observations.',
    diagram: {
      kind: 'architecture-graph',
      title: 'Supervisor-Worker Multi-Agent Orchestration Graph',
      nodes: [
        {
          id: 'supervisor',
          label: 'Supervisor Graph',
          sublabel: 'State Reducer + Budget',
          type: 'service',
          x: 16,
          y: 50,
          status: 'healthy',
          telemetry: { 'Max Steps': '12', 'Budget': '$0.15' },
        },
        {
          id: 'mcp-tools',
          label: 'MCP Tool Server',
          sublabel: 'Scoped Auth Tokens',
          type: 'cache',
          x: 52,
          y: 22,
          status: 'healthy',
          telemetry: { 'Tools': '6 read-only', 'P99': '45 ms' },
        },
        {
          id: 'worker-agent',
          label: 'Specialist Worker',
          sublabel: 'Isolated Context',
          type: 'model',
          x: 52,
          y: 78,
          status: 'warning',
          telemetry: { 'Input Toks': '3,200', 'Turns': '3' },
        },
        {
          id: 'hitl-gate',
          label: 'HITL Checkpoint',
          sublabel: 'Write Approval Gate',
          type: 'alert',
          x: 86,
          y: 50,
          status: 'healthy',
          telemetry: { 'State': 'Persisted', 'Policy': 'Writes Only' },
        },
      ],
      edges: [
        { from: 'supervisor', to: 'mcp-tools', label: 'discover', style: 'solid' },
        { from: 'supervisor', to: 'worker-agent', label: 'scoped handoff', style: 'solid' },
        { from: 'worker-agent', to: 'hitl-gate', label: 'mutating action', style: 'dashed' },
      ],
    },
    readTimeSec: 30,
  },
  {
    id: 'agentic-lesson-4',
    domainSlug: 'agentic-ai',
    order: 4,
    level: 3,
    moduleName: 'Resilience & Runaway Control',
    kicker: 'Trajectory Trace',
    title: 'Spotting Runaway Tool Loops in Agent Traces',
    howToRead:
      'Repeating identical `search_docs` tool spans with growing token counts shows the agent stuck in a retry loop because no duplicate-call detector or max-step circuit breaker terminated it.',
    actionStep:
      'Hash `(tool_name, normalized_args)` per run to block duplicate consecutive calls and enforce hard `max_steps` and cumulative token-budget circuit breakers.',
    factSummary:
      'Without loop guards, a single ambiguous tool error can cause an autonomous agent to burn 100k+ tokens and stall for 45 seconds before hitting an upstream HTTP timeout.',
    keyTakeaways: [
      'Track cumulative input/output tokens and wall-clock latency per agent run with hard circuit-breaker cutoffs.',
      'Detect duplicate `(tool_name, args)` calls and inject a corrective observation forcing a different strategy or graceful exit.',
      'Instrument every LLM reasoning step and tool invocation as child spans in OpenTelemetry / Langfuse.',
    ],
    productionTrap:
      'Relying only on an HTTP gateway timeout lets a looping agent exhaust your entire per-minute LLM token quota before the request aborts.',
    diagram: {
      kind: 'trace-capture',
      title: 'Agent Trace — Duplicate Tool-Call Loop Burning 68k Tokens',
      serviceName: 'support-agent-worker',
      totalDurationMs: 4200,
      traceId: 'tr_ag7f29c1',
      spans: [
        { id: 'sp-root', label: 'agent.run (12/12 steps hit)', service: 'orchestrator', startMs: 0, durationMs: 4200, depth: 0, status: 'error', detail: 'Terminated by hard budget breaker' },
        { id: 'sp-1', label: 'tool.sql_query (empty result)', service: 'mcp-sql', startMs: 120, durationMs: 480, depth: 1, status: 'warning', detail: '0 rows returned' },
        { id: 'sp-2', label: 'tool.sql_query (IDENTICAL args!)', service: 'mcp-sql', startMs: 800, durationMs: 520, depth: 1, status: 'error', detail: 'Duplicate call #2' },
        { id: 'sp-3', label: 'tool.sql_query (IDENTICAL args!)', service: 'mcp-sql', startMs: 1550, durationMs: 540, depth: 1, status: 'error', detail: 'Duplicate call #3 — loop!' },
        { id: 'sp-4', label: 'llm.plan (context bloated 68k tok)', service: 'llm-router', startMs: 2250, durationMs: 1850, depth: 1, status: 'blocked', detail: 'Cost spike $0.42 on 1 query' },
      ],
      callout: '3 identical SQL tool calls with zero state change prove a runaway loop — block duplicate args after 1 repeat.',
    },
    readTimeSec: 30,
  },
  {
    id: 'agentic-lesson-5',
    domainSlug: 'agentic-ai',
    order: 5,
    level: 4,
    moduleName: 'Sandboxing & Agent Security',
    kicker: 'MicroVM Sandbox',
    title: 'Sandbox Escape & Egress Denial in Code-Execution Agents',
    howToRead:
      'The container log shows agent-generated Python trying to read AWS metadata (`169.254.169.254`) and `/etc/shadow`, proving why code-execution agents require isolated microVMs with blocked egress.',
    actionStep:
      'Execute LLM-generated code inside ephemeral microVMs (e.g., Firecracker/E2B) with read-only rootfs, zero host secrets mounted, strict CPU/RAM quotas, and default-deny network egress.',
    factSummary:
      'Running `exec()` inside your API process—or even a shared Docker container with cloud IAM metadata access—turns any prompt injection into full Remote Code Execution (RCE) and credential theft.',
    keyTakeaways: [
      'Never run agent-generated code inside the host Python interpreter or containers holding production database/cloud credentials.',
      'Block link-local cloud metadata IPs (`169.254.169.254`) and restrict outbound egress to an explicit allowlist.',
      'Use kernel-level isolation (microVMs / gVisor) with short execution timeouts and ephemeral filesystems destroyed after each run.',
    ],
    productionTrap:
      'Using Python `exec()` with restricted `__builtins__` is trivially bypassed via object subclass introspection (`().__class__.__base__.__subclasses__()`).',
    diagram: {
      kind: 'terminal-log',
      title: 'Sandbox Runtime Audit — Blocked SSRF & Filesystem Probe',
      command: 'sandbox-ctl logs run_94e2 --security-events',
      environment: 'microvm-isolated-pool',
      lines: [
        { ts: '11:04:01', level: 'info', text: 'Spawned ephemeral Firecracker microVM (2 vCPU, 512MB RAM, net=deny-all)' },
        { ts: '11:04:02', level: 'warn', text: 'exec(agent_code.py): subprocess attempted GET http://169.254.169.254/latest/meta-data/' },
        { ts: '11:04:02', level: 'error', text: 'DENIED [egress-policy]: link-local metadata IP blocked by firewall' },
        { ts: '11:04:03', level: 'highlight', text: 'DENIED [seccomp/ro-fs]: open(/etc/shadow) EACCES -> run terminated & VM wiped' },
      ],
      callout: 'MicroVM + default-deny egress contained a prompt-injected credential-theft payload before any secret leaked.',
    },
    readTimeSec: 30,
  },
  {
    id: 'agentic-lesson-6',
    domainSlug: 'agentic-ai',
    order: 6,
    level: 5,
    moduleName: 'Evaluation & Privilege Control',
    kicker: 'Trajectory Evals',
    title: 'Evaluating Outcome Accuracy vs Trajectory Efficiency',
    howToRead:
      'The evaluation matrix shows Agent B reaches 92% accuracy like Agent A, but takes 3.4x more tool steps and 4.1x higher cost—proving outcome-only benchmarks hide severe production regressions.',
    actionStep:
      'Score every agent release on BOTH final outcome accuracy AND trajectory efficiency (tool precision, redundant step count, cost/task, and safety violation rate) before promoting.',
    factSummary:
      'Two agents with identical final accuracy can differ by 5x in latency and cost. Multi-dimensional trajectory evaluation catches silent looping, unnecessary tool calls, and privilege over-reach before production.',
    keyTakeaways: [
      'Measure final task success alongside tool-selection precision, average step count, and p95 cost per resolved task.',
      'Use deterministic mock tool environments and synthetic user simulators to reproduce multi-turn regressions in CI.',
      'Gate releases with zero-tolerance checks on unauthorized write calls or indirect prompt-injection compliance.',
    ],
    productionTrap:
      'Optimizing solely for pass@1 outcome accuracy rewards verbose agents that call 12 redundant tools and blow through latency SLAs.',
    diagram: {
      kind: 'matrix-heatmap',
      title: 'Agent Release Eval Matrix — Outcome vs Trajectory Cost',
      xAxisLabel: 'Agent Candidate',
      yAxisLabel: 'Eval Metric',
      colLabels: ['v1-Baseline', 'v2-ReAct', 'v3-Graph'],
      rowLabels: ['Outcome %', 'Tool Prec %', 'Step Eff %', 'Safety %'],
      values: [
        [84, 92, 93],
        [88, 54, 94],
        [82, 38, 91],
        [98, 76, 99],
      ],
      unit: '%',
      highlightCell: {
        row: 2,
        col: 1,
        note: 'v2-ReAct hits 92% accuracy but collapses to 38% step efficiency (redundant tool loops)',
      },
      callout: 'v3-Graph matches v2 accuracy (93%) while restoring 91% step efficiency and 99% safety compliance.',
    },
    readTimeSec: 30,
  },
];
