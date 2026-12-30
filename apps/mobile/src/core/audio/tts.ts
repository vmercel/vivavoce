import * as Speech from 'expo-speech';
import { usePreferencesStore } from '../stores/preferencesStore';

export interface SpeakOptions {
  language?: string;
  pitch?: number;
  onStart?: () => void;
  onDone?: () => void;
  onStopped?: () => void;
  onError?: (error: Error) => void;
}

/**
 * Speaks technical prompts or follow-up questions using native iOS/Android TTS.
 * Automatically stops any previous speech utterance so barge-in feels instantaneous.
 */
export function speakText(text: string, rate?: number, options?: SpeakOptions): void {
  const cleaned = text.trim();
  if (!cleaned) {
    return;
  }

  const effectiveRate =
    typeof rate === 'number' && Number.isFinite(rate)
      ? Math.max(0.6, Math.min(1.8, rate))
      : usePreferencesStore.getState().ttsRate;

  try {
    Speech.stop();
    Speech.speak(cleaned, {
      language: options?.language ?? 'en-US',
      rate: effectiveRate,
      pitch: options?.pitch ?? 1.0,
      onStart: options?.onStart,
      onDone: options?.onDone,
      onStopped: options?.onStopped,
      onError: options?.onError,
    });
  } catch (err) {
    options?.onError?.(err instanceof Error ? err : new Error(String(err)));
  }
}

export function stopSpeaking(): void {
  try {
    Speech.stop();
  } catch {
    // Ignore platform/simulator speech stop errors
  }
}

export async function isSpeakingAsync(): Promise<boolean> {
  try {
    return await Speech.isSpeakingAsync();
  } catch {
    return false;
  }
}
