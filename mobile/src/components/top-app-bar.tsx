import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BrandAssets } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { Colors, Fonts, Radii, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';

/**
 * Clean minimal header showing only Raoprime branding and an Update pill ONLY
 * when a newer APK release is available (no redundant chat/profile icons).
 */
export function TopAppBar() {
  const {
    activeTab,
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

        {isUpdateAvailable && updateInfo ? (
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setUpdateModalOpen(true);
            }}
            style={({ pressed }) => [styles.updatePill, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
            accessibilityLabel="In-app updates"
          >
            <Ionicons name="cloud-download-outline" size={14} color={Colors.accentBlue} />
            <Text style={styles.updatePillText}>Update v{updateInfo.latestVersion}</Text>
          </Pressable>
        ) : null}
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
    gap: 10,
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
  updatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.accentBlueMuted,
    borderWidth: 1,
    borderColor: Colors.accentBlue,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  updatePillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11.5,
    color: Colors.accentBlue,
  },
});
