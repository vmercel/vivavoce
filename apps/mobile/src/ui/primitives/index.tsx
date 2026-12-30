import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  LinearGradient as SvgLinearGradient,
  Stop,
} from 'react-native-svg';
import {
  LEVEL_METADATA,
  type DifficultyLevel,
  type DomainSlug,
  type RankGrade,
} from '@vivavo/shared';
import {
  AURORA_GRADIENTS,
  FONTS,
  getDomainColor,
  haptics,
  LEVEL_COLORS,
  RADII,
  RANK_COLORS,
  useTheme,
} from '../../core';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/* ============================================================================
 * 1. GlassCard — Midnight Aurora Obsidian Elevated Surface
 * ========================================================================== */

export interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  elevated?: boolean;
  accentColor?: string;
  glow?: boolean;
  padding?: number;
  borderRadius?: number;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
}

export function GlassCard({
  children,
  style,
  contentStyle,
  elevated = false,
  accentColor,
  glow = false,
  padding = 16,
  borderRadius = RADII.lg,
  onPress,
  accessibilityLabel,
  testID,
}: GlassCardProps) {
  const { colors, isDark } = useTheme();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const bgColor = elevated ? colors.surfaceElevated : colors.surface;
  const borderColor = accentColor ? `${accentColor}58` : colors.border;

  // Solid opaque backgroundColor always accompanies iOS shadowOpacity -> zero warnings
  const shadowShellStyle: ViewStyle =
    glow && accentColor
      ? Platform.select({
          ios: {
            backgroundColor: bgColor,
            borderRadius,
            shadowColor: accentColor,
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: isDark ? 0.28 : 0.16,
            shadowRadius: 18,
          },
          android: {
            backgroundColor: bgColor,
            borderRadius,
            elevation: 6,
          },
          default: {
            backgroundColor: bgColor,
            borderRadius,
          },
        }) ?? { backgroundColor: bgColor, borderRadius }
      : Platform.select({
          ios: {
            backgroundColor: bgColor,
            borderRadius,
            shadowColor: '#02040A',
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: isDark ? 0.42 : 0.08,
            shadowRadius: 14,
          },
          android: {
            backgroundColor: bgColor,
            borderRadius,
            elevation: elevated ? 4 : 2,
          },
          default: {
            backgroundColor: bgColor,
            borderRadius,
          },
        }) ?? { backgroundColor: bgColor, borderRadius };

  const specularColors: [string, string, string] = accentColor
    ? [`${accentColor}08`, `${accentColor}88`, `${accentColor}08`]
    : isDark
      ? ['rgba(255, 255, 255, 0.02)', 'rgba(255, 255, 255, 0.16)', 'rgba(255, 255, 255, 0.02)']
      : ['rgba(255, 255, 255, 0.4)', 'rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.4)'];

  const cardBody = (
    <View
      style={[shadowShellStyle, !onPress ? style : undefined]}
      testID={!onPress ? testID : undefined}
    >
      <View
        style={[
          styles.glassCardInner,
          {
            backgroundColor: bgColor,
            borderColor,
            borderRadius,
          },
        ]}
      >
        {/* Subtle Midnight Aurora sapphire depth sheen on dark elevated cards */}
        {isDark ? (
          <LinearGradient
            pointerEvents="none"
            colors={
              elevated
                ? ['rgba(56, 189, 248, 0.055)', 'rgba(14, 20, 36, 0)', 'rgba(139, 92, 246, 0.045)']
                : ['rgba(255, 255, 255, 0.03)', 'rgba(14, 20, 36, 0)', 'rgba(6, 229, 195, 0.018)']
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}

        {/* Luminous top hairline specular bevel */}
        <LinearGradient
          pointerEvents="none"
          colors={specularColors}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.glassSpecularRim}
        />

        <View style={[{ padding }, contentStyle]}>{children}</View>
      </View>
    </View>
  );

  if (!onPress) {
    return cardBody;
  }

  return (
    <AnimatedPressable
      onPress={() => {
        haptics.tick();
        onPress();
      }}
      onPressIn={() => {
        scale.value = withSpring(0.98, { damping: 18, stiffness: 320 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { damping: 16, stiffness: 280 });
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={[animatedStyle, style]}
    >
      {cardBody}
    </AnimatedPressable>
  );
}

/* ============================================================================
 * 2. AnimatedButton — Aurora Jewel CTA & Luminous Hairline Secondary
 * ========================================================================== */

export type AnimatedButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type AnimatedButtonSize = 'sm' | 'md' | 'lg';

export interface AnimatedButtonProps {
  label?: string;
  title?: string;
  onPress?: () => void;
  variant?: AnimatedButtonVariant;
  size?: AnimatedButtonSize;
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
  haptic?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

const BUTTON_HEIGHTS: Record<AnimatedButtonSize, number> = {
  sm: 38,
  md: 48,
  lg: 56,
};

const BUTTON_FONT_SIZES: Record<AnimatedButtonSize, number> = {
  sm: 13,
  md: 15,
  lg: 16,
};

export function AnimatedButton({
  label,
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  icon,
  rightIcon,
  fullWidth = false,
  haptic = true,
  style,
  textStyle,
  accessibilityLabel,
  testID,
}: AnimatedButtonProps) {
  const { colors, isDark } = useTheme();
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  const displayLabel = label ?? title ?? '';
  const isInactive = disabled || loading;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const height = BUTTON_HEIGHTS[size];
  const fontSize = BUTTON_FONT_SIZES[size];
  const paddingHorizontal = size === 'sm' ? 12 : size === 'lg' ? 20 : 16;
  const radius = size === 'sm' ? RADII.sm : RADII.md;

  const textColor =
    variant === 'primary'
      ? colors.onPrimary
      : variant === 'danger'
        ? '#FFFFFF'
        : variant === 'secondary'
          ? colors.text
          : colors.primary;

  const content = (
    <View style={[styles.buttonInner, { height, paddingHorizontal }]}>
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <>
          {icon ? <View style={styles.buttonIconLeft}>{icon}</View> : null}
          {displayLabel ? (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.84}
              ellipsizeMode="tail"
              style={[
                styles.buttonText,
                { color: textColor, fontSize },
                textStyle,
              ]}
            >
              {displayLabel}
            </Text>
          ) : null}
          {rightIcon ? <View style={styles.buttonIconRight}>{rightIcon}</View> : null}
        </>
      )}
    </View>
  );

  const gradientColors: readonly [string, string, ...string[]] | null =
    variant === 'primary'
      ? isDark
        ? AURORA_GRADIENTS.primaryCta
        : ['#00B89C', '#0284C7']
      : variant === 'danger'
        ? AURORA_GRADIENTS.dangerAlert
        : null;

  // Opaque backgroundColor accompanies iOS shadowOpacity -> zero transparent shadow warnings
  const containerGlow: ViewStyle =
    variant === 'primary' && !isInactive && gradientColors
      ? Platform.select({
          ios: {
            backgroundColor: gradientColors[0],
            borderRadius: radius,
            shadowColor: colors.primary,
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: isDark ? 0.34 : 0.2,
            shadowRadius: 16,
          },
          android: { elevation: 5 },
          default: {},
        }) ?? {}
      : {};

  return (
    <AnimatedPressable
      disabled={isInactive}
      onPress={() => {
        if (isInactive) return;
        if (haptic) haptics.buttonPress();
        onPress?.();
      }}
      onPressIn={() => {
        if (isInactive) return;
        scale.value = withSpring(0.965, { damping: 18, stiffness: 360 });
        opacity.value = withTiming(0.92, { duration: 80 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { damping: 16, stiffness: 300 });
        opacity.value = withTiming(1, { duration: 120 });
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? displayLabel}
      accessibilityState={{ disabled: isInactive, busy: loading }}
      testID={testID}
      style={[
        animatedStyle,
        containerGlow,
        fullWidth && styles.fullWidth,
        isInactive && styles.disabledOpacity,
        style,
      ]}
    >
      {gradientColors ? (
        <LinearGradient
          colors={[...gradientColors]}
          locations={gradientColors.length === 3 ? [0, 0.58, 1] : undefined}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.buttonGradient, { borderRadius: radius }]}
        >
          {/* Precision specular highlight rim on CTA buttons */}
          <View pointerEvents="none" style={styles.buttonTopHighlight} />
          {content}
        </LinearGradient>
      ) : (
        <View
          style={[
            styles.buttonSurface,
            {
              borderRadius: radius,
              backgroundColor:
                variant === 'secondary' ? colors.surfaceElevated : 'transparent',
              borderColor: variant === 'secondary' ? colors.border : 'transparent',
              borderWidth: variant === 'secondary' ? 1 : 0,
            },
          ]}
        >
          {variant === 'secondary' && isDark ? (
            <View pointerEvents="none" style={styles.secondaryTopHighlight} />
          ) : null}
          {content}
        </View>
      )}
    </AnimatedPressable>
  );
}

/* ============================================================================
 * 3. RankBadge
 * ========================================================================== */

export type RankBadgeSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export interface RankBadgeProps {
  rank: RankGrade;
  size?: RankBadgeSize;
  showLabel?: boolean;
  glow?: boolean;
  style?: StyleProp<ViewStyle>;
}

const RANK_SIZES: Record<
  RankBadgeSize,
  { box: number; font: number; radius: number; labelSize: number }
> = {
  xs: { box: 22, font: 12, radius: 6, labelSize: 9.5 },
  sm: { box: 28, font: 14, radius: 8, labelSize: 10 },
  md: { box: 38, font: 19, radius: 11, labelSize: 11 },
  lg: { box: 52, font: 26, radius: 14, labelSize: 12 },
  xl: { box: 68, font: 36, radius: 18, labelSize: 13 },
};

export function RankBadge({
  rank,
  size = 'md',
  showLabel = false,
  glow = true,
  style,
}: RankBadgeProps) {
  const { colors } = useTheme();
  const token = RANK_COLORS[rank] ?? RANK_COLORS.C;
  const dims = RANK_SIZES[size];

  // Opaque surface host ensures crisp iOS glow with zero transparent shadow warnings
  const glowStyle: ViewStyle = glow
    ? Platform.select({
        ios: {
          backgroundColor: colors.surface,
          borderRadius: dims.radius,
          shadowColor: token.border,
          shadowOffset: { width: 0, height: 0 },
          shadowOpacity: rank === 'S' ? 0.65 : 0.44,
          shadowRadius: dims.box * 0.34,
        },
        android: {
          backgroundColor: colors.surface,
          borderRadius: dims.radius,
          elevation: rank === 'S' ? 8 : 4,
        },
        default: {
          backgroundColor: colors.surface,
          borderRadius: dims.radius,
        },
      }) ?? {}
    : {};

  return (
    <View style={[styles.rankWrapper, style]}>
      <View style={glowStyle}>
        <View
          style={[
            styles.rankBox,
            {
              width: dims.box,
              height: dims.box,
              borderRadius: dims.radius,
              backgroundColor: token.bg,
              borderColor: token.border,
            },
          ]}
        >
          <Text
            style={[
              styles.rankLetter,
              {
                fontSize: dims.font,
                color: token.text,
              },
            ]}
          >
            {rank}
          </Text>
        </View>
      </View>
      {showLabel ? (
        <Text
          style={[
            styles.rankLabel,
            { fontSize: dims.labelSize, color: token.text },
          ]}
        >
          {token.label}
        </Text>
      ) : null}
    </View>
  );
}

/* ============================================================================
 * 4. LevelPill
 * ========================================================================== */

export interface LevelPillProps {
  level: DifficultyLevel;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function LevelPill({ level, compact = false, style }: LevelPillProps) {
  const token = LEVEL_COLORS[level];
  const meta = LEVEL_METADATA[level];
  const text = compact ? `L${level}` : meta?.shortName ?? token.shortLabel;

  return (
    <View
      style={[
        styles.pillBase,
        {
          backgroundColor: token.bg,
          borderColor: token.border,
        },
        style,
      ]}
    >
      <View style={[styles.pillDot, { backgroundColor: token.dot }]} />
      <Text
        style={[
          compact ? styles.pillTextMono : styles.pillText,
          { color: token.text },
        ]}
        numberOfLines={1}
      >
        {text}
      </Text>
    </View>
  );
}

/* ============================================================================
 * 5. DomainChip
 * ========================================================================== */

export interface DomainChipProps {
  domainSlug: DomainSlug | string;
  label?: string;
  active?: boolean;
  size?: 'sm' | 'md';
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function DomainChip({
  domainSlug,
  label,
  active = false,
  size = 'sm',
  onPress,
  style,
}: DomainChipProps) {
  const token = getDomainColor(domainSlug);
  const displayLabel = label ?? token.shortLabel;

  const chipBody = (
    <View
      style={[
        styles.pillBase,
        size === 'md' && styles.pillMedium,
        {
          backgroundColor: active ? `${token.primary}2B` : token.bg,
          borderColor: active ? token.primary : token.border,
        },
        !onPress ? style : undefined,
      ]}
    >
      <View
        style={[
          styles.pillDot,
          {
            backgroundColor: token.primary,
            width: size === 'md' ? 7 : 6,
            height: size === 'md' ? 7 : 6,
          },
        ]}
      />
      <Text
        style={[
          styles.pillText,
          size === 'md' && styles.pillTextMedium,
          { color: token.primary },
        ]}
        numberOfLines={1}
      >
        {displayLabel}
      </Text>
    </View>
  );

  if (!onPress) {
    return chipBody;
  }

  return (
    <Pressable
      onPress={() => {
        haptics.tick();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={displayLabel}
      style={style}
    >
      {chipBody}
    </Pressable>
  );
}

/* ============================================================================
 * 6. ProgressRing
 * ========================================================================== */

export interface ProgressRingProps {
  /** Progress percentage from 0 to 100. */
  progress: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  secondaryColor?: string;
  trackColor?: string;
  label?: string;
  sublabel?: string;
  animated?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function ProgressRing({
  progress,
  size = 64,
  strokeWidth = 6,
  color,
  secondaryColor,
  trackColor,
  label,
  sublabel,
  animated = true,
  style,
}: ProgressRingProps) {
  const { colors, isDark } = useTheme();
  const reducedMotion = useReducedMotion();

  const clamped = Math.max(0, Math.min(100, progress));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const primaryStroke = color ?? colors.primary;
  const endStroke = secondaryColor ?? colors.accent;
  const ringTrack =
    trackColor ?? (isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.1)');

  const animProgress = useSharedValue(animated && !reducedMotion ? 0 : clamped);

  useEffect(() => {
    if (!animated || reducedMotion) {
      animProgress.value = clamped;
      return;
    }
    animProgress.value = withTiming(clamped, {
      duration: 750,
      easing: Easing.out(Easing.cubic),
    });
  }, [animated, animProgress, clamped, reducedMotion]);

  const animatedProps = useAnimatedProps(() => {
    const offset = circumference * (1 - animProgress.value / 100);
    return {
      strokeDashoffset: offset,
    };
  });

  const gradId = `ringGrad_${size}_${strokeWidth}`;

  return (
    <View
      style={[
        styles.progressRingContainer,
        { width: size, height: size },
        style,
      ]}
    >
      <Svg width={size} height={size}>
        <Defs>
          <SvgLinearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={primaryStroke} />
            <Stop offset="100%" stopColor={endStroke} />
          </SvgLinearGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={ringTrack}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={`url(#${gradId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={animatedProps}
          fill="none"
          rotation={-90}
          originX={size / 2}
          originY={size / 2}
        />
      </Svg>
      <View pointerEvents="none" style={styles.progressRingCenter}>
        {label !== undefined ? (
          <Text
            style={[
              styles.progressRingLabel,
              {
                color: colors.text,
                fontSize: Math.max(11, Math.round(size * 0.21)),
              },
            ]}
            numberOfLines={1}
          >
            {label}
          </Text>
        ) : null}
        {sublabel ? (
          <Text
            style={[
              styles.progressRingSublabel,
              {
                color: colors.textSecondary,
                fontSize: Math.max(9, Math.round(size * 0.14)),
              },
            ]}
            numberOfLines={1}
          >
            {sublabel}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  glassCardInner: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  glassSpecularRim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
  },
  fullWidth: {
    width: '100%',
  },
  disabledOpacity: {
    opacity: 0.48,
  },
  buttonGradient: {
    overflow: 'hidden',
  },
  buttonTopHighlight: {
    position: 'absolute',
    top: 0,
    left: 10,
    right: 10,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.34)',
  },
  secondaryTopHighlight: {
    position: 'absolute',
    top: 0,
    left: 10,
    right: 10,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
  },
  buttonSurface: {
    overflow: 'hidden',
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontFamily: FONTS.heading,
    letterSpacing: 0.15,
  },
  buttonIconLeft: {
    marginRight: 8,
  },
  buttonIconRight: {
    marginLeft: 8,
  },
  rankWrapper: {
    alignItems: 'center',
    gap: 5,
  },
  rankBox: {
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankLetter: {
    fontFamily: FONTS.display,
    letterSpacing: -0.6,
  },
  rankLabel: {
    fontFamily: FONTS.monoBold,
    letterSpacing: 0.45,
    textTransform: 'uppercase',
  },
  pillBase: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 6,
  },
  pillMedium: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pillDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
  },
  pillText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 11,
    letterSpacing: 0.25,
  },
  pillTextMono: {
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    letterSpacing: 0.35,
  },
  pillTextMedium: {
    fontSize: 13,
  },
  progressRingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressRingCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  progressRingLabel: {
    fontFamily: FONTS.monoBold,
    fontVariant: ['tabular-nums'],
  },
  progressRingSublabel: {
    fontFamily: FONTS.bodySemiBold,
    marginTop: 1,
  },
});
