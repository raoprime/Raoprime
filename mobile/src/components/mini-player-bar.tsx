import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BrandAssets, STEMS_META } from '../constants/catalog';
import { useAudioStudio } from '../context/audio-context';
import { Colors, Fonts, Radii, Shadows, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatDurationSeconds } from '../utils/message-helpers';

/**
 * Floating ambient gradient MiniPlayer docked right above BottomTabBar.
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
  const tintColor = currentTrack.ambientHex
    ? `${currentTrack.ambientHex}38`
    : 'rgba(62, 166, 255, 0.22)';

  return (
    <View style={styles.outer}>
      <LinearGradient
        colors={[tintColor, '#17181E']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.card}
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
            <Image source={coverSource} style={styles.cover} />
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
              style={({ pressed }) => [styles.playBtn, pressed && { opacity: 0.8 }]}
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
              <Ionicons name="play-skip-forward" size={16} color={Colors.textPrimary} />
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
              <Ionicons name="close" size={16} color={Colors.textSecondary} />
            </Pressable>
          </View>
        </Pressable>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${pct}%`, backgroundColor: currentTrack.ambientHex || Colors.accentWhite },
            ]}
          />
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    paddingHorizontal: Spacing.sm,
    paddingBottom: 5,
    backgroundColor: Colors.background,
  },
  card: {
    backgroundColor: '#16171C',
    borderRadius: Radii.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    overflow: 'hidden',
    boxShadow: Shadows.raised,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 10,
  },
  coverWrap: {
    borderRadius: 9,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
  },
  cover: {
    width: 40,
    height: 40,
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
    gap: 4,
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
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 2.5,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  progressFill: {
    height: '100%',
  },
});
