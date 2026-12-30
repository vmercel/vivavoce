import React, { useEffect, useMemo } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Mic, Sparkles, Square } from 'lucide-react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { FONTS, haptics, RADII, useTheme } from '../../core';

const BAR_COUNT = 16;
const HALF_BARS = BAR_COUNT / 2;
const DEFAULT_LEVELS: number[] = Array.from({ length: BAR_COUNT }, (_, i) => {
  const dist = Math.abs(i - (BAR_COUNT - 1) / 2) / ((BAR_COUNT - 1) / 2);
  return 0.14 + (1 - dist) * 0.14;
});

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface ReactiveBarProps {
  level: number;
  isRecording: boolean;
  index: number;
  idleColor: string;
  activeColor: string;
  peakColor: string;
  maxHeight: number;
}

function ReactiveBar({
  level,
  isRecording,
  index,
  idleColor,
  activeColor,
  peakColor,
  maxHeight,
}: ReactiveBarProps) {
  const heightVal = useSharedValue(6);

  useEffect(() => {
    const clamped = Math.max(0.08, Math.min(1, level));
    const targetH = isRecording
      ? Math.max(6, Math.round(clamped * maxHeight))
      : Math.max(5, Math.round((0.18 + (index % 3) * 0.06) * maxHeight * 0.42));

    heightVal.value = withTiming(targetH, {
      duration: isRecording ? 65 : 320,
      easing: Easing.out(Easing.quad),
    });
  }, [heightVal, index, isRecording, level, maxHeight]);

  const barStyle = useAnimatedStyle(() => ({
    height: heightVal.value,
    opacity: isRecording ? 0.65 + (heightVal.value / maxHeight) * 0.35 : 0.42,
  }));

  const fillColor = !isRecording
    ? idleColor
    : level > 0.72
      ? peakColor
      : activeColor;

  return (
    <Animated.View
      style={[
        styles.waveBar,
        {
          backgroundColor: fillColor,
        },
        barStyle,
      ]}
    />
  );
}

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export interface AudioWaveformOrbProps {
  isRecording: boolean;
  isProcessing?: boolean;
  meteringLevels?: number[];
  durationSec?: number;
  holdToSpeak?: boolean;
  disabled?: boolean;
  size?: number;
  accentColor?: string;
  label?: string;
  onPress?: () => void;
  onPressIn?: () => void;
  onPressOut?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function AudioWaveformOrb({
  isRecording,
  isProcessing = false,
  meteringLevels = DEFAULT_LEVELS,
  durationSec = 0,
  holdToSpeak = false,
  disabled = false,
  size = 82,
  accentColor,
  label,
  onPress,
  onPressIn,
  onPressOut,
  style,
  testID,
}: AudioWaveformOrbProps) {
  const { colors, isDark } = useTheme();
  const reducedMotion = useReducedMotion();

  const primaryTone = accentColor ?? colors.primary;
  const recordingTone = colors.danger;
  const peakTone = '#06E5C3';

  // Normalize to exactly 16 bars
  const levels = useMemo(() => {
    if (meteringLevels.length === BAR_COUNT) {
      return meteringLevels;
    }
    return Array.from({ length: BAR_COUNT }, (_, idx) => {
      const mappedIdx = Math.floor((idx / BAR_COUNT) * meteringLevels.length);
      return meteringLevels[mappedIdx] ?? 0.14;
    });
  }, [meteringLevels]);

  const avgEnergy = useMemo(() => {
    if (!isRecording) return 0;
    const sum = levels.reduce((acc, v) => acc + v, 0);
    return Math.min(1, sum / levels.length);
  }, [isRecording, levels]);

  const pressScale = useSharedValue(1);
  const breathe = useSharedValue(1);
  const outerRipple = useSharedValue(1);
  const outerOpacity = useSharedValue(0.35);
  const energyScale = useSharedValue(1);
  const spinDeg = useSharedValue(0);

  // Idle breathing vs Recording ripple vs Processing spin
  useEffect(() => {
    cancelAnimation(breathe);
    cancelAnimation(outerRipple);
    cancelAnimation(outerOpacity);
    cancelAnimation(spinDeg);

    if (reducedMotion) {
      breathe.value = 1;
      outerRipple.value = 1.12;
      outerOpacity.value = isRecording ? 0.45 : 0.22;
      spinDeg.value = 0;
      return;
    }

    if (isProcessing) {
      breathe.value = withRepeat(
        withSequence(
          withTiming(1.06, { duration: 600, easing: Easing.inOut(Easing.sin) }),
          withTiming(0.96, { duration: 600, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      );
      spinDeg.value = withRepeat(
        withTiming(360, { duration: 1500, easing: Easing.linear }),
        -1,
        false
      );
      outerRipple.value = withTiming(1.16, { duration: 300 });
      outerOpacity.value = withTiming(0.45, { duration: 300 });
      return;
    }

    if (isRecording) {
      breathe.value = withRepeat(
        withSequence(
          withTiming(1.08, { duration: 480, easing: Easing.inOut(Easing.sin) }),
          withTiming(1.0, { duration: 480, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      );
      outerRipple.value = 1.02;
      outerOpacity.value = 0.65;
      outerRipple.value = withRepeat(
        withTiming(1.56, { duration: 1200, easing: Easing.out(Easing.cubic) }),
        -1,
        false
      );
      outerOpacity.value = withRepeat(
        withTiming(0, { duration: 1200, easing: Easing.out(Easing.cubic) }),
        -1,
        false
      );
      return;
    }

    // Idle calm breathing
    breathe.value = withRepeat(
      withSequence(
        withTiming(1.1, { duration: 1800, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.98, { duration: 1800, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
    outerRipple.value = withRepeat(
      withSequence(
        withTiming(1.26, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
        withTiming(1.04, { duration: 2200, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
    outerOpacity.value = withRepeat(
      withSequence(
        withTiming(0.28, { duration: 2200 }),
        withTiming(0.08, { duration: 2200 })
      ),
      -1,
      true
    );
  }, [breathe, isProcessing, isRecording, outerOpacity, outerRipple, reducedMotion, spinDeg]);

  // Live amplitude halo reaction while recording
  useEffect(() => {
    if (!isRecording || reducedMotion) {
      energyScale.value = withTiming(1, { duration: 180 });
      return;
    }
    energyScale.value = withSpring(1 + avgEnergy * 0.34, {
      damping: 14,
      stiffness: 240,
    });
  }, [avgEnergy, energyScale, isRecording, reducedMotion]);

  const orbButtonStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const innerRingStyle = useAnimatedStyle(() => ({
    transform: [{ scale: breathe.value * energyScale.value }],
  }));

  const outerRingStyle = useAnimatedStyle(() => ({
    transform: [{ scale: outerRipple.value }],
    opacity: outerOpacity.value,
  }));

  const spinRingStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spinDeg.value}deg` }],
  }));

  const leftBars = levels.slice(0, HALF_BARS);
  const rightBars = levels.slice(HALF_BARS, BAR_COUNT);
  const ringStageSize = Math.round(size * 1.56);
  const maxBarHeight = Math.round(size * 0.62);

  const orbGradient: readonly [string, string] = isProcessing
    ? ['#8B5CF6', '#06E5C3']
    : isRecording
      ? ['#F43F5E', '#FB7185']
      : [primaryTone, '#0EA5E9'];

  const glowColor = isProcessing
    ? colors.accent
    : isRecording
      ? recordingTone
      : primaryTone;

  const caption =
    label ??
    (isProcessing
      ? 'Analyzing rubric...'
      : isRecording
        ? `REC ${formatDuration(durationSec)}`
        : holdToSpeak
          ? 'Hold to speak'
          : 'Tap to speak');

  const orbShadow: ViewStyle =
    Platform.select({
      ios: {
        backgroundColor: isRecording ? '#F43F5E' : '#06E5C3',
        borderRadius: size / 2,
        shadowColor: glowColor,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: isRecording ? 0.62 : isDark ? 0.45 : 0.28,
        shadowRadius: isRecording ? 22 : 16,
      },
      android: { elevation: isRecording ? 10 : 6 },
      default: {},
    }) ?? {};

  return (
    <View style={[styles.container, style]} testID={testID}>
      <View style={styles.stageRow}>
        {/* Left 8 reactive audio bars */}
        <View style={[styles.barsCluster, { height: maxBarHeight + 8 }]}>
          {leftBars.map((lvl, idx) => (
            <ReactiveBar
              key={`L_${idx}`}
              index={idx}
              level={lvl}
              isRecording={isRecording}
              idleColor={isDark ? 'rgba(6, 229, 195, 0.42)' : 'rgba(0, 168, 143, 0.36)'}
              activeColor={recordingTone}
              peakColor={peakTone}
              maxHeight={maxBarHeight}
            />
          ))}
        </View>

        {/* Central concentric pulsing orb stage */}
        <View
          style={[
            styles.orbStage,
            { width: ringStageSize, height: ringStageSize },
          ]}
        >
          {/* Ambient radial SVG aura */}
          <Svg
            width={ringStageSize}
            height={ringStageSize}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          >
            <Defs>
              <RadialGradient id="orbAura" cx="50%" cy="50%" r="50%">
                <Stop
                  offset="0%"
                  stopColor={glowColor}
                  stopOpacity={isRecording ? 0.42 : 0.26}
                />
                <Stop
                  offset="60%"
                  stopColor={isRecording ? '#06E5C3' : colors.accent}
                  stopOpacity={isRecording ? 0.14 : 0.08}
                />
                <Stop offset="100%" stopColor={glowColor} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle
              cx={ringStageSize / 2}
              cy={ringStageSize / 2}
              r={ringStageSize / 2}
              fill="url(#orbAura)"
            />
          </Svg>

          {/* Outer expanding ripple ring */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.pulseRing,
              {
                width: size + 14,
                height: size + 14,
                borderRadius: (size + 14) / 2,
                borderColor: glowColor,
                borderWidth: isRecording ? 2 : 1.25,
              },
              outerRingStyle,
            ]}
          />

          {/* Inner reactive energy ring */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.pulseRing,
              {
                width: size + 18,
                height: size + 18,
                borderRadius: (size + 18) / 2,
                borderColor: isRecording ? '#06E5C3' : `${primaryTone}88`,
                backgroundColor: isRecording
                  ? 'rgba(244, 63, 94, 0.10)'
                  : 'rgba(6, 229, 195, 0.06)',
                borderWidth: 1.5,
              },
              innerRingStyle,
            ]}
          />

          {/* Processing orbital arc */}
          {isProcessing ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.spinArc,
                {
                  width: size + 24,
                  height: size + 24,
                  borderRadius: (size + 24) / 2,
                  borderTopColor: '#06E5C3',
                  borderRightColor: '#8B5CF6',
                },
                spinRingStyle,
              ]}
            />
          ) : null}

          {/* Tactile central Mic / Stop button */}
          <AnimatedPressable
            disabled={disabled || isProcessing}
            onPress={() => {
              if (holdToSpeak || disabled || isProcessing) return;
              if (isRecording) {
                haptics.micStop();
              } else {
                haptics.micStart();
              }
              onPress?.();
            }}
            onPressIn={() => {
              if (disabled || isProcessing) return;
              pressScale.value = withSpring(0.92, { damping: 16, stiffness: 360 });
              if (holdToSpeak) {
                haptics.micStart();
              }
              onPressIn?.();
            }}
            onPressOut={() => {
              pressScale.value = withSpring(1, { damping: 14, stiffness: 280 });
              if (holdToSpeak) {
                haptics.micStop();
              }
              onPressOut?.();
            }}
            accessibilityRole="button"
            accessibilityLabel={
              isRecording ? 'Stop recording answer' : 'Start recording answer'
            }
            accessibilityState={{ disabled: disabled || isProcessing }}
            style={[orbButtonStyle, orbShadow]}
          >
            <LinearGradient
              colors={[orbGradient[0], orbGradient[1]]}
              start={{ x: 0.1, y: 0 }}
              end={{ x: 0.9, y: 1 }}
              style={[
                styles.orbCore,
                {
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                },
              ]}
            >
              {/* Subtle specular top rim */}
              <View
                pointerEvents="none"
                style={[
                  styles.orbInnerRing,
                  {
                    width: size - 6,
                    height: size - 6,
                    borderRadius: (size - 6) / 2,
                  },
                ]}
              />
              {isProcessing ? (
                <Sparkles size={Math.round(size * 0.36)} color="#FFFFFF" strokeWidth={2.3} />
              ) : isRecording ? (
                <Square
                  size={Math.round(size * 0.32)}
                  color="#FFFFFF"
                  fill="#FFFFFF"
                  strokeWidth={2}
                />
              ) : (
                <Mic
                  size={Math.round(size * 0.38)}
                  color={colors.onPrimary}
                  strokeWidth={2.4}
                />
              )}
            </LinearGradient>
          </AnimatedPressable>
        </View>

        {/* Right 8 reactive audio bars */}
        <View style={[styles.barsCluster, { height: maxBarHeight + 8 }]}>
          {rightBars.map((lvl, idx) => (
            <ReactiveBar
              key={`R_${idx}`}
              index={idx + HALF_BARS}
              level={lvl}
              isRecording={isRecording}
              idleColor={isDark ? 'rgba(6, 229, 195, 0.42)' : 'rgba(0, 168, 143, 0.36)'}
              activeColor={recordingTone}
              peakColor={peakTone}
              maxHeight={maxBarHeight}
            />
          ))}
        </View>
      </View>

      {/* Live status pill below orb */}
      <View
        style={[
          styles.statusPill,
          {
            backgroundColor: isRecording
              ? 'rgba(244, 63, 94, 0.14)'
              : isProcessing
                ? 'rgba(139, 92, 246, 0.16)'
                : colors.surfaceElevated,
            borderColor: isRecording
              ? 'rgba(244, 63, 94, 0.45)'
              : isProcessing
                ? 'rgba(139, 92, 246, 0.45)'
                : colors.border,
          },
        ]}
      >
        <View
          style={[
            styles.statusDot,
            {
              backgroundColor: isRecording
                ? recordingTone
                : isProcessing
                  ? colors.accent
                  : primaryTone,
            },
          ]}
        />
        <Text
          style={[
            styles.statusText,
            {
              color: isRecording
                ? '#FDA4AF'
                : isProcessing
                  ? '#C4B5FD'
                  : colors.textSecondary,
            },
          ]}
        >
          {caption}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  stageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  barsCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  waveBar: {
    width: 3.5,
    borderRadius: 999,
    minHeight: 5,
  },
  orbStage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
  },
  spinArc: {
    position: 'absolute',
    borderWidth: 2.5,
    borderLeftColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  orbCore: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbInnerRing: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  statusText: {
    fontFamily: FONTS.monoBold,
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.3,
  },
});
