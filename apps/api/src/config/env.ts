import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname =
  typeof import.meta !== 'undefined' && typeof import.meta.url === 'string' && import.meta.url
    ? path.dirname(fileURLToPath(import.meta.url))
    : process.cwd();

let dotenvLoaded = false;

function loadLocalDotEnvOnce(): void {
  if (dotenvLoaded) return;
  dotenvLoaded = true;
  // Keep Vitest test runs isolated from local .env unless explicitly requested
  if (process.env.VITEST && process.env.VIVAVO_LOAD_ENV_IN_TEST !== '1') {
    return;
  }
  const envPath = path.resolve(__dirname, '../../.env');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

export type GradingProvider = 'groq' | 'gemini' | 'openai' | 'deterministic';

export interface ApiEnvConfig {
  port: number;
  host: string;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  supabaseServiceRoleKey?: string;
  groqApiKey?: string;
  openaiApiKey?: string;
  geminiApiKey?: string;
  claudeApiKey?: string;
  resendApiKey?: string;
  resendFromEmail: string;
  adminEmail: string;
  adminPassword: string;
  adminApiKey: string;
  localDbPath: string;
  hasSupabase: boolean;
  hasGroq: boolean;
  hasOpenAI: boolean;
  hasGemini: boolean;
  hasClaude: boolean;
  hasResend: boolean;
  gradingProviderOverride?: GradingProvider;
  activeGradingProvider: GradingProvider;
}

function parsePort(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 65535) {
    return fallback;
  }
  return parsed;
}

function cleanOptional(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function parseGradingProviderOverride(raw: string | undefined): GradingProvider | undefined {
  const cleaned = cleanOptional(raw)?.toLowerCase();
  if (
    cleaned === 'groq' ||
    cleaned === 'gemini' ||
    cleaned === 'openai' ||
    cleaned === 'deterministic'
  ) {
    return cleaned;
  }
  return undefined;
}

export function loadEnv(): ApiEnvConfig {
  loadLocalDotEnvOnce();

  const supabaseUrl = cleanOptional(process.env.SUPABASE_URL);
  const supabaseAnonKey = cleanOptional(process.env.SUPABASE_ANON_KEY);
  const supabaseServiceRoleKey = cleanOptional(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const groqApiKey = cleanOptional(process.env.GROQ_API_KEY);
  const openaiApiKey = cleanOptional(process.env.OPENAI_API_KEY);
  const geminiApiKey = cleanOptional(process.env.GEMINI_API_KEY);
  const claudeApiKey = cleanOptional(process.env.CLAUDE_API_KEY);
  const resendApiKey = cleanOptional(process.env.RESEND_API_KEY);
  const resendFromEmail =
    cleanOptional(process.env.RESEND_FROM_EMAIL) ?? 'Vivavo <vivavo@mdaics.org>';
  const adminEmail = cleanOptional(process.env.ADMIN_EMAIL) ?? 'admin@vivavo.app';
  const adminPassword = cleanOptional(process.env.ADMIN_PASSWORD) ?? 'vivavo-admin-2026';
  const adminApiKey = cleanOptional(process.env.ADMIN_API_KEY) ?? 'vivavo-admin-local-key';
  const gradingProviderOverride = parseGradingProviderOverride(process.env.VIVAVO_GRADING_PROVIDER);

  const defaultDbPath = path.resolve(__dirname, '../../.vivavo-local-db.json');
  const localDbPath = cleanOptional(process.env.VIVAVO_LOCAL_DB_PATH) ?? defaultDbPath;

  // Prefer Groq first during development (free dev tier & ultra-fast), then Gemini, then OpenAI, then deterministic
  const defaultProvider: GradingProvider = groqApiKey
    ? 'groq'
    : geminiApiKey
      ? 'gemini'
      : openaiApiKey
        ? 'openai'
        : 'deterministic';

  let activeGradingProvider: GradingProvider = defaultProvider;
  if (gradingProviderOverride === 'deterministic') {
    activeGradingProvider = 'deterministic';
  } else if (gradingProviderOverride === 'groq' && groqApiKey) {
    activeGradingProvider = 'groq';
  } else if (gradingProviderOverride === 'gemini' && geminiApiKey) {
    activeGradingProvider = 'gemini';
  } else if (gradingProviderOverride === 'openai' && openaiApiKey) {
    activeGradingProvider = 'openai';
  }

  return {
    port: parsePort(process.env.PORT, 4000),
    host: cleanOptional(process.env.HOST) ?? '0.0.0.0',
    supabaseUrl,
    supabaseAnonKey,
    supabaseServiceRoleKey,
    groqApiKey,
    openaiApiKey,
    geminiApiKey,
    claudeApiKey,
    resendApiKey,
    resendFromEmail,
    adminEmail,
    adminPassword,
    adminApiKey,
    localDbPath,
    hasSupabase: Boolean(supabaseUrl && supabaseServiceRoleKey),
    hasGroq: Boolean(groqApiKey),
    hasOpenAI: Boolean(openaiApiKey),
    hasGemini: Boolean(geminiApiKey),
    hasClaude: Boolean(claudeApiKey),
    hasResend: Boolean(resendApiKey),
    gradingProviderOverride,
    activeGradingProvider,
  };
}
