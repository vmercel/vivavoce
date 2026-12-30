import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import {
  ArrowRight,
  Code2,
  Gift,
  KeyRound,
  Layers,
  Lock,
  Mail,
  Mic,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react-native';

import {
  ApiError,
  haptics,
  isSupabaseConfigured,
  RADII,
  supabase,
  TYPOGRAPHY,
  useAuthStore,
  useTheme,
} from '../../src/core';
import { AnimatedButton, GlassCard } from '../../src/ui';
import { VivavoLogoMark } from '../../src/features/shared/BrandMark';

const FEATURE_PILLS = [
  { label: 'Voice-First', icon: Mic, color: '#06E5C3' },
  { label: 'Strict Grading', icon: ShieldCheck, color: '#FBBF24' },
  { label: '7 Domains', icon: Layers, color: '#A78BFA' },
] as const;

type AuthMode = 'signup' | 'signin';
type SignInMethod = 'password' | 'otp';
type SocialProvider = 'apple' | 'google' | 'github';

export default function LoginScreen() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ autoGuest?: string }>();
  const signInGuest = useAuthStore((s) => s.signInGuest);
  const signInEmail = useAuthStore((s) => s.signInEmail);
  const requestSignupOtp = useAuthStore((s) => s.requestSignupOtp);
  const requestLoginOtp = useAuthStore((s) => s.requestLoginOtp);

  useEffect(() => {
    if (__DEV__ && params.autoGuest === '1') {
      void signInGuest()
        .then(() => {
          router.replace('/(tabs)' as Href);
        })
        .catch(() => {});
    }
  }, [params.autoGuest, router, signInGuest]);

  const [mode, setMode] = useState<AuthMode>('signup');
  const [signInMethod, setSignInMethod] = useState<SignInMethod>('password');

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');

  const [loadingPrimary, setLoadingPrimary] = useState(false);
  const [loadingGuest, setLoadingGuest] = useState(false);
  const [loadingSocial, setLoadingSocial] = useState<SocialProvider | null>(null);

  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);

  const isBusy = loadingPrimary || loadingGuest || loadingSocial !== null;

  const navigateAfterAuth = () => {
    const onboarded = useAuthStore.getState().isOnboarded;
    router.replace((onboarded ? '/(tabs)' : '/(auth)/onboarding') as Href);
  };

  const switchMode = (next: AuthMode) => {
    if (next === mode) return;
    haptics.tick();
    setMode(next);
    setErrorBanner(null);
    setInfoBanner(null);
  };

  const handleSignUpRequestOtp = async () => {
    if (isBusy) return;
    const trimmedName = displayName.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setErrorBanner('Enter your name (at least 2 characters).');
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorBanner('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorBanner('Choose a password of at least 6 characters.');
      return;
    }

    setErrorBanner(null);
    setInfoBanner(null);
    setLoadingPrimary(true);

    try {
      const res = await requestSignupOtp({
        displayName: trimmedName,
        email: trimmedEmail,
        password,
        referralCode: referralCode.trim() || undefined,
      });

      haptics.buttonPress();
      router.push({
        pathname: '/(auth)/verify-otp',
        params: {
          email: res.email,
          purpose: 'signup',
          delivery: res.delivery,
          ...(res.devOtpCode ? { devOtpCode: res.devOtpCode } : {}),
        },
      } as Href);
    } catch (err) {
      haptics.errorShake();
      if (err instanceof ApiError && err.status === 0) {
        setErrorBanner('API server unreachable. Check connection or try Guest Mode below.');
      } else if (err instanceof ApiError && err.code === 'EMAIL_EXISTS') {
        setErrorBanner(err.message);
        setMode('signin');
      } else {
        setErrorBanner(err instanceof Error ? err.message : 'Could not send verification code.');
      }
    } finally {
      setLoadingPrimary(false);
    }
  };

  const handleEmailSignIn = async () => {
    if (isBusy) return;
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorBanner('Enter a valid email address.');
      return;
    }

    setErrorBanner(null);
    setInfoBanner(null);
    setLoadingPrimary(true);

    try {
      if (signInMethod === 'otp') {
        const res = await requestLoginOtp(trimmedEmail);
        haptics.buttonPress();
        router.push({
          pathname: '/(auth)/verify-otp',
          params: {
            email: res.email,
            purpose: 'login',
            delivery: res.delivery,
            ...(res.devOtpCode ? { devOtpCode: res.devOtpCode } : {}),
          },
        } as Href);
        return;
      }

      if (password.length < 4) {
        setErrorBanner('Enter your password (at least 4 characters).');
        setLoadingPrimary(false);
        return;
      }

      await signInEmail(trimmedEmail, password);
      haptics.rankSlam();
      navigateAfterAuth();
    } catch (err) {
      haptics.errorShake();
      if (err instanceof ApiError && err.status === 0) {
        setErrorBanner('API server unreachable. Check connection or try Guest Mode below.');
      } else {
        setErrorBanner(err instanceof Error ? err.message : 'Sign-in failed. Please retry.');
      }
    } finally {
      setLoadingPrimary(false);
    }
  };

  const handleGuestStart = async () => {
    if (isBusy) return;
    setErrorBanner(null);
    setInfoBanner(null);
    setLoadingGuest(true);
    try {
      await signInGuest();
      haptics.rankSlam();
      navigateAfterAuth();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to start guest session.');
    } finally {
      setLoadingGuest(false);
    }
  };

  const handleSocialSignIn = async (provider: SocialProvider) => {
    if (isBusy) return;
    haptics.buttonPress();
    setErrorBanner(null);
    setInfoBanner(null);
    setLoadingSocial(provider);

    const providerLabel =
      provider === 'apple' ? 'Apple' : provider === 'google' ? 'Google' : 'GitHub';

    try {
      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase.auth.signInWithOAuth({ provider });
        if (error) throw error;
        setInfoBanner(`Continue ${providerLabel} verification in your browser.`);
      } else {
        await signInGuest(`${providerLabel} Candidate`);
        haptics.rankSlam();
        navigateAfterAuth();
      }
    } catch {
      await signInGuest(`${providerLabel} Candidate`);
      navigateAfterAuth();
    } finally {
      setLoadingSocial(null);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      {/* Midnight Aurora Ambient Backdrop */}
      <LinearGradient
        pointerEvents="none"
        colors={
          isDark
            ? [
                'rgba(6, 229, 195, 0.22)',
                'rgba(139, 92, 246, 0.16)',
                'rgba(14, 165, 233, 0.08)',
                'rgba(9, 12, 18, 0)',
              ]
            : [
                'rgba(0, 168, 143, 0.16)',
                'rgba(124, 58, 237, 0.10)',
                'rgba(2, 132, 199, 0.05)',
                'rgba(243, 246, 251, 0)',
              ]
        }
        locations={[0, 0.34, 0.68, 1]}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={styles.topAtmosphere}
      />

      <LinearGradient
        pointerEvents="none"
        colors={
          isDark
            ? ['rgba(9, 12, 18, 0)', 'rgba(139, 92, 246, 0.09)', 'rgba(6, 229, 195, 0.08)']
            : ['rgba(243, 246, 251, 0)', 'rgba(124, 58, 237, 0.05)', 'rgba(0, 168, 143, 0.06)']
        }
        locations={[0, 0.55, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.bottomAtmosphere}
      />

      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Compact Hero Emblem & Tagline */}
            <Animated.View entering={FadeInDown.duration(460)} style={styles.heroBlock}>
              <VivavoLogoMark size={68} showGlow />

              <View style={styles.brandRow}>
                <Text style={[TYPOGRAPHY.hero, styles.brandTitle, { color: colors.text }]}>
                  VivaVoce
                </Text>
                <View
                  style={[
                    styles.betaPill,
                    {
                      backgroundColor: colors.primaryGlow,
                      borderColor: colors.primary,
                    },
                  ]}
                >
                  <Sparkles size={10} color={colors.primary} />
                  <Text style={[styles.betaText, { color: colors.primary }]}>
                    BAR RAISER
                  </Text>
                </View>
              </View>

              <Text style={[styles.tagline, { color: colors.text }]}>
                Speak it right. Earn the bar.
              </Text>

              <View style={styles.pillsWrap}>
                {FEATURE_PILLS.map((pill) => {
                  const Icon = pill.icon;
                  return (
                    <View
                      key={pill.label}
                      style={[
                        styles.featurePill,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Icon size={12} color={pill.color} strokeWidth={2.4} />
                      <Text style={[styles.featurePillText, { color: colors.text }]}>
                        {pill.label}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </Animated.View>

            {/* Primary Email Sign Up / Sign In Card */}
            <Animated.View entering={FadeInUp.delay(100).duration(480)} style={styles.actionsStack}>
              <GlassCard elevated padding={16}>
                {/* Segmented Toggle: Sign Up | Sign In */}
                <View
                  style={[
                    styles.segmentedTrack,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Pressable
                    onPress={() => switchMode('signup')}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: mode === 'signup' }}
                    testID="tab-signup"
                    style={[
                      styles.segmentedBtn,
                      mode === 'signup' && {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.primary,
                        borderWidth: 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentedLabel,
                        { color: mode === 'signup' ? colors.primary : colors.textSecondary },
                      ]}
                    >
                      Sign Up
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => switchMode('signin')}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: mode === 'signin' }}
                    testID="tab-signin"
                    style={[
                      styles.segmentedBtn,
                      mode === 'signin' && {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.primary,
                        borderWidth: 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentedLabel,
                        { color: mode === 'signin' ? colors.primary : colors.textSecondary },
                      ]}
                    >
                      Sign In
                    </Text>
                  </Pressable>
                </View>

                {/* Banners */}
                {errorBanner ? (
                  <View
                    style={[
                      styles.banner,
                      {
                        backgroundColor: colors.dangerGlow,
                        borderColor: colors.danger,
                      },
                    ]}
                  >
                    <Text style={[styles.bannerText, { color: colors.text }]}>
                      {errorBanner}
                    </Text>
                  </View>
                ) : null}

                {infoBanner ? (
                  <View
                    style={[
                      styles.banner,
                      {
                        backgroundColor: colors.primaryGlow,
                        borderColor: colors.primary,
                      },
                    ]}
                  >
                    <Text style={[styles.bannerText, { color: colors.text }]}>
                      {infoBanner}
                    </Text>
                  </View>
                ) : null}

                {/* Form Fields */}
                <View style={styles.formStack}>
                  {mode === 'signup' ? (
                    <View
                      style={[
                        styles.inputBox,
                        {
                          backgroundColor: colors.surfaceMuted,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <User size={16} color={colors.textMuted} />
                      <TextInput
                        value={displayName}
                        onChangeText={setDisplayName}
                        placeholder="Full name"
                        placeholderTextColor={colors.textMuted}
                        autoCapitalize="words"
                        textContentType="name"
                        testID="signup-name-input"
                        style={[styles.input, { color: colors.text }]}
                      />
                    </View>
                  ) : null}

                  <View
                    style={[
                      styles.inputBox,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Mail size={16} color={colors.textMuted} />
                    <TextInput
                      value={email}
                      onChangeText={setEmail}
                      placeholder="engineer@company.com"
                      placeholderTextColor={colors.textMuted}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="email-address"
                      textContentType="emailAddress"
                      testID="auth-email-input"
                      style={[styles.input, { color: colors.text }]}
                    />
                  </View>

                  {mode === 'signup' || signInMethod === 'password' ? (
                    <View
                      style={[
                        styles.inputBox,
                        {
                          backgroundColor: colors.surfaceMuted,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Lock size={16} color={colors.textMuted} />
                      <TextInput
                        value={password}
                        onChangeText={setPassword}
                        placeholder={
                          mode === 'signup' ? 'Password (min 6 chars)' : 'Password'
                        }
                        placeholderTextColor={colors.textMuted}
                        secureTextEntry
                        textContentType={mode === 'signup' ? 'newPassword' : 'password'}
                        testID="auth-password-input"
                        style={[styles.input, { color: colors.text }]}
                      />
                    </View>
                  ) : null}

                  {mode === 'signup' ? (
                    <View
                      style={[
                        styles.inputBox,
                        {
                          backgroundColor: colors.surfaceMuted,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Gift size={16} color={colors.primary} />
                      <TextInput
                        value={referralCode}
                        onChangeText={setReferralCode}
                        placeholder="Invite code (optional · +250 pts)"
                        placeholderTextColor={colors.textMuted}
                        autoCapitalize="characters"
                        autoCorrect={false}
                        testID="signup-referral-input"
                        style={[styles.input, { color: colors.text }]}
                      />
                    </View>
                  ) : null}

                  <AnimatedButton
                    label={
                      mode === 'signup'
                        ? 'Create Account'
                        : signInMethod === 'otp'
                          ? 'Send Sign-In Code'
                          : 'Sign In'
                    }
                    size="lg"
                    fullWidth
                    loading={loadingPrimary}
                    rightIcon={
                      <ArrowRight size={18} color={colors.onPrimary} strokeWidth={2.6} />
                    }
                    onPress={mode === 'signup' ? handleSignUpRequestOtp : handleEmailSignIn}
                    testID="auth-primary-submit"
                  />

                  {mode === 'signup' ? (
                    <Text style={[styles.otpCaption, { color: colors.textMuted }]}>
                      Verified via 6-digit email OTP · No magic links
                    </Text>
                  ) : (
                    <Pressable
                      onPress={() => {
                        haptics.tick();
                        setErrorBanner(null);
                        setSignInMethod((prev) => (prev === 'password' ? 'otp' : 'password'));
                      }}
                      accessibilityRole="button"
                      testID="toggle-signin-otp"
                      style={styles.otpToggleRow}
                    >
                      <KeyRound size={13} color={colors.primary} />
                      <Text style={[styles.otpToggleText, { color: colors.primary }]}>
                        {signInMethod === 'password'
                          ? 'Sign in with 6-Digit Email Code instead'
                          : 'Sign in with Email & Password instead'}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </GlassCard>

              {/* Divider */}
              <View style={styles.dividerRow}>
                <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                <Text style={[styles.dividerText, { color: colors.textMuted }]}>
                  OR CONTINUE WITH
                </Text>
                <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
              </View>

              {/* Social Row */}
              <View style={styles.socialRow}>
                <Pressable
                  onPress={() => handleSocialSignIn('apple')}
                  disabled={isBusy}
                  accessibilityRole="button"
                  accessibilityLabel="Continue with Apple"
                  style={({ pressed }) => [
                    styles.socialButton,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.border,
                      opacity: pressed || loadingSocial === 'apple' ? 0.72 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.socialGlyph, { color: colors.text }]}></Text>
                  <Text style={[styles.socialLabel, { color: colors.text }]}>Apple</Text>
                </Pressable>

                <Pressable
                  onPress={() => handleSocialSignIn('google')}
                  disabled={isBusy}
                  accessibilityRole="button"
                  accessibilityLabel="Continue with Google"
                  style={({ pressed }) => [
                    styles.socialButton,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.border,
                      opacity: pressed || loadingSocial === 'google' ? 0.72 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.socialGlyphBold, { color: '#38BDF8' }]}>G</Text>
                  <Text style={[styles.socialLabel, { color: colors.text }]}>Google</Text>
                </Pressable>

                <Pressable
                  onPress={() => handleSocialSignIn('github')}
                  disabled={isBusy}
                  accessibilityRole="button"
                  accessibilityLabel="Continue with GitHub"
                  style={({ pressed }) => [
                    styles.socialButton,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.border,
                      opacity: pressed || loadingSocial === 'github' ? 0.72 : 1,
                    },
                  ]}
                >
                  <Code2 size={16} color={colors.accent} strokeWidth={2.4} />
                  <Text style={[styles.socialLabel, { color: colors.text }]}>GitHub</Text>
                </Pressable>
              </View>

              {/* Guest Mode Fallback */}
              <AnimatedButton
                label="Continue as Guest"
                variant="secondary"
                size="md"
                fullWidth
                loading={loadingGuest}
                onPress={handleGuestStart}
                testID="guest-signin-button"
              />
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  topAtmosphere: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 410,
  },
  bottomAtmosphere: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 220,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 16,
  },
  heroBlock: {
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginTop: 2,
  },
  brandTitle: {
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -1,
  },
  betaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  betaText: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    letterSpacing: 0.7,
  },
  tagline: {
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 17,
    letterSpacing: -0.35,
    textAlign: 'center',
  },
  pillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 7,
    marginTop: 2,
  },
  featurePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  featurePillText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 11,
  },
  actionsStack: {
    gap: 12,
  },
  segmentedTrack: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 6,
    marginBottom: 14,
  },
  segmentedBtn: {
    flex: 1,
    height: 38,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentedLabel: {
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 13,
    letterSpacing: 0.1,
  },
  banner: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
  },
  bannerText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 13,
    lineHeight: 18,
  },
  formStack: {
    gap: 10,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    height: 46,
  },
  input: {
    flex: 1,
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
  },
  otpCaption: {
    fontFamily: 'Inter_500Medium',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 2,
  },
  otpToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  otpToggleText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    letterSpacing: 0.8,
  },
  socialRow: {
    flexDirection: 'row',
    gap: 10,
  },
  socialButton: {
    flex: 1,
    height: 46,
    borderRadius: RADII.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  socialGlyph: {
    fontSize: 18,
    lineHeight: 20,
  },
  socialGlyphBold: {
    fontSize: 16,
    fontWeight: '900',
  },
  socialLabel: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13,
  },
});
