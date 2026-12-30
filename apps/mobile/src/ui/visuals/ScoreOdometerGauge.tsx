import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient as SvgLinearGradient,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import type { RankGrade } from '@vivavo/shared';
import { FONTS, haptics, RADII, RANK_COLORS, useTheme } from '../../core';
import { RankBadge } from '../primitives';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface ParticleSpec {
  id: number;
  angleRad: number;
  distance: number;
  size: number;
  color: string;
  delayMs: number;
}

interface CelebrationParticleProps {
  spec: ParticleSpec;
  active: boolean;
  center: number;
}

function CelebrationParticle({ spec, active, center }: CelebrationParticleProps) {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (!active) {
      progress.value = 0;
      return;
    }
    progress.value = 0;
    progress.value = withDelay(
      spec.delayMs,
      withTiming(1, {
        duration: 950,
        easing: Easing.out(Easing.cubic),
      })
    );
  }, [active, progress, spec.delayMs]);

  const style = useAnimatedStyle(() => {
    const dx = Math.cos(spec.angleRad) * spec.distance * progress.value;
    const dy = Math.sin(spec.angleRad) * spec.distance * progress.value;
    const scale = progress.value < 0.25 ? progress.value * 4.4 : (1 - progress.value) * 1.35;
    const opacity = progress.value < 0.15 ? progress.value * 6 : Math.max(0, 1 - progress.value);

    return {
      transform: [{ translateX: dx }, { translateY: dy }, { scale: Math.max(0, scale) }],
      opacity,
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.particle,
        {
          left: center - spec.size / 2,
          top: center - spec.size / 2,
          width: spec.size,
          height: spec.size,
          borderRadius: spec.size / 2,
          backgroundColor: spec.color,
        },
        style,
      ]}
    />
  );
}

export interface ScoreOdometerGaugeProps {
  score: number;
  rank: RankGrade;
  previousBestScore?: number | null;
  isNewBest?: boolean;
  size?: number;
  strokeWidth?: number;
  animateOnMount?: boolean;
  onAnimationComplete?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function ScoreOdometerGauge({
  score,
  rank,
  previousBestScore = null,
  isNewBest = false,
  size = 216,
  strokeWidth = 14,
  animateOnMount = true,
  onAnimationComplete,
  style,
}: ScoreOdometerGaugeProps) {
  const { colors, isDark } = useTheme();
  const reducedMotion = useReducedMotion();

  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));
  const rankToken = RANK_COLORS[rank] ?? RANK_COLORS.C;
  const shouldCelebrate = clampedScore >= 85 && !reducedMotion;

  const [displayScore, setDisplayScore] = useState(
    animateOnMount && !reducedMotion ? 0 : clampedScore
  );
  const [burstActive, setBurstActive] = useState(false);

  const sweep = useSharedValue(animateOnMount && !reducedMotion ? 0 : clampedScore);
  const badgeScale = useSharedValue(animateOnMount && !reducedMotion ? 0.25 : 1);
  const badgeOpacity = useSharedValue(animateOnMount && !reducedMotion ? 0 : 1);
  const shakeX = useSharedValue(0);

  const onCompleteRef = useRef(onAnimationComplete);
  onCompleteRef.current = onAnimationComplete;

  // Sweep gauge + numeric odometer ticker + tactile haptics
  useEffect(() => {
    setBurstActive(false);

    if (!animateOnMount || reducedMotion) {
      sweep.value = clampedScore;
      badgeScale.value = 1;
      badgeOpacity.value = 1;
      setDisplayScore(clampedScore);
      onCompleteRef.current?.();
      return;
    }

    const durationMs = 1050;
    sweep.value = 0;
    badgeScale.value = 0.2;
    badgeOpacity.value = 0;
    setDisplayScore(0);

    sweep.value = withTiming(clampedScore, {
      duration: durationMs,
      easing: Easing.out(Easing.cubic),
    });

    const startTs = Date.now();
    let lastTicked = -1;
    let frameId: ReturnType<typeof setInterval> | null = null;

    frameId = setInterval(() => {
      const elapsed = Date.now() - startTs;
      const t = Math.min(1, elapsed / durationMs);
      // Cubic ease-out matches SVG arc sweep
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(eased * clampedScore);
      setDisplayScore(current);

      if (current !== lastTicked && current % 7 === 0 && t < 0.96) {
        lastTicked = current;
        haptics.scoreTick();
      }

      if (t >= 1) {
        if (frameId !== null) {
          clearInterval(frameId);
          frameId = null;
        }
        setDisplayScore(clampedScore);

        // Rank stamp slam
        badgeOpacity.value = withTiming(1, { duration: 140 });
        badgeScale.value = withSequence(
          withSpring(1.22, { damping: 10, stiffness: 320 }),
          withSpring(1, { damping: 14, stiffness: 240 })
        );

        if (clampedScore >= 85) {
          haptics.rankSlam();
          setBurstActive(true);
        } else if (clampedScore < 55) {
          haptics.errorShake();
          shakeX.value = withSequence(
            withTiming(-7, { duration: 55 }),
            withTiming(7, { duration: 55 }),
            withTiming(-5, { duration: 55 }),
            withTiming(4, { duration: 55 }),
            withTiming(0, { duration: 55 })
          );
        } else {
          haptics.swipeSnap();
        }

        onCompleteRef.current?.();
      }
    }, 24);

    return () => {
      if (frameId !== null) {
        clearInterval(frameId);
      }
    };
  }, [animateOnMount, badgeOpacity, badgeScale, clampedScore, reducedMotion, shakeX, sweep]);

  const center = size / 2;
  const radius = (size - strokeWidth - 18) / 2;
  const circumference = 2 * Math.PI * radius;
  // 270-degree open telemetry dial (0.75 of full circumference)
  const arcFraction = 0.75;
  const arcLength = circumference * arcFraction;
  const gapLength = circumference * (1 - arcFraction);

  const animatedArcProps = useAnimatedProps(() => {
    const filled = (sweep.value / 100) * arcLength;
    return {
      strokeDashoffset: arcLength - filled,
    };
  });

  const badgeAnimatedStyle = useAnimatedStyle(() => ({
    opacity: badgeOpacity.value,
    transform: [{ scale: badgeScale.value }],
  }));

  const containerShakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  // 25 subtle perimeter calibration ticks around the 270-degree sweep
  const ticks = useMemo(() => {
    const count = 25;
    const outerR = radius + strokeWidth * 0.65 + 4;
    const innerR = outerR - 4;
    return Array.from({ length: count }, (_, idx) => {
      const deg = 135 + (idx / (count - 1)) * 270;
      const rad = (deg * Math.PI) / 180;
      const isMajor = idx % 6 === 0;
      return {
        x1: center + Math.cos(rad) * (isMajor ? innerR - 2 : innerR),
        y1: center + Math.sin(rad) * (isMajor ? innerR - 2 : innerR),
        x2: center + Math.cos(rad) * outerR,
        y2: center + Math.sin(rad) * outerR,
        isMajor,
      };
    });
  }, [center, radius, strokeWidth]);

  // 14 celebratory burst particles for S/A scores (>= 85)
  const particles = useMemo<ParticleSpec[]>(() => {
    const palette =
      rank === 'S'
        ? ['#FBBF24', '#FDE68A', '#06E5C3', '#F59E0B']
        : ['#06E5C3', '#38BDF8', '#A78BFA', '#34D399'];

    return Array.from({ length: 14 }, (_, idx) => ({
      id: idx,
      angleRad: (idx / 14) * Math.PI * 2 + (idx % 2) * 0.14,
      distance: size * 0.44 + (idx % 3) * 14,
      size: idx % 3 === 0 ? 8 : 5.5,
      color: palette[idx % palette.length],
      delayMs: (idx % 4) * 45,
    }));
  }, [rank, size]);

  const trackColor = isDark
    ? 'rgba(148, 163, 184, 0.14)'
    : 'rgba(15, 23, 42, 0.09)';

  const secondaryArcColor =
    rank === 'S'
      ? '#F59E0B'
      : rank === 'A'
        ? '#0EA5E9'
        : rank === 'B'
          ? '#8B5CF6'
          : rankToken.border;

  const delta =
    typeof previousBestScore === 'number' ? clampedScore - previousBestScore : null;

  return (
    <Animated.View style={[styles.wrapper, containerShakeStyle, style]}>
      <View style={[styles.dialContainer, { width: size, height: size }]}>
        {/* Celebratory particle bursts when score >= 85 */}
        {shouldCelebrate
          ? particles.map((p) => (
              <CelebrationParticle
                key={p.id}
                spec={p}
                active={burstActive}
                center={center}
              />
            ))
          : null}

        <Svg width={size} height={size}>
          <Defs>
            <RadialGradient id="rankHaloGrad" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={rankToken.border} stopOpacity={isDark ? 0.28 : 0.18} />
              <Stop offset="58%" stopColor={rankToken.border} stopOpacity={0.07} />
              <Stop offset="100%" stopColor={rankToken.border} stopOpacity={0} />
            </RadialGradient>
            <SvgLinearGradient id="gaugeArcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor={secondaryArcColor} />
              <Stop offset="100%" stopColor={rankToken.border} />
            </SvgLinearGradient>
          </Defs>

          {/* Glowing rank halo */}
          <Circle cx={center} cy={center} r={size * 0.48} fill="url(#rankHaloGrad)" />

          {/* Perimeter tick marks */}
          {ticks.map((t, i) => (
            <Line
              key={i}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={
                t.isMajor
                  ? isDark
                    ? 'rgba(248, 250, 252, 0.34)'
                    : 'rgba(15, 23, 42, 0.28)'
                  : isDark
                    ? 'rgba(148, 163, 184, 0.18)'
                    : 'rgba(15, 23, 42, 0.12)'
              }
              strokeWidth={t.isMajor ? 1.8 : 1}
              strokeLinecap="round"
            />
          ))}

          {/* Track arc */}
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={trackColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${arcLength} ${gapLength}`}
            fill="none"
            rotation={135}
            originX={center}
            originY={center}
          />

          {/* Active swept score arc */}
          <AnimatedCircle
            cx={center}
            cy={center}
            r={radius}
            stroke="url(#gaugeArcGrad)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${arcLength} ${circumference}`}
            animatedProps={animatedArcProps}
            fill="none"
            rotation={135}
            originX={center}
            originY={center}
          />
        </Svg>

        {/* Centered numeric odometer + rank stamp */}
        <View pointerEvents="none" style={styles.centerContent}>
          <Text style={[styles.scoreKicker, { color: colors.textMuted }]}>
            RUBRIC SCORE
          </Text>
          <View style={styles.scoreNumberRow}>
            <Text style={[styles.scoreValue, { color: colors.text }]}>
              {displayScore}
            </Text>
            <Text style={[styles.scoreUnit, { color: colors.textSecondary }]}>
              %
            </Text>
          </View>
          <Animated.View style={[styles.rankStampWrap, badgeAnimatedStyle]}>
            <RankBadge rank={rank} size="md" showLabel glow />
          </Animated.View>
        </View>
      </View>

      {/* Personal-best delta callout pill */}
      {isNewBest && delta !== null && delta > 0 ? (
        <View
          style={[
            styles.deltaPill,
            {
              backgroundColor: 'rgba(16, 185, 129, 0.16)',
              borderColor: 'rgba(16, 185, 129, 0.45)',
            },
          ]}
        >
          <Text style={[styles.deltaText, { color: '#34D399' }]}>
            {previousBestScore}% → {clampedScore}%  +{delta} pts NEW BEST
          </Text>
        </View>
      ) : isNewBest ? (
        <View
          style={[
            styles.deltaPill,
            {
              backgroundColor: rankToken.bg,
              borderColor: rankToken.border,
            },
          ]}
        >
          <Text style={[styles.deltaText, { color: rankToken.text }]}>
            FIRST RECORDED BENCHMARK
          </Text>
        </View>
      ) : typeof previousBestScore === 'number' ? (
        <View
          style={[
            styles.deltaPill,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.deltaText, { color: colors.textSecondary }]}>
            Personal Best remains {previousBestScore}%
          </Text>
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dialContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  particle: {
    position: 'absolute',
  },
  centerContent: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 14,
  },
  scoreKicker: {
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
    letterSpacing: 1.25,
    marginBottom: 2,
  },
  scoreNumberRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  scoreValue: {
    fontFamily: FONTS.display,
    fontSize: 48,
    lineHeight: 52,
    letterSpacing: -1.6,
    fontVariant: ['tabular-nums'],
  },
  scoreUnit: {
    fontFamily: FONTS.heading,
    fontSize: 20,
    marginTop: 7,
    marginLeft: 2,
  },
  rankStampWrap: {
    marginTop: 4,
  },
  deltaPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  deltaText: {
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    letterSpacing: 0.4,
    fontVariant: ['tabular-nums'],
  },
});
