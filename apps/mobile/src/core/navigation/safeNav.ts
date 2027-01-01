import type { Href } from 'expo-router';

export interface SafeCloseRouter {
  canGoBack: () => boolean;
  back: () => void;
  replace: (href: Href) => void;
  dismissTo?: (href: Href) => void;
  dismissAll?: () => void;
  canDismiss?: () => boolean;
  navigate?: (href: Href) => void;
}

/**
 * Safely closes a screen back to the previous route in the stack,
 * falling back cleanly to `fallbackHref` when there is no back history
 * (e.g. after `router.replace`, deep links, or reloads).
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

/**
 * Deterministically dismisses all stacked lesson/session screens in one tap
 * and returns directly to the Home tab shell (`/(tabs)`).
 *
 * 1. When stacked above `(tabs)` (`canDismiss()` is true), dispatches `POP_TO_TOP`
 *    via `dismissAll()` to unwind every stacked lesson/session screen in a single
 *    native transition while preserving the active tab (Dojo, Domains, Arena, Progress).
 * 2. When opened via cold deep link or replaced root (`canDismiss()` is false),
 *    falls back to `dismissTo('/(tabs)')` / `replace('/(tabs)')`.
 */
export function closeToHome(
  router: SafeCloseRouter,
  homeHref: Href = '/(tabs)' as Href
): void {
  try {
    if (typeof router.canDismiss === 'function' && router.canDismiss()) {
      router.dismissAll?.();
      return;
    }
  } catch {
    // Fall through to dismissTo / replace
  }

  try {
    if (typeof router.dismissTo === 'function') {
      router.dismissTo(homeHref);
      return;
    }
  } catch {
    // Fall through to deterministic replace
  }

  router.replace(homeHref);
}
