import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/app-context';
import { Colors, Fonts, Spacing } from '../theme';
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
    key: 'music',
    label: 'Music',
    activeIcon: 'musical-notes',
    idleIcon: 'musical-notes-outline',
  },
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
 * Clean 5-tab bottom navigation bar with crisp icons and single-word labels.
 */
export function BottomTabBar() {
  const { activeTab, setActiveTab, messages, isUpdateAvailable } = useApp();
  const hasUnreadChat = messages.some((m) => m.sender !== 'Client' && m.status !== 'seen');

  return (
    <View style={styles.container}>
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
              style={({ pressed }) => [styles.tabBtn, pressed && { opacity: 0.7 }]}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={tab.label}
            >
              <View style={styles.iconWrap}>
                <Ionicons
                  name={isActive ? tab.activeIcon : tab.idleIcon}
                  size={22}
                  color={isActive ? Colors.accentWhite : Colors.textMuted}
                />
                {showBadge ? (
                  <View
                    style={[
                      styles.badgeDot,
                      {
                        backgroundColor:
                          tab.key === 'you' ? Colors.accentBlue : Colors.accentGreen,
                      },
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
    backgroundColor: Colors.background,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
    paddingTop: 6,
    paddingBottom: 6,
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
  iconWrap: {
    position: 'relative',
    width: 26,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  label: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 10.5,
    color: Colors.textMuted,
  },
  labelActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textPrimary,
  },
});
