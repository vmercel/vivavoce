import React from 'react';
import { Platform, StyleSheet, View, type ColorValue } from 'react-native';
import { Tabs } from 'expo-router';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BarChart3,
  Flame,
  Layers,
  Swords,
  User,
} from 'lucide-react-native';

import { haptics, RADII, useTheme } from '../../src/core';

interface TabIconProps {
  focused: boolean;
  color: ColorValue;
  children: React.ReactNode;
}

function GlowingTabIcon({ focused, color, children }: TabIconProps) {
  return (
    <View
      style={[
        styles.iconWrap,
        focused && {
          backgroundColor: 'rgba(6, 229, 195, 0.14)',
          borderColor: 'rgba(6, 229, 195, 0.35)',
        },
      ]}
    >
      {children}
      {focused ? <View style={[styles.activeDot, { backgroundColor: color }]} /> : null}
    </View>
  );
}

export default function TabsLayout() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const bottomPad = Math.max(insets.bottom, Platform.OS === 'ios' ? 16 : 10);
  const tabBarHeight = 58 + bottomPad;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: styles.tabLabel,
        tabBarItemStyle: styles.tabItem,
        tabBarStyle: {
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: tabBarHeight,
          paddingTop: 6,
          paddingBottom: bottomPad,
          borderTopWidth: 1,
          borderTopColor: isDark
            ? 'rgba(148, 163, 184, 0.14)'
            : 'rgba(15, 23, 42, 0.10)',
          backgroundColor:
            Platform.OS === 'ios'
              ? 'transparent'
              : isDark
                ? 'rgba(13, 17, 26, 0.96)'
                : 'rgba(255, 255, 255, 0.96)',
          elevation: 0,
        },
        tabBarBackground: () =>
          Platform.OS === 'ios' ? (
            <BlurView
              intensity={isDark ? 72 : 85}
              tint={isDark ? 'dark' : 'light'}
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundColor: isDark
                    ? 'rgba(9, 12, 18, 0.72)'
                    : 'rgba(243, 246, 251, 0.78)',
                },
              ]}
            />
          ) : null,
      }}
      screenListeners={{
        tabPress: () => {
          haptics.buttonPress();
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dojo',
          tabBarIcon: ({ color, focused }) => (
            <GlowingTabIcon focused={focused} color={color}>
              <Flame
                size={20}
                color={typeof color === 'string' ? color : colors.primary}
                strokeWidth={focused ? 2.4 : 2}
              />
            </GlowingTabIcon>
          ),
        }}
      />

      <Tabs.Screen
        name="domains"
        options={{
          title: 'Domains',
          tabBarIcon: ({ color, focused }) => (
            <GlowingTabIcon focused={focused} color={color}>
              <Layers
                size={20}
                color={typeof color === 'string' ? color : colors.primary}
                strokeWidth={focused ? 2.4 : 2}
              />
            </GlowingTabIcon>
          ),
        }}
      />

      <Tabs.Screen
        name="arena"
        options={{
          title: 'Arena',
          tabBarIcon: ({ color, focused }) => (
            <GlowingTabIcon focused={focused} color={color}>
              <Swords
                size={20}
                color={typeof color === 'string' ? color : colors.primary}
                strokeWidth={focused ? 2.4 : 2}
              />
            </GlowingTabIcon>
          ),
        }}
      />

      <Tabs.Screen
        name="progress"
        options={{
          title: 'Progress',
          tabBarIcon: ({ color, focused }) => (
            <GlowingTabIcon focused={focused} color={color}>
              <BarChart3
                size={20}
                color={typeof color === 'string' ? color : colors.primary}
                strokeWidth={focused ? 2.4 : 2}
              />
            </GlowingTabIcon>
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <GlowingTabIcon focused={focused} color={color}>
              <User
                size={20}
                color={typeof color === 'string' ? color : colors.primary}
                strokeWidth={focused ? 2.4 : 2}
              />
            </GlowingTabIcon>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabItem: {
    paddingTop: 2,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
    marginTop: 2,
  },
  iconWrap: {
    width: 44,
    height: 30,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeDot: {
    position: 'absolute',
    bottom: -2,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
});
