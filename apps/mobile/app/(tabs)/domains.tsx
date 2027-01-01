import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  Crown,
  Gift,
  Layers,
  Lock,
  Mic,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react-native';
import { LEVEL_METADATA, type DifficultyLevel, type DomainProposal } from '@vivavo/shared';

import {
  apiClient,
  getDomainColor,
  haptics,
  LEVEL_COLORS,
  RADII,
  TYPOGRAPHY,
  useAuthStore,
  useTheme,
} from '../../src/core';
import { AnimatedButton, GlassCard, LevelPill } from '../../src/ui';
import { TierBadge } from '../../src/features/shared/BrandMark';
import { UpgradeModal } from '../../src/features/billing/UpgradeModal';
import {
  buildLessonHref,
  buildSessionHref,
  getFallbackBillingStatus,
  getFallbackDomains,
} from '../../src/features/shared/catalog';

const LEVEL_OPTIONS: Array<{ id: DifficultyLevel | null; label: string }> = [
  { id: null, label: 'All' },
  { id: 1, label: 'L1 Cloze' },
  { id: 2, label: 'L2 Bug Hunt' },
  { id: 3, label: 'L3 Trade-Offs' },
  { id: 4, label: 'L4 Critique' },
  { id: 5, label: 'L5 Scenario' },
];

export default function DomainsExplorerScreen() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const [selectedLevel, setSelectedLevel] = useState<DifficultyLevel | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [lockedContext, setLockedContext] = useState<DifficultyLevel | null>(null);
  const [proposeModalOpen, setProposeModalOpen] = useState(false);
  const [proposedName, setProposedName] = useState('');
  const [proposedRole, setProposedRole] = useState('');
  const [proposedRationale, setProposedRationale] = useState('');
  const [proposeError, setProposeError] = useState<string | null>(null);
  const [upvotedIds, setUpvotedIds] = useState<Record<string, boolean>>({});

  const domainsQuery = useQuery({
    queryKey: ['domains'],
    queryFn: () => apiClient.getDomains(),
  });

  const proposalsQuery = useQuery({
    queryKey: ['domain-proposals'],
    queryFn: () => apiClient.getDomainProposals(),
  });

  const billingQuery = useQuery({
    queryKey: ['billing'],
    queryFn: () => apiClient.getBillingStatus(),
  });

  const createProposalMutation = useMutation({
    mutationFn: (payload: { proposedName: string; targetRole?: string; rationale?: string }) =>
      apiClient.createDomainProposal(payload),
    onSuccess: (created) => {
      haptics.rankSlam();
      setProposedName('');
      setProposedRole('');
      setProposedRationale('');
      setProposeError(null);
      setProposeModalOpen(false);
      setUpvotedIds((prev) => ({ ...prev, [created.id]: true }));
      void queryClient.invalidateQueries({ queryKey: ['domain-proposals'] });
    },
    onError: (err) => {
      haptics.errorShake();
      setProposeError(err instanceof Error ? err.message : 'Could not submit proposal.');
    },
  });

  const upvoteMutation = useMutation({
    mutationFn: (proposalId: string) => apiClient.upvoteDomainProposal(proposalId),
    onSuccess: (updated) => {
      haptics.tick();
      setUpvotedIds((prev) => ({ ...prev, [updated.id]: true }));
      void queryClient.invalidateQueries({ queryKey: ['domain-proposals'] });
    },
  });

  useFocusEffect(
    useCallback(() => {
      void domainsQuery.refetch();
      void billingQuery.refetch();
      void proposalsQuery.refetch();
    }, [domainsQuery.refetch, billingQuery.refetch, proposalsQuery.refetch])
  );

  const billing = billingQuery.data ?? getFallbackBillingStatus(user?.displayName);
  const isPro = billing.tier === 'pro' || billing.tier === 'team';

  useEffect(() => {
    if (selectedLevel !== null && selectedLevel > billing.unlockedMaxLevel) {
      setSelectedLevel(null);
    }
  }, [billing.unlockedMaxLevel, selectedLevel]);

  const allDomains =
    domainsQuery.data && domainsQuery.data.length > 0
      ? domainsQuery.data
      : getFallbackDomains();

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const domains = useMemo(() => {
    if (!trimmedQuery) return allDomains;
    return allDomains.filter(
      (d) =>
        d.name.toLowerCase().includes(trimmedQuery) ||
        d.shortName.toLowerCase().includes(trimmedQuery) ||
        d.slug.toLowerCase().includes(trimmedQuery) ||
        d.tagline.toLowerCase().includes(trimmedQuery) ||
        d.topics?.some((t) => t.name.toLowerCase().includes(trimmedQuery))
    );
  }, [allDomains, trimmedQuery]);

  const proposals: DomainProposal[] = proposalsQuery.data ?? [];

  const openProposeModal = (prefill?: string) => {
    haptics.tick();
    setProposeError(null);
    if (prefill && prefill.trim().length >= 2) {
      setProposedName(prefill.trim());
    }
    setProposeModalOpen(true);
  };

  const handleSubmitProposal = () => {
    if (proposedName.trim().length < 2) {
      setProposeError('Enter a domain name (at least 2 characters).');
      return;
    }
    createProposalMutation.mutate({
      proposedName: proposedName.trim(),
      targetRole: proposedRole.trim() || undefined,
      rationale: proposedRationale.trim() || undefined,
    });
  };

  const activeMeta = selectedLevel ? LEVEL_METADATA[selectedLevel] : null;
  const activeLevelToken = selectedLevel ? LEVEL_COLORS[selectedLevel] : null;
  const tabBarClearance = 82 + Math.max(insets.bottom, Platform.OS === 'ios' ? 16 : 10);

  const openUpgradeModal = (lvl: DifficultyLevel | null = null) => {
    haptics.tick();
    setLockedContext(lvl);
    setUpgradeModalOpen(true);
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
                'rgba(139, 92, 246, 0.08)',
                'rgba(9, 12, 18, 0)',
              ]
            : [
                'rgba(0, 168, 143, 0.10)',
                'rgba(124, 58, 237, 0.05)',
                'rgba(243, 246, 251, 0)',
              ]
        }
        locations={[0, 0.45, 1]}
        style={styles.auroraTop}
      />

      {/* Fixed Header + Sticky Level Filter Bar */}
      <View
        style={[
          styles.stickyTop,
          {
            borderBottomColor: colors.borderSubtle,
          },
        ]}
      >
        <View style={styles.headerBlock}>
          <View style={styles.headerTopRow}>
            <View style={styles.titleRow}>
              <Layers size={20} color={colors.primary} />
              <Text
                style={[
                  TYPOGRAPHY.h1,
                  styles.headingDisplay,
                  { color: colors.text },
                ]}
              >
                Domains & Levels
              </Text>
            </View>
            <Pressable
              onPress={() => openProposeModal(searchQuery)}
              accessibilityRole="button"
              accessibilityLabel="Propose a new domain"
              style={({ pressed }) => [
                styles.proposeHeaderBtn,
                {
                  backgroundColor: colors.primaryGlow,
                  borderColor: `${colors.primary}66`,
                },
                pressed && { opacity: 0.8 },
              ]}
            >
              <Plus size={13} color={colors.primary} strokeWidth={2.8} />
              <Text style={[styles.proposeHeaderBtnText, { color: colors.primary }]}>
                Propose
              </Text>
            </Pressable>
          </View>

          {/* Live Domain & Topic Search Bar */}
          <View
            style={[
              styles.searchBar,
              {
                backgroundColor: colors.surface,
                borderColor: trimmedQuery ? colors.primary : colors.border,
              },
            ]}
          >
            <Search size={15} color={trimmedQuery ? colors.primary : colors.textMuted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search domains or topics (e.g. Kubernetes, RAG, SQL)..."
              placeholderTextColor={colors.textMuted}
              returnKeyType="search"
              autoCorrect={false}
              style={[styles.searchInput, { color: colors.text }]}
            />
            {searchQuery.length > 0 ? (
              <Pressable
                onPress={() => setSearchQuery('')}
                hitSlop={8}
                accessibilityLabel="Clear domain search"
              >
                <X size={15} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* Compact Access & Bonus Points Strip */}
        <Pressable
          onPress={() => openUpgradeModal(billing.nextLockedLevel)}
          accessibilityRole="button"
          accessibilityLabel="Open VivaVoce Pro and Invite Bonus Points modal"
          style={({ pressed }) => [
            styles.accessStrip,
            {
              backgroundColor: isPro
                ? colors.primaryGlow
                : colors.surface,
              borderColor: isPro
                ? `${colors.primary}66`
                : 'rgba(139, 92, 246, 0.40)',
            },
            pressed && { opacity: 0.85 },
          ]}
        >
          <View style={styles.accessStripLeft}>
            {isPro ? (
              <Crown size={14} color={colors.primary} strokeWidth={2.5} />
            ) : (
              <Gift size={14} color="#C4B5FD" strokeWidth={2.4} />
            )}
            <Text
              style={[
                styles.accessStripText,
                { color: isPro ? colors.primary : colors.text },
              ]}
              numberOfLines={1}
            >
              {isPro
                ? 'VivaVoce Pro | All Levels L1-L5 Unlocked'
                : billing.nextLockedLevel
                  ? `Free | L1${billing.unlockedMaxLevel > 1 ? `-L${billing.unlockedMaxLevel}` : ''} Free | ${billing.bonusPoints} Bonus Pts | Unlock L${billing.nextLockedLevel}`
                  : `Free | L1-L5 Unlocked | ${billing.bonusPoints} Bonus Pts`}
            </Text>
          </View>
          <ChevronRight
            size={15}
            color={isPro ? colors.primary : colors.accent}
          />
        </Pressable>

        {/* Horizontal Level Filter Selector */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {LEVEL_OPTIONS.map((opt) => {
            const isLocked =
              opt.id !== null && opt.id > billing.unlockedMaxLevel;
            const isActive = !isLocked && selectedLevel === opt.id;
            const lvlToken = opt.id ? LEVEL_COLORS[opt.id] : null;
            const activeBg = lvlToken ? lvlToken.bg : colors.primaryGlow;
            const activeBorder = lvlToken ? lvlToken.border : colors.primary;
            const activeText = lvlToken ? lvlToken.text : colors.primary;

            return (
              <Pressable
                key={opt.label}
                onPress={() => {
                  if (isLocked && opt.id) {
                    openUpgradeModal(opt.id);
                    return;
                  }
                  haptics.tick();
                  setSelectedLevel(opt.id);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={
                  isLocked
                    ? `${opt.label} locked, tap to unlock`
                    : opt.label
                }
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: isActive
                      ? activeBg
                      : isLocked
                        ? colors.surfaceMuted
                        : colors.surface,
                    borderColor: isActive
                      ? activeBorder
                      : isLocked
                        ? colors.borderSubtle
                        : colors.border,
                    opacity: isLocked ? 0.78 : 1,
                  },
                ]}
              >
                {isLocked ? (
                  <Lock size={11} color={colors.textMuted} strokeWidth={2.5} />
                ) : lvlToken ? (
                  <View
                    style={[
                      styles.filterDot,
                      { backgroundColor: lvlToken.dot },
                    ]}
                  />
                ) : null}
                <Text
                  style={[
                    styles.filterChipText,
                    {
                      color: isActive
                        ? activeText
                        : isLocked
                          ? colors.textMuted
                          : colors.textSecondary,
                    },
                  ]}
                >
                  {opt.label}
                </Text>
                {opt.id === 1 ? (
                  <View style={styles.freePill}>
                    <Text style={styles.freePillText}>FREE</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Clear Level Explainer Subtitle Banner */}
        <View
          style={[
            styles.explainerBar,
            {
              backgroundColor: colors.surface,
              borderColor: activeLevelToken
                ? activeLevelToken.border
                : colors.borderSubtle,
            },
          ]}
        >
          {activeMeta && selectedLevel ? (
            <>
              <View style={styles.explainerTop}>
                <LevelPill level={selectedLevel} />
                <Text style={[styles.explainerFormat, { color: colors.text }]}>
                  {activeMeta.name} · {activeMeta.format}
                </Text>
                <View style={styles.timeboxPill}>
                  <Clock size={11} color={colors.textMuted} />
                  <Text style={[styles.timeboxText, { color: colors.textMuted }]}>
                    {activeMeta.defaultTimeSec}s
                  </Text>
                </View>
              </View>
              <Text style={[styles.explainerDesc, { color: colors.textSecondary }]}>
                {activeMeta.description}
              </Text>
            </>
          ) : (
            <View style={styles.allLevelsExplainer}>
              <Sparkles size={14} color={colors.primary} />
              <Text style={[styles.explainerDesc, { color: colors.textSecondary, flex: 1 }]}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>
                  Full L1-L5 Progression:{' '}
                </Text>
                L1 Beginner Fill-in-the-Blank Cloze → L2 Bug Hunt → L3 Trade-Offs → L4 Critique → L5 Principal War-Room Scenario.
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* Scrollable 6 Launch Domain Cards */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: tabBarClearance },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={
              domainsQuery.isRefetching ||
              billingQuery.isRefetching ||
              proposalsQuery.isRefetching
            }
            onRefresh={() => {
              haptics.tick();
              void domainsQuery.refetch();
              void billingQuery.refetch();
              void proposalsQuery.refetch();
            }}
            tintColor={colors.primary}
          />
        }
      >
        {domains.length === 0 ? (
          <GlassCard elevated padding={18}>
            <View style={styles.emptySearchWrap}>
              <Sparkles size={22} color={colors.primary} />
              <Text style={[TYPOGRAPHY.h3, { color: colors.text, textAlign: 'center' }]}>
                "{searchQuery.trim()}" isn't live yet
              </Text>
              <Text
                style={[
                  styles.emptySearchSubtitle,
                  { color: colors.textSecondary },
                ]}
              >
                Propose this domain to our curriculum team. Top-voted domains are reviewed and turned into L1-L5 visual lessons and voice drills.
              </Text>
              <AnimatedButton
                label={`Propose "${searchQuery.trim().slice(0, 18)}"`}
                size="md"
                fullWidth
                icon={<Plus size={15} color={colors.onPrimary} strokeWidth={2.6} />}
                onPress={() => openProposeModal(searchQuery)}
              />
            </View>
          </GlassCard>
        ) : null}

        {domains.map((domain) => {
          const token = getDomainColor(domain.slug);
          const elo = domain.elo ?? domain.progress?.elo ?? 1100;
          const tier = domain.tier ?? domain.progress?.tier ?? 'Silver';
          const mastered =
            domain.masteredCount ?? domain.progress?.masteredCount ?? 0;
          const readiness =
            domain.readinessScore ?? domain.progress?.readinessScore ?? 0;
          const filteredCount =
            selectedLevel && domain.levelCounts
              ? domain.levelCounts[selectedLevel] ?? 3
              : domain.questionCount || 15;
          const isLessonDone = Boolean(domain.lessonCompleted);

          const lessonHref = buildLessonHref(domain.slug, {
            mode: 'domain',
            level: selectedLevel,
          });
          const sessionHref = buildSessionHref(domain.slug, {
            mode: 'domain',
            level: selectedLevel,
          });

          return (
            <GlassCard
              key={domain.slug}
              elevated
              accentColor={token.primary}
              padding={16}
            >
              {/* Domain Header Row */}
              <View style={styles.cardTopRow}>
                <View style={styles.cardTitleWrap}>
                  <View
                    style={[
                      styles.accentBar,
                      { backgroundColor: token.primary },
                    ]}
                  />
                  <View style={styles.titleTextBlock}>
                    <View style={styles.titleBadgeRow}>
                      <Text
                        style={[
                          TYPOGRAPHY.h2,
                          styles.headingBold,
                          { color: colors.text },
                        ]}
                      >
                        {domain.name}
                      </Text>
                      {isLessonDone ? (
                        <View
                          style={[
                            styles.cheatsheetDoneBadge,
                            {
                              backgroundColor: colors.successGlow,
                              borderColor: `${colors.success}66`,
                            },
                          ]}
                        >
                          <CheckCircle2 size={11} color={colors.success} strokeWidth={2.5} />
                          <Text
                            style={[
                              styles.cheatsheetDoneText,
                              { color: colors.success },
                            ]}
                          >
                            Cheatsheet ✓
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text
                      style={[
                        styles.cardTagline,
                        { color: colors.textSecondary },
                      ]}
                      numberOfLines={2}
                    >
                      {domain.tagline}
                    </Text>
                  </View>
                </View>
                <TierBadge tier={tier} elo={elo} />
              </View>

              {/* Progress + Mastered Row */}
              <View
                style={[
                  styles.metricsStrip,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              >
                <View style={styles.metricCol}>
                  <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
                    MASTERED
                  </Text>
                  <Text style={[styles.metricValue, { color: colors.text }]}>
                    {mastered}/{domain.questionCount || 15}
                  </Text>
                </View>
                <View
                  style={[
                    styles.metricDivider,
                    { backgroundColor: colors.borderSubtle },
                  ]}
                />
                <View style={styles.metricCol}>
                  <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
                    READINESS
                  </Text>
                  <Text style={[styles.metricValue, { color: token.primary }]}>
                    {readiness}%
                  </Text>
                </View>
                <View
                  style={[
                    styles.metricDivider,
                    { backgroundColor: colors.borderSubtle },
                  ]}
                />
                <View style={styles.metricCol}>
                  <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
                    {selectedLevel ? `L${selectedLevel} CARDS` : 'DECK SIZE'}
                  </Text>
                  <Text style={[styles.metricValue, { color: colors.text }]}>
                    {filteredCount} drills
                  </Text>
                </View>
              </View>

              {/* Sub-topic Pills */}
              {domain.topics && domain.topics.length > 0 ? (
                <View style={styles.topicsWrap}>
                  {domain.topics.slice(0, 5).map((topic) => (
                    <View
                      key={topic.slug}
                      style={[
                        styles.topicPill,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.borderSubtle,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.topicText,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {topic.name}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {/* Primary CTA(s): Illustrated Lesson Cheatsheet → Voice Assessment */}
              {isLessonDone ? (
                <View style={styles.dualCtaRow}>
                  <AnimatedButton
                    label="Lessons"
                    variant="secondary"
                    size="sm"
                    icon={<BookOpen size={14} color={colors.text} strokeWidth={2.3} />}
                    onPress={() => router.push(lessonHref)}
                    style={styles.dualCtaSecondary}
                  />
                  <AnimatedButton
                    label={selectedLevel ? `L${selectedLevel} Quiz` : 'Start Quiz'}
                    variant="primary"
                    size="sm"
                    icon={<Mic size={14} color={colors.onPrimary} strokeWidth={2.4} />}
                    rightIcon={<ArrowRight size={14} color={colors.onPrimary} strokeWidth={2.5} />}
                    onPress={() => router.push(sessionHref)}
                    style={styles.dualCtaPrimary}
                  />
                </View>
              ) : (
                <AnimatedButton
                  label={selectedLevel ? `Start L${selectedLevel} Lessons` : 'Start Lessons'}
                  size="md"
                  fullWidth
                  icon={<BookOpen size={16} color={colors.onPrimary} strokeWidth={2.4} />}
                  rightIcon={
                    <ArrowRight size={16} color={colors.onPrimary} strokeWidth={2.5} />
                  }
                  onPress={() => router.push(lessonHref)}
                  style={styles.ctaButton}
                />
              )}
            </GlassCard>
          );
        })}

        {/* Community Domain Proposals Roadmap & Upvoting */}
        <GlassCard elevated padding={16}>
          <View style={styles.proposalsHeaderRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <View style={styles.proposalsTitleRow}>
                <Sparkles size={15} color={colors.accent} />
                <Text style={[TYPOGRAPHY.h3, styles.headingBold, { color: colors.text }]}>
                  Community Domain Requests
                </Text>
              </View>
              <Text style={[styles.proposalsSub, { color: colors.textSecondary }]}>
                Upvote upcoming domains or request a new track for our admin AI lesson generator.
              </Text>
            </View>
          </View>

          <View style={styles.proposalsList}>
            {proposals.slice(0, 6).map((prop) => {
              const hasVoted = Boolean(upvotedIds[prop.id]);
              const statusColor =
                prop.status === 'published'
                  ? colors.success
                  : prop.status === 'refining' || prop.status === 'generating'
                    ? colors.primary
                    : colors.accent;

              return (
                <View
                  key={prop.id}
                  style={[
                    styles.proposalRow,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.borderSubtle,
                    },
                  ]}
                >
                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={styles.proposalNameRow}>
                      <Text
                        style={[styles.proposalName, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {prop.proposedName}
                      </Text>
                      <View
                        style={[
                          styles.proposalStatusPill,
                          { borderColor: `${statusColor}66`, backgroundColor: `${statusColor}1A` },
                        ]}
                      >
                        <Text style={[styles.proposalStatusText, { color: statusColor }]}>
                          {prop.status.toUpperCase()}
                        </Text>
                      </View>
                    </View>
                    <Text
                      style={[styles.proposalMeta, { color: colors.textMuted }]}
                      numberOfLines={1}
                    >
                      {prop.targetRole} · by {prop.proposedByName}
                    </Text>
                  </View>

                  <Pressable
                    onPress={() => {
                      if (!hasVoted) {
                        upvoteMutation.mutate(prop.id);
                      }
                    }}
                    disabled={hasVoted || upvoteMutation.isPending}
                    accessibilityRole="button"
                    accessibilityLabel={`Upvote ${prop.proposedName}`}
                    style={({ pressed }) => [
                      styles.upvotePill,
                      {
                        backgroundColor: hasVoted ? colors.primaryGlow : colors.surface,
                        borderColor: hasVoted ? colors.primary : colors.border,
                      },
                      pressed && { opacity: 0.78 },
                    ]}
                  >
                    <ArrowUp
                      size={13}
                      color={hasVoted ? colors.primary : colors.textSecondary}
                      strokeWidth={2.6}
                    />
                    <Text
                      style={[
                        styles.upvoteCount,
                        { color: hasVoted ? colors.primary : colors.text },
                      ]}
                    >
                      {prop.upvotes}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>

          <AnimatedButton
            label="Propose New Domain"
            variant="secondary"
            size="sm"
            fullWidth
            icon={<Plus size={14} color={colors.text} strokeWidth={2.5} />}
            onPress={() => openProposeModal(searchQuery)}
            style={{ marginTop: 12 }}
          />
        </GlassCard>
      </ScrollView>

      {/* Propose Domain Modal */}
      {proposeModalOpen ? (
        <Modal
          visible
          transparent
          animationType="slide"
          onRequestClose={() => setProposeModalOpen(false)}
        >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View
            style={[
              styles.modalSheet,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <View style={styles.proposalsTitleRow}>
                <Sparkles size={17} color={colors.primary} />
                <Text style={[TYPOGRAPHY.h2, styles.headingBold, { color: colors.text }]}>
                  Propose a Domain
                </Text>
              </View>
              <Pressable
                onPress={() => setProposeModalOpen(false)}
                hitSlop={10}
                accessibilityLabel="Close propose domain modal"
              >
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>

            <Text style={[styles.modalHint, { color: colors.textSecondary }]}>
              Suggest any technical domain. Admins review community requests, refine the 15-topic L1-L5 syllabus, and run the lesson generator.
            </Text>

            <View style={styles.modalFields}>
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                  DOMAIN NAME *
                </Text>
                <TextInput
                  value={proposedName}
                  onChangeText={setProposedName}
                  placeholder="e.g. System Design, Kubernetes SRE, Rust"
                  placeholderTextColor={colors.textMuted}
                  style={[
                    styles.modalInput,
                    {
                      color: colors.text,
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.border,
                    },
                  ]}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                  TARGET INTERVIEW ROLE
                </Text>
                <TextInput
                  value={proposedRole}
                  onChangeText={setProposedRole}
                  placeholder="e.g. Staff Backend Engineer, SRE, Security Lead"
                  placeholderTextColor={colors.textMuted}
                  style={[
                    styles.modalInput,
                    {
                      color: colors.text,
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.border,
                    },
                  ]}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                  KEY SKILLS / PAIN POINTS
                </Text>
                <TextInput
                  value={proposedRationale}
                  onChangeText={setProposedRationale}
                  placeholder="What real production traces, bugs, or diagrams should it teach?"
                  placeholderTextColor={colors.textMuted}
                  multiline
                  numberOfLines={3}
                  style={[
                    styles.modalInput,
                    styles.modalTextArea,
                    {
                      color: colors.text,
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.border,
                    },
                  ]}
                />
              </View>

              {proposeError ? (
                <Text style={[styles.errorText, { color: colors.danger }]}>
                  {proposeError}
                </Text>
              ) : null}
            </View>

            <View style={styles.modalActions}>
              <AnimatedButton
                label="Cancel"
                variant="secondary"
                size="md"
                onPress={() => setProposeModalOpen(false)}
                style={{ flex: 0.42 }}
              />
              <AnimatedButton
                label={createProposalMutation.isPending ? 'Sending...' : 'Submit'}
                variant="primary"
                size="md"
                disabled={createProposalMutation.isPending}
                onPress={handleSubmitProposal}
                style={{ flex: 0.58 }}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
        </Modal>
      ) : null}

      <UpgradeModal
        visible={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
        lockedLevelContext={lockedContext}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  auroraTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 220,
  },
  headingDisplay: {
    fontFamily: 'PlusJakartaSans_800ExtraBold',
  },
  headingBold: {
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  stickyTop: {
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerBlock: {
    paddingHorizontal: 18,
    gap: 8,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  proposeHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  proposeHeaderBtnText: {
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 9 : 6,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontFamily: 'Inter_400Regular',
    fontSize: 13.5,
    padding: 0,
  },
  emptySearchWrap: {
    alignItems: 'center',
    gap: 10,
  },
  emptySearchSubtitle: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
  },
  proposalsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  proposalsTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  proposalsSub: {
    fontSize: 12,
    lineHeight: 17,
  },
  proposalsList: {
    gap: 8,
  },
  proposalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  proposalNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  proposalName: {
    flexShrink: 1,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 13,
  },
  proposalStatusPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  proposalStatusText: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 8.5,
    letterSpacing: 0.4,
  },
  proposalMeta: {
    fontSize: 11,
  },
  upvotePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  upvoteCount: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(4, 7, 15, 0.78)',
    justifyContent: 'flex-end',
    padding: 14,
  },
  modalSheet: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalHint: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  modalFields: {
    gap: 10,
  },
  fieldGroup: {
    gap: 5,
  },
  fieldLabel: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    letterSpacing: 0.6,
  },
  modalInput: {
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
  },
  modalTextArea: {
    minHeight: 74,
    textAlignVertical: 'top',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerSubtitle: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    lineHeight: 18,
  },
  accessStrip: {
    marginHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  accessStripLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  accessStripText: {
    flex: 1,
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
  },
  filterScroll: {
    paddingHorizontal: 18,
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1.2,
  },
  filterDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  filterChipText: {
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12.5,
  },
  freePill: {
    backgroundColor: 'rgba(16, 185, 129, 0.22)',
    borderColor: 'rgba(16, 185, 129, 0.55)',
    borderWidth: 1,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: RADII.pill,
  },
  freePillText: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 8.5,
    color: '#34D399',
    letterSpacing: 0.4,
  },
  explainerBar: {
    marginHorizontal: 18,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
  },
  explainerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  explainerFormat: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  timeboxPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  timeboxText: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  allLevelsExplainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  explainerDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 14,
    gap: 14,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    gap: 10,
  },
  accentBar: {
    width: 4,
    borderRadius: 2,
    alignSelf: 'stretch',
    minHeight: 36,
  },
  titleTextBlock: {
    flex: 1,
    gap: 4,
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 7,
  },
  cheatsheetDoneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  cheatsheetDoneText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  cardTagline: {
    fontSize: 12,
    lineHeight: 17,
  },
  metricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 14,
  },
  metricCol: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  metricDivider: {
    width: 1,
    height: 24,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  metricValue: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  topicsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
  },
  topicPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  topicText: {
    fontSize: 11,
    fontWeight: '600',
  },
  ctaButton: {
    marginTop: 14,
  },
  dualCtaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  dualCtaSecondary: {
    flex: 0.92,
  },
  dualCtaPrimary: {
    flex: 1.08,
  },
});
