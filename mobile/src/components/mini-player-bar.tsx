import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BrandAssets } from '../constants/catalog';
import { useAudioStudio } from '../context/audio-context';
import { Colors, Fonts, Radii, Shadows, Spacing } from '../theme';
import { ThemedText } from './themed-text';

export function MiniPlayerBar() {
  const {
    currentTrack,
    hasStartedOnce,
    isPlaying,
    currentTimeSec,
    durationSec,
    togglePlayPause,
    playNextTrack,
    setFullPlayerOpen,
    dismissMiniPlayer,
  } = useAudioStudio();

  if (!hasStartedOnce) {
    return null;
  }

  const ratio = durationSec > 0 ? Math.min(1, Math.max(0, currentTimeSec / durationSec)) : 0;
  const coverSource = BrandAssets.covers[currentTrack.slug] ?? BrandAssets.studioHero;

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Now playing ${currentTrack.title}. Expand soundstage player`}
        onPress={() => setFullPlayerOpen(true)}
        style={({ pressed }) => [
          styles.card,
          { backgroundColor: currentTrack.ambientHex || Colors.surfaceElevated },
          pressed && { opacity: 0.92 },
        ]}
      >
        {/* Hairline YouTube-style progress bar pinned along top edge */}
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.round(ratio * 100)}%` }]} />
        </View>

        <View style={styles.row}>
          <Image source={coverSource} style={styles.thumb} />
          <View style={styles.meta}>
            <ThemedText variant="cardTitle" numberOfLines={1} style={styles.title}>
              {currentTrack.title}
            </ThemedText>
            <ThemedText variant="caption" numberOfLines={1} style={styles.artist}>
              {currentTrack.artist}
            </ThemedText>
          </View>

          <View style={styles.controls}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isPlaying ? 'Pause playback' : 'Resume playback'}
              onPress={(e) => {
                e.stopPropagation();
                togglePlayPause();
              }}
              style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.65 }]}
            >
              <Ionicons
                name={isPlaying ? 'pause' : 'play'}
                size={20}
                color={Colors.textPrimary}
              />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next release"
              onPress={(e) => {
                e.stopPropagation();
                playNextTrack();
              }}
              style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.65 }]}
            >
              <Ionicons name="play-skip-forward" size={18} color={Colors.textPrimary} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss player"
              onPress={(e) => {
                e.stopPropagation();
                dismissMiniPlayer();
              }}
              style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.65 }]}
            >
              <Ionicons name="close" size={18} color="rgba(241,241,241,0.72)" />
            </Pressable>
          </View>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.xs,
    backgroundColor: 'transparent',
  },
  card: {
    borderRadius: Radii.md,
    borderCurve: 'continuous',
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    boxShadow: Shadows.raised,
  },
  progressTrack: {
    height: 2,
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.accentRed,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: Spacing.md,
  },
  thumb: {
    width: 40,
    height: 40,
    borderRadius: Radii.sm,
  },
  meta: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 13.5,
  },
  artist: {
    fontSize: 11.5,
    color: 'rgba(241,241,241,0.75)',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
