---
name: populate-question-bank
description: Author, validate, test, and seed production-grade technical interview domains, questions, atomic rubrics, illustrated lessons, and interactive diagrams for the Vivavo (@vivavo/content-sdk) question bank and Supabase PostgreSQL database.
---

# Vivavo Question Bank Population Skill

Use this Standard Operating Procedure (SOP) whenever you are asked to **create a new domain** or **extend an existing domain** in Vivavo (`@vivavo/content-sdk`). Every artifact you author must strictly conform to the Zod schemas in [`packages/shared/src/schemas/domain.ts`](../../../packages/shared/src/schemas/domain.ts) and the copy-paste contracts in [`contracts.md`](./contracts.md).

---

## 1. Non-Negotiable Engineering Pedagogy Rules

1. **Zero Textbook Trivia — Production-Only Scenarios**
   - Every question MUST anchor in a concrete production failure, latency budget, memory ceiling, metric anomaly, or architecture trade-off (e.g., OOMKills under cgroups, event-loop starvation, point-in-time backfill leakage, KV-cache preemption, NCCL stragglers).
   - Never ask "What is X?", "Define Y", or "List 3 differences between A and B".
2. **The 5-Tier Difficulty Ladder (L1 → L5)**
   Every domain MUST maintain balanced coverage across all 5 levels:
   - **L1 — Apprentice (`Fill-in-the-Blank`, `defaultTimeSec: 45`)**: Speak the exact missing code token, pipeline stage, or log/config fix and explain the underlying runtime mechanism.
   - **L2 — Practitioner (`Diagnosis / Bug Hunt`, `defaultTimeSec: 60`)**: Diagnose a concrete bug or anomaly inside a code snippet, metric chart, terminal log, trace, or matrix heatmap and explain *why* it happens + how to fix it.
   - **L3 — Engineer (`Hands-On Build / Trade-Offs`, `defaultTimeSec: 90`)**: Design a production solution under **at least 2 hard numeric constraints** (memory ceiling, latency SLA, QPS, cost, or data volume).
   - **L4 — Senior (`Architecture Deep-Dive / Critique`, `defaultTimeSec: 120`)**: Inspect live telemetry (architecture node metrics, trace waterfall, or matrix heatmap), expose bottlenecks, redesign for scale/reliability, and include a probing **`followUpPrompt`**.
   - **L5 — Principal (`War-Room Scenario`, `defaultTimeSec: 150`)**: Navigate an ambiguous, high-stakes live production outage with conflicting infrastructure and business-metric trade-offs; cover live triage, immediate stabilization, and permanent architecture; include a probing **`followUpPrompt`**.
3. **No-Mercy Atomic Rubric Rules**
   Vivavo uses a deterministic scorer (`computeDeterministicScore` in `packages/shared/src/scoring/deterministicScorer.ts`). LLMs never invent numeric scores—they only verify atomic claims and red flags.
   - `mustHaveClaims`: **2–3 items**. Recommended combined weight = **85** (e.g., `45 + 40` or `35 + 30 + 20` or `30 + 30 + 25`).
   - `depthBonuses`: **Exactly 1 item**. Recommended weight = **15**. Total weight (`mustHaveClaims + depthBonuses`) = **100**.
     - *Why 85/15?* Hitting all `mustHaveClaims` without the depth bonus scores `85` (passing `passingThreshold` of `75`–`78` while remaining `<= 93` because S-Rank requires perfection: all core claims + depth bonus + no hint + within timebox).
   - `passingThreshold`: `75` for L1–L3, `78` for L4–L5.
   - `redFlags`: **1–2 items** representing dangerous misconceptions or production-breaking advice. Every red flag MUST have:
     - `penalty`: negative number (`-25` to `-35`).
     - `hardScoreCap`: **`<= 55`** (typically `40`–`50`) — guarantees any red flag fails the attempt.
     - `triggerPatterns`: concrete phrases/ideas the grader flags.
   - `buzzwordTraps`: **2–3 items** representing hand-wavy clichés (e.g., `"just scale Kubernetes"`, `"add Redis caching"`) that deduct `-4` each (max `-12`) if uttered without mechanism.
   - Every claim ID within a question rubric MUST be unique (convention: `{domain}-l{level}-{slug}-c1`, `c2`, `b1`, `rf1`).
4. **Verbatim `modelAnswer.keyElements[].phrase` Requirement**
   - Every `modelAnswer` MUST contain **3–4 `keyElements`**, each categorized as `'concept' | 'mechanism' | 'tradeoff' | 'metric'`.
   - **CRITICAL INVARIANT**: Every `element.phrase` MUST appear **verbatim** (case-insensitive substring match) inside `modelAnswer.fullAnswer`. `validateContentBank()` fails immediately if even one character diverges.
5. **Anti-Spoiler Isolation & Hands-On Practitioner Lesson Slides (`READ -> DO -> TRAP`)**
   - **Zero Descriptions / Zero Meta-Fluff:** Lessons MUST teach **concrete diagnostic technique and hands-on action** — NEVER textbook descriptions or meta-explanations about what a trace/log/heatmap is (BANNED: *"Trace captures help visualize..."*, *"Understanding Trace Captures"*, *"Neglecting X leads to unseen bottlenecks"*).
   - **Strictly Progressive 5-Tier Ladder (`L1 Basic → L5 Principal`, 10 slides/level = 50/domain):**
     - `level: 1` (Orders `1..10`, **Basic Foundations — Clear Knowledge First**): Present foundational knowledge clearly and practically (`Python Data Types & Where Each Shines`, `list` vs `tuple`, `/` vs `//`, shallow vs deep copy, F1 harmonic mean, L1 vs L2, Bayes, CLT, P-values, BPE tokenization, Self-Attention, RAG vs Fine-Tuning, LoRA, ReAct loops). **Never** stamp valid syntax or basic concepts with artificial red `BUG` badges (`highlight: 'bug'` is forbidden on L1 `code-cloze` slides).
     - `level: 2` (Orders `11..20`, **Applied & Common Traps**): Practical mechanics, edge cases, statistical paradoxes (Simpson's/Berkson's/SRM), and common mistakes.
     - `level: 3` (Orders `21..30`, **Engineer Build & Trade-Offs**): Practical production architecture under numeric SLAs.
     - `level: 4` (Orders `31..40`, **Senior Diagnostics**): Profilers, flamegraphs, `EXPLAIN ANALYZE`, Triton/vLLM traces & recall heatmaps.
     - `level: 5` (Orders `41..50`, **Principal War-Room**): GPU roofline, CUDA Graphs, NCCL stragglers, disaggregated prefill-decode, offline RL safety shields.
   - **Pure Knowledge Acquisition (Definitions, Facts & Applications — Zero Advice):** Learners acquire skills from **exact definitions, formulas, concrete facts, and named real-world applications**—NEVER preachy imperative advice (`"Use X..."`, `"Apply..."`, `"Implement..."`, `"Define..."`, `"In interviews..."`) or passive meta-verbs (`"Explore..."`, `"Understand..."`, `"Learn..."`).
     - `howToRead` (`DEFINE` / `MECHANISM`): Exact definition, formula, or concrete runtime mechanism.
     - `actionStep` (`APPLIED` / `IN PROD`): Concrete named real-world system application (e.g., Netflix thumbnail bandits, Postgres `EXPLAIN`, vLLM KV-cache) or worked numeric/code example.
     - `productionTrap` (`KEY FACT`): Crisp mathematical property, complexity bound, or concrete edge case.
     - **Non-Expert Acronym Expansion Rule:** Always spell out every technical abbreviation or Greek symbol on first mention on the slide (e.g., `Markov Decision Process (MDP)`, `discount factor gamma (γ)`, `Retrieval-Augmented Generation (RAG)`). Never assume a non-expert already knows the acronym.
     - Keep `code-cloze` lines `<= 42` chars, never use placeholder matrix labels (`R1/R2/R3`, `C1/C2/C3`), and never leak schema-speak (`"Bug line"`, `"Focus line"`, `"# bug"`).
   - **Cohesive Modules & Active Checkpoints (`moduleName`, `checkpoint`):** Group slides into tight thematic chapters (`moduleName`) and attach a 10-second scenario `checkpoint` (`{ prompt, options, correctIndex, explanation }`) every 3–4 slides (slides #3, #6, #10 per level).
   - **Adaptive One-Screen Card (`IDEA / USE IT` at L1–L2 → `INSIGHT / ACTION` at L3–L5):** Each `LessonCard` fits one viewport cleanly:
     - `title` (`<= 58` chars): Specific technique/skill title (e.g., *"Spot Sync DB Call Blocking AsyncIO Loop"*).
     - `howToRead` (`<= 145` chars): **EXACTLY what signal/anomaly/metric to read in the visual** and what it proves.
     - `actionStep` (`<= 145` chars): **EXACTLY what engineering fix, command, or architecture change to execute**.
     - `productionTrap` (`<= 115` chars): Concrete failure mode when engineers misread that signal.
     - `factSummary` + `keyTakeaways` (3 bullets): Deeper context tucked cleanly inside the optional `Notes` sheet.
   - **Domain-Native Visual Profiles & Mandatory Diagnostic Signals:** Never cycle the exact same 7-kind visual pattern identically across domains. Match each domain's real practitioner artifacts (e.g., Python → `code-cloze`/`terminal-log`/`trace-capture`; ML → `metric-chart`/`matrix-heatmap`/`code-cloze`; MLOps → `terminal-log`/`trace-capture`/`architecture-graph`; GenAI → `trace-capture`/`terminal-log`/`matrix-heatmap`). **Every lesson diagram MUST showcase a concrete fault/anomaly/bottleneck** (red/amber span with ms skew, `error`/`warn` log line, `anomaly: true` metric inflection, `highlightCell` note, `bug`/`focus` code line) — all-green toy diagrams are rejected.
   - **Lessons teach transferable mental models, NEVER question answer keys.** An illustrated `LessonCard` teaches how to diagnose a flamegraph, decode `kubectl describe pod`, or threshold a confusion matrix—it must NEVER reproduce the exact numeric scenario or verbatim rubric claims of any question.
   - **Database isolation**: Public questions live in `public.questions` (readable by clients); rubrics and `modelAnswer` live strictly in `public.question_solutions` (RLS locked to `service_role` only). Never put `rubric` or `modelAnswer` fields into public question tables or client responses.

---

## 2. Visual Artifact Selection Matrix (All 10 `DiagramSpec` Kinds — Zero Decorative Diagrams)

**GOLDEN RULE:** Never draw a flowchart or box-and-arrow diagram for drawing's sake! Reserve `architecture-graph` (`>= 3` real system components) and `pipeline-flow` **strictly for genuine system-design / multi-stage dataflow architectures** (e.g., load balancing, RAG serving stack, RecSys funnel, GPU cluster). Use `concept-diagram` for real drawn textbook schematics paired with typeset math equations, `comparison-table` for contrasting concepts/algorithms, and `worked-example` for step-by-step math calculations!
**VISUAL-SEMANTIC MATCH RULE:** NEVER talk about interpreting a plot, curve, chart, or heatmap (e.g., ACF, Q-Q, ROC/PR, SHAP dependence, calibration, lift chart, confusion matrix) and then render a `code-cloze` calling `plt.show()` / `plot_acf()` / `shap.dependence_plot()`! Always render the **actual interpretable `metric-chart` or `matrix-heatmap`** with real numeric spikes, thresholds, and anomaly markers.

| `diagram.kind` | Best-Fit Levels | Ideal Scenarios | Mandatory Schema & Validation Rules |
|---|---|---|---|
| `concept-diagram` | **L1, L2, L3, L4**, Lessons | Real drawn textbook SVG schematics paired with typeset math equations across all 7 domains (39 templates: `perceptron-mlp`, `activation-functions`, `cnn-convolution`, `transformer-attention`, `resnet-skip`, `rnn-lstm-cell`, `gradient-descent`, `svm-margin`, `normal-distribution`, `bayes-update`, `decision-tree`, `bias-variance`, `agent-react-loop`, `gil-threads-vs-processes`, `memory-refcount-gc`, `mutable-binding-heap`, `hash-table-dict`, `asyncio-event-loop`, `ab-testing-srm`, `causal-did`, `time-series-decomp`, `sql-window-frame`, `kmeans-clusters`, `roc-pr-curves`, `shap-waterfall`, `cv-leakage-split`, `rl-mdp-loop`, `embedding-vector-space`, `tokenization-bpe`, `kv-cache-prefill`, `lora-low-rank`, `hybrid-rag-rrf`, `mcp-architecture`, `multi-agent-supervisor`, `hitl-checkpoint-graph`, `feature-store-skew`, `paged-attention-vllm`, `canary-rollout-traffic`, `drift-distribution-shift`) | `template` from canonical enum, `title`, optional `equation` / `secondaryEquation` (rendered via native `<MathEquation>`), optional `caption` & interactive `annotations[]`. Zero em/en dashes or curly quotes. |
| `comparison-table` | **L1, L2, L3**, Lessons | Contrasting 2–3 concepts/algorithms/types (Discriminative vs Generative, List vs Tuple, BFS vs DFS vs Dijkstra, L1 vs L2, RAG vs Fine-Tuning, On-Policy vs Off-Policy) | `columns` (2–3), `rows` (3–5) where each `row.values.length === columns.length`. Crisp factual cells. |
| `worked-example` | **L1, L2, L3, L4**, Lessons | Formulas, math, probability, tokenization, cost calculations (F1 Harmonic Mean, Bayes Theorem, OLS, Bellman Backup, Latency/Cost Math) rendered via textbook `<MathEquation>` | `given`, `steps` (2–4 numbered concrete expressions with verified arithmetic), `result`, optional LaTeX `formula`. |
| `code-cloze` | **L1, L2**, Lessons | Missing Python/SQL/YAML/PyTorch fix, concurrency bug, pipeline leakage, config typo | L1 questions MUST include >= 1 line with `highlight: 'blank'` and >= 1 entry in `blanks[]` whose `placeholder` (e.g. `___1___`) appears verbatim in the code line. **Lesson `code-cloze` cards MUST be 100% self-sufficient (6–8 lines, `<= 44` chars/line for zero mobile horizontal scroll)** explicitly contrasting BOTH Scenario A (`highlight: 'bug'` with exact runtime output/exception `# -> ValueError!`, `# -> [1, 2]`, etc.) AND Scenario B (`highlight: 'focus'` with exact fixed output `# -> []`, `# -> True`, etc.). Never leave a `print(...)` without showing what it yields, and never write vague traps like *"causes bugs"* or *"unexpected behavior"*. |
| `pipeline-flow` | **L1, L2, L3**, Lessons | Multi-stage ETL, RecSys funnels, shadow-to-canary CI/CD, MCTS/RAG pipelines | 3–6 stages. L1 MUST include a stage with `status: 'blank'`. Use `'bug'` or `'bottleneck'` to anchor diagnosis. Include a crisp 1-sentence `annotation`. |
| `architecture-graph` | **L3, L4, L5**, Lessons | Distributed microservices, GPU clusters, multi-agent graphs, feature stores | Coordinates `x, y` in `0..100` spaced cleanly into columns. Every `edge.from` and `edge.to` MUST match an existing `node.id`. **Every node MUST have non-empty `telemetry` dict on L4 questions and all Lessons.** |
| `metric-chart` | **L2, L5**, Lessons | ROC vs PR curves, training vs KPI divergence, profiler overhead, A/B peeking trajectories | `chartType: 'line' | 'bar'`. Keep X labels short (`<= 12` chars). Mark inflection/failure points with `anomaly: true`. Include a concrete `callout`. |
| `trace-capture` | **L2, L3, L4, L5**, Lessons | Datadog/Jaeger/Py-Spy/Nsight span waterfalls: N+1 ORM staircases, asyncio stalls, GIL locks, Triton batch queues, RAG rerankers, chunked prefill, multi-agent contention | `spans.length >= 2`, unique span `id`s, `depth` in `0..4`, `status` in `'ok' \| 'warning' \| 'error' \| 'blocked'`. **CRITICAL**: Every span MUST satisfy `startMs + durationMs <= totalDurationMs`. **For lesson traces, ALWAYS include interactive Bad vs Fixed comparison fields (`badSnippet`, `goodSnippet`, `fixedTotalDurationMs`, `fixedSpans[]`)** so learners see the exact bad query/code + broken waterfall AND toggle to the fixed query/code + collapsed waterfall on the same time axis. Never reuse cloned `480ms / 465ms / 385ms` spans or placeholder IDs (`1a2b3c4d`). |
| `terminal-log` | **L1, L2, L3, L4, L5**, Lessons | `kubectl describe pod` OOMKilled/NCCL timeout, Postgres `EXPLAIN ANALYZE`, `tracemalloc`/`gc` leak capture, vLLM KV-cache preemption, RL eval logs, SQL/K8s config cloze | `lines.length >= 2`, non-empty `command` and `environment`. L1 MUST include >= 1 line with `level: 'blank'`. Use `level: 'error' | 'warn' | 'metric' | 'highlight'` to direct visual focus + `callout`. |
| `matrix-heatmap` | **L2, L3, L4, L5**, Lessons | Confusion matrices, cost-weighted thresholds, Multi-Head Attention / lost-in-the-middle recall, Feature PSI Drift × Cohort, A/B SRM × Segment Simpson's, RL State-Action safety | `rowLabels.length >= 2`, `colLabels.length >= 2`. **CRITICAL**: `values.length === rowLabels.length` and EVERY row's length MUST equal `colLabels.length`. Keep labels compact (3–5 cols × 3–5 rows renders best on mobile). Optional `highlightCell` MUST have valid `0 <= row < rows` and `0 <= col < cols`. |

---

## 3. Step-by-Step SOP

### Workflow A: Extending an Existing Domain

1. **Inspect Existing Domain Topics & IDs**
   - Read `packages/content-sdk/src/domains.ts` to verify exact `topicSlug` and `topicName` strings for the target domain (`topicName` MUST match `domains.ts` character-for-character).
   - Check existing question IDs in `packages/content-sdk/src/questions/` and lesson IDs in `packages/content-sdk/src/lessons/` to prevent duplicates and cover under-represented topics/artifacts.
2. **Author New Questions (`ServerQuestion[]`)**
   - Add questions to the domain's file (or `{domain}Extended.ts` imported and spread into `ALL_QUESTIONS` in `packages/content-sdk/src/index.ts`).
   - Follow ID convention: `{domainPrefix}-l{1-5}-{kebab-scenario}` (e.g., `mlops-l2-kubectl-cuda-oom-nccl`).
   - Verify 85/15 rubric weight balance, `hardScoreCap <= 55`, verbatim `keyElements[].phrase` inside `fullAnswer`, `constraints.length >= 2`, and `followUpPrompt` on every L4/L5 question.
3. **Author New Illustrated Lessons (`LessonCard[]`)**
   - Append to `packages/content-sdk/src/lessons/{domain}.ts` with contiguous `order` integers (`1, 2, 3, ...`).
   - Ensure exactly **3 concise `keyTakeaways`**, a concrete `productionTrap` (> 20 chars), and a visually diverse `diagram` (zero answer-key leakage).
4. **Update Explicit Question → Lesson Mapping**
   - Open `packages/content-sdk/src/lessons/mapping.ts` and add EVERY new question ID to `QUESTION_TO_LESSON_MAP`, pointing to the exact best-matching `LessonCard.id` **in the same domain**.
5. **Update Tests, Validate, Typecheck & Seed**
   - Update expected counts in `packages/content-sdk/src/content.test.ts` if total counts changed.
   - Run the full verification pipeline (Section 4).

### Workflow B: Adding a Brand-New Domain

1. **Define the Domain in `packages/content-sdk/src/domains.ts`**
   - Choose a unique kebab-case `slug` (2–40 chars), distinct `accentHex` / `secondaryHex`, Lucide `iconName`, **>= 15 domain-specific `sttGlossary` terms** (acronyms, frameworks, error codes for Deepgram/Whisper speech recognition biasing), and **4–5 `topics`**.
   - If the domain becomes a core flagship domain, also update `CoreDomainSlugSchema` in `packages/shared/src/schemas/domain.ts`.
2. **Create Questions File (`packages/content-sdk/src/questions/{domain}.ts`)**
   - Author at least 5 questions (1 per level L1–L5; target 10 = 2 per level for launch quality).
   - Export `{DOMAIN}_QUESTIONS` and spread it into `ALL_QUESTIONS` in `packages/content-sdk/src/index.ts`.
3. **Create Illustrated Lessons File (`packages/content-sdk/src/lessons/{domain}.ts`)**
   - Author at least 4 lessons (target 6 with `order: 1..6` spanning >= 4 distinct `diagram.kind` values including `trace-capture`, `terminal-log`, and `matrix-heatmap`).
   - Export `{DOMAIN}_LESSONS` from `packages/content-sdk/src/lessons/index.ts` and spread into `ALL_LESSONS`.
4. **Map All Questions in `packages/content-sdk/src/lessons/mapping.ts`**
   - Add every question ID in the new domain to `QUESTION_TO_LESSON_MAP`.
5. **Update Tests, Validate, Typecheck & Seed**
   - Verify with Section 4 commands.

---

### Workflow C: Bulk LLM Database Population (50+ Lessons/Domain & 30+ Questions/Level)

To scale any domain (or all launch domains) to **50+ one-screen illustrated lessons per domain** and **30+ hands-on questions per difficulty level (L1–L5)** directly in real Supabase PostgreSQL (`public.lessons`, `public.questions`, and RLS-locked `public.question_solutions`):

```bash
# Resumable parallel LLM populator (strictly Zod-validated before every Supabase upsert)
pnpm content:populate -- --lessons-per-domain=50 --questions-per-level=30 --concurrency=6

# Expand a single domain only
pnpm content:populate -- --domain=python --lessons-per-domain=50 --questions-per-level=30

# Rebuild all 50 lessons/domain strictly progressive (L1 Basic -> L5 Principal, 10/level) + level-matched question re-linking
pnpm content:populate -- --progressive-lessons --lessons-only --lessons-per-domain=50 --concurrency=6

# Seed 10 classic high-frequency real-interview L1 fill-in-the-blank questions per domain
pnpm content:populate -- --seed-interview-l1 --concurrency=6

# Hot-reload the live API's Supabase catalog immediately without restart
curl -X POST http://localhost:4000/api/admin/reload-catalog
```

---

## 4. Validation, Testing & Supabase Seeding Commands

Always run ALL verification commands from the monorepo root (`/Users/mercelvubangsi/Documents/GitHub/iready`) before finishing:

```bash
# 1. Run strict schema, rubric, verbatim keyElement, diagram integrity & mapping validator
pnpm content:validate

# 2. Run Vitest content-sdk suite (including deterministic scorer S-Rank / Core-Only / Red-Flag tests)
pnpm --filter @vivavo/content-sdk test

# 3. Run strict TypeScript typecheck
pnpm --filter @vivavo/content-sdk typecheck

# 4. (When Supabase env vars are configured in apps/api/.env or shell)
# Upserts domains, topics, lessons, public questions, and RLS-protected question_solutions
pnpm --filter @vivavo/content-sdk exec tsx src/seedSupabase.ts
```

### Required Environment Variables for Seeding (`apps/api/.env` or shell)
- `SUPABASE_URL` — Project REST URL (`https://<project-ref>.supabase.co`)
- `SUPABASE_SERVICE_ROLE_KEY` — Service role key (required to write to `public.question_solutions`, which blocks all anon/authenticated access via RLS)

### Supabase Tables Populated by `seedSupabase.ts`
| Table | Conflict Key | Visibility / RLS |
|---|---|---|
| `public.domains` | `slug` | Public read (`is_custom = false`) |
| `public.topics` | `domain_slug,slug` | Public read |
| `public.lessons` | `id` | Public read |
| `public.questions` | `id` | Public read (NEVER includes rubrics or model answers) |
| `public.question_solutions` | `question_id` | **`service_role` ONLY** (zero client RLS policies) |

---

## 5. Pre-Commit Quality Checklist

- [ ] Every question is a hands-on production scenario (zero textbook trivia).
- [ ] Every domain has balanced L1–L5 coverage and valid `topicSlug` / exact `topicName`.
- [ ] Every question has 2–3 `mustHaveClaims`, 1 `depthBonuses` (85/15 split), 1–2 `redFlags` (`hardScoreCap <= 55`, negative `penalty`), and 2–3 `buzzwordTraps`.
- [ ] Every `modelAnswer.keyElements[].phrase` (3–4 items) exists verbatim inside `modelAnswer.fullAnswer`.
- [ ] Every L3 has `constraints.length >= 2`; every L4 and L5 has a non-empty `followUpPrompt`.
- [ ] Every `trace-capture` span satisfies `startMs + durationMs <= totalDurationMs`; every `matrix-heatmap` row length matches `colLabels.length`; every `architecture-graph` edge connects valid node IDs.
- [ ] Every lesson has a Curious-Stack-style 60fps animated `motionScene` (`motion_scene_json`, validated by `MotionSceneSpecSchema`) across 6 persistent animated archetypes (`flow-network`, `dual-compare`, `memory-pointers`, `signal-curve`, `pipeline-timeline`, `vector-stage`) with 4 to 6 beats, punchy two-tone headlines (`headlineWhite` + `headlineAccent`), gliding packet pills, node spotlight dimming, dramatic overlays (`eye`, `lock`, `alert`, `check`, `eavesdropper`), a concrete live `readout` bar, and concise 1-sentence voice narration per beat.
- [ ] Every lesson also retains its 3-to-5-slide `storySlides` (`story_slides_json`) narrative using diverse `visual-scene` layouts (NEVER `comparison-table` as a lesson illustration).
- [ ] STRICT DOMAIN AUTHENTICITY: Zero non-domain or household analogies (never baking cakes, recipes, kitchens, chefs, restaurants, pizza, magnets, traffic lights, or groceries); every example must use authentic in-domain artifacts and terminology, ordered strictly Noob (Slide 1) to Pro (Slide 50).
- [ ] Every lesson has 3 `keyTakeaways`, a concrete `productionTrap`, contiguous `order`, and zero rubric spoilers.
- [ ] 100% of question IDs are explicitly mapped in `QUESTION_TO_LESSON_MAP` to a same-domain lesson.
- [ ] `pnpm content:validate`, `pnpm --filter @vivavo/content-sdk test`, and `pnpm --filter @vivavo/content-sdk typecheck` all pass with zero errors.
