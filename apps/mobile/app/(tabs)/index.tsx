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
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BookOpen,
  Brain,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Crown,
  Flame,
  Gift,
  Mic,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react-native';

import {
  apiClient,
  getDomainColor,
  haptics,
  RADII,
  TYPOGRAPHY,
  useAuthStore,
  useTheme,
} from '../../src/core';
import { GlassCard, ProgressRing } from '../../src/ui';
import { TierBadge, VivavoBrandLockup } from '../../src/features/shared/BrandMark';
import { UpgradeModal } from '../../src/features/billing/UpgradeModal';
import {
  buildLessonHref,
  buildSessionHref,
  formatCountdownLabel,
  getFallbackAnalytics,
  getFallbackBillingStatus,
  getFallbackDomains,
  getTimeGreeting,
} from '../../src/features/shared/catalog';

export default function HomeDojoScreen() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);

  const analyticsQuery = useQuery({
    queryKey: ['analytics'],
    queryFn: () => apiClient.getAnalytics(),
  });

  const domainsQuery = useQuery({
    queryKey: ['domains'],
    queryFn: () => apiClient.getDomains(),
  });

  const billingQuery = useQuery({
    queryKey: ['billing'],
    queryFn: () => apiClient.getBillingStatus(),
  });

  useFocusEffect(
    useCallback(() => {
      void analyticsQuery.refetch();
      void domainsQuery.refetch();
      void billingQuery.refetch();
    }, [analyticsQuery.refetch, domainsQuery.refetch, billingQuery.refetch])
  );

  const analytics = analyticsQuery.data ?? getFallbackAnalytics();
  const billing = billingQuery.data ?? getFallbackBillingStatus(user?.displayName);
  const isPro = billing.tier === 'pro' || billing.tier === 'team';
  const domains = useMemo(() => {
    const list =
      domainsQuery.data && domainsQuery.data.length > 0
        ? domainsQuery.data
        : getFallbackDomains();

    // Prioritize user's selected focus domains first in the carousel
    const focusSet = new Set(user?.targetDomains ?? []);
    if (focusSet.size === 0) return list;
    return [...list].sort((a, b) => {
      const aFocus = focusSet.has(a.slug) ? 0 : 1;
      const bFocus = focusSet.has(b.slug) ? 0 : 1;
      return aFocus - bFocus;
    });
  }, [domainsQuery.data, user?.targetDomains]);

  const isRefreshing =
    analyticsQuery.isRefetching ||
    domainsQuery.isRefetching ||
    billingQuery.isRefetching;
  const countdownText = formatCountdownLabel(user?.targetInterviewDate);
  const tabBarClearance = 82 + Math.max(insets.bottom, Platform.OS === 'ios' ? 16 : 10);

  const handleRefresh = () => {
    haptics.tick();
    void analyticsQuery.refetch();
    void domainsQuery.refetch();
    void billingQuery.refetch();
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      {/* Midnight Aurora Multi-Stop Ambient Backdrop */}
      <LinearGradient
        pointerEvents="none"
        colors={
          isDark
            ? [
                'rgba(6, 229, 195, 0.16)',
                'rgba(139, 92, 246, 0.11)',
                'rgba(14, 165, 233, 0.05)',
                'rgba(9, 12, 18, 0)',
              ]
            : [
                'rgba(0, 168, 143, 0.12)',
                'rgba(124, 58, 237, 0.07)',
                'rgba(2, 132, 199, 0.03)',
                'rgba(243, 246, 251, 0)',
              ]
        }
        locations={[0, 0.36, 0.68, 1]}
        style={styles.auroraBackdrop}
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: tabBarClearance },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {/* Branded Vivavo Top Lockup */}
        <View style={{ marginBottom: 4 }}>
          <VivavoBrandLockup size={26} />
        </View>

        {/* Top Greeting & Live Telemetry Strip */}
        <View style={styles.headerRow}>
          <View style={styles.greetingCol}>
            <Text style={[styles.greetingKicker, { color: colors.textSecondary }]}>
              {getTimeGreeting()},
            </Text>
            <Text
              style={[
                TYPOGRAPHY.h1,
                styles.headingDisplay,
                { color: colors.text },
              ]}
              numberOfLines={1}
            >
              {user?.displayName || 'Engineer'}
            </Text>
            <Text style={[styles.roleTag, { color: colors.primary }]}>
              {user?.targetRole || 'ML Engineer'} · Voice Dojo
            </Text>
          </View>

          <View style={styles.headerBadges}>
            {/* Streak Flame Pill */}
            <View
              style={[
                styles.streakPill,
                {
                  backgroundColor: 'rgba(245, 158, 11, 0.14)',
                  borderColor: 'rgba(245, 158, 11, 0.42)',
                },
              ]}
            >
              <Flame size={15} color="#FBBF24" />
              <Text style={styles.streakCount}>{analytics.currentStreakDays}d</Text>
            </View>

            {/* Account Level + XP Pill */}
            <View
              style={[
                styles.xpPill,
                {
                  backgroundColor: colors.accentGlow,
                  borderColor: `${colors.accent}66`,
                },
              ]}
            >
              <Zap size={13} color="#C4B5FD" />
              <Text style={styles.xpText}>
                Lv.{analytics.accountLevel} · {analytics.totalXp} XP
              </Text>
            </View>
          </View>
        </View>

        {/* Hero Interview Readiness Dashboard Card */}
        <GlassCard
          elevated
          glow
          accentColor={colors.primary}
          padding={18}
          onPress={() => router.navigate('/(tabs)/progress' as Href)}
          accessibilityLabel="View full interview readiness analytics"
        >
          <View style={styles.readinessHeader}>
            <View style={styles.readinessTitleRow}>
              <Sparkles size={15} color={colors.primary} />
              <Text style={[styles.readinessKicker, { color: colors.primary }]}>
                INTERVIEW READINESS
              </Text>
            </View>
            <View
              style={[
                styles.countdownPill,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.border,
                },
              ]}
            >
              <CalendarClock size={12} color={colors.textSecondary} />
              <Text style={[styles.countdownText, { color: colors.textSecondary }]}>
                {countdownText}
              </Text>
            </View>
          </View>

          <View style={styles.readinessBody}>
            <ProgressRing
              progress={analytics.overallReadiness}
              size={98}
              strokeWidth={9}
              color={colors.primary}
              secondaryColor={colors.accent}
              label={`${analytics.overallReadiness}%`}
              sublabel="BAR READY"
            />

            <View style={styles.readinessStatsCol}>
              <View style={styles.statGridRow}>
                <View
                  style={[
                    styles.miniStatBox,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.borderSubtle,
                    },
                  ]}
                >
                  <View style={styles.miniStatTop}>
                    <Trophy size={12} color="#FBBF24" />
                    <Text style={[styles.miniStatLabel, { color: colors.textMuted }]}>
                      S-Rank Rate
                    </Text>
                  </View>
                  <Text style={[styles.miniStatValue, { color: '#FCD34D' }]}>
                    {Math.round(analytics.sRankRatePct)}%
                  </Text>
                </View>

                <View
                  style={[
                    styles.miniStatBox,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.borderSubtle,
                    },
                  ]}
                >
                  <View style={styles.miniStatTop}>
                    <Mic size={12} color={colors.primary} />
                    <Text style={[styles.miniStatLabel, { color: colors.textMuted }]}>
                      Spoken Reps
                    </Text>
                  </View>
                  <Text style={[styles.miniStatValue, { color: colors.text }]}>
                    {analytics.totalAttempts}
                  </Text>
                </View>
              </View>

              <View style={styles.readinessFooterHint}>
                <Text style={[styles.readinessHintText, { color: colors.textSecondary }]}>
                  {analytics.totalAttempts === 0
                    ? 'Complete your first voice sprint to unlock your skill radar.'
                    : `Tap for radar breakdown & ${analytics.streakFreezes} streak freeze${analytics.streakFreezes === 1 ? '' : 's'}`}
                </Text>
                <ChevronRight size={15} color={colors.textMuted} />
              </View>
            </View>
          </View>
        </GlassCard>

        {/* Primary CTA Card (Gradient): Daily 5-Min Voice Sprint */}
        <Pressable
          onPress={() => {
            haptics.buttonPress();
            router.push(buildSessionHref('daily-sprint', { mode: 'daily-sprint' }));
          }}
          accessibilityRole="button"
          accessibilityLabel="Start Daily 5-Minute Voice Sprint"
          style={({ pressed }) => [
            styles.sprintShadow,
            pressed && { transform: [{ scale: 0.985 }], opacity: 0.95 },
          ]}
        >
          <LinearGradient
            colors={
              isDark
                ? ['#06E5C3', '#0EA5E9', '#6366F1']
                : ['#00B89C', '#0284C7', '#4F46E5']
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.sprintGradient}
          >
            <View style={styles.sprintTopRow}>
              <View style={styles.sprintBadge}>
                <Mic size={13} color="#041216" strokeWidth={2.6} />
                <Text style={styles.sprintBadgeText}>DAILY VOICE SPRINT</Text>
              </View>
              <Text style={styles.sprintMeta}>5 MIN · 5 CARDS</Text>
            </View>

            <View style={styles.sprintMainRow}>
              <View style={styles.sprintTextCol}>
                <Text style={styles.sprintTitle}>Daily 5-Min Voice Sprint</Text>
                <Text style={styles.sprintSubtitle}>
                  Rapid-fire spoken drills across your focus domains. Speak crisp mechanisms under the clock.
                </Text>
              </View>
              <View style={styles.sprintArrowCircle}>
                <ArrowRight size={20} color="#06E5C3" strokeWidth={2.7} />
              </View>
            </View>
          </LinearGradient>
        </Pressable>

        {/* Weakness Crusher (FSRS Spaced Repetition) Card */}
        <GlassCard
          elevated
          accentColor={analytics.dueReviewCount > 0 ? '#F59E0B' : colors.accent}
          padding={16}
          onPress={() =>
            router.push(buildSessionHref('weakness', { mode: 'weakness' }))
          }
          accessibilityLabel="Launch Weakness Crusher FSRS drill"
        >
          <View style={styles.weaknessRow}>
            <View
              style={[
                styles.weaknessIconBox,
                {
                  backgroundColor:
                    analytics.dueReviewCount > 0
                      ? 'rgba(245, 158, 11, 0.16)'
                      : colors.accentGlow,
                  borderColor:
                    analytics.dueReviewCount > 0
                      ? 'rgba(245, 158, 11, 0.45)'
                      : `${colors.accent}66`,
                },
              ]}
            >
              <Brain
                size={22}
                color={analytics.dueReviewCount > 0 ? '#FBBF24' : '#C4B5FD'}
              />
            </View>

            <View style={styles.weaknessCopy}>
              <View style={styles.weaknessTitleRow}>
                <Text style={[styles.weaknessTitle, { color: colors.text }]}>
                  Weakness Crusher
                </Text>
                <View
                  style={[
                    styles.dueBadge,
                    {
                      backgroundColor:
                        analytics.dueReviewCount > 0
                          ? 'rgba(245, 158, 11, 0.18)'
                          : colors.successGlow,
                      borderColor:
                        analytics.dueReviewCount > 0
                          ? 'rgba(245, 158, 11, 0.45)'
                          : colors.success,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.dueBadgeText,
                      {
                        color:
                          analytics.dueReviewCount > 0
                            ? '#FCD34D'
                            : colors.success,
                      },
                    ]}
                  >
                    {analytics.dueReviewCount > 0
                      ? `${analytics.dueReviewCount} DUE`
                      : 'FSRS READY'}
                  </Text>
                </View>
              </View>
              <Text style={[styles.weaknessSubtitle, { color: colors.textSecondary }]}>
                {analytics.dueReviewCount > 0
                  ? `${analytics.dueReviewCount} missed concept${analytics.dueReviewCount === 1 ? '' : 's'} queued by spaced repetition. Clear red flags before they fade.`
                  : 'Reinforce tough rubric claims and lock in S-Rank recall with FSRS scheduling.'}
              </Text>
            </View>

            <ChevronRight size={18} color={colors.textMuted} />
          </View>
        </GlassCard>

        {/* Invite Friends (+250 Pts to Unlock L2-L5 Free) */}
        <GlassCard
          elevated
          accentColor={isPro ? colors.primary : colors.accent}
          padding={15}
          onPress={() => {
            haptics.tick();
            setUpgradeModalOpen(true);
          }}
          accessibilityLabel="Open Invite Friends and VivaVoce Pro Access modal"
        >
          <View style={styles.inviteRow}>
            <View
              style={[
                styles.inviteIconBox,
                {
                  backgroundColor: isPro
                    ? colors.primaryGlow
                    : 'rgba(139, 92, 246, 0.16)',
                  borderColor: isPro
                    ? `${colors.primary}66`
                    : 'rgba(139, 92, 246, 0.45)',
                },
              ]}
            >
              {isPro ? (
                <Crown size={20} color={colors.primary} strokeWidth={2.4} />
              ) : (
                <Gift size={20} color="#C4B5FD" strokeWidth={2.4} />
              )}
            </View>

            <View style={styles.inviteCopy}>
              <View style={styles.inviteTitleRow}>
                <Text style={[styles.inviteTitle, { color: colors.text }]} numberOfLines={1}>
                  {isPro
                    ? 'VivaVoce Pro · All Levels Unlocked'
                    : 'Invite Friends: +250 Pts to Unlock L2-L5 Free'}
                </Text>
              </View>
              <Text style={[styles.inviteSub, { color: colors.textSecondary }]}>
                {isPro
                  ? `Share code ${billing.referralCode} to gift friends +${billing.pointsPerInvite} bonus pts · Manage plan`
                  : `${billing.bonusPoints} Bonus Pts · Code ${billing.referralCode} · Or go Pro for $2/mo`}
              </Text>
            </View>

            <ChevronRight size={17} color={colors.textMuted} />
          </View>
        </GlassCard>

        {/* Active Domains Carousel */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeader}>
            <View>
              <Text
                style={[
                  TYPOGRAPHY.h2,
                  styles.headingBold,
                  { color: colors.text },
                ]}
              >
                Active Domains
              </Text>
              <Text style={[styles.sectionSub, { color: colors.textSecondary }]}>
                Illustrated cheatsheet → spoken voice assessment
              </Text>
            </View>
            <Pressable
              onPress={() => {
                haptics.tick();
                router.navigate('/(tabs)/domains' as Href);
              }}
              style={styles.seeAllBtn}
            >
              <Text style={[styles.seeAllText, { color: colors.primary }]}>
                All Levels
              </Text>
              <ChevronRight size={15} color={colors.primary} />
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carouselContent}
            decelerationRate="fast"
          >
            {domains.map((domain) => {
              const token = getDomainColor(domain.slug);
              const readiness =
                domain.readinessScore ?? domain.progress?.readinessScore ?? 0;
              const elo = domain.elo ?? domain.progress?.elo ?? 1100;
              const tier = domain.tier ?? domain.progress?.tier ?? 'Silver';
              const mastered =
                domain.masteredCount ?? domain.progress?.masteredCount ?? 0;
              const total = domain.questionCount || 15;
              const isLessonDone = Boolean(domain.lessonCompleted);
              const lessonHref = buildLessonHref(domain.slug, { mode: 'domain' });
              const sessionHref = buildSessionHref(domain.slug, { mode: 'domain' });

              return (
                <GlassCard
                  key={domain.slug}
                  elevated
                  accentColor={token.primary}
                  padding={16}
                  style={styles.domainCard}
                >
                  <Pressable
                    onPress={() => {
                      haptics.tick();
                      router.push(isLessonDone ? sessionHref : lessonHref);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isLessonDone
                        ? `Jump to ${domain.name} voice assessment`
                        : `Start ${domain.name} illustrated lesson and assessment`
                    }
                  >
                    <View style={styles.domainCardTop}>
                      <View style={styles.domainTopLeft}>
                        <View
                          style={[
                            styles.domainIndicator,
                            { backgroundColor: token.primary },
                          ]}
                        />
                        {isLessonDone ? (
                          <View
                            style={[
                              styles.cheatsheetPill,
                              {
                                backgroundColor: colors.successGlow,
                                borderColor: `${colors.success}66`,
                              },
                            ]}
                          >
                            <CheckCircle2
                              size={10}
                              color={colors.success}
                              strokeWidth={2.5}
                            />
                            <Text
                              style={[
                                styles.cheatsheetPillText,
                                { color: colors.success },
                              ]}
                            >
                              Cheatsheet ✓
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <TierBadge tier={tier} elo={elo} compact />
                    </View>

                    <Text
                      style={[styles.domainCardTitle, { color: colors.text }]}
                      numberOfLines={1}
                    >
                      {domain.shortName || token.shortLabel}
                    </Text>
                    <Text
                      style={[
                        styles.domainCardTagline,
                        { color: colors.textSecondary },
                      ]}
                      numberOfLines={2}
                    >
                      {domain.tagline}
                    </Text>

                    {/* Readiness Progress Bar */}
                    <View style={styles.readinessBarBlock}>
                      <View style={styles.readinessBarLabels}>
                        <Text
                          style={[
                            styles.readinessBarText,
                            { color: colors.textMuted },
                          ]}
                        >
                          {mastered}/{total} mastered
                        </Text>
                        <Text
                          style={[
                            styles.readinessBarPct,
                            { color: token.primary },
                          ]}
                        >
                          {readiness}%
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.readinessTrack,
                          { backgroundColor: colors.surfaceMuted },
                        ]}
                      >
                        <View
                          style={[
                            styles.readinessFill,
                            {
                              width: `${Math.max(4, Math.min(100, readiness))}%`,
                              backgroundColor: token.primary,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  </Pressable>

                  {/* Domain Launch CTA(s) */}
                  {isLessonDone ? (
                    <View style={styles.domainCardDualActions}>
                      <Pressable
                        onPress={() => {
                          haptics.tick();
                          router.push(lessonHref);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Review ${domain.name} cheatsheet`}
                        style={({ pressed }) => [
                          styles.cardSecondaryBtn,
                          {
                            backgroundColor: colors.surfaceMuted,
                            borderColor: colors.border,
                          },
                          pressed && { opacity: 0.8 },
                        ]}
                      >
                        <BookOpen size={12} color={colors.textSecondary} />
                        <Text
                          style={[
                            styles.cardSecondaryBtnText,
                            { color: colors.textSecondary },
                          ]}
                          numberOfLines={1}
                        >
                          Review Cheatsheet
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => {
                          haptics.buttonPress();
                          router.push(sessionHref);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Jump to ${domain.name} assessment`}
                        style={({ pressed }) => [
                          styles.cardPrimaryBtn,
                          {
                            backgroundColor: `${token.primary}22`,
                            borderColor: `${token.primary}55`,
                          },
                          pressed && { opacity: 0.85 },
                        ]}
                      >
                        <Mic size={12} color={token.primary} />
                        <Text
                          style={[
                            styles.cardPrimaryBtnText,
                            { color: token.primary },
                          ]}
                          numberOfLines={1}
                        >
                          Jump to Assessment →
                        </Text>
                      </Pressable>
                    </View>
                  ) : (
                    <Pressable
                      onPress={() => {
                        haptics.buttonPress();
                        router.push(lessonHref);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Start ${domain.name} lesson and assessment`}
                      style={({ pressed }) => [
                        styles.cardFullCta,
                        {
                          backgroundColor: `${token.primary}20`,
                          borderColor: `${token.primary}55`,
                        },
                        pressed && { opacity: 0.85 },
                      ]}
                    >
                      <BookOpen size={12} color={token.primary} />
                      <Text
                        style={[
                          styles.cardFullCtaText,
                          { color: token.primary },
                        ]}
                        numberOfLines={1}
                      >
                        Start Lesson & Assessment →
                      </Text>
                    </Pressable>
                  )}
                </GlassCard>
              );
            })}
          </ScrollView>
        </View>
      </ScrollView>

      <UpgradeModal
        visible={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
        lockedLevelContext={billing.nextLockedLevel}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  auroraBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 290,
  },
  headingDisplay: {
    fontFamily: 'PlusJakartaSans_800ExtraBold',
  },
  headingBold: {
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  greetingCol: {
    flex: 1,
    gap: 2,
  },
  greetingKicker: {
    fontSize: 13,
    fontWeight: '600',
  },
  roleTag: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
    marginTop: 2,
  },
  headerBadges: {
    alignItems: 'flex-end',
    gap: 6,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  streakCount: {
    fontFamily: 'JetBrainsMono_700Bold',
    color: '#FCD34D',
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  xpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  xpText: {
    fontFamily: 'JetBrainsMono_700Bold',
    color: '#DDD6FE',
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  readinessHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  readinessTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  readinessKicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  countdownPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  countdownText: {
    fontSize: 11,
    fontWeight: '700',
  },
  readinessBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  readinessStatsCol: {
    flex: 1,
    gap: 10,
  },
  statGridRow: {
    flexDirection: 'row',
    gap: 8,
  },
  miniStatBox: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 9,
    gap: 4,
  },
  miniStatTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  miniStatLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  miniStatValue: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 18,
    fontVariant: ['tabular-nums'],
  },
  readinessFooterHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  readinessHintText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
  },
  sprintShadow: {
    borderRadius: RADII.xl,
    backgroundColor: '#06E5C3',
    ...Platform.select({
      ios: {
        shadowColor: '#06E5C3',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.34,
        shadowRadius: 18,
      },
      android: { elevation: 7 },
      default: {},
    }),
  },
  sprintGradient: {
    borderRadius: RADII.xl,
    padding: 18,
    gap: 12,
  },
  sprintTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sprintBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  sprintBadgeText: {
    color: '#041216',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  sprintMeta: {
    color: 'rgba(4, 18, 22, 0.78)',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  sprintMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sprintTextCol: {
    flex: 1,
    gap: 4,
  },
  sprintTitle: {
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: '#041216',
    fontSize: 21,
    letterSpacing: -0.4,
  },
  sprintSubtitle: {
    color: 'rgba(4, 18, 22, 0.82)',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  sprintArrowCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#090C12',
    alignItems: 'center',
    justifyContent: 'center',
  },
  weaknessRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  weaknessIconBox: {
    width: 46,
    height: 46,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weaknessCopy: {
    flex: 1,
    gap: 4,
  },
  weaknessTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  weaknessTitle: {
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 16,
  },
  dueBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  dueBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  weaknessSubtitle: {
    fontSize: 12,
    lineHeight: 17,
  },
  sectionBlock: {
    gap: 12,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  sectionSub: {
    fontSize: 12,
    marginTop: 2,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 4,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '700',
  },
  carouselContent: {
    gap: 12,
    paddingRight: 18,
  },
  domainCard: {
    width: 248,
  },
  domainCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 10,
  },
  domainTopLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  cheatsheetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  cheatsheetPillText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  domainIndicator: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  domainCardTitle: {
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    fontSize: 17,
    letterSpacing: -0.3,
  },
  domainCardTagline: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 4,
    minHeight: 32,
  },
  readinessBarBlock: {
    marginTop: 12,
    gap: 5,
  },
  readinessBarLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  readinessBarText: {
    fontFamily: 'JetBrainsMono_500Medium',
    fontSize: 11,
  },
  readinessBarPct: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  readinessTrack: {
    height: 6,
    borderRadius: RADII.pill,
    overflow: 'hidden',
  },
  readinessFill: {
    height: '100%',
    borderRadius: RADII.pill,
  },
  domainCardDualActions: {
    marginTop: 12,
    gap: 7,
  },
  cardSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  cardSecondaryBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  cardPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  cardPrimaryBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  cardFullCta: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  cardFullCtaText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  inviteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  inviteIconBox: {
    width: 44,
    height: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteCopy: {
    flex: 1,
    gap: 3,
  },
  inviteTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inviteTitle: {
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 14,
    letterSpacing: -0.2,
  },
  inviteSub: {
    fontFamily: 'Inter_500Medium',
    fontSize: 11.5,
    lineHeight: 16,
  },
});
