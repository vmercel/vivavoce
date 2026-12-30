import React, { useEffect, useState } from 'react';
import { LogBox, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import {
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@expo-google-fonts/inter';
import {
  JetBrainsMono_500Medium,
  JetBrainsMono_700Bold,
} from '@expo-google-fonts/jetbrains-mono';
import {
  Stack,
  useRootNavigationState,
  useRouter,
  useSegments,
  type Href,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import {
  ThemeProvider,
  useAuthStore,
  usePreferencesStore,
  useTheme,
} from '../src/core';
import { VivavoLaunchSplash } from '../src/features/shared/BrandMark';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

void SplashScreen.preventAutoHideAsync().catch(() => {});
LogBox.ignoreLogs(['has a shadow set but cannot calculate shadow efficiently']);

function AppNavigator() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const segments = useSegments();
  const rootNavState = useRootNavigationState();

  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const isOnboarded = useAuthStore((s) => s.isOnboarded);
  const isAuthHydrated = useAuthStore((s) => s.isHydrated);
  const hydrateAuth = useAuthStore((s) => s.hydrate);

  const isPrefsHydrated = usePreferencesStore((s) => s.isHydrated);
  const hydratePrefs = usePreferencesStore((s) => s.hydrate);

  const [fontsLoaded, fontError] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    JetBrainsMono_500Medium,
    JetBrainsMono_700Bold,
  });

  useEffect(() => {
    if (!isPrefsHydrated) {
      void hydratePrefs();
    }
    if (!isAuthHydrated) {
      void hydrateAuth();
    }
  }, [hydrateAuth, hydratePrefs, isAuthHydrated, isPrefsHydrated]);

  const isReady = isAuthHydrated && isPrefsHydrated && (fontsLoaded || Boolean(fontError));

  useEffect(() => {
    if (isReady) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [isReady]);

  useEffect(() => {
    if (!isReady || !rootNavState?.key) {
      return;
    }

    const segmentList = segments as string[];
    const firstSegment = segmentList[0];
    const secondSegment = segmentList[1];
    const inAuthGroup = firstSegment === '(auth)';
    const onOnboarding = inAuthGroup && secondSegment === 'onboarding';
    const isAuthenticated = Boolean(token && user);

    if (!isAuthenticated) {
      if (!inAuthGroup || onOnboarding) {
        router.replace('/(auth)/login' as Href);
      }
      return;
    }

    if (!isOnboarded) {
      if (!onOnboarding) {
        router.replace('/(auth)/onboarding' as Href);
      }
      return;
    }

    if (inAuthGroup) {
      router.replace('/(tabs)' as Href);
    }
  }, [isOnboarded, isReady, rootNavState?.key, router, segments, token, user]);

  return (
    <View style={[styles.bootContainer, { backgroundColor: colors.bg }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {isReady ? (
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: 'fade',
          }}
        >
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="lesson/[domainSlug]"
            options={{
              presentation: 'fullScreenModal',
              animation: 'slide_from_bottom',
              headerShown: false,
              gestureEnabled: false,
            }}
          />
          <Stack.Screen
            name="session/[domainSlug]"
            options={{
              presentation: 'fullScreenModal',
              animation: 'slide_from_bottom',
              headerShown: false,
              gestureEnabled: false,
            }}
          />
        </Stack>
      ) : null}
      <VivavoLaunchSplash isAppReady={isReady} />
    </View>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AppNavigator />
        </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  bootContainer: {
    flex: 1,
  },
});
