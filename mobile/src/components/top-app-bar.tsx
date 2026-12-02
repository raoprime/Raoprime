import React from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandAssets } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { Colors, Fonts, Radii, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { getDisplayName } from '../utils/message-helpers';
import { AvatarBadge } from './avatar-badge';

/**
 * Compact YouTube-style dark header with live studio status pill, web portal
 * shortcut, in-app update trigger, and profile avatar.
 */
export function TopAppBar() {
  const insets = useSafeAreaInsets();
  const {
    activeTab,
    profile,
    chatId,
    serverState,
    wsStatus,
    setActiveTab,
    isUpdateAvailable,
    updateInfo,
    setUpdateModalOpen,
  } = useApp();

  if (activeTab === 'chat') {
    return null;
  }

  const liveColor =
    wsStatus === 'connected'
      ? Colors.accentGreen
      : wsStatus === 'connecting' || wsStatus === 'reconnecting'
        ? Colors.accentAmber
        : Colors.textMuted;

  return (
    <LinearGradient
      colors={['#14151A', Colors.background]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={[styles.wrap, { paddingTop: Math.max(insets.top, 8) }]}
    >
      <View style={styles.row}>
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setActiveTab('home');
          }}
          style={({ pressed }) => [styles.brandPress, pressed && { opacity: 0.78 }]}
          accessibilityRole="button"
          accessibilityLabel="Raoprime Home"
        >
          <Image source={BrandAssets.logo} style={styles.logo} />
          <View>
            <View style={styles.brandRow}>
              <Text style={styles.brandText}>Raoprime</Text>
              <View style={[styles.liveDot, { backgroundColor: liveColor }]} />
            </View>
            <Text style={styles.brandSub}>Creator Studio · @raoprimemusic</Text>
          </View>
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
              <Ionicons name="sparkles" size={12} color={Colors.accentBlue} />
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
            <Ionicons name="chatbubble-ellipses-outline" size={19} color={Colors.textPrimary} />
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
              isUpdateAvailable && styles.iconBtnUpdate,
              pressed && { backgroundColor: Colors.surfacePressed },
            ]}
            accessibilityRole="button"
            accessibilityLabel="In-app updates"
          >
            <Ionicons
              name={isUpdateAvailable ? 'cloud-download' : 'cloud-download-outline'}
              size={19}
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
            <AvatarBadge profile={profile} size={32} />
          </Pressable>
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.borderSubtle,
    zIndex: 20,
  },
  row: {
    height: 54,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandPress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logo: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandText: {
    fontFamily: Fonts.displayBold,
    fontSize: 18,
    lineHeight: 20,
    letterSpacing: -0.45,
    color: Colors.textPrimary,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  brandSub: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 10,
    lineHeight: 13,
    color: Colors.textMuted,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  updatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.accentBlueMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(62,166,255,0.45)',
    paddingHorizontal: 9,
    paddingVertical: 5,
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
  iconBtnUpdate: {
    backgroundColor: Colors.accentBlueMuted,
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
    marginLeft: 2,
    padding: 2,
    borderRadius: 20,
  },
});
