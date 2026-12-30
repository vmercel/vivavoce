import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

const STUDY_STORAGE_KEY = 'vivavo_lesson_study_v1';
const memoryFallback = new Map<string, string>();

interface PersistedLessonStudy {
  bookmarksByDomain: Record<string, string[]>;
  reviewQueueByDomain: Record<string, string[]>;
  gotItByDomain: Record<string, string[]>;
}

async function safeGet(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return typeof window !== 'undefined' && window.localStorage
        ? window.localStorage.getItem(key)
        : (memoryFallback.get(key) ?? null);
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
    // Captured in memoryFallback
  }
}

export interface LessonStudyState extends PersistedLessonStudy {
  isHydrated: boolean;
  hydrate: () => Promise<void>;
  toggleBookmark: (domainSlug: string, lessonId: string) => boolean;
  markGotIt: (domainSlug: string, lessonId: string) => void;
  markReviewAgain: (domainSlug: string, lessonId: string) => void;
}

function persistState(state: PersistedLessonStudy): void {
  void safeSet(STUDY_STORAGE_KEY, JSON.stringify(state));
}

export const useLessonStudyStore = create<LessonStudyState>((set, get) => ({
  bookmarksByDomain: {},
  reviewQueueByDomain: {},
  gotItByDomain: {},
  isHydrated: false,

  hydrate: async () => {
    if (get().isHydrated) return;
    try {
      const raw = await safeGet(STUDY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedLessonStudy>;
        set({
          bookmarksByDomain: parsed.bookmarksByDomain ?? {},
          reviewQueueByDomain: parsed.reviewQueueByDomain ?? {},
          gotItByDomain: parsed.gotItByDomain ?? {},
          isHydrated: true,
        });
        return;
      }
    } catch {
      // Ignore corrupt local state
    }
    set({ isHydrated: true });
  },

  toggleBookmark: (domainSlug: string, lessonId: string) => {
    const prev = get().bookmarksByDomain[domainSlug] ?? [];
    const exists = prev.includes(lessonId);
    const nextList = exists ? prev.filter((id) => id !== lessonId) : [...prev, lessonId];
    const nextBookmarks = { ...get().bookmarksByDomain, [domainSlug]: nextList };
    set({ bookmarksByDomain: nextBookmarks });
    persistState({
      bookmarksByDomain: nextBookmarks,
      reviewQueueByDomain: get().reviewQueueByDomain,
      gotItByDomain: get().gotItByDomain,
    });
    return !exists;
  },

  markGotIt: (domainSlug: string, lessonId: string) => {
    const prevGot = get().gotItByDomain[domainSlug] ?? [];
    const nextGot = prevGot.includes(lessonId) ? prevGot : [...prevGot, lessonId];
    const prevReview = get().reviewQueueByDomain[domainSlug] ?? [];
    const nextReview = prevReview.filter((id) => id !== lessonId);
    const nextGotMap = { ...get().gotItByDomain, [domainSlug]: nextGot };
    const nextReviewMap = { ...get().reviewQueueByDomain, [domainSlug]: nextReview };
    set({ gotItByDomain: nextGotMap, reviewQueueByDomain: nextReviewMap });
    persistState({
      bookmarksByDomain: get().bookmarksByDomain,
      reviewQueueByDomain: nextReviewMap,
      gotItByDomain: nextGotMap,
    });
  },

  markReviewAgain: (domainSlug: string, lessonId: string) => {
    const prevReview = get().reviewQueueByDomain[domainSlug] ?? [];
    const nextReview = prevReview.includes(lessonId) ? prevReview : [...prevReview, lessonId];
    const prevGot = get().gotItByDomain[domainSlug] ?? [];
    const nextGot = prevGot.filter((id) => id !== lessonId);
    const nextReviewMap = { ...get().reviewQueueByDomain, [domainSlug]: nextReview };
    const nextGotMap = { ...get().gotItByDomain, [domainSlug]: nextGot };
    set({ reviewQueueByDomain: nextReviewMap, gotItByDomain: nextGotMap });
    persistState({
      bookmarksByDomain: get().bookmarksByDomain,
      reviewQueueByDomain: nextReviewMap,
      gotItByDomain: nextGotMap,
    });
  },
}));
