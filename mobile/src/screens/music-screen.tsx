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
 * Clean, unified Music Soundstage screen: active preview player card with
 * inline 1-tap stem isolator pills, followed directly by studio master tracks.
 */
export function MusicScreen() {
  const { chatId, showToast } = useApp();
  const {
    tracks,
    currentTrack,
    currentTrackIndex,
    isPlaying,
    currentTimeSec,
    durationSec,
    soloStem,
    selectTrack,
    togglePlayPause,
    playNextTrack,
    playPrevTrack,
    setFullPlayerOpen,
    toggleStemSolo,
    resetMixer,
  } = useAudioStudio();

  const { savedTrackIds, toggleSavedTrack } = useArtistLibrary(chatId);
  const heroCover = BrandAssets.covers[currentTrack.slug] || BrandAssets.logo;
  const pct = durationSec > 0 ? Math.min(100, Math.max(0, (currentTimeSec / durationSec) * 100)) : 0;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerBlock}>
        <ThemedText variant="sectionTitle" style={styles.pageTitle}>
          Music &amp; Stems
        </ThemedText>
        <Text style={styles.pageSub}>
          Play studio previews and isolate individual instruments with 1 tap.
        </Text>
      </View>

      {/* Unified Active Player & Inline Stem Isolator */}
      <View style={styles.playerCard}>
        <View style={styles.playerTop}>
          <Image source={heroCover} style={styles.playerCover} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.playerGenre} numberOfLines={1}>
              {currentTrack.genre}
            </Text>
            <Text style={styles.playerTitle} numberOfLines={1}>
              {currentTrack.title}
            </Text>
            <Text style={styles.playerArtist} numberOfLines={1}>
              {currentTrack.artist}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setFullPlayerOpen(true);
            }}
            style={styles.mixConsoleBtn}
            accessibilityRole="button"
            accessibilityLabel="Open full stem mixer"
          >
            <Ionicons name="options-outline" size={16} color={Colors.textPrimary} />
            <Text style={styles.mixConsoleText}>Mixer</Text>
          </Pressable>
        </View>

        <View style={styles.progressSection}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${pct}%` }]} />
          </View>
          <View style={styles.timeRow}>
            <Text style={styles.timeText}>{formatDurationSeconds(currentTimeSec)}</Text>
            <Text style={styles.timeText}>{formatDurationSeconds(durationSec)}</Text>
          </View>
        </View>

        <View style={styles.transportRow}>
          <Pressable
            onPress={playPrevTrack}
            style={styles.secBtn}
            accessibilityRole="button"
            accessibilityLabel="Previous track"
          >
            <Ionicons name="play-skip-back" size={19} color={Colors.textPrimary} />
          </Pressable>

          <Pressable
            onPress={togglePlayPause}
            style={styles.playBtn}
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? 'Pause playback' : 'Play preview'}
          >
            <Ionicons
              name={isPlaying ? 'pause' : 'play'}
              size={20}
              color={Colors.textInverse}
              style={!isPlaying ? { marginLeft: 2 } : undefined}
            />
          </Pressable>

          <Pressable
            onPress={playNextTrack}
            style={styles.secBtn}
            accessibilityRole="button"
            accessibilityLabel="Next track"
          >
            <Ionicons name="play-skip-forward" size={19} color={Colors.textPrimary} />
          </Pressable>
        </View>

        {/* Inline 1-Tap Stem Isolator Pills */}
        <View style={styles.stemSection}>
          <Text style={styles.stemLabel}>HEAR BY INSTRUMENT (TAP TO SOLO)</Text>
          <View style={styles.stemWrap}>
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                resetMixer();
              }}
              style={[styles.stemChip, soloStem === null && styles.stemChipActive]}
            >
              <Text style={[styles.stemChipText, soloStem === null && { color: Colors.textInverse }]}>
                Full Mix
              </Text>
            </Pressable>

            {STEMS_META.map((stem) => {
              const active = soloStem === stem.key;
              return (
                <Pressable
                  key={stem.key}
                  onPress={() => {
                    triggerSelectionHaptic();
                    toggleStemSolo(stem.key);
                  }}
                  style={[styles.stemChip, active && styles.stemChipActive]}
                >
                  <Text style={[styles.stemChipText, active && { color: Colors.textInverse }]}>
                    {stem.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      {/* Clean Track Queue */}
      <View style={styles.listSection}>
        <Text style={styles.sectionLabel}>ALL TRACKS ({tracks.length})</Text>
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
    gap: Spacing.lg,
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
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 19,
  },
  playerCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  playerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  playerCover: {
    width: 64,
    height: 64,
    borderRadius: Radii.md,
  },
  playerGenre: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10.5,
    letterSpacing: 0.6,
    color: Colors.accentBlue,
    textTransform: 'uppercase',
  },
  playerTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 17,
    color: Colors.textPrimary,
  },
  playerArtist: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  mixConsoleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  mixConsoleText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  progressSection: {
    gap: 5,
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.surfaceHighest,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.accentWhite,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },
  secBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stemSection: {
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
    paddingTop: Spacing.md,
    gap: 8,
  },
  stemLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10.5,
    letterSpacing: 0.9,
    color: Colors.textMuted,
  },
  stemWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  stemChip: {
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  stemChipActive: {
    backgroundColor: Colors.accentWhite,
    borderColor: Colors.accentWhite,
  },
  stemChipText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  listSection: {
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
    width: 46,
    height: 46,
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
});
