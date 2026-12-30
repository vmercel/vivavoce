import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, type Href } from 'expo-router';
import { Compass } from 'lucide-react-native';
import { TYPOGRAPHY, useTheme } from '../src/core';
import { AnimatedButton, GlassCard } from '../src/ui';

export default function NotFoundScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <View style={styles.container}>
        <GlassCard elevated padding={24} style={styles.card}>
          <View
            style={[
              styles.iconCircle,
              {
                backgroundColor: colors.primaryGlow,
                borderColor: colors.primary,
              },
            ]}
          >
            <Compass size={28} color={colors.primary} />
          </View>
          <Text style={[TYPOGRAPHY.h2, { color: colors.text, textAlign: 'center' }]}>
            Route not found
          </Text>
          <Text
            style={[
              TYPOGRAPHY.body,
              { color: colors.textSecondary, textAlign: 'center' },
            ]}
          >
            That VivaVoce dojo path does not exist. Let’s take you back to your active training dashboard.
          </Text>
          <AnimatedButton
            label="Return to Dojo"
            fullWidth
            onPress={() => router.replace('/(tabs)' as Href)}
            style={styles.button}
          />
        </GlassCard>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 14,
  },
  button: {
    marginTop: 18,
  },
});
