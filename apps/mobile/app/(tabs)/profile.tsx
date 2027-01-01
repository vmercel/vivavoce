import React, { useCallback, useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Check,
  Crown,
  Download,
  Gift,
  LogOut,
  Mic,
  Moon,
  RotateCcw,
  Server,
  Shield,
  Snowflake,
  Sparkles,
  Sun,
  Trash2,
  User,
  Vibrate,
  Volume2,
  X,
  Zap,
} from 'lucide-react-native';

import {
  apiClient,
  getDomainColor,
  haptics,
  MONO_FONT,
  RADII,
  TYPOGRAPHY,
  useAuthStore,
  usePreferencesStore,
  useTheme,
} from '../../src/core';
import { AnimatedButton, GlassCard } from '../../src/ui';
import { TierBadge } from '../../src/features/shared/BrandMark';
import { UpgradeModal } from '../../src/features/billing/UpgradeModal';
import {
  getFallbackAnalytics,
  getFallbackBillingStatus,
  LAUNCH_DOMAINS,
} from '../../src/features/shared/catalog';

const DEFAULT_API_URL = 'http://localhost:4000';

export default function ProfileSettingsScreen() {
  const { colors, isDark, toggleTheme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);

  const holdToSpeak = usePreferencesStore((s) => s.holdToSpeak);
  const showLiveTranscript = usePreferencesStore((s) => s.showLiveTranscript);
  const autoReadTts = usePreferencesStore((s) => s.autoReadTts);
  const hapticsEnabled = usePreferencesStore((s) => s.hapticsEnabled);
  const apiBaseUrl = usePreferencesStore((s) => s.apiBaseUrl);

  const setHoldToSpeak = usePreferencesStore((s) => s.setHoldToSpeak);
  const setShowLiveTranscript = usePreferencesStore((s) => s.setShowLiveTranscript);
  const setAutoReadTts = usePreferencesStore((s) => s.setAutoReadTts);
  const setHapticsEnabled = usePreferencesStore((s) => s.setHapticsEnabled);
  const setApiBaseUrl = usePreferencesStore((s) => s.setApiBaseUrl);
  const resetCoaches = usePreferencesStore((s) => s.resetCoaches);

  const [serverDraft, setServerDraft] = useState(apiBaseUrl || DEFAULT_API_URL);
  const [savedServerNotice, setSavedServerNotice] = useState(false);
  const [coachResetNotice, setCoachResetNotice] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const analyticsQuery = useQuery({
    queryKey: ['analytics'],
    queryFn: () => apiClient.getAnalytics(),
  });

  const billingQuery = useQuery({
    queryKey: ['billing'],
    queryFn: () => apiClient.getBillingStatus(),
  });

  useFocusEffect(
    useCallback(() => {
      void analyticsQuery.refetch();
      void billingQuery.refetch();
    }, [analyticsQuery.refetch, billingQuery.refetch])
  );

  const analytics = analyticsQuery.data ?? getFallbackAnalytics();
  const billing = billingQuery.data ?? getFallbackBillingStatus(user?.displayName);
  const isPro = billing.tier === 'pro' || billing.tier === 'team';
  const tierDisplayLabel =
    billing.tier === 'team'
      ? 'Career Accelerator ($5/mo)'
      : billing.tier === 'pro'
        ? 'VivaVoce Pro ($2/mo)'
        : 'Free ($0)';
  const tabBarClearance = 82 + Math.max(insets.bottom, Platform.OS === 'ios' ? 16 : 10);

  const initials = useMemo(() => {
    const raw = (user?.displayName || 'VV').trim();
    const parts = raw.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return raw.slice(0, 2).toUpperCase();
  }, [user?.displayName]);

  const exportPayloadPreview = useMemo(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      policy: 'Anti-spoiler enforced: model answers are never persisted or exported',
      profile: {
        id: user?.id ?? 'guest',
        displayName: user?.displayName ?? 'Engineer',
        email: user?.email ?? null,
        targetRole: user?.targetRole ?? 'ML Engineer',
        targetDomains: user?.targetDomains ?? [],
        dailyGoalMinutes: user?.dailyGoalMinutes ?? 15,
      },
      summary: {
        overallReadiness: analytics.overallReadiness,
        accountLevel: analytics.accountLevel,
        totalXp: analytics.totalXp,
        totalAttempts: analytics.totalAttempts,
        sRankRatePct: analytics.sRankRatePct,
        currentStreakDays: analytics.currentStreakDays,
        streakFreezes: analytics.streakFreezes,
      },
      domainElo: analytics.domainProgress.map((d) => ({
        domain: d.domainSlug,
        elo: d.elo,
        tier: d.tier,
        readinessScore: d.readinessScore,
      })),
      recentAttemptTranscripts: analytics.recentHistory.slice(0, 10).map((h) => ({
        attemptId: h.attemptId,
        questionTitle: h.questionTitle,
        domain: h.domainSlug,
        level: h.level,
        score: h.score,
        rank: h.rank,
        transcript: h.transcript,
        createdAt: h.createdAt,
      })),
    };
    return JSON.stringify(payload, null, 2);
  }, [analytics, user]);

  const handleSaveServerUrl = () => {
    haptics.buttonPress();
    const trimmed = serverDraft.trim() || DEFAULT_API_URL;
    setApiBaseUrl(trimmed);
    setServerDraft(trimmed);
    setSavedServerNotice(true);
    void queryClient.invalidateQueries();
    setTimeout(() => setSavedServerNotice(false), 2400);
  };

  const handleResetServerUrl = () => {
    haptics.tick();
    setServerDraft(DEFAULT_API_URL);
    setApiBaseUrl(DEFAULT_API_URL);
    setSavedServerNotice(true);
    void queryClient.invalidateQueries();
    setTimeout(() => setSavedServerNotice(false), 2400);
  };

  const handleResetCoaches = () => {
    haptics.buttonPress();
    resetCoaches();
    setCoachResetNotice(true);
    setTimeout(() => setCoachResetNotice(false), 2400);
  };

  const handleSignOut = async () => {
    haptics.buttonPress();
    queryClient.clear();
    await signOut();
    router.replace('/(auth)/login' as Href);
  };

  const handleConfirmDeleteAccount = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      try {
        await apiClient.deleteMe();
      } catch {
        // Proceed with local wipe even if offline
      }
      queryClient.clear();
      await signOut();
      setDeleteModalOpen(false);
      router.replace('/(auth)/login' as Href);
    } finally {
      setDeleting(false);
    }
  };

  const switchTrackColor = {
    false: isDark ? '#243049' : '#CBD5E1',
    true: colors.primary,
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      {/* Midnight Aurora Ambient Backdrop */}
      <LinearGradient
        pointerEvents="none"
        colors={
          isDark
            ? [
                'rgba(6, 229, 195, 0.14)',
                'rgba(139, 92, 246, 0.09)',
                'rgba(9, 12, 18, 0)',
              ]
            : [
                'rgba(0, 168, 143, 0.10)',
                'rgba(124, 58, 237, 0.05)',
                'rgba(243, 246, 251, 0)',
              ]
        }
        locations={[0, 0.42, 1]}
        style={styles.auroraBackdrop}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: tabBarClearance },
        ]}
      >
        {/* Header */}
        <View style={styles.headerBlock}>
          <View style={styles.titleRow}>
            <User size={21} color={colors.primary} />
            <Text
              style={[
                TYPOGRAPHY.h1,
                styles.headingDisplay,
                { color: colors.text },
              ]}
            >
              Profile & Settings
            </Text>
          </View>
          <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
            Voice calibration, Obsidian UX preferences & data compliance
          </Text>
        </View>

        {/* Profile Summary Card */}
        <GlassCard elevated glow accentColor={colors.primary} padding={18}>
          <View style={styles.profileTopRow}>
            <View
              style={[
                styles.avatarCircle,
                {
                  backgroundColor: colors.primaryGlow,
                  borderColor: colors.primary,
                },
              ]}
            >
              <Text style={[styles.avatarInitials, { color: colors.primary }]}>
                {initials}
              </Text>
            </View>

            <View style={styles.profileIdentity}>
              <Text
                style={[
                  TYPOGRAPHY.h2,
                  styles.headingBold,
                  { color: colors.text },
                ]}
                numberOfLines={1}
              >
                {user?.displayName || 'Guest Engineer'}
              </Text>
              <Text style={[styles.profileRole, { color: colors.primary }]}>
                {user?.targetRole || 'ML Engineer'}
                {user?.isGuest ? ' · Guest Mode' : ''}
              </Text>
              {user?.email ? (
                <Text style={[styles.profileEmail, { color: colors.textMuted }]}>
                  {user.email}
                </Text>
              ) : null}
            </View>
          </View>

          {/* Level / XP / Freezes Strip */}
          <View
            style={[
              styles.statsStrip,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <View style={styles.statCell}>
              <View style={styles.statCellIcon}>
                <Sparkles size={13} color={colors.primary} />
                <Text style={[styles.statVal, { color: colors.text }]}>
                  Lv.{analytics.accountLevel}
                </Text>
              </View>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>
                Account Level
              </Text>
            </View>

            <View
              style={[
                styles.statDivider,
                { backgroundColor: colors.borderSubtle },
              ]}
            />

            <View style={styles.statCell}>
              <View style={styles.statCellIcon}>
                <Zap size={13} color="#FBBF24" />
                <Text style={[styles.statVal, { color: colors.text }]}>
                  {analytics.totalXp}
                </Text>
              </View>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>
                Total XP
              </Text>
            </View>

            <View
              style={[
                styles.statDivider,
                { backgroundColor: colors.borderSubtle },
              ]}
            />

            <View style={styles.statCell}>
              <View style={styles.statCellIcon}>
                <Snowflake size={13} color="#38BDF8" />
                <Text style={[styles.statVal, { color: colors.text }]}>
                  {analytics.streakFreezes}
                </Text>
              </View>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>
                Streak Freezes
              </Text>
            </View>
          </View>

          {/* Domain Tier Badges */}
          <View style={styles.badgesSection}>
            <Text style={[styles.badgesKicker, { color: colors.textMuted }]}>
              DOMAIN TIER BADGES
            </Text>
            <View style={styles.badgesGrid}>
              {LAUNCH_DOMAINS.map((meta) => {
                const progress = analytics.domainProgress.find(
                  (d) => d.domainSlug === meta.slug
                );
                const token = getDomainColor(meta.slug);
                return (
                  <View
                    key={meta.slug}
                    style={[
                      styles.domainTierTile,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderColor: colors.borderSubtle,
                      },
                    ]}
                  >
                    <View style={styles.domainTierHeader}>
                      <View
                        style={[
                          styles.smallDot,
                          { backgroundColor: token.primary },
                        ]}
                      />
                      <Text
                        style={[styles.domainTierName, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {meta.shortName}
                      </Text>
                    </View>
                    <TierBadge
                      tier={progress?.tier ?? 'Silver'}
                      elo={progress?.elo ?? 1100}
                      compact
                    />
                  </View>
                );
              })}
            </View>
          </View>
        </GlassCard>

        {/* Subscription & Invite Bonus Card */}
        <GlassCard
          elevated
          glow={isPro}
          accentColor={isPro ? colors.primary : colors.accent}
          padding={16}
        >
          <View style={styles.billingHeaderRow}>
            <View style={styles.billingTitleWrap}>
              {isPro ? (
                <Crown size={17} color={colors.primary} strokeWidth={2.5} />
              ) : (
                <Gift size={17} color="#C4B5FD" strokeWidth={2.4} />
              )}
              <Text style={[styles.sectionKicker, { color: colors.textMuted, marginBottom: 0 }]}>
                SUBSCRIPTION & INVITE BONUS
              </Text>
            </View>

            <View
              style={[
                styles.tierChip,
                {
                  backgroundColor: isPro
                    ? colors.primaryGlow
                    : 'rgba(139, 92, 246, 0.15)',
                  borderColor: isPro
                    ? `${colors.primary}66`
                    : 'rgba(139, 92, 246, 0.45)',
                },
              ]}
            >
              <Text
                style={[
                  styles.tierChipText,
                  { color: isPro ? colors.primary : '#DDD6FE' },
                ]}
              >
                {tierDisplayLabel}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.billingMetricsStrip,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <View style={styles.billingMetricCell}>
              <Text style={[styles.billingMetricLbl, { color: colors.textMuted }]}>
                ACCESS
              </Text>
              <Text style={[styles.billingMetricVal, { color: colors.text }]}>
                {billing.unlockedMaxLevel === 1
                  ? 'L1 Free'
                  : `L1-L${billing.unlockedMaxLevel}`}
              </Text>
            </View>

            <View
              style={[
                styles.statDivider,
                { backgroundColor: colors.borderSubtle },
              ]}
            />

            <View style={styles.billingMetricCell}>
              <Text style={[styles.billingMetricLbl, { color: colors.textMuted }]}>
                BONUS PTS
              </Text>
              <Text style={[styles.billingMetricVal, { color: colors.primary }]}>
                {billing.bonusPoints}
              </Text>
            </View>

            <View
              style={[
                styles.statDivider,
                { backgroundColor: colors.borderSubtle },
              ]}
            />

            <View style={styles.billingMetricCell}>
              <Text style={[styles.billingMetricLbl, { color: colors.textMuted }]}>
                INVITE CODE
              </Text>
              <Text
                style={[styles.billingCodeVal, { color: '#C4B5FD' }]}
                numberOfLines={1}
              >
                {billing.referralCode}
              </Text>
            </View>
          </View>

          <AnimatedButton
            label="Plan & Invites"
            variant={isPro ? 'secondary' : 'primary'}
            size="md"
            fullWidth
            icon={
              isPro ? (
                <Crown size={15} color={colors.primary} strokeWidth={2.4} />
              ) : (
                <Sparkles size={15} color={colors.onPrimary} strokeWidth={2.4} />
              )
            }
            rightIcon={
              <ArrowRight
                size={15}
                color={isPro ? colors.text : colors.onPrimary}
                strokeWidth={2.5}
              />
            }
            onPress={() => {
              haptics.tick();
              setUpgradeModalOpen(true);
            }}
            style={styles.manageBillingBtn}
          />
        </GlassCard>

        {/* Audio & UX Preferences */}
        <GlassCard elevated padding={16}>
          <Text style={[styles.sectionKicker, { color: colors.textMuted }]}>
            AUDIO & UX PREFERENCES
          </Text>

          <View style={styles.prefList}>
            {/* Hold-to-Speak Mode */}
            <View
              style={[
                styles.prefRow,
                { borderBottomColor: colors.borderSubtle },
              ]}
            >
              <View style={styles.prefLeft}>
                <Mic size={18} color={colors.primary} />
                <View style={styles.prefCopy}>
                  <Text style={[styles.prefTitle, { color: colors.text }]}>
                    Hold-to-Speak Mode
                  </Text>
                  <Text style={[styles.prefDesc, { color: colors.textSecondary }]}>
                    Press & hold mic orb while speaking instead of tap toggle
                  </Text>
                </View>
              </View>
              <Switch
                value={holdToSpeak}
                onValueChange={(val) => {
                  haptics.tick();
                  setHoldToSpeak(val);
                }}
                trackColor={switchTrackColor}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* Show Live Transcript */}
            <View
              style={[
                styles.prefRow,
                { borderBottomColor: colors.borderSubtle },
              ]}
            >
              <View style={styles.prefLeft}>
                <Sparkles size={18} color={colors.accent} />
                <View style={styles.prefCopy}>
                  <Text style={[styles.prefTitle, { color: colors.text }]}>
                    Show Live Transcript
                  </Text>
                  <Text style={[styles.prefDesc, { color: colors.textSecondary }]}>
                    Display real-time captions & editable preview before grading
                  </Text>
                </View>
              </View>
              <Switch
                value={showLiveTranscript}
                onValueChange={(val) => {
                  haptics.tick();
                  setShowLiveTranscript(val);
                }}
                trackColor={switchTrackColor}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* Auto-Read Questions (TTS) */}
            <View
              style={[
                styles.prefRow,
                { borderBottomColor: colors.borderSubtle },
              ]}
            >
              <View style={styles.prefLeft}>
                <Volume2 size={18} color="#38BDF8" />
                <View style={styles.prefCopy}>
                  <Text style={[styles.prefTitle, { color: colors.text }]}>
                    Auto-Read Questions (TTS)
                  </Text>
                  <Text style={[styles.prefDesc, { color: colors.textSecondary }]}>
                    Automatically read each interview prompt aloud on card entry
                  </Text>
                </View>
              </View>
              <Switch
                value={autoReadTts}
                onValueChange={(val) => {
                  haptics.tick();
                  setAutoReadTts(val);
                }}
                trackColor={switchTrackColor}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* Haptic Feedback */}
            <View
              style={[
                styles.prefRow,
                { borderBottomColor: colors.borderSubtle },
              ]}
            >
              <View style={styles.prefLeft}>
                <Vibrate size={18} color="#F59E0B" />
                <View style={styles.prefCopy}>
                  <Text style={[styles.prefTitle, { color: colors.text }]}>
                    Haptic Feedback
                  </Text>
                  <Text style={[styles.prefDesc, { color: colors.textSecondary }]}>
                    Tactile pulses on mic capture, swipes & S-Rank celebrations
                  </Text>
                </View>
              </View>
              <Switch
                value={hapticsEnabled}
                onValueChange={(val) => {
                  setHapticsEnabled(val);
                  if (val) haptics.tick();
                }}
                trackColor={switchTrackColor}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* Dark / Light Theme */}
            <View
              style={[
                styles.prefRow,
                { borderBottomColor: colors.borderSubtle },
              ]}
            >
              <View style={styles.prefLeft}>
                {isDark ? (
                  <Moon size={18} color="#A78BFA" />
                ) : (
                  <Sun size={18} color="#F59E0B" />
                )}
                <View style={styles.prefCopy}>
                  <Text style={[styles.prefTitle, { color: colors.text }]}>
                    Dark / Light Theme
                  </Text>
                  <Text style={[styles.prefDesc, { color: colors.textSecondary }]}>
                    Currently using {isDark ? 'Obsidian Dark' : 'Crisp Light'} palette
                  </Text>
                </View>
              </View>
              <Switch
                value={isDark}
                onValueChange={() => {
                  haptics.tick();
                  toggleTheme();
                }}
                trackColor={switchTrackColor}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* Reset Swipe Onboarding Coaches */}
            <View style={styles.resetCoachRow}>
              <View style={styles.prefLeft}>
                <RotateCcw size={18} color={colors.textSecondary} />
                <View style={styles.prefCopy}>
                  <Text style={[styles.prefTitle, { color: colors.text }]}>
                    Swipe Onboarding Coaches
                  </Text>
                  <Text style={[styles.prefDesc, { color: colors.textSecondary }]}>
                    Re-enable Swipe Up & Swipe Right gesture tips in sessions
                  </Text>
                </View>
              </View>
              <AnimatedButton
                label={coachResetNotice ? 'Reset!' : 'Reset'}
                variant="secondary"
                size="sm"
                onPress={handleResetCoaches}
              />
            </View>
          </View>
        </GlassCard>

        {/* Editable API Server URL */}
        <GlassCard elevated padding={16}>
          <View style={styles.serverHeader}>
            <Server size={16} color={colors.primary} />
            <Text style={[styles.sectionKicker, { color: colors.textMuted, marginBottom: 0 }]}>
              API SERVER URL
            </Text>
          </View>
          <Text style={[styles.prefDesc, { color: colors.textSecondary, marginTop: 6 }]}>
            Point VivaVoce to your local Fastify backend or staging cluster (defaults to {DEFAULT_API_URL}).
          </Text>

          <View
            style={[
              styles.urlInputBox,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
              },
            ]}
          >
            <TextInput
              value={serverDraft}
              onChangeText={setServerDraft}
              placeholder={DEFAULT_API_URL}
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              style={[styles.urlInput, { color: colors.text }]}
            />
          </View>

          <View style={styles.serverActionsRow}>
            <AnimatedButton
              label={savedServerNotice ? 'Saved' : 'Save URL'}
              size="sm"
              icon={
                savedServerNotice ? (
                  <Check size={14} color={colors.onPrimary} />
                ) : undefined
              }
              onPress={handleSaveServerUrl}
              style={{ flex: 1 }}
            />
            <AnimatedButton
              label="Reset Default"
              variant="secondary"
              size="sm"
              onPress={handleResetServerUrl}
            />
          </View>
        </GlassCard>

        {/* Privacy & App Store Compliance */}
        <GlassCard elevated padding={16}>
          <View style={styles.serverHeader}>
            <Shield size={16} color={colors.primary} />
            <Text style={[styles.sectionKicker, { color: colors.textMuted, marginBottom: 0 }]}>
              PRIVACY & COMPLIANCE
            </Text>
          </View>

          <View style={styles.complianceStack}>
            <AnimatedButton
              label="Export My Data"
              variant="secondary"
              size="md"
              fullWidth
              icon={<Download size={16} color={colors.primary} />}
              onPress={() => setExportModalOpen(true)}
            />

            <AnimatedButton
              label="Sign Out"
              variant="secondary"
              size="md"
              fullWidth
              icon={<LogOut size={16} color={colors.text} />}
              onPress={handleSignOut}
            />

            <AnimatedButton
              label="Delete Account"
              variant="danger"
              size="md"
              fullWidth
              icon={<Trash2 size={16} color="#FFFFFF" />}
              onPress={() => setDeleteModalOpen(true)}
            />
          </View>
        </GlassCard>
      </ScrollView>

      {/* Export My Data Preview Modal */}
      {exportModalOpen ? (
        <Modal
          visible
          transparent
          animationType="fade"
          onRequestClose={() => setExportModalOpen(false)}
        >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
          <GlassCard
            elevated
            accentColor={colors.primary}
            padding={18}
            style={styles.modalCard}
          >
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Download size={18} color={colors.primary} />
                <Text style={[TYPOGRAPHY.h3, { color: colors.text }]}>
                  Export My Data (JSON)
                </Text>
              </View>
              <Pressable
                onPress={() => setExportModalOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Close export modal"
              >
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>

            <Text style={[styles.modalDesc, { color: colors.textSecondary }]}>
              Includes your profile, Elo ratings, and spoken transcripts. Locked model answers are excluded under VivaVoce's anti-spoiler rules.
            </Text>

            <ScrollView
              style={[
                styles.jsonPreviewBox,
                {
                  backgroundColor: colors.codeBg,
                  borderColor: colors.codeBorder,
                },
              ]}
            >
              <Text selectable style={styles.jsonText}>
                {exportPayloadPreview}
              </Text>
            </ScrollView>

            <AnimatedButton
              label="Done"
              size="md"
              fullWidth
              onPress={() => setExportModalOpen(false)}
              style={{ marginTop: 14 }}
            />
          </GlassCard>
        </View>
        </Modal>
      ) : null}

      {/* Delete Account Confirmation Modal */}
      {deleteModalOpen ? (
        <Modal
          visible
          transparent
          animationType="fade"
          onRequestClose={() => setDeleteModalOpen(false)}
        >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
          <GlassCard
            elevated
            accentColor={colors.danger}
            padding={20}
            style={styles.modalCard}
          >
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Trash2 size={18} color={colors.danger} />
                <Text style={[TYPOGRAPHY.h3, { color: colors.text }]}>
                  Delete Account?
                </Text>
              </View>
              <Pressable
                onPress={() => setDeleteModalOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Cancel account deletion"
              >
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>

            <Text style={[styles.modalDesc, { color: colors.textSecondary }]}>
              This permanently removes your VivaVoce profile, Elo ratings, FSRS review queue, and attempt history from the server and this device. This action cannot be undone.
            </Text>

            <View style={styles.deleteModalActions}>
              <AnimatedButton
                label="Cancel"
                variant="secondary"
                size="md"
                onPress={() => setDeleteModalOpen(false)}
                style={{ flex: 1 }}
              />
              <AnimatedButton
                label="Delete Forever"
                variant="danger"
                size="md"
                loading={deleting}
                onPress={handleConfirmDeleteAccount}
                style={{ flex: 1 }}
              />
            </View>
          </GlassCard>
        </View>
        </Modal>
      ) : null}
      {/* Subscription & Invite Upgrade Modal */}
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
    height: 240,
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
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  profileIdentity: {
    flex: 1,
    gap: 2,
  },
  profileRole: {
    fontSize: 13,
    fontWeight: '700',
  },
  profileEmail: {
    fontSize: 12,
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingVertical: 11,
    marginTop: 16,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  statCellIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statVal: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 16,
    fontVariant: ['tabular-nums'],
  },
  statLbl: {
    fontSize: 10,
    fontWeight: '700',
  },
  statDivider: {
    width: 1,
    height: 26,
  },
  badgesSection: {
    marginTop: 16,
    gap: 9,
  },
  badgesKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  badgesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  domainTierTile: {
    width: '48.4%',
    borderWidth: 1,
    borderRadius: RADII.sm,
    padding: 9,
    gap: 6,
  },
  domainTierHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smallDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  domainTierName: {
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  sectionKicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  prefList: {
    gap: 2,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  resetCoachRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 12,
  },
  prefLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  prefCopy: {
    flex: 1,
    gap: 2,
  },
  prefTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  prefDesc: {
    fontSize: 12,
    lineHeight: 16,
  },
  serverHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  urlInputBox: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    height: 44,
    justifyContent: 'center',
    marginTop: 10,
  },
  urlInput: {
    fontFamily: MONO_FONT,
    fontSize: 13,
  },
  serverActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  complianceStack: {
    gap: 10,
    marginTop: 12,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxHeight: '82%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  jsonPreviewBox: {
    maxHeight: 280,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
    marginTop: 12,
  },
  jsonText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    lineHeight: 16,
    color: '#94A3B8',
  },
  deleteModalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  billingHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  billingTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  tierChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  tierChipText: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10.5,
  },
  billingMetricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingVertical: 11,
    paddingHorizontal: 6,
    marginTop: 12,
  },
  billingMetricCell: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 4,
  },
  billingMetricLbl: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 9.5,
    letterSpacing: 0.6,
  },
  billingMetricVal: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  billingCodeVal: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11.5,
    letterSpacing: 0.4,
  },
  manageBillingBtn: {
    marginTop: 13,
  },
});
