import React, { useCallback, useState } from 'react';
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
import { useFocusEffect, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Clock,
  Crown,
  Flame,
  Lock,
  ShieldAlert,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react-native';

import {
  apiClient,
  haptics,
  RADII,
  TYPOGRAPHY,
  useAuthStore,
  useTheme,
} from '../../src/core';
import { AnimatedButton, DomainChip, GlassCard, LevelPill } from '../../src/ui';
import { TierBadge } from '../../src/features/shared/BrandMark';
import { UpgradeModal } from '../../src/features/billing/UpgradeModal';
import {
  buildSessionHref,
  getFallbackBillingStatus,
  getFallbackLeaderboard,
  ROLE_GAUNTLETS,
} from '../../src/features/shared/catalog';

const BOSS_BATTLES = [
  { slug: 'genai', label: 'GenAI L5' },
  { slug: 'mlops', label: 'MLOps L5' },
  { slug: 'ml', label: 'ML L5' },
] as const;

export default function ArenaScreen() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);

  const leaderboardQuery = useQuery({
    queryKey: ['leaderboard'],
    queryFn: () => apiClient.getLeaderboard(),
  });

  const billingQuery = useQuery({
    queryKey: ['billing'],
    queryFn: () => apiClient.getBillingStatus(),
  });

  useFocusEffect(
    useCallback(() => {
      void leaderboardQuery.refetch();
      void billingQuery.refetch();
    }, [leaderboardQuery.refetch, billingQuery.refetch])
  );

  const billing = billingQuery.data ?? getFallbackBillingStatus(user?.displayName);
  const isL5Locked = billing.unlockedMaxLevel < 5;

  const leaderboard =
    leaderboardQuery.data ??
    getFallbackLeaderboard(user?.displayName || 'You');

  const tabBarClearance = 82 + Math.max(insets.bottom, Platform.OS === 'ios' ? 16 : 10);

  const handleLaunchBossBattle = (slug: 'genai' | 'mlops' | 'ml') => {
    if (isL5Locked) {
      haptics.tick();
      setUpgradeModalOpen(true);
      return;
    }
    haptics.buttonPress();
    router.push(buildSessionHref(slug, { mode: 'domain', level: 5 }));
  };

  const handleLaunchMock = (primaryDomain: string) => {
    if (isL5Locked) {
      haptics.tick();
      setUpgradeModalOpen(true);
      return;
    }
    haptics.buttonPress();
    router.push(buildSessionHref(primaryDomain, { mode: 'mock' }));
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      {/* Midnight Aurora Ambient Backdrop */}
      <LinearGradient
        pointerEvents="none"
        colors={
          isDark
            ? [
                'rgba(244, 63, 94, 0.12)',
                'rgba(139, 92, 246, 0.10)',
                'rgba(6, 229, 195, 0.05)',
                'rgba(9, 12, 18, 0)',
              ]
            : [
                'rgba(225, 29, 72, 0.08)',
                'rgba(124, 58, 237, 0.06)',
                'rgba(0, 168, 143, 0.03)',
                'rgba(243, 246, 251, 0)',
              ]
        }
        locations={[0, 0.35, 0.68, 1]}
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
            refreshing={leaderboardQuery.isRefetching || billingQuery.isRefetching}
            onRefresh={() => {
              haptics.tick();
              void leaderboardQuery.refetch();
              void billingQuery.refetch();
            }}
            tintColor={colors.primary}
          />
        }
      >
        {/* Screen Header */}
        <View style={styles.headerBlock}>
          <View style={styles.titleRow}>
            <Swords size={22} color={colors.primary} />
            <Text
              style={[
                TYPOGRAPHY.h1,
                styles.headingDisplay,
                { color: colors.text },
              ]}
            >
              Arena
            </Text>
          </View>
          <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
            Timed mock interview gauntlets, Principal L5 war-rooms & strict mastery leagues
          </Text>
        </View>

        {/* L5 Principal Boss Battles Banner */}
        <Pressable
          onPress={() => handleLaunchBossBattle('genai')}
          accessibilityRole="button"
          accessibilityLabel={
            isL5Locked
              ? 'Unlock L5 Principal Boss Battles with VivaVoce Pro or Invite Bonus'
              : 'Launch L5 Principal Boss Battle'
          }
          style={({ pressed }) => [
            styles.bossBannerShadow,
            pressed && { transform: [{ scale: 0.985 }], opacity: 0.95 },
          ]}
        >
          <LinearGradient
            colors={['#2B0F1F', '#1A1128', '#111622']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.bossGradient,
              { borderColor: 'rgba(244, 63, 94, 0.52)' },
            ]}
          >
            <View style={styles.bossTopRow}>
              <LevelPill level={5} />
              {isL5Locked ? (
                <View style={styles.bossLockPill}>
                  <Lock size={11} color="#FDE68A" strokeWidth={2.5} />
                  <Text style={styles.bossLockText}>PRO $2/MO OR INVITE PTS</Text>
                </View>
              ) : (
                <View style={styles.bossWarnPill}>
                  <ShieldAlert size={12} color="#FB7185" />
                  <Text style={styles.bossWarnText}>NO-MERCY RUBRIC</Text>
                </View>
              )}
            </View>

            <View style={styles.bossContent}>
              <Text style={styles.bossTitle}>L5 Principal Boss Battles</Text>
              <Text style={styles.bossDesc}>
                {isL5Locked
                  ? 'Unlock Principal war-room scenarios with VivaVoce Pro ($2/mo) or earn Level 5 free via Invite Bonus Points.'
                  : 'High-stakes ambiguous production failures. Defend architecture trade-offs under 150s war-room pressure.'}
              </Text>
            </View>

            <View style={styles.bossActionsRow}>
              <View style={styles.bossQuickPills}>
                {BOSS_BATTLES.map((b) => (
                  <Pressable
                    key={b.slug}
                    onPress={() => handleLaunchBossBattle(b.slug)}
                    style={styles.bossChip}
                  >
                    {isL5Locked ? (
                      <Lock size={10} color="#FDA4AF" />
                    ) : (
                      <Flame size={11} color="#FB7185" />
                    )}
                    <Text style={styles.bossChipText}>{b.label}</Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.bossGoCircle}>
                {isL5Locked ? (
                  <Lock size={16} color="#FFFFFF" strokeWidth={2.5} />
                ) : (
                  <ArrowRight size={17} color="#FFFFFF" strokeWidth={2.6} />
                )}
              </View>
            </View>
          </LinearGradient>
        </Pressable>

        {/* Role Mock Interview Gauntlets */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionHeader}>
              <Text
                style={[
                  TYPOGRAPHY.h2,
                  styles.headingBold,
                  { color: colors.text },
                ]}
              >
                Role Mock Gauntlets
              </Text>
              <Text style={[styles.sectionSub, { color: colors.textSecondary }]}>
                {isL5Locked
                  ? 'Requires L5 access ($2/mo Pro or Invite Bonus Points)'
                  : 'Simulated bar-raiser loops with strict Elo scoring'}
              </Text>
            </View>
            {isL5Locked ? (
              <Pressable
                onPress={() => {
                  haptics.tick();
                  setUpgradeModalOpen(true);
                }}
                style={styles.unlockSmallPill}
              >
                <Lock size={11} color="#FBBF24" />
                <Text style={styles.unlockSmallText}>Unlock L5</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.gauntletList}>
            {ROLE_GAUNTLETS.map((gauntlet) => (
              <GlassCard
                key={gauntlet.id}
                elevated
                padding={16}
              >
                <View style={styles.gauntletTop}>
                  <View style={styles.gauntletTitleCol}>
                    <View style={styles.gauntletBadgeRow}>
                      <View
                        style={[
                          styles.rolePill,
                          {
                            backgroundColor: colors.primaryGlow,
                            borderColor: `${colors.primary}55`,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.rolePillText,
                            { color: colors.primary },
                          ]}
                        >
                          {gauntlet.roleTag}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.levelRangeText,
                          { color: colors.textMuted },
                        ]}
                      >
                        {gauntlet.levelRange}
                      </Text>
                    </View>
                    <Text style={[TYPOGRAPHY.h3, { color: colors.text }]}>
                      {gauntlet.title}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.durationBadge,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderColor: colors.borderSubtle,
                      },
                    ]}
                  >
                    <Clock size={12} color={colors.textSecondary} />
                    <Text
                      style={[
                        styles.durationText,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {gauntlet.durationMinutes}m
                    </Text>
                  </View>
                </View>

                <Text
                  style={[
                    styles.gauntletDesc,
                    { color: colors.textSecondary },
                  ]}
                >
                  {gauntlet.description}
                </Text>

                <View style={styles.gauntletFooter}>
                  <View style={styles.gauntletDomains}>
                    {gauntlet.domains.map((slug) => (
                      <DomainChip key={slug} domainSlug={slug} size="sm" />
                    ))}
                  </View>

                  <AnimatedButton
                    label={isL5Locked ? 'Unlock L5' : 'Start Mock'}
                    variant={isL5Locked ? 'secondary' : 'primary'}
                    size="sm"
                    icon={
                      isL5Locked ? (
                        <Lock size={13} color={colors.primary} strokeWidth={2.5} />
                      ) : undefined
                    }
                    rightIcon={
                      isL5Locked ? undefined : (
                        <ArrowRight size={14} color={colors.onPrimary} strokeWidth={2.5} />
                      )
                    }
                    onPress={() => handleLaunchMock(gauntlet.primaryDomain)}
                  />
                </View>
              </GlassCard>
            ))}
          </View>
        </View>

        {/* Weekly Strict Mastery League Leaderboard */}
        <View style={styles.section}>
          <View style={styles.leagueHeaderRow}>
            <View>
              <View style={styles.leagueTitleRow}>
                <Trophy size={18} color="#FBBF24" />
                <Text
                  style={[
                    TYPOGRAPHY.h2,
                    styles.headingBold,
                    { color: colors.text },
                  ]}
                >
                  Weekly Mastery League
                </Text>
              </View>
              <Text style={[styles.sectionSub, { color: colors.textSecondary }]}>
                {leaderboard.leagueName}
              </Text>
            </View>

            {leaderboard.currentUserRank ? (
              <View
                style={[
                  styles.yourRankPill,
                  {
                    backgroundColor: colors.primaryGlow,
                    borderColor: colors.primary,
                  },
                ]}
              >
                <Text style={[styles.yourRankText, { color: colors.primary }]}>
                  Rank #{leaderboard.currentUserRank}
                </Text>
              </View>
            ) : null}
          </View>

          <GlassCard elevated padding={8}>
            {leaderboard.standings.map((entry, idx) => {
              const isMe = Boolean(entry.isCurrentUser);
              const medalColor =
                entry.rank === 1
                  ? '#FBBF24'
                  : entry.rank === 2
                    ? '#CBD5E1'
                    : entry.rank === 3
                      ? '#D97706'
                      : colors.textMuted;

              return (
                <View
                  key={entry.userId}
                  style={[
                    styles.leaderRow,
                    idx > 0 && {
                      borderTopWidth: 1,
                      borderTopColor: colors.borderSubtle,
                    },
                    isMe && {
                      backgroundColor: colors.primaryGlow,
                      borderRadius: RADII.md,
                      borderTopWidth: 0,
                      borderWidth: 1,
                      borderColor: `${colors.primary}66`,
                      marginVertical: 2,
                    },
                  ]}
                >
                  <View style={styles.rankCol}>
                    {entry.rank === 1 ? (
                      <Crown size={18} color="#FBBF24" />
                    ) : (
                      <Text style={[styles.rankNum, { color: medalColor }]}>
                        #{entry.rank}
                      </Text>
                    )}
                  </View>

                  <View style={styles.leaderInfo}>
                    <View style={styles.leaderNameRow}>
                      <Text
                        style={[
                          styles.leaderName,
                          { color: colors.text },
                          isMe && { color: colors.primary },
                        ]}
                        numberOfLines={1}
                      >
                        {entry.displayName}
                        {isMe ? ' (You)' : ''}
                      </Text>
                      <TierBadge tier={entry.tier} compact />
                    </View>
                    <Text
                      style={[
                        styles.leaderMeta,
                        { color: colors.textSecondary },
                      ]}
                      numberOfLines={1}
                    >
                      {entry.targetRole || 'ML Candidate'} · {entry.elo} Elo ·{' '}
                      {entry.sRankCount} S-Ranks
                    </Text>
                  </View>

                  <View style={styles.leaderXpCol}>
                    <View style={styles.leaderXpRow}>
                      <Zap size={12} color="#FBBF24" />
                      <Text style={[styles.leaderXp, { color: colors.text }]}>
                        {entry.weeklyXp}
                      </Text>
                    </View>
                    <Text style={[styles.leaderXpUnit, { color: colors.textMuted }]}>
                      WK XP
                    </Text>
                  </View>
                </View>
              );
            })}
          </GlassCard>
        </View>
      </ScrollView>

      <UpgradeModal
        visible={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
        lockedLevelContext={5}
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
    height: 260,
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
    gap: 18,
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
  bossBannerShadow: {
    borderRadius: RADII.xl,
    backgroundColor: '#1E1118',
    ...Platform.select({
      ios: {
        shadowColor: '#F43F5E',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.3,
        shadowRadius: 18,
      },
      android: { elevation: 7 },
      default: {},
    }),
  },
  bossGradient: {
    borderRadius: RADII.xl,
    borderWidth: 1.5,
    padding: 18,
    gap: 12,
  },
  bossTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bossWarnPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(244, 63, 94, 0.16)',
    borderColor: 'rgba(244, 63, 94, 0.45)',
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  bossWarnText: {
    fontFamily: 'JetBrainsMono_700Bold',
    color: '#FDA4AF',
    fontSize: 10,
    letterSpacing: 0.6,
  },
  bossLockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
    borderColor: 'rgba(245, 158, 11, 0.50)',
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  bossLockText: {
    fontFamily: 'JetBrainsMono_700Bold',
    color: '#FDE68A',
    fontSize: 9.5,
    letterSpacing: 0.5,
  },
  bossContent: {
    gap: 5,
  },
  bossTitle: {
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: '#F8FAFC',
    fontSize: 21,
    letterSpacing: -0.4,
  },
  bossDesc: {
    color: '#CBD5E1',
    fontSize: 13,
    lineHeight: 19,
  },
  bossActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 2,
  },
  bossQuickPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    flex: 1,
  },
  bossChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(244, 63, 94, 0.18)',
    borderColor: 'rgba(244, 63, 94, 0.42)',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  bossChipText: {
    color: '#FECDD3',
    fontSize: 11,
    fontWeight: '800',
  },
  bossGoCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F43F5E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionHeader: {
    flex: 1,
    gap: 2,
  },
  unlockSmallPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderColor: 'rgba(245, 158, 11, 0.45)',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  unlockSmallText: {
    fontFamily: 'JetBrainsMono_700Bold',
    color: '#FCD34D',
    fontSize: 10.5,
  },
  sectionSub: {
    fontSize: 12,
  },
  gauntletList: {
    gap: 12,
  },
  gauntletTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  gauntletTitleCol: {
    flex: 1,
    gap: 6,
  },
  gauntletBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rolePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  rolePillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  levelRangeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  durationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  durationText: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  gauntletDesc: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 8,
  },
  gauntletFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    gap: 10,
  },
  gauntletDomains: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  leagueHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  leagueTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  yourRankPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  yourRankText: {
    fontSize: 12,
    fontWeight: '800',
  },
  leaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 10,
    gap: 10,
  },
  rankCol: {
    width: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankNum: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  leaderInfo: {
    flex: 1,
    gap: 4,
  },
  leaderNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  leaderName: {
    fontSize: 14,
    fontWeight: '800',
    flexShrink: 1,
  },
  leaderMeta: {
    fontSize: 11,
    fontWeight: '500',
  },
  leaderXpCol: {
    alignItems: 'flex-end',
    gap: 1,
  },
  leaderXpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  leaderXp: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  leaderXpUnit: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});
