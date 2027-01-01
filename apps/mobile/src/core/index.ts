// Theme & Design Tokens
export {
  FONTS,
  AURORA_GRADIENTS,
  DARK_THEME,
  LIGHT_THEME,
  RANK_COLORS,
  DOMAIN_COLORS,
  LEVEL_COLORS,
  SPACING,
  RADII,
  MONO_FONT,
  TYPOGRAPHY,
  getDomainColor,
  type ThemeMode,
  type ThemePalette,
  type RankColorToken,
  type DomainColorToken,
  type LevelColorToken,
} from './theme/tokens';

export {
  ThemeProvider,
  useTheme,
  type ThemeContextValue,
  type ThemeProviderProps,
} from './theme/ThemeProvider';

// Haptics
export { haptics } from './haptics/haptics';

// Navigation
export { closeToHome, safeCloseScreen } from './navigation/safeNav';

// Audio & Voice
export { speakText, stopSpeaking, isSpeakingAsync, type SpeakOptions } from './audio/tts';
export {
  useVoiceRecorder,
  type StopRecordingResult,
  type UseVoiceRecorderReturn,
} from './audio/useVoiceRecorder';

// Stores
export {
  usePreferencesStore,
  preferencesStore,
  type PreferencesData,
  type PreferencesState,
} from './stores/preferencesStore';

export {
  useAuthStore,
  authStore,
  type OnboardingPayload,
  type AuthState,
} from './stores/authStore';

export {
  useLessonStudyStore,
  type LessonStudyState,
} from './stores/lessonStudyStore';

// API & Supabase
export {
  apiClient,
  ApiError,
  setAuthTokenGetter,
  type UserProfile,
  type AuthResponse,
  type OtpRequestResponse,
  type OtpVerifyResponse,
  type UpdateProfilePatch,
  type DomainCatalogItem,
  type DomainLessonsResponse,
  type DeckResponse,
  type TranscribeResponse,
  type LeaderboardEntry,
  type MockInterviewTrack,
  type LeaderboardResponse,
} from './api/client';

export { supabase, isSupabaseConfigured } from './api/supabase';
