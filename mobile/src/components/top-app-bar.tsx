import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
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
  const { profile, wsStatus, setActiveTab } = useApp();

  const statusColor =
    wsStatus === 'connected'
      ? Colors.accentGreen
      : wsStatus === 'reconnecting' || wsStatus === 'connecting'
      ? Colors.accentAmber
      : Colors.textMuted;

  const statusLabel =
    wsStatus === 'connected'
      ? 'Synced'
      : wsStatus === 'reconnecting'
      ? 'Reconnecting'
      : wsStatus === 'connecting'
      ? 'Connecting'
      : 'Offline';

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
          {wsStatus !== 'connected' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Connection status ${statusLabel}`}
              onPress={() => {
                triggerSelectionHaptic();
                setActiveTab('chat');
              }}
              style={({ pressed }) => [
                styles.syncPill,
                pressed && { backgroundColor: Colors.surfaceHighest },
              ]}
            >
              <View style={[styles.dot, { backgroundColor: statusColor }]} />
              <ThemedText variant="caption" style={styles.syncText}>
                {statusLabel}
              </ThemedText>
            </Pressable>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open profile for ${getDisplayName(profile)}`}
            onPress={() => {
              triggerSelectionHaptic();
              setActiveTab('you');
            }}
            style={({ pressed }) => [styles.avatarBtn, pressed && styles.pressedFade]}
          >
            <AvatarBadge profile={profile} size={30} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: Colors.surfaceGlass,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.borderSubtle,
  },
  bar: {
    height: 50,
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
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  brandName: {
    fontFamily: Fonts.displayBold,
    fontSize: 18,
    letterSpacing: -0.4,
    color: Colors.textPrimary,
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  syncText: {
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyMedium,
    fontSize: 11,
  },
  avatarBtn: {
    padding: 2,
    borderRadius: Radii.pill,
  },
  pressedFade: {
    opacity: 0.72,
  },
});
