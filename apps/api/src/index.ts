import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import Fastify, { type FastifyInstance } from 'fastify';
import { registerAdminRoutes } from './routes/adminRoutes.js';
import { registerApiRoutes } from './routes/apiRoutes.js';
import { VivavoRepository, type RepositoryOptions } from './store/repository.js';

export { loadEnv, type ApiEnvConfig } from './config/env.js';
export { gradeAnswerStrict, type StrictGradeOutput } from './grading/strictGrader.js';
export {
  DEMO_SESSION_TOKEN,
  DEMO_USER_ID,
  VivavoRepository,
  type ArenaLeaderboardPayload,
  type DomainCatalogItem,
  type LeaderboardEntry,
  type MockInterviewTrack,
  type RepositoryOptions,
  type StoredAttemptRecord,
  type UpdateProfileInput,
  type UserPreferences,
  type UserProfileRecord,
} from './store/repository.js';
export {
  transcribeAudioWithGroq,
  type GroqSttParams,
  type GroqSttResult,
} from './stt/groqStt.js';

export interface BuildAppOptions {
  logger?: boolean;
  repository?: VivavoRepository;
  repositoryOptions?: RepositoryOptions;
}

export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: options.logger ?? false,
    bodyLimit: 25 * 1024 * 1024, // Support up to 25MB JSON base64 audio fallback uploads
  });

  await app.register(cors, {
    origin: true,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  });

  await app.register(multipart, {
    limits: {
      fileSize: 25 * 1024 * 1024, // 25MB max audio upload (Groq Whisper limit)
      files: 1,
    },
  });

  const repo = options.repository ?? new VivavoRepository(options.repositoryOptions);
  await repo.hydrateFromSupabase();
  await registerApiRoutes(app, repo);
  await registerAdminRoutes(app, repo);

  return app;
}
