import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Flame,
  Gauge,
  Lightbulb,
  Lock,
  MessageSquareQuote,
  Mic,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { PreviousAttemptRecord, PublicQuestionCard } from '@vivavo/shared';
import { haptics, RADII, RANK_COLORS, SPACING, useTheme } from '../../core';
import { AnimatedButton, GlassCard, RankBadge } from '../../ui';

export interface PreviousAttemptDrawerProps {
  visible: boolean;
  card: PublicQuestionCard | null;
  recommendedLessonTitle?: string;
  onClose: () => void;
  onReAnswer?: () => void;
  onGoToLesson?: () => void;
}

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatAttemptTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return 'Recent attempt';
  }
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  try {
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return date.toDateString();
  }
}

export function PreviousAttemptDrawer({
  visible,
  card,
  recommendedLessonTitle,
  onClose,
  onReAnswer,
  onGoToLesson,
}: PreviousAttemptDrawerProps) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();

  const drawerWidth = Math.min(Math.round(screenWidth * 0.9), 440);
  const [rendered, setRendered] = useState(visible);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const translateX = useSharedValue(-drawerWidth);
  const backdropOpacity = useSharedValue(0);

  // Order attempts newest-first
  const attempts = useMemo<PreviousAttemptRecord[]>(() => {
    const raw = card?.priorAttemptSummary.recentAttempts ?? [];
    return [...raw].sort((a, b) => b.attemptNumber - a.attemptNumber);
  }, [card?.priorAttemptSummary.recentAttempts]);

  // Reset selected attempt when opening or switching cards
  useEffect(() => {
    if (visible) {
      setSelectedIndex(0);
    }
  }, [visible, card?.id]);

  // Smooth spring open / close animation
  useEffect(() => {
    if (visible) {
      setRendered(true);
      translateX.value = withSpring(0, {
        damping: 24,
        stiffness: 260,
        mass: 0.9,
      });
      backdropOpacity.value = withTiming(1, {
        duration: 240,
        easing: Easing.out(Easing.cubic),
      });
    } else if (rendered) {
      translateX.value = withTiming(-drawerWidth, {
        duration: 210,
        easing: Easing.in(Easing.cubic),
      });
      backdropOpacity.value = withTiming(
        0,
        { duration: 200 },
        (finished) => {
          if (finished) {
            runOnJS(setRendered)(false);
          }
        }
      );
    }
  }, [backdropOpacity, drawerWidth, rendered, translateX, visible]);

  const animateOutAndClose = useCallback(() => {
    haptics.swipeSnap();
    translateX.value = withTiming(-drawerWidth, {
      duration: 200,
      easing: Easing.in(Easing.cubic),
    });
    backdropOpacity.value = withTiming(0, { duration: 190 }, (finished) => {
      if (finished) {
        runOnJS(onClose)();
      }
    });
  }, [backdropOpacity, drawerWidth, onClose, translateX]);

  const handleReAnswerPress = useCallback(() => {
    haptics.buttonPress();
    onClose();
    onReAnswer?.();
  }, [onClose, onReAnswer]);

  const handleGoToLessonPress = useCallback(() => {
    haptics.buttonPress();
    onClose();
    onGoToLesson?.();
  }, [onClose, onGoToLesson]);

  const effectiveLessonTitle =
    recommendedLessonTitle ?? card?.recommendedLessonTitle;

  // Swipe Left anywhere on the drawer to dismiss smoothly back to Question Screen
  const swipeLeftGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-14, 24])
        .failOffsetY([-24, 24])
        .onUpdate((e) => {
          // Only allow dragging left (negative) with tiny rubber-band resistance to right
          if (e.translationX <= 0) {
            translateX.value = Math.max(-drawerWidth, e.translationX);
            backdropOpacity.value = interpolate(
              translateX.value,
              [-drawerWidth, 0],
              [0, 1],
              Extrapolation.CLAMP
            );
          } else {
            translateX.value = e.translationX * 0.12;
          }
        })
        .onEnd((e) => {
          const shouldClose = e.translationX < -68 || e.velocityX < -420;
          if (shouldClose) {
            runOnJS(animateOutAndClose)();
          } else {
            translateX.value = withSpring(0, { damping: 22, stiffness: 280 });
            backdropOpacity.value = withTiming(1, { duration: 160 });
          }
        }),
    [animateOutAndClose, backdropOpacity, drawerWidth, translateX]
  );

  const drawerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  if (!rendered || !card) {
    return null;
  }

  const activeAttempt = attempts[selectedIndex] ?? attempts[0] ?? null;
  const rankToken = activeAttempt
    ? RANK_COLORS[activeAttempt.rank] ?? RANK_COLORS.C
    : RANK_COLORS.C;

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents={visible ? 'auto' : 'none'}
      accessibilityViewIsModal
    >
      {/* Blurred Obsidian Backdrop */}
      <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
        <BlurView
          intensity={isDark ? 36 : 28}
          tint={isDark ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
        />
        <Pressable
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: isDark ? 'rgba(4, 7, 13, 0.62)' : 'rgba(11, 18, 32, 0.42)' },
          ]}
          onPress={animateOutAndClose}
          accessibilityRole="button"
          accessibilityLabel="Close previous attempt inspector"
        />
      </Animated.View>

      {/* Slide-In Glass Drawer */}
      <GestureDetector gesture={swipeLeftGesture}>
        <Animated.View
          style={[
            styles.drawerContainer,
            {
              width: drawerWidth,
              backgroundColor: colors.bg,
              borderRightColor: colors.border,
              paddingTop: Math.max(insets.top + 8, 20),
              paddingBottom: Math.max(insets.bottom + 12, 20),
            },
            drawerStyle,
          ]}
        >
          {/* Ambient vertical sheen */}
          <LinearGradient
            colors={
              isDark
                ? ['rgba(6, 229, 195, 0.08)', 'rgba(139, 92, 246, 0.04)', 'transparent']
                : ['rgba(0, 168, 143, 0.06)', 'transparent', 'transparent']
            }
            style={styles.topGradientWash}
            pointerEvents="none"
          />

          {/* Drawer Header */}
          <View style={[styles.headerRow, { borderBottomColor: colors.borderSubtle }]}>
            <View style={styles.headerTextCol}>
              <View style={styles.headerKickerRow}>
                <View style={[styles.kickerDot, { backgroundColor: colors.primary }]} />
                <Text style={[styles.headerKicker, { color: colors.primary }]}>
                  PREVIOUS ATTEMPT
                </Text>
              </View>
              <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
                {card.title}
              </Text>
            </View>

            <Pressable
              onPress={animateOutAndClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close drawer"
              style={[
                styles.closeButton,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                },
              ]}
            >
              <X size={18} color={colors.textSecondary} />
            </Pressable>
          </View>

          {/* Attempt Switcher Pills (if > 1 attempt) */}
          {attempts.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.switcherRow}
              style={styles.switcherScroll}
            >
              {attempts.map((att, idx) => {
                const isSelected = idx === selectedIndex;
                const attRank = RANK_COLORS[att.rank] ?? RANK_COLORS.C;
                return (
                  <Pressable
                    key={att.attemptId}
                    onPress={() => {
                      haptics.tick();
                      setSelectedIndex(idx);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    style={[
                      styles.attemptPill,
                      {
                        backgroundColor: isSelected
                          ? `${colors.primary}20`
                          : colors.surfaceElevated,
                        borderColor: isSelected ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.attemptPillLabel,
                        { color: isSelected ? colors.primary : colors.textSecondary },
                      ]}
                    >
                      Attempt #{att.attemptNumber}
                    </Text>
                    <View
                      style={[
                        styles.attemptPillScoreBadge,
                        { backgroundColor: attRank.bg, borderColor: attRank.border },
                      ]}
                    >
                      <Text style={[styles.attemptPillScoreText, { color: attRank.text }]}>
                        {att.score}%
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {/* Drawer Scrollable Body */}
          <ScrollView
            style={styles.scrollBody}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {activeAttempt ? (
              <>
                {/* 1. Score Hero Card */}
                <GlassCard
                  elevated
                  accentColor={rankToken.border}
                  glow
                  padding={16}
                  style={styles.heroCard}
                >
                  <View style={styles.heroTopRow}>
                    <View style={styles.scoreBlock}>
                      <Text style={[styles.scoreKicker, { color: colors.textMuted }]}>
                        ATTEMPT #{activeAttempt.attemptNumber} ·{' '}
                        {formatAttemptTimestamp(activeAttempt.createdAt).toUpperCase()}
                      </Text>
                      <View style={styles.scoreValueRow}>
                        <Text style={[styles.scoreHeroNumber, { color: colors.text }]}>
                          {activeAttempt.score}
                        </Text>
                        <Text style={[styles.scoreHeroPercent, { color: colors.textSecondary }]}>
                          %
                        </Text>
                        <View
                          style={[
                            styles.passStatusPill,
                            {
                              backgroundColor: activeAttempt.passed
                                ? 'rgba(16, 185, 129, 0.16)'
                                : 'rgba(244, 63, 94, 0.16)',
                              borderColor: activeAttempt.passed
                                ? 'rgba(16, 185, 129, 0.45)'
                                : 'rgba(244, 63, 94, 0.45)',
                            },
                          ]}
                        >
                          {activeAttempt.passed ? (
                            <CheckCircle2 size={12} color="#34D399" />
                          ) : (
                            <XCircle size={12} color="#FB7185" />
                          )}
                          <Text
                            style={[
                              styles.passStatusText,
                              { color: activeAttempt.passed ? '#34D399' : '#FDA4AF' },
                            ]}
                          >
                            {activeAttempt.passed ? 'PASSED' : 'BELOW BAR'}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <RankBadge rank={activeAttempt.rank} size="lg" showLabel glow />
                  </View>

                  {/* Telemetry Metric Grid */}
                  <View
                    style={[
                      styles.telemetryGrid,
                      { borderTopColor: colors.borderSubtle },
                    ]}
                  >
                    <View style={styles.telemetryCell}>
                      <Clock size={13} color={colors.textSecondary} />
                      <Text style={[styles.telemetryValue, { color: colors.text }]}>
                        {formatDuration(activeAttempt.durationSec)}
                      </Text>
                      <Text style={[styles.telemetryLabel, { color: colors.textMuted }]}>
                        Duration
                      </Text>
                    </View>

                    <View style={styles.telemetryCell}>
                      <Gauge size={13} color={colors.primary} />
                      <Text style={[styles.telemetryValue, { color: colors.text }]}>
                        {Math.round(activeAttempt.speakingTelemetry.wpm)}
                      </Text>
                      <Text style={[styles.telemetryLabel, { color: colors.textMuted }]}>
                        WPM
                      </Text>
                    </View>

                    <View style={styles.telemetryCell}>
                      <Flame
                        size={13}
                        color={
                          activeAttempt.speakingTelemetry.fillerRatePct > 6
                            ? colors.warning
                            : colors.success
                        }
                      />
                      <Text style={[styles.telemetryValue, { color: colors.text }]}>
                        {activeAttempt.speakingTelemetry.fillerRatePct.toFixed(1)}%
                      </Text>
                      <Text style={[styles.telemetryLabel, { color: colors.textMuted }]}>
                        Fillers
                      </Text>
                    </View>

                    <View style={styles.telemetryCell}>
                      <ShieldAlert
                        size={13}
                        color={
                          activeAttempt.redFlagCount > 0 ? colors.danger : colors.success
                        }
                      />
                      <Text
                        style={[
                          styles.telemetryValue,
                          {
                            color:
                              activeAttempt.redFlagCount > 0
                                ? colors.danger
                                : colors.text,
                          },
                        ]}
                      >
                        {activeAttempt.redFlagCount}
                      </Text>
                      <Text style={[styles.telemetryLabel, { color: colors.textMuted }]}>
                        Red Flags
                      </Text>
                    </View>
                  </View>

                  {/* Modifier Badges (Hint / Red Flags) */}
                  {activeAttempt.usedHint || activeAttempt.redFlagCount > 0 ? (
                    <View style={styles.modifierRow}>
                      {activeAttempt.usedHint ? (
                        <View style={styles.hintBadge}>
                          <Lightbulb size={12} color="#FBBF24" />
                          <Text style={styles.hintBadgeText}>
                            Hint Used (80% Score Cap)
                          </Text>
                        </View>
                      ) : null}
                      {activeAttempt.redFlagCount > 0 ? (
                        <View style={styles.redFlagBadge}>
                          <AlertTriangle size={12} color="#FB7185" />
                          <Text style={styles.redFlagBadgeText}>
                            {activeAttempt.redFlagCount} Red Flag
                            {activeAttempt.redFlagCount > 1 ? 's' : ''} Triggered
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  ) : null}
                </GlassCard>

                {/* 2. Previous Spoken Transcript Card */}
                <View style={styles.sectionBlock}>
                  <View style={styles.sectionHeaderRow}>
                    <View style={styles.sectionTitleGroup}>
                      <MessageSquareQuote size={15} color={colors.primary} />
                      <Text style={[styles.sectionTitle, { color: colors.text }]}>
                        Previous Spoken Transcript
                      </Text>
                    </View>
                    <Text style={[styles.wordCountText, { color: colors.textMuted }]}>
                      {activeAttempt.speakingTelemetry.wordCount} words
                    </Text>
                  </View>

                  <GlassCard padding={14} style={styles.transcriptCard}>
                    <Text style={[styles.transcriptText, { color: colors.text }]}>
                      "{activeAttempt.transcript}"
                    </Text>
                  </GlassCard>
                </View>

                {/* 3. STRICT ANTI-SPOILER LOCKED MODEL ANSWER CARD */}
                <View style={styles.sectionBlock}>
                  <View
                    style={[
                      styles.lockedCard,
                      {
                        backgroundColor: isDark
                          ? 'rgba(245, 158, 11, 0.08)'
                          : 'rgba(245, 158, 11, 0.09)',
                        borderColor: isDark
                          ? 'rgba(245, 158, 11, 0.36)'
                          : 'rgba(217, 119, 6, 0.38)',
                      },
                    ]}
                  >
                    <View style={styles.lockedHeaderRow}>
                      <View style={styles.padlockBadge}>
                        <Lock size={17} color="#FBBF24" strokeWidth={2.3} />
                      </View>
                      <View style={styles.lockedTitleWrap}>
                        <View style={styles.lockedTitleRow}>
                          <Text style={[styles.lockedTitle, { color: colors.text }]}>
                            Model Answer Locked
                          </Text>
                          <View style={styles.ephemeralTag}>
                            <Text style={styles.ephemeralTagText}>ANTI-SPOILER</Text>
                          </View>
                        </View>
                        <Text
                          style={[styles.lockedBody, { color: colors.textSecondary }]}
                        >
                          Correct answers are only shown right after grading. Re-answer
                          by voice to unlock correction and beat your best score.
                        </Text>
                      </View>
                    </View>

                    {/* Redacted visual lines reinforcing locked state */}
                    <View style={styles.redactedPreview}>
                      <View
                        style={[
                          styles.redactedBar,
                          { width: '92%', backgroundColor: colors.border },
                        ]}
                      />
                      <View
                        style={[
                          styles.redactedBar,
                          { width: '78%', backgroundColor: colors.border },
                        ]}
                      />
                      <View
                        style={[
                          styles.redactedBar,
                          { width: '61%', backgroundColor: colors.border },
                        ]}
                      />
                    </View>

                    {onGoToLesson ? (
                      <View style={styles.lockedActionsRow}>
                        <Pressable
                          onPress={handleReAnswerPress}
                          accessibilityRole="button"
                          accessibilityLabel="Re-Answer by Voice"
                          style={({ pressed }) => [
                            styles.lockedActionCard,
                            {
                              backgroundColor: colors.primary,
                              borderColor: colors.primary,
                            },
                            pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
                          ]}
                        >
                          <View style={styles.lockedActionHeader}>
                            <Mic
                              size={14}
                              color={colors.onPrimary}
                              strokeWidth={2.5}
                            />
                            <Text
                              style={[
                                styles.lockedActionTitle,
                                { color: colors.onPrimary },
                              ]}
                              numberOfLines={1}
                            >
                              Re-Answer by Voice
                            </Text>
                          </View>
                          <Text
                            style={[
                              styles.lockedActionSub,
                              { color: colors.onPrimary, opacity: 0.82 },
                            ]}
                            numberOfLines={1}
                          >
                            Unlock correction
                          </Text>
                        </Pressable>

                        <Pressable
                          onPress={handleGoToLessonPress}
                          accessibilityRole="button"
                          accessibilityLabel={
                            effectiveLessonTitle
                              ? `Go to lesson: ${effectiveLessonTitle}`
                              : 'Go to lesson'
                          }
                          style={({ pressed }) => [
                            styles.lockedActionCard,
                            {
                              backgroundColor: colors.surfaceElevated,
                              borderColor: `${colors.primary}55`,
                            },
                            pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
                          ]}
                        >
                          <View style={styles.lockedActionHeader}>
                            <BookOpen
                              size={14}
                              color={colors.primary}
                              strokeWidth={2.4}
                            />
                            <Text
                              style={[
                                styles.lockedActionTitle,
                                { color: colors.text },
                              ]}
                              numberOfLines={1}
                            >
                              Go to Lesson
                            </Text>
                          </View>
                          <Text
                            style={[
                              styles.lockedActionSub,
                              { color: colors.textSecondary },
                            ]}
                            numberOfLines={1}
                          >
                            {effectiveLessonTitle ?? 'Targeted cheatsheet'}
                          </Text>
                        </Pressable>
                      </View>
                    ) : (
                      <AnimatedButton
                        label="Re-Answer to Unlock"
                        variant="primary"
                        size="md"
                        fullWidth
                        icon={<Mic size={16} color={colors.onPrimary} strokeWidth={2.4} />}
                        onPress={handleReAnswerPress}
                        style={styles.reAnswerBtn}
                      />
                    )}
                  </View>
                </View>
              </>
            ) : (
              <GlassCard padding={20}>
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  No recorded attempts for this question yet.
                </Text>
              </GlassCard>
            )}
          </ScrollView>

          {/* Bottom Swipe-Left Affordance */}
          <Pressable
            onPress={animateOutAndClose}
            style={[
              styles.bottomSwipeHint,
              { borderTopColor: colors.borderSubtle },
            ]}
          >
            <ChevronLeft size={16} color={colors.textMuted} />
            <Text style={[styles.bottomSwipeHintText, { color: colors.textMuted }]}>
              Swipe left or tap outside to return to question
            </Text>
          </Pressable>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  drawerContainer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRightWidth: 1,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 8, height: 0 },
        shadowOpacity: 0.48,
        shadowRadius: 24,
      },
      android: { elevation: 18 },
      default: {},
    }),
  },
  topGradientWash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 180,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm,
    borderBottomWidth: 1,
    gap: 12,
  },
  headerTextCol: {
    flex: 1,
    gap: 3,
  },
  headerKickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  kickerDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
  },
  headerKicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  closeButton: {
    width: 34,
    height: 34,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switcherScroll: {
    maxHeight: 50,
    flexGrow: 0,
  },
  switcherRow: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    paddingBottom: 4,
    gap: 8,
    alignItems: 'center',
  },
  attemptPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingLeft: 11,
    paddingRight: 7,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  attemptPillLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  attemptPillScoreBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  attemptPillScoreText: {
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  scrollBody: {
    flex: 1,
  },
  scrollContent: {
    padding: SPACING.md,
    gap: SPACING.md,
    paddingBottom: 28,
  },
  heroCard: {
    width: '100%',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  scoreBlock: {
    flex: 1,
    gap: 4,
  },
  scoreKicker: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  scoreValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexWrap: 'wrap',
  },
  scoreHeroNumber: {
    fontSize: 44,
    lineHeight: 48,
    fontWeight: '900',
    letterSpacing: -1.4,
    fontVariant: ['tabular-nums'],
  },
  scoreHeroPercent: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 6,
    marginRight: 6,
  },
  passStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  passStatusText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  telemetryGrid: {
    flexDirection: 'row',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    justifyContent: 'space-between',
  },
  telemetryCell: {
    alignItems: 'center',
    gap: 3,
    flex: 1,
  },
  telemetryValue: {
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  telemetryLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  modifierRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  hintBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.42)',
  },
  hintBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FBBF24',
  },
  redFlagBadge: {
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
  redFlagBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FDA4AF',
  },
  sectionBlock: {
    gap: 8,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  wordCountText: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  transcriptCard: {
    width: '100%',
  },
  transcriptText: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: '400',
  },
  lockedCard: {
    borderRadius: RADII.lg,
    borderWidth: 1.2,
    padding: 16,
    gap: 14,
  },
  lockedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  padlockBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedTitleWrap: {
    flex: 1,
    gap: 5,
  },
  lockedTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  lockedTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  ephemeralTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(148, 163, 184, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.3)',
  },
  ephemeralTagText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#CBD5E1',
  },
  lockedBody: {
    fontSize: 13,
    lineHeight: 19,
  },
  redactedPreview: {
    gap: 7,
    opacity: 0.45,
    paddingVertical: 4,
  },
  redactedBar: {
    height: 9,
    borderRadius: 999,
  },
  reAnswerBtn: {
    marginTop: 2,
  },
  lockedActionsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
    marginTop: 2,
  },
  lockedActionCard: {
    flex: 1,
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 3,
    justifyContent: 'center',
  },
  lockedActionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  lockedActionTitle: {
    flex: 1,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  lockedActionSub: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
  },
  bottomSwipeHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 10,
    paddingHorizontal: SPACING.md,
    borderTopWidth: 1,
  },
  bottomSwipeHintText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
