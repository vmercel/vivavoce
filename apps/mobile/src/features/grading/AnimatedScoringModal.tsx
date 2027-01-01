import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronUp,
  Clock,
  Crown,
  Flame,
  Gauge,
  Info,
  LockOpen,
  MessageSquareText,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  FadeIn,
  FadeInDown,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import type {
  ClaimVerdict,
  EphemeralGradeResult,
  EvaluatedClaim,
  ModelAnswerKeyElement,
  PublicQuestionCard,
  TranscriptSpan,
} from '@vivavo/shared';
import {
  haptics,
  RADII,
  RANK_COLORS,
  SPACING,
  speakText,
  stopSpeaking,
  useTheme,
} from '../../core';
import {
  AnimatedButton,
  DomainChip,
  GlassCard,
  LevelPill,
  renderInlineMarkdownNodes,
  RichText,
  ScoreOdometerGauge,
  stripMarkdown,
} from '../../ui';

export interface AnimatedScoringModalProps {
  visible: boolean;
  isGrading: boolean;
  result: EphemeralGradeResult | null;
  card: PublicQuestionCard | null;
  error: string | null;
  hasNextQuestion: boolean;
  recommendedLessonTitle?: string;
  onSwipeUpNext: () => void;
  onReAnswer: () => void;
  onGoToLesson?: () => void;
  onDismissError: () => void;
}

type CorrectionTab = 'your_answer' | 'delivery' | 'model_answer' | 'to_100';

const GRADING_STEPS = [
  'Parsing spoken claims & technical entities...',
  'Auditing articulation, fluency & grammar...',
  'Verifying rubric specificity & red flags...',
  'Calculating Elo delta & rank stamp...',
];

const MIN_KINETIC_MS = 920;

const KEY_ELEMENT_STYLES: Record<
  ModelAnswerKeyElement['category'],
  { label: string; color: string; bg: string; border: string }
> = {
  concept: {
    label: 'CONCEPT',
    color: '#06E5C3',
    bg: 'rgba(6, 229, 195, 0.16)',
    border: 'rgba(6, 229, 195, 0.48)',
  },
  mechanism: {
    label: 'MECHANISM',
    color: '#A78BFA',
    bg: 'rgba(139, 92, 246, 0.18)',
    border: 'rgba(139, 92, 246, 0.48)',
  },
  tradeoff: {
    label: 'TRADE-OFF',
    color: '#FBBF24',
    bg: 'rgba(245, 158, 11, 0.18)',
    border: 'rgba(245, 158, 11, 0.48)',
  },
  metric: {
    label: 'METRIC',
    color: '#34D399',
    bg: 'rgba(16, 185, 129, 0.18)',
    border: 'rgba(16, 185, 129, 0.48)',
  },
};

function getVerdictMeta(verdict: ClaimVerdict) {
  switch (verdict) {
    case 'EXACT_MATCH':
      return {
        symbol: '✓',
        label: 'EXACT MATCH',
        color: '#34D399',
        bg: 'rgba(16, 185, 129, 0.14)',
        border: 'rgba(16, 185, 129, 0.45)',
      };
    case 'PARTIAL_VAGUE':
      return {
        symbol: '~',
        label: 'PARTIAL / VAGUE',
        color: '#FBBF24',
        bg: 'rgba(245, 158, 11, 0.14)',
        border: 'rgba(245, 158, 11, 0.45)',
      };
    case 'CONTRADICTED':
      return {
        symbol: '✕',
        label: 'CONTRADICTED',
        color: '#FB7185',
        bg: 'rgba(244, 63, 94, 0.16)',
        border: 'rgba(244, 63, 94, 0.5)',
      };
    case 'MISSING':
    default:
      return {
        symbol: '✗',
        label: 'MISSING',
        color: '#94A3B8',
        bg: 'rgba(148, 163, 184, 0.12)',
        border: 'rgba(148, 163, 184, 0.34)',
      };
  }
}

function getSpanStyle(status: TranscriptSpan['status']) {
  switch (status) {
    case 'hit':
      return {
        label: 'VERIFIED HIT',
        color: '#34D399',
        bg: 'rgba(16, 185, 129, 0.24)',
        border: 'rgba(16, 185, 129, 0.55)',
      };
    case 'red_flag':
      return {
        label: 'RED FLAG',
        color: '#FDA4AF',
        bg: 'rgba(244, 63, 94, 0.28)',
        border: 'rgba(244, 63, 94, 0.6)',
      };
    case 'vague':
    default:
      return {
        label: 'PARTIAL / VAGUE',
        color: '#FCD34D',
        bg: 'rgba(245, 158, 11, 0.24)',
        border: 'rgba(245, 158, 11, 0.55)',
      };
  }
}

interface TranscriptSegment {
  text: string;
  span?: TranscriptSpan;
  spanIndex?: number;
}

function buildAnnotatedSegments(
  transcript: string,
  spans: TranscriptSpan[]
): TranscriptSegment[] {
  if (!transcript) return [];
  if (!spans || spans.length === 0) {
    return [{ text: transcript }];
  }

  const normalized = spans
    .map((span, idx) => {
      let start = Math.max(0, Math.min(transcript.length, span.start));
      let end = Math.max(start, Math.min(transcript.length, span.end));
      // Fallback search by span.text if indices are out of sync
      if (end <= start && span.text) {
        const found = transcript.toLowerCase().indexOf(span.text.toLowerCase());
        if (found >= 0) {
          start = found;
          end = found + span.text.length;
        }
      }
      return { span, spanIndex: idx, start, end };
    })
    .filter((item) => item.end > item.start)
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const segments: TranscriptSegment[] = [];
  let cursor = 0;

  for (const item of normalized) {
    if (item.start < cursor) {
      continue; // Skip overlapping spans cleanly
    }
    if (item.start > cursor) {
      segments.push({ text: transcript.slice(cursor, item.start) });
    }
    segments.push({
      text: transcript.slice(item.start, item.end),
      span: item.span,
      spanIndex: item.spanIndex,
    });
    cursor = item.end;
  }

  if (cursor < transcript.length) {
    segments.push({ text: transcript.slice(cursor) });
  }

  return segments;
}

interface ModelAnswerSegment {
  text: string;
  element?: ModelAnswerKeyElement;
}

function buildModelAnswerSegments(
  fullAnswer: string,
  keyElements: ModelAnswerKeyElement[]
): ModelAnswerSegment[] {
  if (!fullAnswer) return [];
  if (!keyElements || keyElements.length === 0) {
    return [{ text: fullAnswer }];
  }

  const lower = fullAnswer.toLowerCase();
  const matches: Array<{
    start: number;
    end: number;
    element: ModelAnswerKeyElement;
  }> = [];

  // Match longer phrases first to avoid fragmenting compound technical terms
  const sortedElements = [...keyElements].sort(
    (a, b) => b.phrase.length - a.phrase.length
  );

  for (const el of sortedElements) {
    const phrase = el.phrase.trim();
    if (!phrase) continue;
    const needle = phrase.toLowerCase();
    let searchFrom = 0;

    while (searchFrom < lower.length) {
      const idx = lower.indexOf(needle, searchFrom);
      if (idx === -1) break;
      const end = idx + needle.length;
      const overlaps = matches.some((m) => idx < m.end && end > m.start);
      if (!overlaps) {
        matches.push({ start: idx, end, element: el });
        break; // Highlight first clear occurrence inline
      }
      searchFrom = idx + 1;
    }
  }

  matches.sort((a, b) => a.start - b.start);

  const segments: ModelAnswerSegment[] = [];
  let cursor = 0;

  for (const m of matches) {
    if (m.start > cursor) {
      segments.push({ text: fullAnswer.slice(cursor, m.start) });
    }
    segments.push({
      text: fullAnswer.slice(m.start, m.end),
      element: m.element,
    });
    cursor = m.end;
  }

  if (cursor < fullAnswer.length) {
    segments.push({ text: fullAnswer.slice(cursor) });
  }

  return segments;
}

/* ============================================================================
 * Phase 1: Kinetic Orbital Grading Loader
 * ========================================================================== */

function KineticGradingStage({ card }: { card: PublicQuestionCard | null }) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const [stepIndex, setStepIndex] = useState(0);

  const ring1Rot = useSharedValue(0);
  const ring2Rot = useSharedValue(0);
  const pulse = useSharedValue(1);

  useEffect(() => {
    const timer = setInterval(() => {
      setStepIndex((prev) => (prev + 1) % GRADING_STEPS.length);
    }, 620);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    ring1Rot.value = withRepeat(
      withTiming(360, { duration: 1900, easing: Easing.linear }),
      -1,
      false
    );
    ring2Rot.value = withRepeat(
      withTiming(-360, { duration: 2700, easing: Easing.linear }),
      -1,
      false
    );
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.12, { duration: 650, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.94, { duration: 650, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, [pulse, reducedMotion, ring1Rot, ring2Rot]);

  const outerOrbitStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${ring1Rot.value}deg` }],
  }));
  const innerOrbitStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${ring2Rot.value}deg` }],
  }));
  const corePulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  return (
    <View style={styles.kineticWrap}>
      <View style={styles.orbitalStage}>
        <Svg width={210} height={210} style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id="kineticGlow" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor="#06E5C3" stopOpacity={0.34} />
              <Stop offset="55%" stopColor="#8B5CF6" stopOpacity={0.14} />
              <Stop offset="100%" stopColor="#090C12" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={105} cy={105} r={104} fill="url(#kineticGlow)" />
        </Svg>

        <Animated.View style={[styles.orbitRingOuter, outerOrbitStyle]} />
        <Animated.View style={[styles.orbitRingInner, innerOrbitStyle]} />

        <Animated.View style={[styles.orbitCore, corePulseStyle]}>
          <LinearGradient
            colors={['#06E5C3', '#8B5CF6']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.orbitCoreGrad}
          >
            <Sparkles size={30} color="#FFFFFF" strokeWidth={2.2} />
          </LinearGradient>
        </Animated.View>
      </View>

      <Text style={[styles.kineticTitle, { color: colors.text }]}>
        Scoring Spoken Answer
      </Text>
      <Text style={[styles.kineticStep, { color: colors.primary }]}>
        {GRADING_STEPS[stepIndex]}
      </Text>

      {card ? (
        <View style={styles.kineticMetaRow}>
          <DomainChip domainSlug={card.domainSlug} size="sm" />
          <LevelPill level={card.level} compact />
        </View>
      ) : null}
    </View>
  );
}

/* ============================================================================
 * Staggered Rubric Claim Card
 * ========================================================================== */

function ClaimWaterfallItem({
  claim,
  index,
}: {
  claim: EvaluatedClaim;
  index: number;
}) {
  const { colors } = useTheme();
  const meta = getVerdictMeta(claim.verdict);
  const pointsRounded = Number(claim.pointsAwarded.toFixed(1));
  const weightRounded = Number(claim.weight.toFixed(1));

  return (
    <Animated.View
      entering={FadeInDown.delay(Math.min(index * 70, 420)).duration(320)}
      style={[
        styles.claimCard,
        {
          backgroundColor: colors.surface,
          borderColor:
            claim.verdict === 'CONTRADICTED'
              ? 'rgba(244, 63, 94, 0.5)'
              : colors.border,
          borderLeftColor: meta.color,
        },
      ]}
    >
      <View style={styles.claimTopRow}>
        <View
          style={[
            styles.verdictBadge,
            { backgroundColor: meta.bg, borderColor: meta.border },
          ]}
        >
          <Text style={[styles.verdictSymbol, { color: meta.color }]}>
            {meta.symbol}
          </Text>
          <Text style={[styles.verdictLabel, { color: meta.color }]}>
            {meta.label}
          </Text>
        </View>

        <View style={styles.claimRightBadges}>
          <View
            style={[
              styles.kindBadge,
              {
                backgroundColor:
                  claim.kind === 'depth_bonus'
                    ? 'rgba(139, 92, 246, 0.15)'
                    : 'rgba(148, 163, 184, 0.12)',
              },
            ]}
          >
            <Text
              style={[
                styles.kindBadgeText,
                {
                  color:
                    claim.kind === 'depth_bonus' ? '#C4B5FD' : colors.textMuted,
                },
              ]}
            >
              {claim.kind === 'depth_bonus' ? 'DEPTH BONUS' : 'CORE POINT'}
            </Text>
          </View>

          <Text style={[styles.claimPoints, { color: meta.color }]}>
            +{pointsRounded}/{weightRounded}
          </Text>
        </View>
      </View>

      <RichText style={[styles.claimLabel, { color: colors.text }]}>
        {claim.label}
      </RichText>

      {claim.evidenceQuote ? (
        <View
          style={[
            styles.evidenceBox,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.borderSubtle,
            },
          ]}
        >
          <Text style={[styles.evidenceText, { color: colors.textSecondary }]}>
            "{claim.evidenceQuote}"
          </Text>
        </View>
      ) : null}

      <RichText style={[styles.claimFeedback, { color: colors.textSecondary }]}>
        {claim.feedbackNote}
      </RichText>
    </Animated.View>
  );
}

/* ============================================================================
 * Main AnimatedScoringModal
 * ========================================================================== */

export function AnimatedScoringModal({
  visible,
  isGrading,
  result,
  card,
  error,
  hasNextQuestion,
  recommendedLessonTitle,
  onSwipeUpNext,
  onReAnswer,
  onGoToLesson,
  onDismissError,
}: AnimatedScoringModalProps) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();

  const [activeTab, setActiveTab] = useState<CorrectionTab>('your_answer');
  const [selectedSpanIndex, setSelectedSpanIndex] = useState<number | null>(null);
  const [selectedKeyElementId, setSelectedKeyElementId] = useState<string | null>(null);
  const [isSpeakingModel, setIsSpeakingModel] = useState(false);
  const [isSpeakingProbe, setIsSpeakingProbe] = useState(false);
  const [minRevealDone, setMinRevealDone] = useState(false);

  const modalTranslateY = useSharedValue(0);
  const swipeHintPulse = useSharedValue(0);
  const revealStartRef = useRef<number>(0);

  // Enforce smooth ~0.9s minimum kinetic reveal whenever grading starts
  useEffect(() => {
    if (!visible) {
      setMinRevealDone(false);
      stopSpeaking();
      setIsSpeakingModel(false);
      setIsSpeakingProbe(false);
      return;
    }

    if (isGrading) {
      revealStartRef.current = Date.now();
      setMinRevealDone(false);
      modalTranslateY.value = 0;
      const timer = setTimeout(() => {
        setMinRevealDone(true);
      }, MIN_KINETIC_MS);
      return () => clearTimeout(timer);
    }

    // If modal opens directly with a result, respect remaining min delay
    const elapsed = Date.now() - revealStartRef.current;
    if (elapsed >= MIN_KINETIC_MS) {
      setMinRevealDone(true);
    } else {
      const remaining = Math.max(0, MIN_KINETIC_MS - elapsed);
      const timer = setTimeout(() => setMinRevealDone(true), remaining);
      return () => clearTimeout(timer);
    }
  }, [isGrading, modalTranslateY, visible]);

  // Reset tab & interactive inspectors when a fresh result arrives
  useEffect(() => {
    if (result) {
      setActiveTab('your_answer');
      setSelectedSpanIndex(result.annotatedSpans.length > 0 ? 0 : null);
      setSelectedKeyElementId(
        result.ephemeralModelAnswer.keyElements[0]?.id ?? null
      );
      modalTranslateY.value = 0;
    }
  }, [modalTranslateY, result]);

  // Gentle upward bounce on Swipe-Up pill
  useEffect(() => {
    if (!visible || !result) return;
    swipeHintPulse.value = withRepeat(
      withSequence(
        withTiming(-4, { duration: 700, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 700, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, [result, swipeHintPulse, visible]);

  const stopAllTts = useCallback(() => {
    stopSpeaking();
    setIsSpeakingModel(false);
    setIsSpeakingProbe(false);
  }, []);

  const commitSwipeUpNext = useCallback(() => {
    stopAllTts();
    haptics.swipeSnap();
    onSwipeUpNext();
  }, [onSwipeUpNext, stopAllTts]);

  const triggerAnimatedSwipeUp = useCallback(() => {
    stopAllTts();
    haptics.swipeSnap();
    modalTranslateY.value = withTiming(
      -screenHeight * 0.95,
      { duration: 240, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (finished) {
          runOnJS(onSwipeUpNext)();
        }
      }
    );
  }, [modalTranslateY, onSwipeUpNext, screenHeight, stopAllTts]);

  const handleReAnswerPress = useCallback(() => {
    stopAllTts();
    haptics.buttonPress();
    onReAnswer();
  }, [onReAnswer, stopAllTts]);

  const handleGoToLessonPress = useCallback(() => {
    stopAllTts();
    haptics.buttonPress();
    onGoToLesson?.();
  }, [onGoToLesson, stopAllTts]);

  const effectiveLessonTitle =
    result?.recommendedLessonTitle ??
    recommendedLessonTitle ??
    card?.recommendedLessonTitle;

  // Distinct Swipe-Up Gesture instances for Top Bar and Bottom Dock (never share one
  // Gesture instance across two GestureDetectors in Reanimated 4 / RNGH).
  const createSwipeUpGesture = useCallback(
    () =>
      Gesture.Pan()
        .activeOffsetY([-12, 24])
        .onUpdate((e) => {
          if (e.translationY < 0) {
            modalTranslateY.value = e.translationY;
          } else {
            modalTranslateY.value = e.translationY * 0.14;
          }
        })
        .onEnd((e) => {
          const shouldAdvance = e.translationY < -62 || e.velocityY < -480;
          if (shouldAdvance) {
            modalTranslateY.value = withTiming(
              -screenHeight,
              { duration: 220, easing: Easing.in(Easing.cubic) },
              (finished) => {
                if (finished) {
                  runOnJS(commitSwipeUpNext)();
                }
              }
            );
          } else {
            modalTranslateY.value = withSpring(0, { damping: 20, stiffness: 260 });
          }
        }),
    [commitSwipeUpNext, modalTranslateY, screenHeight]
  );

  const topSwipeUpGesture = useMemo(() => createSwipeUpGesture(), [createSwipeUpGesture]);
  const bottomSwipeUpGesture = useMemo(() => createSwipeUpGesture(), [createSwipeUpGesture]);

  const modalShellStyle = useAnimatedStyle(() => {
    const progress = interpolate(
      modalTranslateY.value,
      [-screenHeight * 0.65, 0],
      [1, 0],
      Extrapolation.CLAMP
    );
    return {
      transform: [
        { translateY: modalTranslateY.value },
        { scale: interpolate(progress, [0, 1], [1, 0.94]) },
      ],
      opacity: interpolate(progress, [0, 1], [1, 0.45]),
    };
  });

  const swipeChevronStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: swipeHintPulse.value }],
  }));

  const annotatedSegments = useMemo(
    () =>
      result ? buildAnnotatedSegments(result.transcript, result.annotatedSpans) : [],
    [result]
  );

  const modelSegments = useMemo(
    () =>
      result
        ? buildModelAnswerSegments(
            result.ephemeralModelAnswer.fullAnswer,
            result.ephemeralModelAnswer.keyElements
          )
        : [],
    [result]
  );

  const selectedSpan =
    result && selectedSpanIndex !== null
      ? result.annotatedSpans[selectedSpanIndex] ?? null
      : null;

  const selectedKeyElement = useMemo(() => {
    if (!result || !selectedKeyElementId) return null;
    return (
      result.ephemeralModelAnswer.keyElements.find(
        (el) => el.id === selectedKeyElementId
      ) ?? null
    );
  }, [result, selectedKeyElementId]);

  const handleToggleSpeakModel = useCallback(() => {
    if (!result) return;
    haptics.tick();
    if (isSpeakingModel) {
      stopAllTts();
      return;
    }
    setIsSpeakingProbe(false);
    setIsSpeakingModel(true);
    speakText(stripMarkdown(result.ephemeralModelAnswer.fullAnswer), undefined, {
      onDone: () => setIsSpeakingModel(false),
      onStopped: () => setIsSpeakingModel(false),
      onError: () => setIsSpeakingModel(false),
    });
  }, [isSpeakingModel, result, stopAllTts]);

  const handleToggleSpeakProbe = useCallback(() => {
    if (!result?.followUpProbe) return;
    haptics.tick();
    if (isSpeakingProbe) {
      stopAllTts();
      return;
    }
    setIsSpeakingModel(false);
    setIsSpeakingProbe(true);
    speakText(stripMarkdown(result.followUpProbe), undefined, {
      onDone: () => setIsSpeakingProbe(false),
      onStopped: () => setIsSpeakingProbe(false),
      onError: () => setIsSpeakingProbe(false),
    });
  }, [isSpeakingProbe, result?.followUpProbe, stopAllTts]);

  const showKinetic = (isGrading || !minRevealDone) && !error;
  const showResult = Boolean(result) && !showKinetic && !error;
  const rankToken = result ? RANK_COLORS[result.rank] ?? RANK_COLORS.C : RANK_COLORS.A;

  const personalBestGain =
    result &&
    result.isNewBest &&
    result.previousBestScore !== null &&
    result.score > result.previousBestScore
      ? result.score - result.previousBestScore
      : null;

  if (!visible) return null;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (error) {
          onDismissError();
        } else if (result) {
          triggerAnimatedSwipeUp();
        }
      }}
    >
      <GestureHandlerRootView style={styles.flex}>
        <Animated.View
          style={[
            styles.modalRoot,
            { backgroundColor: colors.bg },
            modalShellStyle,
          ]}
        >
          {/* Ambient Top Aura */}
          <LinearGradient
            colors={
              showResult
                ? [
                    `${rankToken.border}24`,
                    isDark ? 'rgba(9, 12, 18, 0.0)' : 'rgba(243, 246, 251, 0.0)',
                  ]
                : ['rgba(6, 229, 195, 0.14)', 'transparent']
            }
            style={styles.ambientTopGlow}
            pointerEvents="none"
          />

          {/* Top Bar (also supports Swipe-Up gesture!) */}
          <GestureDetector gesture={topSwipeUpGesture}>
            <View
              style={[
                styles.topBar,
                {
                  paddingTop: Math.max(insets.top + 8, 22),
                  borderBottomColor: colors.borderSubtle,
                },
              ]}
            >
              <View style={styles.topBarLeft}>
                {card ? (
                  <>
                    <DomainChip domainSlug={card.domainSlug} size="sm" />
                    <LevelPill level={card.level} compact />
                  </>
                ) : null}
              </View>

              {showResult ? (
                <View style={styles.ephemeralHeaderChip}>
                  <LockOpen size={11} color="#FBBF24" />
                  <Text style={styles.ephemeralHeaderText}>EPHEMERAL REVIEW</Text>
                </View>
              ) : null}

              {error || showResult ? (
                <Pressable
                  onPress={() => {
                    if (error) {
                      onDismissError();
                    } else {
                      triggerAnimatedSwipeUp();
                    }
                  }}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={error ? 'Close error' : 'Close score review'}
                  style={[
                    styles.topCloseBtn,
                    { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                  ]}
                >
                  <X size={16} color={colors.textSecondary} />
                </Pressable>
              ) : null}
            </View>
          </GestureDetector>

          {/* Body Content */}
          {error ? (
            <View style={styles.errorStage}>
              <GlassCard elevated accentColor={colors.danger} padding={20} style={styles.errorCard}>
                <View style={styles.errorIconWrap}>
                  <AlertTriangle size={28} color={colors.danger} />
                </View>
                <Text style={[styles.errorTitle, { color: colors.text }]}>
                  Could Not Grade Attempt
                </Text>
                <Text style={[styles.errorMessage, { color: colors.textSecondary }]}>
                  {error}
                </Text>
                <AnimatedButton
                  label="Edit & Retry"
                  variant="primary"
                  size="md"
                  fullWidth
                  onPress={onDismissError}
                />
              </GlassCard>
            </View>
          ) : showKinetic ? (
            <KineticGradingStage card={card} />
          ) : showResult && result ? (
            <>
              <ScrollView
                style={styles.flex}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
              >
                {/* PHASE 2: Dramatic Score Reveal */}
                <Animated.View entering={FadeIn.duration(280)} style={styles.heroSection}>
                  <ScoreOdometerGauge
                    score={result.score}
                    rank={result.rank}
                    previousBestScore={result.previousBestScore}
                    isNewBest={result.isNewBest}
                    size={214}
                    strokeWidth={14}
                    animateOnMount
                  />

                  {/* Dedicated Personal-Best Retry Banner */}
                  {personalBestGain !== null && result.previousBestScore !== null ? (
                    <Animated.View
                      entering={FadeInDown.delay(350).duration(340)}
                      style={styles.newBestBannerWrap}
                    >
                      <LinearGradient
                        colors={['rgba(16, 185, 129, 0.25)', 'rgba(6, 229, 195, 0.14)']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.newBestBanner}
                      >
                        <Award size={16} color="#34D399" />
                        <Text style={styles.newBestBannerText}>
                          {result.previousBestScore}% → {result.score}% · +
                          {personalBestGain} pts NEW BEST!
                        </Text>
                      </LinearGradient>
                    </Animated.View>
                  ) : null}

                  {/* XP + Elo Delta + New Tier Pills */}
                  <Animated.View
                    entering={FadeInDown.delay(220).duration(320)}
                    style={styles.rewardsRow}
                  >
                    <View
                      style={[
                        styles.rewardPill,
                        {
                          backgroundColor: 'rgba(139, 92, 246, 0.16)',
                          borderColor: 'rgba(139, 92, 246, 0.44)',
                        },
                      ]}
                    >
                      <Zap size={13} color="#C4B5FD" />
                      <Text style={[styles.rewardPillText, { color: '#DDD6FE' }]}>
                        +{result.xpEarned} XP
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.rewardPill,
                        {
                          backgroundColor:
                            result.eloDelta >= 0
                              ? 'rgba(16, 185, 129, 0.16)'
                              : 'rgba(244, 63, 94, 0.16)',
                          borderColor:
                            result.eloDelta >= 0
                              ? 'rgba(16, 185, 129, 0.45)'
                              : 'rgba(244, 63, 94, 0.45)',
                        },
                      ]}
                    >
                      {result.eloDelta >= 0 ? (
                        <TrendingUp size={13} color="#34D399" />
                      ) : (
                        <TrendingDown size={13} color="#FB7185" />
                      )}
                      <Text
                        style={[
                          styles.rewardPillText,
                          { color: result.eloDelta >= 0 ? '#34D399' : '#FDA4AF' },
                        ]}
                      >
                        {result.eloDelta >= 0 ? `+${result.eloDelta}` : result.eloDelta}{' '}
                        ELO ({result.newElo})
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.rewardPill,
                        {
                          backgroundColor: 'rgba(251, 191, 36, 0.14)',
                          borderColor: 'rgba(251, 191, 36, 0.42)',
                        },
                      ]}
                    >
                      <Crown size={13} color="#FBBF24" />
                      <Text style={[styles.rewardPillText, { color: '#FDE68A' }]}>
                        {result.newTier}
                      </Text>
                    </View>

                    {result.communicationAssessment ? (
                      <Pressable
                        onPress={() => {
                          haptics.tick();
                          setActiveTab('delivery');
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="Inspect voice articulation and delivery breakdown"
                        style={[
                          styles.rewardPill,
                          {
                            backgroundColor:
                              result.communicationAssessment.overallScore >= 75
                                ? 'rgba(6, 229, 195, 0.14)'
                                : result.communicationAssessment.overallScore >= 55
                                  ? 'rgba(245, 158, 11, 0.14)'
                                  : 'rgba(244, 63, 94, 0.16)',
                            borderColor:
                              result.communicationAssessment.overallScore >= 75
                                ? 'rgba(6, 229, 195, 0.45)'
                                : result.communicationAssessment.overallScore >= 55
                                  ? 'rgba(245, 158, 11, 0.45)'
                                  : 'rgba(244, 63, 94, 0.5)',
                          },
                        ]}
                      >
                        <Volume2
                          size={13}
                          color={
                            result.communicationAssessment.overallScore >= 75
                              ? '#5EEAD4'
                              : result.communicationAssessment.overallScore >= 55
                                ? '#FBBF24'
                                : '#FDA4AF'
                          }
                        />
                        <Text
                          style={[
                            styles.rewardPillText,
                            {
                              color:
                                result.communicationAssessment.overallScore >= 75
                                  ? '#5EEAD4'
                                  : result.communicationAssessment.overallScore >= 55
                                    ? '#FDE68A'
                                    : '#FDA4AF',
                            },
                          ]}
                        >
                          Voice {result.communicationAssessment.overallScore}%
                        </Text>
                      </Pressable>
                    ) : null}
                  </Animated.View>
                </Animated.View>

                {/* Red Flags & Buzzword Traps Section */}
                {result.triggeredRedFlags.length > 0 ? (
                  <View style={styles.sectionBlock}>
                    <View style={styles.sectionTitleRow}>
                      <ShieldAlert size={15} color="#FB7185" />
                      <Text style={[styles.sectionTitle, { color: '#FDA4AF' }]}>
                        Red Flags Triggered ({result.triggeredRedFlags.length})
                      </Text>
                    </View>

                    {result.triggeredRedFlags.map((rf, idx) => (
                      <Animated.View
                        key={`${rf.redFlagId}_${idx}`}
                        entering={FadeInDown.delay(idx * 80).duration(300)}
                        style={styles.redFlagCard}
                      >
                        <View style={styles.redFlagHeader}>
                          <View style={styles.redFlagPill}>
                            <AlertTriangle size={12} color="#FDA4AF" />
                            <Text style={styles.redFlagPillText}>RED FLAG ⚠</Text>
                          </View>
                          <Text style={styles.redFlagPenalty}>
                            {rf.penalty} pts · Cap {rf.hardScoreCap}%
                          </Text>
                        </View>
                        <Text style={styles.redFlagLabel}>{rf.label}</Text>
                        <Text style={styles.redFlagQuote}>
                          "{rf.evidenceQuote}"
                        </Text>
                      </Animated.View>
                    ))}
                  </View>
                ) : null}

                {result.buzzwordTrapsHit.length > 0 ? (
                  <View style={styles.buzzwordCard}>
                    <View style={styles.buzzwordHeader}>
                      <Info size={14} color="#FBBF24" />
                      <Text style={styles.buzzwordTitle}>
                        Unsubstantiated Buzzwords Detected
                      </Text>
                    </View>
                    <View style={styles.buzzwordChipsRow}>
                      {result.buzzwordTrapsHit.map((bw, i) => (
                        <View key={`${bw}_${i}`} style={styles.buzzwordChip}>
                          <Text style={styles.buzzwordChipText}>{bw}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}

                {/* Staggered Rubric Claim Waterfall */}
                <View style={styles.sectionBlock}>
                  <View style={styles.sectionTitleRow}>
                    <Target size={15} color={colors.primary} />
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>
                      Rubric Claim Breakdown
                    </Text>
                    <Text style={[styles.sectionMeta, { color: colors.textMuted }]}>
                      {result.claimGrades.filter((c) => c.verdict === 'EXACT_MATCH').length}/
                      {result.claimGrades.length} verified
                    </Text>
                  </View>

                  <View style={styles.claimsList}>
                    {result.claimGrades.map((claim, idx) => (
                      <ClaimWaterfallItem
                        key={claim.claimId}
                        claim={claim}
                        index={idx}
                      />
                    ))}
                  </View>
                </View>

                {/* PHASE 3: Ephemeral Highlighted Correction Tabs */}
                <View style={styles.sectionBlock}>
                  <View
                    style={[
                      styles.tabBar,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    {(
                      [
                        { id: 'your_answer', label: 'Answer' },
                        { id: 'delivery', label: 'Delivery' },
                        { id: 'model_answer', label: 'Model' },
                        { id: 'to_100', label: 'To 100%' },
                      ] as const
                    ).map((tab) => {
                      const active = activeTab === tab.id;
                      return (
                        <Pressable
                          key={tab.id}
                          onPress={() => {
                            haptics.tick();
                            setActiveTab(tab.id);
                          }}
                          accessibilityRole="tab"
                          accessibilityState={{ selected: active }}
                          style={[
                            styles.tabButton,
                            active && {
                              backgroundColor: colors.surfaceElevated,
                              borderColor:
                                tab.id === 'model_answer'
                                  ? 'rgba(251, 191, 36, 0.55)'
                                  : colors.primary,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.tabLabel,
                              {
                                color: active
                                  ? tab.id === 'model_answer'
                                    ? '#FDE68A'
                                    : colors.primary
                                  : colors.textSecondary,
                              },
                            ]}
                          >
                            {tab.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {/* TAB 1: Your Answer (Inline Annotated Spans + Speaking Telemetry) */}
                  {activeTab === 'your_answer' ? (
                    <Animated.View
                      entering={FadeIn.duration(200)}
                      style={styles.tabPanel}
                    >
                      {/* Speaking Telemetry Strip */}
                      <View
                        style={[
                          styles.telemetryStrip,
                          {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <View style={styles.telemetryItem}>
                          <Gauge size={13} color={colors.primary} />
                          <Text style={[styles.telemetryVal, { color: colors.text }]}>
                            {Math.round(result.speakingTelemetry.wpm)} WPM
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.telemetryDivider,
                            { backgroundColor: colors.border },
                          ]}
                        />
                        <View style={styles.telemetryItem}>
                          <Flame
                            size={13}
                            color={
                              result.speakingTelemetry.fillerRatePct > 6
                                ? colors.warning
                                : colors.success
                            }
                          />
                          <Text style={[styles.telemetryVal, { color: colors.text }]}>
                            {result.speakingTelemetry.fillerRatePct.toFixed(1)}% fillers
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.telemetryDivider,
                            { backgroundColor: colors.border },
                          ]}
                        />
                        <View style={styles.telemetryItem}>
                          <Clock size={13} color={colors.textSecondary} />
                          <Text style={[styles.telemetryVal, { color: colors.text }]}>
                            {Math.round(result.speakingTelemetry.durationSec)}s ·{' '}
                            {result.speakingTelemetry.wordCount}w
                          </Text>
                        </View>
                      </View>

                      <GlassCard padding={15}>
                        <View style={styles.legendRow}>
                          <View style={styles.legendItem}>
                            <View
                              style={[styles.legendDot, { backgroundColor: '#34D399' }]}
                            />
                            <Text style={[styles.legendText, { color: colors.textMuted }]}>
                              Verified Hit
                            </Text>
                          </View>
                          <View style={styles.legendItem}>
                            <View
                              style={[styles.legendDot, { backgroundColor: '#FBBF24' }]}
                            />
                            <Text style={[styles.legendText, { color: colors.textMuted }]}>
                              Vague
                            </Text>
                          </View>
                          <View style={styles.legendItem}>
                            <View
                              style={[styles.legendDot, { backgroundColor: '#FB7185' }]}
                            />
                            <Text style={[styles.legendText, { color: colors.textMuted }]}>
                              Red Flag
                            </Text>
                          </View>
                        </View>

                        <Text style={[styles.annotatedTranscript, { color: colors.text }]}>
                          {annotatedSegments.map((seg, idx) => {
                            if (!seg.span || seg.spanIndex === undefined) {
                              return <Text key={idx}>{seg.text}</Text>;
                            }
                            const spStyle = getSpanStyle(seg.span.status);
                            const isSelected = selectedSpanIndex === seg.spanIndex;
                            return (
                              <Text
                                key={idx}
                                onPress={() => {
                                  haptics.tick();
                                  setSelectedSpanIndex(seg.spanIndex ?? null);
                                }}
                                style={{
                                  backgroundColor: isSelected
                                    ? spStyle.border
                                    : spStyle.bg,
                                  color: isSelected ? '#041216' : spStyle.color,
                                  fontWeight: '700',
                                  textDecorationLine: 'underline',
                                }}
                              >
                                {seg.text}
                              </Text>
                            );
                          })}
                        </Text>

                        {result.annotatedSpans.length > 0 ? (
                          <Text style={[styles.tapHintText, { color: colors.textMuted }]}>
                            Tap any highlighted phrase above to inspect rubric feedback
                          </Text>
                        ) : null}
                      </GlassCard>

                      {/* Active Span Feedback Tooltip Card */}
                      {selectedSpan ? (
                        <Animated.View
                          entering={FadeInDown.duration(180)}
                          style={[
                            styles.tooltipCard,
                            {
                              backgroundColor: getSpanStyle(selectedSpan.status).bg,
                              borderColor: getSpanStyle(selectedSpan.status).border,
                            },
                          ]}
                        >
                          <View style={styles.tooltipHeader}>
                            <Text
                              style={[
                                styles.tooltipBadge,
                                { color: getSpanStyle(selectedSpan.status).color },
                              ]}
                            >
                              {getSpanStyle(selectedSpan.status).label}
                            </Text>
                            <Pressable
                              onPress={() => setSelectedSpanIndex(null)}
                              hitSlop={8}
                            >
                              <X size={14} color={colors.textSecondary} />
                            </Pressable>
                          </View>
                          <Text style={[styles.tooltipQuote, { color: colors.text }]}>
                            "{selectedSpan.text}"
                          </Text>
                          <Text
                            style={[styles.tooltipNote, { color: colors.textSecondary }]}
                          >
                            {selectedSpan.note}
                          </Text>
                        </Animated.View>
                      ) : null}
                    </Animated.View>
                  ) : null}

                  {/* TAB 2: Voice Articulation & Executive Communication Delivery */}
                  {activeTab === 'delivery' ? (
                    <Animated.View
                      entering={FadeIn.duration(200)}
                      style={styles.tabPanel}
                    >
                      {result.communicationAssessment ? (
                        (() => {
                          const comm = result.communicationAssessment;
                          const dimRows = [
                            { label: 'Articulation & Enunciation', val: comm.articulationScore },
                            { label: 'Clarity & Structure', val: comm.clarityAndStructureScore },
                            { label: 'Fluency (Fillers & Flow)', val: comm.fluencyScore },
                            { label: 'Grammar & Style', val: comm.grammarAndStyleScore },
                            { label: 'Executive Confidence', val: comm.confidenceScore },
                          ];
                          const barColor = (score: number) =>
                            score >= 82 ? '#34D399' : score >= 65 ? '#38BDF8' : score >= 50 ? '#FBBF24' : '#FB7185';

                          return (
                            <>
                              <GlassCard padding={15}>
                                <View style={styles.commHeaderRow}>
                                  <View style={{ flex: 1 }}>
                                    <Text style={[styles.summaryKicker, { color: colors.primary }]}>
                                      VOICE & ARTICULATION SCORE
                                    </Text>
                                    <Text style={[styles.commSubtitle, { color: colors.textSecondary }]}>
                                      Articulation, grammar, hesitations, fillers & cadence
                                    </Text>
                                  </View>
                                  <View
                                    style={[
                                      styles.commScorePill,
                                      {
                                        backgroundColor: `${barColor(comm.overallScore)}20`,
                                        borderColor: `${barColor(comm.overallScore)}66`,
                                      },
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.commScoreNum,
                                        { color: barColor(comm.overallScore) },
                                      ]}
                                    >
                                      {comm.overallScore}
                                    </Text>
                                    <Text
                                      style={[
                                        styles.commScoreGrade,
                                        { color: barColor(comm.overallScore) },
                                      ]}
                                    >
                                      {comm.grade}
                                    </Text>
                                  </View>
                                </View>

                                {comm.clarityPenaltyApplied > 0 ? (
                                  <View style={styles.commPenaltyBanner}>
                                    <AlertTriangle size={13} color="#FDA4AF" />
                                    <Text style={styles.commPenaltyText}>
                                      −{comm.clarityPenaltyApplied} pt clarity penalty applied due to severe delivery/articulation breakdown.
                                    </Text>
                                  </View>
                                ) : null}

                                {/* 5 Dimension Bars */}
                                <View style={styles.commBarsList}>
                                  {dimRows.map((row) => {
                                    const col = barColor(row.val);
                                    return (
                                      <View key={row.label} style={styles.commBarRow}>
                                        <View style={styles.commBarLabelRow}>
                                          <Text style={[styles.commBarLabel, { color: colors.text }]}>
                                            {row.label}
                                          </Text>
                                          <Text style={[styles.commBarVal, { color: col }]}>
                                            {row.val}%
                                          </Text>
                                        </View>
                                        <View
                                          style={[
                                            styles.commBarTrack,
                                            { backgroundColor: colors.surfaceMuted },
                                          ]}
                                        >
                                          <View
                                            style={[
                                              styles.commBarFill,
                                              { width: `${row.val}%`, backgroundColor: col },
                                            ]}
                                          />
                                        </View>
                                      </View>
                                    );
                                  })}
                                </View>

                                {/* 4 Objective Telemetry Tiles */}
                                <View style={styles.commStatGrid}>
                                  <View style={[styles.commStatTile, { backgroundColor: colors.surfaceMuted, borderColor: colors.borderSubtle }]}>
                                    <Text style={[styles.commStatLbl, { color: colors.textMuted }]}>PACE</Text>
                                    <Text style={[styles.commStatNum, { color: colors.text }]}>
                                      {Math.round(result.speakingTelemetry.wpm)} WPM
                                    </Text>
                                    <Text style={[styles.commStatSub, { color: comm.paceBand === 'optimal' ? '#34D399' : '#FBBF24' }]}>
                                      {comm.paceBand.toUpperCase()}
                                    </Text>
                                  </View>
                                  <View style={[styles.commStatTile, { backgroundColor: colors.surfaceMuted, borderColor: colors.borderSubtle }]}>
                                    <Text style={[styles.commStatLbl, { color: colors.textMuted }]}>FILLERS</Text>
                                    <Text style={[styles.commStatNum, { color: colors.text }]}>
                                      {result.speakingTelemetry.fillerCount} ({result.speakingTelemetry.fillerRatePct.toFixed(1)}%)
                                    </Text>
                                    <Text style={[styles.commStatSub, { color: result.speakingTelemetry.fillerRatePct <= 3 ? '#34D399' : '#FBBF24' }]}>
                                      {result.speakingTelemetry.fillerRatePct <= 3 ? 'CLEAN' : 'TRIM'}
                                    </Text>
                                  </View>
                                  <View style={[styles.commStatTile, { backgroundColor: colors.surfaceMuted, borderColor: colors.borderSubtle }]}>
                                    <Text style={[styles.commStatLbl, { color: colors.textMuted }]}>HESITATIONS</Text>
                                    <Text style={[styles.commStatNum, { color: colors.text }]}>
                                      {comm.hesitationCount}
                                    </Text>
                                    <Text style={[styles.commStatSub, { color: comm.hesitationCount === 0 ? '#34D399' : '#FBBF24' }]}>
                                      {comm.hesitationCount === 0 ? 'STEADY' : 'RESTARTS'}
                                    </Text>
                                  </View>
                                  <View style={[styles.commStatTile, { backgroundColor: colors.surfaceMuted, borderColor: colors.borderSubtle }]}>
                                    <Text style={[styles.commStatLbl, { color: colors.textMuted }]}>HEDGES</Text>
                                    <Text style={[styles.commStatNum, { color: colors.text }]}>
                                      {comm.hedgeCount}
                                    </Text>
                                    <Text style={[styles.commStatSub, { color: comm.hedgeCount === 0 ? '#34D399' : '#FBBF24' }]}>
                                      {comm.hedgeCount === 0 ? 'DECISIVE' : 'SOFTENED'}
                                    </Text>
                                  </View>
                                </View>
                              </GlassCard>

                              {/* Suspected Articulation / Pronunciation Slips inferred from STT */}
                              {comm.suspectedArticulationSlips.length > 0 ? (
                                <GlassCard padding={14} accentColor="#F59E0B">
                                  <Text style={[styles.summaryKicker, { color: '#FBBF24' }]}>
                                    SUSPECTED ARTICULATION SLIPS (STT INFERRED)
                                  </Text>
                                  <View style={styles.commTipsList}>
                                    {comm.suspectedArticulationSlips.map((slip, idx) => (
                                      <View key={`${slip.heard}_${idx}`} style={styles.slipRow}>
                                        <View style={styles.slipPillRow}>
                                          <Text style={styles.slipHeard}>"{slip.heard}"</Text>
                                          <Text style={styles.slipArrow}>→</Text>
                                          <Text style={styles.slipIntended}>{slip.likelyIntended}</Text>
                                        </View>
                                        <Text style={[styles.slipNote, { color: colors.textSecondary }]}>
                                          {slip.note}
                                        </Text>
                                      </View>
                                    ))}
                                  </View>
                                </GlassCard>
                              ) : null}

                              {/* Detected Fillers / Hedges Chips */}
                              {comm.detectedFillers.length > 0 || comm.detectedHedges.length > 0 ? (
                                <GlassCard padding={14}>
                                  <Text style={[styles.summaryKicker, { color: colors.textMuted }]}>
                                    VERBAL CRUTCHES DETECTED
                                  </Text>
                                  <View style={styles.buzzwordChipsRow}>
                                    {comm.detectedFillers.map((f, i) => (
                                      <View key={`f_${i}`} style={styles.buzzwordChip}>
                                        <Text style={styles.buzzwordChipText}>filler: {f}</Text>
                                      </View>
                                    ))}
                                    {comm.detectedHedges.map((h, i) => (
                                      <View
                                        key={`h_${i}`}
                                        style={[
                                          styles.buzzwordChip,
                                          { backgroundColor: 'rgba(139, 92, 246, 0.18)' },
                                        ]}
                                      >
                                        <Text style={[styles.buzzwordChipText, { color: '#DDD6FE' }]}>
                                          hedge: {h}
                                        </Text>
                                      </View>
                                    ))}
                                  </View>
                                </GlassCard>
                              ) : null}

                              {/* Actionable Voice Coaching Tips & Strengths */}
                              {comm.coachingTips.length > 0 || comm.strengths.length > 0 ? (
                                <GlassCard padding={15}>
                                  <Text style={[styles.summaryKicker, { color: colors.primary }]}>
                                    COMMUNICATION COACHING
                                  </Text>
                                  <View style={styles.commTipsList}>
                                    {comm.strengths.map((st, idx) => (
                                      <View key={`st_${idx}`} style={styles.commTipRow}>
                                        <CheckCircle2 size={14} color="#34D399" />
                                        <Text style={[styles.commTipText, { color: colors.text }]}>
                                          {st}
                                        </Text>
                                      </View>
                                    ))}
                                    {comm.coachingTips.map((tip, idx) => (
                                      <View key={`tip_${idx}`} style={styles.commTipRow}>
                                        <Sparkles size={14} color="#FBBF24" />
                                        <Text style={[styles.commTipText, { color: colors.text }]}>
                                          {tip}
                                        </Text>
                                      </View>
                                    ))}
                                  </View>
                                </GlassCard>
                              ) : null}
                            </>
                          );
                        })()
                      ) : (
                        <GlassCard padding={15}>
                          <Text style={[styles.commSubtitle, { color: colors.textSecondary }]}>
                            Speak your answer to receive full articulation, grammar, hesitation, and fluency coaching.
                          </Text>
                        </GlassCard>
                      )}
                    </Animated.View>
                  ) : null}

                  {/* TAB 3: Model Answer (Ephemeral Unlock + Interactive Key Element Chips + TTS) */}
                  {activeTab === 'model_answer' ? (
                    <Animated.View
                      entering={FadeIn.duration(200)}
                      style={styles.tabPanel}
                    >
                      {/* Ephemeral Unlock Notice Banner */}
                      <View style={styles.ephemeralBanner}>
                        <View style={styles.ephemeralBannerTop}>
                          <View style={styles.ephemeralPill}>
                            <LockOpen size={12} color="#FBBF24" />
                            <Text style={styles.ephemeralPillText}>
                              Ephemeral Unlock: locks when you swipe up
                            </Text>
                          </View>

                          <Pressable
                            onPress={handleToggleSpeakModel}
                            accessibilityRole="button"
                            accessibilityLabel={
                              isSpeakingModel
                                ? 'Stop reading model answer'
                                : 'Listen to model answer'
                            }
                            style={[
                              styles.listenBtn,
                              {
                                backgroundColor: isSpeakingModel
                                  ? 'rgba(6, 229, 195, 0.22)'
                                  : colors.surfaceElevated,
                                borderColor: isSpeakingModel
                                  ? colors.primary
                                  : colors.border,
                              },
                            ]}
                          >
                            {isSpeakingModel ? (
                              <VolumeX size={14} color={colors.primary} />
                            ) : (
                              <Volume2 size={14} color={colors.primary} />
                            )}
                            <Text
                              style={[styles.listenBtnText, { color: colors.primary }]}
                            >
                              {isSpeakingModel ? 'Stop' : 'Listen'}
                            </Text>
                          </Pressable>
                        </View>
                        <Text style={styles.ephemeralNoticeSub}>
                          {result.ephemeralLockNotice}
                        </Text>
                      </View>

                      {/* Summary Callout */}
                      <GlassCard
                        elevated
                        accentColor={colors.primary}
                        padding={14}
                      >
                        <Text style={[styles.summaryKicker, { color: colors.primary }]}>
                          KEY TAKEAWAY
                        </Text>
                        <RichText style={[styles.summaryText, { color: colors.text }]}>
                          {result.ephemeralModelAnswer.summary}
                        </RichText>
                      </GlassCard>

                      {/* Full Gold-Standard Answer with Inline Highlighted Key Elements */}
                      <GlassCard padding={15}>
                        <Text style={[styles.modelAnswerBody, { color: colors.text }]}>
                          {modelSegments.map((seg, idx) => {
                            if (!seg.element) {
                              return (
                                <React.Fragment key={idx}>
                                  {renderInlineMarkdownNodes(seg.text, {
                                    isDark,
                                    boldColor: colors.text,
                                    keyPrefix: `ma-${idx}`,
                                  })}
                                </React.Fragment>
                              );
                            }
                            const catStyle =
                              KEY_ELEMENT_STYLES[seg.element.category] ??
                              KEY_ELEMENT_STYLES.concept;
                            const isSelected =
                              selectedKeyElementId === seg.element.id;
                            return (
                              <Text
                                key={idx}
                                onPress={() => {
                                  haptics.tick();
                                  setSelectedKeyElementId(seg.element!.id);
                                }}
                                style={{
                                  backgroundColor: isSelected
                                    ? catStyle.color
                                    : catStyle.bg,
                                  color: isSelected ? '#041216' : catStyle.color,
                                  fontWeight: '700',
                                }}
                              >
                                {stripMarkdown(seg.text)}
                              </Text>
                            );
                          })}
                        </Text>
                      </GlassCard>

                      {/* Interactive Key Elements Colored Chips */}
                      <View style={styles.keyChipsWrap}>
                        <Text style={[styles.keyChipsKicker, { color: colors.textMuted }]}>
                          KEY CONCEPTS · TAP TO EXPLAIN
                        </Text>
                        <View style={styles.keyChipsGrid}>
                          {result.ephemeralModelAnswer.keyElements.map((el) => {
                            const catStyle =
                              KEY_ELEMENT_STYLES[el.category] ??
                              KEY_ELEMENT_STYLES.concept;
                            const isSelected = selectedKeyElementId === el.id;
                            return (
                              <Pressable
                                key={el.id}
                                onPress={() => {
                                  haptics.tick();
                                  setSelectedKeyElementId(el.id);
                                }}
                                accessibilityRole="button"
                                style={[
                                  styles.keyElementChip,
                                  {
                                    backgroundColor: isSelected
                                      ? catStyle.color
                                      : catStyle.bg,
                                    borderColor: catStyle.border,
                                  },
                                ]}
                              >
                                <View
                                  style={[
                                    styles.keyChipDot,
                                    {
                                      backgroundColor: isSelected
                                        ? '#041216'
                                        : catStyle.color,
                                    },
                                  ]}
                                />
                                <Text
                                  style={[
                                    styles.keyChipText,
                                    {
                                      color: isSelected ? '#041216' : catStyle.color,
                                    },
                                  ]}
                                >
                                  {el.phrase}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>

                      {/* Selected Key Element Explanation Card */}
                      {selectedKeyElement ? (
                        <Animated.View
                          entering={FadeInDown.duration(180)}
                          style={[
                            styles.tooltipCard,
                            {
                              backgroundColor:
                                KEY_ELEMENT_STYLES[selectedKeyElement.category].bg,
                              borderColor:
                                KEY_ELEMENT_STYLES[selectedKeyElement.category].border,
                            },
                          ]}
                        >
                          <View style={styles.tooltipHeader}>
                            <Text
                              style={[
                                styles.tooltipBadge,
                                {
                                  color:
                                    KEY_ELEMENT_STYLES[selectedKeyElement.category]
                                      .color,
                                },
                              ]}
                            >
                              {KEY_ELEMENT_STYLES[selectedKeyElement.category].label}
                            </Text>
                          </View>
                          <Text style={[styles.tooltipQuote, { color: colors.text }]}>
                            {stripMarkdown(selectedKeyElement.phrase)}
                          </Text>
                          <RichText
                            style={[styles.tooltipNote, { color: colors.textSecondary }]}
                          >
                            {selectedKeyElement.explanation}
                          </RichText>
                        </Animated.View>
                      ) : null}
                    </Animated.View>
                  ) : null}

                  {/* TAB 3: To 100% (Numbered Gap Checklist + Bar-Raiser Follow-Up Probe) */}
                  {activeTab === 'to_100' ? (
                    <Animated.View
                      entering={FadeIn.duration(200)}
                      style={styles.tabPanel}
                    >
                      <GlassCard padding={15}>
                        <Text style={[styles.summaryKicker, { color: colors.primary }]}>
                          HOW TO REACH 100%
                        </Text>

                        {result.deltaTo100.length > 0 ? (
                          <View style={styles.deltaList}>
                            {result.deltaTo100.map((gap, idx) => (
                              <View key={idx} style={styles.deltaRow}>
                                <View
                                  style={[
                                    styles.deltaNumberBadge,
                                    {
                                      backgroundColor: `${colors.primary}20`,
                                      borderColor: `${colors.primary}55`,
                                    },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.deltaNumberText,
                                      { color: colors.primary },
                                    ]}
                                  >
                                    {String(idx + 1).padStart(2, '0')}
                                  </Text>
                                </View>
                                <RichText style={[styles.deltaItemText, { color: colors.text }]}>
                                  {gap}
                                </RichText>
                              </View>
                            ))}
                          </View>
                        ) : (
                          <View style={styles.perfectRow}>
                            <CheckCircle2 size={20} color="#34D399" />
                            <Text style={[styles.perfectText, { color: colors.text }]}>
                              Every rubric claim satisfied at Principal specificity!
                            </Text>
                          </View>
                        )}
                      </GlassCard>

                      {/* Optional Bar-Raiser Follow-Up Probe */}
                      {result.followUpProbe ? (
                        <GlassCard
                          elevated
                          accentColor={colors.accent}
                          padding={15}
                        >
                          <View style={styles.probeHeader}>
                            <View style={styles.probeBadge}>
                              <MessageSquareText size={13} color="#C4B5FD" />
                              <Text style={styles.probeBadgeText}>
                                FOLLOW-UP QUESTION
                              </Text>
                            </View>
                            <Pressable
                              onPress={handleToggleSpeakProbe}
                              hitSlop={8}
                              style={styles.probeListenBtn}
                            >
                              {isSpeakingProbe ? (
                                <VolumeX size={14} color="#C4B5FD" />
                              ) : (
                                <Volume2 size={14} color="#C4B5FD" />
                              )}
                            </Pressable>
                          </View>
                          <RichText style={[styles.probePrompt, { color: colors.text }]}>
                            {result.followUpProbe}
                          </RichText>
                        </GlassCard>
                      ) : null}
                    </Animated.View>
                  ) : null}
                </View>
              </ScrollView>

              {/* Sticky Swipe-Up Action Dock */}
              <GestureDetector gesture={bottomSwipeUpGesture}>
                <View
                  style={[
                    styles.bottomDock,
                    {
                      backgroundColor: isDark
                        ? 'rgba(13, 17, 26, 0.96)'
                        : 'rgba(255, 255, 255, 0.96)',
                      borderTopColor: colors.border,
                      paddingBottom: Math.max(insets.bottom + 10, 18),
                    },
                  ]}
                >
                  {/* Visual Swipe-Up Drag Pill */}
                  <View style={styles.swipeUpCueRow}>
                    <Animated.View style={swipeChevronStyle}>
                      <ChevronUp size={15} color={colors.primary} />
                    </Animated.View>
                    <Text style={[styles.swipeUpCueText, { color: colors.textMuted }]}>
                      Swipe up anywhere below to lock model answer & continue
                    </Text>
                  </View>

                  {onGoToLesson ? (
                    <Pressable
                      onPress={handleGoToLessonPress}
                      accessibilityRole="button"
                      accessibilityLabel={
                        effectiveLessonTitle
                          ? `Go to lesson: ${effectiveLessonTitle}`
                          : 'Go to lesson'
                      }
                      style={({ pressed }) => [
                        styles.lessonActionPill,
                        {
                          backgroundColor: isDark
                            ? 'rgba(139, 92, 246, 0.14)'
                            : 'rgba(124, 58, 237, 0.08)',
                          borderColor: isDark
                            ? 'rgba(167, 139, 250, 0.46)'
                            : 'rgba(124, 58, 237, 0.34)',
                        },
                        pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] },
                      ]}
                    >
                      <View
                        style={[
                          styles.lessonActionIconWrap,
                          {
                            backgroundColor: isDark
                              ? 'rgba(139, 92, 246, 0.24)'
                              : 'rgba(124, 58, 237, 0.14)',
                          },
                        ]}
                      >
                        <BookOpen
                          size={15}
                          color={isDark ? '#C4B5FD' : '#6D28D9'}
                          strokeWidth={2.4}
                        />
                      </View>
                      <View style={styles.lessonActionCopy}>
                        <Text
                          style={[
                            styles.lessonActionLabel,
                            { color: isDark ? '#EDE9FE' : '#4C1D95' },
                          ]}
                        >
                          Go to Lesson
                        </Text>
                        <Text
                          style={[
                            styles.lessonActionSub,
                            { color: isDark ? '#C4B5FD' : '#6D28D9' },
                          ]}
                          numberOfLines={1}
                        >
                          {effectiveLessonTitle
                            ? `Study Lesson: ${effectiveLessonTitle}`
                            : 'Review targeted illustrated cheatsheet'}
                        </Text>
                      </View>
                      <ArrowRight
                        size={15}
                        color={isDark ? '#C4B5FD' : '#6D28D9'}
                        strokeWidth={2.4}
                      />
                    </Pressable>
                  ) : null}

                  <View style={styles.dockButtonsRow}>
                    <AnimatedButton
                      label="Re-Answer"
                      variant="secondary"
                      size="md"
                      icon={<RotateCcw size={15} color={colors.text} />}
                      onPress={handleReAnswerPress}
                      style={styles.reAnswerActionBtn}
                    />
                    <AnimatedButton
                      label={
                        hasNextQuestion
                          ? 'Next Question'
                          : 'Finish Session'
                      }
                      variant="primary"
                      size="md"
                      icon={
                        <ChevronUp
                          size={17}
                          color={colors.onPrimary}
                          strokeWidth={2.6}
                        />
                      }
                      onPress={triggerAnimatedSwipeUp}
                      style={styles.nextActionBtn}
                    />
                  </View>
                </View>
              </GestureDetector>
            </>
          ) : null}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  modalRoot: {
    flex: 1,
  },
  ambientTopGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 260,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ephemeralHeaderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
  },
  ephemeralHeaderText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: '#FCD34D',
  },
  topCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  /* Kinetic Stage */
  kineticWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    gap: 14,
  },
  orbitalStage: {
    width: 210,
    height: 210,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  orbitRingOuter: {
    position: 'absolute',
    width: 172,
    height: 172,
    borderRadius: 86,
    borderWidth: 2.5,
    borderTopColor: '#06E5C3',
    borderRightColor: 'rgba(6, 229, 195, 0.25)',
    borderBottomColor: 'transparent',
    borderLeftColor: 'rgba(139, 92, 246, 0.35)',
  },
  orbitRingInner: {
    position: 'absolute',
    width: 126,
    height: 126,
    borderRadius: 63,
    borderWidth: 2.5,
    borderTopColor: 'transparent',
    borderRightColor: '#8B5CF6',
    borderBottomColor: '#06E5C3',
    borderLeftColor: 'transparent',
  },
  orbitCore: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: '#06E5C3',
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#06E5C3',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.55,
        shadowRadius: 18,
      },
      android: { elevation: 10 },
      default: {},
    }),
  },
  orbitCoreGrad: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kineticTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  kineticStep: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  kineticMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  /* Error State */
  errorStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  errorCard: {
    width: '100%',
    maxWidth: 400,
    gap: 12,
  },
  errorIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: 'rgba(244, 63, 94, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 4,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  errorMessage: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 8,
  },
  /* Scroll Content */
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: 28,
    gap: SPACING.lg,
  },
  heroSection: {
    alignItems: 'center',
    gap: 12,
  },
  newBestBannerWrap: {
    width: '100%',
  },
  newBestBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.48)',
  },
  newBestBannerText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#6EE7B7',
    letterSpacing: 0.3,
    fontVariant: ['tabular-nums'],
  },
  rewardsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  rewardPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  rewardPillText: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  /* Sections */
  sectionBlock: {
    gap: 10,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    flex: 1,
  },
  sectionMeta: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  /* Red Flag Card */
  redFlagCard: {
    backgroundColor: 'rgba(244, 63, 94, 0.12)',
    borderColor: 'rgba(244, 63, 94, 0.48)',
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 13,
    gap: 6,
  },
  redFlagHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  redFlagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(244, 63, 94, 0.24)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  redFlagPillText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#FDA4AF',
    letterSpacing: 0.6,
  },
  redFlagPenalty: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FB7185',
    fontVariant: ['tabular-nums'],
  },
  redFlagLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFE4E6',
  },
  redFlagQuote: {
    fontSize: 12,
    fontStyle: 'italic',
    color: '#FDA4AF',
  },
  /* Buzzword Card */
  buzzwordCard: {
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
    gap: 8,
  },
  buzzwordHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  buzzwordTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FCD34D',
  },
  buzzwordChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  buzzwordChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
  },
  buzzwordChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FDE68A',
  },
  /* Claims Waterfall */
  claimsList: {
    gap: 9,
  },
  claimCard: {
    borderWidth: 1,
    borderLeftWidth: 3.5,
    borderRadius: RADII.md,
    padding: 13,
    gap: 7,
  },
  claimTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  verdictBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  verdictSymbol: {
    fontSize: 11,
    fontWeight: '900',
  },
  verdictLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  claimRightBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  kindBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  kindBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  claimPoints: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  claimLabel: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
  },
  evidenceBox: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  evidenceText: {
    fontSize: 12,
    fontStyle: 'italic',
    lineHeight: 17,
  },
  claimFeedback: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  /* Phase 3 Tabs */
  tabBar: {
    flexDirection: 'row',
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  tabPanel: {
    gap: 10,
  },
  /* Tab 1: Your Answer */
  telemetryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  telemetryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  telemetryVal: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  telemetryDivider: {
    width: 1,
    height: 16,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  legendText: {
    fontSize: 11,
    fontWeight: '600',
  },
  annotatedTranscript: {
    fontSize: 14.5,
    lineHeight: 24,
  },
  tapHintText: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 10,
  },
  /* Delivery & Articulation Scorecard */
  commHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  commSubtitle: {
    fontSize: 11.5,
    marginTop: 2,
  },
  commScorePill: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  commScoreNum: {
    fontSize: 18,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  commScoreGrade: {
    fontSize: 12,
    fontWeight: '800',
  },
  commPenaltyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.sm,
    backgroundColor: 'rgba(244, 63, 94, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.35)',
    marginBottom: 12,
  },
  commPenaltyText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
    color: '#FECDD3',
    lineHeight: 16,
  },
  commBarsList: {
    gap: 9,
    marginBottom: 14,
  },
  commBarRow: {
    gap: 4,
  },
  commBarLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  commBarLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  commBarVal: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  commBarTrack: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  commBarFill: {
    height: '100%',
    borderRadius: 999,
  },
  commStatGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  commStatTile: {
    width: '48%',
    flexGrow: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.sm,
    borderWidth: 1,
    gap: 2,
  },
  commStatLbl: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  commStatNum: {
    fontSize: 13.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  commStatSub: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  commTipsList: {
    gap: 9,
    marginTop: 6,
  },
  commTipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  commTipText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
  },
  slipRow: {
    gap: 4,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(245, 158, 11, 0.22)',
  },
  slipPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  slipHeard: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FDA4AF',
  },
  slipArrow: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '700',
  },
  slipIntended: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#5EEAD4',
  },
  slipNote: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  tooltipCard: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 13,
    gap: 5,
  },
  tooltipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tooltipBadge: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  tooltipQuote: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  tooltipNote: {
    fontSize: 13,
    lineHeight: 19,
  },
  /* Tab 2: Model Answer */
  ephemeralBanner: {
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderColor: 'rgba(245, 158, 11, 0.38)',
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
    gap: 7,
  },
  ephemeralBannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  ephemeralPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  ephemeralPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FCD34D',
    flexShrink: 1,
  },
  ephemeralNoticeSub: {
    fontSize: 11.5,
    lineHeight: 16,
    color: '#FDE68A',
    opacity: 0.85,
  },
  listenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  listenBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  summaryKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    marginBottom: 6,
  },
  summaryText: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: '600',
  },
  modelAnswerBody: {
    fontSize: 14.5,
    lineHeight: 24,
  },
  keyChipsWrap: {
    gap: 8,
  },
  keyChipsKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  keyChipsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  keyElementChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  keyChipDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
  },
  keyChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  /* Tab 3: To 100% */
  deltaList: {
    gap: 10,
    marginTop: 4,
  },
  deltaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  deltaNumberBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  deltaNumberText: {
    fontSize: 11,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  deltaItemText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: '500',
  },
  perfectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  perfectText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  probeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  probeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  probeBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#C4B5FD',
  },
  probeListenBtn: {
    padding: 6,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(139, 92, 246, 0.16)',
  },
  probePrompt: {
    fontSize: 14,
    lineHeight: 21,
    fontStyle: 'italic',
  },
  /* Sticky Bottom Dock */
  bottomDock: {
    borderTopWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingTop: 10,
    gap: 10,
  },
  swipeUpCueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  swipeUpCueText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  lessonActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  lessonActionIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lessonActionCopy: {
    flex: 1,
    gap: 1,
  },
  lessonActionLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.1,
  },
  lessonActionSub: {
    fontSize: 11,
    fontWeight: '600',
  },
  dockButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  reAnswerActionBtn: {
    flex: 0.9,
  },
  nextActionBtn: {
    flex: 1.55,
  },
});
