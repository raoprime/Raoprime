import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { BrandAssets, STEMS_META } from '../constants/catalog';
import { useAudioStudio } from '../context/audio-context';
import { Colors, Fonts, HairlineWidth, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatDurationSeconds } from '../utils/message-helpers';
import { StudioImage } from './studio-image';
import { AnimatedWaveform, TactilePressable } from './ui-primitives';

/**
 * Flush matte studio MiniPlayer anchored seamlessly above BottomTabBar.
 * Top hairline progress indicator + clean bare transport glyphs (no floating card clutter).
 */
export function MiniPlayerBar() {
  const {
    hasStartedOnce,
    currentTrack,
    isPlaying,
    currentTimeSec,
    durationSec,
    soloStem,
    togglePlayPause,
    playNextTrack,
    setFullPlayerOpen,
    dismissMiniPlayer,
  } = useAudioStudio();

  if (!hasStartedOnce) {
    return null;
  }

  const coverSource = BrandAssets.covers[currentTrack.slug] || BrandAssets.logo;
  const pct = durationSec > 0 ? Math.min(100, Math.max(0, (currentTimeSec / durationSec) * 100)) : 0;
  const soloLabel = soloStem ? STEMS_META.find((s) => s.key === soloStem)?.label : null;

  return (
    <View style={styles.root}>
      {/* Top 1.5px playback progress hairline */}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${pct}%` }]} />
      </View>

      <Pressable
        onPress={() => {
          triggerSelectionHaptic();
          setFullPlayerOpen(true);
        }}
        style={styles.row}
        accessibilityRole="button"
        accessibilityLabel={`Now playing ${currentTrack.title}. Expand soundstage player`}
      >
        <View style={styles.coverWrap}>
          <StudioImage source={coverSource} style={styles.cover} />
        </View>

        <View style={styles.meta}>
          <View style={styles.titleLine}>
            <Text style={styles.title} numberOfLines={1}>
              {currentTrack.title}
            </Text>
            {isPlaying ? <AnimatedWaveform playing color={Colors.accentBlue} maxHeight={10} /> : null}
          </View>
          <Text style={styles.subtitle} numberOfLines={1}>
            {soloLabel ? `${soloLabel} stem` : currentTrack.artist} · {formatDurationSeconds(currentTimeSec)}
          </Text>
        </View>

        <View style={styles.controls}>
          <TactilePressable
            onPress={(e) => {
              e.stopPropagation();
              togglePlayPause();
            }}
            style={styles.ctrlBtn}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? 'Pause playback' : 'Resume playback'}
          >
            <Feather
              name={isPlaying ? 'pause' : 'play'}
              size={18}
              color={Colors.accentWhite}
            />
          </TactilePressable>

          <TactilePressable
            onPress={(e) => {
              e.stopPropagation();
              playNextTrack();
            }}
            style={styles.ctrlBtn}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Next release"
          >
            <Feather name="skip-forward" size={17} color={Colors.textPrimary} />
          </TactilePressable>

          <TactilePressable
            onPress={(e) => {
              e.stopPropagation();
              dismissMiniPlayer();
            }}
            style={styles.ctrlBtn}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Dismiss player"
          >
            <Feather name="x" size={16} color={Colors.textMuted} />
          </TactilePressable>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: Colors.surface,
    borderTopWidth: HairlineWidth,
    borderTopColor: Colors.hairline,
  },
  progressTrack: {
    height: 1.5,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.accentWhite,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
    gap: 11,
  },
  coverWrap: {
    width: 38,
    height: 38,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
  },
  cover: {
    width: 38,
    height: 38,
  },
  meta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.textPrimary,
    flexShrink: 1,
  },
  subtitle: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ctrlBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
