import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import type { DifficultyLevel } from '@vivavo/shared';
import {
  QuestionDeckScreen,
  type QuestionDeckScreenProps,
} from '../../src/features/session/QuestionDeckScreen';

type SessionMode = NonNullable<QuestionDeckScreenProps['mode']>;

function parseLevel(raw?: string): DifficultyLevel | undefined {
  if (!raw) return undefined;
  const num = Number(raw);
  if (num === 1 || num === 2 || num === 3 || num === 4 || num === 5) {
    return num;
  }
  return undefined;
}

function parseMode(raw?: string): SessionMode | undefined {
  if (raw === 'domain') return 'practice';
  if (raw === 'weakness') return 'weakness-drill';
  if (raw === 'mock') return 'mock-interview';
  if (
    raw === 'practice' ||
    raw === 'ranked' ||
    raw === 'daily-sprint' ||
    raw === 'weakness-drill' ||
    raw === 'mock-interview'
  ) {
    return raw;
  }
  return undefined;
}

export default function SessionDomainRoute() {
  const params = useLocalSearchParams<{
    domainSlug: string;
    level?: string;
    mode?: string;
    questionId?: string;
  }>();

  const domainSlug =
    typeof params.domainSlug === 'string' && params.domainSlug.trim().length > 0
      ? params.domainSlug
      : 'python';

  return (
    <QuestionDeckScreen
      domainSlug={domainSlug}
      level={parseLevel(typeof params.level === 'string' ? params.level : undefined)}
      mode={parseMode(typeof params.mode === 'string' ? params.mode : undefined)}
      questionId={typeof params.questionId === 'string' ? params.questionId : undefined}
    />
  );
}
