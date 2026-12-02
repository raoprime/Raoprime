import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BrandAssets, STEMS_META } from '../constants/catalog';
import { useAudioStudio } from '../context/audio-context';
import { Colors, Fonts, Radii, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatDurationSeconds } from '../utils/message-helpers';

/**
 * Clean YouTube Music / Spotify style MiniPlayer bar docked cleanly above BottomTabBar
 * with crisp 1px border, high-contrast transport controls, and zero text wrap.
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
    <View style={styles.outer}>
      <View style={styles.card}>
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setFullPlayerOpen(true);
          }}
          style={styles.row}
          accessibilityRole="button"
          accessibilityLabel={`Now playing ${currentTrack.title}. Expand soundstage player`}
        >
          <Image source={coverSource} style={styles.cover} />

          <View style={styles.meta}>
            <Text style={styles.title} numberOfLines={1}>
              {currentTrack.title}
            </Text>
            <View style={styles.subRow}>
              <Text style={styles.subtitle} numberOfLines={1}>
                {soloLabel ? `Solo: ${soloLabel}` : currentTrack.artist}
              </Text>
              <Text style={styles.timeText} numberOfLines={1}>
                {formatDurationSeconds(currentTimeSec)} / {formatDurationSeconds(durationSec)}
              </Text>
            </View>
          </View>

          <View style={styles.controls}>
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                togglePlayPause();
              }}
              style={({ pressed }) => [styles.playBtn, pressed && { opacity: 0.85 }]}
              accessibilityRole="button"
              accessibilityLabel={isPlaying ? 'Pause playback' : 'Resume playback'}
            >
              <Ionicons
                name={isPlaying ? 'pause' : 'play'}
                size={16}
                color={Colors.textInverse}
                style={!isPlaying ? { marginLeft: 2 } : undefined}
              />
            </Pressable>

            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                playNextTrack();
              }}
              style={({ pressed }) => [styles.ctrlBtn, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
              accessibilityLabel="Next release"
            >
              <Ionicons name="play-skip-forward" size={17} color={Colors.textPrimary} />
            </Pressable>

            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                dismissMiniPlayer();
              }}
              style={({ pressed }) => [styles.ctrlBtn, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
              accessibilityLabel="Dismiss player"
            >
              <Ionicons name="close" size={17} color={Colors.textSecondary} />
            </Pressable>
          </View>
        </Pressable>

        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${pct}%` }]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    paddingHorizontal: Spacing.sm,
    paddingTop: 4,
    paddingBottom: 6,
    backgroundColor: Colors.background,
  },
  card: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 10,
  },
  cover: {
    width: 40,
    height: 40,
    borderRadius: 6,
  },
  meta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  subtitle: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
    flex: 1,
  },
  timeText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  playBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 2,
    backgroundColor: Colors.borderSubtle,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.accentWhite,
  },
});
