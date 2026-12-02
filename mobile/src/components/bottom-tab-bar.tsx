import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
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
 * Architectural level 5-tab obsidian dock with a single sliding 2px hairline
 * active indicator, uniform stroke glyphs (no toy '+' block), and explicit Android
 * gesture-bar clearance.
 */
export function BottomTabBar() {
  const { activeTab, setActiveTab, messages, profile, isUpdateAvailable } = useApp();
  const insets = useDeviceInsets();
  const [barWidth, setBarWidth] = useState(0);

  const activeIdx = Math.max(0, TABS.findIndex((t) => t.key === activeTab));
  const indicatorX = useRef(new Animated.Value(0)).current;
  const tabSlotWidth = barWidth > 0 ? barWidth / TABS.length : 0;

  useEffect(() => {
    if (tabSlotWidth <= 0) return;
    const targetX = activeIdx * tabSlotWidth + (tabSlotWidth - 22) / 2;
    Animated.spring(indicatorX, {
      toValue: targetX,
      damping: 22,
      stiffness: 260,
      mass: 0.8,
      useNativeDriver: true,
    }).start();
  }, [activeIdx, indicatorX, tabSlotWidth]);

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
                triggerSelectionHaptic();
                setActiveTab(tab.key);
              }}
              style={({ pressed }) => [styles.tabBtn, pressed && { opacity: 0.68 }]}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={tab.label}
            >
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
    position: 'relative',
    backgroundColor: Colors.tabBarGlass,
    borderTopWidth: HairlineWidth,
    borderTopColor: Colors.hairline,
    paddingTop: 9,
  },
  activeLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 22,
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
