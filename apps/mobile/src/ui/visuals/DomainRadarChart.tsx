import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient as SvgLinearGradient,
  Polygon,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { useTheme } from '../../core';

const AnimatedPolygon = Animated.createAnimatedComponent(Polygon);

export interface RadarAxisPoint {
  label: string;
  /** Mastery percentage 0..100 */
  value: number;
  fullMark?: number;
}

export interface DomainRadarChartProps {
  axes: RadarAxisPoint[];
  accentColor?: string;
  size?: number;
  showValues?: boolean;
  style?: StyleProp<ViewStyle>;
}

function truncateLabel(label: string, maxLen = 14): string {
  const cleaned = label.trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1)}…`;
}

export function DomainRadarChart({
  axes,
  accentColor,
  size = 256,
  showValues = true,
  style,
}: DomainRadarChartProps) {
  const { colors, isDark } = useTheme();
  const reducedMotion = useReducedMotion();

  const normalizedAxes = useMemo(() => {
    const safe =
      axes.length >= 3
        ? axes.slice(0, 6)
        : [
            ...axes,
            ...Array.from({ length: Math.max(0, 4 - axes.length) }, (_, i) => ({
              label: `Topic ${i + 1}`,
              value: 0,
              fullMark: 100,
            })),
          ];

    return safe.map((axis) => {
      const max = axis.fullMark && axis.fullMark > 0 ? axis.fullMark : 100;
      const ratio = Math.max(0.04, Math.min(1, axis.value / max));
      return {
        ...axis,
        pct: Math.round(Math.max(0, Math.min(100, (axis.value / max) * 100))),
        ratio,
      };
    });
  }, [axes]);

  const strokeAccent = accentColor ?? colors.primary;
  const center = size / 2;
  const maxRadius = size * 0.31;
  const labelRadius = maxRadius + 24;
  const count = normalizedAxes.length;

  const ratios = useMemo(() => normalizedAxes.map((a) => a.ratio), [normalizedAxes]);
  const angles = useMemo(
    () => normalizedAxes.map((_, idx) => -Math.PI / 2 + (idx * Math.PI * 2) / count),
    [count, normalizedAxes]
  );

  const animScale = useSharedValue(reducedMotion ? 1 : 0.08);

  useEffect(() => {
    if (reducedMotion) {
      animScale.value = 1;
      return;
    }
    animScale.value = 0.08;
    animScale.value = withTiming(1, {
      duration: 850,
      easing: Easing.out(Easing.cubic),
    });
  }, [animScale, reducedMotion, ratios]);

  const animatedPolygonProps = useAnimatedProps(() => {
    const pts: string[] = [];
    for (let i = 0; i < ratios.length; i++) {
      const r = maxRadius * ratios[i] * animScale.value;
      const x = center + Math.cos(angles[i]) * r;
      const y = center + Math.sin(angles[i]) * r;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return {
      points: pts.join(' '),
    };
  });

  const gridRings = [0.25, 0.5, 0.75, 1];
  const gridStroke = isDark
    ? 'rgba(148, 163, 184, 0.18)'
    : 'rgba(15, 23, 42, 0.12)';
  const outerRingStroke = isDark
    ? 'rgba(148, 163, 184, 0.30)'
    : 'rgba(15, 23, 42, 0.20)';

  const vertexCoords = useMemo(
    () =>
      normalizedAxes.map((axis, i) => {
        const angle = angles[i];
        const vx = center + Math.cos(angle) * maxRadius * axis.ratio;
        const vy = center + Math.sin(angle) * maxRadius * axis.ratio;
        const sx = center + Math.cos(angle) * maxRadius;
        const sy = center + Math.sin(angle) * maxRadius;
        const lx = center + Math.cos(angle) * labelRadius;
        const ly = center + Math.sin(angle) * labelRadius;

        const cosA = Math.cos(angle);
        const textAnchor: 'start' | 'middle' | 'end' =
          Math.abs(cosA) < 0.22 ? 'middle' : cosA > 0 ? 'start' : 'end';

        return { axis, vx, vy, sx, sy, lx, ly, textAnchor };
      }),
    [angles, center, labelRadius, maxRadius, normalizedAxes]
  );

  return (
    <View style={[styles.container, { width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <SvgLinearGradient id="radarFillGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={strokeAccent} stopOpacity={isDark ? 0.38 : 0.28} />
            <Stop offset="100%" stopColor={colors.accent} stopOpacity={isDark ? 0.18 : 0.14} />
          </SvgLinearGradient>
        </Defs>

        {/* Concentric web polygons */}
        {gridRings.map((ring) => {
          const pts = angles
            .map((a) => {
              const x = center + Math.cos(a) * maxRadius * ring;
              const y = center + Math.sin(a) * maxRadius * ring;
              return `${x.toFixed(1)},${y.toFixed(1)}`;
            })
            .join(' ');
          return (
            <Polygon
              key={ring}
              points={pts}
              fill="none"
              stroke={ring === 1 ? outerRingStroke : gridStroke}
              strokeWidth={ring === 1 ? 1.25 : 1}
              strokeDasharray={ring === 1 ? undefined : '3,3'}
            />
          );
        })}

        {/* Radial axis spokes */}
        {vertexCoords.map((v, i) => (
          <Line
            key={`spoke_${i}`}
            x1={center}
            y1={center}
            x2={v.sx}
            y2={v.sy}
            stroke={gridStroke}
            strokeWidth={1}
          />
        ))}

        {/* Glowing animated mastery polygon */}
        <AnimatedPolygon
          animatedProps={animatedPolygonProps}
          fill="url(#radarFillGrad)"
          stroke={strokeAccent}
          strokeWidth={2.2}
          strokeLinejoin="round"
        />

        {/* Glowing vertex dots */}
        {vertexCoords.map((v, i) => (
          <G key={`vertex_${i}`}>
            <Circle cx={v.vx} cy={v.vy} r={6} fill={strokeAccent} opacity={0.25} />
            <Circle cx={v.vx} cy={v.vy} r={3.4} fill={strokeAccent} />
            <Circle cx={v.vx} cy={v.vy} r={1.4} fill="#FFFFFF" />
          </G>
        ))}

        {/* Labeled vertices */}
        {vertexCoords.map((v, i) => (
          <G key={`label_${i}`}>
            <SvgText
              x={v.lx}
              y={v.ly}
              fill={colors.text}
              fontSize={10.5}
              fontWeight="700"
              textAnchor={v.textAnchor}
              alignmentBaseline="middle"
            >
              {truncateLabel(v.axis.label, 13)}
            </SvgText>
            {showValues ? (
              <SvgText
                x={v.lx}
                y={v.ly + 13}
                fill={strokeAccent}
                fontSize={10}
                fontWeight="800"
                textAnchor={v.textAnchor}
                alignmentBaseline="middle"
              >
                {`${v.axis.pct}%`}
              </SvgText>
            ) : null}
          </G>
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
});
