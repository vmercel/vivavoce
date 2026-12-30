import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import {
  apiClient,
  setAuthTokenGetter,
  type OtpRequestResponse,
  type OtpVerifyResponse,
  type UpdateProfilePatch,
  type UserProfile,
} from '../api/client';

export interface PendingOtpSignupDraft {
  displayName: string;
  email: string;
  password: string;
  referralCode?: string;
}

/** Kept strictly in volatile RAM so passwords never enter URL params or disk storage. */
let pendingSignupDraft: PendingOtpSignupDraft | null = null;

const AUTH_STORAGE_KEY = 'vivavo_auth_session_v1';
const memoryFallback = new Map<string, string>();

interface PersistedAuthPayload {
  token: string | null;
  user: UserProfile | null;
  isOnboarded: boolean;
}

async function safeGet(key: string): Promise<string | null> {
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

async function safeSet(key: string, value: string): Promise<void> {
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
    // Already captured in memoryFallback
  }
}

async function safeDelete(key: string): Promise<void> {
  memoryFallback.delete(key);
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
      }
      return;
    }
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Ignore secure store deletion errors
  }
}

export interface OnboardingPayload {
  displayName?: string;
  targetRole: string;
  targetDomains: string[];
  targetInterviewDate?: string | null;
  dailyGoalMinutes: number;
}

export interface AuthState {
  user: UserProfile | null;
  token: string | null;
  isOnboarded: boolean;
  isHydrated: boolean;
  hydrate: () => Promise<void>;
  signInGuest: (displayName?: string) => Promise<UserProfile>;
  signInEmail: (email: string, password: string) => Promise<UserProfile>;
  requestSignupOtp: (draft: PendingOtpSignupDraft) => Promise<OtpRequestResponse>;
  resendPendingSignupOtp: () => Promise<OtpRequestResponse>;
  verifySignupOtp: (email: string, code: string) => Promise<OtpVerifyResponse>;
  requestLoginOtp: (email: string) => Promise<OtpRequestResponse>;
  verifyLoginOtp: (email: string, code: string) => Promise<OtpVerifyResponse>;
  clearPendingSignupDraft: () => void;
  completeOnboarding: (payload: OnboardingPayload) => Promise<UserProfile>;
  updateProfile: (patch: UpdateProfilePatch) => Promise<UserProfile>;
  signOut: () => Promise<void>;
}

function persistAuth(payload: PersistedAuthPayload): void {
  void safeSet(AUTH_STORAGE_KEY, JSON.stringify(payload));
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  isOnboarded: false,
  isHydrated: false,

  hydrate: async () => {
    try {
      const raw = await safeGet(AUTH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedAuthPayload>;
        const token = typeof parsed.token === 'string' ? parsed.token : null;
        const user = parsed.user ?? null;
        const isOnboarded = Boolean(parsed.isOnboarded);
        set({ token, user, isOnboarded, isHydrated: true });

        // Quietly refresh user profile from backend if token exists
        if (token) {
          void apiClient
            .getMe()
            .then((freshUser) => {
              set({ user: freshUser });
              persistAuth({
                token: get().token,
                user: freshUser,
                isOnboarded: get().isOnboarded,
              });
            })
            .catch(() => {
              // Keep cached profile if offline
            });
        }
        return;
      }
    } catch {
      // Ignore corrupt session payload
    }
    set({ isHydrated: true });
  },

  signInGuest: async (displayName?: string) => {
    try {
      const res = await apiClient.loginGuest(displayName);
      const nextOnboarded = Boolean(
        res.user.targetDomains && res.user.targetDomains.length > 0 && res.user.targetRole
      );
      set({
        token: res.token,
        user: res.user,
        isOnboarded: nextOnboarded,
        isHydrated: true,
      });
      persistAuth({ token: res.token, user: res.user, isOnboarded: nextOnboarded });
      return res.user;
    } catch {
      // Graceful offline/local guest fallback so demo & simulator flows never block
      const fallbackUser: UserProfile = {
        id: `guest_${Date.now()}`,
        displayName: displayName?.trim() || 'Guest Engineer',
        email: null,
        targetRole: 'ML / AI Engineer',
        targetDomains: ['python', 'ml', 'genai'],
        targetInterviewDate: null,
        dailyGoalMinutes: 15,
        isGuest: true,
      };
      const fallbackToken = `local-guest-${Date.now()}`;
      set({
        token: fallbackToken,
        user: fallbackUser,
        isOnboarded: false,
        isHydrated: true,
      });
      persistAuth({ token: fallbackToken, user: fallbackUser, isOnboarded: false });
      return fallbackUser;
    }
  },

  signInEmail: async (email: string, password: string) => {
    const res = await apiClient.loginEmail(email, password);
    const nextOnboarded = Boolean(
      res.user.targetDomains && res.user.targetDomains.length > 0 && res.user.targetRole
    );
    set({
      token: res.token,
      user: res.user,
      isOnboarded: nextOnboarded,
      isHydrated: true,
    });
    persistAuth({ token: res.token, user: res.user, isOnboarded: nextOnboarded });
    return res.user;
  },

  requestSignupOtp: async (draft: PendingOtpSignupDraft) => {
    const res = await apiClient.requestSignupOtp(draft);
    pendingSignupDraft = {
      displayName: draft.displayName.trim(),
      email: draft.email.trim().toLowerCase(),
      password: draft.password,
      referralCode: draft.referralCode?.trim() || undefined,
    };
    return res;
  },

  resendPendingSignupOtp: async () => {
    if (!pendingSignupDraft) {
      throw new Error('Sign-up session expired. Please return and re-enter your details.');
    }
    return apiClient.requestSignupOtp(pendingSignupDraft);
  },

  verifySignupOtp: async (email: string, code: string) => {
    const res = await apiClient.verifySignupOtp(email, code);
    pendingSignupDraft = null;
    const nextOnboarded = !res.isNewUser && Boolean(
      res.user.targetDomains && res.user.targetDomains.length > 0 && res.user.targetRole
    );
    set({
      token: res.token,
      user: res.user,
      isOnboarded: nextOnboarded,
      isHydrated: true,
    });
    persistAuth({ token: res.token, user: res.user, isOnboarded: nextOnboarded });
    return res;
  },

  requestLoginOtp: async (email: string) => {
    return apiClient.requestLoginOtp(email);
  },

  verifyLoginOtp: async (email: string, code: string) => {
    const res = await apiClient.verifyLoginOtp(email, code);
    const nextOnboarded = !res.isNewUser && Boolean(
      res.user.targetDomains && res.user.targetDomains.length > 0 && res.user.targetRole
    );
    set({
      token: res.token,
      user: res.user,
      isOnboarded: nextOnboarded,
      isHydrated: true,
    });
    persistAuth({ token: res.token, user: res.user, isOnboarded: nextOnboarded });
    return res;
  },

  clearPendingSignupDraft: () => {
    pendingSignupDraft = null;
  },

  completeOnboarding: async (payload: OnboardingPayload) => {
    const currentUser = get().user;
    const patch: UpdateProfilePatch = {
      ...(payload.displayName ? { displayName: payload.displayName } : {}),
      targetRole: payload.targetRole,
      targetDomains: payload.targetDomains,
      targetInterviewDate: payload.targetInterviewDate ?? null,
      dailyGoalMinutes: payload.dailyGoalMinutes,
    };

    let updatedUser: UserProfile;
    try {
      updatedUser = await apiClient.updateMe(patch);
    } catch {
      updatedUser = {
        id: currentUser?.id ?? `guest_${Date.now()}`,
        displayName: payload.displayName ?? currentUser?.displayName ?? 'VivaVoce Candidate',
        email: currentUser?.email ?? null,
        targetRole: payload.targetRole,
        targetDomains: payload.targetDomains,
        targetInterviewDate: payload.targetInterviewDate ?? null,
        dailyGoalMinutes: payload.dailyGoalMinutes,
        isGuest: currentUser?.isGuest ?? true,
      };
    }

    set({ user: updatedUser, isOnboarded: true });
    persistAuth({ token: get().token, user: updatedUser, isOnboarded: true });
    return updatedUser;
  },

  updateProfile: async (patch: UpdateProfilePatch) => {
    const currentUser = get().user;
    let updatedUser: UserProfile;
    try {
      updatedUser = await apiClient.updateMe(patch);
    } catch {
      if (!currentUser) {
        throw new Error('Cannot update profile when signed out');
      }
      updatedUser = { ...currentUser, ...patch };
    }

    set({ user: updatedUser });
    persistAuth({
      token: get().token,
      user: updatedUser,
      isOnboarded: get().isOnboarded,
    });
    return updatedUser;
  },

  signOut: async () => {
    set({ user: null, token: null, isOnboarded: false });
    await safeDelete(AUTH_STORAGE_KEY);
  },
}));

// Register live token accessor with apiClient without circular import issues
setAuthTokenGetter(() => useAuthStore.getState().token);

export const authStore = useAuthStore;
