import React, { useEffect, useState } from 'react';
import {
  Image,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { EloTier } from '@vivavo/shared';
import { FONTS, RADII } from '../../core';
import { ELO_TIER_STYLES } from './catalog';

const VIVAVO_ICON_SOURCE = require('../../../assets/images/icon.png');
const VIVAVO_SPLASH_SOURCE = require('../../../assets/images/splash-icon.png');

export interface VivavoLogoMarkProps {
  size?: number;
  showGlow?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Official Vivavo sculpted vocal-ribbon logo mark (matches the native iOS/Android app icon).
 */
export function VivavoLogoMark({
  size = 84,
  showGlow = true,
  style,
}: VivavoLogoMarkProps) {
  const radius = Math.round(size * 0.24);
  const framePad = showGlow ? 2 : 0;

  return (
    <View
      style={[
        styles.logoWrap,
        {
          width: size + framePad * 2,
          height: size + framePad * 2,
          borderRadius: radius + framePad,
        },
        style,
      ]}
    >
      {showGlow ? (
        <LinearGradient
          colors={['rgba(6, 229, 195, 0.72)', 'rgba(56, 189, 248, 0.55)', 'rgba(139, 92, 246, 0.72)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: radius + framePad },
          ]}
        />
      ) : null}
      <View
        style={[
          styles.logoInner,
          {
            width: size,
            height: size,
            borderRadius: radius,
          },
        ]}
      >
        <Image
          source={VIVAVO_ICON_SOURCE}
          style={{ width: size, height: size, borderRadius: radius }}
          resizeMode="cover"
          accessibilityLabel="VivaVoce logo"
        />
      </View>
    </View>
  );
}

/**
 * Compact horizontal brand lockup (sculpted mark + VIVAVO wordmark) for headers & nav.
 */
export function VivavoBrandLockup({
  size = 30,
  showTagline = false,
  style,
}: {
  size?: number;
  showTagline?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.lockupRow, style]}>
      <VivavoLogoMark size={size} showGlow />
      <View style={styles.lockupTextCol}>
        <Text style={styles.lockupWordmark}>VIVAVOCE</Text>
        {showTagline ? (
          <Text style={styles.lockupTagline}>SPEAK IT RIGHT · EARN THE BAR</Text>
        ) : null}
      </View>
    </View>
  );
}

/**
 * Seamless branded launch splash bridging the native iOS/Android splash storyboard
 * into an animated Vivavo logo + wordmark reveal.
 */
export function VivavoLaunchSplash({ isAppReady }: { isAppReady: boolean }) {
  const reducedMotion = useReducedMotion();
  const [visible, setVisible] = useState(true);

  const containerOpacity = useSharedValue(1);
  const logoScale = useSharedValue(reducedMotion ? 1 : 0.92);
  const textOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const textTranslateY = useSharedValue(reducedMotion ? 0 : 10);

  useEffect(() => {
    if (!reducedMotion) {
      logoScale.value = withSpring(1, { damping: 16, stiffness: 150 });
      textOpacity.value = withDelay(
        110,
        withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic) })
      );
      textTranslateY.value = withDelay(
        110,
        withTiming(0, { duration: 320, easing: Easing.out(Easing.cubic) })
      );
    }
  }, [logoScale, reducedMotion, textOpacity, textTranslateY]);

  useEffect(() => {
    if (!isAppReady) return;
    const holdMs = reducedMotion ? 180 : 680;
    const timer = setTimeout(() => {
      containerOpacity.value = withTiming(
        0,
        { duration: reducedMotion ? 140 : 320, easing: Easing.out(Easing.cubic) },
        (finished) => {
          if (finished) runOnJS(setVisible)(false);
        }
      );
    }, holdMs);
    return () => clearTimeout(timer);
  }, [containerOpacity, isAppReady, reducedMotion]);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
  }));

  const logoAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: logoScale.value }],
  }));

  const textAnimStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
    transform: [{ translateY: textTranslateY.value }],
  }));

  if (!visible) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.splashOverlay, overlayStyle]}
    >
      <LinearGradient
        colors={['rgba(6, 229, 195, 0.14)', 'transparent', 'rgba(139, 92, 246, 0.16)']}
        start={{ x: 0.15, y: 0.1 }}
        end={{ x: 0.85, y: 0.9 }}
        style={StyleSheet.absoluteFill}
      />

      <Animated.View style={[styles.splashCenter, logoAnimStyle]}>
        <Image
          source={VIVAVO_SPLASH_SOURCE}
          style={styles.splashLogoImg}
          resizeMode="contain"
          accessibilityLabel="VivaVoce splash logo"
        />
      </Animated.View>

      <Animated.View style={[styles.splashBrandText, textAnimStyle]}>
        <Text style={styles.splashWordmark}>VIVAVOCE</Text>
        <Text style={styles.splashTagline}>SPEAK IT RIGHT · EARN THE BAR</Text>
      </Animated.View>
    </Animated.View>
  );
}

export interface TierBadgeProps {
  tier: EloTier;
  elo?: number;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function TierBadge({ tier, elo, compact = false, style }: TierBadgeProps) {
  const token = ELO_TIER_STYLES[tier] ?? ELO_TIER_STYLES.Silver;
  return (
    <View
      style={[
        styles.tierPill,
        compact && styles.tierPillCompact,
        {
          backgroundColor: token.bg,
          borderColor: token.border,
        },
        style,
      ]}
    >
      <View style={[styles.tierDot, { backgroundColor: token.color }]} />
      <Text
        style={[
          styles.tierLabel,
          compact && styles.tierLabelCompact,
          { color: token.color },
        ]}
        numberOfLines={1}
      >
        {token.label}
        {typeof elo === 'number' ? ` · ${elo}` : ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  logoWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoInner: {
    backgroundColor: '#050C16',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  lockupTextCol: {
    gap: 1,
  },
  lockupWordmark: {
    fontFamily: FONTS.display,
    fontSize: 16,
    letterSpacing: 2.2,
    color: '#F8FAFC',
  },
  lockupTagline: {
    fontFamily: FONTS.monoBold,
    fontSize: 8.5,
    letterSpacing: 1.1,
    color: '#06E5C3',
  },
  splashOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#050C16',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  splashCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashLogoImg: {
    width: 180,
    height: 180,
  },
  splashBrandText: {
    position: 'absolute',
    bottom: 96,
    alignItems: 'center',
    gap: 6,
  },
  splashWordmark: {
    fontFamily: FONTS.display,
    fontSize: 28,
    letterSpacing: 6,
    color: '#F8FAFC',
  },
  splashTagline: {
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    letterSpacing: 2.2,
    color: '#06E5C3',
  },
  tierPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  tierPillCompact: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    gap: 4,
  },
  tierDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
  },
  tierLabel: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.2,
  },
  tierLabelCompact: {
    fontSize: 10,
  },
});
