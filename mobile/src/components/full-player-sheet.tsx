import React, { useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandAssets, STEMS_META } from '../constants/catalog';
import { useAudioStudio } from '../context/audio-context';
import { Colors, Fonts, Radii, Spacing } from '../theme';
import { formatDurationSeconds } from '../utils/message-helpers';
import { ThemedText } from './themed-text';

export function FullPlayerSheet() {
  const insets = useSafeAreaInsets();
  const {
    currentTrack,
    isPlaying,
    currentTimeSec,
    durationSec,
    playbackRate,
    stemVolumes,
    stemMuted,
    soloStem,
    isFullPlayerOpen,
    setFullPlayerOpen,
    togglePlayPause,
    playNextTrack,
    playPrevTrack,
    seekTo,
    cycleSpeed,
    setStemVolume,
    toggleStemMute,
    toggleStemSolo,
    resetMixer,
  } = useAudioStudio();

  const [scrubberWidth, setScrubberWidth] = useState(1);
  const [stemTrackWidth, setStemTrackWidth] = useState(1);
  const { width: winWidth } = useWindowDimensions();
  const coverSize = Math.min(188, Math.max(148, Math.round(winWidth - 160)));

  const coverSource = BrandAssets.covers[currentTrack.slug] ?? BrandAssets.studioHero;
  const progress = durationSec > 0 ? Math.min(1, Math.max(0, currentTimeSec / durationSec)) : 0;

  const handleSeekPress = (event: GestureResponderEvent) => {
    const x = event.nativeEvent.locationX;
    const ratio = Math.min(1, Math.max(0, x / Math.max(1, scrubberWidth)));
    seekTo(ratio * (durationSec || 20));
  };

  return (
    <Modal
      visible={isFullPlayerOpen}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => setFullPlayerOpen(false)}
    >
      <View
        style={[
          styles.sheetRoot,
          {
            backgroundColor: currentTrack.ambientHex || Colors.background,
            paddingTop: Math.max(insets.top, Spacing.md),
            paddingBottom: Math.max(insets.bottom, Spacing.xl),
          },
        ]}
      >
        <View style={styles.grabberRow}>
          <View style={styles.grabber} />
        </View>

        <View style={styles.topHeader}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Minimize player"
            onPress={() => setFullPlayerOpen(false)}
            style={({ pressed }) => [styles.circleBtn, pressed && styles.pressedFade]}
          >
            <Ionicons name="chevron-down" size={22} color={Colors.textPrimary} />
          </Pressable>

          <View style={styles.topHeaderCenter}>
            <ThemedText variant="caption" style={styles.kicker}>
              RAOPRIME SOUNDSTAGE
            </ThemedText>
            <ThemedText variant="caption" style={styles.genreLabel}>
              {currentTrack.genre}
            </ThemedText>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Playback speed ${playbackRate}x`}
            onPress={cycleSpeed}
            style={({ pressed }) => [styles.speedPill, pressed && styles.pressedFade]}
          >
            <ThemedText variant="caption" style={styles.speedText}>
              {playbackRate}x
            </ThemedText>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.coverWrap}>
            <Image
              source={coverSource}
              resizeMode="cover"
              style={[styles.coverArt, { width: coverSize, height: coverSize }]}
            />
          </View>

          <View style={styles.trackMetaBlock}>
            <ThemedText variant="heroTitle" style={styles.trackTitle}>
              {currentTrack.title}
            </ThemedText>
            <ThemedText variant="subhead" style={styles.trackArtist}>
              {currentTrack.artist}
            </ThemedText>
          </View>

          {/* Direct 1:1 Scrubber Track */}
          <View style={styles.scrubberSection}>
            <Pressable
              accessibilityRole="adjustable"
              accessibilityLabel="Audio timeline scrubber"
              onLayout={(e) => setScrubberWidth(e.nativeEvent.layout.width)}
              onPress={handleSeekPress}
              style={styles.scrubberHit}
            >
              <View style={styles.scrubberRail}>
                <View style={[styles.scrubberFill, { width: `${Math.round(progress * 100)}%` }]} />
                <View style={[styles.scrubberDot, { left: `${Math.round(progress * 100)}%` }]} />
              </View>
            </Pressable>
            <View style={styles.timeRow}>
              <ThemedText variant="caption" style={styles.timeText}>
                {formatDurationSeconds(currentTimeSec)}
              </ThemedText>
              <ThemedText variant="caption" style={styles.timeText}>
                {formatDurationSeconds(durationSec)}
              </ThemedText>
            </View>
          </View>

          {/* Transport Controls */}
          <View style={styles.transportRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous track"
              onPress={playPrevTrack}
              style={({ pressed }) => [styles.transportMinorBtn, pressed && styles.pressedFade]}
            >
              <Ionicons name="play-skip-back" size={26} color={Colors.textPrimary} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
              onPress={togglePlayPause}
              style={({ pressed }) => [styles.transportPlayBtn, pressed && styles.pressedScale]}
            >
              <Ionicons
                name={isPlaying ? 'pause' : 'play'}
                size={30}
                color={Colors.textInverse}
                style={!isPlaying ? { marginLeft: 3 } : undefined}
              />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next track"
              onPress={playNextTrack}
              style={({ pressed }) => [styles.transportMinorBtn, pressed && styles.pressedFade]}
            >
              <Ionicons name="play-skip-forward" size={26} color={Colors.textPrimary} />
            </Pressable>
          </View>

          {/* Mix Lab — Sleek 4-Stem Console (No cluttered box rows) */}
          <View style={styles.mixerContainer}>
            <View style={styles.mixerHeader}>
              <ThemedText variant="cardTitle">Mix Lab · 4-Stem Console</ThemedText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Reset mix channels"
                onPress={resetMixer}
                style={({ pressed }) => [styles.resetBtn, pressed && styles.pressedFade]}
              >
                <ThemedText variant="caption" style={styles.resetText}>
                  Reset
                </ThemedText>
              </Pressable>
            </View>

            <View style={styles.stemList}>
              {STEMS_META.map((stem) => {
                const volPct = Math.round(stemVolumes[stem.key] * 100);
                const isMuted = stemMuted[stem.key];
                const isSolo = soloStem === stem.key;
                const fillWidthPct = isMuted ? 0 : volPct;
                return (
                  <View key={stem.key} style={styles.stemRow}>
                    <View style={styles.stemTop}>
                      <ThemedText variant="subhead" style={styles.stemLabel}>
                        {stem.label}
                      </ThemedText>
                      <ThemedText variant="caption" style={styles.stemVolText}>
                        {isMuted ? 'Muted' : `${volPct}%`}
                      </ThemedText>
                    </View>

                    <View style={styles.stemControlLine}>
                      <Pressable
                        accessibilityRole="adjustable"
                        accessibilityLabel={`${stem.label} channel level`}
                        onLayout={(e) => setStemTrackWidth(Math.max(1, e.nativeEvent.layout.width))}
                        onPress={(e) => {
                          const ratio = Math.min(1, Math.max(0.05, e.nativeEvent.locationX / stemTrackWidth));
                          setStemVolume(stem.key, Math.round(ratio * 20) / 20);
                        }}
                        style={styles.stemSliderHit}
                      >
                        <View style={styles.stemTrackRail}>
                          <View
                            style={[
                              styles.stemTrackFill,
                              {
                                width: `${fillWidthPct}%`,
                                backgroundColor: isSolo ? Colors.accentBlue : Colors.accentWhite,
                              },
                            ]}
                          />
                        </View>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Mute ${stem.label}`}
                        onPress={() => toggleStemMute(stem.key)}
                        style={[
                          styles.chipAction,
                          isMuted && { backgroundColor: Colors.accentRed },
                        ]}
                      >
                        <ThemedText
                          variant="caption"
                          style={{ color: Colors.textPrimary, fontSize: 10.5 }}
                        >
                          {isMuted ? 'Muted' : 'Mute'}
                        </ThemedText>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Solo ${stem.label}`}
                        onPress={() => toggleStemSolo(stem.key)}
                        style={[
                          styles.chipAction,
                          isSolo && { backgroundColor: Colors.accentBlue },
                        ]}
                      >
                        <ThemedText
                          variant="caption"
                          style={{
                            color: isSolo ? Colors.textInverse : Colors.textPrimary,
                            fontSize: 10.5,
                            fontFamily: Fonts.bodySemiBold,
                          }}
                        >
                          {isSolo ? 'Soloed' : 'Solo'}
                        </ThemedText>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheetRoot: {
    flex: 1,
  },
  grabberRow: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  grabber: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  circleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topHeaderCenter: {
    alignItems: 'center',
  },
  kicker: {
    fontSize: 10,
    letterSpacing: 1.2,
    color: 'rgba(241,241,241,0.68)',
  },
  genreLabel: {
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyMedium,
  },
  speedPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  speedText: {
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxl,
    gap: Spacing.lg,
  },
  coverWrap: {
    alignItems: 'center',
    marginTop: 2,
  },
  coverArt: {
    width: '100%',
    maxWidth: 320,
    aspectRatio: 1,
    borderRadius: Radii.xl,
    borderCurve: 'continuous',
  },
  trackMetaBlock: {
    gap: 4,
  },
  trackTitle: {
    fontSize: 24,
    lineHeight: 30,
  },
  trackArtist: {
    color: 'rgba(241,241,241,0.78)',
  },
  scrubberSection: {
    gap: Spacing.xs,
  },
  scrubberHit: {
    paddingVertical: 10,
  },
  scrubberRail: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    position: 'relative',
  },
  scrubberFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: Colors.accentWhite,
  },
  scrubberDot: {
    position: 'absolute',
    top: -4,
    width: 12,
    height: 12,
    marginLeft: -6,
    borderRadius: 6,
    backgroundColor: Colors.accentWhite,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    fontVariant: ['tabular-nums'],
    color: 'rgba(241,241,241,0.72)',
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xxxl,
  },
  transportMinorBtn: {
    padding: Spacing.md,
  },
  transportPlayBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mixerContainer: {
    backgroundColor: 'rgba(15, 15, 17, 0.76)',
    borderRadius: Radii.xl,
    borderCurve: 'continuous',
    padding: Spacing.md,
    gap: Spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
  },
  mixerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingBottom: 4,
  },
  resetBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceInteractive,
  },
  resetText: {
    color: Colors.textPrimary,
  },
  stemList: {
    gap: Spacing.sm,
  },
  stemRow: {
    gap: 2,
    paddingTop: Spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderSubtle,
  },
  stemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stemLabel: {
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
  },
  stemVolText: {
    fontVariant: ['tabular-nums'],
    fontSize: 11,
  },
  stemControlLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  stemSliderHit: {
    flex: 1,
    height: 24,
    justifyContent: 'center',
  },
  stemTrackRail: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.16)',
    overflow: 'hidden',
  },
  stemTrackFill: {
    height: '100%',
    borderRadius: 3,
  },
  chipAction: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceInteractive,
  },
  pressedFade: {
    opacity: 0.72,
  },
  pressedScale: {
    transform: [{ scale: 0.96 }],
  },
});
