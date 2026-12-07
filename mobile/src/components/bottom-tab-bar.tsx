import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/app-context';
import { Colors, HairlineWidth } from '../theme';
import type { AppTabKey } from '../types/raoprime';
import { triggerSelectionHaptic } from '../utils/haptics';
import { AvatarBadge } from './avatar-badge';
import { useDeviceInsets } from './ui-primitives';

interface TabItemConfig {
  key: AppTabKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
  isAvatar?: boolean;
}

const TABS: TabItemConfig[] = [
  { key: 'home', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  { key: 'music', label: 'Music', icon: 'disc-outline', activeIcon: 'disc' },
  {
    key: 'chat',
    label: 'Chat',
    icon: 'chatbubble-ellipses-outline',
    activeIcon: 'chatbubble-ellipses',
  },
  { key: 'you', label: 'Profile', icon: 'person-outline', activeIcon: 'person', isAvatar: true },
];

/**
 * Minimalist icon-only 4-tab obsidian dock (YouTube/Instagram style):
 * zero text clutter, zero top indicator bar, large solid filled active icons,
 * crisp outline inactive icons, and clean circular avatar/brand badge.
 */
export function BottomTabBar() {
  const { activeTab, setActiveTab, messages, profile, isUpdateAvailable } = useApp();
  const insets = useDeviceInsets();
  const popScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    popScale.setValue(0.88);
    Animated.spring(popScale, {
      toValue: 1,
      damping: 16,
      stiffness: 320,
      mass: 0.6,
      useNativeDriver: true,
    }).start();
  }, [activeTab, popScale]);

  const hasUnreadChat = messages.some((m) => m.sender !== 'Client' && m.status !== 'seen');
  const bottomInset = Math.max(insets.bottom, 10);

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
                if (activeTab !== tab.key) {
                  triggerSelectionHaptic();
                }
                setActiveTab(tab.key);
              }}
              style={({ pressed }) => [styles.tabBtn, pressed && { opacity: 0.68 }]}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={tab.label}
            >
              <Animated.View
                style={[
                  styles.iconSlot,
                  isActive && { transform: [{ scale: popScale }] },
                ]}
              >
                {tab.isAvatar ? (
                  <View
                    style={[
                      styles.avatarWrap,
                      isActive && styles.avatarWrapActive,
                    ]}
                  >
                    <AvatarBadge profile={profile} size={25} />
                  </View>
                ) : (
                  <Ionicons
                    name={isActive ? tab.activeIcon : tab.icon}
                    size={26}
                    color={isActive ? Colors.accentWhite : Colors.textMuted}
                  />
                )}

                {showChatDot ? (
                  <View style={[styles.badgeDot, { backgroundColor: Colors.accentGreen }]} />
                ) : null}
                {showUpdateDot ? (
                  <View style={[styles.badgeDot, { backgroundColor: Colors.accentBlue }]} />
                ) : null}
              </Animated.View>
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
    borderTopWidth: HairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.05)',
    paddingTop: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 36,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
  },
  iconSlot: {
    position: 'relative',
    width: 34,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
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
    right: 1,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    borderWidth: 1.2,
    borderColor: Colors.background,
  },
});
