import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import type { ThemeMode } from '../theme/tokens';

const STORAGE_KEY = 'vivavo_preferences_v1';

const memoryFallback = new Map<string, string>();

async function safeGetItem(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
      return memoryFallback.get(key) ?? null;
    }
    return await SecureStore.getItemAsync(key);
  } catch {
    return memoryFallback.get(key) ?? null;
  }
}

async function safeSetItem(key: string, value: string): Promise<void> {
  memoryFallback.set(key, value);
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
      return;
    }
    await SecureStore.setItemAsync(key, value);
  } catch {
    // Fallback already stored in memoryFallback
  }
}

export interface PreferencesData {
  themeMode: ThemeMode;
  holdToSpeak: boolean;
  showLiveTranscript: boolean;
  autoReadTts: boolean;
  ttsRate: number;
  hapticsEnabled: boolean;
  apiBaseUrl: string;
  hasSeenSwipeUpCoach: boolean;
  hasSeenSwipeRightCoach: boolean;
}

export interface PreferencesState extends PreferencesData {
  isHydrated: boolean;
  hydrate: () => Promise<void>;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  setHoldToSpeak: (enabled: boolean) => void;
  setShowLiveTranscript: (enabled: boolean) => void;
  setAutoReadTts: (enabled: boolean) => void;
  setTtsRate: (rate: number) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setApiBaseUrl: (url: string) => void;
  markSwipeUpCoachSeen: () => void;
  markSwipeRightCoachSeen: () => void;
  resetCoaches: () => void;
  updatePreferences: (patch: Partial<PreferencesData>) => void;
}

const PRODUCTION_API_URL = 'https://vivavoce-api.vercel.app';
const DEFAULT_API_URL =
  (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_API_URL) ||
  PRODUCTION_API_URL;

const DEFAULT_PREFERENCES: PreferencesData = {
  themeMode: 'dark',
  holdToSpeak: false,
  showLiveTranscript: true,
  autoReadTts: false,
  ttsRate: 1.05,
  hapticsEnabled: true,
  apiBaseUrl: DEFAULT_API_URL,
  hasSeenSwipeUpCoach: false,
  hasSeenSwipeRightCoach: false,
};

function extractPersistable(state: PreferencesState): PreferencesData {
  return {
    themeMode: state.themeMode,
    holdToSpeak: state.holdToSpeak,
    showLiveTranscript: state.showLiveTranscript,
    autoReadTts: state.autoReadTts,
    ttsRate: state.ttsRate,
    hapticsEnabled: state.hapticsEnabled,
    apiBaseUrl: state.apiBaseUrl,
    hasSeenSwipeUpCoach: state.hasSeenSwipeUpCoach,
    hasSeenSwipeRightCoach: state.hasSeenSwipeRightCoach,
  };
}

function persistState(state: PreferencesState): void {
  const payload = JSON.stringify(extractPersistable(state));
  void safeSetItem(STORAGE_KEY, payload);
}

export const usePreferencesStore = create<PreferencesState>((set, get) => ({
  ...DEFAULT_PREFERENCES,
  isHydrated: false,

  hydrate: async () => {
    try {
      const raw = await safeGetItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PreferencesData>;
        set((prev) => ({
          ...prev,
          themeMode: parsed.themeMode === 'light' ? 'light' : 'dark',
          holdToSpeak: typeof parsed.holdToSpeak === 'boolean' ? parsed.holdToSpeak : prev.holdToSpeak,
          showLiveTranscript:
            typeof parsed.showLiveTranscript === 'boolean'
              ? parsed.showLiveTranscript
              : prev.showLiveTranscript,
          autoReadTts: typeof parsed.autoReadTts === 'boolean' ? parsed.autoReadTts : prev.autoReadTts,
          ttsRate:
            typeof parsed.ttsRate === 'number' && parsed.ttsRate >= 0.6 && parsed.ttsRate <= 2.0
              ? parsed.ttsRate
              : prev.ttsRate,
          hapticsEnabled:
            typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : prev.hapticsEnabled,
          apiBaseUrl:
            typeof parsed.apiBaseUrl === 'string' && parsed.apiBaseUrl.trim().length > 0
              ? !__DEV__ && /localhost|127\.0\.0\.1/i.test(parsed.apiBaseUrl)
                ? PRODUCTION_API_URL
                : parsed.apiBaseUrl.trim()
              : prev.apiBaseUrl,
          hasSeenSwipeUpCoach:
            typeof parsed.hasSeenSwipeUpCoach === 'boolean'
              ? parsed.hasSeenSwipeUpCoach
              : prev.hasSeenSwipeUpCoach,
          hasSeenSwipeRightCoach:
            typeof parsed.hasSeenSwipeRightCoach === 'boolean'
              ? parsed.hasSeenSwipeRightCoach
              : prev.hasSeenSwipeRightCoach,
          isHydrated: true,
        }));
        return;
      }
    } catch {
      // Ignore corrupt storage and fall back to defaults
    }
    set({ isHydrated: true });
  },

  setThemeMode: (themeMode) => {
    set({ themeMode });
    persistState(get());
  },

  toggleTheme: () => {
    const next: ThemeMode = get().themeMode === 'dark' ? 'light' : 'dark';
    set({ themeMode: next });
    persistState(get());
  },

  setHoldToSpeak: (holdToSpeak) => {
    set({ holdToSpeak });
    persistState(get());
  },

  setShowLiveTranscript: (showLiveTranscript) => {
    set({ showLiveTranscript });
    persistState(get());
  },

  setAutoReadTts: (autoReadTts) => {
    set({ autoReadTts });
    persistState(get());
  },

  setTtsRate: (rate) => {
    const clamped = Math.max(0.75, Math.min(1.6, Math.round(rate * 20) / 20));
    set({ ttsRate: clamped });
    persistState(get());
  },

  setHapticsEnabled: (hapticsEnabled) => {
    set({ hapticsEnabled });
    persistState(get());
  },

  setApiBaseUrl: (url) => {
    const cleaned = url.trim().replace(/\/+$/, '');
    set({ apiBaseUrl: cleaned || DEFAULT_API_URL });
    persistState(get());
  },

  markSwipeUpCoachSeen: () => {
    if (!get().hasSeenSwipeUpCoach) {
      set({ hasSeenSwipeUpCoach: true });
      persistState(get());
    }
  },

  markSwipeRightCoachSeen: () => {
    if (!get().hasSeenSwipeRightCoach) {
      set({ hasSeenSwipeRightCoach: true });
      persistState(get());
    }
  },

  resetCoaches: () => {
    set({ hasSeenSwipeUpCoach: false, hasSeenSwipeRightCoach: false });
    persistState(get());
  },

  updatePreferences: (patch) => {
    set((prev) => ({ ...prev, ...patch }));
    persistState(get());
  },
}));

export const preferencesStore = usePreferencesStore;
