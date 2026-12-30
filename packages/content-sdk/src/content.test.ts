import { describe, expect, it } from 'vitest';
import {
  computeDeterministicScore,
  DomainDefinitionSchema,
  LessonCardSchema,
  ServerQuestionSchema,
  type DiagramSpec,
  type DifficultyLevel,
} from '@vivavo/shared';
import * as contentSdk from './index.js';
import {
  ALL_LESSONS,
  ALL_QUESTIONS,
  DOMAINS,
  QUESTION_TO_LESSON_MAP,
  getDomainBySlug,
  getLessonsByDomain,
  getQuestionById,
  getQuestionsByDomain,
} from './index.js';
import { validateContentBank } from './validate.js';

describe('@vivavo/content-sdk', () => {
  it('exports the exact public API surface from index.ts', () => {
    expect(Object.keys(contentSdk).sort()).toEqual([
      'ALL_LESSONS',
      'ALL_QUESTIONS',
      'DOMAINS',
      'DOMAIN_DISPLAY_ORDER',
      'MASTER_CURRICULUM_15',
      'QUESTION_TO_LESSON_MAP',
      'getDomainBySlug',
      'getLessonsByDomain',
      'getQuestionById',
      'getQuestionsByDomain',
      'getRecommendedLessonForQuestion',
      'resolveCanonicalTopicRank',
    ]);
  });

  it('explicitly maps all 70 questions to a valid illustrated lesson in the same domain', () => {
    expect(Object.keys(QUESTION_TO_LESSON_MAP)).toHaveLength(70);
    for (const q of ALL_QUESTIONS) {
      expect(
        QUESTION_TO_LESSON_MAP[q.id],
        `Missing explicit QUESTION_TO_LESSON_MAP entry for ${q.id}`
      ).toBeDefined();
      const lesson = contentSdk.getRecommendedLessonForQuestion(q.id, q.domainSlug);
      expect(lesson, `Missing lesson mapping for ${q.id}`).toBeDefined();
      expect(lesson?.domainSlug).toBe(q.domainSlug);
    }
  });

  it('defines all 7 flagship domains with exact brand hex codes and schemas', () => {
    expect(DOMAINS).toHaveLength(7);

    const expectedPalette: Record<string, { accentHex: string; secondaryHex: string }> = {
      python: { accentHex: '#38BDF8', secondaryHex: '#6366F1' },
      ml: { accentHex: '#10B981', secondaryHex: '#06B6D4' },
      'data-science': { accentHex: '#A855F7', secondaryHex: '#EC4899' },
      mlops: { accentHex: '#F59E0B', secondaryHex: '#EF4444' },
      ai: { accentHex: '#F43F5E', secondaryHex: '#FB923C' },
      genai: { accentHex: '#06E5C3', secondaryHex: '#8B5CF6' },
      'agentic-ai': { accentHex: '#F97316', secondaryHex: '#EC4899' },
    };

    for (const domain of DOMAINS) {
      expect(() => DomainDefinitionSchema.parse(domain)).not.toThrow();
      const palette = expectedPalette[domain.slug];
      expect(palette).toBeDefined();
      expect(domain.accentHex).toBe(palette?.accentHex);
      expect(domain.secondaryHex).toBe(palette?.secondaryHex);
      expect(domain.topics.length).toBeGreaterThanOrEqual(4);
      expect(domain.topics.length).toBeLessThanOrEqual(20);
      expect(domain.sttGlossary.length).toBeGreaterThanOrEqual(15);
    }
  });

  it('contains 70 schema-valid questions covering 2 per level L1-L5 (10 per domain)', () => {
    expect(ALL_QUESTIONS).toHaveLength(70);

    for (const question of ALL_QUESTIONS) {
      expect(() => ServerQuestionSchema.parse(question)).not.toThrow();
    }

    const levels: DifficultyLevel[] = [1, 2, 3, 4, 5];
    for (const domain of DOMAINS) {
      const domainQuestions = getQuestionsByDomain(domain.slug);
      expect(domainQuestions).toHaveLength(10);
      for (const level of levels) {
        expect(getQuestionsByDomain(domain.slug, level)).toHaveLength(2);
      }
    }
  });

  it('contains 42 schema-valid illustrated lessons covering 6 ordered cards per domain', () => {
    expect(ALL_LESSONS).toHaveLength(42);

    for (const lesson of ALL_LESSONS) {
      expect(() => LessonCardSchema.parse(lesson)).not.toThrow();
      expect(lesson.keyTakeaways).toHaveLength(3);
      expect(lesson.productionTrap.trim().length).toBeGreaterThan(20);
    }

    for (const domain of DOMAINS) {
      const domainLessons = getLessonsByDomain(domain.slug);
      expect(domainLessons).toHaveLength(6);
      expect(domainLessons.map((l) => l.order)).toEqual([1, 2, 3, 4, 5, 6]);
      const diagramKinds = new Set(domainLessons.map((l) => l.diagram.kind));
      expect(diagramKinds.size).toBe(6);
    }

    expect(getLessonsByDomain('unknown-domain')).toEqual([]);
  });

  it('uses all 7 diagram artifact types across both questions and lessons', () => {
    const allSeven: DiagramSpec['kind'][] = [
      'code-cloze',
      'architecture-graph',
      'pipeline-flow',
      'metric-chart',
      'trace-capture',
      'terminal-log',
      'matrix-heatmap',
    ];

    const questionKinds = new Set(ALL_QUESTIONS.map((q) => q.diagram.kind));
    const lessonKinds = new Set(ALL_LESSONS.map((l) => l.diagram.kind));

    for (const kind of allSeven) {
      expect(questionKinds.has(kind), `Questions missing diagram kind "${kind}"`).toBe(true);
      expect(lessonKinds.has(kind), `Lessons missing diagram kind "${kind}"`).toBe(true);
    }
  });

  it('passes full content-bank validation with zero errors', () => {
    const result = validateContentBank();
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
    expect(result.domainCount).toBe(7);
    expect(result.questionCount).toBe(70);
    expect(result.lessonCount).toBe(42);
    expect(result.diagramKindsUsed.length).toBeGreaterThanOrEqual(7);
  });

  it('verifies every modelAnswer.keyElements phrase appears verbatim inside fullAnswer', () => {
    for (const question of ALL_QUESTIONS) {
      const lowerFull = question.modelAnswer.fullAnswer.toLowerCase();
      for (const element of question.modelAnswer.keyElements) {
        expect(
          lowerFull.includes(element.phrase.toLowerCase()),
          `Missing phrase "${element.phrase}" in ${question.id}`
        ).toBe(true);
      }
    }
  });

  it('resolves domains and questions accurately via lookup helpers', () => {
    expect(getDomainBySlug('genai')?.name).toBe('Generative AI');
    expect(getDomainBySlug('nonexistent')).toBeUndefined();

    const first = ALL_QUESTIONS[0];
    expect(first).toBeDefined();
    if (first) {
      expect(getQuestionById(first.id)).toEqual(first);
    }
    expect(getQuestionById('missing-question-id')).toBeUndefined();
    expect(getQuestionsByDomain('unknown-domain')).toEqual([]);
  });

  it('integrates cleanly with @vivavo/shared deterministic scorer across all 70 rubrics', () => {
    for (const question of ALL_QUESTIONS) {
      const perfect = computeDeterministicScore({
        rubric: question.rubric,
        claimVerifications: [
          ...question.rubric.mustHaveClaims.map((c) => ({
            claimId: c.id,
            verdict: 'EXACT_MATCH' as const,
            evidenceQuote: c.expectedConcepts[0] ?? 'verified quote',
            feedbackNote: 'Verified.',
          })),
          ...question.rubric.depthBonuses.map((b) => ({
            claimId: b.id,
            verdict: 'EXACT_MATCH' as const,
            evidenceQuote: b.expectedConcepts[0] ?? 'verified depth',
            feedbackNote: 'Depth verified.',
          })),
        ],
        triggeredRedFlags: [],
        buzzwordTrapsHit: [],
        usedHint: false,
        withinTimebox: true,
      });

      expect(perfect.score).toBe(100);
      expect(perfect.rank).toBe('S');
      expect(perfect.passed).toBe(true);

      const coreOnly = computeDeterministicScore({
        rubric: question.rubric,
        claimVerifications: question.rubric.mustHaveClaims.map((c) => ({
          claimId: c.id,
          verdict: 'EXACT_MATCH' as const,
          evidenceQuote: c.expectedConcepts[0] ?? 'verified quote',
          feedbackNote: 'Verified.',
        })),
        triggeredRedFlags: [],
        buzzwordTrapsHit: [],
        usedHint: false,
        withinTimebox: true,
      });

      expect(coreOnly.passed).toBe(true);
      expect(coreOnly.score).toBeGreaterThanOrEqual(question.rubric.passingThreshold);
      expect(coreOnly.score).toBeLessThanOrEqual(93);

      const firstRedFlag = question.rubric.redFlags[0];
      expect(firstRedFlag).toBeDefined();
      if (firstRedFlag) {
        const flagged = computeDeterministicScore({
          rubric: question.rubric,
          claimVerifications: question.rubric.mustHaveClaims.map((c) => ({
            claimId: c.id,
            verdict: 'EXACT_MATCH' as const,
            evidenceQuote: c.expectedConcepts[0] ?? 'verified quote',
            feedbackNote: 'Verified.',
          })),
          triggeredRedFlags: [
            {
              redFlagId: firstRedFlag.id,
              evidenceQuote: firstRedFlag.triggerPatterns[0] ?? 'red flag',
            },
          ],
          buzzwordTrapsHit: [],
          usedHint: false,
          withinTimebox: true,
        });

        expect(flagged.passed).toBe(false);
        expect(flagged.score).toBeLessThanOrEqual(firstRedFlag.hardScoreCap);
        expect(flagged.score).toBeLessThanOrEqual(55);
      }
    }
  });
});
