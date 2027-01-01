import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  Bug,
  Clock,
  Cpu,
  Crosshair,
  Database,
  Flame,
  GitBranch,
  HelpCircle,
  Layers,
  LayoutGrid,
  Maximize2,
  Minus,
  Plus,
  Server,
  Sparkles,
  Terminal,
  User,
  X,
  Zap,
} from 'lucide-react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient as SvgLinearGradient,
  Marker,
  Path,
  Pattern,
  Polygon,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import type { DiagramSpec } from '@vivavo/shared';
import { FONTS, haptics, MONO_FONT, RADII, useTheme } from '../../core';
import { MathEquation } from '../primitives/MathEquation';
import { RichText } from '../primitives/RichText';
import { ConceptDiagramView } from './TextbookDiagrams';
import { VisualSceneDiagramView } from './VisualSceneDiagram';

type CodeClozeSpec = Extract<DiagramSpec, { kind: 'code-cloze' }>;
type ArchGraphSpec = Extract<DiagramSpec, { kind: 'architecture-graph' }>;
type PipelineFlowSpec = Extract<DiagramSpec, { kind: 'pipeline-flow' }>;
type MetricChartSpec = Extract<DiagramSpec, { kind: 'metric-chart' }>;
type TraceCaptureSpec = Extract<DiagramSpec, { kind: 'trace-capture' }>;
type TerminalLogSpec = Extract<DiagramSpec, { kind: 'terminal-log' }>;
type MatrixHeatmapSpec = Extract<DiagramSpec, { kind: 'matrix-heatmap' }>;
type ComparisonTableSpec = Extract<DiagramSpec, { kind: 'comparison-table' }>;
type WorkedExampleSpec = Extract<DiagramSpec, { kind: 'worked-example' }>;
type ArchNode = ArchGraphSpec['nodes'][number];
type ArchEdge = ArchGraphSpec['edges'][number];
type TraceSpan = TraceCaptureSpec['spans'][number];

export interface InteractiveDiagramProps {
  spec: DiagramSpec;
  expanded?: boolean;
  hideExpandButton?: boolean;
  hideCaption?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/* ============================================================================
 * Shared Utilities & 60fps UI-Thread Animated Primitives
 * ========================================================================== */

/**
 * Wraps text onto up to `maxLines` crisp lines without awkward mid-word slicing.
 */
function wrapSvgText(
  rawText: string,
  maxCharsPerLine: number,
  maxLines = 2
): string[] {
  const cleaned = rawText.trim().replace(/\s+/g, ' ');
  if (!cleaned) return [];
  if (cleaned.length <= maxCharsPerLine || maxLines <= 1) {
    if (cleaned.length <= maxCharsPerLine) return [cleaned];
    return [`${cleaned.slice(0, Math.max(1, maxCharsPerLine - 1)).trimEnd()}…`];
  }

  // Split tokens on spaces, while also allowing gentle breaks after '/' or '-' if a token is oversized
  const rawWords = cleaned.split(' ');
  const tokens: string[] = [];
  for (const w of rawWords) {
    if (w.length <= maxCharsPerLine) {
      tokens.push(w);
    } else if (w.includes('/')) {
      const parts = w.split('/');
      parts.forEach((p, idx) => {
        if (!p) return;
        tokens.push(idx < parts.length - 1 ? `${p}/` : p);
      });
    } else if (w.includes('-')) {
      const parts = w.split('-');
      parts.forEach((p, idx) => {
        if (!p) return;
        tokens.push(idx < parts.length - 1 ? `${p}-` : p);
      });
    } else {
      tokens.push(w);
    }
  }

  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const joiner =
      current.length === 0
        ? ''
        : current.endsWith('/') || current.endsWith('-')
          ? ''
          : ' ';
    const candidate = `${current}${joiner}${token}`;

    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else if (current.length === 0) {
      // Single token exceeds line budget
      lines.push(`${token.slice(0, Math.max(1, maxCharsPerLine - 1))}…`);
      if (lines.length === maxLines) return lines;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        // Pack remaining tokens onto the final line
        const rest = tokens.slice(i).join(' ').replace(/\/ /g, '/').replace(/- /g, '-');
        if (rest.length <= maxCharsPerLine) {
          lines.push(rest);
        } else {
          lines.push(`${rest.slice(0, Math.max(1, maxCharsPerLine - 1)).trimEnd()}…`);
        }
        return lines;
      }
      current = token;
    }
  }

  if (current.length > 0 && lines.length < maxLines) {
    lines.push(current);
  }

  return lines.slice(0, maxLines);
}

function PulsingBlankChip({
  text,
  compact = false,
}: {
  text: string;
  compact?: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) {
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(
      withSequence(
        withTiming(0.62, { duration: 920, easing: Easing.inOut(Easing.sin) }),
        withTiming(1, { duration: 920, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, [pulse, reducedMotion]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  return (
    <Animated.View
      style={[
        styles.blankInlineChip,
        compact && styles.blankInlineChipCompact,
        animStyle,
      ]}
    >
      <Text style={styles.blankInlineText}>{text}</Text>
    </Animated.View>
  );
}

function PipelineFlowConnector({
  accentColor,
  highlighted,
}: {
  accentColor: string;
  highlighted: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      progress.value = 0.5;
      return;
    }
    progress.value = withRepeat(
      withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.quad) }),
      -1,
      false
    );
  }, [progress, reducedMotion]);

  const dotStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: progress.value * 14 }],
    opacity: progress.value < 0.15 ? progress.value * 6 : progress.value > 0.85 ? (1 - progress.value) * 6 : 1,
  }));

  return (
    <View style={styles.pipelineConnectorRow}>
      <View style={styles.pipelineConnectorRail}>
        <View
          style={[
            styles.pipelineConnectorStem,
            { backgroundColor: highlighted ? accentColor : 'rgba(148, 163, 184, 0.3)' },
          ]}
        />
        <Animated.View
          style={[
            styles.pipelineConnectorPulseDot,
            { backgroundColor: accentColor },
            dotStyle,
          ]}
        />
        <View
          style={[
            styles.pipelineConnectorArrowBadge,
            {
              backgroundColor: '#0E1525',
              borderColor: highlighted ? accentColor : 'rgba(148, 163, 184, 0.35)',
            },
          ]}
        >
          <ArrowDown size={11} color={highlighted ? accentColor : '#94A3B8'} />
        </View>
      </View>
    </View>
  );
}

/* ============================================================================
 * 1. Code-Cloze Renderer (Crisp Dark Obsidian IDE Frame)
 * ========================================================================== */

const CODE_KEYWORDS = new Set([
  'def',
  'async',
  'await',
  'return',
  'class',
  'import',
  'from',
  'if',
  'elif',
  'else',
  'for',
  'while',
  'with',
  'as',
  'try',
  'except',
  'finally',
  'yield',
  'lambda',
  'in',
  'not',
  'and',
  'or',
  'None',
  'True',
  'False',
  'SELECT',
  'FROM',
  'WHERE',
  'GROUP',
  'BY',
  'JOIN',
  'LEFT',
  'ON',
  'AS',
  'ORDER',
  'LIMIT',
  'WITH',
  'const',
  'let',
  'function',
]);

function renderSyntaxTokens(segment: string, expanded: boolean): React.ReactNode {
  const trimmed = segment.trimStart();
  const baseStyle = expanded ? styles.codeTextExpanded : styles.codeText;
  if (trimmed.startsWith('#') || trimmed.startsWith('//') || trimmed.startsWith('--')) {
    return <Text style={[baseStyle, styles.syntaxComment]}>{segment}</Text>;
  }

  const tokens = segment.split(/(\s+|[()[\]{}:.,=+\-*/<>]+)/);
  return (
    <Text style={baseStyle}>
      {tokens.map((tok, i) => {
        if (!tok) return null;
        if (CODE_KEYWORDS.has(tok)) {
          return (
            <Text key={i} style={styles.syntaxKeyword}>
              {tok}
            </Text>
          );
        }
        if (/^(['"`]).*\1$/.test(tok)) {
          return (
            <Text key={i} style={styles.syntaxString}>
              {tok}
            </Text>
          );
        }
        if (/^\d+(\.\d+)?$/.test(tok)) {
          return (
            <Text key={i} style={styles.syntaxNumber}>
              {tok}
            </Text>
          );
        }
        if (tok.startsWith('@')) {
          return (
            <Text key={i} style={styles.syntaxDecorator}>
              {tok}
            </Text>
          );
        }
        return tok;
      })}
    </Text>
  );
}

function renderHighlightedCodeSegments(
  code: string,
  placeholders: string[],
  isBlankLine: boolean,
  expanded: boolean
): React.ReactNode {
  const activePlaceholder = placeholders.find((p) => p.length > 0 && code.includes(p));
  if (activePlaceholder) {
    const parts = code.split(activePlaceholder);
    return (
      <View style={styles.codeInlineRow}>
        {parts.map((part, idx) => (
          <React.Fragment key={idx}>
            {part.length > 0 ? renderSyntaxTokens(part, expanded) : null}
            {idx < parts.length - 1 ? (
              <PulsingBlankChip text={activePlaceholder} compact={!expanded} />
            ) : null}
          </React.Fragment>
        ))}
      </View>
    );
  }

  if (isBlankLine && /_{3,}|\?{3,}|\[BLANK\]/i.test(code)) {
    const match = code.match(/_{3,}|\?{3,}|\[BLANK\]/i);
    if (match && match[0]) {
      const token = match[0];
      const parts = code.split(token);
      return (
        <View style={styles.codeInlineRow}>
          {parts.map((part, idx) => (
            <React.Fragment key={idx}>
              {part.length > 0 ? renderSyntaxTokens(part, expanded) : null}
              {idx < parts.length - 1 ? (
                <PulsingBlankChip text={token} compact={!expanded} />
              ) : null}
            </React.Fragment>
          ))}
        </View>
      );
    }
  }

  return <View style={styles.codeInlineRow}>{renderSyntaxTokens(code, expanded)}</View>;
}

function CodeClozeView({
  spec,
  expanded,
  onExpand,
}: {
  spec: CodeClozeSpec;
  expanded: boolean;
  onExpand?: () => void;
}) {
  const placeholders = useMemo(
    () => spec.blanks.map((b) => b.placeholder).filter(Boolean),
    [spec.blanks]
  );

  const hasLongLines = useMemo(
    () => spec.lines.some((l) => l.code.length > 38),
    [spec.lines]
  );

  return (
    <View style={[styles.ideFrame, expanded && styles.ideFrameExpanded]}>
      {/* Dark IDE Header Bar */}
      <View style={styles.ideHeader}>
        <View style={styles.ideTrafficLights}>
          <View style={[styles.trafficDot, { backgroundColor: '#FF5F56' }]} />
          <View style={[styles.trafficDot, { backgroundColor: '#FFBD2E' }]} />
          <View style={[styles.trafficDot, { backgroundColor: '#27C93F' }]} />
        </View>

        <Text style={styles.ideTitle} numberOfLines={1}>
          {spec.title}
        </Text>

        <View style={styles.ideHeaderRight}>
          <View style={styles.langPill}>
            <Text style={styles.langPillText}>{spec.language.toUpperCase()}</Text>
          </View>
          {onExpand ? (
            <Pressable
              onPress={onExpand}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Expand code diagram"
              style={styles.expandIconBtnDark}
            >
              <Maximize2 size={13} color="#CBD5E1" />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Horizontal Scrollable Code Surface (never wraps mid-token) */}
      <ScrollView
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.codeScrollContent, { paddingRight: 16 }]}
      >
        <View style={styles.codeLinesColumn}>
          {spec.lines.map((line) => {
            const hl = line.highlight ?? 'normal';
            const isBug = hl === 'bug';
            const isBlank = hl === 'blank';
            const isFocus = hl === 'focus';

            return (
              <View
                key={line.lineNo}
                style={[
                  styles.codeLineRow,
                  expanded && styles.codeLineRowExpanded,
                  isBug && styles.codeLineBug,
                  isBlank && styles.codeLineBlank,
                  isFocus && styles.codeLineFocus,
                ]}
              >
                <View style={styles.gutterCol}>
                  <Text
                    style={[
                      styles.lineNoText,
                      expanded && styles.lineNoTextExpanded,
                      isBug && { color: '#FB7185' },
                      isBlank && { color: '#06E5C3' },
                    ]}
                  >
                    {line.lineNo}
                  </Text>
                </View>

                <View style={styles.codeContentCol}>
                  {renderHighlightedCodeSegments(line.code, placeholders, isBlank, expanded)}
                </View>

                {isBug ? (
                  <View style={[styles.bugTag, { marginRight: 10 }]}>
                    <Bug size={10} color="#FDA4AF" />
                    <Text style={styles.bugTagText}>ERR</Text>
                  </View>
                ) : isBlank ? (
                  <View style={[styles.blankLineTag, { marginRight: 10 }]}>
                    <Text style={styles.blankLineTagText}>?</Text>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Subtle Scroll Hint for Long Code Lines */}
      {hasLongLines && !expanded ? (
        <View style={styles.codeHintStrip}>
          <Text style={styles.codeHintText}>Scroll ↔ for full line · Expand ⤢</Text>
        </View>
      ) : null}

      {/* Blanks Legend Strip */}
      {spec.blanks.length > 0 ? (
        <View style={styles.blanksFooter}>
          {spec.blanks.map((blank, idx) => (
            <View key={blank.id} style={styles.blankLegendPill}>
              <Text style={styles.blankLegendIndex}>#{idx + 1}</Text>
              <Text style={styles.blankLegendLabel}>{blank.label}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/* ============================================================================
 * 2. Architecture-Graph Renderer — Spacious Collision-Free Blueprint Engine
 * ========================================================================== */

const NODE_TYPE_META: Record<ArchNode['type'], { tag: string; color: string }> = {
  service: { tag: 'SVC', color: '#38BDF8' },
  db: { tag: 'DB', color: '#A78BFA' },
  cache: { tag: 'CACHE', color: '#06E5C3' },
  gpu: { tag: 'GPU', color: '#F59E0B' },
  queue: { tag: 'QUEUE', color: '#818CF8' },
  model: { tag: 'MODEL', color: '#EC4899' },
  user: { tag: 'CLIENT', color: '#94A3B8' },
  alert: { tag: 'ALERT', color: '#F43F5E' },
};

function getArchStatusStyle(status?: ArchNode['status']) {
  switch (status) {
    case 'critical':
      return {
        border: '#F43F5E',
        bg: '#1E1019',
        headerBg: 'rgba(244, 63, 94, 0.14)',
        dot: '#F43F5E',
        label: 'CRITICAL',
      };
    case 'warning':
      return {
        border: '#F59E0B',
        bg: '#1C160C',
        headerBg: 'rgba(245, 158, 11, 0.14)',
        dot: '#F59E0B',
        label: 'WARNING',
      };
    case 'blank':
      return {
        border: '#06E5C3',
        bg: '#081D22',
        headerBg: 'rgba(6, 229, 195, 0.14)',
        dot: '#06E5C3',
        label: '? BLANK',
      };
    case 'healthy':
    default:
      return {
        border: '#10B981',
        bg: '#0C1821',
        headerBg: 'rgba(16, 185, 129, 0.12)',
        dot: '#10B981',
        label: 'HEALTHY',
      };
  }
}

function NodeTypeIcon({ type, color }: { type: ArchNode['type']; color: string }) {
  const size = 14;
  switch (type) {
    case 'db':
      return <Database size={size} color={color} />;
    case 'gpu':
      return <Cpu size={size} color={color} />;
    case 'cache':
      return <Zap size={size} color={color} />;
    case 'queue':
      return <Layers size={size} color={color} />;
    case 'model':
      return <Sparkles size={size} color={color} />;
    case 'user':
      return <User size={size} color={color} />;
    case 'alert':
      return <AlertTriangle size={size} color={color} />;
    case 'service':
    default:
      return <Server size={size} color={color} />;
  }
}

interface PositionedArchNode extends ArchNode {
  cx: number;
  cy: number;
  colIdx: number;
  rowIdx: number;
}

interface RoutedArchEdge {
  edge: ArchEdge;
  idx: number;
  pathD: string;
  strokeColor: string;
  markerId: string;
  isCritical: boolean;
  isDashed: boolean;
  pillLines: string[];
  pillX: number;
  pillY: number;
  pillW: number;
  pillH: number;
}

interface RectBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function rectsOverlap(a: RectBox, b: RectBox): boolean {
  return a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
}

function evalCubicBezier(
  t: number,
  p0: number,
  p1: number,
  p2: number,
  p3: number
): number {
  const mt = 1 - t;
  return (
    mt * mt * mt * p0 +
    3 * mt * mt * t * p1 +
    3 * mt * t * t * p2 +
    t * t * t * p3
  );
}

/**
 * Deterministic column/row blueprint layout with overlap elimination,
 * perimeter-clipped cubic Bezier routing, and corridor-safe edge pills.
 */
function computeArchitectureBlueprintLayout(
  nodes: ArchNode[],
  edges: ArchEdge[],
  expanded: boolean
): {
  positionedNodes: PositionedArchNode[];
  routedEdges: RoutedArchEdge[];
  canvasWidth: number;
  canvasHeight: number;
  nodeW: number;
  nodeH: number;
} {
  const nodeW = expanded ? 190 : 164;
  const nodeH = expanded ? 84 : 76;
  const colGap = expanded ? 112 : 96;
  const rowGap = expanded ? 72 : 62;
  const padX = expanded ? 36 : 28;
  const padY = expanded ? 32 : 26;

  if (nodes.length === 0) {
    return {
      positionedNodes: [],
      routedEdges: [],
      canvasWidth: 320,
      canvasHeight: 200,
      nodeW,
      nodeH,
    };
  }

  // 1. Sort by normalized x, then y, and cluster nodes within 14 x-units into columns
  const sortedByX = nodes
    .map((node, origIdx) => ({ node, origIdx }))
    .sort((a, b) => {
      if (a.node.x !== b.node.x) return a.node.x - b.node.x;
      if (a.node.y !== b.node.y) return a.node.y - b.node.y;
      return a.origIdx - b.origIdx;
    });

  const columns: Array<{ anchorX: number; items: typeof sortedByX }> = [];
  for (const item of sortedByX) {
    const lastCol = columns[columns.length - 1];
    if (lastCol && Math.abs(item.node.x - lastCol.anchorX) <= 14) {
      lastCol.items.push(item);
    } else {
      columns.push({ anchorX: item.node.x, items: [item] });
    }
  }

  // Sort within each column by normalized y ascending
  for (const col of columns) {
    col.items.sort((a, b) => {
      if (a.node.y !== b.node.y) return a.node.y - b.node.y;
      if (a.node.x !== b.node.x) return a.node.x - b.node.x;
      return a.origIdx - b.origIdx;
    });
  }

  const maxRows = Math.max(1, ...columns.map((c) => c.items.length));
  const totalRowsH = maxRows * nodeH + Math.max(0, maxRows - 1) * rowGap;

  // 2. Assign spacious blueprint column/row coordinates
  const positionedNodes: PositionedArchNode[] = [];
  columns.forEach((col, colIdx) => {
    const cx = padX + colIdx * (nodeW + colGap) + nodeW / 2;
    const count = col.items.length;
    const colH = count * nodeH + Math.max(0, count - 1) * rowGap;
    const avgY = col.items.reduce((acc, it) => acc + it.node.y, 0) / count;
    const verticalRatio = Math.max(0, Math.min(1, (avgY - 22) / 56));
    const colTop = padY + (totalRowsH - colH) * verticalRatio;

    col.items.forEach((item, rowIdx) => {
      const cy = colTop + rowIdx * (nodeH + rowGap) + nodeH / 2;
      positionedNodes.push({
        ...item.node,
        cx,
        cy,
        colIdx,
        rowIdx,
      });
    });
  });

  // 3. Deterministic bounding-box overlap resolution pass (guarantees zero overlap)
  const minCenterDX = nodeW + 30;
  const minCenterDY = nodeH + 26;

  for (let iter = 0; iter < 20; iter++) {
    let anyMoved = false;
    for (let i = 0; i < positionedNodes.length; i++) {
      for (let j = i + 1; j < positionedNodes.length; j++) {
        const a = positionedNodes[i];
        const b = positionedNodes[j];
        const dx = b.cx - a.cx;
        const dy = b.cy - a.cy;
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);

        if (absDx < minCenterDX && absDy < minCenterDY) {
          const ovX = minCenterDX - absDx;
          const ovY = minCenterDY - absDy;
          if (a.colIdx === b.colIdx || ovY <= ovX) {
            const dir = dy >= 0 ? 1 : -1;
            const shift = ovY / 2 + 1;
            a.cy -= dir * shift;
            b.cy += dir * shift;
          } else {
            const dir = dx >= 0 ? 1 : -1;
            const shift = ovX / 2 + 1;
            a.cx -= dir * shift;
            b.cx += dir * shift;
          }
          anyMoved = true;
        }
      }
    }
    if (!anyMoved) break;
  }

  // Normalize origin so padding is exact after any separation shift
  let minLeft = Infinity;
  let minTop = Infinity;
  for (const n of positionedNodes) {
    minLeft = Math.min(minLeft, n.cx - nodeW / 2);
    minTop = Math.min(minTop, n.cy - nodeH / 2);
  }
  const shiftX = padX - minLeft;
  const shiftY = padY - minTop;
  for (const n of positionedNodes) {
    n.cx += shiftX;
    n.cy += shiftY;
  }

  let maxRight = 0;
  let maxBottom = 0;
  for (const n of positionedNodes) {
    maxRight = Math.max(maxRight, n.cx + nodeW / 2);
    maxBottom = Math.max(maxBottom, n.cy + nodeH / 2);
  }

  const nodeMap = new Map<string, PositionedArchNode>();
  for (const n of positionedNodes) {
    nodeMap.set(n.id, n);
  }

  // Track bidirectional / parallel edges between the same unordered node pair
  const pairGroups = new Map<string, number[]>();
  edges.forEach((edge, idx) => {
    const key = [edge.from, edge.to].sort().join('::');
    const list = pairGroups.get(key) ?? [];
    list.push(idx);
    pairGroups.set(key, list);
  });

  // Track port fan-out per node side so parallel outgoing/incoming edges separate cleanly
  const sideBuckets = new Map<string, number[]>();
  const registerBucket = (key: string, edgeIdx: number) => {
    const arr = sideBuckets.get(key) ?? [];
    arr.push(edgeIdx);
    sideBuckets.set(key, arr);
  };

  edges.forEach((edge, idx) => {
    const from = nodeMap.get(edge.from);
    const to = nodeMap.get(edge.to);
    if (!from || !to) return;
    const dx = to.cx - from.cx;
    const dy = to.cy - from.cy;
    const horizontal = Math.abs(dx) >= Math.abs(dy) * 0.55;
    if (horizontal) {
      registerBucket(`${from.id}:out:${dx >= 0 ? 'R' : 'L'}`, idx);
      registerBucket(`${to.id}:in:${dx >= 0 ? 'L' : 'R'}`, idx);
    } else {
      registerBucket(`${from.id}:out:${dy >= 0 ? 'B' : 'T'}`, idx);
      registerBucket(`${to.id}:in:${dy >= 0 ? 'T' : 'B'}`, idx);
    }
  });

  const getPortOffset = (bucketKey: string, edgeIdx: number, step: number): number => {
    const arr = sideBuckets.get(bucketKey);
    if (!arr || arr.length <= 1) return 0;
    const pos = arr.indexOf(edgeIdx);
    const center = (arr.length - 1) / 2;
    return (pos - center) * step;
  };

  // Precompute node bounding boxes (with breathing margin) for obstacle/pill avoidance
  const nodeBoxes: Array<{ id: string; box: RectBox }> = positionedNodes.map((n) => ({
    id: n.id,
    box: {
      x1: n.cx - nodeW / 2 - 6,
      y1: n.cy - nodeH / 2 - 6,
      x2: n.cx + nodeW / 2 + 6,
      y2: n.cy + nodeH / 2 + 6,
    },
  }));

  const placedPillBoxes: RectBox[] = [];
  interface RawRoutedEdge {
    edge: ArchEdge;
    idx: number;
    x1: number;
    y1: number;
    c1x: number;
    c1y: number;
    c2x: number;
    c2y: number;
    x2: number;
    y2: number;
    strokeColor: string;
    markerId: string;
    isCritical: boolean;
    isDashed: boolean;
    pillLines: string[];
    pillX: number;
    pillY: number;
    pillW: number;
    pillH: number;
  }
  const rawEdges: RawRoutedEdge[] = [];

  let extraTop = 0;
  let extraBottom = 0;
  let extraLeft = 0;
  let extraRight = 0;

  edges.forEach((edge, idx) => {
    const from = nodeMap.get(edge.from);
    const to = nodeMap.get(edge.to);
    if (!from || !to) return;

    const dx = to.cx - from.cx;
    const dy = to.cy - from.cy;
    const horizontal = Math.abs(dx) >= Math.abs(dy) * 0.55;

    const pairKey = [edge.from, edge.to].sort().join('::');
    const pairIndices = pairGroups.get(pairKey) ?? [idx];
    const pairPos = pairIndices.indexOf(idx);
    const biOffset =
      pairIndices.length > 1 ? pairPos - (pairIndices.length - 1) / 2 : 0;

    const hw = nodeW / 2;
    const hh = nodeH / 2;
    const startMargin = 3;
    const endMargin = 8; // Leaves room for crisp arrowhead tip right at perimeter

    let x1: number;
    let y1: number;
    let x2: number;
    let y2: number;
    let c1x: number;
    let c1y: number;
    let c2x: number;
    let c2y: number;

    if (horizontal) {
      const dirX = dx >= 0 ? 1 : -1;
      const outOff = getPortOffset(`${from.id}:out:${dirX > 0 ? 'R' : 'L'}`, idx, 14);
      const inOff = getPortOffset(`${to.id}:in:${dirX > 0 ? 'L' : 'R'}`, idx, 14);

      x1 = from.cx + dirX * (hw + startMargin);
      y1 = from.cy + Math.max(-hh + 16, Math.min(hh - 16, outOff + biOffset * 12));
      x2 = to.cx - dirX * (hw + endMargin);
      y2 = to.cy + Math.max(-hh + 16, Math.min(hh - 16, inOff + biOffset * 12));

      const spanX = Math.max(36, Math.abs(x2 - x1));
      const normalShift = biOffset * 34;

      c1x = x1 + dirX * spanX * 0.48;
      c1y = y1 + normalShift;
      c2x = x2 - dirX * spanX * 0.48;
      c2y = y2 + normalShift;

      // Check if an intermediate node sits directly along a multi-column skip curve
      const midX = evalCubicBezier(0.5, x1, c1x, c2x, x2);
      const midY = evalCubicBezier(0.5, y1, c1y, c2y, y2);
      const blocker = nodeBoxes.find(
        (nb) =>
          nb.id !== from.id &&
          nb.id !== to.id &&
          midX >= nb.box.x1 &&
          midX <= nb.box.x2 &&
          midY >= nb.box.y1 &&
          midY <= nb.box.y2
      );
      if (blocker) {
        const bowUp = midY <= (blocker.box.y1 + blocker.box.y2) / 2;
        const targetCurveY = bowUp
          ? blocker.box.y1 - 32
          : blocker.box.y2 + 32;
        c1y = targetCurveY;
        c2y = targetCurveY;
        if (targetCurveY < padY) {
          extraTop = Math.max(extraTop, padY - targetCurveY + 14);
        }
        if (targetCurveY > maxBottom) {
          extraBottom = Math.max(extraBottom, targetCurveY - maxBottom + 14);
        }
      }
    } else {
      const dirY = dy >= 0 ? 1 : -1;
      const outOff = getPortOffset(`${from.id}:out:${dirY > 0 ? 'B' : 'T'}`, idx, 22);
      const inOff = getPortOffset(`${to.id}:in:${dirY > 0 ? 'T' : 'B'}`, idx, 22);

      x1 = from.cx + Math.max(-hw + 24, Math.min(hw - 24, outOff + biOffset * 18));
      y1 = from.cy + dirY * (hh + startMargin);
      x2 = to.cx + Math.max(-hw + 24, Math.min(hw - 24, inOff + biOffset * 18));
      y2 = to.cy - dirY * (hh + endMargin);

      const spanY = Math.max(26, Math.abs(y2 - y1));
      const normalShift = biOffset * 42;

      c1x = x1 + normalShift;
      c1y = y1 + dirY * spanY * 0.48;
      c2x = x2 + normalShift;
      c2y = y2 - dirY * spanY * 0.48;
    }

    const isCritical = edge.style === 'critical';
    const isDashed = edge.style === 'dashed';
    const strokeColor = isCritical ? '#F43F5E' : isDashed ? '#06E5C3' : '#64748B';
    const markerId = isCritical
      ? 'url(#arrowCritical)'
      : isDashed
        ? 'url(#arrowDashed)'
        : 'url(#arrowDefault)';

    // Wrap pill label to fit neatly inside the open corridor between columns/rows
    const pillMaxChars = expanded ? 17 : 14;
    const pillLines = edge.label ? wrapSvgText(edge.label, pillMaxChars, 2) : [];
    const longestLineLen = pillLines.reduce((m, s) => Math.max(m, s.length), 0);
    const charW = expanded ? 5.6 : 5.1;
    const pillW = pillLines.length > 0 ? Math.max(46, Math.ceil(longestLineLen * charW + 16)) : 0;
    const pillH =
      pillLines.length === 2
        ? expanded
          ? 30
          : 27
        : pillLines.length === 1
          ? expanded
            ? 21
            : 19
          : 0;

    // Position pill at Bezier midpoint and resolve any collision with nodes or other pills
    let pillX = evalCubicBezier(0.5, x1, c1x, c2x, x2);
    let pillY = evalCubicBezier(0.5, y1, c1y, c2y, y2);

    if (pillLines.length > 0) {
      const candidates: Array<{ x: number; y: number }> = [];
      const baseTValues = [0.5, 0.44, 0.56, 0.38, 0.62];
      const nudgeOffsets = horizontal
        ? [
            { dx: 0, dy: biOffset !== 0 ? Math.sign(biOffset) * 10 : 0 },
            { dx: 0, dy: -16 },
            { dx: 0, dy: 16 },
            { dx: 0, dy: -28 },
            { dx: 0, dy: 28 },
          ]
        : [
            { dx: biOffset !== 0 ? Math.sign(biOffset) * 14 : 0, dy: 0 },
            { dx: 24, dy: 0 },
            { dx: -24, dy: 0 },
            { dx: 0, dy: -14 },
            { dx: 0, dy: 14 },
          ];

      for (const nudge of nudgeOffsets) {
        for (const t of baseTValues) {
          candidates.push({
            x: evalCubicBezier(t, x1, c1x, c2x, x2) + nudge.dx,
            y: evalCubicBezier(t, y1, c1y, c2y, y2) + nudge.dy,
          });
        }
      }

      for (const cand of candidates) {
        const candBox: RectBox = {
          x1: cand.x - pillW / 2 - 2,
          y1: cand.y - pillH / 2 - 2,
          x2: cand.x + pillW / 2 + 2,
          y2: cand.y + pillH / 2 + 2,
        };
        const hitsNode = nodeBoxes.some((nb) => rectsOverlap(candBox, nb.box));
        const hitsPill = placedPillBoxes.some((pb) => rectsOverlap(candBox, pb));
        if (!hitsNode && !hitsPill) {
          pillX = cand.x;
          pillY = cand.y;
          break;
        }
      }

      placedPillBoxes.push({
        x1: pillX - pillW / 2 - 3,
        y1: pillY - pillH / 2 - 3,
        x2: pillX + pillW / 2 + 3,
        y2: pillY + pillH / 2 + 3,
      });

      if (pillY - pillH / 2 < 8) {
        extraTop = Math.max(extraTop, 12 - (pillY - pillH / 2));
      }
      if (pillY + pillH / 2 > maxBottom + padY - 8) {
        extraBottom = Math.max(extraBottom, pillY + pillH / 2 - (maxBottom + padY - 12));
      }
      if (pillX - pillW / 2 < 8) {
        extraLeft = Math.max(extraLeft, 12 - (pillX - pillW / 2));
      }
      if (pillX + pillW / 2 > maxRight + padX - 8) {
        extraRight = Math.max(extraRight, pillX + pillW / 2 - (maxRight + padX - 12));
      }
    }

    rawEdges.push({
      edge,
      idx,
      x1,
      y1,
      c1x,
      c1y,
      c2x,
      c2y,
      x2,
      y2,
      strokeColor,
      markerId,
      isCritical,
      isDashed,
      pillLines,
      pillX,
      pillY,
      pillW,
      pillH,
    });
  });

  // Apply numeric padding shifts cleanly if any skip-arc or pill required headroom
  if (extraTop > 0 || extraLeft > 0) {
    for (const n of positionedNodes) {
      n.cx += extraLeft;
      n.cy += extraTop;
    }
  }

  const canvasWidth = Math.max(320, Math.ceil(maxRight + padX + extraLeft + extraRight));
  const canvasHeight = Math.max(210, Math.ceil(maxBottom + padY + extraTop + extraBottom));

  const routedEdges: RoutedArchEdge[] = rawEdges.map((re) => {
    const sx1 = re.x1 + extraLeft;
    const sy1 = re.y1 + extraTop;
    const sc1x = re.c1x + extraLeft;
    const sc1y = re.c1y + extraTop;
    const sc2x = re.c2x + extraLeft;
    const sc2y = re.c2y + extraTop;
    const sx2 = re.x2 + extraLeft;
    const sy2 = re.y2 + extraTop;

    const pillX = Math.max(
      re.pillW / 2 + 8,
      Math.min(canvasWidth - re.pillW / 2 - 8, re.pillX + extraLeft)
    );
    const pillY = Math.max(
      re.pillH / 2 + 8,
      Math.min(canvasHeight - re.pillH / 2 - 8, re.pillY + extraTop)
    );

    return {
      edge: re.edge,
      idx: re.idx,
      pathD: `M ${sx1.toFixed(1)} ${sy1.toFixed(1)} C ${sc1x.toFixed(1)} ${sc1y.toFixed(1)}, ${sc2x.toFixed(1)} ${sc2y.toFixed(1)}, ${sx2.toFixed(1)} ${sy2.toFixed(1)}`,
      strokeColor: re.strokeColor,
      markerId: re.markerId,
      isCritical: re.isCritical,
      isDashed: re.isDashed,
      pillLines: re.pillLines,
      pillX,
      pillY,
      pillW: re.pillW,
      pillH: re.pillH,
    };
  });

  return {
    positionedNodes,
    routedEdges,
    canvasWidth,
    canvasHeight,
    nodeW,
    nodeH,
  };
}

function TelemetryInspectorBar({
  selectedNode,
  hasAnyTelemetry,
  onClear,
  darkChrome,
}: {
  selectedNode: PositionedArchNode | null;
  hasAnyTelemetry: boolean;
  onClear: () => void;
  darkChrome?: boolean;
}) {
  const { colors, isDark } = useTheme();
  const useDark = darkChrome || isDark;

  if (!selectedNode) {
    if (!hasAnyTelemetry) return null;
    return (
      <View
        style={[
          styles.telemetryHintBar,
          {
            backgroundColor: useDark ? '#0B101B' : colors.surfaceMuted,
            borderTopColor: useDark ? '#1E293B' : colors.borderSubtle,
          },
        ]}
      >
        <Activity size={13} color="#06E5C3" />
        <Text
          style={[
            styles.telemetryHintText,
            { color: useDark ? '#94A3B8' : colors.textSecondary },
          ]}
        >
          Tap any node to inspect live telemetry
        </Text>
      </View>
    );
  }

  const st = getArchStatusStyle(selectedNode.status);
  const meta = NODE_TYPE_META[selectedNode.type] ?? NODE_TYPE_META.service;
  const telemetryEntries = selectedNode.telemetry
    ? Object.entries(selectedNode.telemetry)
    : [];

  return (
    <View
      style={[
        styles.telemetryStrip,
        {
          backgroundColor: useDark ? '#0D1322' : colors.surfaceElevated,
          borderTopColor: useDark ? '#1E293B' : colors.border,
        },
      ]}
    >
      <View style={styles.telemetryHeader}>
        <View style={styles.telemetryTitleGroup}>
          <NodeTypeIcon type={selectedNode.type} color={meta.color} />
          <View style={styles.telemetryNameStack}>
            <View style={styles.telemetryNameRow}>
              <Text
                style={[
                  styles.telemetryNodeName,
                  { color: useDark ? '#F8FAFC' : colors.text },
                ]}
                numberOfLines={1}
              >
                {selectedNode.label}
              </Text>
              <View
                style={[
                  styles.telemetryStatusBadge,
                  {
                    backgroundColor: `${st.dot}22`,
                    borderColor: `${st.dot}66`,
                  },
                ]}
              >
                <Text style={[styles.telemetryStatusText, { color: st.dot }]}>
                  {st.label}
                </Text>
              </View>
            </View>
            {selectedNode.sublabel ? (
              <Text
                style={[
                  styles.telemetryNodeSub,
                  { color: useDark ? '#94A3B8' : colors.textMuted },
                ]}
                numberOfLines={1}
              >
                {selectedNode.sublabel}
              </Text>
            ) : null}
          </View>
        </View>
        <Pressable
          onPress={onClear}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Close telemetry inspector"
          style={[
            styles.telemetryCloseBtn,
            { backgroundColor: useDark ? '#182235' : colors.surface },
          ]}
        >
          <X size={14} color={useDark ? '#CBD5E1' : colors.textMuted} />
        </Pressable>
      </View>

      {telemetryEntries.length > 0 ? (
        <View style={styles.telemetryChipsWrap}>
          {telemetryEntries.map(([k, v]) => {
            const isAlertVal =
              selectedNode.status === 'critical' ||
              /9[0-9]%|100%|oom|fail|err|drop|spike|0\.0%|violated|none|unlimited|stalls/i.test(
                v
              );
            return (
              <View
                key={k}
                style={[
                  styles.telemetryChip,
                  {
                    backgroundColor: useDark ? '#070B14' : colors.surface,
                    borderColor: isAlertVal
                      ? 'rgba(244, 63, 94, 0.55)'
                      : useDark
                        ? '#23304A'
                        : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.telemetryKey,
                    { color: useDark ? '#94A3B8' : colors.textMuted },
                  ]}
                >
                  {k}
                </Text>
                <Text
                  style={[
                    styles.telemetryVal,
                    { color: isAlertVal ? '#FB7185' : '#06E5C3' },
                  ]}
                >
                  {v}
                </Text>
              </View>
            );
          })}
        </View>
      ) : (
        <Text
          style={[
            styles.telemetryEmpty,
            { color: useDark ? '#94A3B8' : colors.textSecondary },
          ]}
        >
          {selectedNode.sublabel
            ? `${selectedNode.sublabel} · No additional live metrics emitted.`
            : 'No live telemetry metrics attached to this node.'}
        </Text>
      )}
    </View>
  );
}

function BlueprintSvgSurface({
  layout,
  selectedNodeId,
  expanded,
  zoom,
  onSelectNode,
}: {
  layout: ReturnType<typeof computeArchitectureBlueprintLayout>;
  selectedNodeId: string | null;
  expanded: boolean;
  zoom: number;
  onSelectNode: (nodeId: string) => void;
}) {
  const { positionedNodes, routedEdges, canvasWidth, canvasHeight, nodeW, nodeH } = layout;
  const scaledW = Math.round(canvasWidth * zoom);
  const scaledH = Math.round(canvasHeight * zoom);

  // Subtle architectural blueprint grid spacing
  const gridCols: number[] = [];
  for (let gx = 40; gx < canvasWidth; gx += 48) gridCols.push(gx);
  const gridRows: number[] = [];
  for (let gy = 40; gy < canvasHeight; gy += 48) gridRows.push(gy);

  const titleMaxChars = expanded ? 22 : 19;
  const subMaxChars = expanded ? 26 : 23;

  return (
    <View style={{ width: scaledW, height: scaledH, position: 'relative' }}>
      <Svg
        width={scaledW}
        height={scaledH}
        viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
      >
        <Defs>
          <Marker
            id="arrowDefault"
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto-start-reverse"
          >
            <Path d="M 0 1 L 10 5 L 0 9 z" fill="#64748B" />
          </Marker>
          <Marker
            id="arrowCritical"
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <Path d="M 0 1 L 10 5 L 0 9 z" fill="#F43F5E" />
          </Marker>
          <Marker
            id="arrowDashed"
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto-start-reverse"
          >
            <Path d="M 0 1 L 10 5 L 0 9 z" fill="#06E5C3" />
          </Marker>
        </Defs>

        {/* Blueprint Subtle Grid */}
        {gridCols.map((gx) => (
          <Line
            key={`gx_${gx}`}
            x1={gx}
            y1={8}
            x2={gx}
            y2={canvasHeight - 8}
            stroke="rgba(148, 163, 184, 0.05)"
            strokeWidth={1}
          />
        ))}
        {gridRows.map((gy) => (
          <Line
            key={`gy_${gy}`}
            x1={8}
            y1={gy}
            x2={canvasWidth - 8}
            y2={gy}
            stroke="rgba(148, 163, 184, 0.05)"
            strokeWidth={1}
          />
        ))}

        {/* Layer 1: Cubic Bezier Directional Edges */}
        {routedEdges.map((re) => (
          <G key={`edge_path_${re.idx}`}>
            {re.isCritical ? (
              <Path
                d={re.pathD}
                fill="none"
                stroke="#F43F5E"
                strokeWidth={5.5}
                opacity={0.14}
                strokeLinecap="round"
              />
            ) : null}
            <Path
              d={re.pathD}
              fill="none"
              stroke={re.strokeColor}
              strokeWidth={re.isCritical ? 2.2 : 1.7}
              strokeDasharray={re.isDashed ? '6,5' : undefined}
              strokeLinecap="round"
              markerEnd={re.markerId}
            />
          </G>
        ))}

        {/* Layer 2: Spacious Wrapped Architecture Node Cards */}
        {positionedNodes.map((node) => {
          const st = getArchStatusStyle(node.status);
          const meta = NODE_TYPE_META[node.type] ?? NODE_TYPE_META.service;
          const isSelected = selectedNodeId === node.id;
          const isBlank = node.status === 'blank';
          const hasTelemetry = Boolean(
            node.telemetry && Object.keys(node.telemetry).length > 0
          );

          const x = node.cx - nodeW / 2;
          const y = node.cy - nodeH / 2;

          const titleLines = wrapSvgText(node.label, titleMaxChars, 2);
          const subLine = node.sublabel
            ? wrapSvgText(node.sublabel, subMaxChars, 1)[0]
            : null;

          const headerBandH = expanded ? 22 : 20;
          const titleFontSize = expanded ? 12.2 : 11;
          const subFontSize = expanded ? 10 : 9.2;

          // Clean vertical rhythm for 1-line vs 2-line titles + optional sublabel
          let titleStartY: number;
          let titleLineGap: number;
          if (titleLines.length === 2) {
            titleLineGap = expanded ? 14.5 : 13;
            titleStartY = subLine
              ? y + headerBandH + (expanded ? 17 : 15)
              : y + headerBandH + (expanded ? 23 : 20);
          } else {
            titleLineGap = 0;
            titleStartY = subLine
              ? y + headerBandH + (expanded ? 24 : 21)
              : y + headerBandH + (expanded ? 32 : 28);
          }
          const subY = y + nodeH - (expanded ? 10 : 9);

          return (
            <G key={node.id} onPress={() => onSelectNode(node.id)}>
              {/* Selection or Critical Outer Glow Ring */}
              {isSelected || node.status === 'critical' ? (
                <Rect
                  x={x - 3.5}
                  y={y - 3.5}
                  width={nodeW + 7}
                  height={nodeH + 7}
                  rx={14}
                  fill="none"
                  stroke={isSelected ? '#06E5C3' : '#F43F5E'}
                  strokeWidth={isSelected ? 2.2 : 1.4}
                  opacity={isSelected ? 0.95 : 0.42}
                />
              ) : null}

              {/* Solid Obsidian Card Body */}
              <Rect
                x={x}
                y={y}
                width={nodeW}
                height={nodeH}
                rx={12}
                fill={st.bg}
                stroke={isSelected ? '#06E5C3' : st.border}
                strokeWidth={isSelected ? 2 : 1.4}
                strokeDasharray={isBlank ? '5,4' : undefined}
              />

              {/* Subtle Top Accent Header Strip */}
              <Rect
                x={x + 1}
                y={y + 1}
                width={nodeW - 2}
                height={headerBandH}
                rx={10}
                fill={st.headerBg}
              />

              {/* Status Dot + Type Tag */}
              <Circle cx={x + 12} cy={y + headerBandH / 2 + 1} r={3.4} fill={st.dot} />
              <SvgText
                x={x + 21}
                y={y + headerBandH / 2 + 4.2}
                fill={meta.color}
                fontSize={expanded ? 9 : 8.2}
                fontWeight="800"
                letterSpacing={0.5}
              >
                {isBlank ? '? BLANK' : meta.tag}
              </SvgText>

              {/* Live Telemetry Indicator Badge */}
              {hasTelemetry ? (
                <G>
                  <Circle
                    cx={x + nodeW - 12}
                    cy={y + headerBandH / 2 + 1}
                    r={5.2}
                    fill="#06E5C3"
                    opacity={0.18}
                  />
                  <Circle
                    cx={x + nodeW - 12}
                    cy={y + headerBandH / 2 + 1}
                    r={2.8}
                    fill="#06E5C3"
                  />
                </G>
              ) : null}

              {/* Wrapped Multi-Line Primary Node Title */}
              {titleLines.map((lineText, lineIdx) => (
                <SvgText
                  key={`${node.id}_t_${lineIdx}`}
                  x={node.cx}
                  y={titleStartY + lineIdx * titleLineGap}
                  fill="#F8FAFC"
                  fontSize={titleFontSize}
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {lineText}
                </SvgText>
              ))}

              {/* Full Readable Sublabel */}
              {subLine ? (
                <SvgText
                  x={node.cx}
                  y={subY}
                  fill="#94A3B8"
                  fontSize={subFontSize}
                  fontWeight="600"
                  textAnchor="middle"
                >
                  {subLine}
                </SvgText>
              ) : null}
            </G>
          );
        })}

        {/* Layer 3: High-Contrast Corridor Edge Label Pills */}
        {routedEdges.map((re) => {
          if (re.pillLines.length === 0) return null;
          const rx = re.pillX - re.pillW / 2;
          const ry = re.pillY - re.pillH / 2;
          const fontSize = expanded ? 9.4 : 8.6;
          const firstLineY =
            re.pillLines.length === 2
              ? re.pillY - (expanded ? 2.5 : 2)
              : re.pillY + (expanded ? 3.2 : 3);
          const lineStep = expanded ? 11.5 : 10.5;

          return (
            <G key={`edge_pill_${re.idx}`}>
              <Rect
                x={rx}
                y={ry}
                width={re.pillW}
                height={re.pillH}
                rx={6}
                fill="#090F1D"
                stroke={
                  re.isCritical
                    ? 'rgba(244, 63, 94, 0.72)'
                    : re.isDashed
                      ? 'rgba(6, 229, 195, 0.55)'
                      : 'rgba(148, 163, 184, 0.36)'
                }
                strokeWidth={1}
              />
              {re.pillLines.map((lineText, lIdx) => (
                <SvgText
                  key={`ep_${re.idx}_${lIdx}`}
                  x={re.pillX}
                  y={firstLineY + lIdx * lineStep}
                  fill={
                    re.isCritical
                      ? '#FDA4AF'
                      : re.isDashed
                        ? '#5EEAD4'
                        : '#E2E8F0'
                  }
                  fontSize={fontSize}
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {lineText}
                </SvgText>
              ))}
            </G>
          );
        })}
      </Svg>

      {/* Accessible Hit Targets Scaled Precisely with Zoom */}
      {positionedNodes.map((node) => (
        <Pressable
          key={`hit_${node.id}`}
          onPress={() => onSelectNode(node.id)}
          accessibilityRole="button"
          accessibilityLabel={`Inspect ${node.label} node`}
          style={{
            position: 'absolute',
            left: (node.cx - nodeW / 2) * zoom,
            top: (node.cy - nodeH / 2) * zoom,
            width: nodeW * zoom,
            height: nodeH * zoom,
            borderRadius: 12,
          }}
        />
      ))}
    </View>
  );
}

function ArchitectureGraphView({
  spec,
  expanded,
  onExpand,
}: {
  spec: ArchGraphSpec;
  expanded: boolean;
  onExpand?: () => void;
}) {
  const { colors, isDark } = useTheme();
  const { width: screenWidth } = useWindowDimensions();

  // Pre-select the first critical/warning node with telemetry ONLY when opened expanded
  const expandedDefaultId = useMemo(() => {
    const criticalOrWarn = spec.nodes.find(
      (n) =>
        (n.status === 'critical' || n.status === 'warning') &&
        n.telemetry &&
        Object.keys(n.telemetry).length > 0
    );
    if (criticalOrWarn) return criticalOrWarn.id;
    const anyWithTelemetry = spec.nodes.find(
      (n) => n.telemetry && Object.keys(n.telemetry).length > 0
    );
    return anyWithTelemetry?.id ?? null;
  }, [spec.nodes]);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    expanded ? expandedDefaultId : null
  );

  useEffect(() => {
    setSelectedNodeId(expanded ? expandedDefaultId : null);
  }, [expanded, expandedDefaultId, spec.title]);

  const layout = useMemo(
    () => computeArchitectureBlueprintLayout(spec.nodes, spec.edges, expanded),
    [spec.nodes, spec.edges, expanded]
  );

  const fitZoom = useMemo(() => {
    const usableW = Math.max(280, screenWidth - 24);
    const raw = usableW / layout.canvasWidth;
    return Math.max(0.65, Math.min(1, Number(raw.toFixed(2))));
  }, [layout.canvasWidth, screenWidth]);

  const [zoom, setZoom] = useState<number>(1);

  useEffect(() => {
    setZoom(1);
  }, [expanded, spec.title]);

  const nodeMap = useMemo(() => {
    const map = new Map<string, PositionedArchNode>();
    for (const n of layout.positionedNodes) {
      map.set(n.id, n);
    }
    return map;
  }, [layout.positionedNodes]);

  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) ?? null : null;
  const hasAnyTelemetry = useMemo(
    () => spec.nodes.some((n) => n.telemetry && Object.keys(n.telemetry).length > 0),
    [spec.nodes]
  );

  const handleSelectNode = (nodeId: string) => {
    haptics.tick();
    setSelectedNodeId((prev) => (prev === nodeId ? null : nodeId));
  };

  const adjustZoom = (delta: number) => {
    haptics.tick();
    setZoom((prev) => {
      const next = Math.round((prev + delta) * 100) / 100;
      return Math.max(0.65, Math.min(1.8, next));
    });
  };

  const setExactZoom = (value: number) => {
    haptics.tick();
    setZoom(Math.max(0.65, Math.min(1.8, value)));
  };

  /* ── EXPANDED FULL-SCREEN ZOOMABLE BLUEPRINT STUDIO ── */
  if (expanded) {
    return (
      <View style={styles.archExpandedRoot}>
        {/* Sleek Zoom Controls Toolbar */}
        <View style={styles.zoomToolbar}>
          <View style={styles.zoomHintGroup}>
            <View style={styles.zoomLiveDot} />
            <Text style={styles.zoomHintLabel}>
              {spec.nodes.length} nodes · {spec.edges.length} edges
            </Text>
          </View>

          <View style={styles.zoomControlsPill}>
            <Pressable
              onPress={() => adjustZoom(-0.15)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Zoom out"
              style={styles.zoomIconBtn}
            >
              <Minus size={14} color="#E2E8F0" />
            </Pressable>

            <Pressable
              onPress={() => setExactZoom(fitZoom)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Fit blueprint to screen"
              style={[
                styles.zoomPresetBtn,
                Math.abs(zoom - fitZoom) < 0.03 && styles.zoomPresetBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.zoomPresetText,
                  Math.abs(zoom - fitZoom) < 0.03 && styles.zoomPresetTextActive,
                ]}
              >
                Fit
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setExactZoom(1)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Reset zoom to 100 percent"
              style={[
                styles.zoomPresetBtn,
                Math.abs(zoom - 1) < 0.03 && styles.zoomPresetBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.zoomPresetText,
                  Math.abs(zoom - 1) < 0.03 && styles.zoomPresetTextActive,
                ]}
              >
                100%
              </Text>
            </Pressable>

            <Pressable
              onPress={() => adjustZoom(0.15)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Zoom in"
              style={styles.zoomIconBtn}
            >
              <Plus size={14} color="#E2E8F0" />
            </Pressable>

            <View style={styles.zoomPercentBadge}>
              <Text style={styles.zoomPercentText}>{Math.round(zoom * 100)}%</Text>
            </View>
          </View>
        </View>

        {/* Nested Vertical + Horizontal Pan/Zoom Blueprint Canvas */}
        <View style={styles.archExpandedCanvasBox}>
          <ScrollView
            style={styles.flexOne}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.archExpandedVContent}
          >
            <ScrollView
              horizontal
              nestedScrollEnabled
              directionalLockEnabled={false}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.archExpandedHContent}
            >
              <BlueprintSvgSurface
                layout={layout}
                selectedNodeId={selectedNodeId}
                expanded
                zoom={zoom}
                onSelectNode={handleSelectNode}
              />
            </ScrollView>
          </ScrollView>
        </View>

        {/* Readable Connections & Flow Summary Strip */}
        {spec.edges.length > 0 ? (
          <View style={styles.connectionsSection}>
            <View style={styles.connectionsHeader}>
              <GitBranch size={13} color="#06E5C3" />
              <Text style={styles.connectionsHeading}>CONNECTIONS & FLOW</Text>
              <Text style={styles.connectionsCount}>{spec.edges.length}</Text>
            </View>
            <ScrollView
              style={styles.connectionsScroll}
              nestedScrollEnabled
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.connectionsList}
            >
              {spec.edges.map((edge, idx) => {
                const fromNode = nodeMap.get(edge.from);
                const toNode = nodeMap.get(edge.to);
                const isCritical = edge.style === 'critical';
                const isDashed = edge.style === 'dashed';
                const accent = isCritical
                  ? '#F43F5E'
                  : isDashed
                    ? '#06E5C3'
                    : '#64748B';

                return (
                  <Pressable
                    key={`conn_${idx}`}
                    onPress={() => handleSelectNode(edge.to)}
                    style={[
                      styles.connectionRow,
                      {
                        borderColor: isCritical
                          ? 'rgba(244, 63, 94, 0.36)'
                          : isDashed
                            ? 'rgba(6, 229, 195, 0.28)'
                            : '#1E293B',
                      },
                    ]}
                  >
                    <View style={[styles.connectionDot, { backgroundColor: accent }]} />
                    <Text style={styles.connectionNodesText} numberOfLines={2}>
                      <Text style={styles.connectionNodeStrong}>
                        {fromNode?.label ?? edge.from}
                      </Text>
                      <Text style={{ color: accent }}> → </Text>
                      <Text style={styles.connectionNodeStrong}>
                        {toNode?.label ?? edge.to}
                      </Text>
                      {edge.label ? (
                        <Text
                          style={[
                            styles.connectionEdgeLabel,
                            isCritical && { color: '#FDA4AF' },
                            isDashed && { color: '#5EEAD4' },
                          ]}
                        >
                          {`  ·  ${edge.label}`}
                        </Text>
                      ) : null}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {/* Docked Bottom Live Telemetry Inspector */}
        <TelemetryInspectorBar
          selectedNode={selectedNode}
          hasAnyTelemetry={hasAnyTelemetry}
          onClear={() => setSelectedNodeId(null)}
          darkChrome
        />
      </View>
    );
  }

  /* ── INLINE SCROLLABLE BLUEPRINT CARD ── */
  return (
    <View
      style={[
        styles.diagramCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {/* Card Header */}
      <View style={[styles.diagramHeader, { borderBottomColor: colors.borderSubtle }]}>
        <View style={styles.diagramTitleRow}>
          <Activity size={14} color={colors.primary} />
          <Text style={[styles.diagramTitle, { color: colors.text }]} numberOfLines={1}>
            {spec.title}
          </Text>
        </View>
        {onExpand ? (
          <Pressable
            onPress={onExpand}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Expand architecture diagram"
            style={[
              styles.expandPill,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              },
            ]}
          >
            <Maximize2 size={12} color={colors.textSecondary} />
            <Text style={[styles.expandPillText, { color: colors.textSecondary }]}>
              Expand
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Horizontally Scrollable Spacious Blueprint Canvas */}
      <View
        style={[
          styles.graphCanvasOuter,
          { backgroundColor: isDark ? '#070B14' : '#0B1222' },
        ]}
      >
        <ScrollView
          horizontal
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.graphInlineScrollContent}
        >
          <BlueprintSvgSurface
            layout={layout}
            selectedNodeId={selectedNodeId}
            expanded={false}
            zoom={1}
            onSelectNode={handleSelectNode}
          />
        </ScrollView>

        {/* Subtle Interactive Pill Hint Bar */}
        <View style={styles.blueprintHintFooter}>
          <Pressable
            onPress={onExpand}
            disabled={!onExpand}
            style={styles.blueprintHintPill}
          >
            <Text style={styles.blueprintHintPillText}>
              Scroll ↔ · Tap node · Expand ⤢
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Live Telemetry Inspector Strip (opens on node tap) */}
      <TelemetryInspectorBar
        selectedNode={selectedNode}
        hasAnyTelemetry={hasAnyTelemetry}
        onClear={() => setSelectedNodeId(null)}
      />
    </View>
  );
}

/* ============================================================================
 * 3. Pipeline-Flow Renderer (Full-Width Vertical Connected Stage Cards)
 * ========================================================================== */

function getPipelineStatusMeta(status: PipelineFlowSpec['stages'][number]['status']) {
  switch (status) {
    case 'blank':
      return {
        border: '#06E5C3',
        bg: 'rgba(6, 229, 195, 0.11)',
        badgeBg: 'rgba(6, 229, 195, 0.20)',
        badgeText: '#2DD4BF',
        accent: '#06E5C3',
        label: '? BLANK',
        dashed: true,
      };
    case 'bug':
      return {
        border: '#F43F5E',
        bg: 'rgba(244, 63, 94, 0.11)',
        badgeBg: 'rgba(244, 63, 94, 0.22)',
        badgeText: '#FDA4AF',
        accent: '#F43F5E',
        label: 'BUG',
        dashed: false,
      };
    case 'bottleneck':
      return {
        border: '#F59E0B',
        bg: 'rgba(245, 158, 11, 0.11)',
        badgeBg: 'rgba(245, 158, 11, 0.22)',
        badgeText: '#FCD34D',
        accent: '#F59E0B',
        label: 'BOTTLENECK',
        dashed: false,
      };
    case 'normal':
    default:
      return null;
  }
}

function PipelineFlowView({
  spec,
  expanded,
  onExpand,
}: {
  spec: PipelineFlowSpec;
  expanded: boolean;
  onExpand?: () => void;
}) {
  const { colors, isDark } = useTheme();
  const darkSurface = expanded || isDark;

  return (
    <View
      style={[
        styles.diagramCard,
        {
          backgroundColor: expanded ? '#0B101C' : colors.surface,
          borderColor: expanded ? '#1E293B' : colors.border,
        },
      ]}
    >
      <View
        style={[
          styles.diagramHeader,
          { borderBottomColor: expanded ? '#1E293B' : colors.borderSubtle },
        ]}
      >
        <View style={styles.diagramTitleRow}>
          <Layers size={14} color={colors.primary} />
          <Text
            style={[
              styles.diagramTitle,
              { color: expanded ? '#F8FAFC' : colors.text },
            ]}
            numberOfLines={1}
          >
            {spec.title}
          </Text>
        </View>
        {onExpand ? (
          <Pressable
            onPress={onExpand}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Expand pipeline diagram"
            style={[
              styles.expandPill,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              },
            ]}
          >
            <Maximize2 size={12} color={colors.textSecondary} />
            <Text style={[styles.expandPillText, { color: colors.textSecondary }]}>
              Expand
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Full-Width Vertical Connected Stage Stack (Zero Truncation) */}
      <View
        style={[
          styles.pipelineVerticalStack,
          expanded && styles.pipelineVerticalStackExpanded,
        ]}
      >
        {spec.stages.map((stage, idx) => {
          const meta = getPipelineStatusMeta(stage.status);
          const nextStage = spec.stages[idx + 1];
          const nextMeta = nextStage ? getPipelineStatusMeta(nextStage.status) : null;
          const isLast = idx === spec.stages.length - 1;
          const stepAccent = meta?.accent ?? colors.primary;
          const connectorAccent = nextMeta?.accent ?? meta?.accent ?? '#38BDF8';
          const connectorHighlighted = Boolean(meta || nextMeta);

          return (
            <View key={stage.id} style={styles.pipelineVerticalItem}>
              <View
                style={[
                  styles.pipelineFullCard,
                  expanded && styles.pipelineFullCardExpanded,
                  {
                    backgroundColor: meta
                      ? meta.bg
                      : darkSurface
                        ? '#121A2B'
                        : colors.surfaceElevated,
                    borderColor: meta
                      ? meta.border
                      : darkSurface
                        ? '#24324C'
                        : colors.border,
                    borderStyle: meta?.dashed ? 'dashed' : 'solid',
                  },
                ]}
              >
                {/* Left Step Index Circle */}
                <View
                  style={[
                    styles.stageIndexCircle,
                    {
                      backgroundColor: darkSurface ? '#0A0F1A' : colors.surface,
                      borderColor: stepAccent,
                    },
                  ]}
                >
                  <Text style={[styles.stageIndexText, { color: stepAccent }]}>
                    {String(idx + 1).padStart(2, '0')}
                  </Text>
                </View>

                {/* Right Full-Width Stage Body */}
                <View style={styles.stageBodyCol}>
                  <View style={styles.stageHeaderLine}>
                    <Text
                      style={[
                        styles.stageLabelFull,
                        expanded && styles.stageLabelFullExpanded,
                        {
                          color:
                            stage.status === 'blank'
                              ? '#2DD4BF'
                              : darkSurface
                                ? '#F8FAFC'
                                : colors.text,
                        },
                      ]}
                    >
                      {stage.label}
                    </Text>

                    {meta ? (
                      stage.status === 'blank' ? (
                        <PulsingBlankChip text={meta.label} compact />
                      ) : (
                        <View
                          style={[
                            styles.stageStatusBadge,
                            {
                              backgroundColor: meta.badgeBg,
                              borderColor: meta.border,
                            },
                          ]}
                        >
                          {stage.status === 'bug' ? (
                            <Bug size={10} color={meta.badgeText} />
                          ) : stage.status === 'bottleneck' ? (
                            <Flame size={10} color={meta.badgeText} />
                          ) : (
                            <HelpCircle size={10} color={meta.badgeText} />
                          )}
                          <Text
                            style={[
                              styles.stageStatusText,
                              { color: meta.badgeText },
                            ]}
                          >
                            {meta.label}
                          </Text>
                        </View>
                      )
                    ) : null}
                  </View>

                  {stage.detail ? (
                    <Text
                      style={[
                        styles.stageDetailFull,
                        expanded && styles.stageDetailFullExpanded,
                        {
                          color: darkSurface ? '#CBD5E1' : colors.textSecondary,
                        },
                      ]}
                      numberOfLines={expanded ? undefined : 1}
                    >
                      {stage.detail}
                    </Text>
                  ) : null}
                </View>
              </View>

              {!isLast ? (
                <PipelineFlowConnector
                  accentColor={connectorAccent}
                  highlighted={connectorHighlighted}
                />
              ) : null}
            </View>
          );
        })}
      </View>

      {spec.annotation ? (
        <View
          style={[
            styles.annotationBar,
            {
              backgroundColor: expanded
                ? 'rgba(245, 158, 11, 0.10)'
                : colors.surfaceMuted,
              borderTopColor: expanded
                ? 'rgba(245, 158, 11, 0.28)'
                : colors.borderSubtle,
            },
          ]}
        >
          <AlertTriangle size={14} color={colors.warning} />
          <RichText
            style={[
              styles.annotationText,
              { color: expanded ? '#FDE68A' : colors.textSecondary },
            ]}
          >
            {spec.annotation}
          </RichText>
        </View>
      ) : null}
    </View>
  );
}

/* ============================================================================
 * 4. Metric-Chart Renderer (Spacious SVG Line & Bar Charts with Anomaly Halos)
 * ========================================================================== */

function formatAxisTick(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 1000) {
    return `${(value / 1000).toFixed(1)}k`;
  }
  if (Number.isInteger(value)) {
    return String(value);
  }
  if (abs >= 10) {
    return value.toFixed(1);
  }
  return value.toFixed(2).replace(/0$/, '');
}

function MetricChartView({
  spec,
  expanded,
  onExpand,
}: {
  spec: MetricChartSpec;
  expanded: boolean;
  onExpand?: () => void;
}) {
  const { colors, isDark } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const useDark = expanded || isDark;

  const [selectedXIdx, setSelectedXIdx] = useState<number | null>(null);

  const chartW = expanded
    ? Math.max(336, screenWidth - 36)
    : Math.max(296, Math.min(368, screenWidth - 56));
  const chartH = expanded ? 286 : 146;
  const padLeft = 46;
  const padRight = 18;
  const padTop = expanded ? 22 : 14;
  const padBottom = expanded ? 40 : 28;
  const plotW = Math.max(140, chartW - padLeft - padRight);
  const plotH = Math.max(76, chartH - padTop - padBottom);

  const { minY, maxY, xCategories, yTicks, anomalies } = useMemo(() => {
    const allPoints = spec.series.flatMap((s) => s.points);
    const ys = allPoints.map((p) => p.y);
    const rawMin = ys.length > 0 ? Math.min(...ys) : 0;
    const rawMax = ys.length > 0 ? Math.max(...ys) : 100;
    const computedMin = spec.chartType === 'bar' ? Math.min(0, rawMin) : rawMin;
    const span = rawMax - computedMin || Math.max(1, Math.abs(rawMax) * 0.25);
    const rawPaddedMin =
      spec.chartType === 'bar'
        ? computedMin
        : rawMin >= 0
          ? Math.max(0, computedMin - span * 0.1)
          : computedMin - span * 0.12;
    const rawPaddedMax = rawMax + span * 0.16;
    const niceStep =
      rawPaddedMax - rawPaddedMin >= 40
        ? Math.ceil((rawPaddedMax - rawPaddedMin) / 4 / 10) * 10
        : rawPaddedMax - rawPaddedMin >= 8
          ? Math.ceil((rawPaddedMax - rawPaddedMin) / 4)
          : 0;
    const paddedMin =
      niceStep > 0 ? Math.floor(rawPaddedMin / niceStep) * niceStep : rawPaddedMin;
    const paddedMax =
      niceStep > 0 ? paddedMin + niceStep * 4 : rawPaddedMax;

    const categories: string[] = [];
    const seen = new Set<string>();
    const foundAnomalies: Array<{
      seriesName: string;
      x: string;
      y: number;
      color: string;
    }> = [];

    for (const s of spec.series) {
      for (const p of s.points) {
        if (!seen.has(p.x)) {
          seen.add(p.x);
          categories.push(p.x);
        }
        if (p.anomaly) {
          foundAnomalies.push({
            seriesName: s.name,
            x: p.x,
            y: p.y,
            color: s.color,
          });
        }
      }
    }

    const ticks = [0, 0.25, 0.5, 0.75, 1].map(
      (t) => paddedMin + t * (paddedMax - paddedMin)
    );
    return {
      minY: paddedMin,
      maxY: paddedMax,
      xCategories: categories,
      yTicks: ticks,
      anomalies: foundAnomalies,
    };
  }, [spec.chartType, spec.series]);

  const toY = (val: number) => {
    const ratio = (val - minY) / (maxY - minY || 1);
    return padTop + plotH - ratio * plotH;
  };

  const toLineX = (idx: number, total: number) => {
    if (total <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (total - 1)) * plotW;
  };

  const gridColor = useDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.09)';
  const axisTickColor = useDark ? '#94A3B8' : colors.textMuted;
  const baselineColor = useDark ? '#334155' : colors.border;

  // Automatically skip intermediate X ticks when > 6 categories so X labels NEVER collide
  const visibleXIndices = useMemo(() => {
    const total = xCategories.length;
    if (total <= 6) {
      return new Set(xCategories.map((_, idx) => idx));
    }
    const maxLabels = expanded ? 6 : 5;
    const step = Math.ceil((total - 1) / (maxLabels - 1));
    const keep = new Set<number>();
    for (let i = 0; i < total; i += step) {
      keep.add(i);
    }
    // Always include final label if it isn't crowded next to the previous kept tick
    const lastKept = Math.max(...Array.from(keep));
    if (total - 1 - lastKept >= Math.max(1, Math.floor(step * 0.5))) {
      keep.add(total - 1);
    }
    return keep;
  }, [expanded, xCategories]);

  const visibleCount = Math.max(1, visibleXIndices.size);
  const maxXLabelChars = Math.max(
    7,
    Math.min(18, Math.floor(plotW / visibleCount / 6.2))
  );

  return (
    <View
      style={[
        styles.diagramCard,
        {
          backgroundColor: expanded ? '#0B101C' : colors.surface,
          borderColor: expanded ? '#1E293B' : colors.border,
        },
      ]}
    >
      {/* Header */}
      <View
        style={[
          styles.diagramHeader,
          { borderBottomColor: expanded ? '#1E293B' : colors.borderSubtle },
        ]}
      >
        <View style={styles.diagramTitleRow}>
          <Activity size={14} color={colors.primary} />
          <Text
            style={[
              styles.diagramTitle,
              { color: expanded ? '#F8FAFC' : colors.text },
            ]}
            numberOfLines={1}
          >
            {spec.title}
          </Text>
        </View>
        {onExpand ? (
          <Pressable
            onPress={onExpand}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Expand metric chart"
            style={[
              styles.expandPill,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              },
            ]}
          >
            <Maximize2 size={12} color={colors.textSecondary} />
            <Text style={[styles.expandPillText, { color: colors.textSecondary }]}>
              Expand
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Top Series Legend Pills + Axis Tag */}
      <View style={styles.chartLegendWrap}>
        <View style={styles.chartLegendPillsRow}>
          {spec.series.map((s) => (
            <View
              key={s.name}
              style={[
                styles.chartLegendPill,
                {
                  backgroundColor: useDark ? '#11192B' : colors.surfaceElevated,
                  borderColor: useDark ? '#24324C' : colors.border,
                },
              ]}
            >
              <View style={[styles.chartLegendDot, { backgroundColor: s.color }]} />
              <Text
                style={[
                  styles.chartLegendText,
                  { color: useDark ? '#E2E8F0' : colors.textSecondary },
                ]}
              >
                {s.name}
              </Text>
            </View>
          ))}
          {anomalies.length > 0 ? (
            <View style={styles.chartAnomalyLegendPill}>
              <View style={styles.chartAnomalyLegendDot} />
              <Text style={styles.chartAnomalyLegendText}>Anomaly</Text>
            </View>
          ) : null}
        </View>
        <Text
          style={[
            styles.chartAxisDescriptor,
            { color: useDark ? '#64748B' : colors.textMuted },
          ]}
        >
          Y: {spec.yLabel} · X: {spec.xLabel}
        </Text>
      </View>

      {/* Spacious SVG Plot */}
      <View style={styles.chartSvgWrap}>
        <Svg width={chartW} height={chartH}>
          <Defs>
            {spec.series.map((s, idx) => (
              <SvgLinearGradient
                key={`grad_${idx}`}
                id={`metricAreaGrad_${idx}`}
                x1="0%"
                y1="0%"
                x2="0%"
                y2="100%"
              >
                <Stop offset="0%" stopColor={s.color} stopOpacity={idx === 0 ? 0.28 : 0.14} />
                <Stop offset="100%" stopColor={s.color} stopOpacity={0.01} />
              </SvgLinearGradient>
            ))}
          </Defs>

          {/* Horizontal Gridlines & Right-Aligned Y-Axis Ticks */}
          {yTicks.map((tick, idx) => {
            const y = toY(tick);
            return (
              <G key={`yt_${idx}`}>
                <Line
                  x1={padLeft}
                  y1={y}
                  x2={padLeft + plotW}
                  y2={y}
                  stroke={gridColor}
                  strokeWidth={1}
                  strokeDasharray={idx === 0 ? undefined : '3,4'}
                />
                <SvgText
                  x={padLeft - 9}
                  y={y + 3.5}
                  fill={axisTickColor}
                  fontSize={expanded ? 10.5 : 9.5}
                  fontWeight="600"
                  textAnchor="end"
                >
                  {formatAxisTick(tick)}
                </SvgText>
              </G>
            );
          })}

          {/* Baseline Axis */}
          <Line
            x1={padLeft}
            y1={padTop + plotH}
            x2={padLeft + plotW}
            y2={padTop + plotH}
            stroke={baselineColor}
            strokeWidth={1.3}
          />

          {/* LINE CHART MODE */}
          {spec.chartType === 'line'
            ? spec.series.map((series, sIdx) => {
                const coords = series.points.map((pt, pIdx) => ({
                  ...pt,
                  cx: toLineX(pIdx, series.points.length),
                  cy: toY(pt.y),
                }));
                if (coords.length === 0) return null;

                const linePath = coords
                  .map(
                    (c, i) =>
                      `${i === 0 ? 'M' : 'L'} ${c.cx.toFixed(1)} ${c.cy.toFixed(1)}`
                  )
                  .join(' ');
                const areaPath =
                  sIdx === 0 && coords.length > 1
                    ? `${linePath} L ${coords[coords.length - 1].cx.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].cx.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
                    : null;

                return (
                  <G key={series.name}>
                    {areaPath ? (
                      <Path d={areaPath} fill={`url(#metricAreaGrad_${sIdx})`} />
                    ) : null}
                    <Path
                      d={linePath}
                      fill="none"
                      stroke={series.color}
                      strokeWidth={expanded ? 2.8 : 2.4}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                    {coords.map((c, cIdx) => (
                      <G key={`pt_${cIdx}`}>
                        {c.anomaly ? (
                          <>
                            <Circle
                              cx={c.cx}
                              cy={c.cy}
                              r={expanded ? 14 : 12}
                              fill="#F43F5E"
                              opacity={0.14}
                            />
                            <Circle
                              cx={c.cx}
                              cy={c.cy}
                              r={expanded ? 9.5 : 8}
                              fill="#F43F5E"
                              opacity={0.3}
                            />
                            <Circle
                              cx={c.cx}
                              cy={c.cy}
                              r={expanded ? 5.5 : 4.8}
                              fill="#F43F5E"
                              stroke="#FFFFFF"
                              strokeWidth={1.6}
                            />
                          </>
                        ) : (
                          <Circle
                            cx={c.cx}
                            cy={c.cy}
                            r={expanded ? 3.8 : 3.2}
                            fill={series.color}
                            stroke={expanded ? '#0B101C' : colors.surface}
                            strokeWidth={1.3}
                          />
                        )}
                      </G>
                    ))}
                  </G>
                );
              })
            : /* BAR CHART MODE */
              xCategories.map((cat, catIdx) => {
                const groupW = plotW / Math.max(1, xCategories.length);
                const innerPad = Math.min(12, groupW * 0.16);
                const usableW = Math.max(10, groupW - innerPad * 2);
                const barGap = 4;
                const barW = Math.min(
                  expanded ? 36 : 28,
                  Math.max(
                    8,
                    (usableW - barGap * Math.max(0, spec.series.length - 1)) /
                      Math.max(1, spec.series.length)
                  )
                );
                const totalBarsW =
                  barW * spec.series.length +
                  Math.max(0, spec.series.length - 1) * barGap;
                const groupStart = padLeft + catIdx * groupW + (groupW - totalBarsW) / 2;

                return (
                  <G key={`cat_${catIdx}`}>
                    {spec.series.map((series, sIdx) => {
                      const pt = series.points.find((p) => p.x === cat);
                      if (!pt) return null;
                      const x = groupStart + sIdx * (barW + barGap);
                      const y = toY(pt.y);
                      const h = Math.max(3, padTop + plotH - y);
                      const isAnomaly = Boolean(pt.anomaly);
                      const barCenterX = x + barW / 2;

                      return (
                        <G key={`${series.name}_${catIdx}`}>
                          {isAnomaly ? (
                            <Rect
                              x={x - 3}
                              y={y - 3}
                              width={barW + 6}
                              height={h + 3}
                              rx={7}
                              fill="#F43F5E"
                              opacity={0.22}
                            />
                          ) : null}
                          <Rect
                            x={x}
                            y={y}
                            width={barW}
                            height={h}
                            rx={5}
                            fill={isAnomaly ? '#F43F5E' : series.color}
                            opacity={isAnomaly ? 1 : 0.9}
                            stroke={isAnomaly ? '#FDA4AF' : 'none'}
                            strokeWidth={isAnomaly ? 1.5 : 0}
                          />
                          {isAnomaly ? (
                            <G>
                              <Circle
                                cx={barCenterX}
                                cy={Math.max(10, y - 10)}
                                r={6.5}
                                fill="#F43F5E"
                                opacity={0.24}
                              />
                              <Polygon
                                points={`${barCenterX},${Math.max(6, y - 5)} ${barCenterX - 4.5},${Math.max(2, y - 12)} ${barCenterX + 4.5},${Math.max(2, y - 12)}`}
                                fill="#F43F5E"
                              />
                            </G>
                          ) : null}
                        </G>
                      );
                    })}
                  </G>
                );
              })}

          {/* Collision-Free X-Axis Tick Labels */}
          {xCategories.map((cat, idx) => {
            if (!visibleXIndices.has(idx)) return null;

            const x =
              spec.chartType === 'line'
                ? toLineX(idx, xCategories.length)
                : padLeft + (idx + 0.5) * (plotW / Math.max(1, xCategories.length));

            const label =
              cat.length > maxXLabelChars
                ? `${cat.slice(0, Math.max(1, maxXLabelChars - 1))}…`
                : cat;

            return (
              <G key={`xl_${idx}`}>
                <Line
                  x1={x}
                  y1={padTop + plotH}
                  x2={x}
                  y2={padTop + plotH + 4}
                  stroke={baselineColor}
                  strokeWidth={1}
                />
                <SvgText
                  x={x}
                  y={padTop + plotH + 19}
                  fill={axisTickColor}
                  fontSize={expanded ? 10.5 : 9.5}
                  fontWeight="600"
                  textAnchor="middle"
                >
                  {label}
                </SvgText>
              </G>
            );
          })}

          {/* Interactive Crosshair for Selected X Point */}
          {selectedXIdx !== null && xCategories[selectedXIdx] ? (
            <Line
              x1={
                spec.chartType === 'line'
                  ? toLineX(selectedXIdx, xCategories.length)
                  : padLeft + (selectedXIdx + 0.5) * (plotW / Math.max(1, xCategories.length))
              }
              y1={padTop}
              x2={
                spec.chartType === 'line'
                  ? toLineX(selectedXIdx, xCategories.length)
                  : padLeft + (selectedXIdx + 0.5) * (plotW / Math.max(1, xCategories.length))
              }
              y2={padTop + plotH}
              stroke="#06E5C3"
              strokeWidth={1.4}
              strokeDasharray="3,3"
            />
          ) : null}

          {/* Subtle X-Axis Caption (Expanded only to keep compact viewport crisp) */}
          {expanded ? (
            <SvgText
              x={padLeft + plotW / 2}
              y={chartH - 5}
              fill={useDark ? '#64748B' : colors.textMuted}
              fontSize={9.5}
              fontWeight="700"
              textAnchor="middle"
            >
              {spec.xLabel}
            </SvgText>
          ) : null}
        </Svg>
      </View>

      {/* Interactive Point Scrubber Strip — Tap any X value to compare exact numbers */}
      {xCategories.length >= 2 && xCategories.length <= 7 ? (
        <View
          style={[
            styles.chartScrubWrap,
            { borderTopColor: expanded ? '#1E293B' : colors.borderSubtle },
          ]}
        >
          <View style={styles.chartScrubRow}>
            {xCategories.map((cat, idx) => {
              const isSelected = selectedXIdx === idx;
              return (
                <Pressable
                  key={`scrub_${idx}`}
                  onPress={() => {
                    haptics.tick();
                    setSelectedXIdx((prev) => (prev === idx ? null : idx));
                  }}
                  style={[
                    styles.chartScrubPill,
                    {
                      backgroundColor: isSelected
                        ? 'rgba(6, 229, 195, 0.18)'
                        : useDark
                          ? '#11192B'
                          : colors.surfaceElevated,
                      borderColor: isSelected
                        ? '#06E5C3'
                        : useDark
                          ? '#24324C'
                          : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chartScrubPillText,
                      { color: isSelected ? '#5EEAD4' : useDark ? '#94A3B8' : colors.textSecondary },
                    ]}
                    numberOfLines={1}
                  >
                    {cat}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {selectedXIdx !== null && xCategories[selectedXIdx] ? (
            <View style={styles.chartScrubReadout}>
              {spec.series.map((s) => {
                const pt = s.points[selectedXIdx] ?? s.points.find((p) => p.x === xCategories[selectedXIdx]);
                if (!pt) return null;
                return (
                  <View key={`rd_${s.name}`} style={styles.chartScrubMetric}>
                    <View style={[styles.chartLegendDot, { backgroundColor: s.color }]} />
                    <Text style={[styles.chartScrubMetricText, { color: useDark ? '#E2E8F0' : colors.text }]}>
                      {s.name}: <Text style={{ fontWeight: '800', color: s.color }}>{formatAxisTick(pt.y)}</Text>
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Expanded Anomaly Highlights Strip */}
      {expanded && anomalies.length > 0 ? (
        <View style={styles.anomalyChipsStrip}>
          {anomalies.map((an, idx) => (
            <View key={`an_${idx}`} style={styles.anomalyChip}>
              <View style={styles.chartAnomalyLegendDot} />
              <Text style={styles.anomalyChipText}>
                {an.seriesName} @ {an.x}:{' '}
                <Text style={styles.anomalyChipVal}>{formatAxisTick(an.y)}</Text>
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* Callout Banner */}
      {spec.callout ? (
        <View
          style={[
            styles.calloutBar,
            {
              backgroundColor: 'rgba(244, 63, 94, 0.12)',
              borderTopColor: 'rgba(244, 63, 94, 0.35)',
            },
          ]}
        >
          <AlertTriangle size={14} color="#FB7185" />
          <RichText
            style={[
              styles.calloutText,
              { color: useDark ? '#FECDD3' : '#9F1239' },
            ]}
            boldColor={useDark ? '#FFE4E6' : '#881337'}
            codeColor={useDark ? '#FDA4AF' : '#9F1239'}
          >
            {spec.callout}
          </RichText>
        </View>
      ) : null}
    </View>
  );
}

/* ============================================================================
 * 5. Trace-Capture Renderer (Datadog / Jaeger / Py-Spy Flamegraph & Waterfall)
 * ========================================================================== */

function formatTraceMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0ms';
  if (ms === 0) return '0ms';
  if (ms < 10 && !Number.isInteger(ms)) {
    return `${ms.toFixed(1)}ms`;
  }
  return `${Math.round(ms).toLocaleString()}ms`;
}

function getTraceStatusMeta(status: TraceSpan['status']) {
  switch (status) {
    case 'error':
      return {
        bar: '#F43F5E',
        barLight: '#FB7185',
        border: 'rgba(244, 63, 94, 0.72)',
        halo: 'rgba(244, 63, 94, 0.28)',
        badgeBg: 'rgba(244, 63, 94, 0.20)',
        text: '#FDA4AF',
        dot: '#F43F5E',
        label: 'ERROR',
      };
    case 'blocked':
      return {
        bar: '#8B5CF6',
        barLight: '#A78BFA',
        border: 'rgba(167, 139, 250, 0.72)',
        halo: 'rgba(139, 92, 246, 0.22)',
        badgeBg: 'rgba(139, 92, 246, 0.20)',
        text: '#C4B5FD',
        dot: '#A78BFA',
        label: 'BLOCKED',
      };
    case 'warning':
      return {
        bar: '#F59E0B',
        barLight: '#FBBF24',
        border: 'rgba(245, 158, 11, 0.68)',
        halo: 'rgba(245, 158, 11, 0.20)',
        badgeBg: 'rgba(245, 158, 11, 0.18)',
        text: '#FCD34D',
        dot: '#F59E0B',
        label: 'WARN',
      };
    case 'ok':
    default:
      return {
        bar: '#06E5C3',
        barLight: '#10B981',
        border: 'rgba(6, 229, 195, 0.56)',
        halo: 'rgba(6, 229, 195, 0.16)',
        badgeBg: 'rgba(6, 229, 195, 0.16)',
        text: '#5EEAD4',
        dot: '#06E5C3',
        label: 'OK',
      };
  }
}

function TraceCaptureView({
  spec,
  expanded,
  onExpand,
}: {
  spec: TraceCaptureSpec;
  expanded: boolean;
  onExpand?: () => void;
}) {
  const hasFixedComparison = Boolean(spec.fixedSpans && spec.fixedSpans.length > 0);
  const [traceMode, setTraceMode] = useState<'bad' | 'fixed'>('bad');

  useEffect(() => {
    setTraceMode('bad');
  }, [spec.title, spec.traceId]);

  const activeSpans =
    traceMode === 'fixed' && spec.fixedSpans && spec.fixedSpans.length > 0
      ? spec.fixedSpans
      : spec.spans;

  const activeTotalMs =
    traceMode === 'fixed' && spec.fixedTotalDurationMs
      ? spec.fixedTotalDurationMs
      : spec.totalDurationMs;

  // Keep the SAME Bad time scale in Fixed mode so users visually watch the latency bar shrink!
  const safeTotalMs = useMemo(() => {
    const maxEnd = spec.spans.reduce(
      (max, sp) => Math.max(max, sp.startMs + sp.durationMs),
      0
    );
    return Math.max(spec.totalDurationMs, maxEnd, 1);
  }, [spec.spans, spec.totalDurationMs]);

  const speedupLabel = useMemo(() => {
    if (!spec.fixedTotalDurationMs || spec.fixedTotalDurationMs <= 0) return null;
    const ratio = spec.totalDurationMs / spec.fixedTotalDurationMs;
    if (ratio >= 2) return `${Math.round(ratio)}×`;
    const pct = Math.round(((spec.totalDurationMs - spec.fixedTotalDurationMs) / spec.totalDurationMs) * 100);
    return pct > 0 ? `−${pct}%` : null;
  }, [spec.fixedTotalDurationMs, spec.totalDurationMs]);

  const activeSnippet =
    traceMode === 'fixed'
      ? spec.goodSnippet ?? spec.badSnippet
      : spec.badSnippet ?? spec.goodSnippet;

  const defaultSelectedId = useMemo(() => {
    const errorSpan = activeSpans.find((s) => s.status === 'error');
    if (errorSpan) return errorSpan.id;
    const blockedSpan = activeSpans.find((s) => s.status === 'blocked');
    if (blockedSpan) return blockedSpan.id;
    const warnSpan = activeSpans.find((s) => s.status === 'warning');
    if (warnSpan) return warnSpan.id;
    return activeSpans[0]?.id ?? null;
  }, [activeSpans]);

  const [selectedSpanId, setSelectedSpanId] = useState<string | null>(
    expanded ? defaultSelectedId : null
  );

  useEffect(() => {
    setSelectedSpanId(expanded ? defaultSelectedId : null);
  }, [defaultSelectedId, expanded, spec.title, spec.traceId, traceMode]);

  const selectedSpan = useMemo(
    () => activeSpans.find((s) => s.id === selectedSpanId) ?? null,
    [activeSpans, selectedSpanId]
  );

  const rulerTicks = useMemo(
    () => [
      { pct: 0, label: '0ms' },
      { pct: 25, label: formatTraceMs(safeTotalMs * 0.25) },
      { pct: 50, label: formatTraceMs(safeTotalMs * 0.5) },
      { pct: 75, label: formatTraceMs(safeTotalMs * 0.75) },
      { pct: 100, label: formatTraceMs(safeTotalMs) },
    ],
    [safeTotalMs]
  );

  const handleSpanPress = (spanId: string) => {
    haptics.tick();
    setSelectedSpanId((prev) => (prev === spanId ? null : spanId));
  };

  return (
    <View style={[styles.traceFrame, expanded && styles.traceFrameExpanded]}>
      {/* Top Profiler Chrome Bar */}
      <View style={styles.traceHeader}>
        <View style={styles.traceHeaderLeft}>
          <View style={styles.traceFlameIconBox}>
            <Flame size={14} color={traceMode === 'fixed' ? '#34D399' : '#FB7185'} />
          </View>
          <View style={styles.traceIdentityCol}>
            <View style={styles.traceServiceRow}>
              <Text style={styles.traceServiceName} numberOfLines={1}>
                {spec.serviceName}
              </Text>
              <View style={styles.traceIdPill}>
                <Text style={styles.traceIdText} numberOfLines={1}>
                  {spec.traceId}
                </Text>
              </View>
            </View>
            <Text style={styles.traceTitleSub} numberOfLines={1}>
              {spec.title}
            </Text>
          </View>
        </View>

        <View style={styles.traceHeaderRight}>
          <View
            style={[
              styles.traceDurationPill,
              traceMode === 'fixed' && {
                backgroundColor: 'rgba(16, 185, 129, 0.16)',
                borderColor: 'rgba(16, 185, 129, 0.45)',
              },
            ]}
          >
            <Clock size={11} color={traceMode === 'fixed' ? '#34D399' : '#06E5C3'} />
            <Text
              style={[
                styles.traceDurationText,
                traceMode === 'fixed' && { color: '#6EE7B7' },
              ]}
            >
              {formatTraceMs(activeTotalMs)}
            </Text>
          </View>
          {onExpand ? (
            <Pressable
              onPress={onExpand}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Expand trace capture"
              style={styles.expandIconBtnDark}
            >
              <Maximize2 size={13} color="#CBD5E1" />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Interactive Bad vs Fixed Trace Comparison Switcher */}
      {hasFixedComparison ? (
        <View style={styles.traceCompareBar}>
          <Pressable
            onPress={() => {
              haptics.tick();
              setTraceMode('bad');
            }}
            accessibilityRole="button"
            style={[
              styles.traceCompareBtn,
              traceMode === 'bad' && styles.traceCompareBtnBadActive,
            ]}
          >
            <View style={[styles.traceStatusDot, { backgroundColor: '#FB7185' }]} />
            <Text
              style={[
                styles.traceCompareBtnText,
                traceMode === 'bad' && { color: '#FECDD3' },
              ]}
              numberOfLines={1}
            >
              Bad · {formatTraceMs(spec.totalDurationMs)}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              haptics.tick();
              setTraceMode('fixed');
            }}
            accessibilityRole="button"
            style={[
              styles.traceCompareBtn,
              traceMode === 'fixed' && styles.traceCompareBtnGoodActive,
            ]}
          >
            <View style={[styles.traceStatusDot, { backgroundColor: '#34D399' }]} />
            <Text
              style={[
                styles.traceCompareBtnText,
                traceMode === 'fixed' && { color: '#6EE7B7' },
              ]}
              numberOfLines={1}
            >
              Fixed · {formatTraceMs(spec.fixedTotalDurationMs ?? activeTotalMs)}
              {speedupLabel ? ` (${speedupLabel})` : ''}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* Concrete Sample Query / Code Trigger Strip (Bad vs Fixed) */}
      {activeSnippet ? (
        <View
          style={[
            styles.traceSnippetBar,
            traceMode === 'fixed' ? styles.traceSnippetGood : styles.traceSnippetBad,
          ]}
        >
          <Text
            style={[
              styles.traceSnippetTag,
              { color: traceMode === 'fixed' ? '#34D399' : '#FB7185' },
            ]}
          >
            {traceMode === 'fixed' ? 'FIX' : 'BAD'}
          </Text>
          <Text style={styles.traceSnippetCode} numberOfLines={expanded ? 3 : 2}>
            {activeSnippet}
          </Text>
        </View>
      ) : null}

      {/* Time-Ruler Axis */}
      <View style={styles.traceRulerWrap}>
        <View style={styles.traceRulerRow}>
          {rulerTicks.map((tick, idx) => (
            <Text
              key={`rt_${tick.pct}`}
              style={[
                styles.traceRulerText,
                idx === 0 && styles.traceRulerTextLeft,
                idx === rulerTicks.length - 1 && styles.traceRulerTextRight,
              ]}
            >
              {tick.label}
            </Text>
          ))}
        </View>
        <View style={styles.traceRulerTickMarks}>
          {rulerTicks.map((tick) => (
            <View key={`tm_${tick.pct}`} style={styles.traceRulerTickPip} />
          ))}
        </View>
      </View>

      {/* Waterfall Span Rows with Crisp Vertical Dashed Guide Lines */}
      <View style={styles.traceWaterfallBody}>
        {/* Crisp vertical dashed guide lines at 0 / 25 / 50 / 75 / 100% */}
        <View pointerEvents="none" style={styles.traceGuidesLayer}>
          <Svg width="100%" height="100%" preserveAspectRatio="none">
            {[0, 25, 50, 75, 100].map((pct) => (
              <Line
                key={`g_${pct}`}
                x1={`${pct}%`}
                y1="0%"
                x2={`${pct}%`}
                y2="100%"
                stroke="rgba(148, 163, 184, 0.14)"
                strokeWidth={1}
                strokeDasharray="3,4"
              />
            ))}
          </Svg>
        </View>

        {activeSpans.map((span) => {
          const meta = getTraceStatusMeta(span.status);
          const isSelected = selectedSpanId === span.id;
          const leftPct = Math.max(0, Math.min(97, (span.startMs / safeTotalMs) * 100));
          const rawWidthPct = (span.durationMs / safeTotalMs) * 100;
          const widthPct = Math.max(3, Math.min(100 - leftPct, rawWidthPct));
          const indentPx = Math.min(4, Math.max(0, span.depth)) * 10;
          const barHeight = expanded ? 18 : activeSpans.length >= 4 ? 10 : 13;
          const patternId = `blockedHatch_${span.id.replace(/[^a-zA-Z0-9_]/g, '')}`;

          return (
            <Pressable
              key={`${traceMode}_${span.id}`}
              onPress={() => handleSpanPress(span.id)}
              accessibilityRole="button"
              accessibilityLabel={`Inspect span ${span.label}, ${formatTraceMs(span.durationMs)}`}
              style={[
                styles.traceSpanRow,
                !expanded && activeSpans.length >= 4 && { paddingVertical: 2.5, gap: 3 },
                expanded && styles.traceSpanRowExpanded,
                isSelected && {
                  backgroundColor: 'rgba(6, 229, 195, 0.08)',
                  borderColor: meta.border,
                },
              ]}
            >
              {/* Indented Span Meta Header */}
              <View style={[styles.traceSpanMetaRow, { paddingLeft: indentPx }]}>
                <View style={styles.traceSpanLabelGroup}>
                  {span.depth > 0 ? (
                    <Text style={styles.traceTreeElbow}>└</Text>
                  ) : null}
                  <View style={[styles.traceStatusDot, { backgroundColor: meta.dot }]} />
                  <Text
                    style={[
                      styles.traceSpanLabel,
                      expanded && styles.traceSpanLabelExpanded,
                      span.status === 'error' && { color: '#FECDD3' },
                    ]}
                    numberOfLines={1}
                  >
                    {span.label}
                  </Text>
                  {expanded || (!hasFixedComparison && span.service !== spec.serviceName) ? (
                    <View style={styles.traceSpanSvcPill}>
                      <Text style={styles.traceSpanSvcText} numberOfLines={1}>
                        {span.service}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <Text style={[styles.traceSpanDuration, { color: meta.text }]}>
                  {formatTraceMs(span.durationMs)}
                </Text>
              </View>

              {/* Proportional Waterfall Bar Lane */}
              <View style={[styles.traceBarLane, { height: barHeight }]}>
                <View
                  style={[
                    styles.traceBarBox,
                    {
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                      height: barHeight,
                      backgroundColor: meta.bar,
                      borderColor:
                        span.status === 'error'
                          ? '#FDA4AF'
                          : isSelected
                            ? '#FFFFFF'
                            : meta.border,
                      borderWidth: span.status === 'error' || isSelected ? 1.5 : 1,
                    },
                  ]}
                >
                  {span.status === 'blocked' ? (
                    <Svg
                      width="100%"
                      height="100%"
                      style={StyleSheet.absoluteFill}
                      pointerEvents="none"
                    >
                      <Defs>
                        <Pattern
                          id={patternId}
                          width={8}
                          height={8}
                          patternUnits="userSpaceOnUse"
                          patternTransform="rotate(45)"
                        >
                          <Rect width={8} height={8} fill="#7C3AED" />
                          <Line
                            x1={0}
                            y1={0}
                            x2={0}
                            y2={8}
                            stroke="rgba(221, 214, 254, 0.45)"
                            strokeWidth={3.5}
                          />
                        </Pattern>
                      </Defs>
                      <Rect width="100%" height="100%" fill={`url(#${patternId})`} />
                    </Svg>
                  ) : (
                    <LinearGradient
                      pointerEvents="none"
                      colors={[meta.barLight, meta.bar]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={StyleSheet.absoluteFill}
                    />
                  )}
                  {/* Crisp top specular highlight on waterfall bar */}
                  <View pointerEvents="none" style={styles.traceBarSheen} />
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>

      {/* Interactive Span Telemetry Drawer */}
      {selectedSpan ? (
        (() => {
          const meta = getTraceStatusMeta(selectedSpan.status);
          const endMs = selectedSpan.startMs + selectedSpan.durationMs;
          const pctOfTrace = Math.min(
            100,
            (selectedSpan.durationMs / safeTotalMs) * 100
          ).toFixed(1);

          return (
            <View style={styles.traceDrawer}>
              <View style={styles.traceDrawerHeader}>
                <View style={styles.traceDrawerTitleRow}>
                  <Activity size={13} color={meta.dot} />
                  <Text style={styles.traceDrawerTitle} numberOfLines={1}>
                    {selectedSpan.label}
                  </Text>
                  <View
                    style={[
                      styles.traceDrawerStatusBadge,
                      { backgroundColor: meta.badgeBg, borderColor: meta.border },
                    ]}
                  >
                    <Text style={[styles.traceDrawerStatusText, { color: meta.text }]}>
                      {meta.label}
                    </Text>
                  </View>
                </View>
                <Pressable
                  onPress={() => {
                    haptics.tick();
                    setSelectedSpanId(null);
                  }}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Close span telemetry drawer"
                  style={styles.traceDrawerCloseBtn}
                >
                  <X size={13} color="#CBD5E1" />
                </Pressable>
              </View>

              <View style={styles.traceDrawerChips}>
                <View style={styles.traceDrawerChip}>
                  <Text style={styles.traceDrawerChipKey}>SERVICE</Text>
                  <Text style={styles.traceDrawerChipVal}>{selectedSpan.service}</Text>
                </View>
                <View style={styles.traceDrawerChip}>
                  <Text style={styles.traceDrawerChipKey}>WINDOW</Text>
                  <Text style={styles.traceDrawerChipVal}>
                    {formatTraceMs(selectedSpan.startMs)} → {formatTraceMs(endMs)}
                  </Text>
                </View>
                <View style={styles.traceDrawerChip}>
                  <Text style={styles.traceDrawerChipKey}>TRACE SHARE</Text>
                  <Text style={[styles.traceDrawerChipVal, { color: meta.text }]}>
                    {pctOfTrace}%
                  </Text>
                </View>
              </View>

              {selectedSpan.detail ? (
                <View
                  style={[
                    styles.traceDrawerDetailBox,
                    { borderLeftColor: meta.dot },
                  ]}
                >
                  <Text style={styles.traceDrawerDetailText}>{selectedSpan.detail}</Text>
                </View>
              ) : null}
            </View>
          );
        })()
      ) : !hasFixedComparison ? (
        <View style={styles.traceHintBar}>
          <Crosshair size={12} color="#06E5C3" />
          <Text style={styles.traceHintText}>
            Tap any span bar to inspect flamegraph telemetry & lock details
          </Text>
        </View>
      ) : null}

      {/* Optional Diagnostic Callout Banner (shown in Expanded view or non-comparison traces) */}
      {spec.callout && (expanded || !hasFixedComparison) ? (
        <View style={styles.traceCalloutBar}>
          <AlertTriangle size={14} color="#FB7185" />
          <RichText
            style={styles.traceCalloutText}
            boldColor="#FFE4E6"
            codeColor="#7DD3FC"
          >
            {spec.callout}
          </RichText>
        </View>
      ) : null}
    </View>
  );
}

/* ============================================================================
 * 6. Terminal-Log Renderer (Production Incident / kubectl / CUDA / SQL EXPLAIN)
 * ========================================================================== */

function getTerminalLevelStyle(level: TerminalLogSpec['lines'][number]['level']) {
  switch (level) {
    case 'error':
      return {
        gutter: '#F43F5E',
        rowBg: 'rgba(244, 63, 94, 0.14)',
        textColor: '#FECDD3',
        tag: 'ERR',
        tagBg: 'rgba(244, 63, 94, 0.24)',
        tagBorder: 'rgba(244, 63, 94, 0.62)',
        tagText: '#FDA4AF',
        bold: true,
      };
    case 'warn':
      return {
        gutter: '#F59E0B',
        rowBg: 'rgba(245, 158, 11, 0.09)',
        textColor: '#FDE68A',
        tag: 'WARN',
        tagBg: 'rgba(245, 158, 11, 0.20)',
        tagBorder: 'rgba(245, 158, 11, 0.56)',
        tagText: '#FCD34D',
        bold: false,
      };
    case 'metric':
      return {
        gutter: '#06E5C3',
        rowBg: 'rgba(6, 229, 195, 0.07)',
        textColor: '#5EEAD4',
        tag: 'METRIC',
        tagBg: 'rgba(6, 229, 195, 0.16)',
        tagBorder: 'rgba(6, 229, 195, 0.48)',
        tagText: '#2DD4BF',
        bold: true,
      };
    case 'highlight':
      return {
        gutter: '#10B981',
        rowBg: 'rgba(16, 185, 129, 0.13)',
        textColor: '#6EE7B7',
        tag: 'FOCUS',
        tagBg: 'rgba(16, 185, 129, 0.20)',
        tagBorder: 'rgba(16, 185, 129, 0.55)',
        tagText: '#34D399',
        bold: true,
      };
    case 'blank':
      return {
        gutter: '#06E5C3',
        rowBg: 'rgba(6, 229, 195, 0.11)',
        textColor: '#5EEAD4',
        tag: '?',
        tagBg: 'rgba(6, 229, 195, 0.22)',
        tagBorder: '#06E5C3',
        tagText: '#5EEAD4',
        bold: true,
      };
    case 'info':
    default:
      return {
        gutter: '#475569',
        rowBg: 'transparent',
        textColor: '#CBD5E1',
        tag: null,
        tagBg: 'transparent',
        tagBorder: 'transparent',
        tagText: '#94A3B8',
        bold: false,
      };
  }
}

function renderTerminalLineBody(
  text: string,
  level: TerminalLogSpec['lines'][number]['level'],
  textColor: string,
  bold: boolean,
  expanded: boolean
): React.ReactNode {
  const baseTextStyle = [
    expanded ? styles.termTextExpanded : styles.termText,
    { color: textColor, fontFamily: bold ? FONTS.monoBold : FONTS.mono },
  ];

  if (level === 'blank') {
    const match = text.match(/_{3,}|\?{3,}|\[BLANK\]/i);
    if (match && match[0]) {
      const token = match[0];
      const parts = text.split(token);
      return (
        <View style={styles.codeInlineRow}>
          {parts.map((part, idx) => (
            <React.Fragment key={idx}>
              {part.length > 0 ? <Text style={baseTextStyle}>{part}</Text> : null}
              {idx < parts.length - 1 ? (
                <PulsingBlankChip text={token} compact={!expanded} />
              ) : null}
            </React.Fragment>
          ))}
        </View>
      );
    }
    return <PulsingBlankChip text={text} compact={!expanded} />;
  }

  return <Text style={baseTextStyle}>{text}</Text>;
}

function TerminalLogView({
  spec,
  expanded,
  onExpand,
}: {
  spec: TerminalLogSpec;
  expanded: boolean;
  onExpand?: () => void;
}) {
  const hasLongLines = useMemo(
    () => spec.lines.some((l) => l.text.length > 44) || spec.command.length > 36,
    [spec.command, spec.lines]
  );

  const hasErrors = useMemo(
    () => spec.lines.some((l) => l.level === 'error'),
    [spec.lines]
  );

  const isProdEnv = /prod|live|us-|eu-|gpu|k8s/i.test(spec.environment);

  return (
    <View style={[styles.termFrame, expanded && styles.termFrameExpanded]}>
      {/* Authentic Dark Terminal Window Chrome */}
      <View style={styles.termTopChrome}>
        <View style={styles.ideTrafficLights}>
          <View style={[styles.trafficDot, { backgroundColor: '#FF5F56' }]} />
          <View style={[styles.trafficDot, { backgroundColor: '#FFBD2E' }]} />
          <View style={[styles.trafficDot, { backgroundColor: '#27C93F' }]} />
        </View>

        <View style={styles.termTitleGroup}>
          <Terminal size={12} color="#64748B" />
          <Text style={styles.termTitle} numberOfLines={1}>
            {spec.title}
          </Text>
        </View>

        <View style={styles.ideHeaderRight}>
          <View
            style={[
              styles.termEnvPill,
              isProdEnv
                ? styles.termEnvPillProd
                : styles.termEnvPillDefault,
            ]}
          >
            <View
              style={[
                styles.termEnvDot,
                { backgroundColor: isProdEnv ? '#F59E0B' : '#06E5C3' },
              ]}
            />
            <Text
              style={[
                styles.termEnvText,
                { color: isProdEnv ? '#FCD34D' : '#5EEAD4' },
              ]}
              numberOfLines={1}
            >
              {spec.environment}
            </Text>
          </View>
          {onExpand ? (
            <Pressable
              onPress={onExpand}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Expand terminal capture"
              style={styles.expandIconBtnDark}
            >
              <Maximize2 size={13} color="#CBD5E1" />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Command Prompt Line */}
      <View style={styles.termCommandBar}>
        <ScrollView
          horizontal
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.termCommandScroll}
        >
          <Text style={styles.termPromptGlyph}>$</Text>
          <Text style={[styles.termCommandText, expanded && styles.termCommandTextExpanded]}>
            {spec.command}
          </Text>
        </ScrollView>
      </View>

      {/* Horizontal Scrollable Log Viewport */}
      <ScrollView
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.termScrollContent}
      >
        <View style={styles.termLinesColumn}>
          {spec.lines.map((line, idx) => {
            const lv = getTerminalLevelStyle(line.level);
            return (
              <View
                key={`tl_${idx}`}
                style={[
                  styles.termLineRow,
                  expanded && styles.termLineRowExpanded,
                  {
                    borderLeftColor: lv.gutter,
                    backgroundColor: lv.rowBg,
                  },
                ]}
              >
                {line.ts ? (
                  <Text
                    style={[
                      styles.termTsText,
                      expanded && styles.termTsTextExpanded,
                    ]}
                  >
                    {line.ts}
                  </Text>
                ) : null}

                {lv.tag ? (
                  <View
                    style={[
                      styles.termLevelTag,
                      {
                        backgroundColor: lv.tagBg,
                        borderColor: lv.tagBorder,
                      },
                    ]}
                  >
                    <Text style={[styles.termLevelTagText, { color: lv.tagText }]}>
                      {lv.tag}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.termBodyCol}>
                  {renderTerminalLineBody(
                    line.text,
                    line.level,
                    lv.textColor,
                    lv.bold,
                    expanded
                  )}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {hasLongLines && !expanded ? (
        <View style={styles.codeHintStrip}>
          <Text style={styles.codeHintText}>Scroll ↔ for full output · Expand ⤢</Text>
        </View>
      ) : null}

      {/* Optional Red / Amber Anomaly Callout Banner */}
      {spec.callout ? (
        <View
          style={[
            styles.termCalloutBar,
            hasErrors ? styles.termCalloutBarError : styles.termCalloutBarWarn,
          ]}
        >
          <AlertTriangle size={14} color={hasErrors ? '#FB7185' : '#FBBF24'} />
          <RichText
            style={[
              styles.termCalloutText,
              { color: hasErrors ? '#FECDD3' : '#FDE68A' },
            ]}
            boldColor="#FFFFFF"
            codeColor="#7DD3FC"
          >
            {spec.callout}
          </RichText>
        </View>
      ) : null}
    </View>
  );
}

/* ============================================================================
 * 7. Matrix-Heatmap Renderer (2D Confusion / Attention / Drift Matrix Graphic)
 * ========================================================================== */

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

/**
 * Maps normalized intensity t in [0, 1] across a rich Obsidian-Aurora thermal ramp:
 * deep obsidian-blue -> electric cyan -> amber -> alert crimson
 */
function getHeatmapColorAndInk(t: number): {
  bg: string;
  border: string;
  ink: string;
} {
  const clamped = Math.max(0, Math.min(1, t));
  const stops: Array<{ at: number; rgb: [number, number, number] }> = [
    { at: 0, rgb: [11, 22, 46] }, // deep obsidian sapphire
    { at: 0.36, rgb: [8, 128, 158] }, // midnight teal-cyan
    { at: 0.56, rgb: [6, 229, 195] }, // electric aurora cyan
    { at: 0.78, rgb: [245, 158, 11] }, // luminous amber
    { at: 1, rgb: [244, 63, 94] }, // alert crimson
  ];

  let lower = stops[0];
  let upper = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (clamped >= stops[i].at && clamped <= stops[i + 1].at) {
      lower = stops[i];
      upper = stops[i + 1];
      break;
    }
  }
  const span = upper.at - lower.at || 1;
  const localT = (clamped - lower.at) / span;
  const r = lerpChannel(lower.rgb[0], upper.rgb[0], localT);
  const g = lerpChannel(lower.rgb[1], upper.rgb[1], localT);
  const b = lerpChannel(lower.rgb[2], upper.rgb[2], localT);

  // Perceptual luminance for WCAG-AAA legible numeric readouts
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const ink = luminance > 0.56 ? '#031215' : '#F8FAFC';

  return {
    bg: `rgb(${r}, ${g}, ${b})`,
    border: `rgba(${Math.min(255, r + 42)}, ${Math.min(255, g + 42)}, ${Math.min(255, b + 42)}, 0.45)`,
    ink,
  };
}

function formatMatrixNumber(val: number, unit?: string): string {
  const abs = Math.abs(val);
  let numStr: string;
  if (abs >= 1_000_000) {
    numStr = `${(val / 1_000_000).toFixed(1)}M`;
  } else if (abs >= 10_000) {
    numStr = `${(val / 1000).toFixed(1)}k`;
  } else if (Number.isInteger(val)) {
    numStr = String(val);
  } else if (abs < 10) {
    numStr = val.toFixed(2).replace(/\.?0+$/, '');
  } else {
    numStr = val.toFixed(1).replace(/\.0$/, '');
  }
  return unit ? `${numStr}${unit}` : numStr;
}

function PulsingHeatmapSpotlight() {
  const reducedMotion = useReducedMotion();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) {
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(
      withSequence(
        withTiming(0.45, { duration: 850, easing: Easing.inOut(Easing.sin) }),
        withTiming(1, { duration: 850, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, [pulse, reducedMotion]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.heatmapSpotlightRing, ringStyle]}
    />
  );
}

function MatrixHeatmapView({
  spec,
  expanded,
  onExpand,
}: {
  spec: MatrixHeatmapSpec;
  expanded: boolean;
  onExpand?: () => void;
}) {
  const { width: screenWidth } = useWindowDimensions();

  const [selectedCell, setSelectedCell] = useState<{
    row: number;
    col: number;
  } | null>(
    spec.highlightCell
      ? { row: spec.highlightCell.row, col: spec.highlightCell.col }
      : null
  );

  useEffect(() => {
    setSelectedCell(
      spec.highlightCell
        ? { row: spec.highlightCell.row, col: spec.highlightCell.col }
        : null
    );
  }, [spec.highlightCell, spec.title]);

  const { minVal, maxVal, meanVal, flatSorted } = useMemo(() => {
    const all: number[] = [];
    for (const row of spec.values) {
      for (const v of row) {
        if (Number.isFinite(v)) all.push(v);
      }
    }
    if (all.length === 0) {
      return { minVal: 0, maxVal: 1, meanVal: 0, flatSorted: [0] };
    }
    const min = Math.min(...all);
    const max = Math.max(...all);
    const mean = all.reduce((a, b) => a + b, 0) / all.length;
    const sortedDesc = [...all].sort((a, b) => b - a);
    return { minVal: min, maxVal: max, meanVal: mean, flatSorted: sortedDesc };
  }, [spec.values]);

  const colCount = Math.max(1, spec.colLabels.length);
  const rowLabelW = expanded ? 92 : 76;
  const availableForCells = Math.max(
    180,
    (expanded ? screenWidth - 40 : Math.min(368, screenWidth - 44)) - rowLabelW - 24
  );
  const cellGap = expanded ? 5 : 4;
  const idealCellW = Math.floor(
    (availableForCells - cellGap * Math.max(0, colCount - 1)) / colCount
  );
  const cellW = Math.max(expanded ? 64 : 54, Math.min(expanded ? 92 : 76, idealCellW));
  const cellH = expanded ? 52 : spec.rowLabels.length >= 4 ? 28 : 34;

  const isConfusionMatrix = useMemo(() => {
    if (spec.rowLabels.length !== spec.colLabels.length) return false;
    const meta = `${spec.title} ${spec.yAxisLabel} ${spec.xAxisLabel}`;
    return /confusion|actual.*pred|pred.*actual|precision.*recall/i.test(meta);
  }, [spec.colLabels.length, spec.rowLabels.length, spec.title, spec.xAxisLabel, spec.yAxisLabel]);

  const getCellVisual = (norm: number, rIdx: number, cIdx: number) => {
    if (!isConfusionMatrix) return getHeatmapColorAndInk(norm);
    if (rIdx === cIdx) {
      // Diagonal = True Positive / True Negative (good = emerald/teal)
      if (norm >= 0.6) return { bg: '#065F46', border: '#10B981', ink: '#ECFDF5' };
      return { bg: '#0A3B42', border: '#06E5C3', ink: '#CCFBF1' };
    }
    // Off-diagonal = False Positive / False Negative (error = slate -> amber -> rose)
    if (norm >= 0.45) return { bg: '#881337', border: '#F43F5E', ink: '#FFE4E6' };
    if (norm >= 0.2) return { bg: '#78350F', border: '#F59E0B', ink: '#FEF3C7' };
    return { bg: '#162036', border: '#334155', ink: '#CBD5E1' };
  };

  const selectedInfo = useMemo(() => {
    if (!selectedCell) return null;
    const { row, col } = selectedCell;
    const val = spec.values[row]?.[col];
    if (typeof val !== 'number') return null;
    const rowLabel = spec.rowLabels[row] ?? `Row ${row + 1}`;
    const colLabel = spec.colLabels[col] ?? `Col ${col + 1}`;
    const norm = maxVal > minVal ? (val - minVal) / (maxVal - minVal) : 0.5;
    const pctOfRange = Math.round(norm * 100);
    const rank = flatSorted.indexOf(val) + 1;
    const isHighlight =
      spec.highlightCell?.row === row && spec.highlightCell?.col === col;
    const deltaMean = val - meanVal;
    const deltaSign = deltaMean >= 0 ? '+' : '';
    const autoNote = `Rank #${rank} of ${flatSorted.length} cells · ${deltaSign}${formatMatrixNumber(deltaMean, spec.unit)} vs matrix mean (${formatMatrixNumber(meanVal, spec.unit)})`;
    return {
      row,
      col,
      val,
      rowLabel,
      colLabel,
      pctOfRange,
      isHighlight,
      note: isHighlight && spec.highlightCell ? spec.highlightCell.note : autoNote,
      visual: getCellVisual(norm, row, col),
    };
  }, [flatSorted, isConfusionMatrix, maxVal, meanVal, minVal, selectedCell, spec]);

  return (
    <View style={[styles.heatmapFrame, expanded && styles.heatmapFrameExpanded]}>
      {/* Header Bar */}
      <View style={styles.heatmapHeader}>
        <View style={styles.diagramTitleRow}>
          <LayoutGrid size={14} color="#06E5C3" />
          <Text style={styles.heatmapTitle} numberOfLines={1}>
            {spec.title}
          </Text>
        </View>
        {onExpand ? (
          <Pressable
            onPress={onExpand}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Expand matrix heatmap"
            style={styles.expandIconBtnDark}
          >
            <Maximize2 size={13} color="#CBD5E1" />
          </Pressable>
        ) : null}
      </View>

      {/* Axis Descriptors + Continuous Thermal Scale Colorbar */}
      <View style={styles.heatmapMetaStrip}>
        <Text style={styles.heatmapAxisMeta} numberOfLines={1}>
          Y: {spec.yAxisLabel} · X: {spec.xAxisLabel}
        </Text>
        <View style={styles.heatmapScaleWrap}>
          <Text style={styles.heatmapScaleLabel}>
            {formatMatrixNumber(minVal, spec.unit)}
          </Text>
          <LinearGradient
            colors={['#0B162E', '#08809E', '#06E5C3', '#F59E0B', '#F43F5E']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.heatmapScaleBar}
          />
          <Text style={styles.heatmapScaleLabel}>
            {formatMatrixNumber(maxVal, spec.unit)}
          </Text>
        </View>
      </View>

      {/* 2D Scrollable Heatmap Matrix Grid */}
      <ScrollView
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.heatmapGridScroll}
      >
        <View style={styles.heatmapGridTable}>
          {/* X-Axis Column Title Banner (Expanded only; compact header already shows X & Y) */}
          {expanded ? (
            <View style={[styles.heatmapXAxisHeader, { paddingLeft: rowLabelW + 8 }]}>
              <Text style={styles.heatmapAxisKicker}>{spec.xAxisLabel.toUpperCase()}</Text>
            </View>
          ) : null}

          {/* Column Labels Row */}
          <View style={styles.heatmapRow}>
            <View style={[styles.heatmapCornerCell, { width: rowLabelW }]}>
              <Text style={styles.heatmapCornerText} numberOfLines={1}>
                {spec.yAxisLabel}
              </Text>
            </View>
            <View style={[styles.heatmapCellsRow, { gap: cellGap }]}>
              {spec.colLabels.map((colLbl, cIdx) => (
                <View
                  key={`ch_${cIdx}`}
                  style={[styles.heatmapColHeaderCell, { width: cellW }]}
                >
                  <Text style={styles.heatmapColHeaderText} numberOfLines={2}>
                    {colLbl}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          {/* Data Rows */}
          {spec.rowLabels.map((rowLbl, rIdx) => {
            const rowVals = spec.values[rIdx] ?? [];
            return (
              <View key={`hr_${rIdx}`} style={styles.heatmapRow}>
                <View style={[styles.heatmapRowLabelCell, { width: rowLabelW, height: cellH }]}>
                  <Text style={styles.heatmapRowLabelText} numberOfLines={2}>
                    {rowLbl}
                  </Text>
                </View>

                <View style={[styles.heatmapCellsRow, { gap: cellGap }]}>
                  {spec.colLabels.map((_, cIdx) => {
                    const val = rowVals[cIdx] ?? 0;
                    const norm =
                      maxVal > minVal ? (val - minVal) / (maxVal - minVal) : 0.5;
                    const vis = getCellVisual(norm, rIdx, cIdx);
                    const isHighlighted =
                      spec.highlightCell?.row === rIdx &&
                      spec.highlightCell?.col === cIdx;
                    const isSelected =
                      selectedCell?.row === rIdx && selectedCell?.col === cIdx;

                    return (
                      <Pressable
                        key={`hc_${rIdx}_${cIdx}`}
                        onPress={() => {
                          haptics.tick();
                          setSelectedCell({ row: rIdx, col: cIdx });
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`${rowLbl} by ${spec.colLabels[cIdx]}: ${formatMatrixNumber(val, spec.unit)}`}
                        style={[
                          styles.heatmapTile,
                          {
                            width: cellW,
                            height: cellH,
                            backgroundColor: vis.bg,
                            borderColor: isSelected ? '#FFFFFF' : vis.border,
                            borderWidth: isSelected ? 2 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.heatmapTileValue,
                            expanded && styles.heatmapTileValueExpanded,
                            { color: vis.ink },
                          ]}
                          numberOfLines={1}
                        >
                          {formatMatrixNumber(val, spec.unit)}
                        </Text>

                        {isHighlighted ? (
                          <>
                            <PulsingHeatmapSpotlight />
                            <View style={styles.heatmapSpotlightDot} />
                          </>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Tappable Cell Telemetry Inspector Drawer */}
      {selectedInfo ? (
        <View style={styles.heatmapInspector}>
          <View style={styles.heatmapInspectorTop}>
            <View style={styles.heatmapInspectorCoords}>
              <View
                style={[
                  styles.heatmapInspectorSwatch,
                  { backgroundColor: selectedInfo.visual.bg },
                ]}
              />
              <Text style={styles.heatmapInspectorPair} numberOfLines={1}>
                {selectedInfo.rowLabel}{' '}
                <Text style={{ color: '#06E5C3' }}>×</Text>{' '}
                {selectedInfo.colLabel}
              </Text>
            </View>

            <View style={styles.heatmapInspectorMetrics}>
              <View style={styles.heatmapInspectorValPill}>
                <Text style={styles.heatmapInspectorValText}>
                  {formatMatrixNumber(selectedInfo.val, spec.unit)}
                </Text>
              </View>
              <View style={styles.heatmapInspectorPctPill}>
                <Text style={styles.heatmapInspectorPctText}>
                  {selectedInfo.pctOfRange}% intensity
                </Text>
              </View>
            </View>
          </View>

          <View
            style={[
              styles.heatmapInspectorNoteBox,
              selectedInfo.isHighlight && styles.heatmapInspectorNoteHighlight,
            ]}
          >
            {selectedInfo.isHighlight ? (
              <Text style={styles.heatmapSpotlightKicker}>SPOTLIGHT DIAGNOSTIC</Text>
            ) : null}
            <Text style={styles.heatmapInspectorNoteText}>{selectedInfo.note}</Text>
          </View>
        </View>
      ) : (
        <View style={styles.traceHintBar}>
          <Crosshair size={12} color="#06E5C3" />
          <Text style={styles.traceHintText}>
            Tap any matrix cell to inspect value & diagnostic note
          </Text>
        </View>
      )}

      {/* Optional Callout Banner */}
      {spec.callout ? (
        <View style={styles.traceCalloutBar}>
          <AlertTriangle size={14} color="#FB7185" />
          <RichText
            style={styles.traceCalloutText}
            boldColor="#FFE4E6"
            codeColor="#7DD3FC"
          >
            {spec.callout}
          </RichText>
        </View>
      ) : null}
    </View>
  );
}

/* ============================================================================
 * 8. Comparison-Table Renderer (Side-by-Side Structured Knowledge Matrix)
 * ========================================================================== */

const COMPARE_COL_ACCENTS = ['#06E5C3', '#A78BFA', '#FBBF24'] as const;

function ComparisonTableView({
  spec,
  expanded,
  onExpand,
}: {
  spec: ComparisonTableSpec;
  expanded: boolean;
  onExpand?: () => void;
}) {
  const { colors, isDark } = useTheme();
  const [selectedRow, setSelectedRow] = useState<number | null>(null);
  const darkSurface = expanded || isDark;

  return (
    <View
      style={[
        styles.diagramCard,
        {
          backgroundColor: expanded ? '#0A0F1A' : colors.surface,
          borderColor: expanded ? '#1E293B' : colors.border,
        },
      ]}
    >
      {/* Header */}
      <View
        style={[
          styles.diagramHeader,
          { borderBottomColor: expanded ? '#1E293B' : colors.borderSubtle },
        ]}
      >
        <View style={styles.diagramTitleRow}>
          <LayoutGrid size={13} color="#06E5C3" />
          <Text
            style={[styles.diagramTitle, { color: darkSurface ? '#F8FAFC' : colors.text }]}
            numberOfLines={1}
          >
            {spec.title}
          </Text>
        </View>
        {onExpand ? (
          <Pressable
            onPress={onExpand}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Expand comparison table"
            style={[
              styles.expandPill,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              },
            ]}
          >
            <Maximize2 size={11} color={colors.textSecondary} />
            <Text style={[styles.expandPillText, { color: colors.textSecondary }]}>Expand</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Column Headers */}
      <View
        style={[
          styles.cmpHeaderRow,
          {
            backgroundColor: darkSurface ? '#0D1424' : colors.surfaceMuted,
            borderBottomColor: darkSurface ? '#1E293B' : colors.borderSubtle,
          },
        ]}
      >
        <View style={styles.cmpAspectCol}>
          <Text style={[styles.cmpCornerLabel, { color: darkSurface ? '#64748B' : colors.textMuted }]}>
            ASPECT
          </Text>
        </View>
        {spec.columns.map((col, cIdx) => {
          const accent = COMPARE_COL_ACCENTS[cIdx % COMPARE_COL_ACCENTS.length]!;
          return (
            <View key={`col_${cIdx}`} style={styles.cmpValueCol}>
              <Text
                style={[styles.cmpColHeaderText, { color: accent }]}
                numberOfLines={expanded ? 2 : 1}
              >
                {col}
              </Text>
            </View>
          );
        })}
      </View>

      {/* Rows */}
      <View style={styles.cmpBody}>
        {spec.rows.map((row, rIdx) => {
          const isPicked = selectedRow === rIdx || Boolean(row.highlight && selectedRow === null);
          return (
            <Pressable
              key={`row_${rIdx}`}
              onPress={() => {
                haptics.tick();
                setSelectedRow((prev) => (prev === rIdx ? null : rIdx));
              }}
              style={[
                styles.cmpDataRow,
                {
                  borderBottomColor: darkSurface ? 'rgba(30, 41, 59, 0.7)' : colors.borderSubtle,
                  backgroundColor: isPicked
                    ? darkSurface
                      ? 'rgba(6, 229, 195, 0.08)'
                      : 'rgba(0, 168, 143, 0.07)'
                    : 'transparent',
                },
                rIdx === spec.rows.length - 1 && { borderBottomWidth: 0 },
              ]}
            >
              <View style={styles.cmpAspectCol}>
                <Text
                  style={[
                    styles.cmpAspectText,
                    { color: isPicked ? '#5EEAD4' : darkSurface ? '#94A3B8' : colors.textSecondary },
                  ]}
                  numberOfLines={expanded ? 3 : 2}
                >
                  {row.aspect}
                </Text>
              </View>
              {spec.columns.map((_, cIdx) => (
                <View key={`cell_${rIdx}_${cIdx}`} style={styles.cmpValueCol}>
                  <RichText
                    style={[
                      styles.cmpCellText,
                      expanded && styles.cmpCellTextExpanded,
                      { color: darkSurface ? '#E2E8F0' : colors.text },
                    ]}
                    numberOfLines={expanded ? undefined : 2}
                  >
                    {row.values[cIdx] ?? '-'}
                  </RichText>
                </View>
              ))}
            </Pressable>
          );
        })}
      </View>

      {spec.callout ? (
        <View
          style={[
            styles.annotationBar,
            {
              backgroundColor: darkSurface ? 'rgba(6, 229, 195, 0.08)' : colors.surfaceMuted,
              borderTopColor: darkSurface ? 'rgba(6, 229, 195, 0.25)' : colors.borderSubtle,
            },
          ]}
        >
          <Sparkles size={13} color="#06E5C3" />
          <RichText style={[styles.annotationText, { color: darkSurface ? '#CBD5E1' : colors.textSecondary }]}>
            {spec.callout}
          </RichText>
        </View>
      ) : null}
    </View>
  );
}

/* ============================================================================
 * 9. Worked-Example Renderer (Formula + Given + Step-by-Step Math -> Result)
 * ========================================================================== */

function looksLikeCodeExpression(expr: string): boolean {
  return /\n|def |async |await |import |from |return |print\(|@app|try:|except |\.iloc|\.loc|# /.test(
    expr
  );
}

function WorkedExampleView({
  spec,
  expanded,
  onExpand,
}: {
  spec: WorkedExampleSpec;
  expanded: boolean;
  onExpand?: () => void;
}) {
  const { colors, isDark } = useTheme();
  const darkSurface = expanded || isDark;

  return (
    <View
      style={[
        styles.diagramCard,
        {
          backgroundColor: expanded ? '#0A0F1A' : colors.surface,
          borderColor: expanded ? '#1E293B' : colors.border,
        },
      ]}
    >
      {/* Header */}
      <View
        style={[
          styles.diagramHeader,
          { borderBottomColor: expanded ? '#1E293B' : colors.borderSubtle },
        ]}
      >
        <View style={styles.diagramTitleRow}>
          <Zap size={13} color="#38BDF8" />
          <Text
            style={[styles.diagramTitle, { color: darkSurface ? '#F8FAFC' : colors.text }]}
            numberOfLines={1}
          >
            {spec.title}
          </Text>
        </View>
        {onExpand ? (
          <Pressable
            onPress={onExpand}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Expand worked example"
            style={[
              styles.expandPill,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
          >
            <Maximize2 size={11} color={colors.textSecondary} />
            <Text style={[styles.expandPillText, { color: colors.textSecondary }]}>Expand</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={[styles.workedBody, expanded && styles.workedBodyExpanded]}>
        {/* Textbook Typeset Formula Banner */}
        {spec.formula ? (
          <View
            style={[
              styles.workedFormulaBox,
              {
                backgroundColor: darkSurface ? '#0D1528' : '#EFF6FF',
                borderColor: darkSurface ? 'rgba(56, 189, 248, 0.35)' : 'rgba(2, 132, 199, 0.28)',
              },
            ]}
          >
            {looksLikeCodeExpression(spec.formula) ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <Text
                  style={[
                    styles.workedFormulaText,
                    { color: darkSurface ? '#7DD3FC' : '#0369A1', fontSize: 12.5 },
                  ]}
                  numberOfLines={1}
                >
                  {spec.formula}
                </Text>
              </ScrollView>
            ) : (
              <MathEquation
                expression={spec.formula}
                size={expanded ? 17 : 15}
                color={darkSurface ? '#F8FAFC' : '#0F172A'}
                accentColor={darkSurface ? '#7DD3FC' : '#0369A1'}
              />
            )}
          </View>
        ) : null}

        {/* Given Inputs */}
        <View style={styles.workedGivenRow}>
          <Text style={styles.workedGivenTag}>GIVEN</Text>
          <RichText
            style={[styles.workedGivenText, { color: darkSurface ? '#CBD5E1' : colors.textSecondary }]}
            numberOfLines={expanded ? undefined : 2}
          >
            {spec.given}
          </RichText>
        </View>

        {/* Concrete Calculation Steps */}
        <View style={styles.workedStepsList}>
          {spec.steps.map((step, idx) => (
            <View
              key={`ws_${idx}`}
              style={[
                styles.workedStepRow,
                {
                  backgroundColor: step.highlight
                    ? darkSurface
                      ? 'rgba(139, 92, 246, 0.14)'
                      : 'rgba(124, 58, 237, 0.08)'
                    : darkSurface
                      ? '#101829'
                      : colors.surfaceMuted,
                  borderColor: step.highlight
                    ? 'rgba(139, 92, 246, 0.45)'
                    : darkSurface
                      ? '#1E293B'
                      : colors.borderSubtle,
                },
              ]}
            >
              <Text style={styles.workedStepIdx}>{idx + 1}</Text>
              <View style={styles.workedStepContent}>
                <Text style={[styles.workedStepLabel, { color: darkSurface ? '#94A3B8' : colors.textMuted }]}>
                  {step.label}
                </Text>
                {looksLikeCodeExpression(step.expression) ? (
                  step.expression.includes('\n') ? (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      <Text
                        style={[
                          styles.workedStepExpr,
                          {
                            color: step.highlight ? '#C4B5FD' : darkSurface ? '#F8FAFC' : colors.text,
                            fontSize: 11.5,
                            lineHeight: 17,
                          },
                        ]}
                      >
                        {step.expression}
                      </Text>
                    </ScrollView>
                  ) : (
                    <Text
                      style={[
                        styles.workedStepExpr,
                        {
                          color: step.highlight ? '#C4B5FD' : darkSurface ? '#F8FAFC' : colors.text,
                          fontSize: 12,
                          lineHeight: 17.5,
                        },
                      ]}
                      numberOfLines={expanded ? undefined : 3}
                    >
                      {step.expression}
                    </Text>
                  )
                ) : (
                  <MathEquation
                    expression={step.expression}
                    size={expanded ? 14.5 : 13}
                    align="left"
                    color={step.highlight ? '#E9D5FF' : darkSurface ? '#F8FAFC' : colors.text}
                    accentColor={step.highlight ? '#C4B5FD' : '#7DD3FC'}
                  />
                )}
              </View>
            </View>
          ))}
        </View>
      </View>

      {/* Final Tangible Result */}
      <View
        style={[
          styles.workedResultBar,
          {
            backgroundColor: darkSurface ? 'rgba(16, 185, 129, 0.13)' : 'rgba(5, 150, 105, 0.10)',
            borderTopColor: 'rgba(16, 185, 129, 0.35)',
          },
        ]}
      >
        <Text style={styles.workedResultTag}>RESULT</Text>
        <RichText style={[styles.workedResultText, { color: darkSurface ? '#6EE7B7' : '#065F46' }]}>
          {spec.result}
        </RichText>
      </View>
    </View>
  );
}

/* ============================================================================
 * Public Declarative Entry Component + True Full-Screen Obsidian Modal
 * ========================================================================== */

function getModalKicker(kind: DiagramSpec['kind']): string {
  switch (kind) {
    case 'architecture-graph':
      return 'ARCHITECTURE BLUEPRINT';
    case 'pipeline-flow':
      return 'PIPELINE INSPECTOR';
    case 'metric-chart':
      return 'METRIC TELEMETRY';
    case 'code-cloze':
      return 'CODE INSPECTOR';
    case 'trace-capture':
      return 'DISTRIBUTED TRACE PROFILER';
    case 'terminal-log':
      return 'PRODUCTION TERMINAL CAPTURE';
    case 'matrix-heatmap':
      return 'MATRIX HEATMAP INSPECTOR';
    case 'comparison-table':
      return 'SIDE-BY-SIDE COMPARISON';
    case 'worked-example':
      return 'WORKED CALCULATION';
    case 'concept-diagram':
      return 'TEXTBOOK ILLUSTRATION';
    case 'visual-scene':
      return 'VISUAL STORY SLIDE';
  }
}

export function InteractiveDiagram({
  spec,
  expanded = false,
  hideExpandButton = false,
  hideCaption = false,
  style,
  testID,
}: InteractiveDiagramProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const openExpanded = () => {
    haptics.tick();
    setIsModalOpen(true);
  };

  const closeExpanded = () => {
    haptics.tick();
    setIsModalOpen(false);
  };

  const renderDiagram = (isFull: boolean) => {
    const onExpand = !isFull && !hideExpandButton ? openExpanded : undefined;
    switch (spec.kind) {
      case 'code-cloze':
        return <CodeClozeView spec={spec} expanded={isFull} onExpand={onExpand} />;
      case 'architecture-graph':
        return <ArchitectureGraphView spec={spec} expanded={isFull} onExpand={onExpand} />;
      case 'pipeline-flow':
        return <PipelineFlowView spec={spec} expanded={isFull} onExpand={onExpand} />;
      case 'metric-chart':
        return <MetricChartView spec={spec} expanded={isFull} onExpand={onExpand} />;
      case 'trace-capture':
        return <TraceCaptureView spec={spec} expanded={isFull} onExpand={onExpand} />;
      case 'terminal-log':
        return <TerminalLogView spec={spec} expanded={isFull} onExpand={onExpand} />;
      case 'matrix-heatmap':
        return <MatrixHeatmapView spec={spec} expanded={isFull} onExpand={onExpand} />;
      case 'comparison-table':
        return <ComparisonTableView spec={spec} expanded={isFull} onExpand={onExpand} />;
      case 'worked-example':
        return <WorkedExampleView spec={spec} expanded={isFull} onExpand={onExpand} />;
      case 'concept-diagram':
        return (
          <ConceptDiagramView
            spec={spec}
            expanded={isFull}
            onExpand={onExpand}
            hideCaption={hideCaption && !isFull}
          />
        );
      case 'visual-scene':
        return <VisualSceneDiagramView spec={spec} expanded={isFull} onExpand={onExpand} />;
    }
  };

  const isArchModal = spec.kind === 'architecture-graph';

  return (
    <View style={[styles.root, style]} testID={testID}>
      {renderDiagram(expanded)}

      {/* True Full-Screen Obsidian Inspection Modal (mounted only when open) */}
      {isModalOpen ? (
        <Modal
          visible
          animationType="fade"
          presentationStyle="fullScreen"
          onRequestClose={closeExpanded}
        >
        <SafeAreaView style={styles.modalFullScreen} edges={['top', 'bottom', 'left', 'right']}>
          <View style={styles.modalHeader}>
            <View style={styles.modalTitleWrap}>
              <Text style={styles.modalKicker}>{getModalKicker(spec.kind)}</Text>
              <Text style={styles.modalTitle} numberOfLines={2}>
                {spec.title}
              </Text>
            </View>
            <Pressable
              onPress={closeExpanded}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close full-screen diagram"
              style={styles.modalCloseBtn}
            >
              <X size={20} color="#F8FAFC" />
            </Pressable>
          </View>

          {isArchModal ? (
            <View style={styles.flexOne}>{renderDiagram(true)}</View>
          ) : (
            <ScrollView
              style={styles.flexOne}
              contentContainerStyle={styles.modalScrollContent}
              showsVerticalScrollIndicator={false}
            >
              {renderDiagram(true)}
            </ScrollView>
          )}
        </SafeAreaView>
        </Modal>
      ) : null}
    </View>
  );
}

/* ============================================================================
 * Styles (Zero shadowOpacity on transparent Views — crisp Obsidian surfaces)
 * ========================================================================== */

const styles = StyleSheet.create({
  root: {
    width: '100%',
  },
  flexOne: {
    flex: 1,
  },

  /* Code-Cloze IDE Frame */
  ideFrame: {
    backgroundColor: '#070A10',
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: '#1E293B',
    overflow: 'hidden',
  },
  ideFrameExpanded: {
    borderColor: '#26344F',
  },
  ideHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#0C111C',
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    gap: 8,
  },
  ideTrafficLights: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  trafficDot: {
    width: 9,
    height: 9,
    borderRadius: 999,
  },
  ideTitle: {
    flex: 1,
    color: '#E2E8F0',
    fontSize: 12.5,
    fontWeight: '700',
    marginLeft: 4,
  },
  ideHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  langPill: {
    backgroundColor: 'rgba(6, 229, 195, 0.14)',
    borderColor: 'rgba(6, 229, 195, 0.36)',
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  langPillText: {
    color: '#2DD4BF',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  expandIconBtnDark: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#151E30',
    borderWidth: 1,
    borderColor: '#26344F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeScrollContent: {
    paddingVertical: 8,
    paddingRight: 14,
    minWidth: '100%',
  },
  codeLinesColumn: {
    minWidth: '100%',
  },
  codeLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 8,
    paddingRight: 10,
    paddingVertical: 2.5,
    minHeight: 22,
    borderLeftWidth: 2.5,
    borderLeftColor: 'transparent',
  },
  codeLineRowExpanded: {
    paddingVertical: 5,
    minHeight: 28,
  },
  codeLineBug: {
    backgroundColor: 'rgba(244, 63, 94, 0.14)',
    borderLeftColor: '#F43F5E',
  },
  codeLineBlank: {
    backgroundColor: 'rgba(6, 229, 195, 0.10)',
    borderLeftColor: '#06E5C3',
  },
  codeLineFocus: {
    backgroundColor: 'rgba(139, 92, 246, 0.14)',
    borderLeftColor: '#8B5CF6',
  },
  gutterCol: {
    width: 22,
    paddingRight: 8,
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  lineNoText: {
    fontFamily: MONO_FONT,
    fontSize: 10.5,
    color: '#475569',
    fontVariant: ['tabular-nums'],
  },
  lineNoTextExpanded: {
    fontSize: 12,
  },
  codeContentCol: {
    flexShrink: 0,
    paddingRight: 10,
  },
  codeInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'nowrap',
  },
  codeText: {
    fontFamily: MONO_FONT,
    fontSize: 11.5,
    lineHeight: 17.5,
    color: '#E2E8F0',
  },
  codeTextExpanded: {
    fontFamily: MONO_FONT,
    fontSize: 13.5,
    lineHeight: 22,
    color: '#F1F5F9',
  },
  syntaxKeyword: {
    color: '#C084FC',
    fontWeight: '700',
  },
  syntaxString: {
    color: '#34D399',
  },
  syntaxNumber: {
    color: '#FBBF24',
  },
  syntaxComment: {
    color: '#64748B',
    fontStyle: 'italic',
  },
  syntaxDecorator: {
    color: '#38BDF8',
  },
  blankInlineChip: {
    backgroundColor: 'rgba(6, 229, 195, 0.22)',
    borderColor: '#06E5C3',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 1.5,
    marginHorizontal: 3,
  },
  blankInlineChipCompact: {
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  blankInlineText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: '800',
    color: '#5EEAD4',
  },
  bugTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(244, 63, 94, 0.24)',
    borderColor: 'rgba(244, 63, 94, 0.62)',
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: 6,
  },
  bugTagText: {
    color: '#FDA4AF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  blankLineTag: {
    width: 19,
    height: 19,
    borderRadius: 999,
    backgroundColor: 'rgba(6, 229, 195, 0.22)',
    borderColor: '#06E5C3',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  blankLineTagText: {
    color: '#2DD4BF',
    fontSize: 10,
    fontWeight: '900',
  },
  codeHintStrip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    backgroundColor: '#090D16',
    borderTopWidth: 1,
    borderTopColor: '#151E30',
    alignItems: 'flex-end',
  },
  codeHintText: {
    color: '#64748B',
    fontSize: 10.5,
    fontWeight: '600',
  },
  blanksFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: '#0C111C',
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  blankLegendPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(6, 229, 195, 0.10)',
    borderColor: 'rgba(6, 229, 195, 0.34)',
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
  },
  blankLegendIndex: {
    color: '#06E5C3',
    fontSize: 10,
    fontWeight: '800',
  },
  blankLegendLabel: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '600',
  },

  /* Shared Diagram Card Chrome */
  diagramCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  diagramHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  diagramTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  diagramTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
  },
  expandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  expandPillText: {
    fontSize: 11,
    fontWeight: '700',
  },

  /* Architecture Graph — Inline Scrollable Blueprint */
  graphCanvasOuter: {
    overflow: 'hidden',
  },
  graphInlineScrollContent: {
    minWidth: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  blueprintHintFooter: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 12,
    backgroundColor: '#0A0F1B',
    borderTopWidth: 1,
    borderTopColor: '#162033',
  },
  blueprintHintPill: {
    paddingHorizontal: 11,
    paddingVertical: 3.5,
    borderRadius: RADII.pill,
    backgroundColor: '#121B2E',
    borderWidth: 1,
    borderColor: '#233250',
  },
  blueprintHintPillText: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },

  /* Architecture Graph — Expanded Full-Screen Blueprint Studio */
  archExpandedRoot: {
    flex: 1,
    backgroundColor: '#060910',
  },
  zoomToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#0B101C',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#1A2438',
    gap: 8,
  },
  zoomHintGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  zoomLiveDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
    backgroundColor: '#06E5C3',
  },
  zoomHintLabel: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontWeight: '600',
  },
  zoomControlsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#111829',
    borderWidth: 1,
    borderColor: '#233250',
    borderRadius: RADII.pill,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  zoomIconBtn: {
    width: 26,
    height: 26,
    borderRadius: 999,
    backgroundColor: '#192338',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomPresetBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  zoomPresetBtnActive: {
    backgroundColor: 'rgba(6, 229, 195, 0.18)',
  },
  zoomPresetText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
  },
  zoomPresetTextActive: {
    color: '#2DD4BF',
  },
  zoomPercentBadge: {
    paddingLeft: 4,
    paddingRight: 4,
  },
  zoomPercentText: {
    fontFamily: MONO_FONT,
    color: '#CBD5E1',
    fontSize: 10.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  archExpandedCanvasBox: {
    flex: 1,
    backgroundColor: '#060910',
  },
  archExpandedVContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  archExpandedHContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
  },

  /* Connections & Flow Readable Strip */
  connectionsSection: {
    backgroundColor: '#090E18',
    borderTopWidth: 1,
    borderTopColor: '#1B263B',
    paddingTop: 8,
    paddingBottom: 6,
    maxHeight: 146,
  },
  connectionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    marginBottom: 6,
  },
  connectionsHeading: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  connectionsCount: {
    fontFamily: MONO_FONT,
    color: '#06E5C3',
    fontSize: 10,
    fontWeight: '800',
    marginLeft: 2,
  },
  connectionsScroll: {
    maxHeight: 112,
  },
  connectionsList: {
    paddingHorizontal: 14,
    paddingBottom: 4,
    gap: 6,
  },
  connectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0E1525',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  connectionDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
    flexShrink: 0,
  },
  connectionNodesText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: '#CBD5E1',
  },
  connectionNodeStrong: {
    color: '#F8FAFC',
    fontWeight: '700',
  },
  connectionEdgeLabel: {
    color: '#94A3B8',
    fontWeight: '600',
  },

  /* Telemetry Inspector Bar */
  telemetryStrip: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderTopWidth: 1,
    gap: 9,
  },
  telemetryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  telemetryTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
  },
  telemetryNameStack: {
    flex: 1,
    gap: 2,
  },
  telemetryNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexWrap: 'wrap',
  },
  telemetryNodeName: {
    fontSize: 13.5,
    fontWeight: '800',
    flexShrink: 1,
  },
  telemetryNodeSub: {
    fontSize: 11,
    fontWeight: '500',
  },
  telemetryStatusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  telemetryStatusText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  telemetryCloseBtn: {
    width: 26,
    height: 26,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  telemetryChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  telemetryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 5.5,
    borderRadius: 9,
    borderWidth: 1,
  },
  telemetryKey: {
    fontSize: 11,
    fontWeight: '600',
  },
  telemetryVal: {
    fontFamily: MONO_FONT,
    fontSize: 11.5,
    fontWeight: '800',
  },
  telemetryEmpty: {
    fontSize: 12,
    fontWeight: '500',
  },
  telemetryHintBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderTopWidth: 1,
  },
  telemetryHintText: {
    fontSize: 11.5,
    fontWeight: '600',
  },

  /* Pipeline Flow — Compact Viewport-Safe Vertical Connected Stage Cards */
  pipelineVerticalStack: {
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  pipelineVerticalStackExpanded: {
    paddingHorizontal: 16,
    paddingVertical: 18,
  },
  pipelineVerticalItem: {
    width: '100%',
  },
  pipelineFullCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderRadius: RADII.sm,
    borderWidth: 1.25,
    paddingHorizontal: 10,
    paddingVertical: 6.5,
  },
  pipelineFullCardExpanded: {
    alignItems: 'flex-start',
    borderRadius: RADII.md,
    paddingHorizontal: 15,
    paddingVertical: 14,
    gap: 13,
  },
  stageIndexCircle: {
    width: 24,
    height: 24,
    borderRadius: 999,
    borderWidth: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  stageIndexText: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  stageBodyCol: {
    flex: 1,
    gap: 1.5,
  },
  stageHeaderLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 5,
  },
  stageLabelFull: {
    flexShrink: 1,
    fontSize: 12.5,
    fontWeight: '800',
    lineHeight: 16,
  },
  stageLabelFullExpanded: {
    fontSize: 15,
    lineHeight: 21,
  },
  stageDetailFull: {
    fontSize: 11.5,
    lineHeight: 15,
    fontWeight: '500',
  },
  stageDetailFullExpanded: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  stageStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  stageStatusText: {
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  pipelineConnectorRow: {
    alignItems: 'flex-start',
    paddingLeft: 20,
    height: 15,
    justifyContent: 'center',
  },
  pipelineConnectorRail: {
    width: 18,
    height: 15,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  pipelineConnectorStem: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1.8,
    borderRadius: 2,
  },
  pipelineConnectorPulseDot: {
    position: 'absolute',
    top: 1,
    width: 4,
    height: 4,
    borderRadius: 999,
  },
  pipelineConnectorArrowBadge: {
    width: 15,
    height: 15,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  annotationBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderTopWidth: 1,
  },
  annotationText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '600',
  },

  /* Metric Chart */
  chartLegendWrap: {
    paddingHorizontal: 11,
    paddingTop: 7,
    gap: 4,
  },
  chartScrubWrap: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderTopWidth: 1,
    gap: 5,
  },
  chartScrubRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    justifyContent: 'center',
  },
  chartScrubPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  chartScrubPillText: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: '700',
  },
  chartScrubReadout: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },
  chartScrubMetric: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  chartScrubMetricText: {
    fontSize: 11,
    fontWeight: '600',
  },
  chartLegendPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 7,
  },
  chartLegendPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  chartLegendDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  chartLegendText: {
    fontSize: 11,
    fontWeight: '700',
  },
  chartAnomalyLegendPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(244, 63, 94, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.45)',
  },
  chartAnomalyLegendDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
    backgroundColor: '#F43F5E',
  },
  chartAnomalyLegendText: {
    color: '#FDA4AF',
    fontSize: 10.5,
    fontWeight: '800',
  },
  chartAxisDescriptor: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  chartSvgWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  anomalyChipsStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    paddingHorizontal: 12,
    paddingBottom: 10,
  },
  anomalyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#190E16',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.42)',
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 4.5,
  },
  anomalyChipText: {
    color: '#FECDD3',
    fontSize: 11,
    fontWeight: '600',
  },
  anomalyChipVal: {
    fontFamily: MONO_FONT,
    color: '#FB7185',
    fontWeight: '800',
  },
  calloutBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  calloutText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '700',
  },

  /* True Full-Screen Obsidian Inspection Modal */
  modalFullScreen: {
    flex: 1,
    backgroundColor: '#060913',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 12,
    backgroundColor: '#060913',
  },
  modalTitleWrap: {
    flex: 1,
    gap: 3,
  },
  modalKicker: {
    fontFamily: FONTS.monoBold,
    color: '#06E5C3',
    fontSize: 10,
    letterSpacing: 1.25,
  },
  modalTitle: {
    fontFamily: FONTS.heading,
    color: '#F8FAFC',
    fontSize: 16.5,
    lineHeight: 22,
  },
  modalCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: 999,
    backgroundColor: '#151F36',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalScrollContent: {
    paddingHorizontal: 14,
    paddingBottom: 36,
    paddingTop: 8,
  },

  /* ==========================================================================
   * 5. Trace-Capture Flamegraph & Waterfall Styles
   * ======================================================================== */
  traceFrame: {
    backgroundColor: '#060913',
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.18)',
    overflow: 'hidden',
  },
  traceFrameExpanded: {
    borderColor: 'rgba(148, 163, 184, 0.26)',
  },
  traceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#0C1222',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.14)',
    gap: 8,
  },
  traceHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  traceFlameIconBox: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: 'rgba(244, 63, 94, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  traceIdentityCol: {
    flex: 1,
    gap: 2,
  },
  traceServiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  traceServiceName: {
    fontFamily: FONTS.heading,
    color: '#F8FAFC',
    fontSize: 13,
    flexShrink: 1,
  },
  traceIdPill: {
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderColor: 'rgba(56, 189, 248, 0.34)',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
  },
  traceIdText: {
    fontFamily: FONTS.mono,
    color: '#7DD3FC',
    fontSize: 9.5,
  },
  traceTitleSub: {
    fontFamily: FONTS.bodyMedium,
    color: '#A5B4CF',
    fontSize: 11,
  },
  traceHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  traceDurationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(6, 229, 195, 0.12)',
    borderColor: 'rgba(6, 229, 195, 0.42)',
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
  },
  traceDurationText: {
    fontFamily: FONTS.monoBold,
    color: '#5EEAD4',
    fontSize: 10.5,
    fontVariant: ['tabular-nums'],
  },
  traceRulerWrap: {
    backgroundColor: '#090F1E',
    paddingHorizontal: 14,
    paddingTop: 7,
    paddingBottom: 5,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.12)',
  },
  traceRulerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  traceRulerText: {
    fontFamily: FONTS.mono,
    color: '#64748B',
    fontSize: 9.5,
    fontVariant: ['tabular-nums'],
  },
  traceRulerTextLeft: {
    textAlign: 'left',
  },
  traceRulerTextRight: {
    textAlign: 'right',
  },
  traceRulerTickMarks: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 3,
  },
  traceRulerTickPip: {
    width: 1,
    height: 4,
    backgroundColor: 'rgba(148, 163, 184, 0.36)',
  },
  traceWaterfallBody: {
    position: 'relative',
    paddingHorizontal: 14,
    paddingVertical: 7,
    gap: 4,
    backgroundColor: '#060913',
  },
  traceCompareBar: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#0A1020',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.14)',
  },
  traceCompareBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
  },
  traceCompareBtnBadActive: {
    backgroundColor: 'rgba(244, 63, 94, 0.18)',
    borderColor: 'rgba(244, 63, 94, 0.58)',
  },
  traceCompareBtnGoodActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.18)',
    borderColor: 'rgba(16, 185, 129, 0.58)',
  },
  traceCompareBtnText: {
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    color: '#94A3B8',
  },
  traceSnippetBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.12)',
    borderLeftWidth: 3,
  },
  traceSnippetBad: {
    backgroundColor: 'rgba(244, 63, 94, 0.08)',
    borderLeftColor: '#FB7185',
  },
  traceSnippetGood: {
    backgroundColor: 'rgba(16, 185, 129, 0.09)',
    borderLeftColor: '#34D399',
  },
  traceSnippetTag: {
    fontFamily: FONTS.monoBold,
    fontSize: 9,
    letterSpacing: 0.6,
  },
  traceSnippetCode: {
    flex: 1,
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    lineHeight: 14.5,
    color: '#E2E8F0',
  },
  traceGuidesLayer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 14,
    right: 14,
  },
  traceSpanRow: {
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingHorizontal: 6,
    paddingVertical: 5,
    gap: 5,
  },
  traceSpanRowExpanded: {
    paddingHorizontal: 8,
    paddingVertical: 7,
    gap: 6,
  },
  traceSpanMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  traceSpanLabelGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  traceTreeElbow: {
    fontFamily: FONTS.mono,
    color: '#475569',
    fontSize: 11,
  },
  traceStatusDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 999,
    flexShrink: 0,
  },
  traceSpanLabel: {
    fontFamily: FONTS.bodySemiBold,
    color: '#E2E8F0',
    fontSize: 11.5,
    flexShrink: 1,
  },
  traceSpanLabelExpanded: {
    fontSize: 13,
  },
  traceSpanSvcPill: {
    backgroundColor: '#111A2E',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
    flexShrink: 0,
  },
  traceSpanSvcText: {
    fontFamily: FONTS.mono,
    color: '#94A3B8',
    fontSize: 9,
  },
  traceSpanDuration: {
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  traceBarLane: {
    width: '100%',
    backgroundColor: 'rgba(148, 163, 184, 0.06)',
    borderRadius: 5,
    position: 'relative',
    overflow: 'hidden',
  },
  traceBarBox: {
    position: 'absolute',
    top: 0,
    borderRadius: 4,
    overflow: 'hidden',
  },
  traceBarSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1.5,
    backgroundColor: 'rgba(255, 255, 255, 0.30)',
  },
  traceDrawer: {
    backgroundColor: '#0C1324',
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.18)',
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 9,
  },
  traceDrawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  traceDrawerTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  traceDrawerTitle: {
    fontFamily: FONTS.heading,
    color: '#F8FAFC',
    fontSize: 13,
    flexShrink: 1,
  },
  traceDrawerStatusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  traceDrawerStatusText: {
    fontFamily: FONTS.monoBold,
    fontSize: 9,
    letterSpacing: 0.5,
  },
  traceDrawerCloseBtn: {
    width: 24,
    height: 24,
    borderRadius: 999,
    backgroundColor: '#151F36',
    alignItems: 'center',
    justifyContent: 'center',
  },
  traceDrawerChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  traceDrawerChip: {
    backgroundColor: '#070B16',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  traceDrawerChipKey: {
    fontFamily: FONTS.mono,
    color: '#64748B',
    fontSize: 9.5,
    letterSpacing: 0.4,
  },
  traceDrawerChipVal: {
    fontFamily: FONTS.monoBold,
    color: '#E2E8F0',
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  traceDrawerDetailBox: {
    backgroundColor: '#080E1C',
    borderLeftWidth: 2.5,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  traceDrawerDetailText: {
    fontFamily: FONTS.bodyMedium,
    color: '#CBD5E1',
    fontSize: 12,
    lineHeight: 17.5,
  },
  traceHintBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8.5,
    paddingHorizontal: 12,
    backgroundColor: '#0A101E',
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.12)',
  },
  traceHintText: {
    fontFamily: FONTS.bodyMedium,
    color: '#94A3B8',
    fontSize: 11,
  },
  traceCalloutBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 13,
    paddingVertical: 10,
    backgroundColor: 'rgba(244, 63, 94, 0.13)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(244, 63, 94, 0.36)',
  },
  traceCalloutText: {
    flex: 1,
    fontFamily: FONTS.bodySemiBold,
    color: '#FECDD3',
    fontSize: 12,
    lineHeight: 18,
  },

  /* ==========================================================================
   * 6. Terminal-Log Screen Capture Styles
   * ======================================================================== */
  termFrame: {
    backgroundColor: '#050811',
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.18)',
    overflow: 'hidden',
  },
  termFrameExpanded: {
    borderColor: 'rgba(148, 163, 184, 0.28)',
  },
  termTopChrome: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9.5,
    backgroundColor: '#0C1222',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.14)',
    gap: 8,
  },
  termTitleGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 3,
  },
  termTitle: {
    flex: 1,
    fontFamily: FONTS.heading,
    color: '#E2E8F0',
    fontSize: 12.5,
  },
  termEnvPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    maxWidth: 138,
  },
  termEnvPillProd: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderColor: 'rgba(245, 158, 11, 0.42)',
  },
  termEnvPillDefault: {
    backgroundColor: 'rgba(6, 229, 195, 0.12)',
    borderColor: 'rgba(6, 229, 195, 0.36)',
  },
  termEnvDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 999,
  },
  termEnvText: {
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
  },
  termCommandBar: {
    backgroundColor: '#080D1B',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.12)',
    paddingVertical: 8,
  },
  termCommandScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
  },
  termPromptGlyph: {
    fontFamily: FONTS.monoBold,
    color: '#06E5C3',
    fontSize: 12.5,
  },
  termCommandText: {
    fontFamily: FONTS.monoBold,
    color: '#F8FAFC',
    fontSize: 11.5,
  },
  termCommandTextExpanded: {
    fontSize: 13,
  },
  termScrollContent: {
    paddingVertical: 10,
    paddingRight: 16,
    minWidth: '100%',
  },
  termLinesColumn: {
    minWidth: '100%',
  },
  termLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    minHeight: 25,
    borderLeftWidth: 3,
    gap: 8,
  },
  termLineRowExpanded: {
    paddingVertical: 5.5,
    minHeight: 30,
  },
  termTsText: {
    fontFamily: FONTS.mono,
    color: '#64748B',
    fontSize: 10.5,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  termTsTextExpanded: {
    fontSize: 11.5,
  },
  termLevelTag: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    flexShrink: 0,
  },
  termLevelTagText: {
    fontFamily: FONTS.monoBold,
    fontSize: 8.5,
    letterSpacing: 0.4,
  },
  termBodyCol: {
    flexShrink: 0,
  },
  termText: {
    fontSize: 11.5,
    lineHeight: 18,
  },
  termTextExpanded: {
    fontSize: 13,
    lineHeight: 21,
  },
  termCalloutBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  termCalloutBarError: {
    backgroundColor: 'rgba(244, 63, 94, 0.14)',
    borderTopColor: 'rgba(244, 63, 94, 0.38)',
  },
  termCalloutBarWarn: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderTopColor: 'rgba(245, 158, 11, 0.36)',
  },
  termCalloutText: {
    flex: 1,
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
    lineHeight: 18,
  },

  /* ==========================================================================
   * 7. Matrix-Heatmap 2D Numeric Graphic Styles
   * ======================================================================== */
  heatmapFrame: {
    backgroundColor: '#060913',
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.18)',
    overflow: 'hidden',
  },
  heatmapFrameExpanded: {
    borderColor: 'rgba(148, 163, 184, 0.28)',
  },
  heatmapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#0C1222',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.14)',
    gap: 8,
  },
  heatmapTitle: {
    flex: 1,
    fontFamily: FONTS.heading,
    color: '#F8FAFC',
    fontSize: 13,
  },
  heatmapMetaStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#090F1E',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.10)',
  },
  heatmapAxisMeta: {
    fontFamily: FONTS.bodyMedium,
    color: '#A5B4CF',
    fontSize: 11,
    flexShrink: 1,
  },
  heatmapScaleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heatmapScaleLabel: {
    fontFamily: FONTS.mono,
    color: '#94A3B8',
    fontSize: 9.5,
    fontVariant: ['tabular-nums'],
  },
  heatmapScaleBar: {
    width: 68,
    height: 7,
    borderRadius: 999,
  },
  heatmapGridScroll: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    minWidth: '100%',
  },
  heatmapGridTable: {
    gap: 5,
  },
  heatmapXAxisHeader: {
    alignItems: 'center',
    marginBottom: 2,
  },
  heatmapAxisKicker: {
    fontFamily: FONTS.monoBold,
    color: '#64748B',
    fontSize: 9,
    letterSpacing: 1,
  },
  heatmapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heatmapCornerCell: {
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    paddingRight: 4,
  },
  heatmapCornerText: {
    fontFamily: FONTS.monoBold,
    color: '#64748B',
    fontSize: 9,
    textTransform: 'uppercase',
  },
  heatmapCellsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  heatmapColHeaderCell: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 2,
  },
  heatmapColHeaderText: {
    fontFamily: FONTS.monoBold,
    color: '#A5B4CF',
    fontSize: 10,
    textAlign: 'center',
  },
  heatmapRowLabelCell: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingRight: 4,
  },
  heatmapRowLabelText: {
    fontFamily: FONTS.bodySemiBold,
    color: '#CBD5E1',
    fontSize: 11,
    textAlign: 'right',
  },
  heatmapTile: {
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    position: 'relative',
  },
  heatmapTileValue: {
    fontFamily: FONTS.monoBold,
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  heatmapTileValueExpanded: {
    fontSize: 13,
  },
  heatmapSpotlightRing: {
    position: 'absolute',
    top: -3,
    left: -3,
    right: -3,
    bottom: -3,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#FDE047',
  },
  heatmapSpotlightDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 6,
    height: 6,
    borderRadius: 999,
    backgroundColor: '#FDE047',
  },
  heatmapInspector: {
    backgroundColor: '#0C1324',
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.16)',
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 8,
  },
  heatmapInspectorTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  heatmapInspectorCoords: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 1,
  },
  heatmapInspectorSwatch: {
    width: 12,
    height: 12,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  heatmapInspectorPair: {
    fontFamily: FONTS.heading,
    color: '#F8FAFC',
    fontSize: 12.5,
    flexShrink: 1,
  },
  heatmapInspectorMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heatmapInspectorValPill: {
    backgroundColor: 'rgba(6, 229, 195, 0.14)',
    borderColor: 'rgba(6, 229, 195, 0.42)',
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
  },
  heatmapInspectorValText: {
    fontFamily: FONTS.monoBold,
    color: '#5EEAD4',
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  heatmapInspectorPctPill: {
    backgroundColor: '#151F36',
    borderColor: 'rgba(148, 163, 184, 0.22)',
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
  },
  heatmapInspectorPctText: {
    fontFamily: FONTS.mono,
    color: '#CBD5E1',
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
  heatmapInspectorNoteBox: {
    backgroundColor: '#070C19',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 7.5,
    gap: 3,
  },
  heatmapInspectorNoteHighlight: {
    borderColor: 'rgba(253, 224, 71, 0.48)',
    backgroundColor: 'rgba(250, 204, 21, 0.08)',
  },
  heatmapSpotlightKicker: {
    fontFamily: FONTS.monoBold,
    color: '#FDE047',
    fontSize: 9,
    letterSpacing: 0.9,
  },
  heatmapInspectorNoteText: {
    fontFamily: FONTS.bodyMedium,
    color: '#E2E8F0',
    fontSize: 12,
    lineHeight: 17.5,
  },

  /* Comparison Table */
  cmpHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderBottomWidth: 1,
    gap: 8,
  },
  cmpCornerLabel: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  cmpAspectCol: {
    width: '27%',
    paddingRight: 4,
  },
  cmpValueCol: {
    flex: 1,
  },
  cmpColHeaderText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    fontWeight: '800',
  },
  cmpBody: {
    width: '100%',
  },
  cmpDataRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6.5,
    borderBottomWidth: 1,
    gap: 8,
  },
  cmpAspectText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '700',
  },
  cmpCellText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 11.5,
    lineHeight: 15.5,
  },
  cmpCellTextExpanded: {
    fontSize: 13,
    lineHeight: 18.5,
  },

  /* Worked Example */
  workedBody: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    gap: 7,
  },
  workedBodyExpanded: {
    paddingHorizontal: 15,
    paddingVertical: 14,
    gap: 11,
  },
  workedFormulaBox: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
  },
  workedFormulaText: {
    fontFamily: MONO_FONT,
    fontSize: 12.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  workedGivenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  workedGivenTag: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#94A3B8',
    backgroundColor: 'rgba(148, 163, 184, 0.14)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  workedGivenText: {
    flex: 1,
    fontFamily: FONTS.bodyMedium,
    fontSize: 11.5,
    lineHeight: 16,
  },
  workedStepsList: {
    gap: 5,
  },
  workedStepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 9,
    paddingVertical: 5.5,
  },
  workedStepIdx: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: '800',
    color: '#38BDF8',
    width: 14,
    textAlign: 'center',
  },
  workedStepContent: {
    flex: 1,
    gap: 1,
  },
  workedStepLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 10.5,
  },
  workedStepExpr: {
    fontFamily: MONO_FONT,
    fontSize: 11.5,
    fontWeight: '700',
    lineHeight: 16,
  },
  workedResultBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderTopWidth: 1,
  },
  workedResultTag: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#34D399',
  },
  workedResultText: {
    flex: 1,
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    lineHeight: 16,
  },
});
