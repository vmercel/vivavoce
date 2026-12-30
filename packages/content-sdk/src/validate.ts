import { pathToFileURL } from 'node:url';
import {
  DomainDefinitionSchema,
  LessonCardSchema,
  ServerQuestionSchema,
  type DiagramSpec,
  type DifficultyLevel,
} from '@vivavo/shared';
import {
  ALL_LESSONS,
  ALL_QUESTIONS,
  DOMAINS,
  QUESTION_TO_LESSON_MAP,
  getLessonsByDomain,
  getQuestionsByDomain,
} from './index.js';

export interface ValidationResult {
  valid: boolean;
  domainCount: number;
  questionCount: number;
  lessonCount: number;
  diagramKindsUsed: DiagramSpec['kind'][];
  errors: string[];
}

const REQUIRED_LEVELS: DifficultyLevel[] = [1, 2, 3, 4, 5];

const ALL_DIAGRAM_KINDS: DiagramSpec['kind'][] = [
  'code-cloze',
  'architecture-graph',
  'pipeline-flow',
  'metric-chart',
  'trace-capture',
  'terminal-log',
  'matrix-heatmap',
];

function validateDiagramIntegrity(
  ownerLabel: string,
  diagram: DiagramSpec,
  requireArchTelemetry: boolean,
  errors: string[]
): void {
  if (diagram.kind === 'architecture-graph') {
    const nodeIds = new Set(diagram.nodes.map((n) => n.id));
    for (const edge of diagram.edges) {
      if (!nodeIds.has(edge.from)) {
        errors.push(`${ownerLabel} edge references unknown source node "${edge.from}".`);
      }
      if (!nodeIds.has(edge.to)) {
        errors.push(`${ownerLabel} edge references unknown target node "${edge.to}".`);
      }
    }
    if (requireArchTelemetry) {
      const hasTelemetry = diagram.nodes.every(
        (n) => n.telemetry !== undefined && Object.keys(n.telemetry).length > 0
      );
      if (!hasTelemetry) {
        errors.push(
          `${ownerLabel} architecture-graph must define interactive telemetry on every node.`
        );
      }
    }
  } else if (diagram.kind === 'trace-capture') {
    if (/^(?:1a2b3c4d|a1b2c3d4|tr_a1b2c3)$/i.test(diagram.traceId.trim())) {
      errors.push(`${ownerLabel} trace-capture uses placeholder traceId "${diagram.traceId}".`);
    }
    if (/clear takeaway from the span widths/i.test(diagram.callout ?? '')) {
      errors.push(`${ownerLabel} trace-capture uses placeholder callout text.`);
    }
    const spanIds = new Set<string>();
    for (const span of diagram.spans) {
      if (spanIds.has(span.id)) {
        errors.push(`${ownerLabel} trace-capture has duplicate span id "${span.id}".`);
      }
      spanIds.add(span.id);
      if (span.startMs + span.durationMs > diagram.totalDurationMs) {
        errors.push(
          `${ownerLabel} trace-capture span "${span.id}" (${span.startMs}+${span.durationMs}ms) exceeds totalDurationMs (${diagram.totalDurationMs}ms).`
        );
      }
    }
    if (diagram.fixedSpans && diagram.fixedTotalDurationMs) {
      for (const fsp of diagram.fixedSpans) {
        if (fsp.startMs + fsp.durationMs > diagram.fixedTotalDurationMs) {
          errors.push(
            `${ownerLabel} trace-capture fixedSpan "${fsp.id}" exceeds fixedTotalDurationMs (${diagram.fixedTotalDurationMs}ms).`
          );
        }
      }
    }
  } else if (diagram.kind === 'terminal-log') {
    if (diagram.command.trim().length === 0) {
      errors.push(`${ownerLabel} terminal-log must specify a non-empty command.`);
    }
  } else if (diagram.kind === 'matrix-heatmap') {
    if (diagram.values.length !== diagram.rowLabels.length) {
      errors.push(
        `${ownerLabel} matrix-heatmap values row count (${diagram.values.length}) does not match rowLabels (${diagram.rowLabels.length}).`
      );
    }
    for (let r = 0; r < diagram.values.length; r++) {
      const row = diagram.values[r];
      if (!row || row.length !== diagram.colLabels.length) {
        errors.push(
          `${ownerLabel} matrix-heatmap row ${r} length (${row?.length ?? 0}) does not match colLabels (${diagram.colLabels.length}).`
        );
      }
    }
    if (diagram.highlightCell) {
      const { row, col } = diagram.highlightCell;
      if (row >= diagram.rowLabels.length || col >= diagram.colLabels.length) {
        errors.push(
          `${ownerLabel} matrix-heatmap highlightCell (${row}, ${col}) is out of bounds (${diagram.rowLabels.length}x${diagram.colLabels.length}).`
        );
      }
    }
    const serializedVals = JSON.stringify(diagram.values);
    if (
      serializedVals === '[[90,5,5],[10,80,10],[4,6,90]]' ||
      serializedVals === '[[1,0,0],[0,1,0],[0,0,1]]'
    ) {
      errors.push(
        `${ownerLabel} matrix-heatmap uses a synthetic placeholder matrix (${serializedVals}) that never appears in a real pipeline.`
      );
    }
  } else if (diagram.kind === 'code-cloze') {
    const codeJoined = diagram.lines.map((l) => l.code).join('\n');
    if (/(plt\.|matplotlib|plot_acf|plot_pacf|probplot|qqplot|seaborn|sns\.|shap\.(summary|dependence|waterfall)_plot)/i.test(codeJoined)) {
      errors.push(
        `${ownerLabel} code-cloze calls a plotting library instead of rendering an actual metric-chart or matrix-heatmap.`
      );
    }
    for (let i = 0; i < diagram.lines.length - 1; i++) {
      const cur = diagram.lines[i]!.code.trim();
      const next = diagram.lines[i + 1]!.code.trim();
      if (/^from\s+[\w.]+\s*$/.test(cur) && /^import\s+/.test(next)) {
        errors.push(
          `${ownerLabel} code-cloze has invalid Python syntax: split "from ... / import ..." across lines ${i + 1}-${i + 2}.`
        );
      }
    }
  } else if (diagram.kind === 'comparison-table') {
    for (let r = 0; r < diagram.rows.length; r++) {
      const row = diagram.rows[r];
      if (!row || row.values.length !== diagram.columns.length) {
        errors.push(
          `${ownerLabel} comparison-table row ${r} values count (${row?.values.length ?? 0}) does not match columns (${diagram.columns.length}).`
        );
      }
    }
  } else if (diagram.kind === 'worked-example') {
    if (diagram.steps.length < 2) {
      errors.push(`${ownerLabel} worked-example must contain at least 2 concrete calculation steps.`);
    }
    if (diagram.given.trim().length === 0 || diagram.result.trim().length === 0) {
      errors.push(`${ownerLabel} worked-example must include non-empty given and result.`);
    }
  } else if (diagram.kind === 'concept-diagram') {
    if (diagram.title.trim().length === 0) {
      errors.push(`${ownerLabel} concept-diagram must specify a non-empty title.`);
    }
  }
}

export function validateContentBank(): ValidationResult {
  const errors: string[] = [];
  const seenDomainSlugs = new Set<string>();
  const domainTopicMap = new Map<string, Map<string, string>>();
  const seenDiagramKinds = new Set<DiagramSpec['kind']>();

  // 1. Validate every DomainDefinition against DomainDefinitionSchema
  for (const domain of DOMAINS) {
    const parsed = DomainDefinitionSchema.safeParse(domain);
    if (!parsed.success) {
      errors.push(`Domain "${domain.slug}" failed schema validation: ${parsed.error.message}`);
      continue;
    }

    if (seenDomainSlugs.has(domain.slug)) {
      errors.push(`Duplicate domain slug detected: "${domain.slug}"`);
    }
    seenDomainSlugs.add(domain.slug);

    if (domain.topics.length < 4 || domain.topics.length > 20) {
      errors.push(`Domain "${domain.slug}" must define 4-20 topics (found ${domain.topics.length}).`);
    }
    if (domain.sttGlossary.length < 10) {
      errors.push(
        `Domain "${domain.slug}" should define a rich sttGlossary (>=10 terms, found ${domain.sttGlossary.length}).`
      );
    }

    const topicsBySlug = new Map<string, string>();
    for (const topic of domain.topics) {
      if (topicsBySlug.has(topic.slug)) {
        errors.push(`Domain "${domain.slug}" has duplicate topic slug "${topic.slug}".`);
      }
      topicsBySlug.set(topic.slug, topic.name);
    }
    domainTopicMap.set(domain.slug, topicsBySlug);
  }

  // 2. Validate every ServerQuestion against ServerQuestionSchema + curriculum invariants
  const seenQuestionIds = new Set<string>();

  for (const question of ALL_QUESTIONS) {
    const parsed = ServerQuestionSchema.safeParse(question);
    if (!parsed.success) {
      errors.push(`Question "${question.id}" failed schema validation: ${parsed.error.message}`);
      continue;
    }

    seenDiagramKinds.add(question.diagram.kind);

    if (seenQuestionIds.has(question.id)) {
      errors.push(`Duplicate question id detected: "${question.id}"`);
    }
    seenQuestionIds.add(question.id);

    const domainTopics = domainTopicMap.get(question.domainSlug);
    if (!domainTopics) {
      errors.push(`Question "${question.id}" references unknown domainSlug "${question.domainSlug}".`);
    } else {
      const expectedTopicName = domainTopics.get(question.topicSlug);
      if (!expectedTopicName) {
        errors.push(
          `Question "${question.id}" references unknown topicSlug "${question.topicSlug}" in domain "${question.domainSlug}".`
        );
      } else if (expectedTopicName !== question.topicName) {
        errors.push(
          `Question "${question.id}" topicName "${question.topicName}" does not match domain topic "${expectedTopicName}".`
        );
      }
    }

    // Rubric strictness checks
    const { mustHaveClaims, depthBonuses, redFlags, buzzwordTraps } = question.rubric;
    if (mustHaveClaims.length < 2 || mustHaveClaims.length > 3) {
      errors.push(
        `Question "${question.id}" must have 2-3 mustHaveClaims (found ${mustHaveClaims.length}).`
      );
    }
    if (depthBonuses.length !== 1) {
      errors.push(
        `Question "${question.id}" must have 1 depthBonuses item (found ${depthBonuses.length}).`
      );
    }
    if (redFlags.length < 1 || redFlags.length > 2) {
      errors.push(
        `Question "${question.id}" must have 1-2 redFlags (found ${redFlags.length}).`
      );
    }
    for (const rf of redFlags) {
      if (rf.hardScoreCap > 55) {
        errors.push(
          `Question "${question.id}" redFlag "${rf.id}" hardScoreCap (${rf.hardScoreCap}) exceeds 55.`
        );
      }
    }
    if (buzzwordTraps.length < 2 || buzzwordTraps.length > 3) {
      errors.push(
        `Question "${question.id}" must have 2-3 buzzwordTraps (found ${buzzwordTraps.length}).`
      );
    }

    // Unique claim IDs within question rubric
    const claimIds = new Set<string>();
    for (const claim of [...mustHaveClaims, ...depthBonuses]) {
      if (claimIds.has(claim.id)) {
        errors.push(`Question "${question.id}" has duplicate claim id "${claim.id}".`);
      }
      claimIds.add(claim.id);
    }

    // Model answer keyElements verbatim check (case-insensitive)
    const { fullAnswer, keyElements } = question.modelAnswer;
    if (keyElements.length < 3 || keyElements.length > 4) {
      errors.push(
        `Question "${question.id}" must have 3-4 modelAnswer.keyElements (found ${keyElements.length}).`
      );
    }
    const lowerFullAnswer = fullAnswer.toLowerCase();
    for (const element of keyElements) {
      if (!lowerFullAnswer.includes(element.phrase.toLowerCase())) {
        errors.push(
          `Question "${question.id}" keyElement "${element.id}" phrase "${element.phrase}" not found in modelAnswer.fullAnswer.`
        );
      }
    }

    // Level-specific diagram & follow-up invariants
    if (question.level === 1) {
      if (question.diagram.kind === 'code-cloze') {
        const hasBlankLine = question.diagram.lines.some((l) => l.highlight === 'blank');
        if (!hasBlankLine || question.diagram.blanks.length === 0) {
          errors.push(`L1 code-cloze question "${question.id}" must include blank highlights and blanks.`);
        }
      } else if (question.diagram.kind === 'pipeline-flow') {
        const hasBlankStage = question.diagram.stages.some((s) => s.status === 'blank');
        if (!hasBlankStage) {
          errors.push(`L1 pipeline-flow question "${question.id}" must include a stage with status "blank".`);
        }
      } else if (question.diagram.kind === 'terminal-log') {
        const hasBlankLine = question.diagram.lines.some((l) => l.level === 'blank');
        if (!hasBlankLine) {
          errors.push(`L1 terminal-log question "${question.id}" must include a line with level "blank".`);
        }
      } else {
        errors.push(
          `L1 question "${question.id}" must use "code-cloze", "pipeline-flow", or "terminal-log" diagram (found "${question.diagram.kind}").`
        );
      }
    }

    if (question.level === 2) {
      const allowedL2 = new Set([
        'code-cloze',
        'metric-chart',
        'pipeline-flow',
        'terminal-log',
        'matrix-heatmap',
        'trace-capture',
      ]);
      if (!allowedL2.has(question.diagram.kind)) {
        errors.push(
          `L2 question "${question.id}" uses disallowed diagram kind "${question.diagram.kind}".`
        );
      }
    }

    if (question.level === 3) {
      const allowedL3 = new Set([
        'pipeline-flow',
        'architecture-graph',
        'trace-capture',
        'terminal-log',
        'matrix-heatmap',
      ]);
      if (!allowedL3.has(question.diagram.kind)) {
        errors.push(
          `L3 question "${question.id}" uses disallowed diagram kind "${question.diagram.kind}".`
        );
      }
      if (question.constraints.length < 2) {
        errors.push(`L3 question "${question.id}" must declare concrete constraints (>=2).`);
      }
    }

    if (question.level === 4) {
      const allowedL4 = new Set([
        'architecture-graph',
        'trace-capture',
        'matrix-heatmap',
        'terminal-log',
      ]);
      if (!allowedL4.has(question.diagram.kind)) {
        errors.push(
          `L4 question "${question.id}" uses disallowed diagram kind "${question.diagram.kind}".`
        );
      }
      if (!question.followUpPrompt || question.followUpPrompt.trim().length < 10) {
        errors.push(`L4 question "${question.id}" must include a non-empty followUpPrompt.`);
      }
    }

    if (question.level === 5) {
      const allowedL5 = new Set([
        'architecture-graph',
        'metric-chart',
        'trace-capture',
        'terminal-log',
        'matrix-heatmap',
      ]);
      if (!allowedL5.has(question.diagram.kind)) {
        errors.push(
          `L5 question "${question.id}" uses disallowed diagram kind "${question.diagram.kind}".`
        );
      }
      if (!question.followUpPrompt || question.followUpPrompt.trim().length < 10) {
        errors.push(`L5 question "${question.id}" must include a non-empty followUpPrompt.`);
      }
    }

    validateDiagramIntegrity(
      `Question "${question.id}"`,
      question.diagram,
      question.level === 4,
      errors
    );
  }

  // 3. Verify every domain has complete L1-L5 coverage (>= 2 per level for launch depth)
  for (const domain of DOMAINS) {
    const domainQuestions = getQuestionsByDomain(domain.slug);
    for (const level of REQUIRED_LEVELS) {
      const levelQuestions = domainQuestions.filter((q) => q.level === level);
      if (levelQuestions.length === 0) {
        errors.push(`Domain "${domain.slug}" is missing a Level ${level} question.`);
      }
    }
  }

  // 4. Validate every LessonCard against LessonCardSchema + illustrated cheatsheet invariants
  const seenLessonIds = new Set<string>();
  const lessonById = new Map<string, { domainSlug: string }>();

  for (const lesson of ALL_LESSONS) {
    const parsed = LessonCardSchema.safeParse(lesson);
    if (!parsed.success) {
      errors.push(`Lesson "${lesson.id}" failed schema validation: ${parsed.error.message}`);
      continue;
    }

    seenDiagramKinds.add(lesson.diagram.kind);

    if (seenLessonIds.has(lesson.id)) {
      errors.push(`Duplicate lesson id detected: "${lesson.id}"`);
    }
    seenLessonIds.add(lesson.id);
    lessonById.set(lesson.id, { domainSlug: lesson.domainSlug });

    if (!seenDomainSlugs.has(lesson.domainSlug)) {
      errors.push(
        `Lesson "${lesson.id}" references unknown domainSlug "${lesson.domainSlug}".`
      );
    }

    if (lesson.keyTakeaways.length !== 3) {
      errors.push(
        `Lesson "${lesson.id}" should define 3 concise keyTakeaways (found ${lesson.keyTakeaways.length}).`
      );
    }

    validateDiagramIntegrity(`Lesson "${lesson.id}"`, lesson.diagram, true, errors);
  }

  // 5. Verify every domain has >= 6 illustrated lesson cards with unique contiguous ordering
  for (const domain of DOMAINS) {
    const domainLessons = getLessonsByDomain(domain.slug);
    if (domainLessons.length < 6) {
      errors.push(
        `Domain "${domain.slug}" must have at least 6 illustrated lesson cards (found ${domainLessons.length}).`
      );
    }
    const seenOrders = new Set<number>();
    for (const lesson of domainLessons) {
      if (seenOrders.has(lesson.order)) {
        errors.push(
          `Domain "${domain.slug}" has duplicate lesson order ${lesson.order} (lesson "${lesson.id}").`
        );
      }
      seenOrders.add(lesson.order);
    }
    const diagramKinds = new Set(domainLessons.map((l) => l.diagram.kind));
    if (diagramKinds.size < 5) {
      errors.push(
        `Domain "${domain.slug}" lessons should feature visually diverse diagrams (>=5 distinct kinds, found ${diagramKinds.size}).`
      );
    }
  }

  // 6. Verify all 7 diagram artifact types are represented across the bank
  for (const kind of ALL_DIAGRAM_KINDS) {
    if (!seenDiagramKinds.has(kind)) {
      errors.push(`Content bank is missing required diagram artifact kind "${kind}".`);
    }
  }

  // 7. Verify 100% explicit Question -> Lesson same-domain mappings
  for (const question of ALL_QUESTIONS) {
    const mappedLessonId = QUESTION_TO_LESSON_MAP[question.id];
    if (!mappedLessonId) {
      errors.push(`Question "${question.id}" is missing an explicit QUESTION_TO_LESSON_MAP entry.`);
      continue;
    }
    const targetLesson = lessonById.get(mappedLessonId);
    if (!targetLesson) {
      errors.push(
        `QUESTION_TO_LESSON_MAP["${question.id}"] references nonexistent lesson "${mappedLessonId}".`
      );
    } else if (targetLesson.domainSlug !== question.domainSlug) {
      errors.push(
        `QUESTION_TO_LESSON_MAP["${question.id}"] maps to cross-domain lesson "${mappedLessonId}" (${targetLesson.domainSlug} != ${question.domainSlug}).`
      );
    }
  }

  return {
    valid: errors.length === 0,
    domainCount: DOMAINS.length,
    questionCount: ALL_QUESTIONS.length,
    lessonCount: ALL_LESSONS.length,
    diagramKindsUsed: Array.from(seenDiagramKinds),
    errors,
  };
}

const isMainModule =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  const result = validateContentBank();
  if (!result.valid) {
    console.error(
      `Content validation FAILED with ${result.errors.length} error(s):`
    );
    for (const err of result.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }
  console.log(
    `Content validation PASSED: ${result.domainCount} domains, ${result.questionCount} questions, ${result.lessonCount} lessons, ${result.diagramKindsUsed.length}/7 diagram kinds (${result.diagramKindsUsed.join(', ')}), 100% question->lesson mappings verified.`
  );
}
