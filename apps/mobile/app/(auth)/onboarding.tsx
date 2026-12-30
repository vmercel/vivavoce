import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, type Href } from 'expo-router';
import Animated, { FadeInRight, FadeOutLeft } from 'react-native-reanimated';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Mic,
  Sparkles,
  Target,
} from 'lucide-react-native';

import {
  getDomainColor,
  haptics,
  RADII,
  TYPOGRAPHY,
  useAuthStore,
  useTheme,
  useVoiceRecorder,
} from '../../src/core';
import { AnimatedButton, AudioWaveformOrb, GlassCard } from '../../src/ui';
import {
  INTERVIEW_HORIZONS,
  LAUNCH_DOMAINS,
  TARGET_ROLES,
} from '../../src/features/shared/catalog';

const DAILY_GOALS = [10, 15, 25, 45] as const;

export default function OnboardingScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const completeOnboarding = useAuthStore((s) => s.completeOnboarding);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedDomains, setSelectedDomains] = useState<string[]>(
    user?.targetDomains && user.targetDomains.length > 0
      ? user.targetDomains
      : ['python', 'ml', 'genai']
  );
  const [targetRole, setTargetRole] = useState<string>(
    user?.targetRole || 'ML Engineer'
  );
  const [horizonId, setHorizonId] = useState<(typeof INTERVIEW_HORIZONS)[number]['id']>('1m');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState<number>(
    user?.dailyGoalMinutes || 15
  );
  const [micCalibrated, setMicCalibrated] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const recorder = useVoiceRecorder();

  const toggleDomain = (slug: string) => {
    haptics.tick();
    setSelectedDomains((prev) => {
      if (prev.includes(slug)) {
        if (prev.length === 1) return prev; // Keep at least 1 selected
        return prev.filter((d) => d !== slug);
      }
      return [...prev, slug];
    });
  };

  const targetInterviewDate = useMemo(() => {
    const picked = INTERVIEW_HORIZONS.find((h) => h.id === horizonId);
    if (!picked || picked.days === null) return null;
    const d = new Date();
    d.setDate(d.getDate() + picked.days);
    return d.toISOString();
  }, [horizonId]);

  const handleToggleCalibrationMic = async () => {
    if (recorder.isRecording) {
      const result = await recorder.stopRecording();
      if (result.durationSec >= 0.5) {
        setMicCalibrated(true);
        haptics.rankSlam();
      }
    } else {
      await recorder.startRecording();
    }
  };

  const handleFinish = async () => {
    if (submitting) return;
    if (recorder.isRecording) {
      await recorder.cancelRecording();
    }
    setSubmitting(true);
    try {
      await completeOnboarding({
        targetRole,
        targetDomains: selectedDomains,
        targetInterviewDate,
        dailyGoalMinutes,
      });
      haptics.rankSlam();
      router.replace('/(tabs)' as Href);
    } finally {
      setSubmitting(false);
    }
  };

  const handleBack = async () => {
    if (recorder.isRecording) {
      await recorder.cancelRecording();
    }
    haptics.tick();
    if (step === 2) setStep(1);
    else if (step === 3) setStep(2);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>
      {/* Top Progress Header */}
      <View style={styles.topBar}>
        {step > 1 ? (
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Previous step"
            style={[
              styles.backBtn,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
          >
            <ArrowLeft size={18} color={colors.text} />
          </Pressable>
        ) : (
          <View style={styles.backPlaceholder} />
        )}

        <View style={styles.progressTrackWrap}>
          <View style={[styles.progressTrack, { backgroundColor: colors.surfaceElevated }]}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${(step / 3) * 100}%`,
                  backgroundColor: colors.primary,
                },
              ]}
            />
          </View>
          <Text style={[styles.stepMeta, { color: colors.textMuted }]}>
            STEP {step} OF 3
          </Text>
        </View>

        <View style={styles.backPlaceholder} />
      </View>

      {/* Main Step Body */}
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {step === 1 ? (
          <Animated.View
            key="step-1"
            entering={FadeInRight.duration(280)}
            exiting={FadeOutLeft.duration(200)}
            style={styles.stepSection}
          >
            <View style={styles.headingGroup}>
              <Text style={[TYPOGRAPHY.h1, { color: colors.text }]}>
                Pick your battleground
              </Text>
              <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                Select the technical domains you want VivaVoce to calibrate for your voice drills.
              </Text>
            </View>

            <View style={styles.domainGrid}>
              {LAUNCH_DOMAINS.map((domain) => {
                const selected = selectedDomains.includes(domain.slug);
                const token = getDomainColor(domain.slug);
                return (
                  <Pressable
                    key={domain.slug}
                    onPress={() => toggleDomain(domain.slug)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    style={[
                      styles.domainTile,
                      {
                        backgroundColor: selected ? `${token.primary}18` : colors.surface,
                        borderColor: selected ? token.primary : colors.border,
                      },
                    ]}
                  >
                    <View style={styles.domainTileTop}>
                      <View
                        style={[
                          styles.domainDot,
                          { backgroundColor: token.primary },
                        ]}
                      />
                      <View
                        style={[
                          styles.checkCircle,
                          {
                            backgroundColor: selected ? token.primary : 'transparent',
                            borderColor: selected ? token.primary : colors.border,
                          },
                        ]}
                      >
                        {selected ? <Check size={12} color="#041216" strokeWidth={3} /> : null}
                      </View>
                    </View>
                    <Text style={[styles.domainTitle, { color: colors.text }]}>
                      {domain.shortName}
                    </Text>
                    <Text
                      style={[styles.domainTagline, { color: colors.textSecondary }]}
                      numberOfLines={2}
                    >
                      {domain.tagline}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Animated.View>
        ) : null}

        {step === 2 ? (
          <Animated.View
            key="step-2"
            entering={FadeInRight.duration(280)}
            exiting={FadeOutLeft.duration(200)}
            style={styles.stepSection}
          >
            <View style={styles.headingGroup}>
              <Text style={[TYPOGRAPHY.h1, { color: colors.text }]}>
                Set your target bar
              </Text>
              <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                We tailor strict grading rubrics, mock gauntlets, and daily review pacing to your target role.
              </Text>
            </View>

            {/* Target Role */}
            <View style={styles.subBlock}>
              <View style={styles.subHeader}>
                <Target size={15} color={colors.primary} />
                <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
                  TARGET ROLE
                </Text>
              </View>
              <View style={styles.roleList}>
                {TARGET_ROLES.map((role) => {
                  const active = targetRole === role.id;
                  return (
                    <Pressable
                      key={role.id}
                      onPress={() => {
                        haptics.tick();
                        setTargetRole(role.id);
                      }}
                      style={[
                        styles.roleRow,
                        {
                          backgroundColor: active ? colors.primaryGlow : colors.surface,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <View style={styles.roleTextCol}>
                        <Text style={[styles.roleTitle, { color: colors.text }]}>
                          {role.label}
                        </Text>
                        <Text style={[styles.roleSubtitle, { color: colors.textSecondary }]}>
                          {role.subtitle}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.radioOuter,
                          { borderColor: active ? colors.primary : colors.border },
                        ]}
                      >
                        {active ? (
                          <View
                            style={[
                              styles.radioInner,
                              { backgroundColor: colors.primary },
                            ]}
                          />
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Target Interview Horizon */}
            <View style={styles.subBlock}>
              <View style={styles.subHeader}>
                <Calendar size={15} color={colors.accent} />
                <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
                  INTERVIEW HORIZON
                </Text>
              </View>
              <View style={styles.horizonGrid}>
                {INTERVIEW_HORIZONS.map((h) => {
                  const active = horizonId === h.id;
                  return (
                    <Pressable
                      key={h.id}
                      onPress={() => {
                        haptics.tick();
                        setHorizonId(h.id);
                      }}
                      style={[
                        styles.horizonCard,
                        {
                          backgroundColor: active ? colors.accentGlow : colors.surface,
                          borderColor: active ? colors.accent : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.horizonLabel, { color: colors.text }]}>
                        {h.label}
                      </Text>
                      <Text style={[styles.horizonHint, { color: colors.textSecondary }]}>
                        {h.hint}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Daily Goal */}
            <View style={styles.subBlock}>
              <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
                DAILY VOICE TARGET
              </Text>
              <View style={styles.goalRow}>
                {DAILY_GOALS.map((mins) => {
                  const active = dailyGoalMinutes === mins;
                  return (
                    <Pressable
                      key={mins}
                      onPress={() => {
                        haptics.tick();
                        setDailyGoalMinutes(mins);
                      }}
                      style={[
                        styles.goalChip,
                        {
                          backgroundColor: active ? colors.primaryGlow : colors.surface,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.goalText,
                          { color: active ? colors.primary : colors.text },
                        ]}
                      >
                        {mins}m
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </Animated.View>
        ) : null}

        {step === 3 ? (
          <Animated.View
            key="step-3"
            entering={FadeInRight.duration(280)}
            exiting={FadeOutLeft.duration(200)}
            style={styles.stepSection}
          >
            <View style={styles.headingGroup}>
              <Text style={[TYPOGRAPHY.h1, { color: colors.text }]}>
                Calibrate your voice
              </Text>
              <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                VivaVoce grades spoken technical precision. Tap the orb and read the sample phrase aloud to test your mic.
              </Text>
            </View>

            <GlassCard
              elevated
              accentColor={micCalibrated ? colors.success : colors.primary}
              padding={18}
              style={styles.sampleCard}
            >
              <View style={styles.sampleHeader}>
                <Mic size={15} color={colors.primary} />
                <Text style={[styles.sampleKicker, { color: colors.primary }]}>
                  CALIBRATION PHRASE
                </Text>
              </View>
              <Text style={[styles.sampleQuote, { color: colors.text }]}>
                “KV caching stores past attention keys and values so autoregressive decoding avoids O(n²) recomputation.”
              </Text>
            </GlassCard>

            <View style={styles.orbStage}>
              <AudioWaveformOrb
                isRecording={recorder.isRecording}
                meteringLevels={recorder.meteringLevels}
                durationSec={recorder.durationSec}
                size={88}
                onPress={handleToggleCalibrationMic}
                label={
                  recorder.isRecording
                    ? `Listening · ${recorder.durationSec.toFixed(1)}s — Tap to stop`
                    : micCalibrated
                      ? 'Mic Verified · Tap to re-test'
                      : 'Tap orb to test microphone'
                }
              />

              {micCalibrated ? (
                <View
                  style={[
                    styles.verifiedPill,
                    {
                      backgroundColor: colors.successGlow,
                      borderColor: colors.success,
                    },
                  ]}
                >
                  <CheckCircle2 size={15} color={colors.success} />
                  <Text style={[styles.verifiedText, { color: colors.success }]}>
                    {recorder.isSimulatedFallback
                      ? 'Simulator audio fallback ready'
                      : 'Microphone signal calibrated'}
                  </Text>
                </View>
              ) : (
                <Text style={[styles.micHint, { color: colors.textMuted }]}>
                  Running on iOS Simulator or quiet room? You can skip calibration and still use voice or typed fallback in the dojo.
                </Text>
              )}
            </View>
          </Animated.View>
        ) : null}
      </ScrollView>

      {/* Bottom Sticky CTA Footer */}
      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.bg,
            borderTopColor: colors.borderSubtle,
          },
        ]}
      >
        {step < 3 ? (
          <AnimatedButton
            label={step === 1 ? `Continue (${selectedDomains.length})` : 'Next: Mic Check'}
            size="lg"
            fullWidth
            rightIcon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2.5} />}
            onPress={() => {
              haptics.buttonPress();
              setStep(step === 1 ? 2 : 3);
            }}
          />
        ) : (
          <View style={styles.finalFooterStack}>
            <AnimatedButton
              label="Enter the Dojo"
              size="lg"
              fullWidth
              loading={submitting}
              icon={<Sparkles size={18} color={colors.onPrimary} strokeWidth={2.4} />}
              onPress={handleFinish}
            />
            {!micCalibrated ? (
              <AnimatedButton
                label="Skip for Now"
                variant="ghost"
                size="sm"
                fullWidth
                disabled={submitting}
                onPress={handleFinish}
              />
            ) : null}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backPlaceholder: {
    width: 38,
  },
  progressTrackWrap: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  progressTrack: {
    width: '100%',
    height: 6,
    borderRadius: RADII.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: RADII.pill,
  },
  stepMeta: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 28,
  },
  stepSection: {
    gap: 18,
  },
  headingGroup: {
    gap: 6,
  },
  domainGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  domainTile: {
    width: '48.3%',
    borderWidth: 1.5,
    borderRadius: RADII.lg,
    padding: 14,
    gap: 8,
  },
  domainTileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  domainDot: {
    width: 10,
    height: 10,
    borderRadius: 999,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 999,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  domainTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  domainTagline: {
    fontSize: 12,
    lineHeight: 16,
  },
  subBlock: {
    gap: 10,
  },
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  subLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  roleList: {
    gap: 8,
  },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  roleTextCol: {
    flex: 1,
    gap: 2,
  },
  roleTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  roleSubtitle: {
    fontSize: 12,
    lineHeight: 16,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  horizonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  horizonCard: {
    width: '48.3%',
    borderWidth: 1.5,
    borderRadius: RADII.md,
    padding: 13,
    gap: 3,
  },
  horizonLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  horizonHint: {
    fontSize: 12,
  },
  goalRow: {
    flexDirection: 'row',
    gap: 8,
  },
  goalChip: {
    flex: 1,
    height: 42,
    borderRadius: RADII.sm,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalText: {
    fontSize: 14,
    fontWeight: '700',
  },
  sampleCard: {
    marginTop: 2,
  },
  sampleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  sampleKicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  sampleQuote: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600',
    fontStyle: 'italic',
  },
  orbStage: {
    alignItems: 'center',
    paddingVertical: 14,
    gap: 14,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  verifiedText: {
    fontSize: 13,
    fontWeight: '700',
  },
  micHint: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    paddingHorizontal: 14,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
    borderTopWidth: 1,
  },
  finalFooterStack: {
    gap: 8,
  },
});
