import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  Gift,
  Lock,
  Rocket,
  Share2,
  Sparkles,
  Tag,
  Unlock,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react-native';
import {
  LEVEL_METADATA,
  type BillingAndReferralStatus,
  type DifficultyLevel,
  type SubscriptionTier,
} from '@vivavo/shared';

import {
  apiClient,
  haptics,
  RADII,
  useAuthStore,
  useTheme,
} from '../../core';
import { AnimatedButton, GlassCard } from '../../ui';
import { getFallbackBillingStatus } from '../shared/catalog';

export interface UpgradeModalProps {
  visible: boolean;
  onClose: () => void;
  lockedLevelContext?: DifficultyLevel | null;
}

const FONT = {
  display: 'PlusJakartaSans_800ExtraBold',
  heading: 'PlusJakartaSans_700Bold',
  semiBold: 'PlusJakartaSans_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
  mono: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
} as const;

export function UpgradeModal({
  visible,
  onClose,
  lockedLevelContext = null,
}: UpgradeModalProps) {
  const { colors, isDark } = useTheme();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const [redeemOpen, setRedeemOpen] = useState(false);
  const [redeemInput, setRedeemInput] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  const billingQuery = useQuery({
    queryKey: ['billing'],
    queryFn: () => apiClient.getBillingStatus(),
    enabled: visible,
  });

  useEffect(() => {
    if (visible) {
      setFeedbackBanner(null);
      void billingQuery.refetch();
    }
  }, [visible, billingQuery.refetch]);

  const billing: BillingAndReferralStatus =
    billingQuery.data ?? getFallbackBillingStatus(user?.displayName);

  const isPaidTier = billing.tier === 'pro' || billing.tier === 'team';
  const nextLockedLevel = billing.nextLockedLevel;
  const nextCost = billing.nextLevelUnlockCost;
  const canUnlockWithPoints =
    !isPaidTier &&
    nextLockedLevel !== null &&
    nextCost !== null &&
    billing.bonusPoints >= nextCost;

  const progressPct =
    nextCost && nextCost > 0
      ? Math.min(100, Math.round((billing.bonusPoints / nextCost) * 100))
      : 100;

  const syncBilling = async (nextBilling: BillingAndReferralStatus) => {
    queryClient.setQueryData(['billing'], nextBilling);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['billing'] }),
      queryClient.invalidateQueries({ queryKey: ['domains'] }),
    ]);
  };

  const handleShareInvite = async () => {
    haptics.buttonPress();
    try {
      await Share.share({
        title: 'Join me on VivaVoce: Voice-First Tech Interview Prep',
        message: `Practice Python, ML, Data Science, MLOps, and GenAI interview answers with strict voice grading on VivaVoce. Use my invite code ${billing.referralCode} for +${billing.pointsPerInvite} bonus points toward unlocking L2-L5 drills free.`,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const handleSimulateFriendJoined = async () => {
    if (busyAction) return;
    setBusyAction('simulate');
    setFeedbackBanner(null);
    try {
      const res = await apiClient.sendReferralInvite();
      await syncBilling(res.billing);
      haptics.rankSlam();
      setFeedbackBanner({
        tone: 'success',
        message: `Friend joined! +${res.awardedPoints} Bonus Points awarded (${res.billing.bonusPoints} pts total).`,
      });
    } catch (err) {
      haptics.errorShake();
      setFeedbackBanner({
        tone: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to credit referral invite right now.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleUnlockLevelWithPoints = async () => {
    if (busyAction || !canUnlockWithPoints) return;
    setBusyAction('unlock');
    setFeedbackBanner(null);
    try {
      const res = await apiClient.unlockLevelWithPoints();
      await syncBilling(res.billing);
      haptics.rankSlam();
      const unlockedName = LEVEL_METADATA[res.unlockedLevel]?.name ?? `Level ${res.unlockedLevel}`;
      setFeedbackBanner({
        tone: 'success',
        message: `Level ${res.unlockedLevel} (${unlockedName}) unlocked free with Bonus Points!`,
      });
    } catch (err) {
      haptics.errorShake();
      setFeedbackBanner({
        tone: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Not enough bonus points to unlock the next level yet.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRedeemCode = async () => {
    if (busyAction) return;
    const trimmed = redeemInput.trim().toUpperCase();
    if (trimmed.length < 4) {
      haptics.errorShake();
      setFeedbackBanner({
        tone: 'error',
        message: 'Enter a valid friend referral code (e.g. VIV-ALEX42).',
      });
      return;
    }
    setBusyAction('redeem');
    setFeedbackBanner(null);
    try {
      const res = await apiClient.redeemReferralCode(trimmed);
      await syncBilling(res.billing);
      haptics.rankSlam();
      setRedeemInput('');
      setRedeemOpen(false);
      setFeedbackBanner({
        tone: 'success',
        message: `Code redeemed! +${res.awardedPoints} Bonus Points added to your balance.`,
      });
    } catch (err) {
      haptics.errorShake();
      setFeedbackBanner({
        tone: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to redeem that referral code.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpgradePlan = async (tier: SubscriptionTier) => {
    if (busyAction) return;
    setBusyAction(`plan-${tier}`);
    setFeedbackBanner(null);
    try {
      const res = await apiClient.upgradePlan(tier);
      await syncBilling(res.billing);
      if (tier === 'free') {
        haptics.tick();
        setFeedbackBanner({
          tone: 'success',
          message: 'Switched back to Starter Free ($0) to test L1 gating.',
        });
      } else {
        haptics.rankSlam();
        setFeedbackBanner({
          tone: 'success',
          message:
            tier === 'pro'
              ? 'Welcome to VivaVoce Pro ($2/mo). Levels L1-L5 are now unlocked.'
              : 'Welcome to Career Accelerator ($5/mo). Levels L1-L5 are now unlocked.',
        });
      }
    } catch (err) {
      haptics.errorShake();
      setFeedbackBanner({
        tone: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to update subscription tier.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const proPlan = billing.plans.find((p) => p.id === 'pro');
  const teamPlan = billing.plans.find((p) => p.id === 'team');

  const lockedMeta = lockedLevelContext ? LEVEL_METADATA[lockedLevelContext] : null;

  if (!visible) return null;

  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
      onRequestClose={onClose}
    >
      <View style={[styles.root, { backgroundColor: colors.bg }]}>
        {/* Midnight Aurora Ambient Backdrop */}
        <LinearGradient
          pointerEvents="none"
          colors={
            isDark
              ? [
                  'rgba(6, 229, 195, 0.22)',
                  'rgba(139, 92, 246, 0.16)',
                  'rgba(14, 165, 233, 0.06)',
                  'rgba(9, 12, 18, 0)',
                ]
              : [
                  'rgba(0, 168, 143, 0.16)',
                  'rgba(124, 58, 237, 0.10)',
                  'rgba(2, 132, 199, 0.05)',
                  'rgba(243, 246, 251, 0)',
                ]
          }
          locations={[0, 0.35, 0.7, 1]}
          style={styles.auroraBackdrop}
        />

        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            {/* Top Modal Bar */}
            <View
              style={[
                styles.topBar,
                { borderBottomColor: colors.borderSubtle },
              ]}
            >
              <View style={styles.topBarLeft}>
                <View
                  style={[
                    styles.crownPill,
                    {
                      backgroundColor: colors.primaryGlow,
                      borderColor: `${colors.primary}66`,
                    },
                  ]}
                >
                  <Crown size={14} color={colors.primary} strokeWidth={2.5} />
                  <Text style={[styles.crownPillText, { color: colors.primary }]}>
                    VIVAVOCE ACCESS
                  </Text>
                </View>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  Unlock L2-L5 Drills
                </Text>
              </View>

              <Pressable
                onPress={() => {
                  haptics.tick();
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityLabel="Close upgrade modal"
                style={({ pressed }) => [
                  styles.closeBtn,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                  },
                  pressed && { opacity: 0.75 },
                ]}
              >
                <X size={19} color={colors.text} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.scrollContent}
            >
              {/* Optional Locked Level Context Banner */}
              {lockedLevelContext && lockedLevelContext > billing.unlockedMaxLevel ? (
                <View
                  style={[
                    styles.contextBanner,
                    {
                      backgroundColor: 'rgba(245, 158, 11, 0.14)',
                      borderColor: 'rgba(245, 158, 11, 0.45)',
                    },
                  ]}
                >
                  <View style={styles.contextIconWrap}>
                    <Lock size={16} color="#FBBF24" strokeWidth={2.5} />
                  </View>
                  <View style={styles.contextCopy}>
                    <Text style={[styles.contextTitle, { color: '#FDE68A' }]}>
                      Level {lockedLevelContext} ({lockedMeta?.name ?? 'Advanced'}) is Locked
                    </Text>
                    <Text style={[styles.contextSub, { color: colors.textSecondary }]}>
                      Level 2+ unlocked with VivaVoce Pro ($2/mo) or free via Invite Bonus Points.
                    </Text>
                  </View>
                </View>
              ) : null}

              {/* Live Feedback Toast Banner */}
              {feedbackBanner ? (
                <View
                  style={[
                    styles.feedbackBanner,
                    {
                      backgroundColor:
                        feedbackBanner.tone === 'success'
                          ? colors.successGlow
                          : colors.dangerGlow,
                      borderColor:
                        feedbackBanner.tone === 'success'
                          ? colors.success
                          : colors.danger,
                    },
                  ]}
                >
                  <Sparkles
                    size={15}
                    color={
                      feedbackBanner.tone === 'success'
                        ? colors.success
                        : colors.danger
                    }
                  />
                  <Text style={[styles.feedbackText, { color: colors.text }]}>
                    {feedbackBanner.message}
                  </Text>
                </View>
              ) : null}

              {/* Active Pro Status Card (if already subscribed) */}
              {isPaidTier ? (
                <GlassCard
                  elevated
                  glow
                  accentColor={colors.primary}
                  padding={16}
                >
                  <View style={styles.activeProTop}>
                    <View style={styles.activeProTitleRow}>
                      <CheckCircle2 size={20} color={colors.primary} strokeWidth={2.5} />
                      <View style={styles.flex}>
                        <Text style={[styles.activeProTitle, { color: colors.text }]}>
                          {billing.tier === 'team'
                            ? 'Career Accelerator Active ($5/mo)'
                            : 'VivaVoce Pro Active ($2/mo)'}
                        </Text>
                        <Text style={[styles.activeProSub, { color: colors.textSecondary }]}>
                          All Levels L1-L5, Boss Scenarios & Mock Loops unlocked
                        </Text>
                      </View>
                    </View>

                    <View
                      style={[
                        styles.activeBadge,
                        {
                          backgroundColor: colors.primaryGlow,
                          borderColor: colors.primary,
                        },
                      ]}
                    >
                      <Text style={[styles.activeBadgeText, { color: colors.primary }]}>
                        ACTIVE
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => void handleUpgradePlan('free')}
                    disabled={busyAction !== null}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.devResetBtn,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderColor: colors.border,
                      },
                      pressed && { opacity: 0.78 },
                    ]}
                  >
                    <Text style={[styles.devResetText, { color: colors.textSecondary }]}>
                      {busyAction === 'plan-free'
                        ? 'Switching to Free...'
                        : 'Switch back to Free (Test Gating)'}
                    </Text>
                  </Pressable>
                </GlassCard>
              ) : null}

              {/* OPTION A: Invite Friends & Earn Upper Tiers Free */}
              <View style={styles.sectionHeaderRow}>
                <View style={styles.optionPill}>
                  <Gift size={12} color="#06E5C3" strokeWidth={2.5} />
                  <Text style={styles.optionPillText}>OPTION A · EARN FREE</Text>
                </View>
                <Text style={[styles.sectionMeta, { color: colors.textMuted }]}>
                  +{billing.pointsPerInvite} pts / friend
                </Text>
              </View>

              <GlassCard elevated accentColor={colors.primary} padding={16}>
                <Text style={[styles.cardHeading, { color: colors.text }]}>
                  Invite Friends & Unlock L2-L5 Free
                </Text>
                <Text style={[styles.cardSub, { color: colors.textSecondary }]}>
                  Level 1 Cloze is always free. Share your invite code, and every friend who joins awards{' '}
                  <Text style={[styles.monoInline, { color: colors.primary }]}>
                    +{billing.pointsPerInvite} pts
                  </Text>{' '}
                  to unlock upper interview tiers at $0.
                </Text>

                {/* Referral Code Box + 1-Tap Share */}
                <View
                  style={[
                    styles.codeBox,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: `${colors.primary}55`,
                    },
                  ]}
                >
                  <View style={styles.codeCol}>
                    <Text style={[styles.codeLabel, { color: colors.textMuted }]}>
                      YOUR INVITE CODE
                    </Text>
                    <Text
                      selectable
                      style={[styles.codeValue, { color: colors.primary }]}
                    >
                      {billing.referralCode}
                    </Text>
                  </View>

                  <Pressable
                    onPress={() => void handleShareInvite()}
                    accessibilityRole="button"
                    accessibilityLabel="Share referral code"
                    style={({ pressed }) => [
                      styles.shareBtn,
                      { backgroundColor: colors.primary },
                      pressed && { opacity: 0.85, transform: [{ scale: 0.97 }] },
                    ]}
                  >
                    <Share2 size={14} color={colors.onPrimary} strokeWidth={2.5} />
                    <Text style={[styles.shareBtnText, { color: colors.onPrimary }]}>
                      Share
                    </Text>
                  </Pressable>
                </View>

                {/* Bonus Points Live Progress Bar */}
                <View style={styles.progressBlock}>
                  <View style={styles.progressLabelsRow}>
                    <View style={styles.progressLeft}>
                      <Zap size={13} color="#FBBF24" />
                      <Text style={[styles.progressTitle, { color: colors.text }]}>
                        {nextLockedLevel !== null && nextCost !== null
                          ? `Unlock Level ${nextLockedLevel}`
                          : 'All Levels L1-L5 Unlocked'}
                      </Text>
                    </View>
                    <Text style={[styles.progressFraction, { color: colors.primary }]}>
                      {nextCost !== null
                        ? `${billing.bonusPoints} / ${nextCost} pts`
                        : `${billing.bonusPoints} pts`}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.progressTrack,
                      { backgroundColor: colors.surfaceMuted },
                    ]}
                  >
                    <LinearGradient
                      colors={['#06E5C3', '#38BDF8', '#8B5CF6']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={[
                        styles.progressFill,
                        { width: `${Math.max(6, progressPct)}%` },
                      ]}
                    />
                  </View>

                  <View style={styles.progressFooterRow}>
                    <View style={styles.inviteStatRow}>
                      <Users size={12} color={colors.textMuted} />
                      <Text style={[styles.progressFootText, { color: colors.textMuted }]}>
                        {billing.inviteCount} friend{billing.inviteCount === 1 ? '' : 's'} joined
                      </Text>
                    </View>
                    <Text style={[styles.progressFootText, { color: colors.textSecondary }]}>
                      Unlocked: L1{billing.unlockedMaxLevel > 1 ? `-L${billing.unlockedMaxLevel}` : ' Free'}
                    </Text>
                  </View>
                </View>

                {/* Radiant Unlock Level Button (when user has enough bonus points!) */}
                {canUnlockWithPoints && nextLockedLevel !== null ? (
                  <Pressable
                    onPress={() => void handleUnlockLevelWithPoints()}
                    disabled={busyAction !== null}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.unlockCtaShadow,
                      pressed && { opacity: 0.92, transform: [{ scale: 0.985 }] },
                    ]}
                  >
                    <LinearGradient
                      colors={['#06E5C3', '#10B981', '#0EA5E9']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.unlockCtaGradient}
                    >
                      <Unlock size={16} color="#041216" strokeWidth={2.6} />
                      <Text style={styles.unlockCtaText}>
                        {busyAction === 'unlock'
                          ? `Unlocking Level ${nextLockedLevel}...`
                          : `Unlock Level ${nextLockedLevel} Now (Free!)`}
                      </Text>
                    </LinearGradient>
                  </Pressable>
                ) : null}

                {/* Interactive Simulator Helper: Simulate Friend Joined (+250 pts) */}
                <AnimatedButton
                  label={`Simulate Invite (+${billing.pointsPerInvite} pts)`}
                  variant="secondary"
                  size="md"
                  fullWidth
                  loading={busyAction === 'simulate'}
                  icon={<UserPlus size={15} color={colors.primary} strokeWidth={2.4} />}
                  onPress={() => void handleSimulateFriendJoined()}
                  style={styles.simulateBtn}
                />

                {/* Collapsible Redeem Friend's Code Drawer */}
                <View
                  style={[
                    styles.redeemContainer,
                    { borderTopColor: colors.borderSubtle },
                  ]}
                >
                  <Pressable
                    onPress={() => {
                      haptics.tick();
                      setRedeemOpen((prev) => !prev);
                    }}
                    accessibilityRole="button"
                    style={styles.redeemToggle}
                  >
                    <View style={styles.redeemToggleLeft}>
                      <Tag size={14} color={colors.accent} />
                      <Text style={[styles.redeemToggleText, { color: colors.textSecondary }]}>
                        Have a friend&apos;s referral code?
                      </Text>
                    </View>
                    {redeemOpen ? (
                      <ChevronUp size={16} color={colors.textMuted} />
                    ) : (
                      <ChevronDown size={16} color={colors.textMuted} />
                    )}
                  </Pressable>

                  {redeemOpen ? (
                    <View style={styles.redeemRow}>
                      <View
                        style={[
                          styles.redeemInputBox,
                          {
                            backgroundColor: colors.surfaceMuted,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <TextInput
                          value={redeemInput}
                          onChangeText={setRedeemInput}
                          placeholder="VIV-FRIEND99"
                          placeholderTextColor={colors.textMuted}
                          autoCapitalize="characters"
                          autoCorrect={false}
                          style={[styles.redeemInput, { color: colors.text }]}
                        />
                      </View>
                      <AnimatedButton
                        label="Redeem"
                        size="sm"
                        loading={busyAction === 'redeem'}
                        onPress={() => void handleRedeemCode()}
                      />
                    </View>
                  ) : null}
                </View>
              </GlassCard>

              {/* OPTION B: Affordable VivaVoce Pro ($2/month) */}
              <View style={[styles.sectionHeaderRow, { marginTop: 4 }]}>
                <View
                  style={[
                    styles.optionPill,
                    {
                      backgroundColor: 'rgba(139, 92, 246, 0.16)',
                      borderColor: 'rgba(139, 92, 246, 0.45)',
                    },
                  ]}
                >
                  <Crown size={12} color="#C4B5FD" strokeWidth={2.5} />
                  <Text style={[styles.optionPillText, { color: '#DDD6FE' }]}>
                    OPTION B · INSTANT PRO
                  </Text>
                </View>
                <Text style={[styles.sectionMeta, { color: colors.textMuted }]}>
                  Cancel anytime
                </Text>
              </View>

              {/* Glowing Starter Pro ($2/mo · $18/yr) Card */}
              <View
                style={[
                  styles.proCardShadow,
                  { backgroundColor: isDark ? '#0F242B' : '#FFFFFF' },
                ]}
              >
                <LinearGradient
                  colors={
                    isDark
                      ? ['#0F242B', '#151930', '#111622']
                      : ['#E6FAF6', '#EEF2FF', '#FFFFFF']
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[
                    styles.proCardGradient,
                    { borderColor: colors.primary },
                  ]}
                >
                  <View style={styles.planTopRow}>
                    <View style={styles.planNameWrap}>
                      <Text style={[styles.planTitle, { color: colors.text }]}>
                        {proPlan?.name ?? 'Starter Pro'}
                      </Text>
                      <View
                        style={[
                          styles.popularBadge,
                          { backgroundColor: colors.primary },
                        ]}
                      >
                        <Text style={[styles.popularBadgeText, { color: colors.onPrimary }]}>
                          {proPlan?.badge ?? 'MOST POPULAR'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.priceCol}>
                      <Text style={[styles.priceBig, { color: colors.primary }]}>
                        ${proPlan?.priceMonthlyUsd ?? 2}
                        <Text style={[styles.priceUnit, { color: colors.textSecondary }]}>
                          /mo
                        </Text>
                      </Text>
                      <Text style={[styles.priceYearly, { color: colors.textMuted }]}>
                        or ${proPlan?.priceYearlyUsd ?? 18}/yr (save 25%)
                      </Text>
                    </View>
                  </View>

                  <Text style={[styles.proPitch, { color: colors.textSecondary }]}>
                    Less than a coffee: unlock all 5 levels (L1-L5), unlimited voice grading, FSRS Weakness Crusher, and Mock Interviews.
                  </Text>

                  <View style={styles.featureList}>
                    {(
                      proPlan?.features ?? [
                        'All 5 Difficulty Levels (L1 Cloze → L5 Principal War-Room)',
                        'Unlimited strict voice grading & annotated transcripts',
                        'FSRS Weakness Crusher & Role Mock Interview Gauntlets',
                      ]
                    ).map((feat) => (
                      <View key={feat} style={styles.featureRow}>
                        <Check size={14} color={colors.primary} strokeWidth={2.8} />
                        <Text style={[styles.featureText, { color: colors.text }]}>
                          {feat}
                        </Text>
                      </View>
                    ))}
                  </View>

                  <AnimatedButton
                    label={
                      billing.tier === 'pro'
                        ? 'Current: Starter Pro'
                        : 'Go Pro · $2/mo'
                    }
                    variant="primary"
                    size="lg"
                    fullWidth
                    disabled={billing.tier === 'pro'}
                    loading={busyAction === 'plan-pro'}
                    icon={<Sparkles size={16} color={colors.onPrimary} strokeWidth={2.5} />}
                    onPress={() => void handleUpgradePlan('pro')}
                    style={styles.planCta}
                  />
                </LinearGradient>
              </View>

              {/* Career Accelerator ($5/mo) Card */}
              <GlassCard elevated accentColor={colors.accent} padding={16}>
                <View style={styles.planTopRow}>
                  <View style={styles.planNameWrap}>
                    <Text style={[styles.planTitle, { color: colors.text }]}>
                      {teamPlan?.name ?? 'Career Accelerator'}
                    </Text>
                    <View
                      style={[
                        styles.accelBadge,
                        {
                          backgroundColor: colors.accentGlow,
                          borderColor: `${colors.accent}66`,
                        },
                      ]}
                    >
                      <Text style={[styles.accelBadgeText, { color: '#DDD6FE' }]}>
                        {teamPlan?.badge ?? 'FAST TRACK'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.priceCol}>
                    <Text style={[styles.priceBig, { color: colors.text }]}>
                      ${teamPlan?.priceMonthlyUsd ?? 5}
                      <Text style={[styles.priceUnit, { color: colors.textSecondary }]}>
                        /mo
                      </Text>
                    </Text>
                    <Text style={[styles.priceYearly, { color: colors.textMuted }]}>
                      or ${teamPlan?.priceYearlyUsd ?? 48}/yr
                    </Text>
                  </View>
                </View>

                <View style={[styles.featureList, { marginTop: 10 }]}>
                  {(
                    teamPlan?.features ?? [
                      'Everything in Starter Pro ($2/mo)',
                      'Priority LLM bar-raiser rubric escalation & deep probes',
                      'Unlimited L5 Principal Boss War-Rooms & speaking telemetry',
                    ]
                  ).map((feat) => (
                    <View key={feat} style={styles.featureRow}>
                      <Check size={14} color={colors.accent} strokeWidth={2.8} />
                      <Text style={[styles.featureText, { color: colors.textSecondary }]}>
                        {feat}
                      </Text>
                    </View>
                  ))}
                </View>

                <AnimatedButton
                  label={
                    billing.tier === 'team'
                      ? 'Current: Accelerator'
                      : 'Accelerator · $5/mo'
                  }
                  variant="secondary"
                  size="md"
                  fullWidth
                  disabled={billing.tier === 'team'}
                  loading={busyAction === 'plan-team'}
                  icon={<Rocket size={15} color={colors.accent} strokeWidth={2.4} />}
                  onPress={() => void handleUpgradePlan('team')}
                  style={styles.planCta}
                />
              </GlassCard>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  auroraBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 300,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  topBarLeft: {
    gap: 4,
  },
  crownPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  crownPillText: {
    fontFamily: FONT.semiBold,
    fontSize: 10,
    letterSpacing: 0.7,
  },
  modalTitle: {
    fontFamily: FONT.display,
    fontSize: 22,
    letterSpacing: -0.5,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 34,
    gap: 14,
  },
  contextBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 13,
  },
  contextIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(245, 158, 11, 0.20)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contextCopy: {
    flex: 1,
    gap: 2,
  },
  contextTitle: {
    fontFamily: FONT.heading,
    fontSize: 13,
  },
  contextSub: {
    fontFamily: FONT.body,
    fontSize: 12,
    lineHeight: 17,
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  feedbackText: {
    flex: 1,
    fontFamily: FONT.bodyMedium,
    fontSize: 12.5,
    lineHeight: 17,
  },
  activeProTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  activeProTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  activeProTitle: {
    fontFamily: FONT.heading,
    fontSize: 15,
  },
  activeProSub: {
    fontFamily: FONT.body,
    fontSize: 12,
    marginTop: 2,
  },
  activeBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  activeBadgeText: {
    fontFamily: FONT.monoBold,
    fontSize: 10,
    letterSpacing: 0.6,
  },
  devResetBtn: {
    marginTop: 12,
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  devResetText: {
    fontFamily: FONT.bodySemiBold,
    fontSize: 11.5,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(6, 229, 195, 0.14)',
    borderColor: 'rgba(6, 229, 195, 0.42)',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  optionPillText: {
    fontFamily: FONT.monoBold,
    fontSize: 10,
    color: '#06E5C3',
    letterSpacing: 0.5,
  },
  sectionMeta: {
    fontFamily: FONT.mono,
    fontSize: 11,
  },
  cardHeading: {
    fontFamily: FONT.display,
    fontSize: 17,
    letterSpacing: -0.3,
  },
  cardSub: {
    fontFamily: FONT.body,
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 4,
  },
  monoInline: {
    fontFamily: FONT.monoBold,
  },
  codeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingVertical: 10,
    paddingHorizontal: 13,
    marginTop: 13,
    gap: 10,
  },
  codeCol: {
    gap: 2,
  },
  codeLabel: {
    fontFamily: FONT.semiBold,
    fontSize: 9.5,
    letterSpacing: 0.7,
  },
  codeValue: {
    fontFamily: FONT.monoBold,
    fontSize: 18,
    letterSpacing: 1.2,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADII.sm,
  },
  shareBtnText: {
    fontFamily: FONT.heading,
    fontSize: 13,
  },
  progressBlock: {
    marginTop: 14,
    gap: 7,
  },
  progressLabelsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  progressTitle: {
    fontFamily: FONT.semiBold,
    fontSize: 12.5,
  },
  progressFraction: {
    fontFamily: FONT.monoBold,
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 9,
    borderRadius: RADII.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: RADII.pill,
  },
  progressFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inviteStatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  progressFootText: {
    fontFamily: FONT.bodyMedium,
    fontSize: 11,
  },
  unlockCtaShadow: {
    marginTop: 14,
    borderRadius: RADII.md,
    backgroundColor: '#06E5C3',
    ...Platform.select({
      ios: {
        shadowColor: '#06E5C3',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.36,
        shadowRadius: 14,
      },
      android: { elevation: 6 },
      default: {},
    }),
  },
  unlockCtaGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: RADII.md,
  },
  unlockCtaText: {
    fontFamily: FONT.display,
    color: '#041216',
    fontSize: 14.5,
    letterSpacing: -0.2,
  },
  simulateBtn: {
    marginTop: 12,
  },
  redeemContainer: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    gap: 10,
  },
  redeemToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  redeemToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  redeemToggleText: {
    fontFamily: FONT.bodySemiBold,
    fontSize: 12.5,
  },
  redeemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  redeemInputBox: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 11,
    height: 40,
    justifyContent: 'center',
  },
  redeemInput: {
    fontFamily: FONT.monoBold,
    fontSize: 13,
    letterSpacing: 0.8,
  },
  proCardShadow: {
    borderRadius: RADII.lg,
    backgroundColor: '#0F242B',
    ...Platform.select({
      ios: {
        shadowColor: '#06E5C3',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.28,
        shadowRadius: 18,
      },
      android: { elevation: 7 },
      default: {},
    }),
  },
  proCardGradient: {
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    padding: 16,
  },
  planTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  planNameWrap: {
    flex: 1,
    gap: 6,
  },
  planTitle: {
    fontFamily: FONT.display,
    fontSize: 18,
    letterSpacing: -0.3,
  },
  popularBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  popularBadgeText: {
    fontFamily: FONT.monoBold,
    fontSize: 9.5,
    letterSpacing: 0.5,
  },
  accelBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  accelBadgeText: {
    fontFamily: FONT.monoBold,
    fontSize: 9.5,
    letterSpacing: 0.5,
  },
  priceCol: {
    alignItems: 'flex-end',
  },
  priceBig: {
    fontFamily: FONT.monoBold,
    fontSize: 24,
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  priceUnit: {
    fontFamily: FONT.bodyMedium,
    fontSize: 12,
  },
  priceYearly: {
    fontFamily: FONT.body,
    fontSize: 11,
    marginTop: 1,
  },
  proPitch: {
    fontFamily: FONT.body,
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 10,
  },
  featureList: {
    marginTop: 12,
    gap: 7,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  featureText: {
    flex: 1,
    fontFamily: FONT.bodyMedium,
    fontSize: 12.5,
    lineHeight: 17,
  },
  planCta: {
    marginTop: 15,
  },
});
