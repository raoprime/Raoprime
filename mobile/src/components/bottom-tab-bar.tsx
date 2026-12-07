import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/app-context';
import { Colors, Fonts, HairlineWidth } from '../theme';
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
 * Architectural level 4-tab obsidian dock with YouTube/Instagram-style outline -> filled
 * active icons, a sliding 2px active hairline indicator, and Android gesture-bar clearance.
 */
export function BottomTabBar() {
  const { activeTab, setActiveTab, messages, profile, isUpdateAvailable } = useApp();
  const insets = useDeviceInsets();
  const [barWidth, setBarWidth] = useState(0);

  const activeIdx = Math.max(0, TABS.findIndex((t) => t.key === activeTab));
  const indicatorX = useRef(new Animated.Value(0)).current;
  const popScale = useRef(new Animated.Value(1)).current;
  const tabSlotWidth = barWidth > 0 ? barWidth / TABS.length : 0;

  useEffect(() => {
    if (tabSlotWidth <= 0) return;
    const targetX = activeIdx * tabSlotWidth + (tabSlotWidth - 18) / 2;
    Animated.spring(indicatorX, {
      toValue: targetX,
      damping: 22,
      stiffness: 260,
      mass: 0.8,
      useNativeDriver: true,
    }).start();
  }, [activeIdx, indicatorX, tabSlotWidth]);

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
  const bottomInset = Math.max(insets.bottom, 12);

  return (
    <View style={[styles.container, { paddingBottom: bottomInset }]}>
      {tabSlotWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.activeLine,
            { transform: [{ translateX: indicatorX }] },
          ]}
        />
      ) : null}

      <View
        style={styles.row}
        onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
      >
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
                      !isActive && { opacity: 0.72 },
                      isActive && styles.avatarWrapActive,
                    ]}
                  >
                    <AvatarBadge profile={profile} size={20} />
                  </View>
                ) : (
                  <Ionicons
                    name={isActive ? tab.activeIcon : tab.icon}
                    size={22}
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
    backgroundColor: Colors.background,
    borderTopWidth: HairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.06)',
    paddingTop: 7,
  },
  activeLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 18,
    height: 2,
    borderRadius: 1,
    backgroundColor: Colors.accentWhite,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
    gap: 4,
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
    color: Colors.textMuted,
  },
  labelActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.accentWhite,
  },
});
