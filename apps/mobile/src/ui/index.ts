// Primitives
export {
  GlassCard,
  AnimatedButton,
  RankBadge,
  LevelPill,
  DomainChip,
  ProgressRing,
  type GlassCardProps,
  type AnimatedButtonProps,
  type AnimatedButtonVariant,
  type AnimatedButtonSize,
  type RankBadgeProps,
  type RankBadgeSize,
  type LevelPillProps,
  type DomainChipProps,
  type ProgressRingProps,
} from './primitives';

export {
  RichText,
  stripMarkdown,
  parseInlineMarkdown,
  renderInlineMarkdownNodes,
  type RichTextProps,
} from './primitives/RichText';

export {
  MathEquation,
  type MathEquationProps,
} from './primitives/MathEquation';

// Animated Visuals
export {
  AudioWaveformOrb,
  type AudioWaveformOrbProps,
} from './visuals/AudioWaveformOrb';

export {
  ScoreOdometerGauge,
  type ScoreOdometerGaugeProps,
} from './visuals/ScoreOdometerGauge';

export {
  DomainRadarChart,
  type DomainRadarChartProps,
  type RadarAxisPoint,
} from './visuals/DomainRadarChart';

export {
  ActivityHeatmap,
  type ActivityHeatmapProps,
  type ActivityHeatmapDay,
} from './visuals/ActivityHeatmap';

// Declarative Interactive Diagram Renderer
export {
  InteractiveDiagram,
  type InteractiveDiagramProps,
} from './diagrams/InteractiveDiagram';

// Curious-Stack-Style 60fps Motion Explainer Stage
export {
  MotionStage,
  MotionReadoutBar,
  KaraokeCaption,
  MOTION_PALETTE,
  getMotionColor,
  type MotionStageProps,
} from './motion';
