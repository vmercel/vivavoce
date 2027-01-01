import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Mic,
  RotateCcw,
  Share2,
  Sparkles,
  Target,
  Volume2,
  VolumeX,
  X,
  XCircle,
  Zap,
} from 'lucide-react-native';
import {
  Gesture,
  GestureDetector,
} from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type {
  DifficultyLevel,
  DomainDefinition,
  LessonCard,
  LessonStorySlide,
} from '@vivavo/shared';
import {
  apiClient,
  closeToHome,
  FONTS,
  getDomainColor,
  haptics,
  LEVEL_COLORS,
  RADII,
  SPACING,
  speakText,
  stopSpeaking,
  useLessonStudyStore,
  useTheme,
} from '../../core';
import {
  AnimatedButton,
  DomainChip,
  GlassCard,
  InteractiveDiagram,
  RichText,
  stripMarkdown,
} from '../../ui';
import { buildSessionHref } from '../shared/catalog';

export interface LessonDeckScreenProps {
  domainSlug: string;
  level?: DifficultyLevel;
  mode?: string;
  lessonId?: string;
  initialStep?: number;
  returnToQuestionId?: string;
}

const LESSON_TIER_LABELS: Record<DifficultyLevel, string> = {
  1: 'Basic',
  2: 'Applied',
  3: 'Engineer',
  4: 'Senior',
  5: 'Principal',
};

function resolveLessonLevel(card: LessonCard): DifficultyLevel {
  if (card.level && card.level >= 1 && card.level <= 5) {
    return card.level;
  }
  return Math.min(5, Math.max(1, Math.ceil(card.order / 10))) as DifficultyLevel;
}

/**
 * Fallback progressive 3-slide visual story synthesizer when a lesson has not
 * yet been populated with custom 3-to-5-slide `storySlides` in Supabase.
 * Builds from plain-English foundations -> full concept visual -> real-world pitfall.
 */
function buildFallbackStorySlides(card: LessonCard): LessonStorySlide[] {
  const cleanTitle = stripMarkdown(card.title);
  const takeaway1 = stripMarkdown(card.keyTakeaways[0] || card.howToRead || card.factSummary);
  const takeaway2 = stripMarkdown(card.keyTakeaways[1] || card.actionStep || card.factSummary);
  const mechanism = stripMarkdown(card.howToRead || card.factSummary);
  const actionRule = stripMarkdown(card.actionStep || card.factSummary);
  const trap = stripMarkdown(card.productionTrap);

  return [
    {
      stepNumber: 1,
      stageLabel: 'Step 1 · Core Idea',
      headline: `Start Simple: ${cleanTitle}`,
      diagram: {
        kind: 'visual-scene',
        layout: 'transform-flow',
        title: `How ${cleanTitle} Works`,
        kicker: 'STEP 1 · MENTAL MODEL FROM FIRST PRINCIPLES',
        items: [
          {
            label: 'Input / Problem',
            value: card.kicker.slice(0, 18),
            sublabel: 'Raw starting state',
            accent: 'sky',
          },
          {
            label: 'Core Mechanism',
            value: 'Transform / Rule',
            sublabel: 'Key engineering step',
            accent: 'cyan',
          },
          {
            label: 'Reliable Result',
            value: 'Predictable Output',
            sublabel: 'Safe at scale',
            accent: 'emerald',
          },
        ],
        footerNote: takeaway1.slice(0, 62),
      },
      explanation: stripMarkdown(card.factSummary),
    },
    {
      stepNumber: 2,
      stageLabel: 'Step 2 · Visual Breakdown',
      headline: 'See It in Action',
      diagram: card.diagram,
      explanation: mechanism,
    },
    {
      stepNumber: 3,
      stageLabel: 'Step 3 · Production Rule',
      headline: 'Apply It Safely in Real Systems',
      diagram: {
        kind: 'visual-scene',
        layout: 'split-compare',
        title: 'Common Mistake vs Safe Pattern',
        kicker: 'STEP 3 · WHAT BREAKS VS WHAT WORKS',
        items: [
          {
            label: 'Naive Approach',
            value: 'Hidden Failure',
            sublabel: trap.slice(0, 26),
            accent: 'rose',
          },
          {
            label: 'Production Rule',
            value: 'Safe Pattern',
            sublabel: takeaway2.slice(0, 26),
            accent: 'emerald',
          },
        ],
        footerNote: 'Swipe up or tap Got It to move to the next concept.',
      },
      explanation: actionRule,
      warning: trap,
    },
  ];
}

function resolveStorySlides(card: LessonCard): LessonStorySlide[] {
  if (Array.isArray(card.storySlides) && card.storySlides.length >= 3) {
    return [...card.storySlides].sort((a, b) => a.stepNumber - b.stepNumber);
  }
  return buildFallbackStorySlides(card);
}

/* ============================================================================
 * Horizontal Progressive Story-Carousel Lesson Screen
 * ========================================================================== */

export function LessonDeckScreen({
  domainSlug,
  level,
  mode,
  lessonId,
  initialStep,
  returnToQuestionId,
}: LessonDeckScreenProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const domainToken = getDomainColor(domainSlug);
  const carouselRef = useRef<FlatList<LessonStorySlide>>(null);
  const closingRef = useRef(false);

  const [domain, setDomain] = useState<DomainDefinition | null>(null);
  const [lessons, setLessons] = useState<LessonCard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isReading, setIsReading] = useState(false);
  const [isLaunchingAssessment, setIsLaunchingAssessment] = useState(false);
  const [savedModalOpen, setSavedModalOpen] = useState(false);
  const [reviewFilterActive, setReviewFilterActive] = useState(false);
  const [checkpointOpen, setCheckpointOpen] = useState(false);
  const [checkpointSelectedIdx, setCheckpointSelectedIdx] = useState<number | null>(null);
  const [completedCheckpoints, setCompletedCheckpoints] = useState<Record<string, boolean>>({});
  const [reloadTick, setReloadTick] = useState(0);

  const hydrateStudy = useLessonStudyStore((s) => s.hydrate);
  const bookmarksMap = useLessonStudyStore((s) => s.bookmarksByDomain);
  const reviewQueueMap = useLessonStudyStore((s) => s.reviewQueueByDomain);
  const toggleBookmark = useLessonStudyStore((s) => s.toggleBookmark);
  const markGotIt = useLessonStudyStore((s) => s.markGotIt);
  const markReviewAgain = useLessonStudyStore((s) => s.markReviewAgain);

  const bookmarkedIds = useMemo(
    () => bookmarksMap[domainSlug] ?? [],
    [bookmarksMap, domainSlug]
  );
  const reviewQueueIds = useMemo(
    () => reviewQueueMap[domainSlug] ?? [],
    [domainSlug, reviewQueueMap]
  );

  useEffect(() => {
    void hydrateStudy();
  }, [hydrateStudy]);

  const translateY = useSharedValue(0);

  useEffect(() => {
    let cancelled = false;
    closingRef.current = false;
    setIsLoading(true);
    setError(null);

    apiClient
      .getDomainLessons(domainSlug)
      .then((res) => {
        if (cancelled) return;
        const ordered = [...(res.lessons ?? [])].sort((a, b) => {
          const lvlDiff = resolveLessonLevel(a) - resolveLessonLevel(b);
          return lvlDiff !== 0 ? lvlDiff : a.order - b.order;
        });
        let targetIndex = 0;
        if (lessonId) {
          targetIndex = Math.max(0, ordered.findIndex((item) => item.id === lessonId));
        } else if (level) {
          const levelIdx = ordered.findIndex((item) => resolveLessonLevel(item) === level);
          if (levelIdx >= 0) targetIndex = levelIdx;
        }
        setDomain(res.domain);
        setLessons(ordered);
        setCurrentIndex(targetIndex);
        const startStep =
          typeof initialStep === 'number' && Number.isFinite(initialStep) && initialStep > 0
            ? Math.floor(initialStep)
            : 0;
        setStepIndex(startStep);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Could not load lesson slides. Check API connection.'
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
      stopSpeaking();
    };
  }, [domainSlug, lessonId, level, reloadTick]);

  // Reset horizontal carousel whenever the concept changes (or jump to initialStep when requested)
  useEffect(() => {
    stopSpeaking();
    setIsReading(false);
    const targetStep =
      typeof initialStep === 'number' && Number.isFinite(initialStep) && initialStep > 0
        ? Math.floor(initialStep)
        : 0;
    setStepIndex(targetStep);
    setCheckpointOpen(false);
    setCheckpointSelectedIdx(null);
    translateY.value = 0;
    setTimeout(() => {
      carouselRef.current?.scrollToOffset({
        offset: targetStep * screenWidth,
        animated: false,
      });
    }, 30);
  }, [currentIndex, initialStep, screenWidth, translateY]);

  // Stop audio when swiping between steps within a concept
  useEffect(() => {
    if (isReading) {
      stopSpeaking();
      setIsReading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIndex]);

  const activeLessons = useMemo(() => {
    if (!reviewFilterActive) return lessons;
    const reviewSet = new Set(reviewQueueIds);
    const filtered = lessons.filter((l) => reviewSet.has(l.id));
    return filtered.length > 0 ? filtered : lessons;
  }, [lessons, reviewFilterActive, reviewQueueIds]);

  const safeIndex = Math.min(currentIndex, Math.max(0, activeLessons.length - 1));
  const currentCard: LessonCard | null = activeLessons[safeIndex] ?? null;

  const storySlides = useMemo(
    () => (currentCard ? resolveStorySlides(currentCard) : []),
    [currentCard]
  );
  const safeStepIndex = Math.min(stepIndex, Math.max(0, storySlides.length - 1));
  const activeSlide: LessonStorySlide | null = storySlides[safeStepIndex] ?? null;
  const isFirstStep = safeStepIndex === 0;
  const isLastStep = storySlides.length > 0 && safeStepIndex >= storySlides.length - 1;

  const isFirstCard = safeIndex === 0;
  const isLastCard = activeLessons.length > 0 && safeIndex >= activeLessons.length - 1;

  const levelStartIndices = useMemo(() => {
    const map = new Map<DifficultyLevel, number>();
    activeLessons.forEach((item, idx) => {
      const lvl = resolveLessonLevel(item);
      if (!map.has(lvl)) map.set(lvl, idx);
    });
    return map;
  }, [activeLessons]);

  const bookmarkedLessons = useMemo(() => {
    const setIds = new Set(bookmarkedIds);
    return lessons.filter((l) => setIds.has(l.id));
  }, [bookmarkedIds, lessons]);

  const isReturningToQuestion = Boolean(returnToQuestionId);
  const isTargetedCard = Boolean(
    currentCard &&
      ((lessonId && currentCard.id === lessonId) || (!lessonId && isReturningToQuestion))
  );

  const handleLaunchAssessment = useCallback(async () => {
    if (isLaunchingAssessment || closingRef.current) return;
    setIsLaunchingAssessment(true);
    setCheckpointOpen(false);
    setSavedModalOpen(false);
    stopSpeaking();
    setIsReading(false);
    haptics.swipeSnap();

    try {
      await apiClient.completeDomainLesson(domainSlug);
      void queryClient.invalidateQueries({ queryKey: ['domains'] });
    } catch {
      // Non-blocking
    }

    const normalizedMode: 'domain' | 'daily-sprint' | 'weakness' | 'mock' =
      mode === 'daily-sprint' || mode === 'weakness' || mode === 'mock'
        ? mode
        : 'domain';
    const sessionHref = buildSessionHref(domainSlug, {
      mode: normalizedMode,
      level,
      questionId: returnToQuestionId,
    }) as Href;
    router.replace(sessionHref);
  }, [
    domainSlug,
    isLaunchingAssessment,
    level,
    mode,
    queryClient,
    returnToQuestionId,
    router,
  ]);

  const handleClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setTimeout(() => {
      closingRef.current = false;
    }, 450);
    const hadModalOpen = checkpointOpen || savedModalOpen;
    setCheckpointOpen(false);
    setSavedModalOpen(false);
    stopSpeaking();
    setIsReading(false);
    haptics.buttonPress();
    if (hadModalOpen) {
      setTimeout(() => {
        closeToHome(router);
      }, 120);
      return;
    }
    closeToHome(router);
  }, [checkpointOpen, router, savedModalOpen]);

  const commitGoNextConcept = useCallback(() => {
    if (activeLessons.length === 0) return;
    if (safeIndex >= activeLessons.length - 1) {
      if (reviewFilterActive) {
        setReviewFilterActive(false);
        setCurrentIndex(0);
        return;
      }
      void handleLaunchAssessment();
      return;
    }
    haptics.swipeSnap();
    setCurrentIndex((prev) => Math.min(activeLessons.length - 1, prev + 1));
  }, [activeLessons.length, handleLaunchAssessment, reviewFilterActive, safeIndex]);

  const commitGoPrevConcept = useCallback(() => {
    if (safeIndex <= 0) return;
    haptics.swipeSnap();
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  }, [safeIndex]);

  const jumpToStep = useCallback(
    (targetStep: number) => {
      const clamped = Math.max(0, Math.min(storySlides.length - 1, targetStep));
      haptics.tick();
      setStepIndex(clamped);
      carouselRef.current?.scrollToIndex({
        index: clamped,
        animated: !reducedMotion,
      });
    },
    [reducedMotion, storySlides.length]
  );

  const handleCarouselMomentumEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetX = e.nativeEvent.contentOffset.x;
      const nextIdx = Math.round(offsetX / Math.max(1, screenWidth));
      const clamped = Math.max(0, Math.min(storySlides.length - 1, nextIdx));
      if (clamped !== stepIndex) {
        haptics.tick();
        setStepIndex(clamped);
      }
    },
    [screenWidth, stepIndex, storySlides.length]
  );

  const handleReviewAgainAdvance = useCallback(() => {
    if (!currentCard) return;
    haptics.tick();
    markReviewAgain(domainSlug, currentCard.id);
    if (reducedMotion) {
      commitGoNextConcept();
      return;
    }
    translateY.value = withTiming(
      -screenHeight * 0.65,
      { duration: 185, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (finished) runOnJS(commitGoNextConcept)();
      }
    );
  }, [commitGoNextConcept, currentCard, domainSlug, markReviewAgain, reducedMotion, screenHeight, translateY]);

  const handleShareSaved = useCallback(async () => {
    if (bookmarkedLessons.length === 0) return;
    haptics.buttonPress();
    const lines = [
      `VivaVoce Study Guide: ${domain?.name ?? domainToken.label}`,
      '',
      ...bookmarkedLessons.map((item, idx) => {
        const slides = resolveStorySlides(item);
        const summary = slides
          .map((s) => `  ${s.stepNumber}. ${stripMarkdown(s.headline)}: ${stripMarkdown(s.explanation)}`)
          .join('\n');
        return `${idx + 1}. ${stripMarkdown(item.title)}\n${summary}`;
      }),
    ];
    try {
      await Share.share({ message: lines.join('\n\n') });
    } catch {
      // Ignore share cancellation
    }
  }, [bookmarkedLessons, domain?.name, domainToken.label]);

  const handleNextConceptAnimated = useCallback(() => {
    if (isLastCard) {
      void handleLaunchAssessment();
      return;
    }
    if (reducedMotion) {
      commitGoNextConcept();
      return;
    }
    translateY.value = withTiming(
      -screenHeight * 0.65,
      { duration: 185, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (finished) runOnJS(commitGoNextConcept)();
      }
    );
  }, [commitGoNextConcept, handleLaunchAssessment, isLastCard, reducedMotion, screenHeight, translateY]);

  const handlePrevButton = useCallback(() => {
    if (!isFirstStep) {
      jumpToStep(safeStepIndex - 1);
      return;
    }
    if (isFirstCard) return;
    if (reducedMotion) {
      commitGoPrevConcept();
      return;
    }
    translateY.value = withTiming(
      screenHeight * 0.65,
      { duration: 185, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (finished) runOnJS(commitGoPrevConcept)();
      }
    );
  }, [
    commitGoPrevConcept,
    isFirstCard,
    isFirstStep,
    jumpToStep,
    reducedMotion,
    safeStepIndex,
    screenHeight,
    translateY,
  ]);

  const handleToggleTts = useCallback(() => {
    if (!activeSlide || !currentCard) return;
    haptics.tick();
    if (isReading) {
      stopSpeaking();
      setIsReading(false);
      return;
    }
    const warningPart = activeSlide.warning ? ` Watch out: ${stripMarkdown(activeSlide.warning)}` : '';
    const script = `${stripMarkdown(activeSlide.headline)}. ${stripMarkdown(activeSlide.explanation)}${warningPart}`;
    setIsReading(true);
    speakText(script, undefined, {
      onDone: () => setIsReading(false),
      onStopped: () => setIsReading(false),
      onError: () => setIsReading(false),
    });
  }, [activeSlide, currentCard, isReading]);

  /* ========================================================================
   * Vertical-Only Gesture for Concept-to-Concept Navigation
   * (Horizontal swipes belong exclusively to the Story Carousel FlatList!)
   * ====================================================================== */

  const gesturesEnabled = !isLoading && !error && Boolean(currentCard) && !isLaunchingAssessment;

  const verticalConceptGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(gesturesEnabled)
        .activeOffsetY([-22, 22])
        .failOffsetX([-18, 18])
        .onUpdate((e) => {
          translateY.value =
            e.translationY > 0 && isFirstCard ? e.translationY * 0.2 : e.translationY;
        })
        .onEnd((e) => {
          if (e.translationY < -64 || e.velocityY < -520) {
            translateY.value = withTiming(
              -screenHeight * 0.72,
              { duration: 195, easing: Easing.in(Easing.cubic) },
              (finished) => {
                if (finished) runOnJS(commitGoNextConcept)();
              }
            );
            return;
          }
          if (!isFirstCard && (e.translationY > 64 || e.velocityY > 520)) {
            translateY.value = withTiming(
              screenHeight * 0.72,
              { duration: 195, easing: Easing.in(Easing.cubic) },
              (finished) => {
                if (finished) runOnJS(commitGoPrevConcept)();
              }
            );
            return;
          }
          translateY.value = withSpring(0, { damping: 20, stiffness: 280 });
        }),
    [commitGoNextConcept, commitGoPrevConcept, gesturesEnabled, isFirstCard, screenHeight, translateY]
  );

  const stageAnimatedStyle = useAnimatedStyle(() => {
    const progress = Math.min(1, Math.abs(translateY.value) / Math.max(1, screenHeight * 0.6));
    const scale = interpolate(progress, [0, 1], [1, 0.96], Extrapolation.CLAMP);
    const opacity = interpolate(progress, [0, 0.95], [1, 0.62], Extrapolation.CLAMP);
    return {
      transform: [{ translateY: translateY.value }, { scale }],
      opacity,
    };
  });

  /* ========================================================================
   * Loading / Error States
   * ====================================================================== */

  if (isLoading) {
    return (
      <View style={[styles.centeredScreen, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
        <Pressable
          onPress={handleClose}
          hitSlop={14}
          accessibilityRole="button"
          accessibilityLabel="Close lesson"
          style={({ pressed }) => [
            styles.floatingCloseBtn,
            {
              top: Math.max(insets.top + 12, 20),
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
            },
            pressed && { opacity: 0.65, transform: [{ scale: 0.92 }] },
          ]}
        >
          <X size={17} color={colors.text} strokeWidth={2.4} />
        </Pressable>
        <ActivityIndicator size="large" color={domainToken.primary} />
        <Text style={[styles.stateTitle, { color: colors.text }]}>
          Loading {domainToken.label}...
        </Text>
      </View>
    );
  }

  if (error || !currentCard || !activeSlide) {
    return (
      <View
        style={[
          styles.centeredScreen,
          { backgroundColor: colors.bg, paddingTop: insets.top, paddingHorizontal: 24 },
        ]}
      >
        <GlassCard elevated padding={22} style={styles.stateCard}>
          <AlertTriangle size={28} color={colors.warning} />
          <Text style={[styles.stateTitle, { color: colors.text, textAlign: 'center' }]}>
            {error ? 'Could not load lesson' : 'Ready for Assessment'}
          </Text>
          {error ? (
            <Text style={[styles.stateSub, { color: colors.textSecondary, textAlign: 'center' }]}>
              {error}
            </Text>
          ) : null}
          <View style={styles.stateActionsRow}>
            <AnimatedButton label="Back" variant="secondary" size="md" onPress={handleClose} style={styles.flex} />
            <AnimatedButton
              label={error ? 'Retry' : 'Start Assessment'}
              variant="primary"
              size="md"
              onPress={() => (error ? setReloadTick((n) => n + 1) : void handleLaunchAssessment())}
              style={styles.flex}
            />
          </View>
        </GlassCard>
      </View>
    );
  }

  const currentLevel: DifficultyLevel = resolveLessonLevel(currentCard);
  const currentLevelToken = LEVEL_COLORS[currentLevel];
  const eyebrowText = (currentCard.moduleName ?? LESSON_TIER_LABELS[currentLevel]).trim();
  const isBookmarked = bookmarkedIds.includes(currentCard.id);
  const isInReviewQueue = reviewQueueIds.includes(currentCard.id);
  const hasPendingCheckpoint = Boolean(
    currentCard.checkpoint && !completedCheckpoints[currentCard.id] && !isReturningToQuestion
  );
  const progressPct =
    activeLessons.length > 0
      ? Math.min(100, Math.max(2, ((safeIndex + 1) / activeLessons.length) * 100))
      : 0;

  const diagramMaxH = Math.max(255, Math.min(410, Math.round(screenHeight * 0.48)));

  const primaryCtaLabel = !isLastStep
    ? `Next Step (${safeStepIndex + 2}/${storySlides.length})`
    : isReturningToQuestion
      ? isTargetedCard || isLastCard
        ? 'Re-Answer'
        : 'Next Concept'
      : hasPendingCheckpoint
        ? 'Quick Check'
        : isLastCard
          ? reviewFilterActive
            ? 'Done'
            : 'Start Quiz'
          : 'Got It';

  const handlePrimaryCta = () => {
    if (!isLastStep) {
      jumpToStep(safeStepIndex + 1);
      return;
    }
    if (isReturningToQuestion && isTargetedCard) {
      void handleLaunchAssessment();
      return;
    }
    if (hasPendingCheckpoint) {
      haptics.buttonPress();
      setCheckpointSelectedIdx(null);
      setCheckpointOpen(true);
      return;
    }
    markGotIt(domainSlug, currentCard.id);
    handleNextConceptAnimated();
  };

  const handleFinishCheckpoint = () => {
    if (currentCard) {
      setCompletedCheckpoints((prev) => ({ ...prev, [currentCard.id]: true }));
      if (
        checkpointSelectedIdx !== null &&
        currentCard.checkpoint &&
        checkpointSelectedIdx === currentCard.checkpoint.correctIndex
      ) {
        markGotIt(domainSlug, currentCard.id);
      } else {
        markReviewAgain(domainSlug, currentCard.id);
      }
    }
    setCheckpointOpen(false);
    handleNextConceptAnimated();
  };

  const renderStorySlide = ({ item, index }: { item: LessonStorySlide; index: number }) => {
    const isFinalSlide = index === storySlides.length - 1;
    return (
      <View style={[styles.storyPageWrap, { width: screenWidth }]}>
        <View
          style={[
            styles.storySlideCard,
            {
              backgroundColor: isDark ? '#0B1221' : colors.surface,
              borderColor: isDark ? 'rgba(148, 163, 184, 0.18)' : colors.border,
            },
          ]}
        >
          <ScrollView
            nestedScrollEnabled
            bounces={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.storySlideScrollInner}
          >
            {/* Spacious Hero Illustration for THIS exact step */}
            <View style={styles.slideDiagramBox}>
              <InteractiveDiagram spec={item.diagram} hideCaption />
            </View>

            {/* Direct Plain-English Teaching Copy Below the Illustration */}
            <View style={styles.slideCopySection}>
              <View style={styles.slideStepTitleRow}>
                <View
                  style={[
                    styles.stepNumBadge,
                    {
                      backgroundColor: `${domainToken.primary}1E`,
                      borderColor: `${domainToken.primary}55`,
                    },
                  ]}
                >
                  <Text style={[styles.stepNumText, { color: domainToken.primary }]}>
                    {`${index + 1}/${storySlides.length}`}
                  </Text>
                </View>
                <RichText style={[styles.slideHeadline, { color: colors.text }]} numberOfLines={2}>
                  {item.headline}
                </RichText>
              </View>

              <RichText style={[styles.slideExplanation, { color: isDark ? '#E2E8F0' : colors.textSecondary }]}>
                {item.explanation}
              </RichText>

              {item.warning ? (
                <View
                  style={[
                    styles.inlineWarningPill,
                    {
                      backgroundColor: isDark ? '#1B1308' : '#FFFBEB',
                      borderColor: isDark ? 'rgba(245, 158, 11, 0.4)' : 'rgba(217, 119, 6, 0.35)',
                    },
                  ]}
                >
                  <Zap size={13} color="#FBBF24" strokeWidth={2.4} />
                  <RichText
                    style={[styles.inlineWarningText, { color: isDark ? '#FDE68A' : '#78350F' }]}
                    boldColor={isDark ? '#FEF3C7' : '#451A03'}
                  >
                    {item.warning}
                  </RichText>
                </View>
              ) : !isFinalSlide ? (
                <Pressable
                  onPress={() => jumpToStep(index + 1)}
                  style={styles.swipePromptRow}
                  accessibilityRole="button"
                  accessibilityLabel="Swipe or tap for next illustrated step"
                >
                  <Text style={[styles.swipePromptText, { color: colors.textMuted }]}>
                    Swipe left for Step {index + 2}
                  </Text>
                  <ChevronRight size={13} color={domainToken.primary} />
                </Pressable>
              ) : null}
            </View>
          </ScrollView>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
        {/* Subtle Midnight Aurora Top Wash */}
        <LinearGradient
          pointerEvents="none"
          colors={[
            isDark ? `${domainToken.primary}1D` : `${domainToken.primary}12`,
            'transparent',
          ]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.ambientGlow}
        />

        {/* 1. COMPACT TOP HUD */}
        <View style={[styles.topHud, { paddingTop: Math.max(insets.top + 6, 14) }]}>
          <View
            style={[
              styles.continuousTrack,
              { backgroundColor: isDark ? 'rgba(148, 163, 184, 0.2)' : 'rgba(15, 23, 42, 0.12)' },
            ]}
          >
            <View
              style={[
                styles.continuousFill,
                { backgroundColor: domainToken.primary, width: `${progressPct}%` },
              ]}
            />
          </View>

          <View style={styles.hudRow}>
            <View style={styles.hudLeft}>
              <Pressable
                onPress={handleClose}
                hitSlop={14}
                accessibilityRole="button"
                accessibilityLabel="Close lesson"
                style={({ pressed }) => [
                  styles.circleBtn,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                  pressed && { opacity: 0.65, transform: [{ scale: 0.92 }] },
                ]}
              >
                <X size={17} color={colors.text} strokeWidth={2.4} />
              </Pressable>

              <DomainChip
                domainSlug={domain?.slug ?? domainSlug}
                label={domain?.shortName ?? domainToken.shortLabel}
                size="sm"
              />

              <Text style={[styles.slideCounter, { color: colors.textMuted }]}>
                {safeIndex + 1}/{activeLessons.length}
              </Text>
            </View>

            <View style={styles.hudRight}>
              {bookmarkedLessons.length > 0 ? (
                <Pressable
                  onPress={() => {
                    haptics.tick();
                    setSavedModalOpen(true);
                  }}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel="View saved lessons"
                  style={[
                    styles.savedBadgeBtn,
                    { backgroundColor: `${colors.primary}18`, borderColor: `${colors.primary}50` },
                  ]}
                >
                  <Bookmark size={12} color={colors.primary} fill={colors.primary} />
                  <Text style={[styles.savedBadgeText, { color: colors.primary }]}>
                    {bookmarkedLessons.length}
                  </Text>
                </Pressable>
              ) : null}

              <Pressable
                onPress={handleToggleTts}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={isReading ? 'Stop audio' : 'Read current slide aloud'}
                style={[
                  styles.circleBtn,
                  {
                    backgroundColor: isReading ? domainToken.bg : colors.surfaceElevated,
                    borderColor: isReading ? domainToken.primary : colors.border,
                  },
                ]}
              >
                {isReading ? (
                  <VolumeX size={15} color={domainToken.primary} />
                ) : (
                  <Volume2 size={15} color={colors.textSecondary} />
                )}
              </Pressable>

              <Pressable
                onPress={() => void handleLaunchAssessment()}
                disabled={isLaunchingAssessment}
                style={({ pressed }) => [
                  styles.skipBtn,
                  { backgroundColor: colors.surfaceElevated, borderColor: `${colors.primary}55` },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Text style={[styles.skipText, { color: colors.primary }]}>
                  {isReturningToQuestion ? 'Back to Q →' : 'Skip →'}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Progressive Tier Strip: Basic (L1) -> Principal (L5) */}
          {levelStartIndices.size > 1 || reviewQueueIds.length > 0 ? (
            <View style={styles.tierStripRow}>
              {([1, 2, 3, 4, 5] as DifficultyLevel[]).map((tier) => {
                const startIdx = levelStartIndices.get(tier);
                if (startIdx === undefined || reviewFilterActive) return null;
                const isActive = tier === currentLevel;
                const tierColor = LEVEL_COLORS[tier];
                return (
                  <Pressable
                    key={tier}
                    onPress={() => {
                      haptics.tick();
                      setCurrentIndex(startIdx);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Jump to Level ${tier} ${LESSON_TIER_LABELS[tier]} lessons`}
                    style={[
                      styles.tierPill,
                      {
                        backgroundColor: isActive ? tierColor.bg : colors.surface,
                        borderColor: isActive ? tierColor.border : colors.borderSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tierPillText,
                        { color: isActive ? tierColor.text : colors.textMuted },
                      ]}
                      numberOfLines={1}
                    >
                      {isActive ? `L${tier} · ${LESSON_TIER_LABELS[tier]}` : `L${tier}`}
                    </Text>
                  </Pressable>
                );
              })}

              {reviewQueueIds.length > 0 ? (
                <Pressable
                  onPress={() => {
                    haptics.tick();
                    setReviewFilterActive((prev) => !prev);
                    setCurrentIndex(0);
                  }}
                  style={[
                    styles.tierPill,
                    {
                      backgroundColor: reviewFilterActive
                        ? 'rgba(245, 158, 11, 0.22)'
                        : colors.surface,
                      borderColor: reviewFilterActive
                        ? '#F59E0B'
                        : 'rgba(245, 158, 11, 0.45)',
                    },
                  ]}
                >
                  <Text style={[styles.tierPillText, { color: '#FBBF24' }]}>
                    {reviewFilterActive ? 'All' : `Review (${reviewQueueIds.length})`}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* 2. CONCEPT HEADER + HORIZONTAL STORY CAROUSEL STAGE */}
        <GestureDetector gesture={verticalConceptGesture}>
          <Animated.View style={[styles.conceptStage, stageAnimatedStyle]}>
            {/* Focused Concept Headline + Step Progress Segments */}
            <View style={styles.headlineBlock}>
              <View style={styles.kickerRow}>
                {isTargetedCard ? (
                  <View
                    style={[
                      styles.targetedTag,
                      { backgroundColor: `${colors.primary}20`, borderColor: `${colors.primary}55` },
                    ]}
                  >
                    <Target size={11} color={colors.primary} strokeWidth={2.4} />
                    <Text style={[styles.targetedTagText, { color: colors.primary }]}>
                      RECOMMENDED REVIEW
                    </Text>
                  </View>
                ) : (
                  <Text style={[styles.kickerText, { color: currentLevelToken.text }]} numberOfLines={1}>
                    {eyebrowText}
                  </Text>
                )}

                <Text style={[styles.stageLabelText, { color: domainToken.primary }]} numberOfLines={1}>
                  {activeSlide.stageLabel}
                </Text>
              </View>

              <RichText style={[styles.slideTitle, { color: colors.text }]} numberOfLines={2}>
                {currentCard.title}
              </RichText>

              {/* Glowing Horizontal Step Segments (Tap or Swipe Left/Right) */}
              <View style={styles.stepSegmentsRow}>
                {storySlides.map((s, idx) => {
                  const isCurrent = idx === safeStepIndex;
                  const isDone = idx < safeStepIndex;
                  return (
                    <Pressable
                      key={`seg_${s.stepNumber}_${idx}`}
                      onPress={() => jumpToStep(idx)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={`Jump to ${s.stageLabel}`}
                      style={[
                        styles.stepSegmentBar,
                        {
                          backgroundColor: isCurrent
                            ? domainToken.primary
                            : isDone
                              ? `${domainToken.primary}75`
                              : isDark
                                ? 'rgba(148, 163, 184, 0.22)'
                                : 'rgba(15, 23, 42, 0.14)',
                        },
                      ]}
                    />
                  );
                })}
              </View>
            </View>

            {/* Full-Viewport Horizontally Swipeable Illustrated Story Carousel */}
            <FlatList
              ref={carouselRef}
              key={currentCard.id}
              data={storySlides}
              keyExtractor={(item, idx) => `${currentCard.id}_step_${item.stepNumber}_${idx}`}
              renderItem={renderStorySlide}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              decelerationRate="fast"
              bounces={false}
              onMomentumScrollEnd={handleCarouselMomentumEnd}
              getItemLayout={(_, idx) => ({
                length: screenWidth,
                offset: screenWidth * idx,
                index: idx,
              })}
              style={styles.carouselList}
              contentContainerStyle={styles.carouselContent}
            />
          </Animated.View>
        </GestureDetector>

        {/* 3. ULTRA-CLEAN COMPACT THUMB-ZONE FOOTER */}
        <View
          style={[
            styles.bottomDock,
            {
              borderTopColor: colors.borderSubtle,
              paddingBottom: Math.max(insets.bottom + 4, 10),
            },
          ]}
        >
          <Pressable
            onPress={handlePrevButton}
            disabled={isFirstStep && isFirstCard}
            accessibilityRole="button"
            accessibilityLabel={isFirstStep ? 'Previous concept' : 'Previous step'}
            style={[
              styles.iconDockBtn,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
                opacity: isFirstStep && isFirstCard ? 0.35 : 1,
              },
            ]}
          >
            <ChevronLeft size={17} color={colors.text} strokeWidth={2.4} />
          </Pressable>

          <Pressable
            onPress={() => {
              haptics.tick();
              toggleBookmark(domainSlug, currentCard.id);
            }}
            accessibilityRole="button"
            accessibilityLabel={isBookmarked ? 'Remove bookmark' : 'Save concept'}
            style={[
              styles.iconDockBtn,
              {
                backgroundColor: isBookmarked ? `${colors.primary}20` : colors.surfaceElevated,
                borderColor: isBookmarked ? colors.primary : colors.border,
              },
            ]}
          >
            <Bookmark
              size={15}
              color={isBookmarked ? colors.primary : colors.textSecondary}
              fill={isBookmarked ? colors.primary : 'none'}
            />
          </Pressable>

          {!isReturningToQuestion ? (
            <Pressable
              onPress={handleReviewAgainAdvance}
              accessibilityRole="button"
              accessibilityLabel="Queue for review again"
              style={[
                styles.reviewBtn,
                {
                  backgroundColor: isInReviewQueue
                    ? 'rgba(245, 158, 11, 0.22)'
                    : colors.surfaceElevated,
                  borderColor: isInReviewQueue ? '#F59E0B' : 'rgba(245, 158, 11, 0.42)',
                },
              ]}
            >
              <RotateCcw size={13} color="#FBBF24" strokeWidth={2.4} />
              <Text style={styles.reviewBtnText}>Review</Text>
            </Pressable>
          ) : null}

          <AnimatedButton
            label={primaryCtaLabel}
            variant="primary"
            size="sm"
            loading={isLaunchingAssessment}
            icon={
              isLastStep && isReturningToQuestion && isTargetedCard ? (
                <RotateCcw size={14} color={colors.onPrimary} strokeWidth={2.5} />
              ) : isLastStep && hasPendingCheckpoint ? (
                <Sparkles size={14} color={colors.onPrimary} strokeWidth={2.5} />
              ) : isLastStep && isLastCard && !reviewFilterActive ? (
                <Mic size={14} color={colors.onPrimary} strokeWidth={2.5} />
              ) : undefined
            }
            rightIcon={<ArrowRight size={14} color={colors.onPrimary} strokeWidth={2.5} />}
            onPress={handlePrimaryCta}
            style={styles.flex}
          />
        </View>

        {/* Active Recall 10-Second Micro-Checkpoint Modal */}
        {checkpointOpen && Boolean(currentCard.checkpoint) ? (
          <Modal
            visible
            transparent
            animationType="fade"
            onRequestClose={() => setCheckpointOpen(false)}
          >
          <View style={styles.checkpointOverlay}>
            <View
              style={[
                styles.checkpointCard,
                { backgroundColor: colors.surface, borderColor: colors.primary },
              ]}
            >
              <View style={styles.checkpointTopRow}>
                <View style={styles.checkpointBadge}>
                  <Sparkles size={12} color="#06E5C3" />
                  <Text style={styles.checkpointBadgeText}>10-SEC ACTIVE CHECKPOINT</Text>
                </View>
                <Pressable
                  onPress={() => {
                    setCheckpointOpen(false);
                    handleNextConceptAnimated();
                  }}
                  hitSlop={8}
                >
                  <Text style={[styles.checkpointSkip, { color: colors.textMuted }]}>Skip</Text>
                </Pressable>
              </View>

              <RichText style={[styles.checkpointPrompt, { color: colors.text }]}>
                {currentCard.checkpoint?.prompt ?? ''}
              </RichText>

              <View style={styles.checkpointOptions}>
                {(currentCard.checkpoint?.options ?? []).map((opt, idx) => {
                  const answered = checkpointSelectedIdx !== null;
                  const isSelected = checkpointSelectedIdx === idx;
                  const isCorrect = idx === currentCard.checkpoint?.correctIndex;
                  const borderColor = !answered
                    ? colors.border
                    : isCorrect
                      ? '#10B981'
                      : isSelected
                        ? '#F43F5E'
                        : colors.borderSubtle;
                  const bgColor = !answered
                    ? colors.surfaceElevated
                    : isCorrect
                      ? 'rgba(16, 185, 129, 0.16)'
                      : isSelected
                        ? 'rgba(244, 63, 94, 0.16)'
                        : colors.surface;

                  return (
                    <Pressable
                      key={idx}
                      disabled={answered}
                      onPress={() => {
                        setCheckpointSelectedIdx(idx);
                        if (isCorrect) haptics.rankSlam();
                        else haptics.errorShake();
                      }}
                      style={[styles.checkpointOptBtn, { backgroundColor: bgColor, borderColor }]}
                    >
                      <Text style={[styles.checkpointOptLetter, { color: colors.primary }]}>
                        {String.fromCharCode(65 + idx)}
                      </Text>
                      <RichText style={[styles.checkpointOptText, { color: colors.text }]}>
                        {opt}
                      </RichText>
                      {answered && isCorrect ? (
                        <CheckCircle2 size={16} color="#34D399" />
                      ) : answered && isSelected && !isCorrect ? (
                        <XCircle size={16} color="#FB7185" />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>

              {checkpointSelectedIdx !== null && currentCard.checkpoint ? (
                <View
                  style={[
                    styles.checkpointExplainBox,
                    {
                      backgroundColor:
                        checkpointSelectedIdx === currentCard.checkpoint.correctIndex
                          ? 'rgba(16, 185, 129, 0.12)'
                          : 'rgba(244, 63, 94, 0.12)',
                      borderColor:
                        checkpointSelectedIdx === currentCard.checkpoint.correctIndex
                          ? 'rgba(16, 185, 129, 0.4)'
                          : 'rgba(244, 63, 94, 0.4)',
                    },
                  ]}
                >
                  <RichText style={[styles.checkpointExplainText, { color: colors.text }]}>
                    {currentCard.checkpoint.explanation}
                  </RichText>
                </View>
              ) : null}

              {checkpointSelectedIdx !== null ? (
                <AnimatedButton
                  label="Continue"
                  variant="primary"
                  size="md"
                  fullWidth
                  rightIcon={<ArrowRight size={15} color={colors.onPrimary} strokeWidth={2.5} />}
                  onPress={handleFinishCheckpoint}
                />
              ) : null}
            </View>
          </View>
          </Modal>
        ) : null}

        {/* Lightweight Saved Concepts Drawer (only opens when tapping bookmark badge) */}
        {savedModalOpen ? (
          <Modal
            visible
            transparent
            animationType="slide"
            onRequestClose={() => setSavedModalOpen(false)}
          >
          <View style={styles.savedOverlay}>
            <Pressable style={styles.savedBackdrop} onPress={() => setSavedModalOpen(false)} />
            <View
              style={[
                styles.savedSheet,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  paddingBottom: Math.max(insets.bottom + 16, 24),
                },
              ]}
            >
              <View style={styles.savedHeader}>
                <Text style={[styles.savedTitle, { color: colors.text }]}>
                  Saved Concepts ({bookmarkedLessons.length})
                </Text>
                <Pressable onPress={() => setSavedModalOpen(false)} hitSlop={8}>
                  <X size={18} color={colors.textSecondary} />
                </Pressable>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.savedBody}>
                {bookmarkedLessons.map((item, idx) => (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      const targetIdx = activeLessons.findIndex((l) => l.id === item.id);
                      if (targetIdx >= 0) {
                        haptics.tick();
                        setCurrentIndex(targetIdx);
                        setSavedModalOpen(false);
                      }
                    }}
                    style={[
                      styles.savedItemCard,
                      { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.savedItemTitle, { color: colors.text }]} numberOfLines={2}>
                      {idx + 1}. {stripMarkdown(item.title)}
                    </Text>
                    <Text style={[styles.savedItemSub, { color: colors.textSecondary }]} numberOfLines={2}>
                      {stripMarkdown(item.howToRead || item.factSummary)}
                    </Text>
                  </Pressable>
                ))}
                <AnimatedButton
                  label="Share Study Guide"
                  variant="secondary"
                  size="md"
                  fullWidth
                  icon={<Share2 size={15} color={colors.text} />}
                  onPress={() => void handleShareSaved()}
                />
              </ScrollView>
            </View>
          </View>
          </Modal>
        ) : null}
      </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1 },
  ambientGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 220,
  },
  centeredScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  stateCard: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    gap: 12,
  },
  stateTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: 18,
  },
  stateSub: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
    lineHeight: 20,
  },
  stateActionsRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 6,
  },

  /* Top HUD */
  topHud: {
    paddingHorizontal: SPACING.md,
    gap: 8,
    zIndex: 30,
  },
  floatingCloseBtn: {
    position: 'absolute',
    left: SPACING.md,
    width: 36,
    height: 36,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
  },
  continuousTrack: {
    height: 3.5,
    borderRadius: RADII.pill,
    overflow: 'hidden',
  },
  continuousFill: {
    height: '100%',
    borderRadius: RADII.pill,
  },
  hudRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  hudLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  hudRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  circleBtn: {
    width: 36,
    height: 36,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedBadgeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    height: 30,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  savedBadgeText: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
  },
  slideCounter: {
    fontFamily: FONTS.mono,
    fontSize: 12,
  },
  skipBtn: {
    paddingHorizontal: 11,
    height: 32,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
  },
  tierStripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  tierPill: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  tierPillText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 11,
  },

  /* Concept Header + Carousel Stage */
  conceptStage: {
    flex: 1,
    paddingTop: 8,
    paddingBottom: 6,
  },
  headlineBlock: {
    paddingHorizontal: SPACING.md,
    gap: 5,
    marginBottom: 8,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  kickerText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 11.5,
    flex: 1,
  },
  stageLabelText: {
    fontFamily: FONTS.mono,
    fontSize: 10.2,
    letterSpacing: 0.2,
    flexShrink: 1,
    textAlign: 'right',
  },
  targetedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  targetedTagText: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    letterSpacing: 0.5,
  },
  slideTitle: {
    fontFamily: FONTS.heading,
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -0.3,
  },
  stepSegmentsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  stepSegmentBar: {
    flex: 1,
    height: 4,
    borderRadius: RADII.pill,
  },

  /* Horizontal Carousel */
  carouselList: {
    flex: 1,
  },
  carouselContent: {
    alignItems: 'stretch',
  },
  storyPageWrap: {
    paddingHorizontal: SPACING.md,
    flex: 1,
    justifyContent: 'center',
  },
  storySlideCard: {
    flex: 1,
    borderRadius: RADII.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  storySlideScrollInner: {
    flexGrow: 1,
    padding: 12,
    justifyContent: 'center',
    gap: 10,
  },
  slideDiagramBox: {
    width: '100%',
  },
  slideCopySection: {
    gap: 8,
    paddingHorizontal: 2,
    paddingBottom: 2,
  },
  slideStepTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepNumBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  stepNumText: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
  },
  slideHeadline: {
    fontFamily: FONTS.semiBold,
    fontSize: 16,
    lineHeight: 21,
    flex: 1,
  },
  slideExplanation: {
    fontFamily: FONTS.body,
    fontSize: 13.8,
    lineHeight: 20,
  },
  inlineWarningPill: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: RADII.md,
    borderWidth: 1,
    marginTop: 2,
  },
  inlineWarningText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12.5,
    lineHeight: 18,
    flex: 1,
  },
  swipePromptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    paddingTop: 2,
  },
  swipePromptText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 11.5,
  },

  /* Bottom Dock */
  bottomDock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: SPACING.md,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  iconDockBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  reviewBtnText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12.5,
    color: '#FDE68A',
  },

  /* Checkpoint Modal */
  checkpointOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  checkpointCard: {
    width: '100%',
    maxWidth: 400,
    borderRadius: RADII.xl,
    borderWidth: 1.4,
    padding: 18,
    gap: 14,
  },
  checkpointTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  checkpointBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(6, 229, 195, 0.12)',
  },
  checkpointBadgeText: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    color: '#5EEAD4',
    letterSpacing: 0.4,
  },
  checkpointSkip: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12.5,
  },
  checkpointPrompt: {
    fontFamily: FONTS.semiBold,
    fontSize: 16.5,
    lineHeight: 23,
  },
  checkpointOptions: {
    gap: 9,
  },
  checkpointOptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1.2,
  },
  checkpointOptLetter: {
    fontFamily: FONTS.monoBold,
    fontSize: 13,
    width: 18,
  },
  checkpointOptText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 13.5,
    lineHeight: 19,
    flex: 1,
  },
  checkpointExplainBox: {
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  checkpointExplainText: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 19,
  },

  /* Saved Drawer */
  savedOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  savedBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(2, 6, 23, 0.72)',
  },
  savedSheet: {
    maxHeight: '72%',
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    borderTopWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 16,
    gap: 12,
  },
  savedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  savedTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: 16.5,
  },
  savedBody: {
    gap: 10,
    paddingBottom: 12,
  },
  savedItemCard: {
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 4,
  },
  savedItemTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 14,
  },
  savedItemSub: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
    lineHeight: 18,
  },
});
