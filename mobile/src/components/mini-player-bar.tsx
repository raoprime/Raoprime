import React, { useMemo, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { BrandAssets, STEMS_META } from '../constants/catalog';
import { useAudioStudio } from '../context/audio-context';
import { Colors, Fonts, HairlineWidth, Spacing } from '../theme';
import { formatDurationSeconds } from '../utils/message-helpers';
import { StudioImage } from './studio-image';
import { AnimatedWaveform, TactilePressable } from './ui-primitives';

/**
 * Flush Matte Studio MiniPlayer anchored seamlessly above BottomTabBar.
 * Displays active Audio-Only Music track OR 4-Stem cut, supports swipe-down dismiss
 * physics, live background audio indicators, and 1-tap full player expansion.
 */
export function MiniPlayerBar() {
  const {
    playerMode,
    hasStartedOnce,
    currentTrack,
    currentMusicSong,
    isPlaying,
    isBuffering,
    currentTimeSec,
    durationSec,
    soloStem,
    togglePlayPause,
    playNextTrack,
    setFullPlayerOpen,
    dismissMiniPlayer,
  } = useAudioStudio();

  const swipeY = useRef(new Animated.Value(0)).current;
  const dismissRef = useRef(dismissMiniPlayer);
  dismissRef.current = dismissMiniPlayer;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gs) =>
          gs.dy > 8 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.4,
        onPanResponderMove: (_, gs) => {
          swipeY.setValue(Math.max(0, Math.min(84, gs.dy)));
        },
        onPanResponderRelease: (_, gs) => {
          if (gs.dy > 42 || gs.vy > 0.65) {
            Animated.timing(swipeY, {
              toValue: 90,
              duration: 140,
              useNativeDriver: true,
            }).start(() => {
              swipeY.setValue(0);
              dismissRef.current();
            });
          } else {
            Animated.spring(swipeY, {
              toValue: 0,
              damping: 22,
              stiffness: 280,
              useNativeDriver: true,
            }).start();
          }
        },
        onPanResponderTerminate: () => {
          Animated.spring(swipeY, {
            toValue: 0,
            damping: 22,
            stiffness: 280,
            useNativeDriver: true,
          }).start();
        },
      }),
    [swipeY],
  );

  if (!hasStartedOnce) {
    return null;
  }

  const isMusic = playerMode === 'music' && Boolean(currentMusicSong);
  const titleText = isMusic ? currentMusicSong!.title : currentTrack.title;
  const coverSource = isMusic
    ? { uri: currentMusicSong!.thumbnail }
    : BrandAssets.covers[currentTrack.slug] || BrandAssets.logo;
  const soloLabel = !isMusic && soloStem ? STEMS_META.find((s) => s.key === soloStem)?.label : null;
  const subText = isMusic
    ? `${currentMusicSong!.artist} · Audio`
    : soloLabel
      ? `${soloLabel} · ${formatDurationSeconds(currentTimeSec)}`
      : `${currentTrack.artist} · ${formatDurationSeconds(currentTimeSec)}`;

  const pct =
    durationSec > 0 ? Math.min(100, Math.max(0, (currentTimeSec / durationSec) * 100)) : 0;

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        styles.root,
        {
          transform: [{ translateY: swipeY }],
          opacity: swipeY.interpolate({
            inputRange: [0, 75],
            outputRange: [1, 0.25],
            extrapolate: 'clamp',
          }),
        },
      ]}
    >
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            isMusic && { backgroundColor: Colors.ytRed },
            { width: `${pct}%` },
          ]}
        />
      </View>

      <Pressable
        onPress={() => setFullPlayerOpen(true)}
        style={styles.row}
        accessibilityRole="button"
        accessibilityLabel={`Now playing ${titleText}. Open music player`}
      >
        <View style={styles.coverWrap}>
          <StudioImage source={coverSource} style={styles.cover} contentFit="cover" />
        </View>

        <View style={styles.meta}>
          <View style={styles.titleLine}>
            <Text style={styles.title} numberOfLines={1}>
              {titleText}
            </Text>
            {isPlaying ? (
              <AnimatedWaveform
                playing
                color={isMusic ? Colors.ytRed : Colors.accentBlue}
                maxHeight={10}
              />
            ) : null}
          </View>
          <Text style={styles.subtitle} numberOfLines={1}>
            {subText}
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
            {isBuffering ? (
              <ActivityIndicator size="small" color={Colors.accentWhite} />
            ) : (
              <Feather
                name={isPlaying ? 'pause' : 'play'}
                size={18}
                color={Colors.accentWhite}
              />
            )}
          </TactilePressable>

          <TactilePressable
            onPress={(e) => {
              e.stopPropagation();
              playNextTrack();
            }}
            style={styles.ctrlBtn}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Next track"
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
            accessibilityLabel="Close player"
          >
            <Feather name="x" size={16} color={Colors.textMuted} />
          </TactilePressable>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: Colors.surface,
    borderTopWidth: HairlineWidth,
    borderTopColor: Colors.hairline,
  },
  progressTrack: {
    height: 2,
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
    paddingVertical: 9,
    gap: 11,
  },
  coverWrap: {
    width: 40,
    height: 40,
    borderRadius: 7,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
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
    gap: 2,
  },
  ctrlBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
