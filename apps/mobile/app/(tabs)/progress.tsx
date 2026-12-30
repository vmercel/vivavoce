import React, { useCallback, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Lock,
  Mic,
  RotateCcw,
  ShieldCheck,
  Snowflake,
  Target,
  TrendingUp,
  Trophy,
  Volume2,
} from 'lucide-react-native';
import type { DomainSlug, RankGrade } from '@vivavo/shared';

import {
  apiClient,
  getDomainColor,
  haptics,
  RADII,
  RANK_COLORS,
  TYPOGRAPHY,
  useTheme,
} from '../../src/core';
import {
  ActivityHeatmap,
  AnimatedButton,
  DomainChip,
  DomainRadarChart,
  GlassCard,
  LevelPill,
  RankBadge,
} from '../../src/ui';
import { TierBadge } from '../../src/features/shared/BrandMark';
import {
  buildLessonHref,
  buildSessionHref,
  formatRelativeTime,
  getFallbackAnalytics,
  LAUNCH_DOMAINS,
} from '../../src/features/shared/catalog';

const RANK_ORDER: RankGrade[] = ['S', 'A', 'B', 'C', 'D', 'F'];

export default function ProgressAnalyticsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [selectedDomain, setSelectedDomain] = useState<DomainSlug>('python');
  const [expandedAttemptId, setExpandedAttemptId] = useState<string | null>(null);

  const analyticsQuery = useQuery({
    queryKey: ['analytics'],
    queryFn: () => apiClient.getAnalytics(),
  });

  useFocusEffect(
    useCallback(() => {
      void analyticsQuery.refetch();
    }, [analyticsQuery.refetch])
  );

  const analytics = analyticsQuery.data ?? getFallbackAnalytics();
  const tabBarClearance = 82 + Math.max(insets.bottom, Platform.OS === 'ios' ? 16 : 10);

  // Resolve selected domain progress & radar axes
  const activeDomainProgress = useMemo(() => {
    const found = analytics.domainProgress.find(
      (d) => d.domainSlug === selectedDomain
    );
    if (found) return found;
    const fallbackMeta =
      LAUNCH_DOMAINS.find((d) => d.slug === selectedDomain) ?? LAUNCH_DOMAINS[0];
    return {
      domainSlug: fallbackMeta.slug,
      elo: 1100,
      tier: 'Silver' as const,
      readinessScore: 0,
      attemptedCount: 0,
      masteredCount: 0,
      sRankCount: 0,
      averageScore: 0,
      topicScores: fallbackMeta.defaultTopics.map((t) => ({
        topicSlug: t.slug,
        topicName: t.name,
        masteryPct: 0,
      })),
    };
  }, [analytics.domainProgress, selectedDomain]);

  const radarAxes = useMemo(
    () =>
      activeDomainProgress.topicScores.map((topic) => ({
        label: topic.topicName,
        value: Math.round(topic.masteryPct),
        fullMark: 100,
      })),
    [activeDomainProgress.topicScores]
  );

  const activeDomainToken = getDomainColor(selectedDomain);

  const totalRanked = useMemo(() => {
    const sum = RANK_ORDER.reduce(
      (acc, rank) => acc + (analytics.rankDistribution?.[rank] ?? 0),
      0
    );
    return Math.max(1, sum);
  }, [analytics.rankDistribution]);

  const wpmStatus = useMemo(() => {
    const wpm = Math.round(analytics.speakingSummary.avgWpm);
    if (wpm === 0) return { label: 'No data yet', color: colors.textMuted };
    if (wpm >= 125 && wpm <= 168) return { label: 'Optimal pace', color: colors.success };
    if (wpm < 125) return { label: 'Slightly slow', color: colors.warning };
    return { label: 'Slightly fast', color: colors.warning };
  }, [analytics.speakingSummary.avgWpm, colors.success, colors.textMuted, colors.warning]);

  const fillerStatus = useMemo(() => {
    const pct = analytics.speakingSummary.avgFillerRatePct;
    if (analytics.totalAttempts === 0) return { label: 'No data yet', color: colors.textMuted };
    if (pct <= 3) return { label: 'Crisp delivery', color: colors.success };
    if (pct <= 6) return { label: 'Watch fillers', color: colors.warning };
    return { label: 'High filler rate', color: colors.danger };
  }, [
    analytics.speakingSummary.avgFillerRatePct,
    analytics.totalAttempts,
    colors.danger,
    colors.success,
    colors.textMuted,
    colors.warning,
  ]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: tabBarClearance },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={analyticsQuery.isRefetching}
            onRefresh={() => {
              haptics.tick();
              void analyticsQuery.refetch();
            }}
            tintColor={colors.primary}
          />
        }
      >
        {/* Header */}
        <View style={styles.headerBlock}>
          <View style={styles.titleRow}>
            <BarChart3 size={21} color={colors.primary} />
            <Text style={[TYPOGRAPHY.h1, { color: colors.text }]}>
              Progress & Analytics
            </Text>
          </View>
          <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
            Strict rubric mastery, speaking telemetry & anti-spoiler attempt log
          </Text>
        </View>

        {/* Top 4-Card KPI Strip (2x2 Grid) */}
        <View style={styles.kpiGrid}>
          <GlassCard elevated accentColor={colors.primary} padding={14} style={styles.kpiCard}>
            <View style={styles.kpiTop}>
              <Target size={14} color={colors.primary} />
              <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>
                READINESS
              </Text>
            </View>
            <Text style={[styles.kpiValue, { color: colors.primary }]}>
              {analytics.overallReadiness}%
            </Text>
            <Text style={[styles.kpiFoot, { color: colors.textSecondary }]}>
              Bar-raiser index
            </Text>
          </GlassCard>

          <GlassCard elevated accentColor="#FBBF24" padding={14} style={styles.kpiCard}>
            <View style={styles.kpiTop}>
              <Trophy size={14} color="#FBBF24" />
              <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>
                S-RANK RATE
              </Text>
            </View>
            <Text style={[styles.kpiValue, { color: '#FCD34D' }]}>
              {Math.round(analytics.sRankRatePct)}%
            </Text>
            <Text style={[styles.kpiFoot, { color: colors.textSecondary }]}>
              95+ strict answers
            </Text>
          </GlassCard>

          <GlassCard elevated padding={14} style={styles.kpiCard}>
            <View style={styles.kpiTop}>
              <Mic size={14} color={colors.accent} />
              <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>
                ATTEMPTS
              </Text>
            </View>
            <Text style={[styles.kpiValue, { color: colors.text }]}>
              {analytics.totalAttempts}
            </Text>
            <Text style={[styles.kpiFoot, { color: colors.textSecondary }]}>
              {analytics.dueReviewCount} due FSRS
            </Text>
          </GlassCard>

          <GlassCard elevated padding={14} style={styles.kpiCard}>
            <View style={styles.kpiTop}>
              <Flame size={14} color="#F59E0B" />
              <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>
                STREAK
              </Text>
            </View>
            <View style={styles.streakValueRow}>
              <Text style={[styles.kpiValue, { color: colors.text }]}>
                {analytics.currentStreakDays}d
              </Text>
              <View
                style={[
                  styles.freezeBadge,
                  {
                    backgroundColor: 'rgba(56, 189, 248, 0.14)',
                    borderColor: 'rgba(56, 189, 248, 0.42)',
                  },
                ]}
              >
                <Snowflake size={11} color="#38BDF8" />
                <Text style={styles.freezeText}>{analytics.streakFreezes}</Text>
              </View>
            </View>
            <Text style={[styles.kpiFoot, { color: colors.textSecondary }]}>
              Best {analytics.longestStreakDays}d · Freezes
            </Text>
          </GlassCard>
        </View>

        {/* Per-Domain Skill Radar Chart */}
        <GlassCard elevated accentColor={activeDomainToken.primary} padding={16}>
          <View style={styles.cardHeaderRow}>
            <View>
              <Text style={[TYPOGRAPHY.h3, { color: colors.text }]}>
                Domain Skill Radar
              </Text>
              <Text style={[styles.cardSub, { color: colors.textSecondary }]}>
                Topic mastery across rubric dimensions
              </Text>
            </View>
            <TierBadge
              tier={activeDomainProgress.tier}
              elo={activeDomainProgress.elo}
              compact
            />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.radarChips}
          >
            {LAUNCH_DOMAINS.map((d) => (
              <DomainChip
                key={d.slug}
                domainSlug={d.slug}
                label={d.shortName}
                size="md"
                active={selectedDomain === d.slug}
                onPress={() => setSelectedDomain(d.slug)}
              />
            ))}
          </ScrollView>

          <DomainRadarChart
            axes={radarAxes}
            accentColor={activeDomainToken.primary}
            size={262}
            showValues
            style={styles.radarChart}
          />

          <View
            style={[
              styles.radarSummaryStrip,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <View style={styles.radarStat}>
              <Text style={[styles.radarStatVal, { color: activeDomainToken.primary }]}>
                {activeDomainProgress.readinessScore}%
              </Text>
              <Text style={[styles.radarStatLbl, { color: colors.textMuted }]}>
                Readiness
              </Text>
            </View>
            <View style={styles.radarStat}>
              <Text style={[styles.radarStatVal, { color: colors.text }]}>
                {Math.round(activeDomainProgress.averageScore)}
              </Text>
              <Text style={[styles.radarStatLbl, { color: colors.textMuted }]}>
                Avg Score
              </Text>
            </View>
            <View style={styles.radarStat}>
              <Text style={[styles.radarStatVal, { color: '#FCD34D' }]}>
                {activeDomainProgress.sRankCount}
              </Text>
              <Text style={[styles.radarStatLbl, { color: colors.textMuted }]}>
                S-Ranks
              </Text>
            </View>
            <View style={styles.radarStat}>
              <Text style={[styles.radarStatVal, { color: colors.text }]}>
                {activeDomainProgress.masteredCount}
              </Text>
              <Text style={[styles.radarStatLbl, { color: colors.textMuted }]}>
                Mastered
              </Text>
            </View>
          </View>
        </GlassCard>

        {/* 28-Day Consistency Heatmap */}
        <GlassCard elevated padding={16}>
          <ActivityHeatmap
            data={analytics.activityHeatmap}
            days={28}
            title="28-Day Consistency Heatmap"
            streakDays={analytics.currentStreakDays}
          />
        </GlassCard>

        {/* Strict Score Distribution (S / A / B / C / D / F) */}
        <GlassCard elevated padding={16}>
          <View style={styles.cardHeaderRow}>
            <View>
              <Text style={[TYPOGRAPHY.h3, { color: colors.text }]}>
                Strict Rank Distribution
              </Text>
              <Text style={[styles.cardSub, { color: colors.textSecondary }]}>
                S (95+) · A (85+) · B (75+) · C/D/F below bar
              </Text>
            </View>
            <TrendingUp size={17} color={colors.primary} />
          </View>

          <View style={styles.distList}>
            {RANK_ORDER.map((rank) => {
              const count = analytics.rankDistribution?.[rank] ?? 0;
              const pct =
                analytics.totalAttempts > 0
                  ? Math.round((count / totalRanked) * 100)
                  : 0;
              const token = RANK_COLORS[rank];

              return (
                <View key={rank} style={styles.distRow}>
                  <RankBadge rank={rank} size="xs" glow={false} />
                  <View
                    style={[
                      styles.distTrack,
                      { backgroundColor: colors.surfaceMuted },
                    ]}
                  >
                    <View
                      style={[
                        styles.distFill,
                        {
                          width: `${count > 0 ? Math.max(6, pct) : 0}%`,
                          backgroundColor: token.border,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.distCount, { color: colors.text }]}>
                    {count}
                  </Text>
                  <Text style={[styles.distPct, { color: colors.textMuted }]}>
                    {pct}%
                  </Text>
                </View>
              );
            })}
          </View>
        </GlassCard>

        {/* Top Recurring Red Flags */}
        <GlassCard
          elevated
          accentColor={
            analytics.recurringRedFlags.length > 0 ? colors.danger : colors.success
          }
          padding={16}
        >
          <View style={styles.cardHeaderRow}>
            <View>
              <View style={styles.inlineIconTitle}>
                <AlertTriangle
                  size={16}
                  color={
                    analytics.recurringRedFlags.length > 0
                      ? colors.danger
                      : colors.success
                  }
                />
                <Text style={[TYPOGRAPHY.h3, { color: colors.text }]}>
                  Top Recurring Red Flags
                </Text>
              </View>
              <Text style={[styles.cardSub, { color: colors.textSecondary }]}>
                Misconceptions that cap your score — eliminate them directly
              </Text>
            </View>
          </View>

          {analytics.recurringRedFlags.length === 0 ? (
            <View
              style={[
                styles.emptyFlagBox,
                {
                  backgroundColor: colors.successGlow,
                  borderColor: `${colors.success}55`,
                },
              ]}
            >
              <ShieldCheck size={18} color={colors.success} />
              <Text style={[styles.emptyFlagText, { color: colors.text }]}>
                No recurring red flags detected yet. Keep speaking crisp, specific mechanisms!
              </Text>
            </View>
          ) : (
            <View style={styles.redFlagList}>
              {analytics.recurringRedFlags.map((rf, idx) => (
                <View
                  key={`${rf.questionId}_${idx}`}
                  style={[
                    styles.redFlagRow,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: 'rgba(244, 63, 94, 0.34)',
                    },
                  ]}
                >
                  <View style={styles.redFlagCopy}>
                    <View style={styles.redFlagMetaRow}>
                      <DomainChip domainSlug={rf.domainSlug} size="sm" />
                      <View
                        style={[
                          styles.flagCountPill,
                          {
                            backgroundColor: colors.dangerGlow,
                            borderColor: colors.danger,
                          },
                        ]}
                      >
                        <Text style={styles.flagCountText}>{rf.count}x hit</Text>
                      </View>
                    </View>
                    <Text style={[styles.redFlagLabel, { color: colors.text }]}>
                      {rf.label}
                    </Text>
                    {rf.recommendedLessonTitle ? (
                      <View style={styles.lessonHintRow}>
                        <BookOpen size={11} color={colors.primary} />
                        <Text
                          style={[
                            styles.lessonHintText,
                            { color: colors.textSecondary },
                          ]}
                          numberOfLines={1}
                        >
                          Lesson: {rf.recommendedLessonTitle}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.dualActionRow}>
                    <AnimatedButton
                      label="Re-Answer"
                      variant="danger"
                      size="sm"
                      icon={<RotateCcw size={13} color="#FFFFFF" />}
                      onPress={() =>
                        router.push(
                          buildSessionHref(rf.domainSlug, {
                            mode: 'domain',
                            questionId: rf.questionId,
                          })
                        )
                      }
                      style={styles.dualActionBtn}
                    />
                    <AnimatedButton
                      label="Study Lesson"
                      variant="secondary"
                      size="sm"
                      icon={<BookOpen size={13} color={colors.primary} />}
                      onPress={() =>
                        router.push(
                          buildLessonHref(rf.domainSlug, {
                            lessonId: rf.recommendedLessonId,
                            returnToQuestionId: rf.questionId,
                          })
                        )
                      }
                      style={styles.dualActionBtn}
                    />
                  </View>
                </View>
              ))}
            </View>
          )}
        </GlassCard>

        {/* Voice & Speaking Telemetry Card */}
        <GlassCard elevated padding={16}>
          <View style={styles.cardHeaderRow}>
            <View>
              <View style={styles.inlineIconTitle}>
                <Volume2 size={16} color={colors.primary} />
                <Text style={[TYPOGRAPHY.h3, { color: colors.text }]}>
                  Voice & Speaking Telemetry
                </Text>
              </View>
              <Text style={[styles.cardSub, { color: colors.textSecondary }]}>
                Executive pacing & verbal precision metrics
              </Text>
            </View>
          </View>

          <View style={styles.telemetryGrid}>
            <View
              style={[
                styles.telemetryTile,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.borderSubtle,
                },
              ]}
            >
              <Text style={[styles.telemetryLabel, { color: colors.textMuted }]}>
                AVG PACE
              </Text>
              <Text style={[styles.telemetryVal, { color: colors.text }]}>
                {Math.round(analytics.speakingSummary.avgWpm)}
                <Text style={[styles.telemetryUnit, { color: colors.textMuted }]}>
                  {' '}WPM
                </Text>
              </Text>
              <Text style={[styles.telemetryCue, { color: wpmStatus.color }]}>
                {wpmStatus.label}
              </Text>
            </View>

            <View
              style={[
                styles.telemetryTile,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.borderSubtle,
                },
              ]}
            >
              <Text style={[styles.telemetryLabel, { color: colors.textMuted }]}>
                FILLER RATE
              </Text>
              <Text style={[styles.telemetryVal, { color: colors.text }]}>
                {analytics.speakingSummary.avgFillerRatePct.toFixed(1)}%
              </Text>
              <Text style={[styles.telemetryCue, { color: fillerStatus.color }]}>
                {fillerStatus.label}
              </Text>
            </View>

            <View
              style={[
                styles.telemetryTile,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.borderSubtle,
                },
              ]}
            >
              <Text style={[styles.telemetryLabel, { color: colors.textMuted }]}>
                AVG LENGTH
              </Text>
              <Text style={[styles.telemetryVal, { color: colors.text }]}>
                {Math.round(analytics.speakingSummary.avgDurationSec)}s
              </Text>
              <Text style={[styles.telemetryCue, { color: colors.textSecondary }]}>
                Per answer
              </Text>
            </View>
          </View>

          {typeof analytics.speakingSummary.avgCommunicationScore === 'number' ||
          typeof analytics.speakingSummary.avgArticulationScore === 'number' ? (
            <View style={[styles.telemetryGrid, { marginTop: 10 }]}>
              <View
                style={[
                  styles.telemetryTile,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              >
                <Text style={[styles.telemetryLabel, { color: colors.textMuted }]}>
                  COMMUNICATION
                </Text>
                <Text style={[styles.telemetryVal, { color: colors.text }]}>
                  {analytics.speakingSummary.avgCommunicationScore ?? '—'}
                  <Text style={[styles.telemetryUnit, { color: colors.textMuted }]}>
                    /100
                  </Text>
                </Text>
                <Text
                  style={[
                    styles.telemetryCue,
                    {
                      color:
                        (analytics.speakingSummary.avgCommunicationScore ?? 0) >= 75
                          ? colors.success
                          : colors.warning,
                    },
                  ]}
                >
                  {(analytics.speakingSummary.avgCommunicationScore ?? 0) >= 85
                    ? 'Executive'
                    : (analytics.speakingSummary.avgCommunicationScore ?? 0) >= 70
                      ? 'Clear'
                      : 'Needs Polish'}
                </Text>
              </View>

              <View
                style={[
                  styles.telemetryTile,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              >
                <Text style={[styles.telemetryLabel, { color: colors.textMuted }]}>
                  ARTICULATION
                </Text>
                <Text style={[styles.telemetryVal, { color: colors.text }]}>
                  {analytics.speakingSummary.avgArticulationScore ?? '—'}
                  <Text style={[styles.telemetryUnit, { color: colors.textMuted }]}>
                    /100
                  </Text>
                </Text>
                <Text
                  style={[
                    styles.telemetryCue,
                    {
                      color:
                        (analytics.speakingSummary.avgArticulationScore ?? 0) >= 80
                          ? colors.success
                          : colors.warning,
                    },
                  ]}
                >
                  {(analytics.speakingSummary.avgArticulationScore ?? 0) >= 80
                    ? 'Crisp Diction'
                    : 'Watch Slips'}
                </Text>
              </View>
            </View>
          ) : null}
        </GlassCard>

        {/* Attempt History — STRICT ANTI-SPOILER ENFORCED */}
        <View style={styles.historySection}>
          <View style={styles.historyHeader}>
            <Text style={[TYPOGRAPHY.h2, { color: colors.text }]}>
              Attempt History
            </Text>
            <View
              style={[
                styles.antiSpoilerTag,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                },
              ]}
            >
              <Lock size={11} color={colors.warning} />
              <Text style={[styles.antiSpoilerTagText, { color: colors.textSecondary }]}>
                Anti-Spoiler Active
              </Text>
            </View>
          </View>

          {analytics.recentHistory.length === 0 ? (
            <GlassCard elevated padding={20}>
              <Text style={[styles.emptyHistoryTitle, { color: colors.text }]}>
                No spoken attempts logged yet
              </Text>
              <Text
                style={[
                  styles.emptyHistorySub,
                  { color: colors.textSecondary },
                ]}
              >
                Your transcripts, strict scores, and improvement deltas will appear here after your first voice drill.
              </Text>
              <AnimatedButton
                label="Start Voice Sprint"
                size="md"
                fullWidth
                rightIcon={<ArrowRight size={16} color={colors.onPrimary} />}
                onPress={() =>
                  router.push(
                    buildSessionHref('daily-sprint', { mode: 'daily-sprint' })
                  )
                }
                style={{ marginTop: 14 }}
              />
            </GlassCard>
          ) : (
            <View style={styles.historyList}>
              {analytics.recentHistory.map((item) => {
                const isExpanded = expandedAttemptId === item.attemptId;
                const deltaVsBest = item.score - item.bestScoreForQuestion;
                const isPersonalBest = item.score >= item.bestScoreForQuestion;

                return (
                  <GlassCard
                    key={item.attemptId}
                    elevated
                    padding={14}
                  >
                    <Pressable
                      onPress={() => {
                        haptics.tick();
                        setExpandedAttemptId((prev) =>
                          prev === item.attemptId ? null : item.attemptId
                        );
                      }}
                      accessibilityRole="button"
                      style={styles.attemptTopPress}
                    >
                      <RankBadge rank={item.rank} size="md" glow={item.rank === 'S'} />

                      <View style={styles.attemptCenter}>
                        <View style={styles.attemptMetaRow}>
                          <DomainChip domainSlug={item.domainSlug} size="sm" />
                          <LevelPill level={item.level} compact />
                          <Text
                            style={[
                              styles.attemptTime,
                              { color: colors.textMuted },
                            ]}
                          >
                            {formatRelativeTime(item.createdAt)}
                          </Text>
                        </View>

                        <Text
                          style={[styles.attemptTitle, { color: colors.text }]}
                          numberOfLines={2}
                        >
                          {item.questionTitle}
                        </Text>

                        <View style={styles.attemptScoreRow}>
                          <Text
                            style={[
                              styles.attemptScoreVal,
                              { color: colors.text },
                            ]}
                          >
                            {item.score}/100
                          </Text>
                          <Text
                            style={[
                              styles.attemptBestDelta,
                              {
                                color: isPersonalBest
                                  ? colors.success
                                  : colors.textSecondary,
                              },
                            ]}
                          >
                            {isPersonalBest
                              ? `★ Personal Best (${item.bestScoreForQuestion})`
                              : `Best: ${item.bestScoreForQuestion} (${deltaVsBest})`}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.expandChevron}>
                        {isExpanded ? (
                          <ChevronUp size={18} color={colors.textSecondary} />
                        ) : (
                          <ChevronDown size={18} color={colors.textSecondary} />
                        )}
                      </View>
                    </Pressable>

                    {/* Expandable User Transcript ONLY (Zero Model Answer Exposure) */}
                    {isExpanded ? (
                      <View
                        style={[
                          styles.transcriptBox,
                          {
                            backgroundColor: colors.surfaceMuted,
                            borderColor: colors.borderSubtle,
                          },
                        ]}
                      >
                        <View style={styles.transcriptHeader}>
                          <Text
                            style={[
                              styles.transcriptKicker,
                              { color: colors.textMuted },
                            ]}
                          >
                            YOUR SPOKEN TRANSCRIPT · ATTEMPT #{item.attemptNumber}
                          </Text>
                          <View style={styles.transcriptMiniStats}>
                            <Clock size={11} color={colors.textMuted} />
                            <Text
                              style={[
                                styles.transcriptMiniText,
                                { color: colors.textMuted },
                              ]}
                            >
                              {Math.round(item.durationSec)}s ·{' '}
                              {Math.round(item.speakingTelemetry.wpm)} wpm
                            </Text>
                          </View>
                        </View>
                        <Text
                          style={[
                            styles.transcriptBody,
                            { color: colors.text },
                          ]}
                        >
                          “{item.transcript}”
                        </Text>
                      </View>
                    ) : null}

                    {/* Anti-Spoiler Locked Model Answer Notice + Re-Answer & Study Lesson CTAs */}
                    <View
                      style={[
                        styles.lockedFooter,
                        { borderTopColor: colors.borderSubtle },
                      ]}
                    >
                      <View
                        style={[
                          styles.lockedPill,
                          {
                            backgroundColor: 'rgba(245, 158, 11, 0.10)',
                            borderColor: 'rgba(245, 158, 11, 0.32)',
                          },
                        ]}
                      >
                        <Lock size={12} color="#FBBF24" />
                        <Text
                          style={[styles.lockedPillText, { color: '#FCD34D' }]}
                          numberOfLines={2}
                        >
                          🔒 Model answer locked — Re-answer to view correction
                        </Text>
                      </View>

                      {item.recommendedLessonTitle ? (
                        <View style={styles.lessonHintRow}>
                          <BookOpen size={11} color={colors.primary} />
                          <Text
                            style={[
                              styles.lessonHintText,
                              { color: colors.textSecondary },
                            ]}
                            numberOfLines={1}
                          >
                            Target lesson: {item.recommendedLessonTitle}
                          </Text>
                        </View>
                      ) : null}

                      <View style={styles.dualActionRow}>
                        <AnimatedButton
                          label="Re-Answer"
                          variant="primary"
                          size="sm"
                          icon={<RotateCcw size={13} color={colors.onPrimary} />}
                          onPress={() =>
                            router.push(
                              buildSessionHref(item.domainSlug, {
                                mode: 'domain',
                                questionId: item.questionId,
                              })
                            )
                          }
                          style={styles.dualActionBtn}
                        />
                        <AnimatedButton
                          label="Study Lesson"
                          variant="secondary"
                          size="sm"
                          icon={<BookOpen size={13} color={colors.primary} />}
                          onPress={() =>
                            router.push(
                              buildLessonHref(item.domainSlug, {
                                lessonId: item.recommendedLessonId,
                                returnToQuestionId: item.questionId,
                              })
                            )
                          }
                          style={styles.dualActionBtn}
                        />
                      </View>
                    </View>
                  </GlassCard>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 16,
  },
  headerBlock: {
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerSubtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: '48.4%',
  },
  kpiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  kpiValue: {
    fontSize: 26,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    marginTop: 6,
  },
  kpiFoot: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  streakValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  freezeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  freezeText: {
    color: '#7DD3FC',
    fontSize: 11,
    fontWeight: '800',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  inlineIconTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardSub: {
    fontSize: 12,
    marginTop: 2,
  },
  radarChips: {
    gap: 8,
    paddingVertical: 12,
  },
  radarChart: {
    marginVertical: 4,
  },
  radarSummaryStrip: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingVertical: 10,
    marginTop: 6,
  },
  radarStat: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  radarStatVal: {
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  radarStatLbl: {
    fontSize: 10,
    fontWeight: '700',
  },
  distList: {
    gap: 9,
    marginTop: 14,
  },
  distRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  distTrack: {
    flex: 1,
    height: 10,
    borderRadius: RADII.pill,
    overflow: 'hidden',
  },
  distFill: {
    height: '100%',
    borderRadius: RADII.pill,
  },
  distCount: {
    width: 24,
    textAlign: 'right',
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  distPct: {
    width: 34,
    textAlign: 'right',
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  emptyFlagBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
    marginTop: 12,
  },
  emptyFlagText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  redFlagList: {
    gap: 10,
    marginTop: 12,
  },
  redFlagRow: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
    gap: 10,
  },
  redFlagCopy: {
    gap: 6,
  },
  redFlagMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  flagCountPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  flagCountText: {
    color: '#FDA4AF',
    fontSize: 10,
    fontWeight: '800',
  },
  redFlagLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
  telemetryGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  telemetryTile: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 11,
    gap: 4,
  },
  telemetryLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  telemetryVal: {
    fontSize: 18,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  telemetryUnit: {
    fontSize: 11,
    fontWeight: '700',
  },
  telemetryCue: {
    fontSize: 11,
    fontWeight: '700',
  },
  historySection: {
    gap: 12,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  antiSpoilerTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  antiSpoilerTagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  emptyHistoryTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  emptyHistorySub: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  historyList: {
    gap: 12,
  },
  attemptTopPress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  attemptCenter: {
    flex: 1,
    gap: 5,
  },
  attemptMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  attemptTime: {
    fontSize: 11,
    fontWeight: '600',
  },
  attemptTitle: {
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 19,
  },
  attemptScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  attemptScoreVal: {
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  attemptBestDelta: {
    fontSize: 11,
    fontWeight: '700',
  },
  expandChevron: {
    paddingLeft: 2,
  },
  transcriptBox: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
    marginTop: 12,
    gap: 6,
  },
  transcriptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  transcriptKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  transcriptMiniStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  transcriptMiniText: {
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  transcriptBody: {
    fontSize: 13,
    lineHeight: 19,
    fontStyle: 'italic',
  },
  lockedFooter: {
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 11,
    gap: 9,
  },
  lockedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  lockedPillText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '700',
  },
  lessonHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 2,
  },
  lessonHintText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
  },
  dualActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dualActionBtn: {
    flex: 1,
  },
});
