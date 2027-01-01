import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  ArrowLeft,
  CheckCircle2,
  MailCheck,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react-native';

import {
  ApiError,
  haptics,
  RADII,
  safeCloseScreen,
  useAuthStore,
  useTheme,
} from '../../src/core';
import { AnimatedButton, GlassCard } from '../../src/ui';

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_SEC = 25;

export default function VerifyOtpScreen() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{
    email?: string;
    purpose?: string;
    devOtpCode?: string;
    delivery?: string;
  }>();

  const email = typeof params.email === 'string' ? params.email.trim().toLowerCase() : '';
  const purpose: 'signup' | 'login' = params.purpose === 'login' ? 'login' : 'signup';

  const verifySignupOtp = useAuthStore((s) => s.verifySignupOtp);
  const verifyLoginOtp = useAuthStore((s) => s.verifyLoginOtp);
  const resendPendingSignupOtp = useAuthStore((s) => s.resendPendingSignupOtp);
  const requestLoginOtp = useAuthStore((s) => s.requestLoginOtp);
  const clearPendingSignupDraft = useAuthStore((s) => s.clearPendingSignupDraft);

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [focusedIndex, setFocusedIndex] = useState<number>(0);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SEC);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | null>(
    typeof params.devOtpCode === 'string' && params.devOtpCode.length === 6
      ? params.devOtpCode
      : null
  );

  const inputRefs = useRef<Array<React.ComponentRef<typeof TextInput> | null>>([]);
  const hasAutoSubmittedRef = useRef(false);

  // Cooldown timer for Resend 6-Digit Code
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Focus first box on mount
  useEffect(() => {
    const t = setTimeout(() => {
      inputRefs.current[0]?.focus();
    }, 260);
    return () => clearTimeout(t);
  }, []);

  const codeString = digits.join('');

  const handleVerify = useCallback(
    async (codeOverride?: string) => {
      const finalCode = (codeOverride ?? codeString).replace(/\D/g, '');
      if (verifying) return;
      if (!email) {
        setErrorMsg('Missing email address. Go back and enter your email.');
        return;
      }
      if (finalCode.length !== OTP_LENGTH) {
        setErrorMsg('Enter all 6 digits from your email.');
        return;
      }

      setErrorMsg(null);
      setInfoMsg(null);
      setVerifying(true);

      try {
        const res =
          purpose === 'signup'
            ? await verifySignupOtp(email, finalCode)
            : await verifyLoginOtp(email, finalCode);

        haptics.rankSlam();
        const onboarded = useAuthStore.getState().isOnboarded;
        if (res.isNewUser || !onboarded) {
          router.replace('/(auth)/onboarding' as Href);
        } else {
          router.replace('/(tabs)' as Href);
        }
      } catch (err) {
        hasAutoSubmittedRef.current = false;
        haptics.errorShake();
        if (err instanceof ApiError && err.status === 0) {
          setErrorMsg('Unable to reach server. Check your connection and try again.');
        } else {
          setErrorMsg(
            err instanceof Error ? err.message : 'Verification failed. Check your 6-digit code.'
          );
        }
      } finally {
        setVerifying(false);
      }
    },
    [codeString, email, purpose, router, verifyLoginOtp, verifySignupOtp, verifying]
  );

  const handleChangeDigit = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    setErrorMsg(null);

    // Handle full 6-digit paste or iOS SMS/Email One-Time-Code autofill
    if (cleaned.length > 1) {
      const next = Array(OTP_LENGTH).fill('');
      for (let i = 0; i < Math.min(OTP_LENGTH, cleaned.length); i += 1) {
        next[i] = cleaned[i] ?? '';
      }
      setDigits(next);
      const nextFocus = Math.min(cleaned.length, OTP_LENGTH - 1);
      setFocusedIndex(nextFocus);
      inputRefs.current[nextFocus]?.focus();

      if (cleaned.length >= OTP_LENGTH && !hasAutoSubmittedRef.current) {
        hasAutoSubmittedRef.current = true;
        void handleVerify(cleaned.slice(0, OTP_LENGTH));
      }
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);
    hasAutoSubmittedRef.current = false;

    if (cleaned && index < OTP_LENGTH - 1) {
      setFocusedIndex(index + 1);
      inputRefs.current[index + 1]?.focus();
    }

    const joined = next.join('');
    if (joined.length === OTP_LENGTH && !hasAutoSubmittedRef.current) {
      hasAutoSubmittedRef.current = true;
      void handleVerify(joined);
    }
  };

  const handleKeyPress = (index: number, key: string) => {
    if (key === 'Backspace') {
      if (digits[index]) {
        const next = [...digits];
        next[index] = '';
        setDigits(next);
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = '';
        setDigits(next);
        setFocusedIndex(index - 1);
        inputRefs.current[index - 1]?.focus();
      }
    }
  };

  const handleResend = async () => {
    if (resending || cooldown > 0 || !email) return;
    haptics.buttonPress();
    setErrorMsg(null);
    setInfoMsg(null);
    setResending(true);

    try {
      const res =
        purpose === 'signup'
          ? await resendPendingSignupOtp()
          : await requestLoginOtp(email);

      setDigits(Array(OTP_LENGTH).fill(''));
      hasAutoSubmittedRef.current = false;
      setCooldown(RESEND_COOLDOWN_SEC);
      setDevCode(res.devOtpCode ?? null);
      setInfoMsg(
        res.delivery === 'resend'
          ? `A fresh 6-digit code was sent to ${email}.`
          : 'A fresh 6-digit code was generated.'
      );
      inputRefs.current[0]?.focus();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not resend code. Please try again.'
      );
    } finally {
      setResending(false);
    }
  };

  const handleBack = () => {
    haptics.tick();
    if (purpose === 'signup') {
      clearPendingSignupDraft();
    }
    safeCloseScreen(router, '/(auth)/login' as Href);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <LinearGradient
        pointerEvents="none"
        colors={
          isDark
            ? [
                'rgba(6, 229, 195, 0.20)',
                'rgba(139, 92, 246, 0.14)',
                'rgba(9, 12, 18, 0)',
              ]
            : [
                'rgba(0, 168, 143, 0.14)',
                'rgba(124, 58, 237, 0.08)',
                'rgba(243, 246, 251, 0)',
              ]
        }
        locations={[0, 0.45, 1]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={styles.topGlow}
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
            {/* Top Back Header */}
            <Pressable
              onPress={handleBack}
              accessibilityRole="button"
              accessibilityLabel="Change email"
              style={({ pressed }) => [
                styles.backBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.72 : 1,
                },
              ]}
            >
              <ArrowLeft size={16} color={colors.text} strokeWidth={2.4} />
              <Text style={[styles.backBtnText, { color: colors.text }]}>Change email</Text>
            </Pressable>

            {/* Hero */}
            <Animated.View entering={FadeInDown.duration(440)} style={styles.hero}>
              <View
                style={[
                  styles.iconBadge,
                  {
                    backgroundColor: colors.primaryGlow,
                    borderColor: colors.primary,
                  },
                ]}
              >
                <MailCheck size={28} color={colors.primary} strokeWidth={2.2} />
              </View>

              <Text style={[styles.title, { color: colors.text }]}>
                {purpose === 'signup' ? 'Verify your email' : 'Enter sign-in code'}
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                Enter the 6-digit code we sent to{' '}
                <Text style={[styles.emailHighlight, { color: colors.text }]}>{email}</Text>
              </Text>
            </Animated.View>

            {/* OTP Card */}
            <Animated.View entering={FadeInUp.delay(100).duration(460)} style={styles.cardWrap}>
              <GlassCard elevated padding={18}>
                <View style={styles.otpHeaderRow}>
                  <ShieldCheck size={14} color={colors.primary} />
                  <Text style={[styles.otpHeaderLabel, { color: colors.textSecondary }]}>
                    6-DIGIT EMAIL VERIFICATION CODE
                  </Text>
                </View>

                <View style={styles.boxesRow}>
                  {digits.map((digit, index) => {
                    const isFocused = focusedIndex === index;
                    const isFilled = digit.length > 0;
                    return (
                      <TextInput
                        key={index}
                        ref={(el) => {
                          inputRefs.current[index] = el;
                        }}
                        value={digit}
                        onChangeText={(txt) => handleChangeDigit(index, txt)}
                        onKeyPress={({ nativeEvent }) => handleKeyPress(index, nativeEvent.key)}
                        onFocus={() => setFocusedIndex(index)}
                        keyboardType="number-pad"
                        textContentType="oneTimeCode"
                        autoComplete={index === 0 ? 'one-time-code' : 'off'}
                        maxLength={index === 0 ? OTP_LENGTH : 1}
                        selectTextOnFocus
                        accessibilityLabel={`Digit ${index + 1} of 6`}
                        testID={`otp-digit-${index}`}
                        style={[
                          styles.digitBox,
                          {
                            backgroundColor: colors.surfaceMuted,
                            color: colors.text,
                            borderColor: isFocused
                              ? colors.primary
                              : isFilled
                                ? colors.accent
                                : colors.border,
                            borderWidth: isFocused ? 2 : 1.25,
                          },
                        ]}
                      />
                    );
                  })}
                </View>

                {devCode ? (
                  <Pressable
                    onPress={() => handleChangeDigit(0, devCode)}
                    style={[
                      styles.devBanner,
                      {
                        backgroundColor: colors.primaryGlow,
                        borderColor: colors.primary,
                      },
                    ]}
                  >
                    <Text style={[styles.devBannerText, { color: colors.text }]}>
                      Dev code: <Text style={styles.devCodeMono}>{devCode}</Text> (tap to fill)
                    </Text>
                  </Pressable>
                ) : null}

                {errorMsg ? (
                  <View
                    style={[
                      styles.banner,
                      {
                        backgroundColor: colors.dangerGlow,
                        borderColor: colors.danger,
                      },
                    ]}
                  >
                    <Text style={[styles.bannerText, { color: colors.text }]}>{errorMsg}</Text>
                  </View>
                ) : null}

                {infoMsg ? (
                  <View
                    style={[
                      styles.banner,
                      {
                        backgroundColor: colors.primaryGlow,
                        borderColor: colors.primary,
                      },
                    ]}
                  >
                    <Text style={[styles.bannerText, { color: colors.text }]}>{infoMsg}</Text>
                  </View>
                ) : null}

                <View style={styles.verifyBtnWrap}>
                  <AnimatedButton
                    label={purpose === 'signup' ? 'Verify & Join' : 'Verify Code'}
                    size="lg"
                    fullWidth
                    loading={verifying}
                    disabled={codeString.length !== OTP_LENGTH}
                    rightIcon={
                      <CheckCircle2 size={18} color={colors.onPrimary} strokeWidth={2.5} />
                    }
                    onPress={() => void handleVerify()}
                    testID="verify-otp-button"
                  />
                </View>

                {/* Resend Row */}
                <View style={styles.resendRow}>
                  <Text style={[styles.resendPrompt, { color: colors.textMuted }]}>
                    Didn&apos;t receive the code?
                  </Text>
                  <Pressable
                    onPress={() => void handleResend()}
                    disabled={resending || cooldown > 0}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.resendBtn,
                      { opacity: pressed || resending || cooldown > 0 ? 0.55 : 1 },
                    ]}
                  >
                    <RefreshCw size={13} color={colors.primary} />
                    <Text style={[styles.resendBtnText, { color: colors.primary }]}>
                      {cooldown > 0
                        ? `Resend in ${cooldown}s`
                        : resending
                          ? 'Sending...'
                          : 'Resend 6-Digit Code'}
                    </Text>
                  </Pressable>
                </View>
              </GlassCard>

              <Text style={[styles.footerNote, { color: colors.textMuted }]}>
                Check Spam or Promotions if it doesn&apos;t arrive within 15 seconds. Codes expire in 10 minutes.
              </Text>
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
  topGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 360,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 20,
  },
  backBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  backBtnText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13,
  },
  hero: {
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  iconBadge: {
    width: 64,
    height: 64,
    borderRadius: 20,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    fontSize: 28,
    letterSpacing: -0.6,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    maxWidth: 320,
  },
  emailHighlight: {
    fontFamily: 'Inter_600SemiBold',
  },
  cardWrap: {
    gap: 14,
  },
  otpHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 14,
  },
  otpHeaderLabel: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    letterSpacing: 1,
  },
  boxesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 16,
  },
  digitBox: {
    flex: 1,
    height: 58,
    borderRadius: RADII.md,
    textAlign: 'center',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 24,
  },
  devBanner: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
    alignItems: 'center',
  },
  devBannerText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
  },
  devCodeMono: {
    fontFamily: 'JetBrainsMono_700Bold',
    letterSpacing: 2,
  },
  banner: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  bannerText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 13,
    lineHeight: 18,
  },
  verifyBtnWrap: {
    marginTop: 2,
  },
  resendRow: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  resendPrompt: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
  },
  resendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  resendBtnText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13,
  },
  footerNote: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
});
