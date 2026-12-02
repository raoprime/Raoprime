import React, { useMemo, useRef, useState } from 'react';
import {
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { BrandAssets, STEMS_META } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { Colors, Fonts, HairlineWidth, Radii, Spacing, WebInputReset } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatDurationSeconds } from '../utils/message-helpers';
import { StudioImage } from './studio-image';
import { ThemedText } from './themed-text';
import {
  AnimatedWaveform,
  HairlineDivider,
  ModalSafeContainer,
  TactilePressable,
} from './ui-primitives';

/**
 * Soundstage Player & Precision 4-Stem Mix Lab:
 * Hairline faders, 1:1 draggable timeline scrubber, bare Feather controls,
 * and safe Android modal bounds.
 */
export function FullPlayerSheet() {
  const { chatId, showToast } = useApp();
  const {
    currentTrack,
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
  const [dragPct, setDragPct] = useState<number | null>(null);

  const scrubRef = useRef(1);
  scrubRef.current = scrubberWidth;
  const durRef = useRef(durationSec);
  durRef.current = durationSec;
  const seekRef = useRef(seekTo);
  seekRef.current = seekTo;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          const w = Math.max(1, scrubRef.current);
          setDragPct(Math.min(1, Math.max(0, e.nativeEvent.locationX / w)) * 100);
        },
        onPanResponderMove: (e) => {
          const w = Math.max(1, scrubRef.current);
          setDragPct(Math.min(1, Math.max(0, e.nativeEvent.locationX / w)) * 100);
        },
        onPanResponderRelease: (e) => {
          const w = Math.max(1, scrubRef.current);
          const ratio = Math.min(1, Math.max(0, e.nativeEvent.locationX / w));
          setDragPct(null);
          triggerSelectionHaptic();
          if (durRef.current > 0) seekRef.current(ratio * durRef.current);
        },
        onPanResponderTerminate: () => setDragPct(null),
      }),
    [],
  );

  const isSaved = savedTrackIds.includes(currentTrack.slug);
  const coverSource = BrandAssets.covers[currentTrack.slug] || BrandAssets.logo;
  const livePct = durationSec > 0 ? Math.min(100, Math.max(0, (currentTimeSec / durationSec) * 100)) : 0;
  const pct = dragPct !== null ? dragPct : livePct;
  const displaySec = dragPct !== null ? (dragPct / 100) * (durationSec || 20) : currentTimeSec;

  return (
    <Modal
      visible={isFullPlayerOpen}
      animationType="slide"
      transparent={false}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => setFullPlayerOpen(false)}
    >
      <ModalSafeContainer style={styles.modalRoot}>
        <View style={styles.sheetHeader}>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setFullPlayerOpen(false);
            }}
            style={styles.headerBtn}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Minimize player"
          >
            <Feather name="chevron-down" size={22} color={Colors.textPrimary} />
          </Pressable>

          <Text style={styles.eyebrow}>Soundstage</Text>

          <View style={styles.headerRightGroup}>
            <Pressable
              onPress={async () => {
                const nowSaved = await toggleSavedTrack(currentTrack.slug);
                showToast(
                  nowSaved ? `Saved ${currentTrack.title}` : `Removed ${currentTrack.title}`,
                );
              }}
              style={styles.headerBtn}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={isSaved ? 'Remove track from saved' : 'Save track to library'}
            >
              <Feather
                name="heart"
                size={18}
                color={isSaved ? Colors.ytRed : Colors.textSecondary}
              />
            </Pressable>

            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                cycleSpeed();
              }}
              style={styles.speedBtn}
              hitSlop={6}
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
          <View style={styles.artworkStage}>
            <View style={styles.artworkFrame}>
              <StudioImage source={coverSource} style={styles.artwork} contentFit="cover" />
            </View>
          </View>

          <View style={styles.trackMetaRow}>
            <View style={{ flex: 1 }}>
              <ThemedText variant="heroTitle" style={styles.trackTitle} numberOfLines={1}>
                {currentTrack.title}
              </ThemedText>
              <Text style={styles.artistText} numberOfLines={1}>
                {currentTrack.artist}
              </Text>
            </View>
            <AnimatedWaveform
              playing={isPlaying}
              color={isPlaying ? Colors.accentBlue : Colors.textMuted}
              maxHeight={18}
            />
          </View>

          <View style={styles.scrubberBlock}>
            <View
              accessibilityRole="adjustable"
              accessibilityLabel="Audio timeline scrubber"
              onLayout={(e) => setScrubberWidth(e.nativeEvent.layout.width)}
              style={styles.scrubberHitbox}
              {...panResponder.panHandlers}
            >
              <View style={styles.scrubberTrack}>
                <View style={[styles.scrubberFill, { width: `${pct}%` }]} />
                <View style={[styles.scrubberThumb, { left: `${pct}%` }]} />
              </View>
            </View>
            <View style={styles.timeRow}>
              <Text style={styles.timeLabel}>{formatDurationSeconds(displaySec)}</Text>
              <Text style={styles.timeLabel}>{formatDurationSeconds(durationSec)}</Text>
            </View>
          </View>

          <View style={styles.transportRow}>
            <TactilePressable
              onPress={playPrevTrack}
              style={styles.secTransport}
              accessibilityRole="button"
              accessibilityLabel="Previous track"
            >
              <Feather name="skip-back" size={22} color={Colors.textPrimary} />
            </TactilePressable>

            <TactilePressable
              scaleTo={0.93}
              onPress={togglePlayPause}
              style={styles.primaryPlay}
              accessibilityRole="button"
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            >
              <Feather
                name={isBuffering ? 'loader' : isPlaying ? 'pause' : 'play'}
                size={24}
                color={Colors.textInverse}
                style={!isPlaying && !isBuffering ? { marginLeft: 2.5 } : undefined}
              />
            </TactilePressable>

            <TactilePressable
              onPress={playNextTrack}
              style={styles.secTransport}
              accessibilityRole="button"
              accessibilityLabel="Next track"
            >
              <Feather name="skip-forward" size={22} color={Colors.textPrimary} />
            </TactilePressable>
          </View>

          <HairlineDivider />

          {/* Clean Hairline 4-Stem Console */}
          <View style={styles.mixerSection}>
            <View style={styles.mixerHeader}>
              <Text style={styles.mixerTitle}>4-Stem Console</Text>
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  resetMixer();
                }}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Reset mix channels"
              >
                <Text style={styles.resetText}>Reset mix</Text>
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
                            backgroundColor: isSolo
                              ? Colors.accentBlue
                              : isAudible
                                ? Colors.accentWhite
                                : Colors.textMuted,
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
                        isMuted && { borderColor: Colors.accentRed, backgroundColor: Colors.accentRedSoft },
                      ]}
                    >
                      <Text style={[styles.stemBadgeText, isMuted && { color: Colors.accentRed }]}>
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
                        isSolo && { borderColor: Colors.accentBlue, backgroundColor: Colors.accentBlueMuted },
                      ]}
                    >
                      <Text style={[styles.stemBadgeText, isSolo && { color: Colors.accentBlue }]}>
                        S
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>

          <HairlineDivider />

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              WebBrowser.openBrowserAsync(currentTrack.ytUrl).catch(() => {});
            }}
            style={styles.ytRowLink}
            accessibilityRole="link"
            accessibilityLabel="Watch session on YouTube"
          >
            <Feather name="external-link" size={16} color={Colors.textSecondary} />
            <Text style={styles.ytBtnText}>Watch studio session on YouTube</Text>
          </Pressable>
        </ScrollView>
      </ModalSafeContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    backgroundColor: Colors.background,
  },
  sheetHeader: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
  },
  headerBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    ...WebInputReset,
  },
  eyebrow: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  headerRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  speedBtn: {
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  speedText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  scrollBody: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  artworkStage: {
    alignItems: 'center',
  },
  artworkFrame: {
    width: '100%',
    maxWidth: 268,
    aspectRatio: 1,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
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
    fontSize: 21,
    lineHeight: 26,
  },
  artistText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  scrubberBlock: {
    gap: 4,
  },
  scrubberHitbox: {
    paddingVertical: 12,
  },
  scrubberTrack: {
    height: 3,
    borderRadius: 1.5,
    backgroundColor: 'rgba(255,255,255,0.16)',
    position: 'relative',
    justifyContent: 'center',
  },
  scrubberFill: {
    height: '100%',
    borderRadius: 1.5,
    backgroundColor: Colors.accentWhite,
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
  timeLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 32,
  },
  secTransport: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPlay: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mixerSection: {
    gap: Spacing.md,
  },
  mixerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mixerTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  resetText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.accentBlue,
  },
  stemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  stemLabelCol: {
    width: 84,
  },
  stemName: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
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
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.surfaceHighest,
    overflow: 'hidden',
  },
  stemFill: {
    height: '100%',
    borderRadius: 2,
  },
  stemActions: {
    flexDirection: 'row',
    gap: 6,
  },
  stemBadgeBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stemBadgeText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  ytRowLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  ytBtnText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
});
