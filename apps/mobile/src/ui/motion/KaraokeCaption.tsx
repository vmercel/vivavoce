import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { MotionAccent } from '@vivavo/shared';
import { FONTS, RADII } from '../../core';
import { getMotionColor } from './motionTokens';

/**
 * Live word-by-word karaoke caption strip matching the bottom subtitles in
 * Curious Stack reels: shows a focused 4-6 word window at a time with the
 * active spoken word highlighted in glowing accent color.
 */
export function KaraokeCaption({
  text,
  accent,
  isPlaying,
  durationMs,
  beatKey,
}: {
  text: string;
  accent: MotionAccent;
  isPlaying: boolean;
  durationMs: number;
  beatKey: string;
}) {
  const words = useMemo(
    () =>
      text
        .trim()
        .split(/\s+/)
        .filter(Boolean),
    [text]
  );

  const [wordIdx, setWordIdx] = useState(0);

  useEffect(() => {
    setWordIdx(0);
  }, [beatKey, text]);

  useEffect(() => {
    if (!isPlaying || words.length <= 1) return;
    const stepMs = Math.max(170, Math.min(420, Math.floor((durationMs * 0.84) / words.length)));
    const timer = setInterval(() => {
      setWordIdx((prev) => (prev < words.length - 1 ? prev + 1 : prev));
    }, stepMs);
    return () => clearInterval(timer);
  }, [durationMs, isPlaying, words.length, beatKey]);

  const token = getMotionColor(accent);

  // Show a crisp 5-word sliding chunk centered around the currently spoken word
  const chunkSize = 5;
  const chunkIdx = Math.floor(wordIdx / chunkSize);
  const start = chunkIdx * chunkSize;
  const visibleWords = words.slice(start, start + chunkSize);

  if (words.length === 0) return null;

  return (
    <View style={styles.wrap} pointerEvents="none">
      <View style={styles.pill}>
        <Text style={styles.line} numberOfLines={2}>
          {visibleWords.map((w, i) => {
            const globalIdx = start + i;
            const isCurrent = globalIdx === wordIdx;
            const isSpoken = globalIdx < wordIdx;
            return (
              <Text
                key={`${beatKey}_${globalIdx}`}
                style={[
                  styles.word,
                  isCurrent
                    ? { color: token.text, fontFamily: FONTS.heading }
                    : isSpoken
                      ? { color: '#F8FAFC' }
                      : { color: '#94A3B8' },
                ]}
              >
                {i > 0 ? ' ' : ''}
                {w}
              </Text>
            );
          })}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    minHeight: 40,
  },
  pill: {
    backgroundColor: 'rgba(11, 17, 30, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADII.pill,
  },
  line: {
    textAlign: 'center',
    lineHeight: 21,
  },
  word: {
    fontFamily: FONTS.semiBold,
    fontSize: 15.5,
    letterSpacing: -0.1,
  },
});
