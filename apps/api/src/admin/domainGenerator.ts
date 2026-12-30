import { randomUUID } from 'node:crypto';
import {
  DiagramSpecSchema,
  type DifficultyLevel,
  type DomainGenerationJob,
  type DomainProposal,
  type ProposedTopic,
} from '@vivavo/shared';
import { loadEnv } from '../config/env.js';
import type { VivavoRepository } from '../store/repository.js';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 44);
}

async function callJsonLlm(systemPrompt: string, userPrompt: string): Promise<string | null> {
  const env = loadEnv();

  // 1. Try Groq (free dev tier, fast)
  if (env.groqApiKey) {
    for (const model of ['openai/gpt-oss-120b', 'openai/gpt-oss-20b']) {
      try {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${env.groqApiKey}`,
          },
          body: JSON.stringify({
            model,
            temperature: 0.25,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
          }),
          signal: AbortSignal.timeout(25_000),
        });
        if (!res.ok) continue;
        const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) return text;
      } catch {
        // try next model/provider
      }
    }
  }

  // 2. Try Gemini
  if (env.geminiApiKey) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: { temperature: 0.25, responseMimeType: 'application/json' },
        }),
        signal: AbortSignal.timeout(25_000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return text;
      }
    } catch {
      // fall through
    }
  }

  // 3. Try OpenAI
  if (env.openaiApiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.25,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(25_000),
      });
      if (res.ok) {
        const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) return text;
      }
    } catch {
      // fall through
    }
  }

  return null;
}

function extractJsonObject<T>(raw: string): T | null {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}

/**
 * Uses our refined curriculum skill rules to draft a 15-topic progressive L1->L5
 * interview mastery checklist, 18-term STT glossary, tagline, and accent palette
 * for an admin-reviewed domain proposal.
 */
export async function draftCurriculumForProposal(proposal: DomainProposal): Promise<{
  tagline: string;
  accentHex: string;
  secondaryHex: string;
  sttGlossary: string[];
  refinedCurriculum: ProposedTopic[];
  source: 'llm' | 'structured-fallback';
}> {
  const system = [
    'You are Vivavo\x27s Curriculum Architect following docs/skills/populate-question-bank/SKILL.md.',
    'Design a hands-on, interview-grade 15-topic progressive curriculum (3 topics per difficulty level L1..L5) for a technical domain.',
    'L1=Foundations/Syntax/Core Mechanics, L2=Debugging/Common Traps, L3=Production Engineering & Trade-offs, L4=Senior Architecture Critique, L5=Principal War-Room Scenarios.',
    'Return ONLY raw JSON (no markdown fences).',
  ].join('\n');

  const user = [
    `Domain: ${proposal.proposedName}`,
    `Target Role: ${proposal.targetRole || 'Senior Engineer'}`,
    `Rationale: ${proposal.rationale || 'High-impact hands-on technical interview mastery'}`,
    '',
    'Return JSON with exact keys:',
    '{ "tagline": string (<=130 chars), "accentHex": "#RRGGBB", "secondaryHex": "#RRGGBB", "sttGlossary": string[15..20], "topics": [{ "order": 1..15, "slug": "kebab-case", "name": string, "level": 1..5, "description": string }] }',
  ].join('\n');

  const raw = await callJsonLlm(system, user);
  if (raw) {
    const parsed = extractJsonObject<{
      tagline?: string;
      accentHex?: string;
      secondaryHex?: string;
      sttGlossary?: string[];
      topics?: Array<{
        order?: number;
        slug?: string;
        name?: string;
        level?: number;
        description?: string;
      }>;
    }>(raw);

    if (parsed && Array.isArray(parsed.topics) && parsed.topics.length >= 6) {
      const normalizedTopics: ProposedTopic[] = parsed.topics.slice(0, 15).map((t, idx) => {
        const order = idx + 1;
        const level = Math.min(5, Math.max(1, Math.ceil(order / 3))) as DifficultyLevel;
        const name = (t.name ?? `${proposal.proposedName} Topic ${order}`).trim().slice(0, 95);
        return {
          order,
          slug: slugify(t.slug || name) || `topic-${order}`,
          name,
          level: ([1, 2, 3, 4, 5].includes(Number(t.level))
            ? Number(t.level)
            : level) as DifficultyLevel,
          description: (t.description ?? '').trim().slice(0, 220),
        };
      });

      return {
        tagline:
          parsed.tagline?.trim().slice(0, 180) ||
          proposal.tagline ||
          `Hands-on voice mastery for ${proposal.proposedName}.`,
        accentHex: /^#[0-9a-fA-F]{6}$/.test(parsed.accentHex ?? '')
          ? parsed.accentHex!
          : proposal.accentHex || '#06E5C3',
        secondaryHex: /^#[0-9a-fA-F]{6}$/.test(parsed.secondaryHex ?? '')
          ? parsed.secondaryHex!
          : proposal.secondaryHex || '#8B5CF6',
        sttGlossary:
          Array.isArray(parsed.sttGlossary) && parsed.sttGlossary.length >= 8
            ? parsed.sttGlossary.slice(0, 22).map((s) => String(s).trim()).filter(Boolean)
            : proposal.sttGlossary.length > 0
              ? proposal.sttGlossary
              : [proposal.proposedName, 'latency', 'throughput', 'idempotency', 'observability'],
        refinedCurriculum: normalizedTopics,
        source: 'llm',
      };
    }
  }

  // Deterministic structured fallback so Admin always gets an editable 15-topic scaffold
  const tiers: Array<{ level: DifficultyLevel; names: [string, string, string] }> = [
    {
      level: 1,
      names: [
        `${proposal.proposedName} Core Primitives & Mental Models`,
        'Execution Lifecycle & Memory/State Guarantees',
        'Foundational APIs, Schemas & Error Contracts',
      ],
    },
    {
      level: 2,
      names: [
        'Debugging Silent State & Concurrency Bugs',
        'Configuration Pitfalls & Runtime Validation',
        'Testing, Mocking & Deterministic Reproduction',
      ],
    },
    {
      level: 3,
      names: [
        'Latency, Throughput & Resource Trade-Offs',
        'Caching, Batching & Backpressure Engineering',
        'Observability, Tracing & SLO Instrumentation',
      ],
    },
    {
      level: 4,
      names: [
        'High-Availability Architecture Critique',
        'Zero-Downtime Rollouts & Capacity Scaling',
        'Security Boundaries, Auth & Least Privilege',
      ],
    },
    {
      level: 5,
      names: [
        'Multi-Region Outage & Cascading Failure Triage',
        'Cost / Performance FinOps Under 10x Traffic Surge',
        'Principal Cross-System Redesign War-Room',
      ],
    },
  ];

  const fallbackTopics: ProposedTopic[] = [];
  let ord = 1;
  for (const tier of tiers) {
    for (const name of tier.names) {
      fallbackTopics.push({
        order: ord,
        slug: slugify(name),
        name,
        level: tier.level,
        description: `Hands-on L${tier.level} interview skill for ${proposal.proposedName}.`,
      });
      ord += 1;
    }
  }

  return {
    tagline:
      proposal.tagline ||
      `Production internals, debugging, architecture trade-offs, and war-room scenarios for ${proposal.proposedName}.`,
    accentHex: proposal.accentHex || '#06E5C3',
    secondaryHex: proposal.secondaryHex || '#8B5CF6',
    sttGlossary:
      proposal.sttGlossary.length >= 10
        ? proposal.sttGlossary
        : [
            proposal.proposedName,
            'P99 latency',
            'throughput',
            'backpressure',
            'idempotency',
            'circuit breaker',
            'deadlock',
            'memory leak',
            'observability',
            'blue-green deployment',
            'canary rollout',
            'least privilege',
          ],
    refinedCurriculum: fallbackTopics,
    source: 'structured-fallback',
  };
}

const BANNED_TRAP_RX =
  /causes bugs|unexpected behavior|poor.*performance|misleading results/i;

function isSkillCompliantLesson(diagram: unknown, trap: string): boolean {
  const parsed = DiagramSpecSchema.safeParse(diagram);
  if (!parsed.success) return false;
  if (BANNED_TRAP_RX.test(trap)) return false;

  const d = parsed.data;
  if (d.kind === 'matrix-heatmap') {
    const s = JSON.stringify(d.values);
    if (s === '[[90,5,5],[10,80,10],[4,6,90]]' || s === '[[1,0,0],[0,1,0],[0,0,1]]') return false;
  }
  if (d.kind === 'trace-capture') {
    if (/^(?:1a2b3c4d|a1b2c3d4|tr_a1b2c3)$/i.test(d.traceId)) return false;
    if (/clear takeaway from the span widths/i.test(d.callout ?? '')) return false;
  }
  if (d.kind === 'code-cloze') {
    const joined = d.lines.map((l) => l.code).join('\n');
    if (/(plt\.|matplotlib|seaborn|plot_acf)/i.test(joined)) return false;
    if (!/(?:#|--|\/\/).*(?:->|→|=>|Error|Exception)/i.test(joined)) return false;
  }
  return true;
}

function buildFallbackSkillLesson(
  domainSlug: string,
  domainName: string,
  topic: ProposedTopic,
  sortOrder: number
) {
  const id = `${domainSlug}-gen-l${topic.level}-lesson-${String(sortOrder).padStart(2, '0')}`;
  const modLabel = `${topic.order}. ${topic.name}`;
  if (topic.level <= 2) {
    return {
      id,
      domain_slug: domainSlug,
      sort_order: sortOrder,
      level: topic.level,
      module_name: modLabel,
      kicker: topic.name.slice(0, 38),
      title: `${topic.name}: Bad vs Safe Pattern`.slice(0, 60),
      how_to_read: `In ${domainName}, naive handling of ${topic.name} leaks state or raises runtime errors; enforcing explicit bounds and validation guarantees predictable outputs.`,
      action_step: `Replace unchecked defaults with explicit guards and assert invariants in automated tests for ${topic.name}.`,
      fact_summary: `Mastering ${topic.name} in ${domainName} requires distinguishing failing edge cases from production-safe implementations under concurrency and load.`,
      key_takeaways: [
        `Always test ${topic.name} against empty, malformed, and high-concurrency inputs.`,
        `Surface explicit errors early instead of silently propagating corrupt state.`,
        `Verify both nominal and failure outputs before deploying ${domainName} changes.`,
      ],
      production_trap: `Ignoring failure boundaries in ${topic.name} silently corrupts downstream state and causes cascading P99 timeouts under load.`,
      read_time_sec: 35,
      diagram_spec_json: {
        kind: 'comparison-table',
        title: `${topic.name}: Naive vs Production-Safe`,
        columns: ['Naive Approach', 'Production-Safe Pattern'],
        rows: [
          { aspect: 'Failure Mode', values: ['Silent corruption / unhandled crash', 'Typed validation + explicit guardrail'], highlight: true },
          { aspect: 'Concurrency', values: ['Shared mutable state race', 'Isolated per-request state + idempotency'] },
          { aspect: 'Observability', values: ['Zero trace context on error', 'Structured logs + P99 metric alerts'] },
        ],
        callout: `In ${domainName}, verify ${topic.name} invariants under both normal and fault-injection scenarios.`,
      },
      checkpoint_json:
        sortOrder % 3 === 0
          ? {
              prompt: `In ${domainName} (${topic.name}), what prevents silent production regressions?`,
              options: [
                'Explicit runtime validation + isolated state + fault tests',
                'Relying on manual ad-hoc checks after deploy',
              ],
              correctIndex: 0,
              explanation: `Explicit validation and isolated state catch ${topic.name} failures before users see degraded latency or data loss.`,
            }
          : null,
    };
  }

  return {
    id,
    domain_slug: domainSlug,
    sort_order: sortOrder,
    level: topic.level,
    module_name: modLabel,
    kicker: topic.name.slice(0, 38),
    title: `${topic.name}: Bottleneck vs Fixed Trace`.slice(0, 60),
    how_to_read: `Unbounded calls in ${topic.name} create sequential blocking spans (620ms P99); adding pooling, caching, and explicit timeouts collapses latency to 48ms (13x faster).`,
    action_step: `Instrument distributed traces around ${topic.name}, bound queue/retry budgets, and isolate slow dependencies behind timeouts.`,
    fact_summary: `Production ${domainName} incidents in ${topic.name} show up first as blocked waterfall spans before turning into HTTP 504 outages.`,
    key_takeaways: [
      `Compare Bad vs Fixed traces on the same time axis to quantify true latency wins.`,
      `Bound queue wait, retry count, and per-hop timeouts explicitly.`,
      `Monitor P99 tail latency separately from averages to catch contention early.`,
    ],
    production_trap: `Missing timeouts and queue caps in ${topic.name} hold worker threads open until the entire ${domainName} tier cascades into 504s.`,
    read_time_sec: 40,
    diagram_spec_json: {
      kind: 'trace-capture',
      title: `${topic.name}: Bottleneck vs Fixed`,
      serviceName: `${domainSlug}-svc`,
      traceId: `tr_${domainSlug.slice(0, 3)}_${String(sortOrder).padStart(2, '0')}9f`,
      totalDurationMs: 620,
      badSnippet: `# Unbounded sequential execution in ${topic.slug} -> 620ms P99!`,
      goodSnippet: `# Pooled + bounded timeout + batching in ${topic.slug} -> 48ms`,
      spans: [
        { id: 'b1', label: `Ingress handler (${topic.slug})`, service: `${domainSlug}-api`, startMs: 0, durationMs: 25, depth: 0, status: 'ok', detail: 'Request parsed cleanly in 25ms.' },
        { id: 'b2', label: `Unbounded wait / retry loop`, service: `${domainSlug}-core`, startMs: 28, durationMs: 490, depth: 1, status: 'blocked', detail: 'Sequential unpooled work blocks worker for 490ms.' },
        { id: 'b3', label: `Downstream saturation -> 504 risk`, service: `${domainSlug}-db`, startMs: 520, durationMs: 95, depth: 1, status: 'error', detail: 'Tail latency breaches 500ms SLA.' },
      ],
      fixedTotalDurationMs: 48,
      fixedSpans: [
        { id: 'g1', label: `Ingress handler (${topic.slug})`, service: `${domainSlug}-api`, startMs: 0, durationMs: 12, depth: 0, status: 'ok', detail: 'Fast dispatch.' },
        { id: 'g2', label: `Pooled batched call (timeout=100ms)`, service: `${domainSlug}-core`, startMs: 13, durationMs: 34, depth: 1, status: 'ok', detail: 'Batched + pooled execution finishes in 34ms (13x faster).' },
      ],
      callout: `Bounded pooling + batching collapses ${topic.name} trace latency from 620ms to 48ms.`,
    },
    checkpoint_json: null,
  };
}

async function generateSkillLessonViaLlm(
  domainSlug: string,
  domainName: string,
  topic: ProposedTopic,
  sortOrder: number
) {
  const preferredKind =
    topic.level === 1
      ? sortOrder % 2 === 1
        ? 'code-cloze'
        : 'comparison-table'
      : topic.level === 2
        ? 'code-cloze'
        : topic.level === 3
          ? 'trace-capture'
          : topic.level === 4
            ? 'terminal-log'
            : 'metric-chart';

  const system = [
    'You are Vivavo\x27s Staff Engineer Lesson Author following docs/skills/populate-question-bank/SKILL.md.',
    'STRICT NON-NEGOTIABLE QUALITY RULES:',
    '1. If diagram.kind == "code-cloze": 6-8 lines, EVERY line <= 44 chars, MUST show Scenario A (highlight="bug") AND Scenario B (highlight="focus") with explicit concrete yield comments ("# -> ValueError!", "# -> [1] []", "-- -> 3 rows"). blanks: []. NEVER call plt./matplotlib.',
    '2. If diagram.kind == "trace-capture": MUST include badSnippet, goodSnippet, realistic 3-4 spans, fixedTotalDurationMs, and fixedSpans[]. NEVER use placeholder IDs (1a2b3c4d) or 480ms/465ms/385ms clones.',
    '3. If diagram.kind == "comparison-table": 2-3 columns, 3-4 crisp factual rows.',
    '4. If diagram.kind == "terminal-log": 4 realistic production log lines with error/warn/highlight + concrete remediation callout.',
    '5. If diagram.kind == "metric-chart": real numeric series with anomaly: true at inflection point + concrete callout.',
    '6. how_to_read (<=175 chars): explain concrete cause -> concrete outcome; expand acronyms on first use.',
    '7. production_trap (<=135 chars): concrete runtime error, metric impact, or failure mechanism. NEVER say "causes bugs", "unexpected behavior", "poor performance", or "misleading results".',
    'Return ONLY raw JSON.',
  ].join('\n');

  const user = [
    `Domain: ${domainName} (${domainSlug})`,
    `Level: L${topic.level} | Topic #${topic.order}: ${topic.name}`,
    `Preferred diagram.kind: "${preferredKind}"`,
    '',
    'Return JSON with exact keys:',
    '{ "title": string (<=56 chars), "kicker": string (<=34 chars), "how_to_read": string, "action_step": string, "fact_summary": string, "key_takeaways": [string, string, string], "production_trap": string, "diagram_spec_json": { ...valid DiagramSpec... }, "checkpoint_json": { "prompt": string, "options": [string, string], "correctIndex": 0|1, "explanation": string } | null }',
  ].join('\n');

  const raw = await callJsonLlm(system, user);
  if (raw) {
    const parsed = extractJsonObject<{
      title?: string;
      kicker?: string;
      how_to_read?: string;
      action_step?: string;
      fact_summary?: string;
      key_takeaways?: string[];
      production_trap?: string;
      diagram_spec_json?: unknown;
      checkpoint_json?: unknown;
    }>(raw);

    if (
      parsed &&
      parsed.title &&
      parsed.how_to_read &&
      parsed.production_trap &&
      isSkillCompliantLesson(parsed.diagram_spec_json, parsed.production_trap)
    ) {
      const id = `${domainSlug}-gen-l${topic.level}-lesson-${String(sortOrder).padStart(2, '0')}`;
      return {
        id,
        domain_slug: domainSlug,
        sort_order: sortOrder,
        level: topic.level,
        module_name: `${topic.order}. ${topic.name}`,
        kicker: (parsed.kicker || topic.name).slice(0, 38),
        title: parsed.title.slice(0, 62),
        how_to_read: parsed.how_to_read.slice(0, 220),
        action_step: (parsed.action_step || parsed.how_to_read).slice(0, 220),
        fact_summary: (parsed.fact_summary || parsed.how_to_read).slice(0, 320),
        key_takeaways:
          Array.isArray(parsed.key_takeaways) && parsed.key_takeaways.length === 3
            ? parsed.key_takeaways.map((s) => String(s).slice(0, 180))
            : [
                `Inspect ${topic.name} failure modes concretely before deploying.`,
                `Verify both broken and fixed outputs with automated tests.`,
                `Track P99 latency and error metrics in production.`,
              ],
        production_trap: parsed.production_trap.slice(0, 170),
        read_time_sec: 35,
        diagram_spec_json: parsed.diagram_spec_json,
        checkpoint_json: parsed.checkpoint_json ?? null,
      };
    }
  }

  return buildFallbackSkillLesson(domainSlug, domainName, topic, sortOrder);
}

function buildStrictQuestionForTopic(
  domainSlug: string,
  domainName: string,
  topic: ProposedTopic,
  lesson: {
    id: string;
    title: string;
    how_to_read: string;
    production_trap: string;
    diagram_spec_json: unknown;
  }
) {
  const qId = `${domainSlug}-gen-l${topic.level}-${topic.slug.slice(0, 24)}`;
  const timeLimits: Record<DifficultyLevel, number> = { 1: 45, 2: 60, 3: 90, 4: 120, 5: 150 };
  const prompt =
    topic.level === 1
      ? `In ${domainName}, explain the exact mechanism behind ${topic.name} and contrast the broken vs production-safe pattern.`
      : topic.level === 2
        ? `Diagnose the root cause of the ${topic.name} failure in this ${domainName} artifact and state the exact fix.`
        : `You are on call for a production ${domainName} service hitting SLA degradation in ${topic.name}. Explain the root mechanism, concrete trade-offs, and your exact remediation.`;

  const keyPhrase1 = topic.name;
  const keyPhrase2 = 'explicit validation and bounded limits';
  const keyPhrase3 = 'eliminate cascading latency or state corruption';

  const fullAnswer = `To solve ${keyPhrase1} in production ${domainName}, identify the concrete bottleneck or unsafe default first, apply ${keyPhrase2}, and verify with instrumentation to ${keyPhrase3}. ${lesson.how_to_read}`;

  return {
    publicRow: {
      id: qId,
      domain_slug: domainSlug,
      topic_slug: topic.slug,
      topic_name: topic.name,
      level: topic.level,
      title: `${topic.name} (${domainName} L${topic.level})`.slice(0, 72),
      prompt,
      constraints_json: [
        `Target domain: ${domainName} · L${topic.level}`,
        'State the concrete mechanism and production fix',
      ],
      time_limit_sec: timeLimits[topic.level],
      hint_text: `Focus on why the naive ${topic.name} pattern breaks and what concrete safeguard resolves it.`,
      diagram_spec_json: lesson.diagram_spec_json,
      follow_up_prompt:
        topic.level >= 4
          ? `How would your ${topic.name} fix behave under a 10x burst if a downstream dependency stalls?`
          : null,
      claim_count: 3,
      recommended_lesson_id: lesson.id,
      recommended_lesson_title: lesson.title,
    },
    solutionRow: {
      question_id: qId,
      rubric_version: '1.0.0',
      passing_threshold: 75,
      rubric_json: {
        rubricVersion: '1.0.0',
        passingThreshold: 75,
        mustHaveClaims: [
          {
            id: 'c1',
            label: `Pinpoint the exact failure mechanism in ${topic.name}`,
            weight: 45,
            requiredSpecificity: `Must explain the concrete runtime/architectural cause in ${topic.name}, not vague hand-waving.`,
            expectedConcepts: [topic.name.toLowerCase(), 'root cause', 'bottleneck', 'failure'],
          },
          {
            id: 'c2',
            label: `Propose the concrete production fix for ${topic.name}`,
            weight: 40,
            requiredSpecificity: 'Must specify an actionable engineering fix or pattern and why it resolves the issue.',
            expectedConcepts: ['fix', 'validation', 'bounded', 'isolated', 'timeout', 'pool'],
          },
        ],
        depthBonuses: [
          {
            id: 'b1',
            label: 'Quantify trade-offs, telemetry, or edge-case safeguards',
            weight: 15,
            requiredSpecificity: 'Mentions measurable latency/memory impact, monitoring alerts, or failure guardrails.',
            expectedConcepts: ['p99', 'metric', 'trace', 'rollback', 'trade-off', 'memory'],
          },
        ],
        redFlags: [
          {
            id: 'rf1',
            label: 'Dismissing production failure mode or recommending unsafe blind retries',
            triggerPatterns: ['ignore the error', 'just restart', 'infinite retry', 'disable validation'],
            penalty: -25,
            hardScoreCap: 50,
          },
        ],
        buzzwordTraps: ['best practices', 'just scale it', 'optimize performance'],
      },
      model_answer_json: {
        summary: lesson.how_to_read,
        fullAnswer,
        keyElements: [
          {
            id: 'ke1',
            phrase: keyPhrase1,
            category: 'concept',
            explanation: `Core mechanism under evaluation in ${domainName}.`,
          },
          {
            id: 'ke2',
            phrase: keyPhrase2,
            category: 'mechanism',
            explanation: 'Concrete engineering control that prevents unbounded failure.',
          },
          {
            id: 'ke3',
            phrase: keyPhrase3,
            category: 'tradeoff',
            explanation: lesson.production_trap,
          },
        ],
      },
    },
  };
}

/**
 * Runs the async Skill-Driven Lesson & Question Generation Engine for a refined domain proposal,
 * writing directly to Supabase (domains, topics, lessons, questions, question_solutions)
 * and reloading the live catalog on completion.
 */
export function launchDomainGenerationJob(
  proposal: DomainProposal,
  repo: VivavoRepository,
  options: { targetLessons?: number; targetQuestions?: number } = {}
): DomainGenerationJob {
  const curriculum =
    proposal.refinedCurriculum.length > 0 ? proposal.refinedCurriculum : [];
  const targetLessons = Math.max(
    5,
    Math.min(15, options.targetLessons ?? (curriculum.length || 15))
  );
  const targetQuestions = Math.max(
    5,
    Math.min(15, options.targetQuestions ?? (curriculum.length || 15))
  );

  const job: DomainGenerationJob = {
    id: randomUUID(),
    proposalId: proposal.id,
    domainSlug: proposal.suggestedSlug,
    domainName: proposal.proposedName,
    status: 'running',
    stage: 'preparing_curriculum',
    progressPct: 5,
    lessonsGenerated: 0,
    questionsGenerated: 0,
    targetLessons,
    targetQuestions,
    logs: [
      {
        ts: new Date().toISOString(),
        level: 'info',
        message: `Launched skill-driven generator for "${proposal.proposedName}" (${proposal.suggestedSlug}).`,
      },
    ],
    errorMessage: null,
    startedAt: new Date().toISOString(),
    completedAt: null,
  };

  repo.updateDomainProposal(proposal.id, { status: 'generating' });
  repo.upsertGenerationJob(job);

  const appendLog = (level: 'info' | 'success' | 'warn' | 'error', message: string) => {
    job.logs.push({ ts: new Date().toISOString(), level, message });
    if (job.logs.length > 60) job.logs.shift();
    repo.upsertGenerationJob({ ...job, logs: [...job.logs] });
  };

  void (async () => {
    try {
      // 1. Ensure 15-topic curriculum exists
      let topics = proposal.refinedCurriculum;
      let sttGlossary = proposal.sttGlossary;
      let tagline = proposal.tagline;

      if (topics.length < 5) {
        appendLog('info', 'Drafting 15-topic progressive L1→L5 curriculum via skill architect...');
        const drafted = await draftCurriculumForProposal(proposal);
        topics = drafted.refinedCurriculum;
        sttGlossary = drafted.sttGlossary;
        tagline = drafted.tagline;
        repo.updateDomainProposal(proposal.id, {
          refinedCurriculum: topics,
          sttGlossary,
          tagline,
        });
        appendLog('success', `Drafted ${topics.length} progressive topics (${drafted.source}).`);
      }

      const supabase = repo.getSupabaseClient();
      job.stage = 'upserting_domain_and_topics';
      job.progressPct = 15;
      appendLog(
        'info',
        supabase
          ? `Upserting domain "${proposal.suggestedSlug}" & ${topics.length} topics into Supabase...`
          : 'Running in local catalog mode (Supabase service role not attached).'
      );

      if (supabase) {
        const shortName = proposal.proposedName.split(/[\s&]+/)[0]?.slice(0, 12) || proposal.proposedName.slice(0, 12);
        const { error: domErr } = await supabase.from('domains').upsert(
          {
            slug: proposal.suggestedSlug,
            name: proposal.proposedName,
            short_name: shortName,
            tagline: tagline || `Hands-on voice mastery for ${proposal.proposedName}.`,
            accent_hex: proposal.accentHex || '#06E5C3',
            secondary_hex: proposal.secondaryHex || '#8B5CF6',
            icon_name: proposal.iconName || 'sparkles',
            stt_glossary: sttGlossary,
            is_active: true,
          },
          { onConflict: 'slug' }
        );
        if (domErr) throw new Error(`Domain upsert failed: ${domErr.message}`);

        const topicRows = topics.map((t, idx) => ({
          domain_slug: proposal.suggestedSlug,
          slug: t.slug,
          name: t.name,
          sort_order: idx + 1,
        }));
        const { error: topErr } = await supabase
          .from('topics')
          .upsert(topicRows, { onConflict: 'domain_slug,slug' });
        if (topErr) throw new Error(`Topics upsert failed: ${topErr.message}`);
        appendLog('success', `Persisted domain "${proposal.suggestedSlug}" + ${topicRows.length} topics.`);
      }

      // 2. Generate skill-validated lessons & strict-rubric questions topic-by-topic
      job.stage = 'generating_lessons_and_questions';
      const selectedTopics = topics.slice(0, targetLessons);

      for (let i = 0; i < selectedTopics.length; i++) {
        const topic = selectedTopics[i]!;
        const sortOrder = i + 1;
        appendLog('info', `[${sortOrder}/${selectedTopics.length}] Generating L${topic.level} lesson & strict rubric for "${topic.name}"...`);

        const lessonRow = await generateSkillLessonViaLlm(
          proposal.suggestedSlug,
          proposal.proposedName,
          topic,
          sortOrder
        );

        if (supabase) {
          const { error: lesErr } = await supabase
            .from('lessons')
            .upsert(lessonRow, { onConflict: 'id' });
          if (lesErr) {
            appendLog('warn', `Lesson upsert warning (${lessonRow.id}): ${lesErr.message}`);
          }
        }
        job.lessonsGenerated = sortOrder;

        if (i < targetQuestions) {
          const { publicRow, solutionRow } = buildStrictQuestionForTopic(
            proposal.suggestedSlug,
            proposal.proposedName,
            topic,
            lessonRow
          );
          if (supabase) {
            const { error: qErr } = await supabase
              .from('questions')
              .upsert(publicRow, { onConflict: 'id' });
            if (!qErr) {
              await supabase
                .from('question_solutions')
                .upsert(solutionRow, { onConflict: 'question_id' });
            } else {
              appendLog('warn', `Question upsert warning (${publicRow.id}): ${qErr.message}`);
            }
          }
          job.questionsGenerated = i + 1;
        }

        job.progressPct = Math.min(90, 15 + Math.round(((i + 1) / selectedTopics.length) * 75));
        repo.upsertGenerationJob({ ...job, logs: [...job.logs] });
      }

      // 3. Hot-reload live API catalog so Mobile + Web immediately see the new domain!
      job.stage = 'reloading_catalog';
      job.progressPct = 95;
      appendLog('info', 'Hot-reloading live Supabase catalog across API & Mobile clients...');
      const stats = await repo.reloadCatalog();

      job.status = 'completed';
      job.stage = 'completed';
      job.progressPct = 100;
      job.completedAt = new Date().toISOString();
      repo.updateDomainProposal(proposal.id, { status: 'published' });
      appendLog(
        'success',
        `Published "${proposal.proposedName}"! Live catalog now has ${stats.domains} domains, ${stats.lessons} lessons, and ${stats.questions} questions.`
      );
    } catch (err) {
      job.status = 'failed';
      job.stage = 'failed';
      job.errorMessage = err instanceof Error ? err.message : String(err);
      job.completedAt = new Date().toISOString();
      repo.updateDomainProposal(proposal.id, { status: 'refining' });
      appendLog('error', `Generation failed: ${job.errorMessage}`);
    }
  })();

  return job;
}
