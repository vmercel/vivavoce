import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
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
  Mic,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Target,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  FadeInDown,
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
  MotionBeat,
  MotionSceneSpec,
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
  getMotionColor,
  GlassCard,
  KaraokeCaption,
  MotionReadoutBar,
  MotionStage,
  RichText,
  stripMarkdown,
} from '../../ui';
import { buildSessionHref } from '../shared/catalog';
import { buildFallbackMotionScene } from './fallbackMotionScene';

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

function resolveMotionScene(card: LessonCard): MotionSceneSpec {
  if (card.motionScene && Array.isArray(card.motionScene.beats) && card.motionScene.beats.length >= 3) {
    return card.motionScene;
  }
  return buildFallbackMotionScene(card);
}

/**
 * Animated fill bar for the currently active Reel beat in the top segmented bar.
 */
function ActiveBeatFill({
  durationMs,
  isPlaying,
  color,
  beatKey,
}: {
  durationMs: number;
  isPlaying: boolean;
  color: string;
  beatKey: string;
}) {
  const widthPct = useSharedValue(0);

  useEffect(() => {
    widthPct.value = 0;
    if (isPlaying) {
      widthPct.value = withTiming(100, {
        duration: durationMs,
        easing: Easing.linear,
      });
    } else {
      widthPct.value = 50;
    }
  }, [beatKey, durationMs, isPlaying, widthPct]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${widthPct.value}%`,
  }));

  return (
    <Animated.View
      style={[
        styles.beatSegmentFill,
        { backgroundColor: color },
        fillStyle,
      ]}
    />
  );
}

/* ============================================================================
 * Curious-Stack-Style Full-Bleed Narrated Motion-Explainer Lesson Screen
 * ========================================================================== */

export function LessonDeckScreen({
  domainSlug,
  level,
  mode,
  lessonId,
  initialStep,
  returnToQuestionId,
}: LessonDeckScreenProps) {
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const domainToken = getDomainColor(domainSlug);

  const [domain, setDomain] = useState<DomainDefinition | null>(null);
  const [lessons, setLessons] = useState<LessonCard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [beatIndex, setBeatIndex] = useState(
    typeof initialStep === 'number' && Number.isFinite(initialStep) && initialStep > 0
      ? Math.floor(initialStep)
      : 0
  );
  const [isPlaying, setIsPlaying] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isLaunchingAssessment, setIsLaunchingAssessment] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const [savedModalOpen, setSavedModalOpen] = useState(false);
  const [reviewFilterActive, setReviewFilterActive] = useState(false);
  const [checkpointOpen, setCheckpointOpen] = useState(false);
  const [checkpointSelectedIdx, setCheckpointSelectedIdx] = useState<number | null>(null);
  const [completedCheckpoints, setCompletedCheckpoints] = useState<Record<string, boolean>>({});

  const closingRef = useRef(false);
  const beatTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
        const startBeat =
          typeof initialStep === 'number' && Number.isFinite(initialStep) && initialStep > 0
            ? Math.floor(initialStep)
            : 0;
        setBeatIndex(startBeat);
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
      if (beatTimerRef.current) clearTimeout(beatTimerRef.current);
    };
  }, [domainSlug, initialStep, lessonId, level, reloadTick]);

  // Reset beat index cleanly when switching concepts
  useEffect(() => {
    stopSpeaking();
    const startBeat =
      typeof initialStep === 'number' && Number.isFinite(initialStep) && initialStep > 0
        ? Math.floor(initialStep)
        : 0;
    setBeatIndex(startBeat);
    setIsPlaying(true);
    setCheckpointOpen(false);
    setCheckpointSelectedIdx(null);
    translateY.value = 0;
  }, [currentIndex, initialStep, translateY]);

  const activeLessons = useMemo(() => {
    if (!reviewFilterActive) return lessons;
    const reviewSet = new Set(reviewQueueIds);
    const filtered = lessons.filter((l) => reviewSet.has(l.id));
    return filtered.length > 0 ? filtered : lessons;
  }, [lessons, reviewFilterActive, reviewQueueIds]);

  const safeIndex = Math.min(currentIndex, Math.max(0, activeLessons.length - 1));
  const currentCard: LessonCard | null = activeLessons[safeIndex] ?? null;

  const motionScene = useMemo(
    () => (currentCard ? resolveMotionScene(currentCard) : null),
    [currentCard]
  );
  const beats = motionScene?.beats ?? [];
  const safeBeatIndex = Math.min(beatIndex, Math.max(0, beats.length - 1));
  const activeBeat: MotionBeat | null = beats[safeBeatIndex] ?? null;

  const isFirstBeat = safeBeatIndex === 0;
  const isLastBeat = beats.length > 0 && safeBeatIndex >= beats.length - 1;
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

  // Synced Beat Auto-Play + Spoken Narration Loop
  useEffect(() => {
    if (beatTimerRef.current) {
      clearTimeout(beatTimerRef.current);
      beatTimerRef.current = null;
    }
    stopSpeaking();

    if (
      !activeBeat ||
      !isPlaying ||
      isLoading ||
      checkpointOpen ||
      savedModalOpen ||
      isLaunchingAssessment
    ) {
      return;
    }

    const durationMs = Math.max(2600, activeBeat.durationMs || 4200);
    let advanced = false;

    const advanceBeat = () => {
      if (advanced) return;
      advanced = true;
      if (safeBeatIndex < beats.length - 1) {
        setBeatIndex((prev) => Math.min(beats.length - 1, prev + 1));
      } else {
        setIsPlaying(false);
      }
    };

    if (soundEnabled) {
      speakText(stripMarkdown(activeBeat.narration), undefined, {
        onDone: () => {
          if (beatTimerRef.current) clearTimeout(beatTimerRef.current);
          beatTimerRef.current = setTimeout(advanceBeat, 450);
        },
        onError: () => {
          // Safety fallback timer below handles auto-advance cleanly
        },
      });
    }

    // Guaranteed progression timer (prevents stalls when muted or when simulator audio is detached)
    const fallbackMs = soundEnabled ? durationMs + 1400 : durationMs;
    beatTimerRef.current = setTimeout(advanceBeat, fallbackMs);

    return () => {
      if (beatTimerRef.current) {
        clearTimeout(beatTimerRef.current);
        beatTimerRef.current = null;
      }
      stopSpeaking();
    };
  }, [
    activeBeat,
    beats.length,
    checkpointOpen,
    currentCard?.id,
    isLaunchingAssessment,
    isLoading,
    isPlaying,
    safeBeatIndex,
    savedModalOpen,
    soundEnabled,
  ]);

  const handleLaunchAssessment = useCallback(async () => {
    if (isLaunchingAssessment || closingRef.current) return;
    setIsLaunchingAssessment(true);
    setIsPlaying(false);
    setCheckpointOpen(false);
    setSavedModalOpen(false);
    stopSpeaking();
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
    setIsPlaying(false);
    setCheckpointOpen(false);
    setSavedModalOpen(false);
    stopSpeaking();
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

  const jumpToBeat = useCallback(
    (target: number) => {
      const clamped = Math.max(0, Math.min(beats.length - 1, target));
      haptics.tick();
      setBeatIndex(clamped);
      setIsPlaying(true);
    },
    [beats.length]
  );

  const handleStageTap = useCallback(
    (locationX: number) => {
      if (locationX < screenWidth * 0.3) {
        if (!isFirstBeat) {
          jumpToBeat(safeBeatIndex - 1);
        } else if (!isFirstCard) {
          commitGoPrevConcept();
        }
        return;
      }
      if (!isLastBeat) {
        jumpToBeat(safeBeatIndex + 1);
      } else {
        setIsPlaying(false);
      }
    },
    [
      commitGoPrevConcept,
      isFirstBeat,
      isFirstCard,
      isLastBeat,
      jumpToBeat,
      safeBeatIndex,
      screenWidth,
    ]
  );

  const handleTogglePlay = useCallback(() => {
    haptics.tick();
    if (!isPlaying && isLastBeat) {
      setBeatIndex(0);
      setIsPlaying(true);
      return;
    }
    setIsPlaying((prev) => !prev);
  }, [isLastBeat, isPlaying]);

  const handleToggleSound = useCallback(() => {
    haptics.tick();
    setSoundEnabled((prev) => {
      if (prev) stopSpeaking();
      return !prev;
    });
  }, []);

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
    if (!isFirstBeat) {
      jumpToBeat(safeBeatIndex - 1);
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
  }, [commitGoPrevConcept, isFirstBeat, isFirstCard, jumpToBeat, reducedMotion, safeBeatIndex, screenHeight, translateY]);

  const handleReviewAgainAdvance = useCallback(() => {
    if (!currentCard) return;
    haptics.tick();
    markReviewAgain(domainSlug, currentCard.id);
    handleNextConceptAnimated();
  }, [currentCard, domainSlug, handleNextConceptAnimated, markReviewAgain]);

  const handleShareSaved = useCallback(async () => {
    if (bookmarkedLessons.length === 0) return;
    haptics.buttonPress();
    const lines = [
      `VivaVoce Study Guide: ${domain?.name ?? domainToken.label}`,
      '',
      ...bookmarkedLessons.map((item, idx) => {
        const scene = resolveMotionScene(item);
        const summary = scene.beats
          .map((b) => `  ${b.beatNumber}. ${b.headlineWhite} ${b.headlineAccent}: ${b.narration}`)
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

  // Vertical Swipe Gesture for Concept-to-Concept Navigation (TikTok / Reels style)
  const gesturesEnabled = !isLoading && !error && Boolean(currentCard) && !isLaunchingAssessment;

  const verticalConceptGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(gesturesEnabled)
        .activeOffsetY([-24, 24])
        .failOffsetX([-20, 20])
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
   * Loading / Error States (with guaranteed top-left Close X)
   * ====================================================================== */

  if (isLoading) {
    return (
      <View style={[styles.centeredScreen, { paddingTop: insets.top }]}>
        <Pressable
          onPress={handleClose}
          hitSlop={14}
          accessibilityRole="button"
          accessibilityLabel="Close lesson"
          style={({ pressed }) => [
            styles.floatingCloseBtn,
            { top: Math.max(insets.top + 12, 20) },
            pressed && { opacity: 0.65, transform: [{ scale: 0.92 }] },
          ]}
        >
          <X size={18} color="#F8FAFC" strokeWidth={2.4} />
        </Pressable>
        <ActivityIndicator size="large" color={domainToken.primary} />
        <Text style={styles.stateTitle}>Loading {domainToken.label}...</Text>
      </View>
    );
  }

  if (error || !currentCard || !motionScene || !activeBeat) {
    return (
      <View style={[styles.centeredScreen, { paddingTop: insets.top, paddingHorizontal: 24 }]}>
        <GlassCard elevated padding={22} style={styles.stateCard}>
          <AlertTriangle size={28} color={colors.warning} />
          <Text style={[styles.stateTitle, { textAlign: 'center' }]}>
            {error ? 'Could not load lesson' : 'Ready for Assessment'}
          </Text>
          {error ? (
            <Text style={[styles.stateSub, { textAlign: 'center' }]}>{error}</Text>
          ) : null}
          <View style={styles.stateActionsRow}>
            <AnimatedButton label="Back" variant="secondary" size="md" onPress={handleClose} style={styles.flex} />
            <AnimatedButton
              label={error ? 'Retry' : 'Start Quiz'}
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
  const beatTone = getMotionColor(activeBeat.accent);
  const isBookmarked = bookmarkedIds.includes(currentCard.id);
  const isInReviewQueue = reviewQueueIds.includes(currentCard.id);
  const hasPendingCheckpoint = Boolean(
    currentCard.checkpoint && !completedCheckpoints[currentCard.id] && !isReturningToQuestion
  );

  const primaryCtaLabel = !isLastBeat
    ? `Next (${safeBeatIndex + 2}/${beats.length})`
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
          : 'Next Concept';

  const handlePrimaryCta = () => {
    if (!isLastBeat) {
      jumpToBeat(safeBeatIndex + 1);
      return;
    }
    if (isReturningToQuestion && isTargetedCard) {
      void handleLaunchAssessment();
      return;
    }
    if (hasPendingCheckpoint) {
      haptics.buttonPress();
      setIsPlaying(false);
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

  const beatKey = `${currentCard.id}_b${safeBeatIndex}`;

  return (
    <View style={styles.root}>
      {/* Subtle Ambient Glow Matching Active Beat Color */}
      <LinearGradient
        pointerEvents="none"
        colors={[`${beatTone.stroke}1C`, 'rgba(6, 9, 15, 0)']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.ambientGlow}
      />

      {/* 1. STORIES-STYLE SEGMENTED BEAT BAR + MINIMAL UNOBSTRUCTED HUD */}
      <View style={[styles.topHud, { paddingTop: Math.max(insets.top + 6, 14) }]}>
        <View style={styles.beatSegmentsRow}>
          {beats.map((b, idx) => {
            const isPast = idx < safeBeatIndex;
            const isCurrent = idx === safeBeatIndex;
            return (
              <Pressable
                key={`${currentCard.id}_seg_${idx}`}
                onPress={() => jumpToBeat(idx)}
                hitSlop={8}
                style={styles.beatSegmentTrack}
              >
                {isPast ? (
                  <View style={[styles.beatSegmentFill, { width: '100%', backgroundColor: beatTone.stroke }]} />
                ) : isCurrent ? (
                  <ActiveBeatFill
                    durationMs={Math.max(2600, b.durationMs || 4200)}
                    isPlaying={isPlaying}
                    color={beatTone.stroke}
                    beatKey={beatKey}
                  />
                ) : null}
              </Pressable>
            );
          })}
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
                pressed && { opacity: 0.65, transform: [{ scale: 0.92 }] },
              ]}
            >
              <X size={18} color="#F8FAFC" strokeWidth={2.4} />
            </Pressable>

            <DomainChip
              domainSlug={domain?.slug ?? domainSlug}
              label={domain?.shortName ?? domainToken.shortLabel}
              size="sm"
            />

            <Text style={styles.slideCounter}>
              {safeIndex + 1}/{activeLessons.length}
            </Text>
          </View>

          <View style={styles.hudRight}>
            {bookmarkedLessons.length > 0 ? (
              <Pressable
                onPress={() => {
                  haptics.tick();
                  setIsPlaying(false);
                  setSavedModalOpen(true);
                }}
                hitSlop={6}
                style={styles.savedBadgeBtn}
              >
                <Bookmark size={12} color="#06E5C3" fill="#06E5C3" />
                <Text style={styles.savedBadgeText}>{bookmarkedLessons.length}</Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={handleToggleSound}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={soundEnabled ? 'Mute narration' : 'Unmute narration'}
              style={[
                styles.circleBtn,
                soundEnabled && {
                  borderColor: `${beatTone.stroke}77`,
                  backgroundColor: `${beatTone.stroke}1A`,
                },
              ]}
            >
              {soundEnabled ? (
                <Volume2 size={16} color={beatTone.text} />
              ) : (
                <VolumeX size={16} color="#94A3B8" />
              )}
            </Pressable>

            <Pressable
              onPress={() => void handleLaunchAssessment()}
              disabled={isLaunchingAssessment}
              style={({ pressed }) => [
                styles.skipBtn,
                pressed && { opacity: 0.78 },
              ]}
            >
              <Text style={styles.skipText}>
                {isReturningToQuestion ? 'Back to Q →' : 'Quiz →'}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Compact Progressive Level Jump Strip (L1 Basic -> L5 Principal) */}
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
                  style={[
                    styles.tierPill,
                    isActive && {
                      backgroundColor: tierColor.bg,
                      borderColor: tierColor.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.tierPillText,
                      { color: isActive ? tierColor.text : '#64748B' },
                    ]}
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
                    borderColor: reviewFilterActive ? '#F59E0B' : 'rgba(245, 158, 11, 0.4)',
                    backgroundColor: reviewFilterActive ? 'rgba(245, 158, 11, 0.22)' : 'transparent',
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

      {/* 2. FULL-BLEED CURIOUS-STACK MOTION STAGE (Swipe Up/Down = Concept, Tap Left/Right = Beat) */}
      <GestureDetector gesture={verticalConceptGesture}>
        <Animated.View style={[styles.reelCanvas, stageAnimatedStyle]}>
          <Pressable
            style={styles.reelTapSurface}
            onPress={(e) => handleStageTap(e.nativeEvent.locationX)}
          >
            {/* Yellow/Neon Category Pill + Massive Two-Tone Headline */}
            <View style={styles.headlineSection}>
              <View style={styles.badgeRow}>
                {isTargetedCard ? (
                  <View style={[styles.catBadge, { backgroundColor: '#06E5C3' }]}>
                    <Target size={10} color="#050810" strokeWidth={2.6} />
                    <Text style={styles.catBadgeText}>RECOMMENDED REVIEW</Text>
                  </View>
                ) : (
                  <View style={styles.catBadge}>
                    <Text style={styles.catBadgeText}>
                      {motionScene.categoryBadge.toUpperCase().slice(0, 24)}
                    </Text>
                  </View>
                )}
                <Text style={styles.conceptSubTitle} numberOfLines={1}>
                  {stripMarkdown(currentCard.title)}
                </Text>
              </View>

              <Animated.View
                key={`hl_${beatKey}`}
                entering={FadeInDown.duration(220)}
              >
                <Text style={styles.heroHeadline} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.82}>
                  <Text style={styles.heroHeadlineWhite}>
                    {activeBeat.headlineWhite}
                    {activeBeat.headlineAccent ? ' ' : ''}
                  </Text>
                  {activeBeat.headlineAccent ? (
                    <Text style={[styles.heroHeadlineAccent, { color: beatTone.text }]}>
                      {activeBeat.headlineAccent}
                    </Text>
                  ) : null}
                </Text>
              </Animated.View>
            </View>

            {/* Center 60fps Animated SVG Schematic Stage */}
            <View style={styles.stageCenter}>
              <MotionStage
                scene={motionScene}
                beat={activeBeat}
                isPlaying={isPlaying}
              />
            </View>

            {/* Live State Readout Bar */}
            <MotionReadoutBar readout={activeBeat.readout} beatKey={beatKey} />

            {/* Live Word-by-Word Karaoke Captions */}
            <View style={styles.captionWrap}>
              <KaraokeCaption
                text={activeBeat.narration}
                accent={activeBeat.accent}
                isPlaying={isPlaying}
                durationMs={Math.max(2600, activeBeat.durationMs || 4200)}
                beatKey={beatKey}
              />
            </View>
          </Pressable>
        </Animated.View>
      </GestureDetector>

      {/* 3. SLEEK MINIMAL BOTTOM CONTROL BAR */}
      <View
        style={[
          styles.bottomDock,
          { paddingBottom: Math.max(insets.bottom + 6, 12) },
        ]}
      >
        <Pressable
          onPress={handlePrevButton}
          disabled={isFirstBeat && isFirstCard}
          accessibilityRole="button"
          accessibilityLabel="Previous beat or concept"
          style={[
            styles.iconDockBtn,
            { opacity: isFirstBeat && isFirstCard ? 0.32 : 1 },
          ]}
        >
          <ChevronLeft size={18} color="#F8FAFC" strokeWidth={2.4} />
        </Pressable>

        <Pressable
          onPress={handleTogglePlay}
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? 'Pause animation' : 'Play animation'}
          style={[
            styles.iconDockBtn,
            {
              borderColor: isPlaying ? `${beatTone.stroke}77` : 'rgba(148,163,184,0.28)',
              backgroundColor: isPlaying ? `${beatTone.stroke}1A` : '#0F172A',
            },
          ]}
        >
          {isPlaying ? (
            <Pause size={15} color={beatTone.text} fill={beatTone.text} />
          ) : (
            <Play size={15} color="#F8FAFC" fill="#F8FAFC" />
          )}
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
            isBookmarked && {
              borderColor: '#06E5C3',
              backgroundColor: 'rgba(6, 229, 195, 0.16)',
            },
          ]}
        >
          <Bookmark
            size={15}
            color={isBookmarked ? '#06E5C3' : '#94A3B8'}
            fill={isBookmarked ? '#06E5C3' : 'none'}
          />
        </Pressable>

        {!isReturningToQuestion ? (
          <Pressable
            onPress={handleReviewAgainAdvance}
            accessibilityRole="button"
            accessibilityLabel="Queue for review again"
            style={[
              styles.reviewBtn,
              isInReviewQueue && {
                borderColor: '#F59E0B',
                backgroundColor: 'rgba(245, 158, 11, 0.2)',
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
            isLastBeat && isReturningToQuestion && isTargetedCard ? (
              <RotateCcw size={14} color={colors.onPrimary} strokeWidth={2.5} />
            ) : isLastBeat && hasPendingCheckpoint ? (
              <Sparkles size={14} color={colors.onPrimary} strokeWidth={2.5} />
            ) : isLastBeat && isLastCard && !reviewFilterActive ? (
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
            <View style={[styles.checkpointCard, { borderColor: colors.primary }]}>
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
                  <Text style={styles.checkpointSkip}>Skip</Text>
                </Pressable>
              </View>

              <RichText style={styles.checkpointPrompt}>
                {currentCard.checkpoint?.prompt ?? ''}
              </RichText>

              <View style={styles.checkpointOptions}>
                {(currentCard.checkpoint?.options ?? []).map((opt, idx) => {
                  const answered = checkpointSelectedIdx !== null;
                  const isSelected = checkpointSelectedIdx === idx;
                  const isCorrect = idx === currentCard.checkpoint?.correctIndex;
                  const borderColor = !answered
                    ? 'rgba(148,163,184,0.28)'
                    : isCorrect
                      ? '#10B981'
                      : isSelected
                        ? '#F43F5E'
                        : 'rgba(148,163,184,0.14)';
                  const bgColor = !answered
                    ? '#0F172A'
                    : isCorrect
                      ? 'rgba(16, 185, 129, 0.16)'
                      : isSelected
                        ? 'rgba(244, 63, 94, 0.16)'
                        : '#0B1220';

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
                      <Text style={styles.checkpointOptLetter}>
                        {String.fromCharCode(65 + idx)}
                      </Text>
                      <RichText style={styles.checkpointOptText}>{opt}</RichText>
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
                  <RichText style={styles.checkpointExplainText}>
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

      {/* Saved Concepts Drawer */}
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
                { paddingBottom: Math.max(insets.bottom + 16, 24) },
              ]}
            >
              <View style={styles.savedHeader}>
                <Text style={styles.savedTitle}>
                  Saved Concepts ({bookmarkedLessons.length})
                </Text>
                <Pressable onPress={() => setSavedModalOpen(false)} hitSlop={10}>
                  <X size={18} color="#94A3B8" />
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
                    style={styles.savedItemCard}
                  >
                    <Text style={styles.savedItemTitle} numberOfLines={2}>
                      {idx + 1}. {stripMarkdown(item.title)}
                    </Text>
                    <Text style={styles.savedItemSub} numberOfLines={2}>
                      {stripMarkdown(item.howToRead || item.factSummary)}
                    </Text>
                  </Pressable>
                ))}
                <AnimatedButton
                  label="Share Study Guide"
                  variant="secondary"
                  size="md"
                  fullWidth
                  icon={<Share2 size={15} color="#F8FAFC" />}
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
  root: {
    flex: 1,
    backgroundColor: '#06090F',
  },
  flex: {
    flex: 1,
  },
  ambientGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 240,
  },
  centeredScreen: {
    flex: 1,
    backgroundColor: '#06090F',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  floatingCloseBtn: {
    position: 'absolute',
    left: SPACING.md,
    width: 36,
    height: 36,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.25)',
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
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
    color: '#F8FAFC',
  },
  stateSub: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
    lineHeight: 20,
    color: '#94A3B8',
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
  beatSegmentsRow: {
    flexDirection: 'row',
    gap: 5,
  },
  beatSegmentTrack: {
    flex: 1,
    height: 3.5,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(148, 163, 184, 0.2)',
    overflow: 'hidden',
  },
  beatSegmentFill: {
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
    borderColor: 'rgba(148, 163, 184, 0.22)',
    backgroundColor: '#0E1525',
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedBadgeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    height: 32,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: 'rgba(6, 229, 195, 0.45)',
    backgroundColor: 'rgba(6, 229, 195, 0.14)',
  },
  savedBadgeText: {
    fontFamily: FONTS.monoBold,
    fontSize: 11.5,
    color: '#06E5C3',
  },
  slideCounter: {
    fontFamily: FONTS.mono,
    fontSize: 12,
    color: '#94A3B8',
  },
  skipBtn: {
    paddingHorizontal: 12,
    height: 34,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: 'rgba(6, 229, 195, 0.45)',
    backgroundColor: '#0E1525',
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12.5,
    color: '#06E5C3',
  },
  tierStripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  tierPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    backgroundColor: '#0B111E',
  },
  tierPillText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 10.5,
  },

  /* Full-Bleed Reel Stage */
  reelCanvas: {
    flex: 1,
  },
  reelTapSurface: {
    flex: 1,
    justifyContent: 'space-between',
    paddingTop: 10,
    paddingBottom: 6,
  },
  headlineSection: {
    paddingHorizontal: 18,
    gap: 8,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  catBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F59E0B',
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 6,
  },
  catBadgeText: {
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    color: '#050810',
    letterSpacing: 0.7,
  },
  conceptSubTitle: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12,
    color: '#64748B',
    flex: 1,
  },
  heroHeadline: {
    fontFamily: FONTS.heading,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.7,
  },
  heroHeadlineWhite: {
    color: '#FFFFFF',
  },
  heroHeadlineAccent: {
    fontFamily: FONTS.heading,
  },
  stageCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  captionWrap: {
    marginTop: 8,
    marginBottom: 2,
  },

  /* Bottom Dock */
  bottomDock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: SPACING.md,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.12)',
    backgroundColor: '#06090F',
  },
  iconDockBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.22)',
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 38,
    paddingHorizontal: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    backgroundColor: '#0F172A',
  },
  reviewBtnText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
    color: '#FBBF24',
  },

  /* Checkpoint Modal */
  checkpointOverlay: {
    flex: 1,
    backgroundColor: 'rgba(3, 6, 12, 0.84)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  checkpointCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#0B1221',
    borderRadius: RADII.lg,
    borderWidth: 1.4,
    padding: 18,
    gap: 12,
  },
  checkpointTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  checkpointBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(6, 229, 195, 0.14)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  checkpointBadgeText: {
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    color: '#06E5C3',
    letterSpacing: 0.5,
  },
  checkpointSkip: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12.5,
    color: '#94A3B8',
  },
  checkpointPrompt: {
    fontFamily: FONTS.semiBold,
    fontSize: 16,
    lineHeight: 22,
    color: '#F8FAFC',
  },
  checkpointOptions: {
    gap: 8,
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
    color: '#06E5C3',
  },
  checkpointOptText: {
    flex: 1,
    fontFamily: FONTS.bodyMedium,
    fontSize: 13.5,
    lineHeight: 19,
    color: '#F8FAFC',
  },
  checkpointExplainBox: {
    padding: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  checkpointExplainText: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
    lineHeight: 18,
    color: '#E2E8F0',
  },

  /* Saved Drawer */
  savedOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  savedBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(3, 6, 12, 0.72)',
  },
  savedSheet: {
    maxHeight: '72%',
    backgroundColor: '#0B1221',
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    borderTopWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.22)',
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
    fontFamily: FONTS.heading,
    fontSize: 17,
    color: '#F8FAFC',
  },
  savedBody: {
    gap: 10,
    paddingBottom: 12,
  },
  savedItemCard: {
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.18)',
    backgroundColor: '#111B2E',
    gap: 4,
  },
  savedItemTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: 14,
    color: '#F8FAFC',
  },
  savedItemSub: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
    lineHeight: 18,
    color: '#94A3B8',
  },
});
