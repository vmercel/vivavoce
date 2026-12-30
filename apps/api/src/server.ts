import { loadEnv } from './config/env.js';
import { buildApp } from './index.js';

async function start(): Promise<void> {
  const env = loadEnv();
  const app = await buildApp({ logger: true });

  try {
    await app.listen({ port: env.port, host: env.host });
    app.log.info(
      {
        port: env.port,
        host: env.host,
        gradingMode: env.hasGemini ? 'gemini+deterministic' : 'deterministic-local',
        sttAvailable: env.hasGroq,
        supabaseEnabled: env.hasSupabase,
      },
      'Vivavo API server listening'
    );
  } catch (err) {
    app.log.error(err, 'Failed to start Vivavo API server');
    process.exit(1);
  }
}

void start();
