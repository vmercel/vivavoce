import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { AudioModule, RecordingPresets, useAudioRecorder } from 'expo-audio';
import { stopSpeaking } from './tts';

const BAR_COUNT = 16;
const POLL_INTERVAL_MS = 50; // ~20Hz smooth metering updates
const IDLE_LEVELS: number[] = Array.from({ length: BAR_COUNT }, () => 0.12);

export interface StopRecordingResult {
  uri: string | null;
  durationSec: number;
}

export interface UseVoiceRecorderReturn {
  isRecording: boolean;
  durationSec: number;
  meteringLevels: number[];
  hasPermission: boolean | null;
  audioUri: string | null;
  isSimulatedFallback: boolean;
  error: string | null;
  requestPermission: () => Promise<boolean>;
  startRecording: () => Promise<boolean>;
  stopRecording: () => Promise<StopRecordingResult>;
  cancelRecording: () => Promise<void>;
}

/**
 * Normalizes a native dBFS metering reading (typically -160..0) to [0.08, 1.0].
 */
function normalizeDecibels(db: number): number {
  const clamped = Math.max(-58, Math.min(-4, db));
  const linear = (clamped + 58) / 54;
  return Math.max(0.08, Math.min(1, Math.pow(linear, 0.85)));
}

/**
 * Generates an organic 16-bar symmetric vocal spectrum around a target energy [0..1].
 * Creates natural syllabic movement so waveforms look crisp on both real mics and iOS Simulator.
 */
function synthesizeSpectrum(
  prev: number[],
  baseEnergy: number,
  phase: number,
  simulated: boolean
): number[] {
  const next: number[] = new Array(BAR_COUNT);
  const center = (BAR_COUNT - 1) / 2;

  // Syllabic cadence envelope when simulator does not emit real dBFS
  const cadence = simulated
    ? 0.24 +
      0.34 * Math.abs(Math.sin(phase * 1.15)) +
      0.22 * Math.abs(Math.sin(phase * 2.7 + 0.8)) +
      0.14 * Math.max(0, Math.sin(phase * 0.45))
    : baseEnergy;

  for (let i = 0; i < BAR_COUNT; i++) {
    const distNorm = Math.abs(i - center) / center; // 0 at center, 1 at edges
    const bellWeight = 1 - distNorm * 0.52;
    const harmonic =
      0.78 +
      0.22 * Math.sin(phase * (2.4 + (i % 5) * 0.55) + i * 0.72) +
      0.1 * Math.cos(phase * 4.1 - i * 1.1);
    const target = Math.max(0.1, Math.min(1, cadence * bellWeight * harmonic));
    // Smooth temporal interpolation so bars glide organically
    const smoothed = (prev[i] ?? 0.12) * 0.42 + target * 0.58;
    next[i] = Number(smoothed.toFixed(3));
  }

  return next;
}

export function useVoiceRecorder(): UseVoiceRecorderReturn {
  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    isMeteringEnabled: true,
  });

  const [isRecording, setIsRecording] = useState(false);
  const [durationSec, setDurationSec] = useState(0);
  const [meteringLevels, setMeteringLevels] = useState<number[]>(IDLE_LEVELS);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [isSimulatedFallback, setIsSimulatedFallback] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isRecordingRef = useRef(false);
  const nativeActiveRef = useRef(false);
  const startTimeRef = useRef<number>(0);
  const phaseRef = useRef<number>(0);
  const silentFramesRef = useRef<number>(0);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (Platform.OS === 'web') {
      setHasPermission(true);
      return true;
    }
    try {
      const response = await AudioModule.requestRecordingPermissionsAsync();
      setHasPermission(response.granted);
      return response.granted;
    } catch {
      // Allow graceful simulator fallback even if permission dialog isn't available
      setHasPermission(false);
      return false;
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    if (Platform.OS === 'web') {
      setHasPermission(true);
      return;
    }
    void AudioModule.getRecordingPermissionsAsync()
      .then((res) => {
        if (mounted) {
          setHasPermission(res.granted);
        }
      })
      .catch(() => {
        if (mounted) {
          setHasPermission(null);
        }
      });

    return () => {
      mounted = false;
      clearPolling();
      if (nativeActiveRef.current) {
        nativeActiveRef.current = false;
        void recorder.stop().catch(() => {});
      }
    };
  }, [clearPolling, recorder]);

  const startPolling = useCallback(() => {
    clearPolling();
    phaseRef.current = 0;
    silentFramesRef.current = 0;

    pollTimerRef.current = setInterval(() => {
      if (!isRecordingRef.current) {
        return;
      }

      const elapsed = Math.max(0, (Date.now() - startTimeRef.current) / 1000);
      setDurationSec(Number(elapsed.toFixed(1)));
      phaseRef.current += 0.24;

      let dbReading: number | undefined;
      if (nativeActiveRef.current) {
        try {
          const status = recorder.getStatus();
          if (typeof status.metering === 'number' && Number.isFinite(status.metering)) {
            dbReading = status.metering;
          }
        } catch {
          dbReading = undefined;
        }
      }

      // Detect iOS Simulator or muted hardware returning constant -160 dB / undefined
      const hasRealSignal =
        typeof dbReading === 'number' && dbReading > -115 && dbReading <= 0;

      if (!hasRealSignal) {
        silentFramesRef.current += 1;
      } else {
        silentFramesRef.current = 0;
      }

      const useSynthetic = !nativeActiveRef.current || silentFramesRef.current >= 6;
      const energy = hasRealSignal ? normalizeDecibels(dbReading as number) : 0.28;

      setMeteringLevels((prev) =>
        synthesizeSpectrum(prev, energy, phaseRef.current, useSynthetic)
      );
    }, POLL_INTERVAL_MS);
  }, [clearPolling, recorder]);

  const startRecording = useCallback(async (): Promise<boolean> => {
    if (isRecordingRef.current) {
      return true;
    }

    setError(null);
    setAudioUri(null);
    stopSpeaking();

    let granted = hasPermission === true;
    if (!granted) {
      granted = await requestPermission();
    }

    let nativeStarted = false;
    if (granted && Platform.OS !== 'web') {
      try {
        await AudioModule.setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
        await recorder.prepareToRecordAsync();
        recorder.record();
        nativeStarted = true;
      } catch (err) {
        // Gracefully degrade on iOS Simulator without audio input device
        nativeStarted = false;
        setError(
          err instanceof Error
            ? `Mic fallback active (${err.message})`
            : 'Mic fallback active'
        );
      }
    }

    nativeActiveRef.current = nativeStarted;
    setIsSimulatedFallback(!nativeStarted);
    isRecordingRef.current = true;
    startTimeRef.current = Date.now();
    setDurationSec(0);
    setIsRecording(true);
    startPolling();

    return true;
  }, [hasPermission, recorder, requestPermission, startPolling]);

  const stopRecording = useCallback(async (): Promise<StopRecordingResult> => {
    if (!isRecordingRef.current) {
      return { uri: audioUri, durationSec };
    }

    isRecordingRef.current = false;
    clearPolling();

    const finalDuration = Math.max(
      0.5,
      Number(((Date.now() - startTimeRef.current) / 1000).toFixed(1))
    );

    let capturedUri: string | null = null;
    if (nativeActiveRef.current) {
      nativeActiveRef.current = false;
      try {
        await recorder.stop();
        capturedUri = recorder.uri ?? recorder.getStatus().url ?? null;
      } catch {
        capturedUri = recorder.uri ?? null;
      }
      if (capturedUri && capturedUri.startsWith('/')) {
        capturedUri = `file://${capturedUri}`;
      }
      try {
        await AudioModule.setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        });
      } catch {
        // Ignore audio session restore failures on simulator
      }
    }

    setIsRecording(false);
    setDurationSec(finalDuration);
    setAudioUri(capturedUri);
    setMeteringLevels(IDLE_LEVELS);

    return { uri: capturedUri, durationSec: finalDuration };
  }, [audioUri, clearPolling, durationSec, recorder]);

  const cancelRecording = useCallback(async (): Promise<void> => {
    isRecordingRef.current = false;
    clearPolling();

    if (nativeActiveRef.current) {
      nativeActiveRef.current = false;
      try {
        await recorder.stop();
      } catch {
        // Ignore stop errors during cancellation
      }
      try {
        await AudioModule.setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        });
      } catch {
        // Ignore audio mode reset errors
      }
    }

    setIsRecording(false);
    setDurationSec(0);
    setAudioUri(null);
    setMeteringLevels(IDLE_LEVELS);
    setError(null);
  }, [clearPolling, recorder]);

  return {
    isRecording,
    durationSec,
    meteringLevels,
    hasPermission,
    audioUri,
    isSimulatedFallback,
    error,
    requestPermission,
    startRecording,
    stopRecording,
    cancelRecording,
  };
}
