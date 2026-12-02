import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BrandAssets, STEMS_META } from '../constants/catalog';
import { useAudioStudio } from '../context/audio-context';
import { Colors, Fonts, Radii, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatDurationSeconds } from '../utils/message-helpers';
import { StudioImage } from './studio-image';

/**
 * YouTube Music style floating MiniPlayer pill tinted subtly with the playing track's
 * ambientHex color and anchored cleanly above BottomTabBar.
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
        <LinearGradient
          colors={[currentTrack.ambientHex || Colors.surfaceHighest, Colors.surfaceElevated]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0.4 }}
          style={styles.grad}
        >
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
        </LinearGradient>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    paddingHorizontal: Spacing.sm,
    paddingTop: 4,
    paddingBottom: 6,
    backgroundColor: 'transparent',
  },
  card: {
    borderRadius: Radii.md + 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.tabBarRim,
    overflow: 'hidden',
  },
  grad: {
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 10,
  },
  coverWrap: {
    width: 42,
    height: 42,
    borderRadius: 8,
    overflow: 'hidden',
  },
  cover: {
    width: 42,
    height: 42,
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
    color: 'rgba(244, 244, 245, 0.75)',
    flex: 1,
  },
  timeText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11,
    color: 'rgba(244, 244, 245, 0.65)',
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
    height: 2.5,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.accentWhite,
  },
});
