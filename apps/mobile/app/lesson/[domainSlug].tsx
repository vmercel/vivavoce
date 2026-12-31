import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import type { DifficultyLevel } from '@vivavo/shared';
import { LessonDeckScreen } from '../../src/features/lesson/LessonDeckScreen';

function parseLevel(raw?: string): DifficultyLevel | undefined {
  if (!raw) return undefined;
  const num = Number(raw);
  if (num === 1 || num === 2 || num === 3 || num === 4 || num === 5) {
    return num;
  }
  return undefined;
}

export default function LessonDomainRoute() {
  const params = useLocalSearchParams<{
    domainSlug: string;
    level?: string;
    mode?: string;
    lessonId?: string;
    step?: string;
    returnToQuestionId?: string;
  }>();

  const domainSlug =
    typeof params.domainSlug === 'string' && params.domainSlug.trim().length > 0
      ? params.domainSlug
      : 'python';

  const lessonId =
    typeof params.lessonId === 'string' && params.lessonId.trim().length > 0
      ? params.lessonId.trim()
      : undefined;

  const initialStep =
    typeof params.step === 'string' && /^\d+$/.test(params.step.trim())
      ? Number(params.step.trim())
      : undefined;

  const returnToQuestionId =
    typeof params.returnToQuestionId === 'string' &&
    params.returnToQuestionId.trim().length > 0
      ? params.returnToQuestionId.trim()
      : undefined;

  return (
    <LessonDeckScreen
      domainSlug={domainSlug}
      level={parseLevel(typeof params.level === 'string' ? params.level : undefined)}
      mode={typeof params.mode === 'string' ? params.mode : undefined}
      lessonId={lessonId}
      initialStep={initialStep}
      returnToQuestionId={returnToQuestionId}
    />
  );
}
