import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { usePreferencesStore } from '../stores/preferencesStore';
import { DARK_THEME, LIGHT_THEME, type ThemeMode, type ThemePalette } from './tokens';

export interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  colors: ThemePalette;
  theme: ThemePalette;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export interface ThemeProviderProps {
  children: React.ReactNode;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const mode = usePreferencesStore((s) => s.themeMode);
  const isHydrated = usePreferencesStore((s) => s.isHydrated);
  const hydrate = usePreferencesStore((s) => s.hydrate);
  const setThemeMode = usePreferencesStore((s) => s.setThemeMode);
  const toggleTheme = usePreferencesStore((s) => s.toggleTheme);

  useEffect(() => {
    if (!isHydrated) {
      void hydrate();
    }
  }, [isHydrated, hydrate]);

  const value = useMemo<ThemeContextValue>(() => {
    const palette = mode === 'light' ? LIGHT_THEME : DARK_THEME;
    return {
      mode,
      isDark: mode === 'dark',
      colors: palette,
      theme: palette,
      setThemeMode,
      toggleTheme,
    };
  }, [mode, setThemeMode, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * Returns the active Vivavo Obsidian Dark or Light palette.
 * Safe to invoke even outside <ThemeProvider> because it falls back directly to preferencesStore.
 */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  const mode = usePreferencesStore((s) => s.themeMode);
  const setThemeMode = usePreferencesStore((s) => s.setThemeMode);
  const toggleTheme = usePreferencesStore((s) => s.toggleTheme);

  return useMemo(() => {
    if (ctx) {
      return ctx;
    }
    const palette = mode === 'light' ? LIGHT_THEME : DARK_THEME;
    return {
      mode,
      isDark: mode === 'dark',
      colors: palette,
      theme: palette,
      setThemeMode,
      toggleTheme,
    };
  }, [ctx, mode, setThemeMode, toggleTheme]);
}
