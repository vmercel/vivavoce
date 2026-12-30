import { getDomainBySlug } from '@vivavo/content-sdk';
import { loadEnv } from '../config/env.js';

export interface GroqSttParams {
  audioBuffer: Buffer;
  filename: string;
  mimeType?: string;
  domainSlug?: string;
  language?: string;
}

export type GroqSttResult =
  | {
      available: true;
      transcript: string;
      durationSec: number | null;
      language: string;
      provider: 'groq';
      model: 'whisper-large-v3-turbo';
      latencyMs: number;
      glossaryApplied: boolean;
    }
  | {
      available: false;
      reason: string;
      provider?: 'groq';
      model?: 'whisper-large-v3-turbo';
    };

const GROQ_TRANSCRIPTIONS_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
const GROQ_WHISPER_MODEL = 'whisper-large-v3-turbo' as const;

function buildGlossaryPrompt(domainSlug?: string): { prompt: string; glossaryApplied: boolean } {
  const basePrefix = 'Technical software, machine learning, and AI systems engineering interview.';
  if (!domainSlug) {
    return { prompt: basePrefix, glossaryApplied: false };
  }

  const domain = getDomainBySlug(domainSlug);
  if (!domain || domain.sttGlossary.length === 0) {
    return { prompt: basePrefix, glossaryApplied: false };
  }

  // Whisper prompt token budget is ~224 tokens; cap glossary string safely around 700 chars
  const terms: string[] = [];
  let charCount = 0;
  for (const term of domain.sttGlossary) {
    if (charCount + term.length + 2 > 700) break;
    terms.push(term);
    charCount += term.length + 2;
  }

  return {
    prompt: `${basePrefix} Domain: ${domain.name}. Key technical terms: ${terms.join(', ')}.`,
    glossaryApplied: terms.length > 0,
  };
}

export async function transcribeAudioWithGroq(params: GroqSttParams): Promise<GroqSttResult> {
  const env = loadEnv();

  if (!env.groqApiKey) {
    return {
      available: false,
      reason: 'GROQ_API_KEY not configured — using on-device/text transcript',
    };
  }

  const startedAt = Date.now();
  const { prompt, glossaryApplied } = buildGlossaryPrompt(params.domainSlug);
  const mimeType = params.mimeType || 'audio/m4a';
  const filename = params.filename || 'recording.m4a';
  const language = params.language || 'en';

  const formData = new FormData();
  const audioBytes = new Uint8Array(params.audioBuffer);
  const blob = new Blob([audioBytes], { type: mimeType });
  formData.append('file', blob, filename);
  formData.append('model', GROQ_WHISPER_MODEL);
  formData.append('response_format', 'verbose_json');
  formData.append('temperature', '0');
  formData.append('language', language);
  formData.append('prompt', prompt);

  try {
    const response = await fetch(GROQ_TRANSCRIPTIONS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.groqApiKey}`,
      },
      body: formData,
      signal: AbortSignal.timeout(20_000),
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      return {
        available: false,
        provider: 'groq',
        model: GROQ_WHISPER_MODEL,
        reason: `Groq STT request failed (${response.status}): ${errorBody.slice(0, 200) || response.statusText}`,
      };
    }

    const payload = (await response.json()) as {
      text?: string;
      duration?: number;
      language?: string;
    };

    const transcript = (payload.text ?? '').trim();
    const latencyMs = Date.now() - startedAt;

    return {
      available: true,
      transcript,
      durationSec:
        typeof payload.duration === 'number' && Number.isFinite(payload.duration)
          ? Math.round(payload.duration * 10) / 10
          : null,
      language: payload.language ?? language,
      provider: 'groq',
      model: GROQ_WHISPER_MODEL,
      latencyMs,
      glossaryApplied,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown network error';
    return {
      available: false,
      provider: 'groq',
      model: GROQ_WHISPER_MODEL,
      reason: `Groq STT unreachable — falling back to on-device/text transcript (${message})`,
    };
  }
}
