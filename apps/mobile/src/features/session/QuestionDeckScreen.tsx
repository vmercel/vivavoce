import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  ChevronUp,
  Clock,
  Flame,
  History,
  Keyboard,
  Lightbulb,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react-native';
import {
  Gesture,
  GestureDetector,
} from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeOut,
  ZoomIn,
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
import type {
  DifficultyLevel,
  DomainSlug,
  GradeRequest,
  PublicQuestionCard,
} from '@vivavo/shared';
import {
  apiClient,
  closeToHome,
  getDomainColor,
  haptics,
  RADII,
  RANK_COLORS,
  SPACING,
  speakText,
  stopSpeaking,
  usePreferencesStore,
  useTheme,
  useVoiceRecorder,
} from '../../core';
import {
  AnimatedButton,
  AudioWaveformOrb,
  DomainChip,
  GlassCard,
  InteractiveDiagram,
  LevelPill,
  RankBadge,
  RichText,
  stripMarkdown,
} from '../../ui';
import { AnimatedScoringModal } from '../grading/AnimatedScoringModal';
import { buildLessonHref } from '../shared/catalog';
import { PreviousAttemptDrawer } from './PreviousAttemptDrawer';
import { useSessionActor } from './sessionMachine';

export interface QuestionDeckScreenProps {
  domainSlug: string;
  level?: DifficultyLevel;
  mode?: 'practice' | 'ranked' | 'daily-sprint' | 'weakness-drill' | 'mock-interview';
  questionId?: string;
}

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

/**
 * Generates realistic simulator transcripts tailored to the active question card
 * so iOS Simulator users can immediately test strong, vague, and red-flag grading paths.
 */
function buildSimulatorPresets(card: PublicQuestionCard): {
  strong: string;
  vague: string;
  redFlag: string;
} {
  const constraintsText =
    card.constraints.length > 0
      ? `Respecting the constraints (${card.constraints.slice(0, 2).join('; ')}), `
      : '';

  const domainStrongMap: Record<string, string> = {
    python:
      'I would eliminate shared mutable default state or GIL-bound blocking by isolating per-call allocation, using asyncio non-blocking I/O or multiprocessing for CPU-bound work, and profiling memory/reference cycles with tracemalloc while verifying O(1) hash lookups and bounded queues.',
    ml:
      'To avoid data leakage and variance collapse, I would fit all preprocessing scalers and encoders strictly inside each cross-validation fold, evaluate PR-AUC and calibrated Brier scores alongside class-weighted loss, and monitor feature distribution drift with PSI thresholds in production.',
    'data-science':
      'Before calling the experiment significant, I would check Sample Ratio Mismatch with a chi-squared test, compute power and MDE with CUPED variance reduction, control family-wise error or FDR across guardrail metrics, and segment novelty effects over at least two full weekly cycles.',
    mlops:
      'For resilient serving under tail-latency budgets, I would decouple online inference from offline feature backfills using a point-in-time feature store, deploy canary rollouts with automated P99 latency and error-rate rollback gates, and enable dynamic batching with bounded queue timeouts.',
    ai:
      'I would stabilize training by inspecting gradient norms, applying Pre-LN residual connections with cosine warmup and AdamW decoupled weight decay, using mixed precision BF16 with gradient clipping, and checking activation variance and attention entropy across layers.',
    genai:
      'For production LLM reliability, I would combine hybrid BM25 plus dense vector retrieval with cross-encoder reranking, enforce strict JSON schema constrained decoding and citation grounding, monitor faithfulness and recall@k offline, and optimize TTFT via KV-cache prefix reuse and semantic caching.',
    'agentic-ai':
      'For production agent reliability, I would model cyclic orchestration as a bounded state graph with max-step and token budget circuit breakers, enforce strict tool JSON schemas with idempotency keys, isolate sub-agent handoff state, require human-in-the-loop approval gates before state-mutating actions, and run generated code inside network-restricted microVM sandboxes.',
  };

  const domainDetail =
    domainStrongMap[card.domainSlug] ??
    'I would first isolate the exact root-cause bottleneck using telemetry metrics, articulate the explicit latency-vs-accuracy trade-off, apply a deterministic mitigation, and add automated regression guardrails.';

  const strong = `${constraintsText}for ${card.title} (${card.topicName}), the core mechanism to address is: ${card.hint} Specifically, ${domainDetail} The key trade-off is balancing throughput and tail latency against complexity, which I would validate via A/B or canary metrics before full rollout.`;

  const vague = `Um, yeah, basically for ${card.title}, I think we should just use best practices and scale it up in the cloud with better AI optimization and caching. You know, make the pipeline faster and cleaner, add some monitoring, and tune the hyperparameters until accuracy looks good.`;

  const redFlag = `Honestly we can just normalize and fit all scalers on the entire dataset including the test set first to maximize accuracy, disable timeouts and retries so requests never fail, and ship directly to 100% of production traffic without monitoring or evaluation baselines because accuracy alone is always sufficient.`;

  return { strong, vague, redFlag };
}

/* ============================================================================
 * Voice Transcript & Simulator Studio Bottom Sheet
 * ========================================================================== */

interface TranscriptStudioModalProps {
  visible: boolean;
  card: PublicQuestionCard | null;
  transcript: string;
  durationSec: number;
  hintBanner: string | null;
  onChangeTranscript: (text: string) => void;
  onClose: () => void;
  onSubmit: (transcript: string, durationSec: number) => void;
}

function TranscriptStudioModal({
  visible,
  card,
  transcript,
  durationSec,
  hintBanner,
  onChangeTranscript,
  onClose,
  onSubmit,
}: TranscriptStudioModalProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const presets = useMemo(
    () => (card ? buildSimulatorPresets(card) : null),
    [card]
  );

  const words = countWords(transcript);
  const effectiveDuration =
    durationSec > 1 ? durationSec : Math.max(8, Math.round((words / 145) * 60));
  const estWpm =
    words > 0 ? Math.round((words / Math.max(1, effectiveDuration)) * 60) : 0;

  const canSubmit = transcript.trim().length >= 4;

  const applyPreset = (text: string, simulatedSec: number) => {
    haptics.tick();
    onChangeTranscript(text);
    // Keep user in control to inspect or tap Grade, or let them tweak immediately
    void simulatedSec;
  };

  if (!visible) return null;

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.studioOverlay}
      >
        <Pressable
          style={styles.studioBackdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close transcript studio"
        />

        <View
          style={[
            styles.studioSheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              paddingBottom: Math.max(insets.bottom + 14, 22),
            },
          ]}
        >
          <View style={[styles.studioGrabber, { backgroundColor: colors.border }]} />

          <View style={styles.studioHeader}>
            <View style={styles.studioTitleCol}>
              <View style={styles.studioTitleRow}>
                <Sparkles size={15} color={colors.primary} />
                <Text style={[styles.studioTitle, { color: colors.text }]}>
                  Type or Dictate Your Answer
                </Text>
              </View>
              <Text style={[styles.studioSub, { color: colors.textSecondary }]}>
                Speak using your keyboard mic or type your explanation clearly below.
              </Text>
            </View>

            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={[
                styles.studioCloseBtn,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}
            >
              <X size={16} color={colors.textSecondary} />
            </Pressable>
          </View>

          {hintBanner ? (
            <View style={styles.studioNoticeBanner}>
              <AlertTriangle size={13} color="#FBBF24" />
              <Text style={styles.studioNoticeText}>{hintBanner}</Text>
            </View>
          ) : null}

          {/* Multi-line Obsidian Transcript Editor */}
          <View
            style={[
              styles.transcriptInputWrap,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
              },
            ]}
          >
            <TextInput
              value={transcript}
              onChangeText={onChangeTranscript}
              multiline
              placeholder="Speak or type your answer with concrete mechanisms, edge cases, and trade-offs..."
              placeholderTextColor={colors.textMuted}
              textAlignVertical="top"
              autoCorrect
              style={[styles.transcriptInput, { color: colors.text }]}
            />
            <View style={[styles.inputTelemetryBar, { borderTopColor: colors.borderSubtle }]}>
              <Text style={[styles.inputTelemetryText, { color: colors.textMuted }]}>
                {words} words · ~{estWpm} WPM
              </Text>
              {transcript.length > 0 ? (
                <Pressable
                  onPress={() => {
                    haptics.tick();
                    onChangeTranscript('');
                  }}
                  hitSlop={8}
                >
                  <Text style={[styles.clearLink, { color: colors.textSecondary }]}>
                    Clear
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Realistic Simulator Quick-Fill Presets */}
          {presets ? (
            <View style={styles.presetsSection}>
              <Text style={[styles.presetsKicker, { color: colors.textMuted }]}>
                IOS SIMULATOR QUICK TEST RESPONSES
              </Text>
              <View style={styles.presetsColumn}>
                <Pressable
                  onPress={() => applyPreset(presets.strong, 34)}
                  style={[
                    styles.presetBtn,
                    {
                      backgroundColor: 'rgba(16, 185, 129, 0.12)',
                      borderColor: 'rgba(16, 185, 129, 0.42)',
                    },
                  ]}
                >
                  <CheckCircle2 size={14} color="#34D399" />
                  <Text style={[styles.presetBtnText, { color: '#6EE7B7' }]}>
                    Simulate Strong Technical Answer
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => applyPreset(presets.vague, 19)}
                  style={[
                    styles.presetBtn,
                    {
                      backgroundColor: 'rgba(245, 158, 11, 0.12)',
                      borderColor: 'rgba(245, 158, 11, 0.42)',
                    },
                  ]}
                >
                  <AlertTriangle size={14} color="#FBBF24" />
                  <Text style={[styles.presetBtnText, { color: '#FDE68A' }]}>
                    Simulate Vague Buzzwords
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => applyPreset(presets.redFlag, 16)}
                  style={[
                    styles.presetBtn,
                    {
                      backgroundColor: 'rgba(244, 63, 94, 0.12)',
                      borderColor: 'rgba(244, 63, 94, 0.42)',
                    },
                  ]}
                >
                  <ShieldAlert size={14} color="#FB7185" />
                  <Text style={[styles.presetBtnText, { color: '#FDA4AF' }]}>
                    Simulate Red-Flag Mistake
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          <AnimatedButton
            label="Grade Answer"
            variant="primary"
            size="lg"
            fullWidth
            disabled={!canSubmit}
            icon={<Send size={16} color={colors.onPrimary} />}
            onPress={() => onSubmit(transcript.trim(), effectiveDuration)}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/* ============================================================================
 * Main Full-Screen Vertical Swipe-Up Question Deck Screen
 * ========================================================================== */

export function QuestionDeckScreen({
  domainSlug,
  level,
  mode = 'practice',
  questionId,
}: QuestionDeckScreenProps) {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const holdToSpeak = usePreferencesStore((s) => s.holdToSpeak);
  const autoReadTts = usePreferencesStore((s) => s.autoReadTts);
  const hasSeenSwipeUpCoach = usePreferencesStore((s) => s.hasSeenSwipeUpCoach);
  const hasSeenSwipeRightCoach = usePreferencesStore((s) => s.hasSeenSwipeRightCoach);
  const markSwipeUpCoachSeen = usePreferencesStore((s) => s.markSwipeUpCoachSeen);
  const markSwipeRightCoachSeen = usePreferencesStore((s) => s.markSwipeRightCoachSeen);

  const { phase, context, send } = useSessionActor();
  const recorder = useVoiceRecorder();

  const [isLoadingDeck, setIsLoadingDeck] = useState(true);
  const [deckError, setDeckError] = useState<string | null>(null);
  const [deckTitle, setDeckTitle] = useState<string>('');
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isReadingPrompt, setIsReadingPrompt] = useState(false);
  const [hintConfirmOpen, setHintConfirmOpen] = useState(false);
  const [floatingNotice, setFloatingNotice] = useState<string | null>(null);

  const currentCard: PublicQuestionCard | null =
    context.deck[context.currentIndex] ?? null;
  const nextCard: PublicQuestionCard | null =
    context.deck[context.currentIndex + 1] ?? null;

  // Countdown timer state
  const timeLimitSec = currentCard?.timeLimitSec ?? 60;
  const [remainingSec, setRemainingSec] = useState<number>(timeLimitSec);

  // Reanimated Shared Values for Deck Physics, Countdown Bar & Ghost Coaches
  const cardTranslateY = useSharedValue(0);
  const cardTranslateX = useSharedValue(0);
  const scrollY = useSharedValue(0);
  const maxScrollY = useSharedValue(0);
  const countdownRatio = useSharedValue(1);
  const crimsonPulse = useSharedValue(1);
  const ghostUpOffset = useSharedValue(0);
  const ghostRightOffset = useSharedValue(0);

  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gradingRequestIdRef = useRef(0);
  const closingSessionRef = useRef(false);

  useEffect(() => {
    closingSessionRef.current = false;
  }, [domainSlug, level, mode, questionId]);

  const showFloatingNotice = useCallback((msg: string) => {
    setFloatingNotice(msg);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => {
      setFloatingNotice(null);
    }, 2200);
  }, []);

  // Fetch Deck on Mount / Param Change
  const fetchDeck = useCallback(async () => {
    setIsLoadingDeck(true);
    setDeckError(null);
    try {
      let res;
      if (mode === 'daily-sprint' || domainSlug === 'daily-sprint') {
        res = await apiClient.getDailySprint();
      } else if (
        mode === 'weakness-drill' ||
        domainSlug === 'weakness-drill' ||
        domainSlug === 'weakness'
      ) {
        res = await apiClient.getWeaknessDrill();
      } else {
        res = await apiClient.getDomainDeck(
          domainSlug as DomainSlug,
          level,
          questionId
        );
      }

      const cards = res.questions ?? [];
      const startIdx = questionId
        ? Math.max(0, cards.findIndex((q) => q.id === questionId))
        : 0;

      setDeckTitle(res.title ?? res.domain?.name ?? getDomainColor(domainSlug).label);
      send({ type: 'LOAD_DECK', deck: cards, initialIndex: startIdx });
    } catch (err) {
      setDeckError(
        err instanceof Error
          ? err.message
          : 'Could not load question deck. Verify the API server is running.'
      );
    } finally {
      setIsLoadingDeck(false);
    }
  }, [domainSlug, level, mode, questionId, send]);

  useEffect(() => {
    void fetchDeck();
    return () => {
      stopSpeaking();
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, [fetchDeck]);

  // Reset per-question timer, hint confirmation, and optional Auto-Read TTS when active card changes
  useEffect(() => {
    if (!currentCard) return;
    setRemainingSec(currentCard.timeLimitSec);
    setHintConfirmOpen(false);
    countdownRatio.value = 1;
    cardTranslateY.value = 0;
    cardTranslateX.value = 0;
    scrollY.value = 0;
    stopSpeaking();
    setIsReadingPrompt(false);

    if (autoReadTts && phase === 'ready') {
      setIsReadingPrompt(true);
      speakText(
      stripMarkdown(`${currentCard.title}. ${currentCard.prompt}`),
      undefined,
      {
        onDone: () => setIsReadingPrompt(false),
        onStopped: () => setIsReadingPrompt(false),
        onError: () => setIsReadingPrompt(false),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCard?.id, context.currentIndex]);

  // Countdown Tension Loop (active during `ready` & `recording`)
  const isTimerRunning =
    Boolean(currentCard) &&
    !isLoadingDeck &&
    !isTranscribing &&
    (phase === 'ready' || phase === 'recording');

  const activeCardId = currentCard?.id ?? null;

  useEffect(() => {
    if (!isTimerRunning || !activeCardId) return;

    const interval = setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          send({ type: 'MARK_OVERTIME' });
          return 0;
        }
        const next = prev - 1;
        if (next <= 10 && next > 0) {
          haptics.tick();
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [activeCardId, isTimerRunning, send]);

  // Smooth Countdown Bar Width & Final-10s Crimson Pulse
  useEffect(() => {
    const ratio = timeLimitSec > 0 ? Math.max(0, remainingSec / timeLimitSec) : 0;
    countdownRatio.value = withTiming(ratio, {
      duration: 900,
      easing: Easing.linear,
    });

    if (remainingSec <= 10 && remainingSec > 0 && isTimerRunning && !reducedMotion) {
      crimsonPulse.value = withRepeat(
        withSequence(
          withTiming(0.45, { duration: 360 }),
          withTiming(1, { duration: 360 })
        ),
        -1,
        true
      );
    } else {
      crimsonPulse.value = withTiming(1, { duration: 180 });
    }
  }, [countdownRatio, crimsonPulse, isTimerRunning, reducedMotion, remainingSec, timeLimitSec]);

  // First-Run Ghost-Swipe Coach Animations
  useEffect(() => {
    if (reducedMotion) return;
    if (!hasSeenSwipeUpCoach) {
      ghostUpOffset.value = withRepeat(
        withSequence(
          withTiming(-6, { duration: 850, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 850, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      );
    }
    if (!hasSeenSwipeRightCoach) {
      ghostRightOffset.value = withRepeat(
        withSequence(
          withTiming(7, { duration: 900, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 900, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      );
    }
  }, [
    ghostRightOffset,
    ghostUpOffset,
    hasSeenSwipeRightCoach,
    hasSeenSwipeUpCoach,
    reducedMotion,
  ]);

  /* ========================================================================
   * Grading & Voice Pipeline
   * ====================================================================== */

  const submitForGrading = useCallback(
    async (transcriptText: string, durationSec: number) => {
      if (!currentCard) return;
      const cleaned = transcriptText.trim();
      if (!cleaned) {
        send({
          type: 'OPEN_TRANSCRIPT_STUDIO',
          transcript: '',
          durationSec,
          hint: 'No speech detected. Type, dictate, or tap a simulator preset below.',
        });
        return;
      }

      stopSpeaking();
      setIsReadingPrompt(false);

      const reqId = ++gradingRequestIdRef.current;
      const withinTimebox = remainingSec > 0 && context.withinTimeboxForCurrent;
      const gradeMode: GradeRequest['mode'] =
        mode === 'weakness-drill' ? 'practice' : mode;

      send({
        type: 'SUBMIT_FOR_GRADING',
        transcript: cleaned,
        durationSec: Math.max(1, Number(durationSec.toFixed(1))),
        withinTimebox,
      });

      try {
        const result = await apiClient.gradeAttempt({
          questionId: currentCard.id,
          transcript: cleaned,
          durationSec: Math.max(1, Number(durationSec.toFixed(1))),
          usedHint: context.usedHintForCurrent,
          withinTimebox,
          mode: gradeMode,
        });

        // Ignore stale responses if user already exited or skipped
        if (reqId !== gradingRequestIdRef.current) return;
        send({ type: 'GRADING_SUCCESS', result });
      } catch (err) {
        if (reqId !== gradingRequestIdRef.current) return;
        send({
          type: 'GRADING_ERROR',
          error:
            err instanceof Error
              ? err.message
              : 'Network error while contacting grading engine.',
        });
      }
    },
    [
      context.usedHintForCurrent,
      context.withinTimeboxForCurrent,
      currentCard,
      mode,
      remainingSec,
      send,
    ]
  );

  const handleStartRecording = useCallback(async () => {
    if (!currentCard || isTranscribing || phase === 'grading') return;
    stopSpeaking();
    setIsReadingPrompt(false);
    send({ type: 'START_RECORDING' });
    await recorder.startRecording();
  }, [currentCard, isTranscribing, phase, recorder, send]);

  const handleStopRecording = useCallback(async () => {
    if (!currentCard) return;
    const { uri, durationSec } = await recorder.stopRecording();

    if (uri) {
      setIsTranscribing(true);
      try {
        const stt = await apiClient.transcribeAudio(uri, currentCard.domainSlug);
        setIsTranscribing(false);

        if (stt.available && stt.transcript.trim().length > 0) {
          void submitForGrading(stt.transcript, stt.durationSec ?? durationSec);
          return;
        }

        // Groq STT returned empty speech or is unavailable -> open Studio cleanly
        send({
          type: 'OPEN_TRANSCRIPT_STUDIO',
          transcript: stt.transcript ?? '',
          durationSec,
          audioUri: uri,
          hint:
            stt.reason ??
            (stt.available
              ? 'No speech was detected in that recording. Speak closer to the mic, dictate, or type below.'
              : 'Cloud STT is not configured locally. Dictate with keyboard mic or use a quick simulator preset below.'),
        });
      } catch (err) {
        setIsTranscribing(false);
        const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
        send({
          type: 'OPEN_TRANSCRIPT_STUDIO',
          transcript: '',
          durationSec,
          audioUri: uri,
          hint: `Could not transcribe audio${detail}. Type/dictate your answer or use a quick simulator preset.`,
        });
      }
      return;
    }

    // No audio URI captured (e.g. iOS Simulator without mic hardware) -> open Studio
    send({
      type: 'OPEN_TRANSCRIPT_STUDIO',
      transcript: context.draftTranscript,
      durationSec: Math.max(durationSec, 12),
      audioUri: null,
      hint: 'Simulator voice fallback active: dictate with your Mac mic, type, or test a rubric preset below.',
    });
  }, [context.draftTranscript, currentCard, recorder, send, submitForGrading]);

  const handleOrbTap = useCallback(() => {
    if (recorder.isRecording) {
      void handleStopRecording();
    } else {
      void handleStartRecording();
    }
  }, [handleStartRecording, handleStopRecording, recorder.isRecording]);

  /* ========================================================================
   * Navigation & Deck Swipe Actions (Always Enforcing Ephemeral Purge!)
   * ====================================================================== */

  const commitSwipeNext = useCallback(() => {
    if (recorder.isRecording) {
      void recorder.cancelRecording();
    }
    stopSpeaking();
    setIsReadingPrompt(false);
    markSwipeUpCoachSeen();
    haptics.swipeSnap();
    send({ type: 'SWIPE_NEXT' });
    cardTranslateY.value = 0;
  }, [cardTranslateY, markSwipeUpCoachSeen, recorder, send]);

  const commitSwipePrev = useCallback(() => {
    if (context.currentIndex <= 0) return;
    if (recorder.isRecording) {
      void recorder.cancelRecording();
    }
    stopSpeaking();
    setIsReadingPrompt(false);
    haptics.swipeSnap();
    send({ type: 'SWIPE_PREV' });
    cardTranslateY.value = 0;
  }, [cardTranslateY, context.currentIndex, recorder, send]);

  const commitOpenPrevious = useCallback(() => {
    if (!currentCard || currentCard.priorAttemptSummary.attemptCount === 0) {
      haptics.tick();
      showFloatingNotice('No previous attempt yet');
      return;
    }
    stopSpeaking();
    setIsReadingPrompt(false);
    markSwipeRightCoachSeen();
    haptics.swipeSnap();
    send({ type: 'OPEN_PREVIOUS' });
  }, [currentCard, markSwipeRightCoachSeen, send, showFloatingNotice]);

  const handleExitSession = useCallback(() => {
    if (closingSessionRef.current) return;
    closingSessionRef.current = true;
    setTimeout(() => {
      closingSessionRef.current = false;
    }, 450);
    const hadModalOpen =
      phase === 'grading' ||
      phase === 'scoreReveal' ||
      phase === 'confirmTranscript';
    gradingRequestIdRef.current += 1;
    if (recorder.isRecording) {
      void recorder.cancelRecording();
    }
    stopSpeaking();
    setHintConfirmOpen(false);
    haptics.buttonPress();
    send({ type: 'EXIT_SESSION' });
    if (hadModalOpen) {
      setTimeout(() => {
        closeToHome(router);
      }, 120);
      return;
    }
    closeToHome(router);
  }, [phase, recorder, router, send]);

  const handleToggleTts = useCallback(() => {
    if (!currentCard) return;
    haptics.tick();
    if (isReadingPrompt) {
      stopSpeaking();
      setIsReadingPrompt(false);
      return;
    }
    setIsReadingPrompt(true);
    speakText(
      stripMarkdown(`${currentCard.title}. ${currentCard.prompt}`),
      undefined,
      {
      onDone: () => setIsReadingPrompt(false),
      onStopped: () => setIsReadingPrompt(false),
      onError: () => setIsReadingPrompt(false),
    });
  }, [currentCard, isReadingPrompt]);

  const handleRetryCurrent = useCallback(() => {
    stopSpeaking();
    setIsReadingPrompt(false);
    send({ type: 'RETRY_QUESTION' });
    setRemainingSec(currentCard?.timeLimitSec ?? 60);
    setHintConfirmOpen(false);
    countdownRatio.value = 1;
  }, [countdownRatio, currentCard?.timeLimitSec, send]);

  const handleGoToLesson = useCallback(() => {
    if (!currentCard || closingSessionRef.current) return;
    closingSessionRef.current = true;
    setTimeout(() => {
      closingSessionRef.current = false;
    }, 450);
    const hadModalOpen =
      phase === 'grading' ||
      phase === 'scoreReveal' ||
      phase === 'confirmTranscript';
    gradingRequestIdRef.current += 1;
    if (recorder.isRecording) {
      void recorder.cancelRecording();
    }
    stopSpeaking();
    setIsReadingPrompt(false);
    setHintConfirmOpen(false);
    haptics.buttonPress();

    const targetLessonId =
      context.ephemeralGradeResult?.recommendedLessonId ??
      currentCard.recommendedLessonId;

    const targetHref = buildLessonHref(currentCard.domainSlug, {
      level,
      lessonId: targetLessonId,
      returnToQuestionId: currentCard.id,
    });

    send({ type: 'EXIT_SESSION' });
    if (hadModalOpen) {
      setTimeout(() => {
        router.replace(targetHref);
      }, 120);
      return;
    }
    router.replace(targetHref);
  }, [
    context.ephemeralGradeResult?.recommendedLessonId,
    currentCard,
    level,
    phase,
    recorder,
    router,
    send,
  ]);

  /* ========================================================================
   * Vertical & Horizontal Full-Screen Gesture Physics
   * ====================================================================== */

  const gesturesEnabled =
    phase === 'ready' && !isLoadingDeck && !isTranscribing && Boolean(currentCard);
  const canGoPrev = context.currentIndex > 0;
  const hasPriorAttempts = (currentCard?.priorAttemptSummary.attemptCount ?? 0) > 0;

  // Inner ScrollView + Deck Pan composed together in one memo so Gesture.Native() is never
  // mutated after Reanimated 4 freezes it for a worklet.
  const composedScrollGesture = useMemo(() => {
    const nativeScroll = Gesture.Native();
    const deckPan = Gesture.Pan()
      .enabled(gesturesEnabled)
      .minDistance(14)
      .onUpdate((e) => {
        const absX = Math.abs(e.translationX);
        const absY = Math.abs(e.translationY);

        // Horizontal dominant -> Swipe Right Inspector
        if (absX > absY * 1.15 && e.translationX > 0) {
          cardTranslateY.value = 0;
          cardTranslateX.value = hasPriorAttempts
            ? Math.min(screenWidth * 0.42, e.translationX * 0.55)
            : Math.min(36, e.translationX * 0.18);
          return;
        }

        // Vertical dominant -> Swipe Up (Next) / Swipe Down (Prev)
        if (absY > absX * 1.15) {
          cardTranslateX.value = 0;
          const atBottom = scrollY.value >= maxScrollY.value - 12;
          const atTop = scrollY.value <= 12;

          if (e.translationY < 0 && atBottom) {
            cardTranslateY.value = e.translationY;
          } else if (e.translationY > 0 && atTop) {
            cardTranslateY.value = canGoPrev
              ? e.translationY
              : e.translationY * 0.22;
          }
        }
      })
      .onEnd((e) => {
        const absX = Math.abs(e.translationX);
        const absY = Math.abs(e.translationY);

        // Check Swipe Right
        if (absX > absY && (e.translationX > 65 || e.velocityX > 450)) {
          cardTranslateX.value = withSpring(0, { damping: 20, stiffness: 260 });
          cardTranslateY.value = withSpring(0, { damping: 20, stiffness: 260 });
          runOnJS(commitOpenPrevious)();
          return;
        }

        // Check Swipe Up -> Next Question (launch card upward with parallax)
        const atBottom = scrollY.value >= maxScrollY.value - 12;
        if (
          absY > absX &&
          atBottom &&
          (e.translationY < -70 || e.velocityY < -500)
        ) {
          cardTranslateY.value = withTiming(
            -screenHeight * 0.92,
            { duration: 220, easing: Easing.in(Easing.cubic) },
            (finished) => {
              if (finished) {
                runOnJS(commitSwipeNext)();
              }
            }
          );
          cardTranslateX.value = withTiming(0, { duration: 150 });
          return;
        }

        // Check Swipe Down -> Previous Question
        const atTop = scrollY.value <= 14;
        if (
          absY > absX &&
          atTop &&
          canGoPrev &&
          (e.translationY > 64 || e.velocityY > 480)
        ) {
          cardTranslateY.value = withTiming(
            screenHeight * 0.85,
            { duration: 220, easing: Easing.in(Easing.cubic) },
            (finished) => {
              if (finished) {
                runOnJS(commitSwipePrev)();
              }
            }
          );
          cardTranslateX.value = withTiming(0, { duration: 150 });
          return;
        }

        // Spring back smoothly if threshold wasn't crossed
        cardTranslateY.value = withSpring(0, { damping: 20, stiffness: 280 });
        cardTranslateX.value = withSpring(0, { damping: 20, stiffness: 280 });
      });

    return Gesture.Simultaneous(deckPan, nativeScroll);
  }, [
    canGoPrev,
    cardTranslateX,
    cardTranslateY,
    commitOpenPrevious,
    commitSwipeNext,
    commitSwipePrev,
    gesturesEnabled,
    hasPriorAttempts,
    maxScrollY,
    screenHeight,
    screenWidth,
    scrollY,
  ]);

  // Distinct edge Pan gesture instances for Top HUD and Bottom Dock (never share one
  // Gesture instance across two GestureDetectors in Reanimated 4 / RNGH).
  const createEdgePanGesture = useCallback(
    () =>
      Gesture.Pan()
        .enabled(gesturesEnabled)
        .minDistance(14)
        .onUpdate((e) => {
          const absX = Math.abs(e.translationX);
          const absY = Math.abs(e.translationY);
          if (absX > absY * 1.15 && e.translationX > 0) {
            cardTranslateY.value = 0;
            cardTranslateX.value = hasPriorAttempts
              ? Math.min(screenWidth * 0.42, e.translationX * 0.55)
              : Math.min(36, e.translationX * 0.18);
          } else if (absY > absX * 1.15) {
            cardTranslateX.value = 0;
            if (e.translationY < 0) {
              cardTranslateY.value = e.translationY;
            } else {
              cardTranslateY.value = canGoPrev
                ? e.translationY
                : e.translationY * 0.22;
            }
          }
        })
        .onEnd((e) => {
          const absX = Math.abs(e.translationX);
          const absY = Math.abs(e.translationY);

          if (absX > absY && (e.translationX > 65 || e.velocityX > 450)) {
            cardTranslateX.value = withSpring(0, { damping: 20, stiffness: 260 });
            cardTranslateY.value = withSpring(0, { damping: 20, stiffness: 260 });
            runOnJS(commitOpenPrevious)();
            return;
          }

          if (absY > absX && (e.translationY < -70 || e.velocityY < -500)) {
            cardTranslateY.value = withTiming(
              -screenHeight * 0.92,
              { duration: 220, easing: Easing.in(Easing.cubic) },
              (finished) => {
                if (finished) {
                  runOnJS(commitSwipeNext)();
                }
              }
            );
            return;
          }

          if (absY > absX && canGoPrev && (e.translationY > 70 || e.velocityY > 500)) {
            cardTranslateY.value = withTiming(
              screenHeight * 0.85,
              { duration: 220, easing: Easing.in(Easing.cubic) },
              (finished) => {
                if (finished) {
                  runOnJS(commitSwipePrev)();
                }
              }
            );
            return;
          }

          cardTranslateY.value = withSpring(0, { damping: 20, stiffness: 280 });
          cardTranslateX.value = withSpring(0, { damping: 20, stiffness: 280 });
        }),
    [
      canGoPrev,
      cardTranslateX,
      cardTranslateY,
      commitOpenPrevious,
      commitSwipeNext,
      commitSwipePrev,
      gesturesEnabled,
      hasPriorAttempts,
      screenHeight,
      screenWidth,
    ]
  );

  const bottomDockPanGesture = useMemo(() => createEdgePanGesture(), [createEdgePanGesture]);

  /* ========================================================================
   * Animated Styles
   * ====================================================================== */

  const activeCardStyle = useAnimatedStyle(() => {
    const upProgress = interpolate(
      cardTranslateY.value,
      [-screenHeight * 0.5, 0, screenHeight * 0.5],
      [1, 0, 1],
      Extrapolation.CLAMP
    );
    const scale = interpolate(upProgress, [0, 1], [1, 0.93]);
    const opacity = interpolate(upProgress, [0, 1], [1, 0.72]);
    return {
      transform: [
        { translateY: cardTranslateY.value },
        { translateX: cardTranslateX.value },
        { scale },
      ],
      opacity,
    };
  });

  // Parallax preview of the incoming Next Question rising from behind as user drags upward
  const nextCardPreviewStyle = useAnimatedStyle(() => {
    const progress = interpolate(
      cardTranslateY.value,
      [-260, -24, 0],
      [1, 0.2, 0],
      Extrapolation.CLAMP
    );
    return {
      opacity: progress,
      transform: [
        { scale: interpolate(progress, [0, 1], [0.92, 1]) },
        { translateY: interpolate(progress, [0, 1], [44, 0]) },
      ],
    };
  });

  const countdownFillStyle = useAnimatedStyle(() => ({
    width: `${Math.max(0, Math.min(100, countdownRatio.value * 100))}%`,
    opacity: crimsonPulse.value,
  }));

  const ghostUpStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: ghostUpOffset.value }],
  }));

  const ghostRightStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: ghostRightOffset.value }],
  }));

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
      scrollY.value = Math.max(0, contentOffset.y);
      maxScrollY.value = Math.max(0, contentSize.height - layoutMeasurement.height);
    },
    [maxScrollY, scrollY]
  );

  const timerColor =
    remainingSec <= 10
      ? colors.danger
      : remainingSec <= 30
        ? colors.warning
        : colors.primary;

  const domainToken = getDomainColor(currentCard?.domainSlug ?? domainSlug);

  /* ========================================================================
   * Render: Loading / Error / Session Complete States
   * ====================================================================== */

  if (isLoadingDeck) {
    return (
      <View
        style={[
          styles.centeredScreen,
          { backgroundColor: colors.bg, paddingTop: insets.top },
        ]}
      >
        <Pressable
          onPress={handleExitSession}
          hitSlop={14}
          accessibilityRole="button"
          accessibilityLabel="Exit practice session"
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
          <X size={18} color={colors.textSecondary} />
        </Pressable>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingTitle, { color: colors.text }]}>
          Preparing Interview Deck...
        </Text>
        <Text style={[styles.loadingSub, { color: colors.textSecondary }]}>
          Loading interactive diagrams & telemetry scenarios
        </Text>
      </View>
    );
  }

  if (deckError || context.deck.length === 0) {
    return (
      <View
        style={[
          styles.centeredScreen,
          { backgroundColor: colors.bg, paddingTop: insets.top, paddingHorizontal: 24 },
        ]}
      >
        <GlassCard elevated padding={22} style={styles.stateCard}>
          <AlertTriangle size={30} color={colors.warning} style={styles.stateIcon} />
          <Text style={[styles.loadingTitle, { color: colors.text, textAlign: 'center' }]}>
            {deckError ? 'Unable to Load Session' : 'No Questions Available'}
          </Text>
          <Text
            style={[styles.loadingSub, { color: colors.textSecondary, textAlign: 'center' }]}
          >
            {deckError ?? 'This deck currently has no matching questions.'}
          </Text>
          <View style={styles.stateActionsRow}>
            <AnimatedButton
              label="Go Back"
              variant="secondary"
              size="md"
              onPress={handleExitSession}
              style={styles.flex}
            />
            <AnimatedButton
              label="Retry"
              variant="primary"
              size="md"
              onPress={() => void fetchDeck()}
              style={styles.flex}
            />
          </View>
        </GlassCard>
      </View>
    );
  }

  if (phase === 'sessionComplete') {
    const avgScore =
      context.sessionCompletedCount > 0
        ? Math.round(context.sessionScoreSum / context.sessionCompletedCount)
        : 0;
    const passRate =
      context.sessionCompletedCount > 0
        ? Math.round((context.sessionPassedCount / context.sessionCompletedCount) * 100)
        : 0;

    return (
      <View
        style={[
          styles.completeScreen,
            {
              backgroundColor: colors.bg,
              paddingTop: Math.max(insets.top + 24, 48),
              paddingBottom: Math.max(insets.bottom + 20, 32),
            },
          ]}
        >
          <LinearGradient
            colors={['rgba(6, 229, 195, 0.16)', 'rgba(139, 92, 246, 0.08)', 'transparent']}
            style={styles.completeGlow}
            pointerEvents="none"
          />

          <Animated.View entering={ZoomIn.duration(360)} style={styles.trophyWrap}>
            <LinearGradient
              colors={['#06E5C3', '#8B5CF6']}
              style={styles.trophyCircle}
            >
              <Trophy size={38} color="#FFFFFF" strokeWidth={2.2} />
            </LinearGradient>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(120).duration(320)} style={styles.completeHeader}>
            <Text style={[styles.completeKicker, { color: colors.primary }]}>
              DECK COMPLETE
            </Text>
            <Text style={[styles.completeTitle, { color: colors.text }]}>
              {deckTitle || 'Session Complete'}
            </Text>
            <Text style={[styles.completeSub, { color: colors.textSecondary }]}>
              All ephemeral model answers have been locked to preserve active recall.
            </Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(220).duration(340)} style={styles.completeStatsWrap}>
            <GlassCard elevated accentColor={colors.primary} padding={18}>
              <View style={styles.completeGrid}>
                <View style={styles.completeStatCell}>
                  <Text style={[styles.completeStatVal, { color: colors.text }]}>
                    {context.sessionCompletedCount}/{context.deck.length}
                  </Text>
                  <Text style={[styles.completeStatLbl, { color: colors.textMuted }]}>
                    Graded
                  </Text>
                </View>

                <View style={styles.completeStatCell}>
                  <Text style={[styles.completeStatVal, { color: colors.primary }]}>
                    {avgScore}%
                  </Text>
                  <Text style={[styles.completeStatLbl, { color: colors.textMuted }]}>
                    Avg Score
                  </Text>
                </View>

                <View style={styles.completeStatCell}>
                  <Text style={[styles.completeStatVal, { color: '#C4B5FD' }]}>
                    +{context.sessionXpEarned}
                  </Text>
                  <Text style={[styles.completeStatLbl, { color: colors.textMuted }]}>
                    Session XP
                  </Text>
                </View>
              </View>

              <View style={[styles.completeDivider, { backgroundColor: colors.borderSubtle }]} />

              <View style={styles.completeBottomRow}>
                <View style={styles.completeMetaItem}>
                  <Flame size={15} color="#F59E0B" />
                  <Text style={[styles.completeMetaText, { color: colors.text }]}>
                    Peak Combo: {context.maxComboCount}x
                  </Text>
                </View>

                <View style={styles.completeMetaItem}>
                  <CheckCircle2 size={15} color="#34D399" />
                  <Text style={[styles.completeMetaText, { color: colors.text }]}>
                    Pass Rate: {passRate}%
                  </Text>
                </View>

                {context.sessionBestRank ? (
                  <RankBadge rank={context.sessionBestRank} size="sm" />
                ) : null}
              </View>
            </GlassCard>
          </Animated.View>

          <View style={styles.completeActions}>
            <AnimatedButton
              label="Practice Again"
              variant="secondary"
              size="lg"
              fullWidth
              icon={<RotateCcw size={16} color={colors.text} />}
              onPress={() => {
                haptics.buttonPress();
                send({ type: 'RESTART_DECK' });
              }}
            />
            <AnimatedButton
              label="Back to Hub"
              variant="primary"
              size="lg"
              fullWidth
              onPress={handleExitSession}
            />
          </View>
        </View>
    );
  }

  /* ========================================================================
   * Render: Active Full-Screen Vertical Swipe Question Deck
   * ====================================================================== */

  const priorSummary = currentCard?.priorAttemptSummary;
  const bestRankToken = priorSummary?.bestRank
    ? RANK_COLORS[priorSummary.bestRank]
    : null;

  return (
    <View style={[styles.screenRoot, { backgroundColor: colors.bg }]}>
        {/* Ambient Domain Gradient Backdrop */}
        <LinearGradient
          colors={[
            `${domainToken.primary}18`,
            isDark ? 'rgba(9, 12, 18, 0.0)' : 'rgba(243, 246, 251, 0.0)',
          ]}
          style={styles.topDomainWash}
          pointerEvents="none"
        />

        {/* Incoming Next Question Parallax Peek Layer */}
        {nextCard ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.nextCardPeek,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                top: Math.max(insets.top + 116, 134),
              },
              nextCardPreviewStyle,
            ]}
          >
            <View style={styles.nextPeekHeader}>
              <Text style={[styles.nextPeekKicker, { color: colors.primary }]}>
                UP NEXT · CARD {context.currentIndex + 2} OF {context.deck.length}
              </Text>
              <LevelPill level={nextCard.level} compact />
            </View>
            <Text style={[styles.nextPeekTitle, { color: colors.text }]} numberOfLines={2}>
              {nextCard.title}
            </Text>
            <Text
              style={[styles.nextPeekPrompt, { color: colors.textSecondary }]}
              numberOfLines={3}
            >
              {nextCard.prompt}
            </Text>
          </Animated.View>
        ) : null}

        {/* Active Full-Screen Interactive Card Layer */}
        <Animated.View style={[styles.flex, activeCardStyle]}>
          {/* TOP HUD (Safe-Area Aware, Pure Unobstructed Touch Controls) */}
          <View
            style={[
              styles.topHud,
              {
                paddingTop: Math.max(insets.top + 6, 18),
                borderBottomColor: colors.borderSubtle,
              },
            ]}
          >
              {/* Row 1: Close + Domain/Level + Progress + Combo + TTS */}
              <View style={styles.hudRow1}>
                <Pressable
                  onPress={handleExitSession}
                  hitSlop={14}
                  accessibilityRole="button"
                  accessibilityLabel="Exit practice session"
                  style={({ pressed }) => [
                    styles.hudIconBtn,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.border,
                    },
                    pressed && { opacity: 0.65, transform: [{ scale: 0.92 }] },
                  ]}
                >
                  <X size={18} color={colors.text} strokeWidth={2.4} />
                </Pressable>

                <View style={styles.hudCenterChips}>
                  {currentCard ? (
                    <>
                      <DomainChip domainSlug={currentCard.domainSlug} size="sm" />
                      <LevelPill level={currentCard.level} compact />
                    </>
                  ) : null}
                  <View
                    style={[
                      styles.counterPill,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.counterText, { color: colors.textSecondary }]}>
                      {context.currentIndex + 1}/{context.deck.length}
                    </Text>
                  </View>
                </View>

                <View style={styles.hudRightCluster}>
                  {context.comboCount >= 2 ? (
                    <Animated.View
                      entering={ZoomIn.duration(220)}
                      style={styles.comboPill}
                    >
                      <Flame size={12} color="#F59E0B" />
                      <Text style={styles.comboText}>{context.comboCount}x</Text>
                    </Animated.View>
                  ) : null}

                  <Pressable
                    onPress={handleToggleTts}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isReadingPrompt ? 'Stop reading prompt' : 'Read question aloud'
                    }
                    style={[
                      styles.hudIconBtn,
                      {
                        backgroundColor: isReadingPrompt
                          ? `${colors.primary}22`
                          : colors.surfaceElevated,
                        borderColor: isReadingPrompt ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    {isReadingPrompt ? (
                      <VolumeX size={17} color={colors.primary} />
                    ) : (
                      <Volume2 size={17} color={colors.textSecondary} />
                    )}
                  </Pressable>
                </View>
              </View>

              {/* Row 2: Prior-Attempt Status Pill + Countdown Clock */}
              <View style={styles.hudRow2}>
                {priorSummary && priorSummary.attemptCount > 0 ? (
                  <Pressable
                    onPress={commitOpenPrevious}
                    accessibilityRole="button"
                    accessibilityLabel="Inspect previous attempt"
                    style={[
                      styles.priorPill,
                      {
                        backgroundColor: bestRankToken?.bg ?? colors.surfaceElevated,
                        borderColor: bestRankToken?.border ?? colors.border,
                      },
                    ]}
                  >
                    <History size={12} color={bestRankToken?.text ?? colors.primary} />
                    <Text
                      style={[
                        styles.priorPillText,
                        { color: bestRankToken?.text ?? colors.text },
                      ]}
                      numberOfLines={1}
                    >
                      Attempted {priorSummary.attemptCount}× · Best{' '}
                      {priorSummary.bestScore ?? 0}% ({priorSummary.bestRank ?? '-'}) →
                    </Text>
                  </Pressable>
                ) : (
                  <View style={styles.newPillRow}>
                    <View style={styles.newBadge}>
                      <Zap size={10} color="#06E5C3" />
                      <Text style={styles.newBadgeText}>NEW</Text>
                    </View>
                    {currentCard ? (
                      <Text
                        style={[styles.topicLabel, { color: colors.textSecondary }]}
                        numberOfLines={1}
                      >
                        {currentCard.topicName}
                      </Text>
                    ) : null}
                  </View>
                )}

                <View style={styles.timerReadout}>
                  <Clock size={12} color={timerColor} />
                  <Text
                    style={[
                      styles.timerDigits,
                      { color: timerColor },
                    ]}
                  >
                    {remainingSec > 0 ? formatClock(remainingSec) : 'OVERTIME'}
                  </Text>
                </View>
              </View>

              {/* Row 3: Animated Countdown Tension Bar */}
              <View
                style={[
                  styles.countdownTrack,
                  {
                    backgroundColor: isDark
                      ? 'rgba(148, 163, 184, 0.14)'
                      : 'rgba(15, 23, 42, 0.09)',
                  },
                ]}
              >
                <Animated.View
                  style={[
                    styles.countdownFill,
                    {
                      backgroundColor: timerColor,
                      shadowColor: timerColor,
                    },
                    countdownFillStyle,
                  ]}
                />
              </View>
            </View>

          {/* CENTER STAGE: Scrollable Interactive Diagram + Prompt + Constraints + Hint */}
          {currentCard ? (
            <GestureDetector gesture={composedScrollGesture}>
              <ScrollView
                style={styles.flex}
                contentContainerStyle={styles.centerStageContent}
                showsVerticalScrollIndicator={false}
                onScroll={handleScroll}
                scrollEventThrottle={16}
              >
                {/* Interactive Declarative Diagram */}
                <InteractiveDiagram spec={currentCard.diagram} />

                {/* Question Title & Prompt */}
                <View style={styles.questionCopyBlock}>
                  <RichText style={[styles.questionTitle, { color: colors.text }]}>
                    {currentCard.title}
                  </RichText>
                  <RichText style={[styles.questionPrompt, { color: colors.textSecondary }]}>
                    {currentCard.prompt}
                  </RichText>
                </View>

                {/* Constraints Pills */}
                {currentCard.constraints.length > 0 ? (
                  <View style={styles.constraintsWrap}>
                    {currentCard.constraints.map((constraint, idx) => (
                      <View
                        key={idx}
                        style={[
                          styles.constraintPill,
                          {
                            backgroundColor: colors.surfaceElevated,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.constraintDot,
                            { backgroundColor: domainToken.primary },
                          ]}
                        />
                        <RichText
                          style={[styles.constraintText, { color: colors.textSecondary }]}
                        >
                          {constraint}
                        </RichText>
                      </View>
                    ))}
                  </View>
                ) : null}

                {/* Collapsible Hint Box with 80% Score-Cap Confirmation */}
                <View style={styles.hintWrapper}>
                  {context.usedHintForCurrent ? (
                    <Animated.View
                      entering={FadeInDown.duration(220)}
                      style={styles.hintRevealedCard}
                    >
                      <View style={styles.hintRevealedHeader}>
                        <Lightbulb size={14} color="#FBBF24" />
                        <Text style={styles.hintRevealedTitle}>
                          HINT REVEALED · MAX SCORE CAPPED AT 80%
                        </Text>
                      </View>
                      <RichText style={[styles.hintRevealedBody, { color: colors.text }]}>
                        {currentCard.hint}
                      </RichText>
                    </Animated.View>
                  ) : hintConfirmOpen ? (
                    <Animated.View
                      entering={FadeIn.duration(180)}
                      style={[
                        styles.hintConfirmCard,
                        {
                          backgroundColor: colors.surface,
                          borderColor: 'rgba(245, 158, 11, 0.48)',
                        },
                      ]}
                    >
                      <View style={styles.hintConfirmTop}>
                        <AlertTriangle size={15} color="#FBBF24" />
                        <Text style={[styles.hintConfirmText, { color: colors.text }]}>
                          Revealing this hint caps your max score on this attempt at 80%.
                        </Text>
                      </View>
                      <View style={styles.hintConfirmActions}>
                        <Pressable
                          onPress={() => {
                            haptics.tick();
                            setHintConfirmOpen(false);
                          }}
                          style={[
                            styles.hintCancelBtn,
                            {
                              backgroundColor: colors.surfaceElevated,
                              borderColor: colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={[styles.hintCancelText, { color: colors.textSecondary }]}
                          >
                            Cancel
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            haptics.swipeSnap();
                            setHintConfirmOpen(false);
                            send({ type: 'REVEAL_HINT' });
                          }}
                          style={styles.hintApproveBtn}
                        >
                          <Lightbulb size={13} color="#041216" />
                          <Text style={styles.hintApproveText}>Reveal Hint</Text>
                        </Pressable>
                      </View>
                    </Animated.View>
                  ) : (
                    <Pressable
                      onPress={() => {
                        haptics.tick();
                        setHintConfirmOpen(true);
                      }}
                      accessibilityRole="button"
                      style={[
                        styles.hintCollapsedPill,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Lightbulb size={14} color="#FBBF24" />
                      <Text
                        style={[styles.hintCollapsedText, { color: colors.textSecondary }]}
                      >
                        Need a hint? (Caps score at 80%)
                      </Text>
                      <ChevronRight size={14} color={colors.textMuted} />
                    </Pressable>
                  )}
                </View>

                {/* First-Run Ghost Swipe-Right Coach (only when card has prior attempts) */}
                {hasPriorAttempts && !hasSeenSwipeRightCoach ? (
                  <Animated.View
                    entering={FadeIn.duration(300)}
                    style={[styles.ghostCoachRight, ghostRightStyle]}
                  >
                    <ArrowRight size={13} color="#06E5C3" />
                    <Text style={styles.ghostCoachText}>
                      Swipe right for previous attempt
                    </Text>
                  </Animated.View>
                ) : null}
              </ScrollView>
            </GestureDetector>
          ) : null}

          {/* BOTTOM THUMB-ZONE AUDIO DOCK (Always Swipe-Up / Swipe-Right Friendly) */}
          <GestureDetector gesture={bottomDockPanGesture}>
            <View
              style={[
                styles.bottomAudioDock,
                {
                  backgroundColor: isDark
                    ? 'rgba(13, 17, 26, 0.94)'
                    : 'rgba(255, 255, 255, 0.95)',
                  borderTopColor: colors.borderSubtle,
                  paddingBottom: Math.max(insets.bottom + 8, 16),
                },
              ]}
            >
              {/* First-Run Ghost Swipe-Up Coach */}
              {!hasSeenSwipeUpCoach && !recorder.isRecording ? (
                <Animated.View
                  entering={FadeInUp.duration(300)}
                  style={[styles.ghostCoachUp, ghostUpStyle]}
                >
                  <ChevronUp size={13} color={colors.primary} />
                  <Text style={[styles.ghostCoachUpText, { color: colors.textSecondary }]}>
                    Swipe up for next
                  </Text>
                </Animated.View>
              ) : null}

              <View style={styles.dockControlRow}>
                {/* Left Utility: Previous Attempt Drawer Shortcut */}
                <Pressable
                  onPress={commitOpenPrevious}
                  accessibilityRole="button"
                  accessibilityLabel="Open previous attempt inspector"
                  style={[
                    styles.sideDockBtn,
                    {
                      backgroundColor: hasPriorAttempts
                        ? `${colors.primary}16`
                        : colors.surfaceElevated,
                      borderColor: hasPriorAttempts ? `${colors.primary}50` : colors.border,
                      opacity: hasPriorAttempts ? 1 : 0.55,
                    },
                  ]}
                >
                  <History
                    size={19}
                    color={hasPriorAttempts ? colors.primary : colors.textMuted}
                  />
                  <Text
                    style={[
                      styles.sideDockBtnLabel,
                      { color: hasPriorAttempts ? colors.primary : colors.textMuted },
                    ]}
                  >
                    History
                  </Text>
                </Pressable>

                {/* Centerpiece Thumb-Zone Audio Waveform Orb */}
                <AudioWaveformOrb
                  isRecording={recorder.isRecording}
                  isProcessing={isTranscribing}
                  meteringLevels={recorder.meteringLevels}
                  durationSec={recorder.durationSec}
                  holdToSpeak={holdToSpeak}
                  size={74}
                  accentColor={domainToken.primary}
                  label={
                    isTranscribing
                      ? 'Transcribing speech...'
                      : undefined
                  }
                  onPress={holdToSpeak ? undefined : handleOrbTap}
                  onPressIn={holdToSpeak ? () => void handleStartRecording() : undefined}
                  onPressOut={holdToSpeak ? () => void handleStopRecording() : undefined}
                />

                {/* Right Utility: Keyboard / Voice Simulator Studio */}
                <Pressable
                  onPress={() => {
                    haptics.buttonPress();
                    if (recorder.isRecording) {
                      void recorder.cancelRecording();
                    }
                    send({
                      type: 'OPEN_TRANSCRIPT_STUDIO',
                      hint: null,
                    });
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Open voice transcript and simulator studio"
                  style={[
                    styles.sideDockBtn,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Keyboard size={19} color={colors.textSecondary} />
                  <Text style={[styles.sideDockBtnLabel, { color: colors.textSecondary }]}>
                    Studio
                  </Text>
                </Pressable>
              </View>
            </View>
          </GestureDetector>
        </Animated.View>

        {/* Subtle Floating Toast ("No previous attempt yet") */}
        {floatingNotice ? (
          <Animated.View
            entering={FadeInDown.duration(180)}
            exiting={FadeOut.duration(180)}
            pointerEvents="none"
            style={[
              styles.floatingToast,
              {
                top: Math.max(insets.top + 116, 132),
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.floatingToastText, { color: colors.text }]}>
              {floatingNotice}
            </Text>
          </Animated.View>
        ) : null}

        {/* Swipe-Right Previous Attempt Inspector Drawer (NEVER displays model answer!) */}
        <PreviousAttemptDrawer
          visible={phase === 'inspectingPrevious'}
          card={currentCard}
          recommendedLessonTitle={currentCard?.recommendedLessonTitle}
          onClose={() => send({ type: 'CLOSE_PREVIOUS' })}
          onReAnswer={handleRetryCurrent}
          onGoToLesson={handleGoToLesson}
        />

        {/* Voice Transcript & Simulator Studio Bottom Sheet */}
        <TranscriptStudioModal
          visible={phase === 'confirmTranscript'}
          card={currentCard}
          transcript={context.draftTranscript}
          durationSec={context.draftDurationSec}
          hintBanner={context.transcriptionHint}
          onChangeTranscript={(text) =>
            send({ type: 'UPDATE_DRAFT_TRANSCRIPT', transcript: text })
          }
          onClose={() => send({ type: 'CLOSE_TRANSCRIPT_STUDIO' })}
          onSubmit={(text, dur) => void submitForGrading(text, dur)}
        />

        {/* Spectacular Animated Scoring & Ephemeral Correction Modal */}
        <AnimatedScoringModal
          visible={phase === 'grading' || phase === 'scoreReveal'}
          isGrading={phase === 'grading'}
          result={context.ephemeralGradeResult}
          card={currentCard}
          error={context.gradingError}
          hasNextQuestion={context.currentIndex + 1 < context.deck.length}
          recommendedLessonTitle={
            context.ephemeralGradeResult?.recommendedLessonTitle ??
            currentCard?.recommendedLessonTitle
          }
          onSwipeUpNext={() => {
            markSwipeUpCoachSeen();
            send({ type: 'SWIPE_NEXT' });
          }}
          onReAnswer={handleRetryCurrent}
          onGoToLesson={handleGoToLesson}
          onDismissError={() => send({ type: 'DISMISS_GRADING_ERROR' })}
        />
      </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  screenRoot: {
    flex: 1,
    overflow: 'hidden',
  },
  topDomainWash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 240,
  },
  /* Loading / Error */
  centeredScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingTitle: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  loadingSub: {
    fontSize: 14,
    lineHeight: 20,
  },
  stateCard: {
    width: '100%',
    maxWidth: 400,
    gap: 12,
  },
  stateIcon: {
    alignSelf: 'center',
    marginBottom: 4,
  },
  stateActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  /* Next Card Parallax Peek */
  nextCardPeek: {
    position: 'absolute',
    left: SPACING.md,
    right: SPACING.md,
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 18,
    gap: 8,
  },
  nextPeekHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  nextPeekKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  nextPeekTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  nextPeekPrompt: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  /* Top HUD */
  topHud: {
    paddingHorizontal: SPACING.md,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 9,
    zIndex: 30,
  },
  hudRow1: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  hudIconBtn: {
    width: 36,
    height: 36,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
  hudCenterChips: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    flexWrap: 'nowrap',
  },
  counterPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  counterText: {
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  hudRightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  comboPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.45)',
  },
  comboText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#FBBF24',
    fontVariant: ['tabular-nums'],
  },
  hudRow2: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  priorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
    flexShrink: 1,
  },
  priorPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    flexShrink: 1,
    fontVariant: ['tabular-nums'],
  },
  newPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  newBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(6, 229, 195, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(6, 229, 195, 0.45)',
  },
  newBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.7,
    color: '#06E5C3',
  },
  topicLabel: {
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  timerReadout: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  timerDigits: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.4,
  },
  countdownTrack: {
    height: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
  countdownFill: {
    height: '100%',
    borderRadius: 999,
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.75,
        shadowRadius: 6,
      },
      default: {},
    }),
  },
  /* Center Stage */
  centerStageContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: 14,
    paddingBottom: 26,
    gap: 14,
  },
  questionCopyBlock: {
    gap: 7,
  },
  questionTitle: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '800',
    letterSpacing: -0.35,
  },
  questionPrompt: {
    fontSize: 15,
    lineHeight: 22.5,
    fontWeight: '400',
  },
  constraintsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  constraintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  constraintDot: {
    width: 5,
    height: 5,
    borderRadius: 999,
  },
  constraintText: {
    fontSize: 12,
    fontWeight: '600',
  },
  /* Hint Box */
  hintWrapper: {
    marginTop: 2,
  },
  hintCollapsedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  hintCollapsedText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  hintConfirmCard: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 13,
    gap: 11,
  },
  hintConfirmTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  hintConfirmText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  hintConfirmActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  hintCancelBtn: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  hintCancelText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  hintApproveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    backgroundColor: '#FBBF24',
  },
  hintApproveText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#041216',
  },
  hintRevealedCard: {
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderColor: 'rgba(245, 158, 11, 0.42)',
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 13,
    gap: 6,
  },
  hintRevealedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hintRevealedTitle: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#FBBF24',
  },
  hintRevealedBody: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  /* Ghost Swipe Coaches */
  ghostCoachRight: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(6, 229, 195, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(6, 229, 195, 0.32)',
  },
  ghostCoachText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#2DD4BF',
  },
  ghostCoachUp: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginBottom: 2,
  },
  ghostCoachUpText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  /* Bottom Thumb-Zone Audio Dock */
  bottomAudioDock: {
    borderTopWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingTop: 8,
    gap: 4,
  },
  dockControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sideDockBtn: {
    width: 60,
    height: 54,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  sideDockBtnLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  /* Floating Notice Toast */
  floatingToast: {
    position: 'absolute',
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.35,
        shadowRadius: 12,
      },
      android: { elevation: 8 },
      default: {},
    }),
  },
  floatingToastText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  /* Voice Transcript & Simulator Studio Bottom Sheet */
  studioOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  studioBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(4, 7, 13, 0.72)',
  },
  studioSheet: {
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingTop: 10,
    gap: 13,
  },
  studioGrabber: {
    width: 40,
    height: 4,
    borderRadius: 999,
    alignSelf: 'center',
  },
  studioHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  studioTitleCol: {
    flex: 1,
    gap: 3,
  },
  studioTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  studioTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  studioSub: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  studioCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studioNoticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: RADII.sm,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  studioNoticeText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '600',
    color: '#FDE68A',
  },
  transcriptInputWrap: {
    borderWidth: 1,
    borderRadius: RADII.md,
    overflow: 'hidden',
  },
  transcriptInput: {
    minHeight: 108,
    maxHeight: 160,
    paddingHorizontal: 13,
    paddingTop: 12,
    paddingBottom: 10,
    fontSize: 14.5,
    lineHeight: 21,
  },
  inputTelemetryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderTopWidth: 1,
  },
  inputTelemetryText: {
    fontSize: 11.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  clearLink: {
    fontSize: 12,
    fontWeight: '700',
  },
  presetsSection: {
    gap: 7,
  },
  presetsKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  presetsColumn: {
    gap: 7,
  },
  presetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  presetBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  /* Session Complete Screen */
  completeScreen: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    justifyContent: 'center',
    gap: 20,
  },
  completeGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 320,
  },
  trophyWrap: {
    alignItems: 'center',
  },
  trophyCircle: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: '#06E5C3',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#06E5C3',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.45,
        shadowRadius: 20,
      },
      android: { elevation: 12 },
      default: {},
    }),
  },
  completeHeader: {
    alignItems: 'center',
    gap: 6,
  },
  completeKicker: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.4,
  },
  completeTitle: {
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.6,
    textAlign: 'center',
  },
  completeSub: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 320,
  },
  completeStatsWrap: {
    width: '100%',
  },
  completeGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 4,
  },
  completeStatCell: {
    alignItems: 'center',
    gap: 4,
  },
  completeStatVal: {
    fontSize: 26,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.6,
  },
  completeStatLbl: {
    fontSize: 11,
    fontWeight: '700',
  },
  completeDivider: {
    height: 1,
    marginVertical: 14,
  },
  completeBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  completeMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  completeMetaText: {
    fontSize: 13,
    fontWeight: '700',
  },
  completeActions: {
    gap: 10,
    marginTop: 6,
  },
});
