import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { BrandAssets, STEMS_META } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { Colors, Fonts, HairlineWidth, Radii, Spacing } from '../theme';
import type { YouTubeMusicSong } from '../types/raoprime';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatDurationSeconds, formatHighlightedPlays } from '../utils/message-helpers';
import { CommentsPanel } from './comments-drawer';
import { SongActionSheet } from './song-action-sheet';
import { StudioImage } from './studio-image';
import {
  AnimatedWaveform,
  HairlineDivider,
  ModalSafeContainer,
  TactilePressable,
} from './ui-primitives';

const CLEAR_STEM_LABELS: Record<string, string> = {
  melody: 'Vocals & Lead',
  chords: 'Chords & Keys',
  bass: 'Drums & Bass',
  foley: 'Studio Ambience',
};

/**
 * Full-Screen Dedicated Audio Player (`v5.1.0`):
 * Pure Music-Only mode for `@raoprime` YouTube Music (with background OS play,
 * Shuffle, Repeat, Queue & Save) + YouTube-grade swipe-down minimize physics.
 */
export function FullPlayerSheet() {
  const { chatId, showToast } = useApp();
  const {
    playerMode,
    audioEngine,
    currentTrack,
    currentMusicSong,
    musicQueue,
    shuffleEnabled,
    repeatMode,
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
    playMusicTrack,
    removeFromQueue,
    sleepRemainingSec,
    setSleepTimerMinutes,
    togglePlayPause,
    playNextTrack,
    playPrevTrack,
    seekTo,
    cycleSpeed,
    toggleShuffle,
    cycleRepeatMode,
    setStemVolume,
    toggleStemMute,
    toggleStemSolo,
    resetMixer,
  } = useAudioStudio();

  const { savedTrackIds, likedSongs, toggleSavedTrack, toggleLikedSong } =
    useArtistLibrary(chatId);

  const [scrubberWidth, setScrubberWidth] = useState(1);
  const [stemTrackWidth, setStemTrackWidth] = useState(1);
  const [dragPct, setDragPct] = useState<number | null>(null);
  const [musicSubTab, setMusicSubTab] = useState<'queue' | 'comments' | 'credits'>('queue');
  const [actionSong, setActionSong] = useState<YouTubeMusicSong | null>(null);

  const scrubRef = useRef(1);
  scrubRef.current = scrubberWidth;
  const durRef = useRef(durationSec);
  durRef.current = durationSec;
  const seekRef = useRef(seekTo);
  seekRef.current = seekTo;

  const dragDismissY = useRef(new Animated.Value(0)).current;
  const closeRef = useRef(() => setFullPlayerOpen(false));
  closeRef.current = () => setFullPlayerOpen(false);

  const dismissPanResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gs) =>
          gs.dy > 10 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.4,
        onPanResponderMove: (_, gs) => {
          dragDismissY.setValue(Math.max(0, gs.dy));
        },
        onPanResponderRelease: (_, gs) => {
          if (gs.dy > 110 || gs.vy > 0.7) {
            Animated.timing(dragDismissY, {
              toValue: 480,
              duration: 180,
              useNativeDriver: true,
            }).start(() => {
              dragDismissY.setValue(0);
              closeRef.current();
            });
          } else {
            Animated.spring(dragDismissY, {
              toValue: 0,
              damping: 22,
              stiffness: 260,
              useNativeDriver: true,
            }).start();
          }
        },
        onPanResponderTerminate: () => {
          Animated.spring(dragDismissY, {
            toValue: 0,
            damping: 22,
            stiffness: 260,
            useNativeDriver: true,
          }).start();
        },
      }),
    [dragDismissY],
  );

  const scrubPanResponder = useMemo(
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

  const isMusic = playerMode === 'music' && Boolean(currentMusicSong);
  const titleText = isMusic ? currentMusicSong!.title : currentTrack.title;
  const artistText = isMusic ? currentMusicSong!.artist : currentTrack.artist;
  const isSaved = isMusic
    ? likedSongs.some((s) => s.id === currentMusicSong!.id)
    : savedTrackIds.includes(currentTrack.slug);
  const coverSource = isMusic
    ? { uri: currentMusicSong!.thumbnail }
    : BrandAssets.covers[currentTrack.slug] || BrandAssets.logo;

  const livePct =
    durationSec > 0 ? Math.min(100, Math.max(0, (currentTimeSec / durationSec) * 100)) : 0;
  const pct = dragPct !== null ? dragPct : livePct;
  const displaySec = dragPct !== null ? (dragPct / 100) * (durationSec || 180) : currentTimeSec;

  const handleToggleHeart = async () => {
    if (isMusic && currentMusicSong) {
      const nowLiked = await toggleLikedSong(currentMusicSong);
      showToast(nowLiked ? `Saved ${currentMusicSong.title}` : `Removed ${currentMusicSong.title}`);
      return;
    }
    const nowSaved = await toggleSavedTrack(currentTrack.slug);
    showToast(nowSaved ? `Saved ${currentTrack.title}` : `Removed ${currentTrack.title}`);
  };

  const ambientTop = isMusic ? '#221418' : currentTrack.ambientHex || '#1C1B22';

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
        <Animated.View
          style={[
            styles.flex,
            {
              transform: [{ translateY: dragDismissY }],
              opacity: dragDismissY.interpolate({
                inputRange: [0, 320],
                outputRange: [1, 0.35],
                extrapolate: 'clamp',
              }),
            },
          ]}
        >
          <LinearGradient colors={[ambientTop, '#0B0B0E', Colors.background]} style={styles.flex}>
            {/* Swipe-Down Minimize Handle Header */}
            <View {...dismissPanResponder.panHandlers} style={styles.headerZone}>
              <View style={styles.grabber} />
              <View style={styles.sheetHeader}>
                <Pressable
                  onPress={() => setFullPlayerOpen(false)}
                  style={styles.headerBtn}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Minimize player"
                >
                  <Feather name="chevron-down" size={22} color={Colors.textPrimary} />
                </Pressable>

                <View style={styles.modeChip}>
                  <View style={[styles.modeDot, isMusic && { backgroundColor: Colors.accentGreen }]} />
                  <Text style={styles.eyebrow}>
                    {isMusic ? 'AUDIO ONLY · BACKGROUND' : 'STUDIO MIXER'}
                  </Text>
                </View>

                <View style={styles.headerRightGroup}>
                  <Pressable
                    onPress={handleToggleHeart}
                    style={styles.headerBtn}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={isSaved ? 'Remove from Liked' : 'Save to Liked'}
                  >
                    <Feather
                      name="heart"
                      size={18}
                      color={isSaved ? Colors.ytRed : Colors.textSecondary}
                    />
                  </Pressable>

                  <Pressable
                    onPress={() => cycleSpeed()}
                    style={styles.speedBtn}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={`Playback speed ${playbackRate}x`}
                  >
                    <Text style={styles.speedText}>{playbackRate}x</Text>
                  </Pressable>
                </View>
              </View>
            </View>

            <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
              {/* Artwork Stage (Swipe down on artwork to minimize too!) */}
              <View {...dismissPanResponder.panHandlers} style={styles.artStage}>
                <View style={styles.artWrap}>
                  <StudioImage source={coverSource} style={styles.artImg} contentFit="cover" />
                </View>
              </View>

              {/* Title + Artist */}
              <View style={styles.trackMetaRow}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.trackTitle} numberOfLines={2}>
                    {titleText}
                  </Text>
                  <Text style={styles.artistText} numberOfLines={1}>
                    {artistText}
                  </Text>
                </View>
                <AnimatedWaveform
                  playing={isPlaying}
                  color={isPlaying ? (isMusic ? Colors.ytRed : Colors.accentBlue) : Colors.textMuted}
                  maxHeight={18}
                />
              </View>

              {/* Draggable Scrubber */}
              <View style={styles.scrubberBlock}>
                <View
                  accessibilityRole="adjustable"
                  accessibilityLabel="Audio timeline scrubber"
                  onLayout={(e) => setScrubberWidth(Math.max(1, e.nativeEvent.layout.width))}
                  style={styles.scrubberHitbox}
                  {...scrubPanResponder.panHandlers}
                >
                  <View style={styles.scrubberTrack}>
                    <View
                      style={[
                        styles.scrubberFill,
                        isMusic && { backgroundColor: Colors.accentWhite },
                        { width: `${pct}%` },
                      ]}
                    />
                    <View style={[styles.scrubberThumb, { left: `${pct}%` }]} />
                  </View>
                </View>
                <View style={styles.timeRow}>
                  <Text style={styles.timeLabel}>{formatDurationSeconds(displaySec)}</Text>
                  <Text style={styles.timeLabel}>{formatDurationSeconds(durationSec)}</Text>
                </View>
              </View>

              {/* Full Music Transport Row */}
              <View style={styles.transportRow}>
                {isMusic ? (
                  <Pressable onPress={toggleShuffle} style={styles.auxTransport} hitSlop={8}>
                    <Feather
                      name="shuffle"
                      size={18}
                      color={shuffleEnabled ? Colors.accentGreen : Colors.textMuted}
                    />
                  </Pressable>
                ) : (
                  <View style={styles.auxTransport} />
                )}

                <TactilePressable
                  onPress={playPrevTrack}
                  style={styles.secTransport}
                  accessibilityRole="button"
                  accessibilityLabel="Previous track"
                >
                  <Feather name="skip-back" size={24} color={Colors.textPrimary} />
                </TactilePressable>

                <TactilePressable
                  scaleTo={0.93}
                  onPress={togglePlayPause}
                  style={styles.primaryPlay}
                  accessibilityRole="button"
                  accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
                >
                  {isBuffering ? (
                    <ActivityIndicator size="small" color={Colors.textInverse} />
                  ) : (
                    <Feather
                      name={isPlaying ? 'pause' : 'play'}
                      size={26}
                      color={Colors.textInverse}
                      style={!isPlaying ? { marginLeft: 3 } : undefined}
                    />
                  )}
                </TactilePressable>

                <TactilePressable
                  onPress={playNextTrack}
                  style={styles.secTransport}
                  accessibilityRole="button"
                  accessibilityLabel="Next track"
                >
                  <Feather name="skip-forward" size={24} color={Colors.textPrimary} />
                </TactilePressable>

                {isMusic ? (
                  <Pressable onPress={cycleRepeatMode} style={styles.auxTransport} hitSlop={8}>
                    <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                      <Feather
                        name="repeat"
                        size={18}
                        color={repeatMode !== 'off' ? Colors.accentGreen : Colors.textMuted}
                      />
                      {repeatMode === 'one' ? <Text style={styles.repeatOneNum}>1</Text> : null}
                    </View>
                  </Pressable>
                ) : (
                  <View style={styles.auxTransport} />
                )}
              </View>

              <HairlineDivider />

              {/* Music Utility Pills + Sub-Tabs (Queue | Comments | Liner Notes) */}
              {isMusic && currentMusicSong ? (
                <View style={styles.queueBlock}>
                  {/* Balanced 4-Action Icon Row (zero edge clipping) */}
                  <View style={styles.playerUtilityRow}>
                    <Pressable
                      onPress={() => {
                        triggerSelectionHaptic();
                        const steps: Array<number | null> = [null, 15, 30, 45, 60];
                        const curMins = sleepRemainingSec ? Math.ceil(sleepRemainingSec / 60) : 0;
                        const nextIdx = curMins === 0 ? 1 : curMins <= 15 ? 2 : curMins <= 30 ? 3 : curMins <= 45 ? 4 : 0;
                        setSleepTimerMinutes(steps[nextIdx]);
                      }}
                      style={[
                        styles.utilPill,
                        sleepRemainingSec !== null && styles.utilPillActive,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Toggle sleep timer"
                    >
                      <Feather
                        name="moon"
                        size={14}
                        color={sleepRemainingSec !== null ? Colors.background : Colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.utilPillText,
                          sleepRemainingSec !== null && styles.utilPillTextActive,
                        ]}
                        numberOfLines={1}
                      >
                        {sleepRemainingSec !== null
                          ? formatDurationSeconds(sleepRemainingSec)
                          : 'Sleep'}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => setActionSong(currentMusicSong)}
                      style={styles.utilPill}
                      accessibilityRole="button"
                      accessibilityLabel="Save song to playlist"
                    >
                      <Feather name="folder-plus" size={14} color={Colors.textSecondary} />
                      <Text style={styles.utilPillText} numberOfLines={1}>Playlist</Text>
                    </Pressable>

                    <Pressable
                      onPress={async () => {
                        triggerSelectionHaptic();
                        await Clipboard.setStringAsync(`raoprime://track/${currentMusicSong.id}`);
                        showToast('Copied Raoprime track link');
                      }}
                      style={styles.utilPill}
                      accessibilityRole="button"
                      accessibilityLabel="Copy track link"
                    >
                      <Feather name="share-2" size={14} color={Colors.textSecondary} />
                      <Text style={styles.utilPillText} numberOfLines={1}>Share</Text>
                    </Pressable>

                    {currentMusicSong.ytMusicUrl ? (
                      <Pressable
                        onPress={() =>
                          WebBrowser.openBrowserAsync(currentMusicSong.ytMusicUrl).catch(() => {})
                        }
                        style={styles.utilPill}
                        accessibilityRole="button"
                        accessibilityLabel="Open in YouTube Music"
                      >
                        <Feather name="external-link" size={14} color={Colors.textSecondary} />
                        <Text style={styles.utilPillText} numberOfLines={1}>YTM</Text>
                      </Pressable>
                    ) : null}
                  </View>

                  <View style={styles.subTabRow}>
                    {(['queue', 'comments', 'credits'] as const).map((tabKey) => {
                      const active = musicSubTab === tabKey;
                      const label =
                        tabKey === 'queue'
                          ? `Up Next (${musicQueue.length})`
                          : tabKey === 'comments'
                            ? 'Comments'
                            : 'Credits';
                      return (
                        <Pressable
                          key={tabKey}
                          onPress={() => setMusicSubTab(tabKey)}
                          style={styles.subTabBtn}
                        >
                          <Text style={[styles.subTabText, active && styles.subTabTextActive]}>
                            {label}
                          </Text>
                          {active ? <View style={styles.subTabUnderline} /> : null}
                        </Pressable>
                      );
                    })}
                  </View>

                  {musicSubTab === 'queue' ? (
                    <View style={{ gap: 4 }}>
                      {musicQueue.slice(0, 20).map((song) => {
                        const active = song.id === currentMusicSong.id;
                        const playsLabel = formatHighlightedPlays(song.plays, song.showPlays);
                        return (
                          <Pressable
                            key={song.id}
                            onPress={() => playMusicTrack(song, musicQueue, false)}
                            style={({ pressed }) => [
                              styles.queueItemRow,
                              active && styles.queueItemActive,
                              pressed && { opacity: 0.78 },
                            ]}
                          >
                            <StudioImage source={{ uri: song.thumbnail }} style={styles.queueThumb} />
                            <View style={{ flex: 1, gap: 2 }}>
                              <Text
                                style={[styles.queueItemTitle, active && { color: Colors.accentGreen }]}
                                numberOfLines={1}
                              >
                                {song.title}
                              </Text>
                              <Text style={styles.queueItemSub} numberOfLines={1}>
                                {song.artist}
                                {playsLabel ? ` · ${playsLabel}` : song.duration ? ` · ${song.duration}` : ''}
                              </Text>
                            </View>
                            {active ? (
                              <AnimatedWaveform playing={isPlaying} color={Colors.accentGreen} maxHeight={11} />
                            ) : (
                              <Pressable
                                onPress={(e) => {
                                  e.stopPropagation();
                                  removeFromQueue(song.id);
                                }}
                                hitSlop={8}
                                style={{ padding: 6 }}
                                accessibilityRole="button"
                                accessibilityLabel={`Remove ${song.title} from queue`}
                              >
                                <Feather name="x" size={14} color={Colors.textMuted} />
                              </Pressable>
                            )}
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : musicSubTab === 'comments' ? (
                    <CommentsPanel mediaId={currentMusicSong.id} />
                  ) : (
                    <View style={styles.creditsCard}>
                      <Text style={styles.creditsLine}>Artist: {currentMusicSong.artist}</Text>
                      <Text style={styles.creditsLine}>
                        Release: {currentMusicSong.album || 'Single · @raoprime'}
                      </Text>
                      <Text style={styles.creditsLine}>
                        Audio Engine: {audioEngine === 'native' ? 'Direct Native AAC' : 'Interactive Studio Bridge'}
                      </Text>
                      <Text style={styles.creditsLine}>
                        Rights: 100% Independent Artist Ownership · Zero Ads
                      </Text>
                    </View>
                  )}
                </View>
              ) : (
                <>
                  <View style={styles.mixerSection}>
                    <View style={styles.mixerHeader}>
                      <Text style={styles.mixerTitle}>4-Channel Studio Mixer</Text>
                      <Pressable
                        onPress={() => resetMixer()}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel="Reset mix channels"
                      >
                        <Text style={styles.resetText}>Reset levels</Text>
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
                              {CLEAR_STEM_LABELS[stem.key] || stem.label}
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
                              const ratio = Math.min(
                                1,
                                Math.max(0, e.nativeEvent.locationX / stemTrackWidth),
                              );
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
                              onPress={() => toggleStemMute(stem.key)}
                              style={[
                                styles.stemBadgeBtn,
                                isMuted && {
                                  borderColor: Colors.accentRed,
                                  backgroundColor: Colors.accentRedSoft,
                                },
                              ]}
                            >
                              <Text style={[styles.stemBadgeText, isMuted && { color: Colors.accentRed }]}>
                                M
                              </Text>
                            </Pressable>

                            <Pressable
                              onPress={() => toggleStemSolo(stem.key)}
                              style={[
                                styles.stemBadgeBtn,
                                isSolo && {
                                  borderColor: Colors.accentBlue,
                                  backgroundColor: Colors.accentBlueMuted,
                                },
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
                    onPress={() => WebBrowser.openBrowserAsync(currentTrack.ytUrl).catch(() => {})}
                    style={styles.ytRowLink}
                  >
                    <Feather name="external-link" size={16} color={Colors.textSecondary} />
                    <Text style={styles.ytBtnText}>Open @raoprime channel</Text>
                  </Pressable>
                </>
              )}
            </ScrollView>
          </LinearGradient>
        </Animated.View>
        <SongActionSheet song={actionSong} onClose={() => setActionSong(null)} />
      </ModalSafeContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  modalRoot: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  headerZone: {
    paddingTop: 6,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.22)',
    marginBottom: 4,
  },
  sheetHeader: {
    height: 48,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.07)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  modeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.accentBlue,
  },
  eyebrow: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    letterSpacing: 0.7,
    color: Colors.textSecondary,
  },
  headerRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  speedBtn: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: Radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  speedText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  scrollBody: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: 60,
    gap: Spacing.lg,
  },
  artStage: {
    alignItems: 'center',
    paddingTop: Spacing.sm,
  },
  artWrap: {
    width: 248,
    height: 248,
    borderRadius: Radii.xl,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.55,
    shadowRadius: 24,
    elevation: 14,
  },
  artImg: {
    width: '100%',
    height: '100%',
  },
  trackMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  trackTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 22,
    lineHeight: 27,
    letterSpacing: -0.35,
    color: Colors.textPrimary,
  },
  artistText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  scrubberBlock: {
    gap: 4,
  },
  scrubberHitbox: {
    paddingVertical: 12,
  },
  scrubberTrack: {
    height: 3.5,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    position: 'relative',
  },
  scrubberFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: Colors.accentWhite,
  },
  scrubberThumb: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    marginLeft: -6,
    backgroundColor: Colors.accentWhite,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.sm,
  },
  auxTransport: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  repeatOneNum: {
    position: 'absolute',
    fontSize: 8.5,
    fontFamily: Fonts.displayBold,
    color: Colors.accentGreen,
  },
  secTransport: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPlay: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueBlock: {
    gap: 6,
  },
  queueHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  queueTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  ytmExternalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  ytmExternalText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  queueItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: Radii.md,
  },
  queueItemActive: {
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  queueThumb: {
    width: 44,
    height: 44,
    borderRadius: 8,
  },
  queueItemTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  queueItemSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  mixerSection: {
    gap: 14,
  },
  mixerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mixerTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  resetText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.accentBlue,
  },
  stemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stemLabelCol: {
    width: 96,
    gap: 2,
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
    fontSize: 11,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  stemSliderTouch: {
    flex: 1,
    paddingVertical: 10,
  },
  stemTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.12)',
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
    borderRadius: 7,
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
    paddingVertical: 10,
  },
  ytBtnText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13.5,
    color: Colors.textSecondary,
  },
  playerUtilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 4,
  },
  utilPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 36,
    paddingHorizontal: 8,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  utilPillActive: {
    backgroundColor: Colors.accentWhite,
  },
  utilPillText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  utilPillTextActive: {
    color: Colors.background,
    fontFamily: Fonts.bodySemiBold,
  },
  subTabRow: {
    flexDirection: 'row',
    gap: 18,
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
    marginTop: 4,
    marginBottom: 4,
  },
  subTabBtn: {
    paddingVertical: 10,
    position: 'relative',
  },
  subTabUnderline: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    borderRadius: 1,
    backgroundColor: Colors.accentWhite,
  },
  subTabText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13.5,
    color: Colors.textMuted,
  },
  subTabTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textPrimary,
  },
  creditsCard: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    borderRadius: Radii.lg,
    padding: 14,
    gap: 6,
  },
  creditsLine: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 19,
  },
});
