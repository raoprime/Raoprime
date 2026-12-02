import React from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BrandAssets } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { Colors, Fonts, Radii, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { getDisplayName } from '../utils/message-helpers';
import { AvatarBadge } from './avatar-badge';

/**
 * Clean YouTube-grade 54px top header: bold wordmark on the left, spaced action
 * icons and artist avatar on the right, crisp 1px bottom divider.
 */
export function TopAppBar() {
  const {
    activeTab,
    profile,
    chatId,
    serverState,
    setActiveTab,
    isUpdateAvailable,
    updateInfo,
    setUpdateModalOpen,
  } = useApp();

  if (activeTab === 'chat') {
    return null;
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setActiveTab('home');
          }}
          style={({ pressed }) => [styles.brandPress, pressed && { opacity: 0.75 }]}
          accessibilityRole="button"
          accessibilityLabel="Raoprime Home"
        >
          <Image source={BrandAssets.logo} style={styles.logo} />
          <Text style={styles.brandText}>Raoprime</Text>
        </Pressable>

        <View style={styles.actions}>
          {isUpdateAvailable && updateInfo ? (
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setUpdateModalOpen(true);
              }}
              style={({ pressed }) => [styles.updatePill, pressed && { opacity: 0.85 }]}
              accessibilityRole="button"
              accessibilityLabel={`Update available v${updateInfo.latestVersion}`}
            >
              <Text style={styles.updatePillText}>v{updateInfo.latestVersion}</Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setActiveTab('chat');
            }}
            style={({ pressed }) => [
              styles.iconBtn,
              pressed && { backgroundColor: Colors.surfacePressed },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Quick open chat"
          >
            <Ionicons name="chatbubble-outline" size={20} color={Colors.textPrimary} />
          </Pressable>

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              if (updateInfo || isUpdateAvailable) {
                setUpdateModalOpen(true);
              } else {
                const url = `${serverState.resolvedUrl}/chat?chat=${encodeURIComponent(chatId)}`;
                Linking.openURL(url).catch(() => {});
              }
            }}
            style={({ pressed }) => [
              styles.iconBtn,
              pressed && { backgroundColor: Colors.surfacePressed },
            ]}
            accessibilityRole="button"
            accessibilityLabel="In-app updates"
          >
            <Ionicons
              name={isUpdateAvailable ? 'cloud-download' : 'cloud-download-outline'}
              size={20}
              color={isUpdateAvailable ? Colors.accentBlue : Colors.textPrimary}
            />
            {isUpdateAvailable ? <View style={styles.updateDot} /> : null}
          </Pressable>

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setActiveTab('you');
            }}
            style={({ pressed }) => [styles.avatarBtn, pressed && { opacity: 0.8 }]}
            accessibilityRole="button"
            accessibilityLabel={`Open profile for ${getDisplayName(profile)}`}
          >
            <AvatarBadge profile={profile} size={28} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: Colors.background,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  row: {
    height: 52,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandPress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  logo: {
    width: 28,
    height: 28,
    borderRadius: 7,
  },
  brandText: {
    fontFamily: Fonts.displayBold,
    fontSize: 19,
    letterSpacing: -0.5,
    color: Colors.textPrimary,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  updatePill: {
    backgroundColor: Colors.accentBlueMuted,
    borderWidth: 1,
    borderColor: Colors.accentBlue,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  updatePillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.accentBlue,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  updateDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.accentBlue,
  },
  avatarBtn: {
    marginLeft: 4,
    padding: 2,
    borderRadius: 18,
  },
});
