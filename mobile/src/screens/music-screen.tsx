import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BrandAssets, STEMS_META } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { Colors, Fonts, HairlineWidth, Radii, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatDurationSeconds } from '../utils/message-helpers';
import { StudioImage } from '../components/studio-image';
import { AnimatedWaveform, HairlineDivider, TactilePressable } from '../components/ui-primitives';

const SHORT_STEM_LABELS: Record<string, string> = {
  melody: 'Lead',
  chords: 'Chords',
  bass: 'Bass',
  foley: 'Room',
};

/**
 * Hardware-inspired Studio Soundstage:
 * Generous album cover -> bare action glyphs -> 1:1 draggable PanResponder scrubber ->
 * equal-fit hairline Stem Segment Console (zero horizontal overflow) -> hairline Catalog list.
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
  const [dragPct, setDragPct] = useState<number | null>(null);

  const scrubWidthRef = useRef(1);
  scrubWidthRef.current = scrubWidth;
  const durationRef = useRef(durationSec);
  durationRef.current = durationSec;
  const seekToRef = useRef(seekTo);
  seekToRef.current = seekTo;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          const w = Math.max(1, scrubWidthRef.current);
          const ratio = Math.min(1, Math.max(0, evt.nativeEvent.locationX / w));
          setDragPct(ratio * 100);
        },
        onPanResponderMove: (evt) => {
          const w = Math.max(1, scrubWidthRef.current);
          const ratio = Math.min(1, Math.max(0, evt.nativeEvent.locationX / w));
          setDragPct(ratio * 100);
        },
        onPanResponderRelease: (evt) => {
          const w = Math.max(1, scrubWidthRef.current);
          const ratio = Math.min(1, Math.max(0, evt.nativeEvent.locationX / w));
          setDragPct(null);
          triggerSelectionHaptic();
          if (durationRef.current > 0) {
            seekToRef.current(ratio * durationRef.current);
          }
        },
        onPanResponderTerminate: () => {
          setDragPct(null);
        },
      }),
    [],
  );

  const heroCover = BrandAssets.covers[currentTrack.slug] || BrandAssets.logo;
  const livePct = durationSec > 0 ? Math.min(100, Math.max(0, (currentTimeSec / durationSec) * 100)) : 0;
  const pct = dragPct !== null ? dragPct : livePct;
  const displaySec = dragPct !== null ? (dragPct / 100) * (durationSec || 20) : currentTimeSec;
  const isCurrentSaved = savedTrackIds.includes(currentTrack.slug);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Atmospheric Soundstage Canvas */}
      <LinearGradient
        colors={[currentTrack.ambientHex || '#241812', '#0D0D11', Colors.background]}
        style={styles.ambientStage}
      >
        <View style={styles.coverStage}>
          <View style={styles.coverWrap}>
            <StudioImage source={heroCover} style={styles.heroCover} contentFit="cover" />
          </View>
        </View>

        <View style={styles.metaHeader}>
          <View style={styles.metaTextCol}>
            <Text style={styles.trackTitle} numberOfLines={1}>
              {currentTrack.title}
            </Text>
            <Text style={styles.artistText} numberOfLines={1}>
              {currentTrack.artist} · {currentTrack.genre}
            </Text>
          </View>

          <View style={styles.bareTools}>
            <TactilePressable
              onPress={async () => {
                const saved = await toggleSavedTrack(currentTrack.slug);
                showToast(saved ? `Saved ${currentTrack.title}` : `Removed ${currentTrack.title}`);
              }}
              style={styles.toolIconBtn}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`Toggle save for ${currentTrack.title}`}
            >
              <Feather
                name="heart"
                size={19}
                color={isCurrentSaved ? Colors.ytRed : Colors.textSecondary}
              />
            </TactilePressable>

            <TactilePressable
              onPress={() => {
                triggerSelectionHaptic();
                cycleSpeed();
              }}
              style={styles.speedTextBtn}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`Speed ${playbackRate}x`}
            >
              <Text style={styles.speedText}>{playbackRate}x</Text>
            </TactilePressable>

            <TactilePressable
              onPress={() => {
                triggerSelectionHaptic();
                setFullPlayerOpen(true);
              }}
              style={styles.toolIconBtn}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Open full 4-stem mixer console"
            >
              <Feather name="sliders" size={19} color={Colors.textPrimary} />
            </TactilePressable>
          </View>
        </View>

        {/* 1:1 Touch & Drag Scrubber */}
        <View style={styles.scrubberBlock}>
          <View
            onLayout={(e) => setScrubWidth(Math.max(1, e.nativeEvent.layout.width))}
            style={styles.scrubberHit}
            accessibilityRole="adjustable"
            accessibilityLabel="Seek studio preview timeline"
            {...panResponder.panHandlers}
          >
            <View style={styles.scrubberTrack}>
              <View style={[styles.scrubberFill, { width: `${pct}%` }]} />
              <View style={[styles.scrubberThumb, { left: `${pct}%` }]} />
            </View>
          </View>

          <View style={styles.timeRow}>
            <Text style={styles.timeText}>{formatDurationSeconds(displaySec)}</Text>
            <Text style={styles.timeText}>{formatDurationSeconds(durationSec)}</Text>
          </View>
        </View>

        {/* Clean Transport Strip */}
        <View style={styles.transportRow}>
          <TactilePressable
            onPress={playPrevTrack}
            style={styles.secBtn}
            accessibilityRole="button"
            accessibilityLabel="Previous track"
          >
            <Feather name="skip-back" size={22} color={Colors.textPrimary} />
          </TactilePressable>

          <TactilePressable
            scaleTo={0.93}
            onPress={togglePlayPause}
            style={styles.playBtn}
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? 'Pause playback' : 'Play preview'}
          >
            <Feather
              name={isPlaying ? 'pause' : 'play'}
              size={22}
              color={Colors.textInverse}
              style={!isPlaying ? { marginLeft: 2 } : undefined}
            />
          </TactilePressable>

          <TactilePressable
            onPress={playNextTrack}
            style={styles.secBtn}
            accessibilityRole="button"
            accessibilityLabel="Next track"
          >
            <Feather name="skip-forward" size={22} color={Colors.textPrimary} />
          </TactilePressable>
        </View>

        {/* Precision Equal-Width 5-Slot Hairline Stem Strip (zero clipping) */}
        <View style={styles.stemConsoleBar}>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              resetMixer();
            }}
            style={[styles.stemSegment, soloStem === null && styles.stemSegmentActive]}
          >
            <Text
              style={[styles.stemSegText, soloStem === null && styles.stemSegTextActive]}
              numberOfLines={1}
            >
              Full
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
                style={[styles.stemSegment, active && styles.stemSegmentActive]}
              >
                <Text
                  style={[styles.stemSegText, active && styles.stemSegTextActive]}
                  numberOfLines={1}
                >
                  {SHORT_STEM_LABELS[stem.key] || stem.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </LinearGradient>

      <HairlineDivider insetHorizontal={Spacing.lg} />

      {/* Clean Hairline Catalog Queue */}
      <View style={styles.queueBlock}>
        <Text style={styles.queueHeading}>Studio Catalog</Text>

        {tracks.map((track, idx) => {
          const active = idx === currentTrackIndex;
          const saved = savedTrackIds.includes(track.slug);
          const cover = BrandAssets.covers[track.slug] || BrandAssets.logo;
          return (
            <View key={track.slug}>
              <TactilePressable
                scaleTo={0.985}
                onPress={() => selectTrack(idx, true)}
                style={[styles.trackRow, active && styles.trackRowActive]}
                accessibilityRole="button"
                accessibilityLabel={`Play ${track.title}`}
              >
                {active ? <View style={styles.activeTrackAccentBar} /> : null}
                <View style={styles.trackThumbWrap}>
                  <StudioImage source={cover} style={styles.trackThumb} contentFit="cover" />
                </View>

                <View style={styles.trackMeta}>
                  <View style={styles.trackTitleRow}>
                    <Text
                      style={[styles.rowTitle, active && { color: Colors.brandRed }]}
                      numberOfLines={1}
                    >
                      {track.title}
                    </Text>
                    {active ? (
                      <AnimatedWaveform playing={isPlaying} color={Colors.brandRed} maxHeight={11} />
                    ) : null}
                  </View>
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
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Toggle save for ${track.title}`}
                >
                  <Feather
                    name="heart"
                    size={16}
                    color={saved ? Colors.ytRed : Colors.textMuted}
                  />
                </Pressable>
              </TactilePressable>

              {idx < tracks.length - 1 ? <HairlineDivider insetHorizontal={Spacing.lg} /> : null}
            </View>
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
    paddingBottom: 48,
    gap: Spacing.md,
  },
  ambientStage: {
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    gap: 11,
  },
  coverStage: {
    alignItems: 'center',
  },
  coverWrap: {
    width: 134,
    height: 134,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
  },
  heroCover: {
    width: '100%',
    height: '100%',
  },
  metaHeader: {
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  metaTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  trackTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 18.5,
    lineHeight: 23,
    letterSpacing: -0.25,
    color: Colors.textPrimary,
  },
  artistText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    lineHeight: 17,
    color: Colors.textSecondary,
  },
  bareTools: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 2,
  },
  toolIconBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedTextBtn: {
    paddingHorizontal: 7,
    paddingVertical: 5,
  },
  speedText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  scrubberBlock: {
    paddingHorizontal: Spacing.lg,
    gap: 2,
  },
  scrubberHit: {
    paddingVertical: 8,
  },
  scrubberTrack: {
    height: 3,
    borderRadius: 1.5,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    position: 'relative',
  },
  scrubberFill: {
    height: '100%',
    borderRadius: 1.5,
    backgroundColor: Colors.brandRed,
  },
  scrubberThumb: {
    position: 'absolute',
    width: 11,
    height: 11,
    borderRadius: 5.5,
    marginLeft: -5.5,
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
    gap: 28,
  },
  secBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stemConsoleBar: {
    marginHorizontal: Spacing.lg,
    flexDirection: 'row',
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    padding: 3,
  },
  stemSegment: {
    flex: 1,
    paddingVertical: 6.5,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stemSegmentActive: {
    backgroundColor: Colors.surfaceHighest,
    borderBottomWidth: 1.5,
    borderBottomColor: Colors.brandRed,
  },
  stemSegText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textMuted,
  },
  stemSegTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textPrimary,
  },
  queueBlock: {
    gap: 2,
  },
  queueHeading: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: 2,
    fontFamily: Fonts.displaySemiBold,
    fontSize: 15.5,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
  trackRow: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
  },
  trackRowActive: {
    backgroundColor: 'rgba(215, 25, 32, 0.08)',
  },
  activeTrackAccentBar: {
    position: 'absolute',
    left: 0,
    top: 10,
    bottom: 10,
    width: 2.5,
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
    backgroundColor: Colors.brandRed,
  },
  trackThumbWrap: {
    width: 42,
    height: 42,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
  },
  trackThumb: {
    width: '100%',
    height: '100%',
  },
  trackMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  trackTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
    flexShrink: 1,
  },
  rowSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  heartBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
