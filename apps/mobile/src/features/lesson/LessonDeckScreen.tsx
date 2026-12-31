import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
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
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Code2,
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
import Svg, { Path, Rect } from 'react-native-svg';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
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
} from '@vivavo/shared';
import {
  apiClient,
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
  returnToQuestionId?: string;
}

const LESSON_TIER_LABELS: Record<DifficultyLevel, string> = {
  1: 'Basic',
  2: 'Applied',
  3: 'Engineer',
  4: 'Senior',
  5: 'Principal',
};

/**
 * Hand-holding-pen over lined notepad micro-illustration replacing text-heavy "DEFINE" badge.
 */
function HandPenNotepadIcon({ color = '#06E5C3', size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* Spiral notepad body */}
      <Rect
        x={3}
        y={4}
        width={14}
        height={17}
        rx={2.4}
        stroke={color}
        strokeWidth={1.7}
        fill={`${color}16`}
      />
      {/* Spiral rings */}
      <Path
        d="M6.5 2.5v3M10 2.5v3M13.5 2.5v3"
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
      />
      {/* Written note lines */}
      <Path
        d="M6.2 9.5h7.6M6.2 13h5.2M6.2 16.5h4"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        opacity={0.78}
      />
      {/* Hand & angled pen nib touching notepad */}
      <Path
        d="M12.6 17.8l1.1-3.3 5.7-5.7a1.55 1.55 0 0 1 2.2 2.2l-5.7 5.7-3.3 1.1z"
        fill="#0B1220"
        stroke={color}
        strokeWidth={1.65}
        strokeLinejoin="round"
      />
      {/* Thumb / grip arc */}
      <Path
        d="M16.2 11.4l2.4 2.4"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function resolveLessonLevel(card: LessonCard): DifficultyLevel {
  if (card.level && card.level >= 1 && card.level <= 5) {
    return card.level;
  }
  return Math.min(5, Math.max(1, Math.ceil(card.order / 10))) as DifficultyLevel;
}

/**
 * Safely trims a sentence without slicing mid-Markdown token so bold/code spans stay intact.
 */
function safeTruncateMarkdown(text: string, maxChars: number): string {
  if (stripMarkdown(text).length <= maxChars) return text;
  const plain = stripMarkdown(text);
  return `${plain.slice(0, maxChars - 1).trimEnd()}…`;
}

function summarizeCoreFact(raw: string, maxChars = 195): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (stripMarkdown(cleaned).length <= maxChars) return cleaned;
  const sentences = cleaned.match(/[^.!?]+[.!?]+/g);
  if (sentences && sentences.length > 0) {
    const first = sentences[0]!.trim();
    if (stripMarkdown(first).length <= maxChars) {
      const second = sentences[1]?.trim();
      if (second && stripMarkdown(`${first} ${second}`).length <= maxChars) {
        return `${first} ${second}`;
      }
      return first;
    }
  }
  return safeTruncateMarkdown(cleaned, maxChars);
}

function summarizeTrap(raw: string, maxChars = 115): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (stripMarkdown(cleaned).length <= maxChars) return cleaned;
  const firstSentence = cleaned.match(/[^.!?]+[.!?]+/)?.[0]?.trim();
  if (firstSentence && stripMarkdown(firstSentence).length <= maxChars) return firstSentence;
  return safeTruncateMarkdown(cleaned, maxChars);
}

/**
 * Checks if candidate text mostly repeats text already shown on the main slide.
 */
function isNearDuplicate(candidate: string, baselines: string[]): boolean {
  const norm = (s: string) =>
    stripMarkdown(s)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const c = norm(candidate);
  if (!c) return true;
  const cTokens = new Set(c.split(' ').filter((w) => w.length > 2));
  for (const base of baselines) {
    const b = norm(base);
    if (!b) continue;
    if (b.includes(c) || c.includes(b)) return true;
    if (cTokens.size === 0) continue;
    const bTokens = new Set(b.split(' ').filter((w) => w.length > 2));
    let overlap = 0;
    for (const w of cTokens) {
      if (bTokens.has(w)) overlap++;
    }
    if (overlap / cTokens.size >= 0.72) return true;
  }
  return false;
}

function looksLikeCodeOrCli(text: string): boolean {
  const plain = stripMarkdown(text);
  return /(^|\s)(def |class |import |from |SELECT |kubectl |docker |pip |pytest |async def |lambda )|[;]\s*[a-zA-Z_#]/.test(
    plain
  );
}

function formatSnippetLines(text: string): string[] {
  const plain = stripMarkdown(text).trim();
  if (plain.includes('\n')) {
    return plain
      .split('\n')
      .map((l) => l.trimEnd())
      .filter(Boolean);
  }
  if (plain.includes(';')) {
    return plain
      .split(/\s*;\s*/)
      .map((l) => l.trim())
      .filter(Boolean);
  }
  return [plain];
}

const DIAGRAM_KIND_LABELS: Record<LessonCard['diagram']['kind'], string> = {
  'code-cloze': 'CODE',
  'comparison-table': 'COMPARE',
  'worked-example': 'WORKED',
  'concept-diagram': 'DIAGRAM',
  'metric-chart': 'CHART',
  'matrix-heatmap': 'MATRIX',
  'trace-capture': 'TRACE',
  'terminal-log': 'LOGS',
  'architecture-graph': 'SYSTEM',
  'pipeline-flow': 'PIPELINE',
};

/* ============================================================================
 * Story-Style Progress Bar Segment
 * ========================================================================== */

interface StorySegmentProps {
  index: number;
  currentIndex: number;
  accentColor: string;
  trackColor: string;
  onPress: (index: number) => void;
}

function StoryProgressSegment({
  index,
  currentIndex,
  accentColor,
  trackColor,
  onPress,
}: StorySegmentProps) {
  const reducedMotion = useReducedMotion();
  const fillProgress = useSharedValue(index <= currentIndex ? 1 : 0);

  useEffect(() => {
    const target = index <= currentIndex ? 1 : 0;
    if (reducedMotion) {
      fillProgress.value = target;
      return;
    }
    if (index === currentIndex) {
      fillProgress.value = 0.15;
      fillProgress.value = withSpring(1, { damping: 20, stiffness: 180 });
    } else {
      fillProgress.value = withTiming(target, {
        duration: 180,
        easing: Easing.out(Easing.cubic),
      });
    }
  }, [currentIndex, fillProgress, index, reducedMotion]);

  const fillStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: fillProgress.value }],
  }));

  return (
    <Pressable
      onPress={() => onPress(index)}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={`Slide ${index + 1}`}
      style={[styles.storySegmentTrack, { backgroundColor: trackColor }]}
    >
      <Animated.View
        style={[
          styles.storySegmentFill,
          { backgroundColor: accentColor },
          fillStyle,
        ]}
      />
    </Pressable>
  );
}

/* ============================================================================
 * One-Screen Full-Viewport Illustrated Lesson Slide Deck
 * ========================================================================== */

export function LessonDeckScreen({
  domainSlug,
  level,
  mode,
  lessonId,
  returnToQuestionId,
}: LessonDeckScreenProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const domainToken = getDomainColor(domainSlug);

  const [domain, setDomain] = useState<DomainDefinition | null>(null);
  const [lessons, setLessons] = useState<LessonCard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isReading, setIsReading] = useState(false);
  const [isLaunchingAssessment, setIsLaunchingAssessment] = useState(false);
  const [notesModalOpen, setNotesModalOpen] = useState(false);
  const [sheetTab, setSheetTab] = useState<'deep_dive' | 'cheat_sheet'>('deep_dive');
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

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);

  useEffect(() => {
    let cancelled = false;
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

  useEffect(() => {
    stopSpeaking();
    setIsReading(false);
    setNotesModalOpen(false);
    setCheckpointOpen(false);
    setCheckpointSelectedIdx(null);
    translateX.value = 0;
    translateY.value = 0;
  }, [currentIndex, translateX, translateY]);

  const activeLessons = useMemo(() => {
    if (!reviewFilterActive) return lessons;
    const reviewSet = new Set(reviewQueueIds);
    const filtered = lessons.filter((l) => reviewSet.has(l.id));
    return filtered.length > 0 ? filtered : lessons;
  }, [lessons, reviewFilterActive, reviewQueueIds]);

  const safeIndex = Math.min(currentIndex, Math.max(0, activeLessons.length - 1));
  const currentCard: LessonCard | null = activeLessons[safeIndex] ?? null;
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
    if (isLaunchingAssessment) return;
    setIsLaunchingAssessment(true);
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
    stopSpeaking();
    setIsReading(false);
    haptics.buttonPress();
    router.back();
  }, [router]);

  const commitGoNext = useCallback(() => {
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

  const commitGoPrev = useCallback(() => {
    if (safeIndex <= 0) return;
    haptics.swipeSnap();
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  }, [safeIndex]);

  const handleReviewAgainAdvance = useCallback(() => {
    if (!currentCard) return;
    haptics.tick();
    markReviewAgain(domainSlug, currentCard.id);
    if (reducedMotion) {
      commitGoNext();
      return;
    }
    translateX.value = withTiming(
      -screenWidth * 0.92,
      { duration: 185, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (finished) runOnJS(commitGoNext)();
      }
    );
  }, [commitGoNext, currentCard, domainSlug, markReviewAgain, reducedMotion, screenWidth, translateX]);

  const handleShareCheatSheet = useCallback(async () => {
    if (bookmarkedLessons.length === 0) return;
    haptics.buttonPress();
    const lines = [
      `VivaVoce Cheat Sheet: ${domain?.name ?? domainToken.label}`,
      '',
      ...bookmarkedLessons.map((item, idx) => {
        const concept = stripMarkdown(item.howToRead || item.factSummary);
        const keyRule = stripMarkdown(item.keyTakeaways[0] || '');
        const trap = stripMarkdown(item.productionTrap);
        return `${idx + 1}. ${stripMarkdown(item.title)}\n• Concept: ${concept}${keyRule ? `\n• Key rule: ${keyRule}` : ''}\n• Edge case: ${trap}`;
      }),
    ];
    try {
      await Share.share({ message: lines.join('\n\n') });
    } catch {
      // Ignore share cancellation
    }
  }, [bookmarkedLessons, domain?.name, domainToken.label]);

  const handleNextButton = useCallback(() => {
    if (isLastCard) {
      void handleLaunchAssessment();
      return;
    }
    if (reducedMotion) {
      commitGoNext();
      return;
    }
    translateX.value = withTiming(
      -screenWidth * 0.92,
      { duration: 190, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (finished) runOnJS(commitGoNext)();
      }
    );
  }, [commitGoNext, handleLaunchAssessment, isLastCard, reducedMotion, screenWidth, translateX]);

  const handlePrevButton = useCallback(() => {
    if (isFirstCard) return;
    if (reducedMotion) {
      commitGoPrev();
      return;
    }
    translateX.value = withTiming(
      screenWidth * 0.92,
      { duration: 190, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (finished) runOnJS(commitGoPrev)();
      }
    );
  }, [commitGoPrev, isFirstCard, reducedMotion, screenWidth, translateX]);

  const handleToggleTts = useCallback(() => {
    if (!currentCard) return;
    haptics.tick();
    if (isReading) {
      stopSpeaking();
      setIsReading(false);
      return;
    }
    const conceptText = stripMarkdown(
      currentCard.howToRead || summarizeCoreFact(currentCard.factSummary, 175)
    );
    const script = `${stripMarkdown(currentCard.title)}. ${conceptText} Key edge case: ${stripMarkdown(summarizeTrap(currentCard.productionTrap, 155))}`;
    setIsReading(true);
    speakText(script, undefined, {
      onDone: () => setIsReading(false),
      onStopped: () => setIsReading(false),
      onError: () => setIsReading(false),
    });
  }, [currentCard, isReading]);

  /* ========================================================================
   * Silky One-Screen Swipe Physics (Left / Up = Next, Right / Down = Prev)
   * ====================================================================== */

  const gesturesEnabled = !isLoading && !error && Boolean(currentCard) && !isLaunchingAssessment;

  const slidePanGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(gesturesEnabled)
        .minDistance(16)
        .onUpdate((e) => {
          const absX = Math.abs(e.translationX);
          const absY = Math.abs(e.translationY);
          if (absX >= absY) {
            translateY.value = 0;
            translateX.value =
              e.translationX > 0 && isFirstCard ? e.translationX * 0.2 : e.translationX;
          } else {
            translateX.value = 0;
            translateY.value =
              e.translationY > 0 && isFirstCard ? e.translationY * 0.2 : e.translationY;
          }
        })
        .onEnd((e) => {
          const absX = Math.abs(e.translationX);
          const absY = Math.abs(e.translationY);

          if (absX >= absY && (e.translationX < -60 || e.velocityX < -480)) {
            translateX.value = withTiming(
              -screenWidth * 0.96,
              { duration: 190, easing: Easing.in(Easing.cubic) },
              (finished) => {
                if (finished) runOnJS(commitGoNext)();
              }
            );
            return;
          }

          if (absX >= absY && !isFirstCard && (e.translationX > 60 || e.velocityX > 480)) {
            translateX.value = withTiming(
              screenWidth * 0.96,
              { duration: 190, easing: Easing.in(Easing.cubic) },
              (finished) => {
                if (finished) runOnJS(commitGoPrev)();
              }
            );
            return;
          }

          if (absY > absX && (e.translationY < -64 || e.velocityY < -520)) {
            translateY.value = withTiming(
              -screenHeight * 0.85,
              { duration: 200, easing: Easing.in(Easing.cubic) },
              (finished) => {
                if (finished) runOnJS(commitGoNext)();
              }
            );
            return;
          }

          if (absY > absX && !isFirstCard && (e.translationY > 64 || e.velocityY > 520)) {
            translateY.value = withTiming(
              screenHeight * 0.85,
              { duration: 200, easing: Easing.in(Easing.cubic) },
              (finished) => {
                if (finished) runOnJS(commitGoPrev)();
              }
            );
            return;
          }

          translateX.value = withSpring(0, { damping: 20, stiffness: 280 });
          translateY.value = withSpring(0, { damping: 20, stiffness: 280 });
        }),
    [commitGoNext, commitGoPrev, gesturesEnabled, isFirstCard, screenHeight, screenWidth, translateX, translateY]
  );

  const slideAnimatedStyle = useAnimatedStyle(() => {
    const progress = Math.min(
      1,
      Math.max(
        Math.abs(translateX.value) / Math.max(1, screenWidth),
        Math.abs(translateY.value) / Math.max(1, screenHeight * 0.6)
      )
    );
    const scale = interpolate(progress, [0, 1], [1, 0.95], Extrapolation.CLAMP);
    const opacity = interpolate(progress, [0, 0.95], [1, 0.6], Extrapolation.CLAMP);
    return {
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { scale },
      ],
      opacity,
    };
  });

  /* ========================================================================
   * Loading / Error / Empty States
   * ====================================================================== */

  if (isLoading) {
    return (
      <View style={[styles.centeredScreen, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={domainToken.primary} />
        <Text style={[styles.stateTitle, { color: colors.text }]}>
          Loading {domainToken.label}…
        </Text>
      </View>
    );
  }

  if (error || !currentCard) {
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
  const readSignal = summarizeCoreFact(
    currentCard.howToRead || currentCard.factSummary,
    190
  );
  const shortTrap = summarizeTrap(currentCard.productionTrap, 155);
  const trapWasTruncated = stripMarkdown(currentCard.productionTrap).length > 155;
  const diagramMaxH = Math.max(250, Math.min(400, Math.round(screenHeight * 0.48)));
  const mainScreenBaselines = [readSignal, shortTrap];
  const showDeepDiveSummary = !isNearDuplicate(currentCard.factSummary, mainScreenBaselines);
  const uniqueTakeaways = currentCard.keyTakeaways.filter(
    (b) => !isNearDuplicate(b, [readSignal, shortTrap, showDeepDiveSummary ? currentCard.factSummary : ''])
  );
  const deepDiveAction = currentCard.actionStep?.trim() ?? '';
  const showDeepDiveAction =
    deepDiveAction.length > 0 &&
    !isNearDuplicate(deepDiveAction, [readSignal, shortTrap, currentCard.factSummary, ...uniqueTakeaways]) &&
    !(currentCard.diagram.kind === 'code-cloze' && looksLikeCodeOrCli(deepDiveAction));
  const deepDiveActionIsCode = showDeepDiveAction && looksLikeCodeOrCli(deepDiveAction);
  const eyebrowText = (() => {
    const mod = (currentCard.moduleName ?? LESSON_TIER_LABELS[currentLevel]).trim();
    const kick = currentCard.kicker.trim();
    if (!kick || mod.toLowerCase() === kick.toLowerCase()) return mod;
    return `${mod} · ${kick}`;
  })();
  const isBookmarked = bookmarkedIds.includes(currentCard.id);
  const isInReviewQueue = reviewQueueIds.includes(currentCard.id);
  const hasPendingCheckpoint = Boolean(
    currentCard.checkpoint && !completedCheckpoints[currentCard.id] && !isReturningToQuestion
  );

  const progressPct =
    activeLessons.length > 0
      ? Math.min(100, Math.max(2, ((safeIndex + 1) / activeLessons.length) * 100))
      : 0;

  const primaryCtaLabel = isReturningToQuestion
    ? isTargetedCard || isLastCard
      ? 'Re-Answer'
      : 'Next'
    : hasPendingCheckpoint
      ? 'Quick Check'
      : isLastCard
        ? reviewFilterActive
          ? 'Done'
          : 'Start Quiz'
        : 'Got It';

  const handlePrimaryCta = () => {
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
    handleNextButton();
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
    handleNextButton();
  };

  return (
    <GestureHandlerRootView style={styles.flex}>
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

        {/* 1. MINIMAL TOP HUD */}
        <View style={[styles.topHud, { paddingTop: Math.max(insets.top + 6, 14) }]}>
          {lessons.length <= 14 ? (
            <View style={styles.storyBarRow}>
              {lessons.map((lesson, idx) => (
                <StoryProgressSegment
                  key={lesson.id}
                  index={idx}
                  currentIndex={currentIndex}
                  accentColor={domainToken.primary}
                  trackColor={isDark ? 'rgba(148, 163, 184, 0.22)' : 'rgba(15, 23, 42, 0.14)'}
                  onPress={(i) => {
                    haptics.tick();
                    setCurrentIndex(i);
                  }}
                />
              ))}
            </View>
          ) : (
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
          )}

          <View style={styles.hudRow}>
            <View style={styles.hudLeft}>
              <Pressable
                onPress={handleClose}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Close lesson"
                style={[styles.circleBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
              >
                <X size={16} color={colors.text} strokeWidth={2.4} />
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
              <Pressable
                onPress={handleToggleTts}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={isReading ? 'Stop audio' : 'Read slide aloud'}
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

          {/* Progressive Tier Strip: Basic (L1) -> Advanced (L5) + Review Queue */}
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
                    {reviewFilterActive
                      ? `All Slides`
                      : `Review (${reviewQueueIds.length})`}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* 2. ONE-SCREEN FULL-VIEWPORT SLIDE STAGE (Zero Clutter) */}
        <GestureDetector gesture={slidePanGesture}>
          <Animated.View style={[styles.slideStage, slideAnimatedStyle]}>
            {/* Focused Headline */}
            <View style={styles.headlineBlock}>
              <View style={styles.kickerRow}>
                {isTargetedCard ? (
                  <View style={[styles.targetedTag, { backgroundColor: `${colors.primary}20`, borderColor: `${colors.primary}55` }]}>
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
              </View>

              <RichText style={[styles.slideTitle, { color: colors.text }]} numberOfLines={2}>
                {currentCard.title}
              </RichText>
            </View>

            {/* Hero Self-Sufficient Visual Artifact (Shows concrete application & fix directly) */}
            <View style={[styles.diagramFrame, { maxHeight: diagramMaxH }]}>
              <InteractiveDiagram spec={currentCard.diagram} />
            </View>

            {/* Concise Single-Row Note Card (Hand-with-pen notepad icon · maximizes text room) */}
            <View
              style={[
                styles.techniqueCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.techniqueRow}>
                <View
                  accessibilityLabel="Note"
                  style={[
                    styles.noteIconBadge,
                    {
                      backgroundColor: isDark ? 'rgba(6, 229, 195, 0.12)' : 'rgba(0, 168, 143, 0.1)',
                      borderColor: isDark ? 'rgba(6, 229, 195, 0.34)' : 'rgba(0, 168, 143, 0.28)',
                    },
                  ]}
                >
                  <HandPenNotepadIcon color={colors.primary} size={20} />
                </View>
                <RichText style={[styles.techniqueText, { color: colors.text }]} numberOfLines={4}>
                  {readSignal}
                </RichText>
              </View>
            </View>

            {/* Concrete Key Fact / Edge-Case Pill + Save & My Cheat Sheet */}
            <View style={styles.trapRow}>
              <View
                style={[
                  styles.trapPill,
                  {
                    backgroundColor: isDark ? '#1A1308' : '#FFFBEB',
                    borderColor: isDark ? 'rgba(245, 158, 11, 0.38)' : 'rgba(217, 119, 6, 0.35)',
                  },
                ]}
              >
                <Zap size={13} color="#FBBF24" strokeWidth={2.4} />
                <RichText
                  style={[styles.trapText, { color: isDark ? '#FDE68A' : '#78350F' }]}
                  boldColor={isDark ? '#FEF3C7' : '#451A03'}
                  codeColor={isDark ? '#FCD34D' : '#92400E'}
                >
                  {shortTrap}
                </RichText>
              </View>

              <Pressable
                onPress={() => {
                  haptics.tick();
                  toggleBookmark(domainSlug, currentCard.id);
                }}
                accessibilityRole="button"
                accessibilityLabel={isBookmarked ? 'Remove from Cheat Sheet' : 'Save to Cheat Sheet'}
                style={[
                  styles.notesBtn,
                  {
                    backgroundColor: isBookmarked ? `${colors.primary}20` : colors.surfaceElevated,
                    borderColor: isBookmarked ? colors.primary : colors.border,
                  },
                ]}
              >
                <Bookmark
                  size={14}
                  color={isBookmarked ? colors.primary : colors.textSecondary}
                  fill={isBookmarked ? colors.primary : 'none'}
                />
                <Text
                  style={[
                    styles.notesBtnText,
                    { color: isBookmarked ? colors.primary : colors.textSecondary },
                  ]}
                >
                  {isBookmarked ? 'Saved' : 'Save'}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  haptics.tick();
                  setSheetTab('deep_dive');
                  setNotesModalOpen(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Open Deep Dive and My Cheat Sheet"
                style={[
                  styles.notesBtn,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}
              >
                <BookOpen size={14} color={colors.textSecondary} />
                <Text style={[styles.notesBtnText, { color: colors.textSecondary }]}>
                  {bookmarkedLessons.length > 0 ? `Sheet (${bookmarkedLessons.length})` : 'Deep Dive'}
                </Text>
              </Pressable>
            </View>
          </Animated.View>
        </GestureDetector>

        {/* 3. SLEEK COMPACT THUMB-ZONE FOOTER (Maximizes viewport for knowledge!) */}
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
            disabled={isFirstCard}
            accessibilityRole="button"
            accessibilityLabel="Previous slide"
            style={[
              styles.backBtn,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
                opacity: isFirstCard ? 0.35 : 1,
              },
            ]}
          >
            <ChevronLeft size={17} color={colors.text} strokeWidth={2.4} />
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
              isReturningToQuestion && isTargetedCard ? (
                <RotateCcw size={14} color={colors.onPrimary} strokeWidth={2.5} />
              ) : hasPendingCheckpoint ? (
                <Sparkles size={14} color={colors.onPrimary} strokeWidth={2.5} />
              ) : isLastCard && !reviewFilterActive ? (
                <Mic size={14} color={colors.onPrimary} strokeWidth={2.5} />
              ) : undefined
            }
            rightIcon={<ArrowRight size={14} color={colors.onPrimary} strokeWidth={2.5} />}
            onPress={handlePrimaryCta}
            style={styles.flex}
          />
        </View>

        {/* Active Recall 10-Second Micro-Checkpoint Modal */}
        <Modal
          visible={checkpointOpen && Boolean(currentCard.checkpoint)}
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
                    handleNextButton();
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

        {/* Deep Dive & My Cheat Sheet Synthesis Modal */}
        <Modal
          visible={notesModalOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setNotesModalOpen(false)}
        >
          <View style={styles.notesOverlay}>
            <Pressable style={styles.notesBackdrop} onPress={() => setNotesModalOpen(false)} />
            <View
              style={[
                styles.notesSheet,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  paddingBottom: Math.max(insets.bottom + 16, 24),
                },
              ]}
            >
              <View style={styles.notesHeader}>
                <View style={styles.sheetTabsRow}>
                  <Pressable
                    onPress={() => {
                      haptics.tick();
                      setSheetTab('deep_dive');
                    }}
                    style={[
                      styles.sheetTabPill,
                      {
                        backgroundColor:
                          sheetTab === 'deep_dive' ? colors.surfaceElevated : 'transparent',
                        borderColor:
                          sheetTab === 'deep_dive' ? colors.primary : colors.borderSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.sheetTabText,
                        { color: sheetTab === 'deep_dive' ? colors.primary : colors.textSecondary },
                      ]}
                    >
                      Deep Dive
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      haptics.tick();
                      setSheetTab('cheat_sheet');
                    }}
                    style={[
                      styles.sheetTabPill,
                      {
                        backgroundColor:
                          sheetTab === 'cheat_sheet' ? colors.surfaceElevated : 'transparent',
                        borderColor:
                          sheetTab === 'cheat_sheet' ? colors.primary : colors.borderSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.sheetTabText,
                        { color: sheetTab === 'cheat_sheet' ? colors.primary : colors.textSecondary },
                      ]}
                    >
                      My Cheat Sheet ({bookmarkedLessons.length})
                    </Text>
                  </Pressable>
                </View>

                <Pressable onPress={() => setNotesModalOpen(false)} hitSlop={8}>
                  <X size={18} color={colors.textSecondary} />
                </Pressable>
              </View>

              {sheetTab === 'deep_dive' ? (
                <ScrollView
                  showsVerticalScrollIndicator
                  contentContainerStyle={styles.notesBody}
                >
                  {showDeepDiveSummary ? (
                    <View style={styles.deepDiveSection}>
                      <Text style={[styles.deepDiveSectionLabel, { color: colors.primary }]}>
                        UNDER THE HOOD
                      </Text>
                      <RichText style={[styles.notesSummary, { color: colors.text }]}>
                        {currentCard.factSummary}
                      </RichText>
                    </View>
                  ) : null}

                  {uniqueTakeaways.length > 0 ? (
                    <View style={styles.deepDiveSection}>
                      <Text style={[styles.deepDiveSectionLabel, { color: domainToken.primary }]}>
                        KEY MECHANICS
                      </Text>
                      {uniqueTakeaways.map((bullet, i) => (
                        <View key={i} style={styles.bulletRow}>
                          <CheckCircle2 size={14} color={domainToken.primary} style={{ marginTop: 3 }} />
                          <RichText style={[styles.bulletText, { color: colors.text }]}>{bullet}</RichText>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  {showDeepDiveAction ? (
                    <View style={styles.deepDiveSection}>
                      <Text style={[styles.deepDiveSectionLabel, { color: '#34D399' }]}>
                        {deepDiveActionIsCode ? 'EXAMPLE SNIPPET' : 'REAL-WORLD PATTERN'}
                      </Text>
                      {deepDiveActionIsCode ? (
                        <View style={styles.deepDiveCodeBox}>
                          <View style={styles.deepDiveCodeHeader}>
                            <Code2 size={12} color="#34D399" />
                            <Text style={styles.deepDiveCodeHeaderText}>EXAMPLE</Text>
                          </View>
                          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                            <View>
                              {formatSnippetLines(deepDiveAction).map((line, lineIdx) => (
                                <Text key={lineIdx} style={styles.deepDiveCodeLine}>
                                  {line}
                                </Text>
                              ))}
                            </View>
                          </ScrollView>
                        </View>
                      ) : (
                        <RichText style={[styles.notesSummary, { color: colors.textSecondary }]}>
                          {deepDiveAction}
                        </RichText>
                      )}
                    </View>
                  ) : null}

                  {trapWasTruncated ? (
                    <View
                      style={[
                        styles.fullTrapBox,
                        {
                          backgroundColor: isDark ? '#1A1308' : '#FFFBEB',
                          borderColor: 'rgba(245, 158, 11, 0.42)',
                        },
                      ]}
                    >
                      <Text style={styles.fullTrapLabel}>FULL EDGE CASE</Text>
                      <RichText
                        style={[styles.fullTrapText, { color: isDark ? '#FDE68A' : '#78350F' }]}
                        boldColor={isDark ? '#FEF3C7' : '#451A03'}
                        codeColor={isDark ? '#FCD34D' : '#92400E'}
                      >
                        {currentCard.productionTrap}
                      </RichText>
                    </View>
                  ) : null}

                  {/* Full Unclipped Visual Reference below prose so Deep Dive text is immediately readable */}
                  <View style={styles.deepDiveSection}>
                    <Text style={[styles.deepDiveSectionLabel, { color: colors.textMuted }]}>
                      FULL VISUAL REFERENCE
                    </Text>
                    <View style={styles.deepDiveVisualWrap}>
                      <InteractiveDiagram spec={currentCard.diagram} expanded hideExpandButton />
                    </View>
                  </View>

                  {currentCard.checkpoint ? (
                    <Pressable
                      onPress={() => {
                        haptics.buttonPress();
                        setNotesModalOpen(false);
                        setCheckpointSelectedIdx(null);
                        setCheckpointOpen(true);
                      }}
                      style={[
                        styles.deepDiveQuizCta,
                        {
                          backgroundColor: isDark ? 'rgba(6, 229, 195, 0.10)' : 'rgba(0, 168, 143, 0.08)',
                          borderColor: isDark ? 'rgba(6, 229, 195, 0.38)' : 'rgba(0, 168, 143, 0.35)',
                        },
                      ]}
                    >
                      <Sparkles size={15} color={colors.primary} />
                      <Text style={[styles.deepDiveQuizCtaText, { color: colors.primary }]}>
                        Test Yourself: 10-Sec Quick Check
                      </Text>
                      <ArrowRight size={14} color={colors.primary} />
                    </Pressable>
                  ) : null}
                </ScrollView>
              ) : (
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.notesBody}>
                  {bookmarkedLessons.length === 0 ? (
                    <Text style={[styles.notesSummary, { color: colors.textSecondary }]}>
                      Tap &quot;Save&quot; on any slide to compile its visual facts and key rules into your personal one-page study guide.
                    </Text>
                  ) : (
                    <>
                      {bookmarkedLessons.map((item, idx) => (
                        <Pressable
                          key={item.id}
                          onPress={() => {
                            const targetIdx = activeLessons.findIndex((l) => l.id === item.id);
                            if (targetIdx >= 0) {
                              haptics.tick();
                              setCurrentIndex(targetIdx);
                              setNotesModalOpen(false);
                            }
                          }}
                          style={[
                            styles.cheatItemCard,
                            { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                          ]}
                        >
                          <View style={styles.cheatItemHeader}>
                            <Text style={[styles.cheatItemTitle, { color: colors.text }]} numberOfLines={2}>
                              {idx + 1}. {stripMarkdown(item.title)}
                            </Text>
                            <View
                              style={[
                                styles.cheatKindBadge,
                                { backgroundColor: `${domainToken.primary}20`, borderColor: `${domainToken.primary}55` },
                              ]}
                            >
                              <Text style={[styles.cheatKindBadgeText, { color: domainToken.primary }]}>
                                {DIAGRAM_KIND_LABELS[item.diagram.kind]}
                              </Text>
                            </View>
                          </View>
                          <RichText style={[styles.cheatItemLine, { color: colors.textSecondary }]}>
                            {item.howToRead || item.factSummary}
                          </RichText>
                          <RichText
                            style={[styles.cheatItemTrap, { color: isDark ? '#FDE68A' : '#92400E' }]}
                          >
                            {`Key fact: ${item.productionTrap}`}
                          </RichText>
                        </Pressable>
                      ))}
                      <AnimatedButton
                        label="Share Study Guide"
                        variant="secondary"
                        size="md"
                        fullWidth
                        icon={<Share2 size={15} color={colors.text} />}
                        onPress={() => void handleShareCheatSheet()}
                      />
                    </>
                  )}
                </ScrollView>
              )}
            </View>
          </View>
        </Modal>
      </View>
    </GestureHandlerRootView>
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
    gap: 12,
  },
  stateCard: {
    width: '100%',
    alignItems: 'center',
    gap: 12,
  },
  stateTitle: {
    fontFamily: FONTS.heading,
    fontSize: 18,
  },
  stateSub: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
    lineHeight: 19,
  },
  stateActionsRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 4,
  },
  /* Top HUD (Compact to maximize knowledge viewport) */
  topHud: {
    paddingHorizontal: SPACING.md,
    paddingBottom: 4,
    gap: 6,
  },
  storyBarRow: {
    flexDirection: 'row',
    gap: 5,
  },
  continuousTrack: {
    height: 4,
    borderRadius: 999,
    overflow: 'hidden',
    width: '100%',
  },
  continuousFill: {
    height: '100%',
    borderRadius: 999,
  },
  storySegmentTrack: {
    flex: 1,
    height: 3.5,
    borderRadius: 999,
    overflow: 'hidden',
  },
  storySegmentFill: {
    height: '100%',
    width: '100%',
    borderRadius: 999,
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
    gap: 8,
  },
  circleBtn: {
    width: 28,
    height: 28,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slideCounter: {
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  skipBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  skipText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
  },
  tierStripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  tierPill: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  tierPillText: {
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    letterSpacing: 0.25,
  },
  /* Single-Screen Slide Stage */
  slideStage: {
    flex: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: 4,
    justifyContent: 'space-between',
    gap: 7,
  },
  headlineBlock: {
    gap: 2,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  kickerText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    letterSpacing: 0.15,
  },
  targetedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  targetedTagText: {
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
    letterSpacing: 0.6,
  },
  slideTitle: {
    fontFamily: FONTS.heading,
    fontSize: 17,
    lineHeight: 21,
    letterSpacing: -0.3,
  },
  diagramFrame: {
    width: '100%',
    overflow: 'hidden',
    borderRadius: RADII.lg,
  },
  techniqueCard: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  techniqueRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  noteIconBadge: {
    width: 34,
    height: 34,
    borderRadius: RADII.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  techniqueText: {
    flex: 1,
    fontFamily: FONTS.bodyMedium,
    fontSize: 12.5,
    lineHeight: 17.5,
  },
  techniqueDivider: {
    height: 1,
    width: '100%',
  },
  notesSummary: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
    lineHeight: 19.5,
    marginBottom: 4,
  },
  trapRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
  },
  trapPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  trapText: {
    flex: 1,
    fontFamily: FONTS.bodyMedium,
    fontSize: 12,
    lineHeight: 16.5,
  },
  notesBtn: {
    paddingHorizontal: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  notesBtnText: {
    fontFamily: FONTS.semiBold,
    fontSize: 10,
  },
  /* Bottom Dock (Sleek compact 38px bar) */
  bottomDock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: SPACING.md,
    paddingTop: 6,
    borderTopWidth: 1,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewBtn: {
    height: 38,
    paddingHorizontal: 10,
    borderRadius: RADII.sm,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  reviewBtnText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: '#FBBF24',
  },
  /* Active Checkpoint Overlay */
  checkpointOverlay: {
    flex: 1,
    backgroundColor: 'rgba(4, 7, 14, 0.84)',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  checkpointCard: {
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
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(6, 229, 195, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(6, 229, 195, 0.36)',
  },
  checkpointBadgeText: {
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    letterSpacing: 0.7,
    color: '#5EEAD4',
  },
  checkpointSkip: {
    fontFamily: FONTS.semiBold,
    fontSize: 12.5,
  },
  checkpointPrompt: {
    fontFamily: FONTS.heading,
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
    borderRadius: RADII.md,
    borderWidth: 1.25,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  checkpointOptLetter: {
    fontFamily: FONTS.monoBold,
    fontSize: 12,
    width: 18,
  },
  checkpointOptText: {
    flex: 1,
    fontFamily: FONTS.bodyMedium,
    fontSize: 13.5,
    lineHeight: 19,
  },
  checkpointExplainBox: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 11,
  },
  checkpointExplainText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 13,
    lineHeight: 18.5,
  },
  /* Notes / My Cheat Sheet Tabs */
  sheetTabsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  sheetTabPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  sheetTabText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12.5,
  },
  cheatItemCard: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 11,
    gap: 5,
  },
  cheatItemTitle: {
    fontFamily: FONTS.heading,
    fontSize: 13.5,
  },
  cheatItemLine: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
    lineHeight: 18,
  },
  cheatItemTrap: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12,
    lineHeight: 17,
  },
  /* Notes Modal */
  notesOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  notesBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(4, 7, 14, 0.72)',
  },
  notesSheet: {
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingTop: 16,
    maxHeight: '84%',
    gap: 12,
  },
  deepDiveVisualWrap: {
    width: '100%',
    borderRadius: RADII.lg,
    overflow: 'hidden',
  },
  deepDiveSection: {
    gap: 6,
  },
  deepDiveSectionLabel: {
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  deepDiveCodeBox: {
    backgroundColor: '#0A0F1D',
    borderColor: 'rgba(52, 211, 153, 0.28)',
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 11,
    gap: 4,
  },
  deepDiveCodeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 3,
  },
  deepDiveCodeHeaderText: {
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
    letterSpacing: 0.7,
    color: '#34D399',
  },
  deepDiveCodeLine: {
    fontFamily: FONTS.mono,
    fontSize: 12,
    lineHeight: 17.5,
    color: '#E2E8F0',
  },
  deepDiveQuizCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: RADII.md,
    borderWidth: 1,
    marginTop: 4,
  },
  deepDiveQuizCtaText: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
  },
  cheatItemHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  cheatKindBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADII.xs,
    borderWidth: 1,
  },
  cheatKindBadgeText: {
    fontFamily: FONTS.monoBold,
    fontSize: 9,
    letterSpacing: 0.5,
  },
  notesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  notesTitle: {
    fontFamily: FONTS.heading,
    fontSize: 16,
  },
  notesBody: {
    gap: 14,
    paddingBottom: 32,
  },
  bulletRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
  },
  bulletText: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 13.5,
    lineHeight: 19.5,
  },
  fullTrapBox: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 12,
    gap: 5,
    marginTop: 4,
  },
  fullTrapLabel: {
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: '#FBBF24',
  },
  fullTrapText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 13,
    lineHeight: 18.5,
  },
});
