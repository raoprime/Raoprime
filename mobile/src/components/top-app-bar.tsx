import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { BrandAssets } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { Colors, Fonts, HairlineWidth, Spacing } from '../theme';
import { StudioImage } from './studio-image';
import { LiveStatusDot, TactilePressable } from './ui-primitives';

/**
 * Quiet editorial studio header:
 * Brand mark & live charter status on the left; strictly two bare geometric Feather
 * glyphs on the right (no noisy circular containers or pill clutter).
 */
export function TopAppBar() {
  const {
    activeTab,
    setActiveTab,
    chatId,
    isServerOnline,
    isUpdateAvailable,
    supportTickets,
    setSearchOpen,
    setNotificationsOpen,
    setActiveStoryIndex,
    setWebSyncOpen,
    openSupportCenter,
  } = useApp();
  const { submittedDemos } = useArtistLibrary(chatId);

  if (activeTab === 'chat') {
    return null;
  }

  const hasInboxAlert = isUpdateAvailable || submittedDemos.length > 0;
  const openTicketsCount = supportTickets.filter((t) => t.status !== 'resolved').length;

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={styles.leftCluster}>
          <TactilePressable
            onPress={() => setActiveTab('home')}
            style={styles.brandPress}
            accessibilityRole="button"
            accessibilityLabel="Raoprime Home"
          >
            <View style={styles.logoWrap}>
              <StudioImage source={BrandAssets.logo} style={styles.logo} contentFit="cover" />
            </View>
            <Text style={styles.brandText}>Raoprime</Text>
          </TactilePressable>

          <TactilePressable
            onPress={() => setActiveStoryIndex(0)}
            style={styles.charterTrigger}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Open Raoprime Studio highlights"
          >
            <LiveStatusDot
              active={isServerOnline}
              color={isServerOnline ? Colors.accentGreen : Colors.textMuted}
              size={5}
            />
            <Text style={styles.charterLabel}>Studio</Text>
          </TactilePressable>
        </View>

        <View style={styles.actionsRow}>
          <TactilePressable
            onPress={() => setSearchOpen(true)}
            style={styles.bareGlyphBtn}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Search Raoprime videos and music"
          >
            <Feather name="search" size={20} color={Colors.textPrimary} />
          </TactilePressable>

          {activeTab === 'you' ? (
            <>
              <TactilePressable
                onPress={() => openSupportCenter()}
                style={styles.bareGlyphBtn}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Open Studio Support"
              >
                <Feather name="headphones" size={19} color={Colors.textPrimary} />
                {openTicketsCount > 0 ? (
                  <View style={[styles.bellDot, { backgroundColor: Colors.accentGreen }]} />
                ) : null}
              </TactilePressable>

              <TactilePressable
                onPress={() => setWebSyncOpen(true)}
                style={styles.bareGlyphBtn}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Open Studio Settings"
              >
                <Feather name="settings" size={19} color={Colors.textPrimary} />
              </TactilePressable>
            </>
          ) : (
            <TactilePressable
              onPress={() => setNotificationsOpen(true)}
              style={styles.bareGlyphBtn}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Studio activity and app updates"
            >
              <Feather name="bell" size={20} color={Colors.textPrimary} />
              {hasInboxAlert ? (
                <View
                  style={[
                    styles.bellDot,
                    { backgroundColor: isUpdateAvailable ? Colors.accentBlue : Colors.ytRed },
                  ]}
                />
              ) : null}
            </TactilePressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: Colors.background,
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
  },
  row: {
    height: 52,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandPress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  logoWrap: {
    width: 26,
    height: 26,
    borderRadius: 6,
    overflow: 'hidden',
  },
  logo: {
    width: 26,
    height: 26,
  },
  brandText: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 19,
    letterSpacing: -0.45,
    color: Colors.textPrimary,
  },
  charterTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderLeftWidth: HairlineWidth,
    borderLeftColor: Colors.hairlineStrong,
  },
  charterLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bareGlyphBtn: {
    position: 'relative',
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 6,
    height: 6,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: Colors.background,
  },
});
