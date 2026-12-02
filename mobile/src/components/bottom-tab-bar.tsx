import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/app-context';
import { Colors, Fonts, Spacing } from '../theme';
import type { AppTabKey } from '../types/raoprime';
import { triggerSelectionHaptic } from '../utils/haptics';
import { AvatarBadge } from './avatar-badge';

interface TabItemConfig {
  key: AppTabKey;
  label: string;
  activeIcon: keyof typeof Ionicons.glyphMap;
  idleIcon: keyof typeof Ionicons.glyphMap;
  isCenterCreate?: boolean;
  isAvatar?: boolean;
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
    key: 'demo',
    label: 'Submit',
    activeIcon: 'add',
    idleIcon: 'add',
    isCenterCreate: true,
  },
  {
    key: 'chat',
    label: 'Chat',
    activeIcon: 'chatbubble-ellipses',
    idleIcon: 'chatbubble-ellipses-outline',
  },
  {
    key: 'you',
    label: 'You',
    activeIcon: 'person-circle',
    idleIcon: 'person-circle-outline',
    isAvatar: true,
  },
];

/**
 * YouTube × Instagram balanced 5-tab navigation dock with elevated center '+' button,
 * live circular avatar ring on You, active indicator pill, and frosted rim depth.
 */
export function BottomTabBar() {
  const { activeTab, setActiveTab, messages, profile, isUpdateAvailable } = useApp();
  const hasUnreadChat = messages.some((m) => m.sender !== 'Client' && m.status !== 'seen');

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          const showChatDot = tab.key === 'chat' && hasUnreadChat && !isActive;
          const showUpdateDot = tab.key === 'you' && isUpdateAvailable && !isActive;

          if (tab.isCenterCreate) {
            return (
              <Pressable
                key={tab.key}
                onPress={() => {
                  triggerSelectionHaptic();
                  setActiveTab(tab.key);
                }}
                style={({ pressed }) => [styles.tabBtn, pressed && { transform: [{ scale: 0.94 }] }]}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={tab.label}
              >
                <View style={[styles.createPill, isActive && styles.createPillActive]}>
                  <Ionicons
                    name="add"
                    size={24}
                    color={isActive ? Colors.textInverse : Colors.textPrimary}
                  />
                </View>
              </Pressable>
            );
          }

          return (
            <Pressable
              key={tab.key}
              onPress={() => {
                triggerSelectionHaptic();
                setActiveTab(tab.key);
              }}
              style={({ pressed }) => [styles.tabBtn, pressed && { opacity: 0.72 }]}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={tab.label}
            >
              <View style={[styles.iconWrap, isActive && !tab.isAvatar && styles.iconPillActive]}>
                {tab.isAvatar ? (
                  <View style={[styles.avatarRing, isActive && styles.avatarRingActive]}>
                    <AvatarBadge profile={profile} size={22} />
                  </View>
                ) : (
                  <Ionicons
                    name={isActive ? tab.activeIcon : tab.idleIcon}
                    size={21}
                    color={isActive ? Colors.accentWhite : Colors.textSecondary}
                  />
                )}

                {showChatDot ? (
                  <View style={[styles.badgeDot, { backgroundColor: Colors.accentGreen }]} />
                ) : null}
                {showUpdateDot ? (
                  <View style={[styles.badgeDot, { backgroundColor: Colors.accentBlue }]} />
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
    backgroundColor: Colors.tabBarGlass,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.tabBarRim,
    paddingTop: 6,
    paddingBottom: 7,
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
    paddingVertical: 1,
    gap: 2,
  },
  iconWrap: {
    position: 'relative',
    width: 44,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  createPill: {
    width: 46,
    height: 34,
    borderRadius: 12,
    backgroundColor: Colors.surfaceHighest,
    borderWidth: 1,
    borderColor: Colors.tabBarRim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createPillActive: {
    backgroundColor: Colors.accentWhite,
    borderColor: Colors.accentWhite,
  },
  avatarRing: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  avatarRingActive: {
    borderColor: Colors.accentWhite,
  },
  badgeDot: {
    position: 'absolute',
    top: 2,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: Colors.tabBarGlass,
  },
  label: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 10.5,
    color: Colors.textMuted,
  },
  labelActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.accentWhite,
  },
});
