import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandAssets } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { Colors, Fonts, Radii, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { getDisplayName } from '../utils/message-helpers';
import { AvatarBadge } from './avatar-badge';
import { ThemedText } from './themed-text';
import { VerifiedBadge } from './verified-badge';

export function TopAppBar() {
  const insets = useSafeAreaInsets();
  const {
    profile,
    activeTab,
    setActiveTab,
    isUpdateAvailable,
    setUpdateModalOpen,
    checkAppUpdate,
  } = useApp();

  return (
    <View
      style={[
        styles.wrapper,
        {
          paddingTop: Math.max(insets.top, Spacing.sm),
        },
      ]}
    >
      <View style={styles.bar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Raoprime Home"
          onPress={() => {
            triggerSelectionHaptic();
            setActiveTab('home');
          }}
          style={({ pressed }) => [styles.brandBtn, pressed && styles.pressedFade]}
        >
          <Image source={BrandAssets.logo} style={styles.logo} />
          <ThemedText style={styles.brandName}>Raoprime</ThemedText>
          <VerifiedBadge size={14} color={Colors.textSecondary} />
        </Pressable>

        <View style={styles.rightCluster}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quick open chat"
            onPress={() => {
              triggerSelectionHaptic();
              setActiveTab('chat');
            }}
            style={({ pressed }) => [styles.iconActionBtn, pressed && styles.pressedFade]}
          >
            <Ionicons
              name={activeTab === 'chat' ? 'chatbubble-ellipses' : 'chatbubble-ellipses-outline'}
              size={20}
              color={activeTab === 'chat' ? Colors.accentWhite : Colors.textPrimary}
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="In-app updates"
            onPress={() => {
              triggerSelectionHaptic();
              checkAppUpdate(false);
              setUpdateModalOpen(true);
            }}
            style={({ pressed }) => [styles.iconActionBtn, pressed && styles.pressedFade]}
          >
            <Ionicons
              name={isUpdateAvailable ? 'cloud-download' : 'arrow-down-circle-outline'}
              size={21}
              color={isUpdateAvailable ? Colors.accentBlue : Colors.textPrimary}
            />
            {isUpdateAvailable ? <View style={styles.badgeDot} /> : null}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open profile for ${getDisplayName(profile)}`}
            onPress={() => {
              triggerSelectionHaptic();
              setActiveTab('you');
            }}
            style={({ pressed }) => [styles.avatarBtn, pressed && styles.pressedFade]}
          >
            <AvatarBadge profile={profile} size={28} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: Colors.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.borderSubtle,
  },
  bar: {
    height: 48,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  brandBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  logo: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  brandName: {
    fontFamily: Fonts.displayBold,
    fontSize: 18,
    letterSpacing: -0.5,
    color: Colors.textPrimary,
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badgeDot: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.accentRed,
  },
  avatarBtn: {
    padding: 2,
    borderRadius: Radii.pill,
  },
  pressedFade: {
    opacity: 0.72,
  },
});
