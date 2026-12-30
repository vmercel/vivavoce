import type {
  DifficultyLevel,
  DomainDefinition,
  LessonCard,
  ServerQuestion,
} from '@vivavo/shared';
import { DOMAINS as DOMAIN_DEFINITIONS } from './domains.js';
import { ALL_LESSONS as LESSON_CARDS } from './lessons/index.js';
import { AGENTIC_AI_QUESTIONS } from './questions/agenticAi.js';
import { AI_QUESTIONS } from './questions/ai.js';
import { AI_EXTENDED_QUESTIONS } from './questions/aiExtended.js';
import { DATA_SCIENCE_QUESTIONS } from './questions/dataScience.js';
import { DATA_SCIENCE_EXTENDED_QUESTIONS } from './questions/dataScienceExtended.js';
import { GENAI_QUESTIONS } from './questions/genai.js';
import { GENAI_EXTENDED_QUESTIONS } from './questions/genaiExtended.js';
import { ML_QUESTIONS } from './questions/ml.js';
import { ML_EXTENDED_QUESTIONS } from './questions/mlExtended.js';
import { MLOPS_QUESTIONS } from './questions/mlops.js';
import { MLOPS_EXTENDED_QUESTIONS } from './questions/mlopsExtended.js';
import { PYTHON_QUESTIONS } from './questions/python.js';
import { PYTHON_EXTENDED_QUESTIONS } from './questions/pythonExtended.js';

export const DOMAINS: DomainDefinition[] = DOMAIN_DEFINITIONS;

export const ALL_QUESTIONS: ServerQuestion[] = [
  ...PYTHON_QUESTIONS,
  ...PYTHON_EXTENDED_QUESTIONS,
  ...ML_QUESTIONS,
  ...ML_EXTENDED_QUESTIONS,
  ...DATA_SCIENCE_QUESTIONS,
  ...DATA_SCIENCE_EXTENDED_QUESTIONS,
  ...MLOPS_QUESTIONS,
  ...MLOPS_EXTENDED_QUESTIONS,
  ...AI_QUESTIONS,
  ...AI_EXTENDED_QUESTIONS,
  ...GENAI_QUESTIONS,
  ...GENAI_EXTENDED_QUESTIONS,
  ...AGENTIC_AI_QUESTIONS,
];

export const ALL_LESSONS: LessonCard[] = LESSON_CARDS;

const DOMAIN_MAP = new Map<string, DomainDefinition>(
  DOMAINS.map((domain) => [domain.slug, domain])
);

const QUESTION_MAP = new Map<string, ServerQuestion>(
  ALL_QUESTIONS.map((question) => [question.id, question])
);

export function getDomainBySlug(slug: string): DomainDefinition | undefined {
  return DOMAIN_MAP.get(slug);
}

export function getQuestionsByDomain(
  domainSlug: string,
  level?: DifficultyLevel
): ServerQuestion[] {
  return ALL_QUESTIONS.filter(
    (question) =>
      question.domainSlug === domainSlug &&
      (level === undefined || question.level === level)
  );
}

export function getQuestionById(id: string): ServerQuestion | undefined {
  return QUESTION_MAP.get(id);
}

export function getLessonsByDomain(domainSlug: string): LessonCard[] {
  return ALL_LESSONS.filter((lesson) => lesson.domainSlug === domainSlug).sort(
    (a, b) => a.order - b.order
  );
}

export {
  QUESTION_TO_LESSON_MAP,
  getRecommendedLessonForQuestion,
} from './lessons/mapping.js';

export {
  DOMAIN_DISPLAY_ORDER,
  MASTER_CURRICULUM_15,
  resolveCanonicalTopicRank,
  type CanonicalTopicMatch,
  type CurriculumTopicSpec,
} from './curriculum15.js';
