import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandAssets, STEMS_META } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { Colors, Fonts, Radii, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatDurationSeconds } from '../utils/message-helpers';
import { ThemedText } from '../components/themed-text';

function LiveEqualizerBars({ playing, accent }: { playing: boolean; accent: string }) {
  const anims = useRef([
    new Animated.Value(0.35),
    new Animated.Value(0.7),
    new Animated.Value(0.5),
    new Animated.Value(0.85),
    new Animated.Value(0.45),
  ]).current;

  useEffect(() => {
    if (!playing) {
      anims.forEach((a, i) => a.setValue([0.28, 0.48, 0.36, 0.52, 0.3][i]));
      return;
    }

    const loops = anims.map((val, idx) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(val, {
            toValue: 0.92,
            duration: 240 + idx * 75,
            useNativeDriver: false,
          }),
          Animated.timing(val, {
            toValue: 0.22 + (idx % 2) * 0.14,
            duration: 280 + idx * 65,
            useNativeDriver: false,
          }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => {
      loops.forEach((l) => l.stop());
    };
  }, [anims, playing]);

  return (
    <View style={styles.eqRow}>
      {anims.map((val, idx) => (
        <Animated.View
          key={idx}
          style={[
            styles.eqBar,
            {
              backgroundColor: playing ? accent : Colors.textMuted,
              height: val.interpolate({
                inputRange: [0, 1],
                outputRange: [4, 18],
              }),
            },
          ]}
        />
      ))}
    </View>
  );
}

/**
 * Fullscreen modal soundstage player with ambient track gradient, animated
 * studio visualizer, 4-stem mixer, and bookmark persistence.
 */
export function FullPlayerSheet() {
  const insets = useSafeAreaInsets();
  const { chatId, showToast } = useApp();
  const {
    currentTrack,
    tracks,
    currentTrackIndex,
    isPlaying,
    isBuffering,
    currentTimeSec,
    durationSec,
    playbackRate,
    stemVolumes,
    stemMuted,
    soloStem,
    isFullPlayerOpen,
    setFullPlayerOpen,
    selectTrack,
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

  const { savedTrackIds, toggleSavedTrack } = useArtistLibrary(chatId);
  const [scrubberWidth, setScrubberWidth] = useState(1);
  const [stemTrackWidth, setStemTrackWidth] = useState(1);

  const isSaved = savedTrackIds.includes(currentTrack.slug);
  const coverSource = BrandAssets.covers[currentTrack.slug] || BrandAssets.logo;
  const pct = durationSec > 0 ? Math.min(100, Math.max(0, (currentTimeSec / durationSec) * 100)) : 0;
  const rawHex = currentTrack.ambientHex || Colors.accentBlue;
  // Ensure warm dark theme hues like #8B4513 stay vibrant on dark mixer bars & equalizer
  const accent = rawHex.toLowerCase() === '#8b4513' ? '#E59853' : rawHex;
  const ambientGlow = `${rawHex}42`;

  return (
    <Modal
      visible={isFullPlayerOpen}
      animationType="slide"
      transparent={false}
      onRequestClose={() => setFullPlayerOpen(false)}
    >
      <LinearGradient
        colors={[ambientGlow, '#13141B', Colors.background]}
        locations={[0, 0.36, 0.85]}
        style={[
          styles.modalRoot,
          { paddingTop: Math.max(insets.top, 12), paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <View style={styles.sheetHeader}>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setFullPlayerOpen(false);
            }}
            style={({ pressed }) => [styles.headerBtn, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
            accessibilityLabel="Minimize player"
          >
            <Ionicons name="chevron-down" size={24} color={Colors.textPrimary} />
          </Pressable>

          <View style={styles.sheetTitleWrap}>
            <Text style={styles.eyebrow}>RAOPRIME SOUNDSTAGE</Text>
            <Text style={styles.subContext} numberOfLines={1}>
              {currentTrack.genre} · 4-Stem Engine
            </Text>
          </View>

          <View style={styles.headerRightGroup}>
            <Pressable
              onPress={async () => {
                const nowSaved = await toggleSavedTrack(currentTrack.slug);
                showToast(
                  nowSaved ? `Saved ${currentTrack.title}` : `Removed ${currentTrack.title}`,
                );
              }}
              style={({ pressed }) => [styles.headerBtn, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
              accessibilityLabel={isSaved ? 'Remove track from saved' : 'Save track to library'}
            >
              <Ionicons
                name={isSaved ? 'heart' : 'heart-outline'}
                size={20}
                color={isSaved ? Colors.accentRed : Colors.textPrimary}
              />
            </Pressable>

            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                cycleSpeed();
              }}
              style={({ pressed }) => [styles.speedPill, pressed && { opacity: 0.75 }]}
              accessibilityRole="button"
              accessibilityLabel={`Playback speed ${playbackRate}x`}
            >
              <Text style={styles.speedText}>{playbackRate}x</Text>
            </Pressable>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollBody}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* Floating Cover Stage */}
          <View style={styles.artworkStage}>
            <View style={[styles.artworkFrame, { borderColor: `${accent}55` }]}>
              <Image source={coverSource} style={styles.artwork} />
            </View>
          </View>

          {/* Title + Animated Equalizer */}
          <View style={styles.trackMetaRow}>
            <View style={{ flex: 1 }}>
              <ThemedText variant="heroTitle" style={styles.trackTitle} numberOfLines={1}>
                {currentTrack.title}
              </ThemedText>
              <Text style={styles.artistText} numberOfLines={1}>
                {currentTrack.artist} · {currentTrack.genre}
              </Text>
            </View>
            <View style={styles.eqBadge}>
              <LiveEqualizerBars playing={isPlaying} accent={accent} />
            </View>
          </View>

          {/* Interactive Scrubber */}
          <View style={styles.scrubberBlock}>
            <Pressable
              accessibilityRole="adjustable"
              accessibilityLabel="Audio timeline scrubber"
              onLayout={(e) => setScrubberWidth(e.nativeEvent.layout.width)}
              onPress={(e) => {
                if (scrubberWidth <= 0 || durationSec <= 0) return;
                const ratio = Math.min(1, Math.max(0, e.nativeEvent.locationX / scrubberWidth));
                seekTo(ratio * durationSec);
              }}
              style={styles.scrubberHitbox}
            >
              <View style={styles.scrubberTrack}>
                <View style={[styles.scrubberFill, { width: `${pct}%`, backgroundColor: accent }]} />
                <View
                  style={[styles.scrubberThumb, { left: `${pct}%`, backgroundColor: Colors.accentWhite }]}
                />
              </View>
            </Pressable>
            <View style={styles.timeRow}>
              <Text style={styles.timeLabel}>{formatDurationSeconds(currentTimeSec)}</Text>
              <Text style={styles.timeLabel}>{formatDurationSeconds(durationSec)}</Text>
            </View>
          </View>

          {/* Transport Controls */}
          <View style={styles.transportRow}>
            <Pressable
              onPress={playPrevTrack}
              style={({ pressed }) => [styles.secTransport, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
              accessibilityLabel="Previous track"
            >
              <Ionicons name="play-skip-back" size={24} color={Colors.textPrimary} />
            </Pressable>

            <Pressable
              onPress={togglePlayPause}
              style={({ pressed }) => [styles.primaryPlay, pressed && { transform: [{ scale: 0.96 }] }]}
              accessibilityRole="button"
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            >
              <Ionicons
                name={isBuffering ? 'hourglass' : isPlaying ? 'pause' : 'play'}
                size={28}
                color={Colors.textInverse}
                style={!isPlaying && !isBuffering ? { marginLeft: 3 } : undefined}
              />
            </Pressable>

            <Pressable
              onPress={playNextTrack}
              style={({ pressed }) => [styles.secTransport, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
              accessibilityLabel="Next track"
            >
              <Ionicons name="play-skip-forward" size={24} color={Colors.textPrimary} />
            </Pressable>
          </View>

          {/* 4-Stem Continuous Mix Lab */}
          <View style={styles.mixerCard}>
            <View style={styles.mixerHeader}>
              <View style={styles.mixerHeaderLeft}>
                <Ionicons name="options-outline" size={16} color={accent} />
                <Text style={styles.mixerTitle}>4-STEM MIX LAB</Text>
              </View>
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  resetMixer();
                }}
                style={({ pressed }) => [styles.resetBtn, pressed && { opacity: 0.7 }]}
                accessibilityRole="button"
                accessibilityLabel="Reset mix channels"
              >
                <Text style={styles.resetText}>Reset Mix</Text>
              </Pressable>
            </View>

            {STEMS_META.map((stem) => {
              const vol = stemVolumes[stem.key] ?? stem.defaultVolume;
              const isMuted = Boolean(stemMuted[stem.key]);
              const isSolo = soloStem === stem.key;
              const isAudible = soloStem ? isSolo : !isMuted;
              const effectivePct = isMuted ? 0 : Math.round(vol * 100);

              return (
                <View key={stem.key} style={styles.stemRow}>
                  <View style={styles.stemLabelCol}>
                    <Text
                      style={[styles.stemName, !isAudible && styles.stemDimmed]}
                      numberOfLines={1}
                    >
                      {stem.label}
                    </Text>
                    <Text style={styles.stemVolNum}>
                      {isMuted ? 'Muted' : `${effectivePct}%`}
                    </Text>
                  </View>

                  <Pressable
                    accessibilityRole="adjustable"
                    accessibilityLabel={`${stem.label} channel level`}
                    onLayout={(e) => setStemTrackWidth(Math.max(1, e.nativeEvent.layout.width))}
                    onPress={(e) => {
                      const ratio = Math.min(1, Math.max(0, e.nativeEvent.locationX / stemTrackWidth));
                      setStemVolume(stem.key, ratio);
                    }}
                    style={styles.stemSliderTouch}
                  >
                    <View style={styles.stemTrack}>
                      <View
                        style={[
                          styles.stemFill,
                          {
                            width: `${effectivePct}%`,
                            backgroundColor: isAudible ? accent : Colors.textMuted,
                          },
                        ]}
                      />
                    </View>
                  </Pressable>

                  <View style={styles.stemActions}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Mute ${stem.label}`}
                      accessibilityState={{ selected: isMuted }}
                      onPress={() => toggleStemMute(stem.key)}
                      style={[
                        styles.stemBadgeBtn,
                        isMuted && { backgroundColor: Colors.accentRedSoft, borderColor: Colors.accentRed },
                      ]}
                    >
                      <Text
                        style={[styles.stemBadgeText, isMuted && { color: Colors.accentRed }]}
                      >
                        M
                      </Text>
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Solo ${stem.label}`}
                      accessibilityState={{ selected: isSolo }}
                      onPress={() => toggleStemSolo(stem.key)}
                      style={[
                        styles.stemBadgeBtn,
                        isSolo && { backgroundColor: Colors.accentBlueMuted, borderColor: Colors.accentBlue },
                      ]}
                    >
                      <Text
                        style={[styles.stemBadgeText, isSolo && { color: Colors.accentBlue }]}
                      >
                        S
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>

          {/* Up Next Track Switcher Pills */}
          <View style={styles.queueWrap}>
            <Text style={styles.queueLabel}>SOUNDSTAGE CATALOG</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.queueRow}
            >
              {tracks.map((t, i) => {
                const active = i === currentTrackIndex;
                return (
                  <Pressable
                    key={t.slug}
                    onPress={() => selectTrack(i, true)}
                    style={({ pressed }) => [
                      styles.queueChip,
                      active && { backgroundColor: Colors.accentWhite, borderColor: Colors.accentWhite },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <Text
                      style={[styles.queueChipText, active && { color: Colors.textInverse }]}
                      numberOfLines={1}
                    >
                      {t.title}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              WebBrowser.openBrowserAsync(currentTrack.ytUrl).catch(() => {});
            }}
            style={({ pressed }) => [styles.ytBtn, pressed && { opacity: 0.8 }]}
            accessibilityRole="link"
            accessibilityLabel="Watch session on YouTube"
          >
            <Ionicons name="logo-youtube" size={18} color={Colors.accentRed} />
            <Text style={styles.ytBtnText}>Watch session on YouTube</Text>
            <Ionicons name="open-outline" size={14} color={Colors.textSecondary} />
          </Pressable>
        </ScrollView>
      </LinearGradient>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitleWrap: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  eyebrow: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    letterSpacing: 1.4,
    color: Colors.textSecondary,
  },
  subContext: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
    color: Colors.textPrimary,
  },
  headerRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  speedPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
  },
  speedText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11.5,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  scrollBody: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  artworkStage: {
    alignItems: 'center',
    paddingTop: Spacing.xs,
  },
  artworkFrame: {
    width: '100%',
    maxWidth: 310,
    aspectRatio: 1,
    borderRadius: Radii.xl,
    borderCurve: 'continuous',
    overflow: 'hidden',
    borderWidth: 1,
    ...Platform.select({
      web: { boxShadow: '0 22px 48px rgba(0, 0, 0, 0.65)' },
      default: { elevation: 12 },
    }),
  },
  artwork: {
    width: '100%',
    height: '100%',
  },
  trackMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  trackTitle: {
    fontSize: 24,
    lineHeight: 30,
  },
  artistText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  eqBadge: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: Radii.md,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
  },
  eqRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: 18,
  },
  eqBar: {
    width: 3,
    borderRadius: 1.5,
  },
  scrubberBlock: {
    gap: 6,
  },
  scrubberHitbox: {
    paddingVertical: Spacing.sm,
  },
  scrubberTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
    position: 'relative',
    justifyContent: 'center',
  },
  scrubberFill: {
    height: '100%',
    borderRadius: 2,
  },
  scrubberThumb: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    marginLeft: -6,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
  },
  secTransport: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  primaryPlay: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mixerCard: {
    backgroundColor: 'rgba(24, 25, 32, 0.94)',
    borderRadius: Radii.xl,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  mixerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mixerHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mixerTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11.5,
    letterSpacing: 1.1,
    color: Colors.textSecondary,
  },
  resetBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceElevated,
  },
  resetText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11,
    color: Colors.textPrimary,
  },
  stemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  stemLabelCol: {
    width: 82,
  },
  stemName: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  stemDimmed: {
    color: Colors.textMuted,
  },
  stemVolNum: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 10.5,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  stemSliderTouch: {
    flex: 1,
    paddingVertical: 10,
  },
  stemTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  stemFill: {
    height: '100%',
    borderRadius: 3,
  },
  stemActions: {
    flexDirection: 'row',
    gap: 6,
  },
  stemBadgeBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stemBadgeText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  queueWrap: {
    gap: 8,
  },
  queueLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10.5,
    letterSpacing: 1.1,
    color: Colors.textMuted,
  },
  queueRow: {
    gap: 8,
  },
  queueChip: {
    backgroundColor: Colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  queueChipText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  ytBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
  },
  ytBtnText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
});
