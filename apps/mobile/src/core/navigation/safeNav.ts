import type { Href } from 'expo-router';

export interface SafeCloseRouter {
  canGoBack: () => boolean;
  back: () => void;
  replace: (href: Href) => void;
}

/**
 * Safely closes the active screen back to the previous route in the stack,
 * falling back cleanly to `fallbackHref` (default `/(tabs)`) when the stack
 * has no back history (e.g. after `router.replace`, deep links, or reloads).
 */
export function safeCloseScreen(
  router: SafeCloseRouter,
  fallbackHref: Href = '/(tabs)' as Href
): void {
  try {
    if (router.canGoBack()) {
      router.back();
      return;
    }
  } catch {
    // Fall through to deterministic replace
  }
  router.replace(fallbackHref);
}
