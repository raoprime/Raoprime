import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/app-context';
import { Colors, Fonts, Radii, Spacing } from '../theme';
import type { AppTabKey } from '../types/raoprime';
import { triggerSelectionHaptic } from '../utils/haptics';

interface TabItemConfig {
  key: AppTabKey;
  label: string;
  activeIcon: keyof typeof Ionicons.glyphMap;
  idleIcon: keyof typeof Ionicons.glyphMap;
}

const TABS: TabItemConfig[] = [
  { key: 'home', label: 'Home', activeIcon: 'home', idleIcon: 'home-outline' },
  {
    key: 'chat',
    label: 'Chat',
    activeIcon: 'chatbubble-ellipses',
    idleIcon: 'chatbubble-ellipses-outline',
  },
  {
    key: 'demo',
    label: 'Submit',
    activeIcon: 'add-circle',
    idleIcon: 'add-circle-outline',
  },
  {
    key: 'you',
    label: 'You',
    activeIcon: 'person-circle',
    idleIcon: 'person-circle-outline',
  },
];

/**
 * Native 4-tab bottom navigation bar with active Material-style pill indicator.
 */
export function BottomTabBar() {
  const insets = useSafeAreaInsets();
  const { activeTab, setActiveTab, messages, isUpdateAvailable } = useApp();

  const hasUnreadChat = messages.some((m) => m.sender !== 'Client' && m.status !== 'seen');

  return (
    <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 6) }]}>
      <View style={styles.row}>
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          const showBadge =
            (tab.key === 'chat' && hasUnreadChat && !isActive) ||
            (tab.key === 'you' && isUpdateAvailable && !isActive);

          return (
            <Pressable
              key={tab.key}
              onPress={() => {
                triggerSelectionHaptic();
                setActiveTab(tab.key);
              }}
              style={({ pressed }) => [styles.tabBtn, pressed && { opacity: 0.78 }]}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={tab.label}
            >
              <View style={[styles.iconPill, isActive && styles.iconPillActive]}>
                <Ionicons
                  name={isActive ? tab.activeIcon : tab.idleIcon}
                  size={21}
                  color={isActive ? Colors.accentWhite : Colors.textSecondary}
                />
                {showBadge ? (
                  <View
                    style={[
                      styles.badgeDot,
                      { backgroundColor: tab.key === 'you' ? Colors.accentBlue : Colors.accentGreen },
                    ]}
                  />
                ) : null}
              </View>
              <Text style={[styles.label, isActive && styles.labelActive]} numberOfLines={1}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.tabBarBg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderLight,
    paddingTop: 5,
    zIndex: 25,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: Spacing.xs,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
    gap: 2,
  },
  iconPill: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    position: 'relative',
  },
  iconPillActive: {
    backgroundColor: Colors.surfaceHighest,
  },
  badgeDot: {
    position: 'absolute',
    top: 3,
    right: 11,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 10.5,
    color: Colors.textSecondary,
    letterSpacing: 0.1,
  },
  labelActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textPrimary,
  },
});
