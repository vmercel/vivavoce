import type { LessonCard } from '@vivavo/shared';
import { AGENTIC_AI_LESSONS } from './agenticAi.js';
import { AI_LESSONS } from './ai.js';
import { DATA_SCIENCE_LESSONS } from './dataScience.js';
import { GENAI_LESSONS } from './genai.js';
import { ML_LESSONS } from './ml.js';
import { MLOPS_LESSONS } from './mlops.js';
import { PYTHON_LESSONS } from './python.js';

export {
  PYTHON_LESSONS,
  ML_LESSONS,
  DATA_SCIENCE_LESSONS,
  MLOPS_LESSONS,
  AI_LESSONS,
  GENAI_LESSONS,
  AGENTIC_AI_LESSONS,
};

export const ALL_LESSONS: LessonCard[] = [
  ...PYTHON_LESSONS,
  ...ML_LESSONS,
  ...DATA_SCIENCE_LESSONS,
  ...MLOPS_LESSONS,
  ...AI_LESSONS,
  ...GENAI_LESSONS,
  ...AGENTIC_AI_LESSONS,
];
