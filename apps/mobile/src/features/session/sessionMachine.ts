import { useCallback, useEffect, useRef, useState } from 'react';
import { assign, createActor, setup, type SnapshotFrom } from 'xstate';
import type {
  EphemeralGradeResult,
  PreviousAttemptRecord,
  PublicQuestionCard,
  RankGrade,
} from '@vivavo/shared';

const RANK_ORDER: Record<RankGrade, number> = {
  S: 6,
  A: 5,
  B: 4,
  C: 3,
  D: 2,
  F: 1,
};

function pickHigherRank(a: RankGrade | null, b: RankGrade): RankGrade {
  if (!a) return b;
  return RANK_ORDER[b] >= RANK_ORDER[a] ? b : a;
}

/**
 * Merges a freshly graded attempt into a question card's client-safe `priorAttemptSummary`.
 * STRICT ANTI-SPOILER RULE: Never copies `ephemeralModelAnswer` onto the card or attempt record.
 */
function appendAttemptToDeck(
  deck: PublicQuestionCard[],
  result: EphemeralGradeResult,
  usedHint: boolean
): PublicQuestionCard[] {
  return deck.map((card) => {
    if (card.id !== result.questionId) {
      return card;
    }

    const newRecord: PreviousAttemptRecord = {
      attemptId: result.attemptId,
      questionId: result.questionId,
      attemptNumber: result.attemptNumber,
      createdAt: new Date().toISOString(),
      transcript: result.transcript,
      score: result.score,
      rank: result.rank,
      passed: result.passed,
      usedHint,
      durationSec: result.speakingTelemetry.durationSec,
      redFlagCount: result.triggeredRedFlags.length,
      speakingTelemetry: result.speakingTelemetry,
      audioUrl: null,
    };

    const prev = card.priorAttemptSummary;
    const dedupedExisting = prev.recentAttempts.filter(
      (a) => a.attemptId !== newRecord.attemptId
    );
    const updatedAttempts = [newRecord, ...dedupedExisting];

    const bestScore =
      prev.bestScore === null ? result.score : Math.max(prev.bestScore, result.score);
    const bestRank =
      prev.bestScore === null || result.score >= prev.bestScore
        ? result.rank
        : prev.bestRank ?? result.rank;

    return {
      ...card,
      priorAttemptSummary: {
        attemptCount: Math.max(prev.attemptCount + 1, updatedAttempts.length),
        bestScore,
        bestRank,
        lastScore: result.score,
        lastRank: result.rank,
        recentAttempts: updatedAttempts,
      },
    };
  });
}

export interface SessionMachineContext {
  deck: PublicQuestionCard[];
  currentIndex: number;
  comboCount: number;
  maxComboCount: number;
  sessionXpEarned: number;
  sessionCompletedCount: number;
  sessionPassedCount: number;
  sessionScoreSum: number;
  sessionBestRank: RankGrade | null;
  usedHintForCurrent: boolean;
  withinTimeboxForCurrent: boolean;
  draftTranscript: string;
  draftDurationSec: number;
  draftAudioUri: string | null;
  transcriptionHint: string | null;
  gradingError: string | null;
  /**
   * VOLATILE RAM ONLY — NEVER persisted to disk, Zustand, or navigation params.
   * Immediately purged to `null` on SWIPE_NEXT, SWIPE_PREV, RETRY_QUESTION, or EXIT_SESSION.
   */
  ephemeralGradeResult: EphemeralGradeResult | null;
}

export type SessionMachineEvent =
  | { type: 'LOAD_DECK'; deck: PublicQuestionCard[]; initialIndex?: number }
  | { type: 'START_RECORDING' }
  | { type: 'CANCEL_RECORDING' }
  | {
      type: 'OPEN_TRANSCRIPT_STUDIO';
      transcript?: string;
      durationSec?: number;
      audioUri?: string | null;
      hint?: string | null;
    }
  | { type: 'UPDATE_DRAFT_TRANSCRIPT'; transcript: string; durationSec?: number }
  | { type: 'CLOSE_TRANSCRIPT_STUDIO' }
  | {
      type: 'SUBMIT_FOR_GRADING';
      transcript: string;
      durationSec: number;
      withinTimebox?: boolean;
    }
  | { type: 'GRADING_SUCCESS'; result: EphemeralGradeResult }
  | { type: 'GRADING_ERROR'; error: string }
  | { type: 'DISMISS_GRADING_ERROR' }
  | { type: 'REVEAL_HINT' }
  | { type: 'MARK_OVERTIME' }
  | { type: 'OPEN_PREVIOUS' }
  | { type: 'CLOSE_PREVIOUS' }
  | { type: 'SWIPE_NEXT' }
  | { type: 'SWIPE_PREV' }
  | { type: 'RETRY_QUESTION' }
  | { type: 'RESTART_DECK' }
  | { type: 'EXIT_SESSION' };

const INITIAL_CONTEXT: SessionMachineContext = {
  deck: [],
  currentIndex: 0,
  comboCount: 0,
  maxComboCount: 0,
  sessionXpEarned: 0,
  sessionCompletedCount: 0,
  sessionPassedCount: 0,
  sessionScoreSum: 0,
  sessionBestRank: null,
  usedHintForCurrent: false,
  withinTimeboxForCurrent: true,
  draftTranscript: '',
  draftDurationSec: 0,
  draftAudioUri: null,
  transcriptionHint: null,
  gradingError: null,
  ephemeralGradeResult: null,
};

export const sessionMachine = setup({
  types: {
    context: {} as SessionMachineContext,
    events: {} as SessionMachineEvent,
  },
  guards: {
    hasPriorAttempts: ({ context }) => {
      const card = context.deck[context.currentIndex];
      return Boolean(card && card.priorAttemptSummary.attemptCount > 0);
    },
    hasNextCard: ({ context }) => {
      return context.currentIndex + 1 < context.deck.length;
    },
    hasPrevCard: ({ context }) => {
      return context.currentIndex > 0;
    },
    hasDeck: ({ context }) => {
      return context.deck.length > 0;
    },
  },
  actions: {
    /**
     * Enforces Vivavo's Ephemeral Model Answer Lock:
     * purges `ephemeralGradeResult` from volatile RAM immediately.
     */
    purgeEphemeralGradeResult: assign({
      ephemeralGradeResult: () => null,
      gradingError: () => null,
      transcriptionHint: () => null,
      draftTranscript: () => '',
      draftDurationSec: () => 0,
      draftAudioUri: () => null,
    }),

    loadDeck: assign(({ event }) => {
      if (event.type !== 'LOAD_DECK') return {};
      const safeIndex =
        typeof event.initialIndex === 'number' &&
        event.initialIndex >= 0 &&
        event.initialIndex < event.deck.length
          ? event.initialIndex
          : 0;
      return {
        deck: event.deck,
        currentIndex: safeIndex,
        usedHintForCurrent: false,
        withinTimeboxForCurrent: true,
        draftTranscript: '',
        draftDurationSec: 0,
        draftAudioUri: null,
        transcriptionHint: null,
        gradingError: null,
        ephemeralGradeResult: null,
      };
    }),

    prepareDraftStudio: assign(({ context, event }) => {
      if (event.type !== 'OPEN_TRANSCRIPT_STUDIO') return {};
      return {
        draftTranscript: event.transcript ?? context.draftTranscript,
        draftDurationSec: event.durationSec ?? context.draftDurationSec,
        draftAudioUri: event.audioUri !== undefined ? event.audioUri : context.draftAudioUri,
        transcriptionHint: event.hint !== undefined ? event.hint : null,
        gradingError: null,
      };
    }),

    updateDraftTranscript: assign(({ context, event }) => {
      if (event.type !== 'UPDATE_DRAFT_TRANSCRIPT') return {};
      return {
        draftTranscript: event.transcript,
        draftDurationSec:
          typeof event.durationSec === 'number'
            ? event.durationSec
            : context.draftDurationSec,
      };
    }),

    prepareSubmission: assign(({ context, event }) => {
      if (event.type !== 'SUBMIT_FOR_GRADING') return {};
      return {
        draftTranscript: event.transcript,
        draftDurationSec: event.durationSec,
        withinTimeboxForCurrent:
          typeof event.withinTimebox === 'boolean'
            ? event.withinTimebox
            : context.withinTimeboxForCurrent,
        gradingError: null,
        ephemeralGradeResult: null,
      };
    }),

    commitGradeResult: assign(({ context, event }) => {
      if (event.type !== 'GRADING_SUCCESS') return {};
      const { result } = event;
      const nextCombo = result.passed ? context.comboCount + 1 : 0;
      const nextMaxCombo = Math.max(context.maxComboCount, nextCombo);
      const updatedDeck = appendAttemptToDeck(
        context.deck,
        result,
        context.usedHintForCurrent
      );

      return {
        deck: updatedDeck,
        ephemeralGradeResult: result,
        gradingError: null,
        comboCount: nextCombo,
        maxComboCount: nextMaxCombo,
        sessionXpEarned: context.sessionXpEarned + result.xpEarned,
        sessionCompletedCount: context.sessionCompletedCount + 1,
        sessionPassedCount: context.sessionPassedCount + (result.passed ? 1 : 0),
        sessionScoreSum: context.sessionScoreSum + result.score,
        sessionBestRank: pickHigherRank(context.sessionBestRank, result.rank),
      };
    }),

    recordGradingError: assign(({ event }) => {
      if (event.type !== 'GRADING_ERROR') return {};
      return {
        gradingError: event.error,
        ephemeralGradeResult: null,
      };
    }),

    markHintUsed: assign({
      usedHintForCurrent: () => true,
    }),

    markOvertime: assign({
      withinTimeboxForCurrent: () => false,
    }),

    advanceCard: assign(({ context }) => ({
      currentIndex: Math.min(context.deck.length - 1, context.currentIndex + 1),
      usedHintForCurrent: false,
      withinTimeboxForCurrent: true,
      draftTranscript: '',
      draftDurationSec: 0,
      draftAudioUri: null,
      transcriptionHint: null,
      gradingError: null,
      ephemeralGradeResult: null,
    })),

    retreatCard: assign(({ context }) => ({
      currentIndex: Math.max(0, context.currentIndex - 1),
      usedHintForCurrent: false,
      withinTimeboxForCurrent: true,
      draftTranscript: '',
      draftDurationSec: 0,
      draftAudioUri: null,
      transcriptionHint: null,
      gradingError: null,
      ephemeralGradeResult: null,
    })),

    resetCurrentQuestion: assign({
      usedHintForCurrent: () => false,
      withinTimeboxForCurrent: () => true,
      draftTranscript: () => '',
      draftDurationSec: () => 0,
      draftAudioUri: () => null,
      transcriptionHint: () => null,
      gradingError: () => null,
      ephemeralGradeResult: () => null,
    }),

    restartDeckContext: assign({
      currentIndex: () => 0,
      comboCount: () => 0,
      usedHintForCurrent: () => false,
      withinTimeboxForCurrent: () => true,
      draftTranscript: () => '',
      draftDurationSec: () => 0,
      draftAudioUri: () => null,
      transcriptionHint: () => null,
      gradingError: () => null,
      ephemeralGradeResult: () => null,
    }),
  },
}).createMachine({
  id: 'vivavoSession',
  initial: 'ready',
  context: INITIAL_CONTEXT,
  on: {
    LOAD_DECK: {
      target: '.ready',
      actions: ['purgeEphemeralGradeResult', 'loadDeck'],
    },
    EXIT_SESSION: {
      target: '.ready',
      actions: ['purgeEphemeralGradeResult'],
    },
  },
  states: {
    ready: {
      on: {
        START_RECORDING: {
          target: 'recording',
          actions: ['purgeEphemeralGradeResult'],
        },
        OPEN_TRANSCRIPT_STUDIO: {
          target: 'confirmTranscript',
          actions: ['prepareDraftStudio'],
        },
        SUBMIT_FOR_GRADING: {
          target: 'grading',
          actions: ['prepareSubmission'],
        },
        REVEAL_HINT: {
          actions: ['markHintUsed'],
        },
        MARK_OVERTIME: {
          actions: ['markOvertime'],
        },
        OPEN_PREVIOUS: {
          guard: 'hasPriorAttempts',
          target: 'inspectingPrevious',
          actions: ['purgeEphemeralGradeResult'],
        },
        SWIPE_NEXT: [
          {
            guard: 'hasNextCard',
            target: 'ready',
            actions: ['purgeEphemeralGradeResult', 'advanceCard'],
          },
          {
            guard: 'hasDeck',
            target: 'sessionComplete',
            actions: ['purgeEphemeralGradeResult'],
          },
        ],
        SWIPE_PREV: {
          guard: 'hasPrevCard',
          target: 'ready',
          actions: ['purgeEphemeralGradeResult', 'retreatCard'],
        },
        RETRY_QUESTION: {
          target: 'ready',
          actions: ['purgeEphemeralGradeResult', 'resetCurrentQuestion'],
        },
      },
    },

    recording: {
      on: {
        CANCEL_RECORDING: {
          target: 'ready',
          actions: ['purgeEphemeralGradeResult'],
        },
        OPEN_TRANSCRIPT_STUDIO: {
          target: 'confirmTranscript',
          actions: ['prepareDraftStudio'],
        },
        SUBMIT_FOR_GRADING: {
          target: 'grading',
          actions: ['prepareSubmission'],
        },
        MARK_OVERTIME: {
          actions: ['markOvertime'],
        },
        SWIPE_NEXT: [
          {
            guard: 'hasNextCard',
            target: 'ready',
            actions: ['purgeEphemeralGradeResult', 'advanceCard'],
          },
          {
            guard: 'hasDeck',
            target: 'sessionComplete',
            actions: ['purgeEphemeralGradeResult'],
          },
        ],
      },
    },

    confirmTranscript: {
      on: {
        UPDATE_DRAFT_TRANSCRIPT: {
          actions: ['updateDraftTranscript'],
        },
        CLOSE_TRANSCRIPT_STUDIO: {
          target: 'ready',
        },
        SUBMIT_FOR_GRADING: {
          target: 'grading',
          actions: ['prepareSubmission'],
        },
        REVEAL_HINT: {
          actions: ['markHintUsed'],
        },
      },
    },

    grading: {
      on: {
        GRADING_SUCCESS: {
          target: 'scoreReveal',
          actions: ['commitGradeResult'],
        },
        GRADING_ERROR: {
          actions: ['recordGradingError'],
        },
        DISMISS_GRADING_ERROR: {
          target: 'confirmTranscript',
          actions: assign({ gradingError: () => null }),
        },
        SUBMIT_FOR_GRADING: {
          target: 'grading',
          actions: ['prepareSubmission'],
        },
        RETRY_QUESTION: {
          target: 'ready',
          actions: ['purgeEphemeralGradeResult', 'resetCurrentQuestion'],
        },
      },
    },

    scoreReveal: {
      on: {
        SWIPE_NEXT: [
          {
            guard: 'hasNextCard',
            target: 'ready',
            actions: ['purgeEphemeralGradeResult', 'advanceCard'],
          },
          {
            target: 'sessionComplete',
            actions: ['purgeEphemeralGradeResult'],
          },
        ],
        SWIPE_PREV: {
          guard: 'hasPrevCard',
          target: 'ready',
          actions: ['purgeEphemeralGradeResult', 'retreatCard'],
        },
        RETRY_QUESTION: {
          target: 'ready',
          actions: ['purgeEphemeralGradeResult', 'resetCurrentQuestion'],
        },
      },
    },

    inspectingPrevious: {
      on: {
        CLOSE_PREVIOUS: {
          target: 'ready',
          actions: ['purgeEphemeralGradeResult'],
        },
        RETRY_QUESTION: {
          target: 'ready',
          actions: ['purgeEphemeralGradeResult', 'resetCurrentQuestion'],
        },
        SWIPE_NEXT: [
          {
            guard: 'hasNextCard',
            target: 'ready',
            actions: ['purgeEphemeralGradeResult', 'advanceCard'],
          },
          {
            guard: 'hasDeck',
            target: 'sessionComplete',
            actions: ['purgeEphemeralGradeResult'],
          },
        ],
      },
    },

    sessionComplete: {
      on: {
        RESTART_DECK: {
          target: 'ready',
          actions: ['purgeEphemeralGradeResult', 'restartDeckContext'],
        },
        SWIPE_PREV: {
          guard: 'hasDeck',
          target: 'ready',
          actions: ['purgeEphemeralGradeResult'],
        },
      },
    },
  },
});

export type SessionMachineSnapshot = SnapshotFrom<typeof sessionMachine>;

export type SessionPhase =
  | 'ready'
  | 'recording'
  | 'confirmTranscript'
  | 'grading'
  | 'scoreReveal'
  | 'inspectingPrevious'
  | 'sessionComplete';

/**
 * Lightweight React 19 hook wrapping an XState v5 actor directly.
 * Guarantees ephemeral model answers are purged when the session unmounts.
 */
export function useSessionActor() {
  const actorRef = useRef<ReturnType<typeof createActor<typeof sessionMachine>> | null>(
    null
  );
  if (actorRef.current === null) {
    actorRef.current = createActor(sessionMachine);
  }

  const [snapshot, setSnapshot] = useState<SessionMachineSnapshot>(() =>
    actorRef.current!.getSnapshot()
  );

  useEffect(() => {
    const actor = actorRef.current!;
    actor.start();
    setSnapshot(actor.getSnapshot());

    const sub = actor.subscribe((nextSnap) => {
      setSnapshot(nextSnap);
    });

    return () => {
      sub.unsubscribe();
      actor.send({ type: 'EXIT_SESSION' });
      actor.stop();
    };
  }, []);

  const send = useCallback((event: SessionMachineEvent) => {
    actorRef.current?.send(event);
  }, []);

  return {
    snapshot,
    phase: snapshot.value as SessionPhase,
    context: snapshot.context,
    send,
  };
}
