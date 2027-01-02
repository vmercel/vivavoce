import { z } from 'zod';

export const CoreDomainSlugSchema = z.enum([
  'python',
  'ml',
  'data-science',
  'mlops',
  'ai',
  'genai',
  'agentic-ai',
]);

export const DomainSlugSchema = z.string().min(2).max(40);
export type DomainSlug = z.infer<typeof DomainSlugSchema>;

export const DifficultyLevelSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);
export type DifficultyLevel = z.infer<typeof DifficultyLevelSchema>;

export const LEVEL_METADATA: Record<
  DifficultyLevel,
  { name: string; shortName: string; format: string; defaultTimeSec: number; description: string }
> = {
  1: {
    name: 'Apprentice',
    shortName: 'L1 Cloze',
    format: 'Fill-in-the-Blank',
    defaultTimeSec: 45,
    description: 'Speak the exact missing concept, bug fix, or operator in a real snippet or pipeline.',
  },
  2: {
    name: 'Practitioner',
    shortName: 'L2 Bug Hunt',
    format: 'Diagnosis',
    defaultTimeSec: 60,
    description: 'Diagnose what is broken in a failing snippet, chart, or architecture and explain why.',
  },
  3: {
    name: 'Engineer',
    shortName: 'L3 Trade-Offs',
    format: 'Hands-On Build',
    defaultTimeSec: 90,
    description: 'Design a concrete production solution under strict latency, memory, or data constraints.',
  },
  4: {
    name: 'Senior',
    shortName: 'L4 Critique',
    format: 'Architecture Deep-Dive',
    defaultTimeSec: 120,
    description: 'Inspect live telemetry nodes, expose bottlenecks, and redesign for scale and reliability.',
  },
  5: {
    name: 'Principal',
    shortName: 'L5 Scenario',
    format: 'War-Room Scenario',
    defaultTimeSec: 150,
    description: 'Navigate a high-stakes ambiguous production failure with conflicting infra and metric trade-offs.',
  },
};

export const RankGradeSchema = z.enum(['S', 'A', 'B', 'C', 'D', 'F']);
export type RankGrade = z.infer<typeof RankGradeSchema>;

export const EloTierSchema = z.enum([
  'Bronze',
  'Silver',
  'Gold',
  'Platinum',
  'Diamond',
  'Principal',
]);
export type EloTier = z.infer<typeof EloTierSchema>;

export const CodeClozeDiagramSchema = z.object({
  kind: z.literal('code-cloze'),
  title: z.string(),
  language: z.string(),
  lines: z.array(
    z.object({
      lineNo: z.number().int().positive(),
      code: z.string(),
      highlight: z.enum(['normal', 'blank', 'bug', 'focus']).optional(),
    })
  ),
  blanks: z.array(
    z.object({
      id: z.string(),
      placeholder: z.string(),
      label: z.string(),
    })
  ),
});

export const ArchitectureGraphDiagramSchema = z.object({
  kind: z.literal('architecture-graph'),
  title: z.string(),
  nodes: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      sublabel: z.string().optional(),
      type: z.enum(['service', 'db', 'cache', 'gpu', 'queue', 'model', 'user', 'alert']),
      x: z.number().min(0).max(100),
      y: z.number().min(0).max(100),
      status: z.enum(['healthy', 'warning', 'critical', 'blank']).optional(),
      telemetry: z.record(z.string()).optional(),
    })
  ),
  edges: z.array(
    z.object({
      from: z.string(),
      to: z.string(),
      label: z.string().optional(),
      style: z.enum(['solid', 'dashed', 'critical']).optional(),
    })
  ),
});

export const PipelineFlowDiagramSchema = z.object({
  kind: z.literal('pipeline-flow'),
  title: z.string(),
  stages: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      detail: z.string().optional(),
      status: z.enum(['normal', 'blank', 'bug', 'bottleneck']),
    })
  ),
  annotation: z.string().optional(),
});

export const MetricChartDiagramSchema = z.object({
  kind: z.literal('metric-chart'),
  title: z.string(),
  chartType: z.enum(['line', 'bar']),
  xLabel: z.string(),
  yLabel: z.string(),
  series: z.array(
    z.object({
      name: z.string(),
      color: z.string(),
      points: z.array(
        z.object({
          x: z.string(),
          y: z.number(),
          anomaly: z.boolean().optional(),
        })
      ),
    })
  ),
  callout: z.string().optional(),
});

const TraceSpanSchema = z.object({
  id: z.string(),
  label: z.string(),
  service: z.string(),
  startMs: z.number().min(0),
  durationMs: z.number().positive(),
  depth: z.number().int().min(0).max(4).default(0),
  status: z.enum(['ok', 'warning', 'error', 'blocked']).default('ok'),
  detail: z.string().optional(),
});

/**
 * Realistic distributed trace / flamegraph / profiler screen capture artifact
 * (Datadog, Jaeger, Py-Spy, Nsight-style span waterfall with lock/GC/kernel markers).
 * Supports interactive Bad vs Fixed comparison traces plus badSnippet / goodSnippet query/code context.
 */
export const TraceCaptureDiagramSchema = z.object({
  kind: z.literal('trace-capture'),
  title: z.string(),
  serviceName: z.string(),
  totalDurationMs: z.number().positive(),
  traceId: z.string().default('tr_9f4a2c81'),
  spans: z.array(TraceSpanSchema).min(2),
  badSnippet: z.string().optional(),
  goodSnippet: z.string().optional(),
  fixedTotalDurationMs: z.number().positive().optional(),
  fixedSpans: z.array(TraceSpanSchema).min(1).optional(),
  callout: z.string().optional(),
});

/**
 * Realistic terminal / production incident log / K8s describe / SQL EXPLAIN ANALYZE capture.
 */
export const TerminalLogDiagramSchema = z.object({
  kind: z.literal('terminal-log'),
  title: z.string(),
  command: z.string(),
  environment: z.string().default('prod-us-east-1'),
  lines: z.array(
    z.object({
      ts: z.string().optional(),
      level: z.enum(['info', 'warn', 'error', 'metric', 'highlight', 'blank']).default('info'),
      text: z.string(),
    })
  ).min(2),
  callout: z.string().optional(),
});

/**
 * Realistic 2D numeric matrix / confusion matrix / attention weights / feature drift heatmap.
 */
export const MatrixHeatmapDiagramSchema = z.object({
  kind: z.literal('matrix-heatmap'),
  title: z.string(),
  xAxisLabel: z.string(),
  yAxisLabel: z.string(),
  colLabels: z.array(z.string()).min(2),
  rowLabels: z.array(z.string()).min(2),
  values: z.array(z.array(z.number())).min(2),
  unit: z.string().optional(),
  highlightCell: z
    .object({
      row: z.number().int().min(0),
      col: z.number().int().min(0),
      note: z.string(),
    })
    .optional(),
  callout: z.string().optional(),
});

/**
 * Side-by-side structured comparison table for contrasting 2-3 concepts, algorithms,
 * data structures, or trade-offs without pointless box-and-arrow filler.
 */
export const ComparisonTableDiagramSchema = z.object({
  kind: z.literal('comparison-table'),
  title: z.string(),
  columns: z.array(z.string()).min(2).max(3),
  rows: z
    .array(
      z.object({
        aspect: z.string(),
        values: z.array(z.string()).min(2).max(3),
        highlight: z.boolean().optional(),
      })
    )
    .min(2)
    .max(5),
  callout: z.string().optional(),
});

/**
 * Step-by-step worked mathematical, statistical, or algorithmic calculation card
 * conveying tangible intuition with real numbers (formula -> given -> steps -> result).
 */
export const WorkedExampleDiagramSchema = z.object({
  kind: z.literal('worked-example'),
  title: z.string(),
  formula: z.string().optional(),
  given: z.string(),
  steps: z
    .array(
      z.object({
        label: z.string(),
        expression: z.string(),
        highlight: z.boolean().optional(),
      })
    )
    .min(2)
    .max(4),
  result: z.string(),
});

/**
 * Real drawn textbook vector diagram paired with typeset textbook math equations
 * (Perceptron/MLP, CNN convolution, Transformer attention, ResNet skip, LSTM cell,
 * Gradient Descent, SVM margin, Normal/Bayes curves, Decision Tree, Bias-Variance, ReAct loop).
 */
export const ConceptDiagramTemplateSchema = z.enum([
  // Core AI & ML Foundations (13)
  'perceptron-mlp',
  'activation-functions',
  'cnn-convolution',
  'transformer-attention',
  'resnet-skip',
  'rnn-lstm-cell',
  'gradient-descent',
  'svm-margin',
  'normal-distribution',
  'bayes-update',
  'decision-tree',
  'bias-variance',
  'agent-react-loop',
  // Python Internals (5)
  'gil-threads-vs-processes',
  'memory-refcount-gc',
  'mutable-binding-heap',
  'hash-table-dict',
  'asyncio-event-loop',
  // Data Science & Causal (4)
  'ab-testing-srm',
  'causal-did',
  'time-series-decomp',
  'sql-window-frame',
  // Machine Learning Applied (4)
  'kmeans-clusters',
  'roc-pr-curves',
  'shap-waterfall',
  'cv-leakage-split',
  // AI Extended (2)
  'rl-mdp-loop',
  'embedding-vector-space',
  // Generative AI (4)
  'tokenization-bpe',
  'kv-cache-prefill',
  'lora-low-rank',
  'hybrid-rag-rrf',
  // Agentic AI (3)
  'mcp-architecture',
  'multi-agent-supervisor',
  'hitl-checkpoint-graph',
  // MLOps & Serving (4)
  'feature-store-skew',
  'paged-attention-vllm',
  'canary-rollout-traffic',
  'drift-distribution-shift',
]);
export type ConceptDiagramTemplate = z.infer<typeof ConceptDiagramTemplateSchema>;

export const ConceptDiagramSchema = z.object({
  kind: z.literal('concept-diagram'),
  title: z.string(),
  template: ConceptDiagramTemplateSchema,
  equation: z.string().optional(),
  secondaryEquation: z.string().optional(),
  caption: z.string().optional(),
  annotations: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        detail: z.string(),
      })
    )
    .optional(),
});

export const VisualSceneLayoutSchema = z.enum([
  'token-strip',
  'vector-bars',
  'transform-flow',
  'split-compare',
  'coordinate-plot',
  'stacked-layers',
  'memory-heap',
  'timeline-gantt',
  'tree-branch',
  'distribution-curve',
  'matrix-grid',
  'state-cycle',
]);
export type VisualSceneLayout = z.infer<typeof VisualSceneLayoutSchema>;

export const VisualSceneItemSchema = z.object({
  label: z.string(),
  sublabel: z.string().optional(),
  value: z.string().optional(),
  accent: z.enum(['cyan', 'violet', 'amber', 'emerald', 'rose', 'sky']).optional(),
  bars: z
    .array(
      z.object({
        label: z.string(),
        pct: z.number().min(0).max(100),
      })
    )
    .optional(),
  x: z.number().min(0).max(100).optional(),
  y: z.number().min(0).max(100).optional(),
  isVector: z.boolean().optional(),
});

export const VisualSceneDiagramSchema = z.object({
  kind: z.literal('visual-scene'),
  layout: VisualSceneLayoutSchema,
  title: z.string(),
  kicker: z.string().optional(),
  inputLabel: z.string().optional(),
  items: z.array(VisualSceneItemSchema).min(2).max(6),
  equation: z.string().optional(),
  footerNote: z.string().optional(),
  accentPair: z.tuple([z.string(), z.string()]).optional(),
});
export type VisualSceneDiagram = z.infer<typeof VisualSceneDiagramSchema>;

export const DiagramSpecSchema = z.discriminatedUnion('kind', [
  CodeClozeDiagramSchema,
  ArchitectureGraphDiagramSchema,
  PipelineFlowDiagramSchema,
  MetricChartDiagramSchema,
  TraceCaptureDiagramSchema,
  TerminalLogDiagramSchema,
  MatrixHeatmapDiagramSchema,
  ComparisonTableDiagramSchema,
  WorkedExampleDiagramSchema,
  ConceptDiagramSchema,
  VisualSceneDiagramSchema,
]);
export type DiagramSpec = z.infer<typeof DiagramSpecSchema>;

export const RubricClaimSchema = z.object({
  id: z.string(),
  label: z.string(),
  weight: z.number().positive(),
  requiredSpecificity: z.string(),
  expectedConcepts: z.array(z.string()).min(1),
});
export type RubricClaim = z.infer<typeof RubricClaimSchema>;

export const RubricRedFlagSchema = z.object({
  id: z.string(),
  label: z.string(),
  triggerPatterns: z.array(z.string()).min(1),
  penalty: z.number().negative(),
  hardScoreCap: z.number().min(0).max(80),
});
export type RubricRedFlag = z.infer<typeof RubricRedFlagSchema>;

export const QuestionRubricSchema = z.object({
  rubricVersion: z.string().default('1.0.0'),
  passingThreshold: z.number().min(50).max(95).default(75),
  mustHaveClaims: z.array(RubricClaimSchema).min(1),
  depthBonuses: z.array(RubricClaimSchema).default([]),
  redFlags: z.array(RubricRedFlagSchema).default([]),
  buzzwordTraps: z.array(z.string()).default([]),
});
export type QuestionRubric = z.infer<typeof QuestionRubricSchema>;

export const ModelAnswerKeyElementSchema = z.object({
  id: z.string(),
  phrase: z.string(),
  category: z.enum(['concept', 'mechanism', 'tradeoff', 'metric']),
  explanation: z.string(),
});
export type ModelAnswerKeyElement = z.infer<typeof ModelAnswerKeyElementSchema>;

export const ModelAnswerSchema = z.object({
  summary: z.string(),
  fullAnswer: z.string(),
  keyElements: z.array(ModelAnswerKeyElementSchema).min(1),
});
export type ModelAnswer = z.infer<typeof ModelAnswerSchema>;

export const DomainDefinitionSchema = z.object({
  slug: DomainSlugSchema,
  name: z.string(),
  shortName: z.string(),
  tagline: z.string(),
  accentHex: z.string(),
  secondaryHex: z.string(),
  iconName: z.string(),
  sttGlossary: z.array(z.string()),
  topics: z.array(
    z.object({
      slug: z.string(),
      name: z.string(),
      description: z.string(),
    })
  ),
});
export type DomainDefinition = z.infer<typeof DomainDefinitionSchema>;

/**
 * Full server-side question including strict rubric and gold-standard model answer.
 * NEVER sent directly to mobile question deck endpoints (enforces Ephemeral Model Answer Lock).
 */
export const ServerQuestionSchema = z.object({
  id: z.string(),
  domainSlug: DomainSlugSchema,
  topicSlug: z.string(),
  topicName: z.string(),
  level: DifficultyLevelSchema,
  title: z.string(),
  prompt: z.string(),
  constraints: z.array(z.string()).default([]),
  timeLimitSec: z.number().int().min(20).max(240),
  hint: z.string(),
  diagram: DiagramSpecSchema,
  rubric: QuestionRubricSchema,
  modelAnswer: ModelAnswerSchema,
  followUpPrompt: z.string().optional(),
});
export type ServerQuestion = z.infer<typeof ServerQuestionSchema>;

/**
 * Illustrated Lesson / Cheatsheet card shown in a swipeable pre-assessment deck per domain.
 * Teaches core mental models, architecture patterns, and interview traps without leaking rubric answer keys.
 */
export const LessonCheckpointSchema = z.object({
  prompt: z.string().min(12),
  options: z.array(z.string().min(1)).min(2).max(3),
  correctIndex: z.number().int().min(0).max(2),
  explanation: z.string().min(12),
});
export type LessonCheckpoint = z.infer<typeof LessonCheckpointSchema>;

export const LessonStorySlideSchema = z.object({
  stepNumber: z.number().int().min(1).max(5),
  stageLabel: z.string(),
  headline: z.string(),
  diagram: DiagramSpecSchema,
  explanation: z.string(),
  warning: z.string().optional(),
});
export type LessonStorySlide = z.infer<typeof LessonStorySlideSchema>;

/* ============================================================================
 * Curious-Stack-Style Interactive 60fps Animated Motion Explainer Schema
 * ========================================================================== */

export const MotionAccentSchema = z.enum([
  'emerald',
  'amber',
  'cyan',
  'rose',
  'sky',
  'violet',
]);
export type MotionAccent = z.infer<typeof MotionAccentSchema>;

export const MotionNodeIconSchema = z.enum([
  'globe',
  'chat',
  'mail',
  'server',
  'db',
  'cache',
  'shield',
  'lock',
  'brain',
  'cpu',
  'gpu',
  'code',
  'file',
  'user',
  'layers',
  'bolt',
  'filter',
  'queue',
  'branch',
  'chart',
  'terminal',
  'spark',
  'key',
  'clock',
]);
export type MotionNodeIcon = z.infer<typeof MotionNodeIconSchema>;

export const MotionArchetypeSchema = z.enum([
  'flow-network',
  'dual-compare',
  'memory-pointers',
  'signal-curve',
  'pipeline-timeline',
  'vector-stage',
]);
export type MotionArchetype = z.infer<typeof MotionArchetypeSchema>;

export const MotionNodeSchema = z.object({
  id: z.string(),
  label: z.string(),
  sublabel: z.string().optional(),
  icon: MotionNodeIconSchema.default('server'),
  col: z.number().int().min(0).max(2),
  row: z.number().int().min(0).max(2),
  accent: MotionAccentSchema.optional(),
});
export type MotionNode = z.infer<typeof MotionNodeSchema>;

export const MotionEdgeSchema = z.object({
  id: z.string(),
  from: z.string(),
  to: z.string(),
  label: z.string().optional(),
});
export type MotionEdge = z.infer<typeof MotionEdgeSchema>;

export const MotionPanelSchema = z.object({
  id: z.string(),
  title: z.string(),
  accent: MotionAccentSchema,
  leftLabels: z.array(z.string()).min(1).max(3),
  centerLabel: z.string(),
  centerSublabel: z.string().optional(),
  centerIcon: MotionNodeIconSchema.default('server'),
  rightLabels: z.array(z.string()).min(1).max(3),
  bottomNote: z.string(),
  hasLock: z.boolean().optional(),
  singleActivePath: z.boolean().optional(),
});
export type MotionPanel = z.infer<typeof MotionPanelSchema>;

export const MotionMemorySlotSchema = z.object({
  id: z.string(),
  side: z.enum(['stack', 'heap']),
  label: z.string(),
  value: z.string(),
  address: z.string().optional(),
  accent: MotionAccentSchema.optional(),
});
export type MotionMemorySlot = z.infer<typeof MotionMemorySlotSchema>;

export const MotionCurveSeriesSchema = z.object({
  id: z.string(),
  label: z.string(),
  accent: MotionAccentSchema,
  points: z.array(z.tuple([z.number().min(0).max(100), z.number().min(0).max(100)])).min(4),
  dashed: z.boolean().optional(),
  fillUnder: z.boolean().optional(),
});
export type MotionCurveSeries = z.infer<typeof MotionCurveSeriesSchema>;

export const MotionTrackSchema = z.object({
  id: z.string(),
  label: z.string(),
  segments: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        startPct: z.number().min(0).max(100),
        endPct: z.number().min(0).max(100),
        accent: MotionAccentSchema,
        blocked: z.boolean().optional(),
      })
    )
    .min(1),
});
export type MotionTrack = z.infer<typeof MotionTrackSchema>;

export const MotionVectorDataSchema = z.object({
  rawInput: z.string(),
  tokens: z.array(z.object({ text: z.string(), id: z.string(), accent: MotionAccentSchema })).min(2).max(5),
  vectors: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        accent: MotionAccentSchema,
        dims: z.array(z.number().min(-1).max(1)).min(3).max(5),
        x: z.number().min(10).max(95),
        y: z.number().min(10).max(90),
      })
    )
    .min(2)
    .max(3),
  similarityNote: z.string(),
  equation: z.string().optional(),
});
export type MotionVectorData = z.infer<typeof MotionVectorDataSchema>;

export const MotionOverlaySchema = z.object({
  type: z.enum(['eye', 'lock', 'alert', 'check', 'eavesdropper', 'shield', 'bolt']),
  targetId: z.string(),
  label: z.string().optional(),
  tone: MotionAccentSchema.optional(),
});
export type MotionOverlay = z.infer<typeof MotionOverlaySchema>;

export const MotionReadoutSchema = z.object({
  label: z.string(),
  value: z.string(),
  badge: z.string().optional(),
  badgeTone: MotionAccentSchema.optional(),
  tone: MotionAccentSchema,
  scramble: z.boolean().optional(),
});
export type MotionReadout = z.infer<typeof MotionReadoutSchema>;

export const MotionBeatSchema = z.object({
  beatNumber: z.number().int().min(1).max(8),
  headlineWhite: z.string(),
  headlineAccent: z.string(),
  accent: MotionAccentSchema,
  narration: z.string(),
  durationMs: z.number().int().min(2200).max(9000).default(4200),
  focusIds: z.array(z.string()).default([]),
  dangerIds: z.array(z.string()).optional(),
  successIds: z.array(z.string()).optional(),
  activeEdges: z
    .array(
      z.object({
        edgeId: z.string(),
        packetLabel: z.string().optional(),
        wireTag: z.string().optional(),
        tone: MotionAccentSchema.optional(),
        encrypted: z.boolean().optional(),
      })
    )
    .optional(),
  overlays: z.array(MotionOverlaySchema).optional(),
  panelSubtitles: z.record(z.string(), z.string()).optional(),
  curveMarkerX: z.number().min(0).max(100).optional(),
  curveHighlightRange: z.tuple([z.number().min(0).max(100), z.number().min(0).max(100)]).optional(),
  curveCallout: z.string().optional(),
  timelinePlayheadPct: z.number().min(0).max(100).optional(),
  memoryLinks: z
    .array(
      z.object({
        from: z.string(),
        to: z.string(),
        tone: MotionAccentSchema.optional(),
        label: z.string().optional(),
      })
    )
    .optional(),
  memoryValues: z.record(z.string(), z.string()).optional(),
  vectorStageStep: z.number().int().min(0).max(3).optional(),
  readout: MotionReadoutSchema.optional(),
});
export type MotionBeat = z.infer<typeof MotionBeatSchema>;

export const MotionSceneSpecSchema = z.object({
  archetype: MotionArchetypeSchema,
  categoryBadge: z.string(),
  groupLeftLabel: z.string().optional(),
  groupRightLabel: z.string().optional(),
  nodes: z.array(MotionNodeSchema).optional(),
  edges: z.array(MotionEdgeSchema).optional(),
  panels: z.array(MotionPanelSchema).min(2).max(2).optional(),
  memorySlots: z.array(MotionMemorySlotSchema).optional(),
  xAxisLabel: z.string().optional(),
  yAxisLabel: z.string().optional(),
  curves: z.array(MotionCurveSeriesSchema).optional(),
  tracks: z.array(MotionTrackSchema).optional(),
  vectorData: MotionVectorDataSchema.optional(),
  beats: z.array(MotionBeatSchema).min(3).max(8),
});
export type MotionSceneSpec = z.infer<typeof MotionSceneSpecSchema>;

export const LessonCardSchema = z.object({
  id: z.string(),
  domainSlug: DomainSlugSchema,
  order: z.number().int().positive(),
  /** Progressive difficulty tier (1 = Basic Foundations -> 5 = Principal War-Room) */
  level: DifficultyLevelSchema.optional(),
  /** Cohesive curriculum module/chapter name (prevents topic whiplash) */
  moduleName: z.string().optional(),
  kicker: z.string(),
  title: z.string(),
  factSummary: z.string(),
  /** Concrete mechanism/signal explained directly (never meta-verbs like "Explore/Learn/Understand") */
  howToRead: z.string().optional(),
  /** Exact engineering action, usage rule, command, or pattern to apply */
  actionStep: z.string().optional(),
  keyTakeaways: z.array(z.string()).min(2).max(4),
  productionTrap: z.string(),
  diagram: DiagramSpecSchema,
  /** Progressive 3-to-5-slide horizontal visual story building the concept from first principles */
  storySlides: z.array(LessonStorySlideSchema).min(3).max(5).optional(),
  /** Curious-Stack-style 60fps beat-by-beat animated motion explainer */
  motionScene: MotionSceneSpecSchema.optional(),
  /** Optional 10-second active-recall checkpoint shown right after or every 3-4 slides */
  checkpoint: LessonCheckpointSchema.optional(),
  readTimeSec: z.number().int().min(10).max(90).default(25),
});
export type LessonCard = z.infer<typeof LessonCardSchema>;
