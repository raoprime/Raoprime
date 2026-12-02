import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BrandAssets } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { Colors, Fonts, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { StudioImage } from './studio-image';

/**
 * Balanced YouTube × Instagram native Android header:
 * Brand on the left; global Search, Activity Bell (updates + demo status),
 * and contextual Mix Console / Settings on the right (zero bottom-bar duplication).
 */
export function TopAppBar() {
  const {
    activeTab,
    setActiveTab,
    chatId,
    isUpdateAvailable,
    setSearchOpen,
    setNotificationsOpen,
    setWebSyncOpen,
  } = useApp();
  const { setFullPlayerOpen, isPlaying } = useAudioStudio();
  const { submittedDemos } = useArtistLibrary(chatId);

  if (activeTab === 'chat') {
    return null;
  }

  const hasNotificationDot = isUpdateAvailable || submittedDemos.length > 0;

  return (
    <View style={styles.wrap}>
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
          <View style={styles.logoWrap}>
            <StudioImage source={BrandAssets.logo} style={styles.logo} contentFit="cover" />
          </View>
          <Text style={styles.brandText}>Raoprime</Text>
        </Pressable>

        <View style={styles.actionsRow}>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setSearchOpen(true);
            }}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
            accessibilityRole="button"
            accessibilityLabel="Search Raoprime videos and music"
          >
            <Ionicons name="search-outline" size={21} color={Colors.textPrimary} />
          </Pressable>

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setNotificationsOpen(true);
            }}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
            accessibilityRole="button"
            accessibilityLabel="Studio activity and app updates"
          >
            <Ionicons name="notifications-outline" size={21} color={Colors.textPrimary} />
            {hasNotificationDot ? (
              <View
                style={[
                  styles.bellDot,
                  { backgroundColor: isUpdateAvailable ? Colors.accentBlue : Colors.ytRed },
                ]}
              />
            ) : null}
          </Pressable>

          {activeTab === 'you' ? (
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setWebSyncOpen(true);
              }}
              style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
              accessibilityRole="button"
              accessibilityLabel="Web sync and studio settings"
            >
              <Ionicons name="settings-outline" size={20} color={Colors.textPrimary} />
            </Pressable>
          ) : (
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setFullPlayerOpen(true);
              }}
              style={({ pressed }) => [
                styles.iconBtn,
                isPlaying && styles.mixerActiveBtn,
                pressed && styles.iconBtnPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Open 4-Stem Mix Console"
            >
              <Ionicons
                name="options-outline"
                size={20}
                color={isPlaying ? Colors.accentBlue : Colors.textPrimary}
              />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: Colors.surfaceGlass,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.tabBarRim,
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
    gap: 10,
  },
  logoWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    overflow: 'hidden',
  },
  logo: {
    width: 28,
    height: 28,
  },
  brandText: {
    fontFamily: Fonts.displayBold,
    fontSize: 20,
    letterSpacing: -0.6,
    color: Colors.textPrimary,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconBtn: {
    position: 'relative',
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnPressed: {
    backgroundColor: Colors.surfacePressed,
  },
  mixerActiveBtn: {
    backgroundColor: Colors.accentBlueMuted,
  },
  bellDot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: Colors.background,
  },
});
