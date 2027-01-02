import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient as SvgGradient,
  Path,
  Polygon,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import type {
  MotionAccent,
  MotionBeat,
  MotionEdge,
  MotionNode,
  MotionPanel,
  MotionSceneSpec,
} from '@vivavo/shared';
import { FONTS } from '../../core';
import { getMotionColor, MotionOverlayGlyph, MotionSvgIcon } from './motionTokens';

const VB_W = 360;
const VB_H = 290;

interface PacketTravelSpec {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label?: string;
  color: string;
  delayMs?: number;
  durationMs?: number;
}

/**
 * 60fps GPU-accelerated gliding packet pill or glowing data dot moving smoothly
 * along any SVG wire from (x1, y1) to (x2, y2) mapped into measured stage px.
 */
function AnimatedPacketOverlay({
  packet,
  stageW,
  stageH,
  isPlaying,
}: {
  packet: PacketTravelSpec;
  stageW: number;
  stageH: number;
  isPlaying: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion || !isPlaying) {
      progress.value = 0.5;
      return;
    }
    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, {
        duration: packet.durationMs ?? 1550,
        easing: Easing.inOut(Easing.cubic),
      }),
      -1,
      false
    );
  }, [isPlaying, packet.durationMs, packet.id, progress, reducedMotion]);

  const sx = stageW / VB_W;
  const sy = stageH / VB_H;
  const px1 = packet.x1 * sx;
  const py1 = packet.y1 * sy;
  const px2 = packet.x2 * sx;
  const py2 = packet.y2 * sy;

  const animStyle = useAnimatedStyle(() => {
    const t = progress.value;
    const x = px1 + (px2 - px1) * t;
    const y = py1 + (py2 - py1) * t;
    const edgeFade = t < 0.12 ? t / 0.12 : t > 0.88 ? (1 - t) / 0.12 : 1;
    return {
      transform: [{ translateX: x }, { translateY: y }],
      opacity: edgeFade,
    };
  });

  if (stageW <= 0 || stageH <= 0) return null;

  if (packet.label) {
    return (
      <Animated.View
        pointerEvents="none"
        style={[
          styles.packetPillAnchor,
          animStyle,
        ]}
      >
        <View
          style={[
            styles.packetPill,
            {
              borderColor: packet.color,
              backgroundColor: '#F8FAFC',
            },
          ]}
        >
          <Text style={styles.packetPillText} numberOfLines={1}>
            {packet.label}
          </Text>
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.packetDotAnchor,
        animStyle,
      ]}
    >
      <View
        style={[
          styles.packetDotOuter,
          { backgroundColor: `${packet.color}44` },
        ]}
      >
        <View style={[styles.packetDotCore, { backgroundColor: packet.color }]} />
      </View>
    </Animated.View>
  );
}

/**
 * 60fps sweeping vertical playhead beam for pipeline-timeline & signal-curve scenes.
 */
function SweepingPlayhead({
  stageW,
  stageH,
  xMin,
  xMax,
  yTop,
  yBottom,
  targetPct,
  color,
  isPlaying,
}: {
  stageW: number;
  stageH: number;
  xMin: number;
  xMax: number;
  yTop: number;
  yBottom: number;
  targetPct?: number;
  color: string;
  isPlaying: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const ratio = useSharedValue(targetPct !== undefined ? targetPct / 100 : 0.15);

  useEffect(() => {
    if (targetPct !== undefined) {
      ratio.value = withTiming(Math.max(0, Math.min(1, targetPct / 100)), {
        duration: reducedMotion ? 100 : 650,
        easing: Easing.out(Easing.cubic),
      });
      return;
    }
    if (reducedMotion || !isPlaying) return;
    ratio.value = 0;
    ratio.value = withRepeat(
      withTiming(1, { duration: 2800, easing: Easing.linear }),
      -1,
      false
    );
  }, [isPlaying, ratio, reducedMotion, targetPct]);

  const sx = stageW / VB_W;
  const sy = stageH / VB_H;

  const lineStyle = useAnimatedStyle(() => {
    const vx = xMin + (xMax - xMin) * ratio.value;
    return {
      transform: [{ translateX: vx * sx }],
    };
  });

  if (stageW <= 0 || stageH <= 0) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.playheadBeam,
        {
          top: yTop * sy,
          height: (yBottom - yTop) * sy,
          backgroundColor: color,
        },
        lineStyle,
      ]}
    />
  );
}

/* ============================================================================
 * Archetype 1: Flow Network (Curious Stack Flagship — e.g. Proxy / VPN / RAG / MCP)
 * ========================================================================== */

function getFlowNodePos(node: MotionNode): { x: number; y: number; w: number; h: number } {
  const colX = node.col === 0 ? 58 : node.col === 1 ? 180 : 302;
  const rowY = node.row === 0 ? 74 : node.row === 1 ? 150 : 226;
  const isHub = node.col === 1;
  return {
    x: colX,
    y: rowY,
    w: isHub ? 84 : 64,
    h: isHub ? 62 : 52,
  };
}

function FlowNetworkStage({
  scene,
  beat,
  stageW,
  stageH,
  isPlaying,
}: {
  scene: MotionSceneSpec;
  beat: MotionBeat;
  stageW: number;
  stageH: number;
  isPlaying: boolean;
}) {
  const nodes = scene.nodes ?? [];
  const edges = scene.edges ?? [];
  const focusSet = useMemo(() => new Set(beat.focusIds ?? []), [beat.focusIds]);
  const dangerSet = useMemo(() => new Set(beat.dangerIds ?? []), [beat.dangerIds]);
  const successSet = useMemo(() => new Set(beat.successIds ?? []), [beat.successIds]);
  const activeEdgeMap = useMemo(() => {
    const m = new Map<string, NonNullable<MotionBeat['activeEdges']>[number]>();
    for (const ae of beat.activeEdges ?? []) m.set(ae.edgeId, ae);
    return m;
  }, [beat.activeEdges]);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const hasAnyFocus = focusSet.size > 0;
  const leftNodes = nodes.filter((n) => n.col === 0);
  const rightNodes = nodes.filter((n) => n.col === 2);

  const packets = useMemo<PacketTravelSpec[]>(() => {
    const list: PacketTravelSpec[] = [];
    for (const ae of beat.activeEdges ?? []) {
      const edge = edges.find((e) => e.id === ae.edgeId);
      if (!edge) continue;
      const fromNode = nodeMap.get(edge.from);
      const toNode = nodeMap.get(edge.to);
      if (!fromNode || !toNode) continue;
      const p1 = getFlowNodePos(fromNode);
      const p2 = getFlowNodePos(toNode);
      const color = getMotionColor(ae.tone ?? beat.accent).stroke;
      list.push({
        id: `${beat.beatNumber}_${edge.id}_${ae.packetLabel ?? 'dot'}`,
        x1: p1.x + p1.w / 2 + 2,
        y1: p1.y,
        x2: p2.x - p2.w / 2 - 2,
        y2: p2.y,
        label: ae.packetLabel,
        color,
        durationMs: ae.packetLabel ? 1850 : 1350,
      });
    }
    return list;
  }, [beat.accent, beat.activeEdges, beat.beatNumber, edges, nodeMap]);

  const encryptedEdge = (beat.activeEdges ?? []).find((ae) => ae.encrypted);
  const leftGroupColor = encryptedEdge
    ? getMotionColor('emerald').stroke
    : 'rgba(148, 163, 184, 0.32)';

  return (
    <View style={styles.stageFill}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${VB_W} ${VB_H}`}>
        {/* Left Group Container (like "YOUR DEVICE") */}
        {scene.groupLeftLabel && leftNodes.length > 0 ? (() => {
          const maxRow = Math.max(...leftNodes.map((n) => n.row));
          const boxH = maxRow >= 2 ? 236 : maxRow === 1 ? 164 : 92;
          return (
            <G>
              <Rect
                x={14}
                y={26}
                width={88}
                height={boxH}
                rx={14}
                fill={encryptedEdge ? 'rgba(16, 185, 129, 0.06)' : 'rgba(15, 23, 42, 0.42)'}
                stroke={leftGroupColor}
                strokeWidth={encryptedEdge ? 1.5 : 1}
              />
              <SvgText
                x={58}
                y={41}
                fill={encryptedEdge ? '#4ADE80' : '#94A3B8'}
                fontSize={8.5}
                fontWeight="700"
                letterSpacing={0.7}
                textAnchor="middle"
              >
                {scene.groupLeftLabel.toUpperCase().slice(0, 13)}
              </SvgText>
            </G>
          );
        })() : null}

        {/* Optional Right Group Container */}
        {scene.groupRightLabel && rightNodes.length > 0 ? (
          <G>
            <Rect
              x={258}
              y={26}
              width={88}
              height={rightNodes.length >= 3 ? 236 : 168}
              rx={14}
              fill="rgba(15, 23, 42, 0.36)"
              stroke="rgba(148, 163, 184, 0.24)"
              strokeWidth={1}
            />
            <SvgText
              x={302}
              y={42}
              fill="#94A3B8"
              fontSize={9}
              fontWeight="700"
              letterSpacing={0.8}
              textAnchor="middle"
            >
              {scene.groupRightLabel.toUpperCase()}
            </SvgText>
          </G>
        ) : null}

        {/* Encrypted Tunnel Capsule if any edge is encrypted */}
        {encryptedEdge ? (
          <G>
            <Rect
              x={98}
              y={114}
              width={48}
              height={72}
              rx={22}
              fill="rgba(16, 185, 129, 0.14)"
              stroke="#34D399"
              strokeWidth={1.6}
            />
            <Line x1={104} y1={134} x2={140} y2={134} stroke="#34D399" strokeWidth={1.4} strokeDasharray="3,4" opacity={0.75} />
            <Line x1={104} y1={150} x2={140} y2={150} stroke="#34D399" strokeWidth={1.8} strokeDasharray="4,4" />
            <Line x1={104} y1={166} x2={140} y2={166} stroke="#34D399" strokeWidth={1.4} strokeDasharray="3,4" opacity={0.75} />
            <MotionOverlayGlyph type="lock" cx={122} cy={112} color="#34D399" />
          </G>
        ) : null}

        {/* Connecting Edges */}
        {edges.map((edge: MotionEdge) => {
          const fromNode = nodeMap.get(edge.from);
          const toNode = nodeMap.get(edge.to);
          if (!fromNode || !toNode) return null;
          const p1 = getFlowNodePos(fromNode);
          const p2 = getFlowNodePos(toNode);
          const x1 = p1.x + p1.w / 2;
          const y1 = p1.y;
          const x2 = p2.x - p2.w / 2;
          const y2 = p2.y;
          const active = activeEdgeMap.get(edge.id);
          const edgeTone = active
            ? getMotionColor(active.tone ?? beat.accent)
            : null;
          const midX = (x1 + x2) / 2;
          const midY = (y1 + y2) / 2;
          const dx = Math.abs(x2 - x1);
          const d =
            Math.abs(y2 - y1) < 2
              ? `M${x1} ${y1} L${x2} ${y2}`
              : `M${x1} ${y1} C${x1 + dx * 0.45} ${y1} ${x2 - dx * 0.45} ${y2} ${x2} ${y2}`;

          return (
            <G key={edge.id}>
              <Path
                d={d}
                fill="none"
                stroke={edgeTone ? edgeTone.stroke : 'rgba(148, 163, 184, 0.22)'}
                strokeWidth={active ? 2.2 : 1.1}
                strokeDasharray={active?.encrypted ? '5,4' : undefined}
                opacity={active ? 0.95 : 0.45}
              />
              {/* Endpoint connector dots */}
              {active ? (
                <>
                  <Circle cx={x1 + 2} cy={y1} r={2.6} fill={edgeTone?.stroke} />
                  <Circle cx={x2 - 2} cy={y2} r={2.6} fill={edgeTone?.stroke} />
                </>
              ) : null}
              {/* Inline Wire Tag (e.g. "goes out directly", "blocked 3s") */}
              {active?.wireTag ? (
                <G>
                  <Rect
                    x={midX - 50}
                    y={midY - 10}
                    width={100}
                    height={20}
                    rx={10}
                    fill={edgeTone?.stroke === '#FB7185' ? '#4C0D19' : '#0B1626'}
                    stroke={edgeTone?.stroke ?? '#F59E0B'}
                    strokeWidth={1.2}
                  />
                  <SvgText
                    x={midX}
                    y={midY + 3.5}
                    fill="#F8FAFC"
                    fontSize={9}
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    {active.wireTag.slice(0, 20)}
                  </SvgText>
                </G>
              ) : null}
            </G>
          );
        })}

        {/* Icon Nodes with Neon Spotlight / Dimming */}
        {nodes.map((node) => {
          const pos = getFlowNodePos(node);
          const isDanger = dangerSet.has(node.id);
          const isSuccess = successSet.has(node.id);
          const isFocused = !hasAnyFocus || focusSet.has(node.id) || isDanger || isSuccess;
          const accent: MotionAccent = isDanger
            ? 'rose'
            : isSuccess
              ? 'emerald'
              : node.accent ?? beat.accent;
          const tone = getMotionColor(accent);
          const op = isFocused ? 1 : 0.24;

          return (
            <G key={node.id} opacity={op}>
              {/* Outer Neon Halo on focused nodes */}
              {isFocused ? (
                <Rect
                  x={pos.x - pos.w / 2 - 4}
                  y={pos.y - pos.h / 2 - 4}
                  width={pos.w + 8}
                  height={pos.h + 8}
                  rx={16}
                  fill="none"
                  stroke={tone.glow}
                  strokeWidth={3}
                />
              ) : null}
              <Rect
                x={pos.x - pos.w / 2}
                y={pos.y - pos.h / 2}
                width={pos.w}
                height={pos.h}
                rx={12}
                fill={isFocused ? tone.fill : 'rgba(15, 23, 42, 0.7)'}
                stroke={isFocused ? tone.stroke : 'rgba(148, 163, 184, 0.35)'}
                strokeWidth={isFocused ? 1.8 : 1.1}
              />
              <MotionSvgIcon
                icon={node.icon}
                cx={pos.x}
                cy={pos.y - 8}
                color={isFocused ? tone.text : '#94A3B8'}
                size={node.col === 1 ? 22 : 18}
              />
              <SvgText
                x={pos.x}
                y={pos.y + (node.sublabel ? 12 : 16)}
                fill={isFocused ? '#F8FAFC' : '#94A3B8'}
                fontSize={node.col === 1 ? 10.5 : 9.5}
                fontWeight="700"
                textAnchor="middle"
              >
                {node.label.slice(0, 14)}
              </SvgText>
              {node.sublabel ? (
                <SvgText
                  x={pos.x}
                  y={pos.y + 23}
                  fill={tone.text}
                  fontSize={8}
                  fontWeight="600"
                  textAnchor="middle"
                >
                  {node.sublabel.slice(0, 16)}
                </SvgText>
              ) : null}
            </G>
          );
        })}

        {/* Dramatic Overlays (Red Surveillance Eye, Nearby Eavesdropper, Lock, Check) */}
        {(beat.overlays ?? []).map((ov, idx) => {
          const target = nodeMap.get(ov.targetId);
          const cx = target ? getFlowNodePos(target).x : 180;
          const cy =
            ov.type === 'eavesdropper'
              ? 236
              : ov.type === 'eye' && target
                ? getFlowNodePos(target).y - getFlowNodePos(target).h / 2 - 14
                : target
                  ? getFlowNodePos(target).y - getFlowNodePos(target).h / 2 - 8
                  : 150;
          const col = getMotionColor(
            ov.tone ?? (ov.type === 'eye' || ov.type === 'eavesdropper' || ov.type === 'alert' ? 'rose' : 'emerald')
          ).stroke;
          return (
            <G key={`ov_${idx}`}>
              <MotionOverlayGlyph type={ov.type} cx={cx} cy={cy} color={col} />
              {ov.label ? (
                <SvgText
                  x={cx}
                  y={cy + 27}
                  fill={col}
                  fontSize={9.5}
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {ov.label.slice(0, 20)}
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </Svg>

      {/* Live 60fps Gliding Packets */}
      {packets.map((p) => (
        <AnimatedPacketOverlay
          key={p.id}
          packet={p}
          stageW={stageW}
          stageH={stageH}
          isPlaying={isPlaying}
        />
      ))}
    </View>
  );
}

/* ============================================================================
 * Archetype 2: Dual Compare (Top vs Bottom Live Architecture Panels)
 * Matches 00:00-00:05 and 00:40-00:46 of Curious Stack!
 * ========================================================================== */

function DualCompareStage({
  scene,
  beat,
  stageW,
  stageH,
  isPlaying,
}: {
  scene: MotionSceneSpec;
  beat: MotionBeat;
  stageW: number;
  stageH: number;
  isPlaying: boolean;
}) {
  const panels = scene.panels ?? [];
  const focusSet = useMemo(() => new Set(beat.focusIds ?? []), [beat.focusIds]);
  const hasFocus = focusSet.size > 0;

  const packets = useMemo<PacketTravelSpec[]>(() => {
    const out: PacketTravelSpec[] = [];
    panels.forEach((panel: MotionPanel, idx) => {
      const focused = !hasFocus || focusSet.has(panel.id);
      if (!focused) return;
      const baseY = idx === 0 ? 16 : 154;
      const color = getMotionColor(panel.accent).stroke;
      const centerY = baseY + 54;
      out.push({
        id: `${beat.beatNumber}_p${idx}_in`,
        x1: 72,
        y1: panel.singleActivePath ? baseY + 34 : centerY,
        x2: 152,
        y2: panel.singleActivePath ? baseY + 34 : centerY,
        color,
        durationMs: 1300 + idx * 180,
      });
      out.push({
        id: `${beat.beatNumber}_p${idx}_out`,
        x1: 214,
        y1: panel.singleActivePath ? baseY + 34 : centerY,
        x2: 288,
        y2: panel.singleActivePath ? baseY + 34 : centerY,
        color,
        durationMs: 1300 + idx * 180,
      });
    });
    return out;
  }, [beat.beatNumber, focusSet, hasFocus, panels]);

  return (
    <View style={styles.stageFill}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${VB_W} ${VB_H}`}>
        {panels.map((panel, idx) => {
          const baseY = idx === 0 ? 16 : 154;
          const panelH = 122;
          const isFocused = !hasFocus || focusSet.has(panel.id);
          const tone = getMotionColor(panel.accent);
          const subtitle = beat.panelSubtitles?.[panel.id] ?? panel.bottomNote;
          const overlay = (beat.overlays ?? []).find((o) => o.targetId === panel.id);
          const rows = [baseY + 34, baseY + 60, baseY + 86];
          const leftItems = panel.leftLabels.slice(0, 3);
          const rightItems = panel.rightLabels.slice(0, 3);
          const centerX = panel.hasLock ? 196 : 180;
          const centerY = panel.singleActivePath ? baseY + 42 : baseY + 56;

          return (
            <G key={panel.id} opacity={isFocused ? 1 : 0.24}>
              {/* Outer Glowing Frame */}
              <Rect
                x={12}
                y={baseY}
                width={336}
                height={panelH}
                rx={14}
                fill={isFocused ? 'rgba(9, 15, 28, 0.82)' : 'rgba(9, 15, 28, 0.45)'}
                stroke={tone.stroke}
                strokeWidth={isFocused ? 1.8 : 1.1}
              />

              {/* Top Centered Pill Label ("PROXY" / "VPN" / "BINOMIAL" / "POISSON") */}
              {(() => {
                const pillLabel = panel.title.toUpperCase().slice(0, 18);
                const pillW = Math.max(96, Math.min(168, pillLabel.length * 7.6 + 22));
                return (
                  <G>
                    <Rect
                      x={180 - pillW / 2}
                      y={baseY - 9}
                      width={pillW}
                      height={18}
                      rx={6}
                      fill={tone.stroke}
                    />
                    <SvgText
                      x={180}
                      y={baseY + 3.5}
                      fill="#050810"
                      fontSize={9.5}
                      fontWeight="800"
                      letterSpacing={0.6}
                      textAnchor="middle"
                    >
                      {pillLabel}
                    </SvgText>
                  </G>
                );
              })()}

              {/* Left Source Container */}
              <Rect
                x={24}
                y={baseY + 18}
                width={52}
                height={80}
                rx={10}
                fill="rgba(15, 23, 42, 0.72)"
                stroke={panel.hasLock ? tone.stroke : 'rgba(148, 163, 184, 0.35)'}
                strokeWidth={1.1}
              />
              {leftItems.map((lbl, rIdx) => {
                const ry = rows[rIdx] ?? rows[0];
                const isRowActive = !panel.singleActivePath || rIdx === 0;
                return (
                  <G key={`l_${rIdx}`} opacity={isRowActive ? 1 : 0.32}>
                    <Rect
                      x={30}
                      y={ry - 10}
                      width={40}
                      height={20}
                      rx={5}
                      fill={isRowActive ? tone.fill : 'transparent'}
                      stroke={isRowActive ? tone.stroke : 'rgba(148,163,184,0.35)'}
                      strokeWidth={1}
                    />
                    <SvgText
                      x={50}
                      y={ry + 3.5}
                      fill={isRowActive ? '#F8FAFC' : '#94A3B8'}
                      fontSize={7.8}
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      {lbl.slice(0, 8)}
                    </SvgText>
                    {/* Wire into center or straight bypass */}
                    <Line
                      x1={76}
                      y1={ry}
                      x2={isRowActive ? centerX - 36 : 284}
                      y2={isRowActive ? centerY : ry}
                      stroke={isRowActive ? tone.stroke : 'rgba(148,163,184,0.22)'}
                      strokeWidth={isRowActive ? 1.6 : 1}
                    />
                  </G>
                );
              })}

              {/* Optional Encrypted Padlock Tunnel Capsule */}
              {panel.hasLock ? (
                <G>
                  <Rect
                    x={94}
                    y={centerY - 18}
                    width={46}
                    height={36}
                    rx={16}
                    fill="rgba(16, 185, 129, 0.16)"
                    stroke={tone.stroke}
                    strokeWidth={1.4}
                  />
                  <MotionOverlayGlyph type="lock" cx={117} cy={centerY - 16} color={tone.stroke} />
                </G>
              ) : null}

              {/* Center Engine Box */}
              <Rect
                x={centerX - 34}
                y={centerY - 20}
                width={68}
                height={40}
                rx={10}
                fill={tone.fill}
                stroke={tone.stroke}
                strokeWidth={1.7}
              />
              <MotionSvgIcon
                icon={panel.centerIcon}
                cx={centerX}
                cy={centerY - 5}
                color={tone.text}
                size={15}
              />
              <SvgText
                x={centerX}
                y={centerY + 13}
                fill="#F8FAFC"
                fontSize={9}
                fontWeight="800"
                textAnchor="middle"
              >
                {panel.centerLabel.slice(0, 12)}
              </SvgText>

              {/* Right Target Boxes */}
              {rightItems.map((lbl, rIdx) => {
                const ry = rows[rIdx] ?? rows[0];
                const isRowActive = !panel.singleActivePath || rIdx === 0;
                return (
                  <G key={`r_${rIdx}`} opacity={isRowActive ? 1 : 0.32}>
                    {isRowActive ? (
                      <Line
                        x1={centerX + 34}
                        y1={centerY}
                        x2={284}
                        y2={ry}
                        stroke={tone.stroke}
                        strokeWidth={1.5}
                      />
                    ) : null}
                    <Rect
                      x={284}
                      y={ry - 10}
                      width={52}
                      height={20}
                      rx={5}
                      fill="rgba(15, 23, 42, 0.85)"
                      stroke={isRowActive ? tone.stroke : 'rgba(148,163,184,0.32)'}
                      strokeWidth={1}
                    />
                    <SvgText
                      x={310}
                      y={ry + 3.5}
                      fill={isRowActive ? '#F8FAFC' : '#94A3B8'}
                      fontSize={7.8}
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      {lbl.slice(0, 10)}
                    </SvgText>
                  </G>
                );
              })}

              {/* Dynamic Per-Beat Panel Subtitle ("hides your IP", "the middleman still sees", "covers 1 app") */}
              <SvgText
                x={180}
                y={baseY + 111}
                fill={overlay?.type === 'eye' ? '#FB7185' : tone.text}
                fontSize={10.5}
                fontWeight="700"
                textAnchor="middle"
              >
                {subtitle.slice(0, 38)}
              </SvgText>

              {/* Dramatic Red Eye / Alert / Check Overlay */}
              {overlay ? (
                <MotionOverlayGlyph
                  type={overlay.type}
                  cx={centerX}
                  cy={centerY + (idx === 0 ? 32 : -22)}
                  color={getMotionColor(overlay.tone ?? 'rose').stroke}
                />
              ) : null}
            </G>
          );
        })}
      </Svg>

      {packets.map((p) => (
        <AnimatedPacketOverlay
          key={p.id}
          packet={p}
          stageW={stageW}
          stageH={stageH}
          isPlaying={isPlaying}
        />
      ))}
    </View>
  );
}

/* ============================================================================
 * Archetype 3: Memory & Live Pointer Rewiring (Stack Variables -> Heap Objects)
 * ========================================================================== */

function MemoryPointersStage({
  scene,
  beat,
  stageW,
  stageH,
  isPlaying,
}: {
  scene: MotionSceneSpec;
  beat: MotionBeat;
  stageW: number;
  stageH: number;
  isPlaying: boolean;
}) {
  const slots = scene.memorySlots ?? [];
  const stackSlots = slots.filter((s) => s.side === 'stack');
  const heapSlots = slots.filter((s) => s.side === 'heap');
  const focusSet = useMemo(() => new Set(beat.focusIds ?? []), [beat.focusIds]);
  const dangerSet = useMemo(() => new Set(beat.dangerIds ?? []), [beat.dangerIds]);
  const successSet = useMemo(() => new Set(beat.successIds ?? []), [beat.successIds]);
  const hasFocus = focusSet.size > 0;

  const posMap = useMemo(() => {
    const m = new Map<string, { x: number; y: number; w: number; h: number }>();
    stackSlots.forEach((s, i) => {
      m.set(s.id, { x: 76, y: 74 + i * 74, w: 108, h: 52 });
    });
    heapSlots.forEach((s, i) => {
      m.set(s.id, { x: 274, y: 74 + i * 74, w: 136, h: 56 });
    });
    return m;
  }, [heapSlots, stackSlots]);

  const links = beat.memoryLinks ?? [];

  const packets = useMemo<PacketTravelSpec[]>(() => {
    const out: PacketTravelSpec[] = [];
    links.forEach((lnk, idx) => {
      const a = posMap.get(lnk.from);
      const b = posMap.get(lnk.to);
      if (!a || !b) return;
      out.push({
        id: `${beat.beatNumber}_mem_${idx}_${lnk.from}_${lnk.to}`,
        x1: a.x + a.w / 2,
        y1: a.y,
        x2: b.x - b.w / 2,
        y2: b.y,
        color: getMotionColor(lnk.tone ?? beat.accent).stroke,
        durationMs: 1400,
      });
    });
    return out;
  }, [beat.accent, beat.beatNumber, links, posMap]);

  return (
    <View style={styles.stageFill}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${VB_W} ${VB_H}`}>
        {/* Column Headers */}
        <Rect x={14} y={18} width={124} height={254} rx={14} fill="rgba(15,23,42,0.4)" stroke="rgba(148,163,184,0.22)" strokeWidth={1} />
        <SvgText x={76} y={36} fill="#94A3B8" fontSize={9.5} fontWeight="800" letterSpacing={1} textAnchor="middle">
          {scene.groupLeftLabel?.toUpperCase() || 'VARIABLES (STACK)'}
        </SvgText>

        <Rect x={198} y={18} width={150} height={254} rx={14} fill="rgba(15,23,42,0.4)" stroke="rgba(148,163,184,0.22)" strokeWidth={1} />
        <SvgText x={273} y={36} fill="#94A3B8" fontSize={9.5} fontWeight="800" letterSpacing={1} textAnchor="middle">
          {scene.groupRightLabel?.toUpperCase() || 'MEMORY (HEAP)'}
        </SvgText>

        {/* Pointer Arrows */}
        {links.map((lnk, idx) => {
          const a = posMap.get(lnk.from);
          const b = posMap.get(lnk.to);
          if (!a || !b) return null;
          const x1 = a.x + a.w / 2;
          const y1 = a.y;
          const x2 = b.x - b.w / 2 - 4;
          const y2 = b.y;
          const col = getMotionColor(lnk.tone ?? beat.accent).stroke;
          return (
            <G key={`lnk_${idx}`}>
              <Path
                d={`M${x1} ${y1} C${x1 + 32} ${y1} ${x2 - 32} ${y2} ${x2} ${y2}`}
                fill="none"
                stroke={col}
                strokeWidth={2.2}
              />
              <Polygon
                points={`${x2 + 4},${y2} ${x2 - 4},${y2 - 4.5} ${x2 - 4},${y2 + 4.5}`}
                fill={col}
              />
              {lnk.label ? (
                <SvgText
                  x={(x1 + x2) / 2}
                  y={(y1 + y2) / 2 - 7}
                  fill={col}
                  fontSize={8.5}
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {lnk.label}
                </SvgText>
              ) : null}
            </G>
          );
        })}

        {/* Stack & Heap Boxes */}
        {slots.map((slot) => {
          const pos = posMap.get(slot.id);
          if (!pos) return null;
          const isDanger = dangerSet.has(slot.id);
          const isSuccess = successSet.has(slot.id);
          const isFocused = !hasFocus || focusSet.has(slot.id) || isDanger || isSuccess;
          const accent: MotionAccent = isDanger
            ? 'rose'
            : isSuccess
              ? 'emerald'
              : slot.accent ?? beat.accent;
          const tone = getMotionColor(accent);
          const liveVal = beat.memoryValues?.[slot.id] ?? slot.value;

          return (
            <G key={slot.id} opacity={isFocused ? 1 : 0.24}>
              {isFocused ? (
                <Rect
                  x={pos.x - pos.w / 2 - 3}
                  y={pos.y - pos.h / 2 - 3}
                  width={pos.w + 6}
                  height={pos.h + 6}
                  rx={13}
                  fill="none"
                  stroke={tone.glow}
                  strokeWidth={2.5}
                />
              ) : null}
              <Rect
                x={pos.x - pos.w / 2}
                y={pos.y - pos.h / 2}
                width={pos.w}
                height={pos.h}
                rx={10}
                fill={tone.fill}
                stroke={tone.stroke}
                strokeWidth={1.7}
              />
              <SvgText
                x={pos.x}
                y={pos.y - 7}
                fill="#94A3B8"
                fontSize={9}
                fontWeight="700"
                textAnchor="middle"
              >
                {slot.address ? `${slot.label} · ${slot.address}` : slot.label}
              </SvgText>
              <SvgText
                x={pos.x}
                y={pos.y + 13}
                fill={isDanger ? '#FDA4AF' : '#F8FAFC'}
                fontSize={12}
                fontWeight="800"
                textAnchor="middle"
              >
                {liveVal.slice(0, 18)}
              </SvgText>
            </G>
          );
        })}

        {/* Overlays */}
        {(beat.overlays ?? []).map((ov, idx) => {
          const target = posMap.get(ov.targetId);
          if (!target) return null;
          const col = getMotionColor(ov.tone ?? (ov.type === 'check' ? 'emerald' : 'rose')).stroke;
          return (
            <MotionOverlayGlyph
              key={`mov_${idx}`}
              type={ov.type}
              cx={target.x + target.w / 2 - 6}
              cy={target.y - target.h / 2 + 2}
              color={col}
            />
          );
        })}
      </Svg>

      {packets.map((p) => (
        <AnimatedPacketOverlay
          key={p.id}
          packet={p}
          stageW={stageW}
          stageH={stageH}
          isPlaying={isPlaying}
        />
      ))}
    </View>
  );
}

/* ============================================================================
 * Archetype 4: Signal Curve (Distributions, Activations, Bias-Variance, Drift)
 * ========================================================================== */

function SignalCurveStage({
  scene,
  beat,
  stageW,
  stageH,
  isPlaying,
}: {
  scene: MotionSceneSpec;
  beat: MotionBeat;
  stageW: number;
  stageH: number;
  isPlaying: boolean;
}) {
  const curves = scene.curves ?? [];
  const focusSet = useMemo(() => new Set(beat.focusIds ?? []), [beat.focusIds]);
  const hasFocus = focusSet.size > 0;
  const padL = 42;
  const padR = 20;
  const padT = 32;
  const padB = 42;
  const plotW = VB_W - padL - padR;
  const plotH = VB_H - padT - padB;

  const mapX = (x: number) => padL + (x / 100) * plotW;
  const mapY = (y: number) => padT + plotH - (y / 100) * plotH;

  const markerX = beat.curveMarkerX;
  const accentColor = getMotionColor(beat.accent).stroke;

  return (
    <View style={styles.stageFill}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${VB_W} ${VB_H}`}>
        <Defs>
          <SvgGradient id="curveShade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={accentColor} stopOpacity="0.34" />
            <Stop offset="100%" stopColor={accentColor} stopOpacity="0.02" />
          </SvgGradient>
        </Defs>

        {/* Subtle Dark Grid */}
        {[25, 50, 75].map((pct) => (
          <Line
            key={`gy_${pct}`}
            x1={padL}
            y1={mapY(pct)}
            x2={VB_W - padR}
            y2={mapY(pct)}
            stroke="rgba(148,163,184,0.12)"
            strokeDasharray="3,4"
            strokeWidth={1}
          />
        ))}
        {/* Axes */}
        <Line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="rgba(148,163,184,0.45)" strokeWidth={1.3} />
        <Line x1={padL} y1={padT + plotH} x2={VB_W - padR} y2={padT + plotH} stroke="rgba(148,163,184,0.45)" strokeWidth={1.3} />

        {/* Highlight Range Band */}
        {beat.curveHighlightRange ? (
          <Rect
            x={mapX(beat.curveHighlightRange[0])}
            y={padT}
            width={Math.max(8, mapX(beat.curveHighlightRange[1]) - mapX(beat.curveHighlightRange[0]))}
            height={plotH}
            fill="url(#curveShade)"
          />
        ) : null}

        {/* Curves */}
        {curves.map((series) => {
          const isFocused = !hasFocus || focusSet.has(series.id);
          const col = getMotionColor(series.accent).stroke;
          const pts = series.points.map(([x, y]) => [mapX(x), mapY(y)] as const);
          const pathD = pts
            .map(([px, py], i) => `${i === 0 ? 'M' : 'L'}${px.toFixed(1)} ${py.toFixed(1)}`)
            .join(' ');
          const areaD = `${pathD} L${pts[pts.length - 1][0].toFixed(1)} ${(padT + plotH).toFixed(1)} L${pts[0][0].toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

          // Interpolated Y at markerX if present
          let dotY: number | null = null;
          if (markerX !== undefined && isFocused) {
            let best = series.points[0];
            for (const p of series.points) {
              if (Math.abs(p[0] - markerX) < Math.abs(best[0] - markerX)) best = p;
            }
            dotY = mapY(best[1]);
          }

          return (
            <G key={series.id} opacity={isFocused ? 1 : 0.22}>
              {series.fillUnder ? <Path d={areaD} fill={col} opacity={0.14} /> : null}
              <Path
                d={pathD}
                fill="none"
                stroke={col}
                strokeWidth={isFocused ? 3 : 1.6}
                strokeDasharray={series.dashed ? '6,5' : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {dotY !== null && markerX !== undefined ? (
                <G>
                  <Circle cx={mapX(markerX)} cy={dotY} r={9} fill={col} opacity={0.28} />
                  <Circle cx={mapX(markerX)} cy={dotY} r={4.5} fill="#F8FAFC" stroke={col} strokeWidth={2.2} />
                </G>
              ) : null}
            </G>
          );
        })}

        {/* Legend Row at Top */}
        {curves.map((series, i) => {
          const lx = padL + 8 + i * 110;
          const col = getMotionColor(series.accent).stroke;
          const isFocused = !hasFocus || focusSet.has(series.id);
          return (
            <G key={`leg_${series.id}`} opacity={isFocused ? 1 : 0.35}>
              <Circle cx={lx} cy={17} r={3.5} fill={col} />
              <SvgText x={lx + 8} y={20.5} fill="#E2E8F0" fontSize={9.5} fontWeight="700">
                {series.label.slice(0, 16)}
              </SvgText>
            </G>
          );
        })}

        {/* Floating Callout Pill */}
        {beat.curveCallout && markerX !== undefined ? (
          <G>
            <Rect
              x={Math.min(VB_W - 142, Math.max(padL + 6, mapX(markerX) - 56))}
              y={padT + 8}
              width={118}
              height={22}
              rx={11}
              fill="#0B1324"
              stroke={accentColor}
              strokeWidth={1.3}
            />
            <SvgText
              x={Math.min(VB_W - 142, Math.max(padL + 6, mapX(markerX) - 56)) + 59}
              y={padT + 22.5}
              fill="#F8FAFC"
              fontSize={9.5}
              fontWeight="700"
              textAnchor="middle"
            >
              {beat.curveCallout.slice(0, 20)}
            </SvgText>
          </G>
        ) : null}

        {/* Axis Labels */}
        {scene.xAxisLabel ? (
          <SvgText x={padL + plotW / 2} y={VB_H - 12} fill="#94A3B8" fontSize={10} fontWeight="700" textAnchor="middle">
            {scene.xAxisLabel}
          </SvgText>
        ) : null}
        {scene.yAxisLabel ? (
          <SvgText
            x={14}
            y={padT + plotH / 2}
            fill="#94A3B8"
            fontSize={9.5}
            fontWeight="700"
            textAnchor="middle"
            transform={`rotate(-90 14 ${padT + plotH / 2})`}
          >
            {scene.yAxisLabel}
          </SvgText>
        ) : null}
      </Svg>

      <SweepingPlayhead
        stageW={stageW}
        stageH={stageH}
        xMin={padL}
        xMax={VB_W - padR}
        yTop={padT + 4}
        yBottom={padT + plotH}
        targetPct={markerX}
        color={accentColor}
        isPlaying={isPlaying}
      />
    </View>
  );
}

/* ============================================================================
 * Archetype 5: Pipeline Timeline (Asyncio, SQL Plans, LLM Prefill/Decode, Canary)
 * ========================================================================== */

function PipelineTimelineStage({
  scene,
  beat,
  stageW,
  stageH,
  isPlaying,
}: {
  scene: MotionSceneSpec;
  beat: MotionBeat;
  stageW: number;
  stageH: number;
  isPlaying: boolean;
}) {
  const tracks = scene.tracks ?? [];
  const focusSet = useMemo(() => new Set(beat.focusIds ?? []), [beat.focusIds]);
  const hasFocus = focusSet.size > 0;
  const xMin = 92;
  const xMax = 344;
  const trackW = xMax - xMin;
  const accentColor = getMotionColor(beat.accent).stroke;

  return (
    <View style={styles.stageFill}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${VB_W} ${VB_H}`}>
        {/* Time Grid Lines */}
        {[0, 25, 50, 75, 100].map((pct) => {
          const x = xMin + (pct / 100) * trackW;
          return (
            <G key={`t_${pct}`}>
              <Line x1={x} y1={28} x2={x} y2={252} stroke="rgba(148,163,184,0.14)" strokeDasharray="3,4" strokeWidth={1} />
              <SvgText x={x} y={268} fill="#64748B" fontSize={8.5} fontWeight="700" textAnchor="middle">
                {pct === 0 ? 't=0' : `${pct}%`}
              </SvgText>
            </G>
          );
        })}

        {tracks.map((track, idx) => {
          const rowY = 46 + idx * 54;
          const isTrackFocused = !hasFocus || focusSet.has(track.id);
          return (
            <G key={track.id} opacity={isTrackFocused ? 1 : 0.25}>
              <SvgText x={84} y={rowY + 21} fill="#E2E8F0" fontSize={9.5} fontWeight="700" textAnchor="end">
                {track.label.slice(0, 12)}
              </SvgText>
              <Rect x={xMin} y={rowY} width={trackW} height={34} rx={8} fill="rgba(15,23,42,0.7)" stroke="rgba(148,163,184,0.16)" strokeWidth={1} />

              {track.segments.map((seg) => {
                const segFocused = !hasFocus || focusSet.has(track.id) || focusSet.has(seg.id);
                const sx = xMin + (seg.startPct / 100) * trackW;
                const sw = Math.max(14, ((seg.endPct - seg.startPct) / 100) * trackW);
                const tone = getMotionColor(seg.blocked ? 'rose' : seg.accent);
                return (
                  <G key={seg.id} opacity={segFocused ? 1 : 0.28}>
                    <Rect
                      x={sx}
                      y={rowY + 4}
                      width={sw}
                      height={26}
                      rx={6}
                      fill={tone.fill}
                      stroke={tone.stroke}
                      strokeWidth={1.6}
                    />
                    <SvgText
                      x={sx + sw / 2}
                      y={rowY + 20.5}
                      fill="#F8FAFC"
                      fontSize={8.5}
                      fontWeight="800"
                      textAnchor="middle"
                    >
                      {seg.label.slice(0, Math.max(4, Math.floor(sw / 5.5)))}
                    </SvgText>
                  </G>
                );
              })}
            </G>
          );
        })}
      </Svg>

      <SweepingPlayhead
        stageW={stageW}
        stageH={stageH}
        xMin={xMin}
        xMax={xMax}
        yTop={28}
        yBottom={252}
        targetPct={beat.timelinePlayheadPct}
        color={accentColor}
        isPlaying={isPlaying}
      />
    </View>
  );
}

/* ============================================================================
 * Archetype 6: Vector Stage (Tokens -> Embedding Bars -> 2D Semantic Angle)
 * ========================================================================== */

function VectorStage({
  scene,
  beat,
}: {
  scene: MotionSceneSpec;
  beat: MotionBeat;
}) {
  const vd = scene.vectorData;
  if (!vd) return null;
  const step = beat.vectorStageStep ?? Math.min(3, beat.beatNumber - 1);
  const accent = getMotionColor(beat.accent).stroke;

  return (
    <View style={styles.stageFill}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${VB_W} ${VB_H}`}>
        {/* Phase 0: Raw Text -> Glowing Token Chips */}
        {step === 0 ? (
          <G>
            <Rect x={24} y={32} width={312} height={58} rx={12} fill="rgba(15,23,42,0.85)" stroke={accent} strokeWidth={1.6} />
            <SvgText x={180} y={52} fill="#94A3B8" fontSize={9.5} fontWeight="700" textAnchor="middle">
              RAW INPUT SEQUENCE
            </SvgText>
            <SvgText x={180} y={74} fill="#F8FAFC" fontSize={13.5} fontWeight="800" textAnchor="middle">
              {vd.rawInput.slice(0, 34)}
            </SvgText>

            <Line x1={180} y1={94} x2={180} y2={132} stroke={accent} strokeWidth={2} />
            <Polygon points="180,138 174,128 186,128" fill={accent} />

            {vd.tokens.map((tk, i) => {
              const count = vd.tokens.length;
              const chipW = Math.min(84, (320 - (count - 1) * 10) / count);
              const totalW = count * chipW + (count - 1) * 10;
              const startX = (VB_W - totalW) / 2;
              const cx = startX + i * (chipW + 10);
              const tCol = getMotionColor(tk.accent);
              return (
                <G key={tk.id}>
                  <Rect x={cx} y={148} width={chipW} height={66} rx={12} fill={tCol.fill} stroke={tCol.stroke} strokeWidth={1.8} />
                  <SvgText x={cx + chipW / 2} y={175} fill="#F8FAFC" fontSize={12} fontWeight="800" textAnchor="middle">
                    {tk.text.slice(0, 10)}
                  </SvgText>
                  <SvgText x={cx + chipW / 2} y={198} fill={tCol.text} fontSize={9.5} fontWeight="700" textAnchor="middle">
                    {tk.id}
                  </SvgText>
                </G>
              );
            })}

            <SvgText x={180} y={248} fill="#94A3B8" fontSize={10.5} fontWeight="600" textAnchor="middle">
              Text is split into integer token IDs before the model sees it
            </SvgText>
          </G>
        ) : step === 1 ? (
          /* Phase 1: Dense Numeric Vector Bars */
          <G>
            <SvgText x={180} y={28} fill="#94A3B8" fontSize={10} fontWeight="800" letterSpacing={0.8} textAnchor="middle">
              LEARNED EMBEDDING COORDINATES
            </SvgText>
            {vd.vectors.map((vec, idx) => {
              const rowY = 48 + idx * 74;
              const tCol = getMotionColor(vec.accent);
              return (
                <G key={vec.id}>
                  <Rect x={18} y={rowY} width={324} height={60} rx={12} fill="rgba(15,23,42,0.8)" stroke={tCol.stroke} strokeWidth={1.5} />
                  <SvgText x={30} y={rowY + 21} fill={tCol.text} fontSize={11} fontWeight="800">
                    {vec.label.slice(0, 22)}
                  </SvgText>
                  {vec.dims.map((d, dIdx) => {
                    const bx = 30 + dIdx * 62;
                    const barW = Math.max(6, Math.abs(d) * 52);
                    return (
                      <G key={`d_${dIdx}`}>
                        <Rect x={bx} y={rowY + 30} width={54} height={18} rx={4.5} fill="rgba(148,163,184,0.14)" />
                        <Rect x={bx} y={rowY + 30} width={barW} height={18} rx={4.5} fill={tCol.stroke} opacity={0.48} />
                        <SvgText x={bx + 27} y={rowY + 42.5} fill="#F8FAFC" fontSize={9} fontWeight="800" textAnchor="middle">
                          {d.toFixed(2)}
                        </SvgText>
                      </G>
                    );
                  })}
                </G>
              );
            })}
          </G>
        ) : (
          /* Phase 2 & 3: 2D Semantic Vector Coordinate Space + Cosine Angle */
          <G>
            <Line x1={46} y1={24} x2={46} y2={236} stroke="rgba(148,163,184,0.45)" strokeWidth={1.4} />
            <Line x1={46} y1={236} x2={336} y2={236} stroke="rgba(148,163,184,0.45)" strokeWidth={1.4} />
            <Circle cx={46} cy={236} r={4} fill="#F8FAFC" />

            {vd.vectors.map((vec) => {
              const vx = 46 + (vec.x / 100) * 265;
              const vy = 236 - (vec.y / 100) * 195;
              const col = getMotionColor(vec.accent).stroke;
              return (
                <G key={vec.id}>
                  <Line x1={46} y1={236} x2={vx} y2={vy} stroke={col} strokeWidth={3} strokeLinecap="round" />
                  <Circle cx={vx} cy={vy} r={5.5} fill={col} />
                  <SvgText
                    x={Math.min(285, vx + 8)}
                    y={Math.max(36, vy - 6)}
                    fill={col}
                    fontSize={10.5}
                    fontWeight="800"
                  >
                    {vec.label.slice(0, 18)}
                  </SvgText>
                </G>
              );
            })}

            {step >= 3 ? (
              <G>
                <Path d="M98 188 A66 66 0 0 1 114 210" fill="none" stroke="#FBBF24" strokeWidth={2.2} />
                <SvgText x={122} y={204} fill="#FBBF24" fontSize={10.5} fontWeight="800">
                  {vd.similarityNote.slice(0, 24)}
                </SvgText>
                {vd.equation ? (
                  <G>
                    <Rect x={48} y={248} width={264} height={28} rx={9} fill="rgba(15,23,42,0.9)" stroke={accent} strokeWidth={1.3} />
                    <SvgText x={180} y={266} fill="#F8FAFC" fontSize={10.5} fontWeight="700" textAnchor="middle">
                      {vd.equation.slice(0, 38)}
                    </SvgText>
                  </G>
                ) : null}
              </G>
            ) : null}
          </G>
        )}
      </Svg>
    </View>
  );
}

/* ============================================================================
 * Public Unified Motion Stage Component
 * ========================================================================== */

export interface MotionStageProps {
  scene: MotionSceneSpec;
  beat: MotionBeat;
  isPlaying: boolean;
}

export function MotionStage({ scene, beat, isPlaying }: MotionStageProps) {
  const [size, setSize] = useState({ w: 0, h: 0 });

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (Math.abs(width - size.w) > 1 || Math.abs(height - size.h) > 1) {
      setSize({ w: width, h: height });
    }
  };

  return (
    <Animated.View
      entering={FadeIn.duration(220)}
      onLayout={handleLayout}
      style={styles.stageContainer}
    >
      {scene.archetype === 'dual-compare' ? (
        <DualCompareStage scene={scene} beat={beat} stageW={size.w} stageH={size.h} isPlaying={isPlaying} />
      ) : scene.archetype === 'memory-pointers' ? (
        <MemoryPointersStage scene={scene} beat={beat} stageW={size.w} stageH={size.h} isPlaying={isPlaying} />
      ) : scene.archetype === 'signal-curve' ? (
        <SignalCurveStage scene={scene} beat={beat} stageW={size.w} stageH={size.h} isPlaying={isPlaying} />
      ) : scene.archetype === 'pipeline-timeline' ? (
        <PipelineTimelineStage scene={scene} beat={beat} stageW={size.w} stageH={size.h} isPlaying={isPlaying} />
      ) : scene.archetype === 'vector-stage' ? (
        <VectorStage scene={scene} beat={beat} />
      ) : (
        <FlowNetworkStage scene={scene} beat={beat} stageW={size.w} stageH={size.h} isPlaying={isPlaying} />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stageContainer: {
    flex: 1,
    width: '100%',
    minHeight: 240,
    maxHeight: 360,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stageFill: {
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  packetPillAnchor: {
    position: 'absolute',
    left: -34,
    top: -11,
    width: 68,
    alignItems: 'center',
  },
  packetPill: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1.4,
  },
  packetPillText: {
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
    color: '#06090F',
    letterSpacing: 0.1,
  },
  packetDotAnchor: {
    position: 'absolute',
    left: -8,
    top: -8,
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  packetDotOuter: {
    width: 14,
    height: 14,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  packetDotCore: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.5,
  },
  playheadBeam: {
    position: 'absolute',
    left: -1,
    width: 2.2,
    borderRadius: 2,
    opacity: 0.88,
  },
});
