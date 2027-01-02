import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import type { MotionReadout } from '@vivavo/shared';
import { FONTS, RADII } from '../../core';
import { getMotionColor } from './motionTokens';

const SCRAMBLE_CHARS = '#$%29kBeQ7xA&fZ4m!@8p';

function scrambleString(seed: string): string {
  const len = Math.max(12, Math.min(20, seed.length || 16));
  let out = '';
  for (let i = 0; i < len; i++) {
    const idx = Math.floor(Math.random() * SCRAMBLE_CHARS.length);
    out += SCRAMBLE_CHARS[idx];
  }
  return out;
}

/**
 * Curious-Stack-style live state telemetry readout bar sitting directly beneath
 * the animated schematic. Supports live character scrambling (e.g. encrypted payloads)
 * and a crisp status pill badge on the right (`not yours`, `scrambled`, `shared`, `O(1)`).
 */
export function MotionReadoutBar({
  readout,
  beatKey,
}: {
  readout?: MotionReadout;
  beatKey: string;
}) {
  const [liveValue, setLiveValue] = useState(readout?.value ?? '');

  useEffect(() => {
    if (!readout) return;
    setLiveValue(readout.value);
    if (!readout.scramble) return;
    const timer = setInterval(() => {
      setLiveValue(scrambleString(readout.value));
    }, 115);
    return () => clearInterval(timer);
  }, [readout]);

  if (!readout) return null;

  const tone = getMotionColor(readout.tone);
  const badgeTone = getMotionColor(readout.badgeTone ?? readout.tone);

  return (
    <Animated.View
      key={beatKey}
      entering={FadeIn.duration(220)}
      exiting={FadeOut.duration(140)}
      style={[
        styles.container,
        {
          borderColor: tone.stroke,
          backgroundColor: 'rgba(8, 13, 24, 0.94)',
        },
      ]}
    >
      <View style={styles.leftCol}>
        <Text style={styles.label} numberOfLines={1}>
          {readout.label}
        </Text>
        <Text style={[styles.value, { color: tone.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
          {liveValue}
        </Text>
      </View>

      {readout.badge ? (
        <View
          style={[
            styles.badge,
            {
              backgroundColor: badgeTone.badgeBg,
              borderColor: `${badgeTone.stroke}77`,
            },
          ]}
        >
          <Text style={[styles.badgeText, { color: badgeTone.text }]} numberOfLines={1}>
            {readout.badge}
          </Text>
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: RADII.md,
    borderWidth: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  leftCol: {
    flex: 1,
    gap: 3,
  },
  label: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12,
    color: '#94A3B8',
    letterSpacing: 0.1,
  },
  value: {
    fontFamily: FONTS.monoBold,
    fontSize: 19,
    letterSpacing: 0.3,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.sm,
    borderWidth: 1,
    alignSelf: 'center',
  },
  badgeText: {
    fontFamily: FONTS.monoBold,
    fontSize: 11.5,
    letterSpacing: 0.2,
  },
});
