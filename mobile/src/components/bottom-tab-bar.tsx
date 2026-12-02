import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/app-context';
import { Colors, Fonts, Spacing } from '../theme';
import type { AppTabKey } from '../types/raoprime';
import { triggerSelectionHaptic } from '../utils/haptics';
import { ThemedText } from './themed-text';

interface TabItem {
  key: AppTabKey;
  label: string;
  activeIcon: keyof typeof Ionicons.glyphMap;
  inactiveIcon: keyof typeof Ionicons.glyphMap;
}

const TABS: TabItem[] = [
  { key: 'home', label: 'Home', activeIcon: 'home', inactiveIcon: 'home-outline' },
  {
    key: 'chat',
    label: 'Chat',
    activeIcon: 'chatbubble-ellipses',
    inactiveIcon: 'chatbubble-ellipses-outline',
  },
  {
    key: 'demo',
    label: 'Submit',
    activeIcon: 'cloud-upload',
    inactiveIcon: 'cloud-upload-outline',
  },
  { key: 'you', label: 'You', activeIcon: 'person-circle', inactiveIcon: 'person-circle-outline' },
];

export function BottomTabBar() {
  const insets = useSafeAreaInsets();
  const { activeTab, setActiveTab } = useApp();

  return (
    <View
      style={[
        styles.bar,
        {
          paddingBottom: Math.max(insets.bottom, Spacing.sm),
        },
      ]}
    >
      {TABS.map((tab) => {
        const selected = activeTab === tab.key;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={tab.label}
            onPress={() => {
              if (!selected) triggerSelectionHaptic();
              setActiveTab(tab.key);
            }}
            style={({ pressed }) => [styles.tabBtn, pressed && { opacity: 0.7 }]}
          >
            <Ionicons
              name={selected ? tab.activeIcon : tab.inactiveIcon}
              size={22}
              color={selected ? Colors.textPrimary : Colors.textSecondary}
            />
            <ThemedText
              variant="caption"
              style={[
                styles.label,
                {
                  color: selected ? Colors.textPrimary : Colors.textSecondary,
                  fontFamily: selected ? Fonts.bodySemiBold : Fonts.bodyRegular,
                },
              ]}
            >
              {tab.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: Colors.tabBarBg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: Spacing.sm,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 2,
  },
  label: {
    fontSize: 10.5,
  },
});
