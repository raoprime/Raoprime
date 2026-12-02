import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BrandAssets, STEMS_META } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { Colors, Fonts, Radii, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatDurationSeconds } from '../utils/message-helpers';
import { StudioImage } from '../components/studio-image';

/**
 * YouTube Music inspired Music & Stems Soundstage screen featuring an ambient
 * LinearGradient canvas driven by currentTrack.ambientHex, interactive seekbar,
 * 1-tap stem solo pills, and borderless studio track queue.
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
    playbackRate,
    soloStem,
    selectTrack,
    togglePlayPause,
    playNextTrack,
    playPrevTrack,
    seekTo,
    cycleSpeed,
    setFullPlayerOpen,
    toggleStemSolo,
    resetMixer,
  } = useAudioStudio();

  const { savedTrackIds, toggleSavedTrack } = useArtistLibrary(chatId);
  const [scrubWidth, setScrubWidth] = useState(1);

  const heroCover = BrandAssets.covers[currentTrack.slug] || BrandAssets.logo;
  const pct = durationSec > 0 ? Math.min(100, Math.max(0, (currentTimeSec / durationSec) * 100)) : 0;
  const isCurrentSaved = savedTrackIds.includes(currentTrack.slug);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Dynamic Ambient Showcase Stage */}
      <LinearGradient
        colors={[currentTrack.ambientHex || '#2C1B12', '#101015', Colors.background]}
        style={styles.ambientStage}
      >
        <View style={styles.heroRow}>
          <View style={styles.coverWrap}>
            <StudioImage source={heroCover} style={styles.heroCover} />
          </View>

          <View style={styles.metaCol}>
            <Text style={styles.genreLabel} numberOfLines={1}>
              {currentTrack.genre}
            </Text>
            <Text style={styles.trackTitle} numberOfLines={2}>
              {currentTrack.title}
            </Text>
            <Text style={styles.artistText} numberOfLines={1}>
              {currentTrack.artist}
            </Text>
          </View>
        </View>

        {/* Quick Console Row */}
        <View style={styles.quickActionRow}>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setFullPlayerOpen(true);
            }}
            style={styles.consolePill}
            accessibilityRole="button"
            accessibilityLabel="Open full stem mixer"
          >
            <Ionicons name="options-outline" size={16} color={Colors.accentWhite} />
            <Text style={styles.consoleText}>4-Stem Mixer</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              cycleSpeed();
            }}
            style={styles.smallPill}
          >
            <Text style={styles.smallPillText}>{playbackRate}x</Text>
          </Pressable>

          <Pressable
            onPress={async () => {
              const saved = await toggleSavedTrack(currentTrack.slug);
              showToast(saved ? `Saved ${currentTrack.title}` : `Removed ${currentTrack.title}`);
            }}
            style={styles.smallPill}
            accessibilityRole="button"
            accessibilityLabel={`Toggle save for ${currentTrack.title}`}
          >
            <Ionicons
              name={isCurrentSaved ? 'heart' : 'heart-outline'}
              size={17}
              color={isCurrentSaved ? Colors.accentRed : Colors.textPrimary}
            />
          </Pressable>
        </View>

        {/* Interactive Touch-Seekable Progress Scrubber */}
        <View style={styles.scrubberBlock}>
          <Pressable
            onLayout={(e) => setScrubWidth(Math.max(1, e.nativeEvent.layout.width))}
            onPress={(e) => {
              if (durationSec <= 0) return;
              const ratio = Math.min(1, Math.max(0, e.nativeEvent.locationX / scrubWidth));
              seekTo(ratio * durationSec);
            }}
            style={styles.scrubberHit}
            accessibilityRole="adjustable"
            accessibilityLabel="Seek studio preview timeline"
          >
            <View style={styles.scrubberTrack}>
              <View style={[styles.scrubberFill, { width: `${pct}%` }]} />
              <View style={[styles.scrubberThumb, { left: `${pct}%` }]} />
            </View>
          </Pressable>

          <View style={styles.timeRow}>
            <Text style={styles.timeText}>{formatDurationSeconds(currentTimeSec)}</Text>
            <Text style={styles.timeText}>{formatDurationSeconds(durationSec)}</Text>
          </View>
        </View>

        {/* Transport Controls */}
        <View style={styles.transportRow}>
          <Pressable
            onPress={playPrevTrack}
            style={styles.secBtn}
            accessibilityRole="button"
            accessibilityLabel="Previous track"
          >
            <Ionicons name="play-skip-back" size={20} color={Colors.textPrimary} />
          </Pressable>

          <Pressable
            onPress={togglePlayPause}
            style={styles.playBtn}
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? 'Pause playback' : 'Play preview'}
          >
            <Ionicons
              name={isPlaying ? 'pause' : 'play'}
              size={24}
              color={Colors.textInverse}
              style={!isPlaying ? { marginLeft: 2.5 } : undefined}
            />
          </Pressable>

          <Pressable
            onPress={playNextTrack}
            style={styles.secBtn}
            accessibilityRole="button"
            accessibilityLabel="Next track"
          >
            <Ionicons name="play-skip-forward" size={20} color={Colors.textPrimary} />
          </Pressable>
        </View>

        {/* 1-Tap Stem Isolation Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.stemScroll}
        >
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
        </ScrollView>
      </LinearGradient>

      {/* Borderless Studio Track Queue */}
      <View style={styles.queueBlock}>
        <Text style={styles.queueHeading}>Studio Catalog</Text>

        {tracks.map((track, idx) => {
          const active = idx === currentTrackIndex;
          const saved = savedTrackIds.includes(track.slug);
          const cover = BrandAssets.covers[track.slug] || BrandAssets.logo;
          return (
            <Pressable
              key={track.slug}
              onPress={() => selectTrack(idx, true)}
              style={({ pressed }) => [
                styles.trackRow,
                active && styles.trackRowActive,
                pressed && { opacity: 0.84 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Play ${track.title}`}
            >
              <View style={styles.trackThumbWrap}>
                <StudioImage source={cover} style={styles.trackThumb} />
                {active ? (
                  <View style={styles.playingOverlay}>
                    <Ionicons
                      name={isPlaying ? 'volume-high' : 'play'}
                      size={15}
                      color={Colors.accentWhite}
                    />
                  </View>
                ) : null}
              </View>

              <View style={styles.trackMeta}>
                <Text
                  style={[styles.rowTitle, active && { color: Colors.accentBlue }]}
                  numberOfLines={1}
                >
                  {track.title}
                </Text>
                <Text style={styles.rowSub} numberOfLines={1}>
                  {track.artist} · {formatDurationSeconds(track.durationSec)}
                </Text>
              </View>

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
                  size={19}
                  color={saved ? Colors.accentRed : Colors.textMuted}
                />
              </Pressable>
            </Pressable>
          );
        })}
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
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  ambientStage: {
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: Spacing.md,
  },
  heroRow: {
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  coverWrap: {
    width: 96,
    height: 96,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
  },
  heroCover: {
    width: '100%',
    height: '100%',
  },
  metaCol: {
    flex: 1,
    gap: 4,
  },
  genreLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.accentBlue,
  },
  trackTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 21,
    lineHeight: 26,
    color: Colors.textPrimary,
  },
  artistText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    color: 'rgba(244, 244, 245, 0.78)',
  },
  quickActionRow: {
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  consolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.chipSurface,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  consoleText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  smallPill: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    backgroundColor: Colors.chipSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallPillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  scrubberBlock: {
    paddingHorizontal: Spacing.lg,
    gap: 4,
  },
  scrubberHit: {
    paddingVertical: 8,
  },
  scrubberTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    position: 'relative',
  },
  scrubberFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: Colors.accentWhite,
  },
  scrubberThumb: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    marginLeft: -6,
    backgroundColor: Colors.accentWhite,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11,
    color: 'rgba(244,244,245,0.68)',
    fontVariant: ['tabular-nums'],
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
  },
  secBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stemScroll: {
    paddingHorizontal: Spacing.lg,
    gap: 8,
    paddingTop: 4,
  },
  stemChip: {
    backgroundColor: Colors.chipSurface,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  stemChipActive: {
    backgroundColor: Colors.accentWhite,
  },
  stemChipText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  queueBlock: {
    gap: Spacing.xs,
  },
  queueHeading: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xs,
    fontFamily: Fonts.displaySemiBold,
    fontSize: 17.5,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
  },
  trackRowActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  trackThumbWrap: {
    width: 52,
    height: 52,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  trackThumb: {
    width: '100%',
    height: '100%',
  },
  playingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.52)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackMeta: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14.5,
    color: Colors.textPrimary,
  },
  rowSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  heartBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
