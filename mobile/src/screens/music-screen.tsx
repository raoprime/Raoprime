import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BrandAssets, STEMS_META } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { Colors, Fonts, Radii, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatDurationSeconds } from '../utils/message-helpers';
import { ThemedText } from '../components/themed-text';

/**
 * Dedicated Soundstage & 4-Stem Audition screen keeping Home completely
 * focused while giving listeners a spacious studio track library.
 */
export function MusicScreen() {
  const { chatId, showToast } = useApp();
  const {
    tracks,
    currentTrack,
    currentTrackIndex,
    isPlaying,
    selectTrack,
    togglePlayPause,
    setFullPlayerOpen,
    toggleStemSolo,
  } = useAudioStudio();

  const { savedTrackIds, toggleSavedTrack } = useArtistLibrary(chatId);
  const heroCover = BrandAssets.covers[currentTrack.slug] || BrandAssets.logo;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerBlock}>
        <ThemedText variant="sectionTitle" style={styles.pageTitle}>
          Soundstage
        </ThemedText>
        <Text style={styles.pageSub}>
          Audition official studio masters and isolate individual instrument stems.
        </Text>
      </View>

      {/* Active Studio Spotlight Card */}
      <View style={styles.spotlightCard}>
        <Image source={heroCover} style={styles.spotlightCover} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.spotlightEyebrow}>ACTIVE SESSION</Text>
          <Text style={styles.spotlightTitle} numberOfLines={1}>
            {currentTrack.title}
          </Text>
          <Text style={styles.spotlightMeta} numberOfLines={1}>
            {currentTrack.genre} · {formatDurationSeconds(currentTrack.durationSec)}
          </Text>
        </View>
        <View style={styles.spotlightActions}>
          <Pressable
            onPress={togglePlayPause}
            style={({ pressed }) => [styles.playCircleBtn, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? 'Pause active master' : 'Play active master'}
          >
            <Ionicons
              name={isPlaying ? 'pause' : 'play'}
              size={18}
              color={Colors.textInverse}
              style={!isPlaying ? { marginLeft: 2 } : undefined}
            />
          </Pressable>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setFullPlayerOpen(true);
            }}
            style={({ pressed }) => [styles.mixerIconBtn, pressed && { opacity: 0.8 }]}
            accessibilityRole="button"
            accessibilityLabel="Open stem console"
          >
            <Ionicons name="options-outline" size={18} color={Colors.textPrimary} />
          </Pressable>
        </View>
      </View>

      {/* Clean Studio Catalog Track Rows */}
      <View style={styles.sectionBlock}>
        <Text style={styles.sectionLabel}>CATALOG RELEASES</Text>
        <View style={styles.listCard}>
          {tracks.map((track, idx) => {
            const active = idx === currentTrackIndex;
            const saved = savedTrackIds.includes(track.slug);
            const cover = BrandAssets.covers[track.slug] || BrandAssets.logo;
            return (
              <View key={track.slug}>
                <Pressable
                  onPress={() => selectTrack(idx, true)}
                  style={({ pressed }) => [
                    styles.trackRow,
                    active && styles.trackRowActive,
                    pressed && { opacity: 0.85 },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Play ${track.title}`}
                >
                  <Image source={cover} style={styles.trackThumb} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text
                      style={[styles.trackTitle, active && { color: Colors.accentBlue }]}
                      numberOfLines={1}
                    >
                      {track.title}
                    </Text>
                    <Text style={styles.trackArtist} numberOfLines={1}>
                      {track.artist}
                    </Text>
                  </View>
                  <Text style={styles.trackDur}>{formatDurationSeconds(track.durationSec)}</Text>
                  <Pressable
                    onPress={async (e) => {
                      e.stopPropagation();
                      const nowSaved = await toggleSavedTrack(track.slug);
                      showToast(nowSaved ? `Saved ${track.title}` : `Removed ${track.title}`);
                    }}
                    style={styles.heartBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Toggle save for ${track.title}`}
                  >
                    <Ionicons
                      name={saved ? 'heart' : 'heart-outline'}
                      size={18}
                      color={saved ? Colors.accentRed : Colors.textMuted}
                    />
                  </Pressable>
                </Pressable>
                {idx < tracks.length - 1 ? <View style={styles.rowDivider} /> : null}
              </View>
            );
          })}
        </View>
      </View>

      {/* Instant 4-Stem Solo Launchpad */}
      <View style={styles.sectionBlock}>
        <Text style={styles.sectionLabel}>ISOLATE STEMS LIVE</Text>
        <View style={styles.stemGrid}>
          {STEMS_META.map((stem) => (
            <Pressable
              key={stem.key}
              onPress={() => {
                triggerSelectionHaptic();
                toggleStemSolo(stem.key);
                setFullPlayerOpen(true);
              }}
              style={({ pressed }) => [styles.stemTile, pressed && { opacity: 0.85 }]}
            >
              <Ionicons name="radio-outline" size={18} color={Colors.accentBlue} />
              <View style={{ flex: 1 }}>
                <Text style={styles.stemTileTitle}>{stem.label}</Text>
                <Text style={styles.stemTileSub}>Tap to solo in Mix Lab</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
            </Pressable>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.xl,
  },
  headerBlock: {
    gap: 4,
  },
  pageTitle: {
    fontSize: 24,
    lineHeight: 28,
  },
  pageSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13.5,
    color: Colors.textSecondary,
    lineHeight: 19,
  },
  spotlightCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderRadius: Radii.lg,
    padding: Spacing.md,
  },
  spotlightCover: {
    width: 62,
    height: 62,
    borderRadius: Radii.md,
  },
  spotlightEyebrow: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    letterSpacing: 1,
    color: Colors.accentBlue,
  },
  spotlightTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  spotlightMeta: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  spotlightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  playCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mixerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionBlock: {
    gap: Spacing.sm,
  },
  sectionLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    letterSpacing: 1,
    color: Colors.textMuted,
  },
  listCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    overflow: 'hidden',
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
  },
  trackRowActive: {
    backgroundColor: Colors.surfaceElevated,
  },
  trackThumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
  },
  trackTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14.5,
    color: Colors.textPrimary,
  },
  trackArtist: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  trackDur: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  heartBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowDivider: {
    height: 1,
    backgroundColor: Colors.borderSubtle,
    marginHorizontal: Spacing.md,
  },
  stemGrid: {
    gap: Spacing.sm,
  },
  stemTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 13,
  },
  stemTileTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  stemTileSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
});
