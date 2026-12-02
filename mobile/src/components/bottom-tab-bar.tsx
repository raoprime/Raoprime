import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useApp } from '../context/app-context';
import { Colors, Fonts, HairlineWidth } from '../theme';
import type { AppTabKey } from '../types/raoprime';
import { triggerSelectionHaptic } from '../utils/haptics';
import { AvatarBadge } from './avatar-badge';
import { useDeviceInsets } from './ui-primitives';

interface TabItemConfig {
  key: AppTabKey;
  label: string;
  icon: keyof typeof Feather.glyphMap;
  isAvatar?: boolean;
}

const TABS: TabItemConfig[] = [
  { key: 'home', label: 'Home', icon: 'home' },
  { key: 'music', label: 'Music', icon: 'disc' },
  { key: 'demo', label: 'Submit', icon: 'plus-circle' },
  { key: 'chat', label: 'Chat', icon: 'message-circle' },
  { key: 'you', label: 'You', icon: 'user', isAvatar: true },
];

/**
 * Architectural 5-tab obsidian dock with a consistent per-tab top Raoprime Red (#D71920)
 * active indicator across all 5 destinations and Android gesture-bar clearance.
 */
export function BottomTabBar() {
  const { activeTab, setActiveTab, messages, profile, isUpdateAvailable } = useApp();
  const insets = useDeviceInsets();

  const hasUnreadChat = messages.some((m) => m.sender !== 'Client' && m.status !== 'seen');
  const bottomInset = Math.max(insets.bottom, 12);

  return (
    <View style={[styles.container, { paddingBottom: bottomInset }]}>
      <View style={styles.row}>
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          const showChatDot = tab.key === 'chat' && hasUnreadChat && !isActive;
          const showUpdateDot = tab.key === 'you' && isUpdateAvailable && !isActive;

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
              aria-selected={isActive}
              accessibilityLabel={tab.label}
            >
              <View style={[styles.topIndicator, isActive && styles.topIndicatorActive]} />

              <View style={styles.iconSlot}>
                {tab.isAvatar ? (
                  <View style={[styles.avatarWrap, isActive && styles.avatarWrapActive]}>
                    <AvatarBadge profile={profile} size={20} />
                  </View>
                ) : (
                  <Feather
                    name={tab.icon}
                    size={20}
                    color={isActive ? Colors.accentWhite : Colors.textMuted}
                  />
                )}

                {showChatDot ? (
                  <View style={[styles.badgeDot, { backgroundColor: Colors.accentGreen }]} />
                ) : null}
                {showUpdateDot ? (
                  <View style={[styles.badgeDot, { backgroundColor: Colors.brandRed }]} />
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
    position: 'relative',
    backgroundColor: Colors.tabBarGlass,
    borderTopWidth: HairlineWidth,
    borderTopColor: Colors.hairline,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 10,
    paddingBottom: 3,
    gap: 4,
    position: 'relative',
  },
  topIndicator: {
    position: 'absolute',
    top: 3,
    width: 22,
    height: 2.5,
    borderRadius: 1.5,
    backgroundColor: 'transparent',
  },
  topIndicatorActive: {
    backgroundColor: Colors.brandRed,
  },
  iconSlot: {
    position: 'relative',
    width: 32,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarWrap: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  avatarWrapActive: {
    borderColor: Colors.accentWhite,
  },
  badgeDot: {
    position: 'absolute',
    top: 0,
    right: 2,
    width: 6,
    height: 6,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: Colors.tabBarGlass,
  },
  label: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 10.5,
    lineHeight: 14,
    color: Colors.textMuted,
  },
  labelActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.accentWhite,
  },
});
