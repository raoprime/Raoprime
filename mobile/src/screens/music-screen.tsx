import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import { BrandAssets, CURATED_YT_MUSIC_FALLBACK, STEMS_META } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { Colors, Fonts, HairlineWidth, Radii, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import {
  formatDurationSeconds,
  formatHighlightedPlays,
  getMusicCatalogFromFeed,
} from '../utils/message-helpers';
import { StudioImage } from '../components/studio-image';
import { AnimatedWaveform, HairlineDivider, TactilePressable } from '../components/ui-primitives';

const SHORT_STEM_LABELS: Record<string, string> = {
  melody: 'Lead',
  chords: 'Chords',
  bass: 'Bass',
  foley: 'Room',
};

/**
 * Studio Music Hub (`v5.0.0`):
 * Headlines official `@raoprime` YouTube Music catalog (All / Top / Albums) on top,
 * seamlessly paired with the interactive 4-Stem Soundstage & Demo Practice queue below.
 */
export function MusicScreen() {
  const { chatId, youtubeFeed, setActiveWatchVideo, showToast } = useApp();
  const {
    tracks,
    currentTrack,
    currentTrackIndex,
    isPlaying,
    currentTimeSec,
    durationSec,
    playbackRate,
    soloStem,
    selectTrack,
    togglePlayPause,
    playNextTrack,
    playPrevTrack,
    seekTo,
    cycleSpeed,
    setFullPlayerOpen,
    toggleStemSolo,
    resetMixer,
  } = useAudioStudio();

  const { savedTrackIds, toggleSavedTrack } = useArtistLibrary(chatId);
  const [musicTier, setMusicTier] = useState<'all' | 'mostPlayed' | 'albums'>('all');
  const [scrubWidth, setScrubWidth] = useState(1);
  const [dragPct, setDragPct] = useState<number | null>(null);
  const [mixLabY, setMixLabY] = useState(0);

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const scrubWidthRef = useRef(1);
  scrubWidthRef.current = scrubWidth;
  const durationRef = useRef(durationSec);
  durationRef.current = durationSec;
  const seekToRef = useRef(seekTo);
  seekToRef.current = seekTo;

  const { musicSongs, musicMostPlayed, musicAlbums } = useMemo(
    () => getMusicCatalogFromFeed(youtubeFeed),
    [youtubeFeed],
  );

  const allYtmSongs = musicSongs.length > 0 ? musicSongs : CURATED_YT_MUSIC_FALLBACK;
  const topYtmSongs =
    musicMostPlayed.length > 0
      ? musicMostPlayed
      : CURATED_YT_MUSIC_FALLBACK.filter((s) => s.plays >= 1000).sort((a, b) => b.plays - a.plays);
  const visibleYtmSongs = musicTier === 'mostPlayed' ? topYtmSongs : allYtmSongs;
  const headlineSong = topYtmSongs[0] || allYtmSongs[0];

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          const w = Math.max(1, scrubWidthRef.current);
          const ratio = Math.min(1, Math.max(0, evt.nativeEvent.locationX / w));
          setDragPct(ratio * 100);
        },
        onPanResponderMove: (evt) => {
          const w = Math.max(1, scrubWidthRef.current);
          const ratio = Math.min(1, Math.max(0, evt.nativeEvent.locationX / w));
          setDragPct(ratio * 100);
        },
        onPanResponderRelease: (evt) => {
          const w = Math.max(1, scrubWidthRef.current);
          const ratio = Math.min(1, Math.max(0, evt.nativeEvent.locationX / w));
          setDragPct(null);
          triggerSelectionHaptic();
          if (durationRef.current > 0) {
            seekToRef.current(ratio * durationRef.current);
          }
        },
        onPanResponderTerminate: () => {
          setDragPct(null);
        },
      }),
    [],
  );

  const heroCover = BrandAssets.covers[currentTrack.slug] || BrandAssets.logo;
  const livePct =
    durationSec > 0 ? Math.min(100, Math.max(0, (currentTimeSec / durationSec) * 100)) : 0;
  const pct = dragPct !== null ? dragPct : livePct;
  const displaySec = dragPct !== null ? (dragPct / 100) * (durationSec || 20) : currentTimeSec;
  const isCurrentSaved = savedTrackIds.includes(currentTrack.slug);

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.root}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Official @raoprime YouTube Music Section On Top */}
      <View style={styles.ytmSection}>
        <View style={styles.ytmHeaderRow}>
          <View style={styles.ytmTitleGroup}>
            <View style={styles.ytmBadgeRow}>
              <View style={styles.ytmDot}>
                <Feather name="play" size={9} color={Colors.accentWhite} />
              </View>
              <Text style={styles.ytmEyebrow}>Official YouTube Music · @raoprime</Text>
            </View>
            <Text style={styles.ytmHeading}>Studio Streams</Text>
          </View>

          <TactilePressable
            onPress={() => scrollRef.current?.scrollTo({ y: Math.max(0, mixLabY - 8), animated: true })}
            style={styles.jumpMixBtn}
            accessibilityRole="button"
            accessibilityLabel="Jump to 4-Stem Mix Lab"
          >
            <Feather name="sliders" size={13} color={Colors.textPrimary} />
            <Text style={styles.jumpMixText}>Mix Lab</Text>
          </TactilePressable>
        </View>

        {/* Spotlight #1 Track Card */}
        {headlineSong ? (
          <TactilePressable
            scaleTo={0.985}
            onPress={() =>
              setActiveWatchVideo({
                id: headlineSong.id,
                title: `${headlineSong.title} — ${headlineSong.artist}`,
                thumbnail: headlineSong.thumbnail,
                views: headlineSong.plays,
                showViews: headlineSong.showPlays,
                tag: 'YouTube Music',
                duration: headlineSong.duration,
              })
            }
            style={styles.spotlightCard}
          >
            <StudioImage source={{ uri: headlineSong.thumbnail }} style={styles.spotlightArt} />
            <View style={styles.spotlightBody}>
              <View style={styles.spotlightTagPill}>
                <Text style={styles.spotlightTagText}>
                  TOP RELEASE{formatHighlightedPlays(headlineSong.plays, headlineSong.showPlays) ? ` · ${formatHighlightedPlays(headlineSong.plays, headlineSong.showPlays)}` : ''}
                </Text>
              </View>
              <Text style={styles.spotlightTitle} numberOfLines={1}>
                {headlineSong.title}
              </Text>
              <Text style={styles.spotlightSub} numberOfLines={1}>
                {headlineSong.artist}
                {headlineSong.duration ? ` · ${headlineSong.duration}` : ''}
              </Text>
            </View>
            <View style={styles.spotlightPlayCircle}>
              <Feather name="play" size={16} color={Colors.accentWhite} />
            </View>
          </TactilePressable>
        ) : null}

        {/* Tier Filter Bar */}
        <View style={styles.ytmControlsRow}>
          <View style={styles.ytmTierPills}>
            {(['all', 'mostPlayed', 'albums'] as const).map((tier) => {
              const active = musicTier === tier;
              const label = tier === 'all' ? 'All Songs' : tier === 'mostPlayed' ? 'Top Hits' : 'Albums';
              return (
                <Pressable
                  key={tier}
                  onPress={() => setMusicTier(tier)}
                  style={[styles.tierBtn, active && styles.tierBtnActive]}
                >
                  <Text style={[styles.tierText, active && styles.tierTextActive]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable
            onPress={() =>
              WebBrowser.openBrowserAsync(
                youtubeFeed?.musicChannelUrl ||
                  'https://music.youtube.com/channel/UCjQBwogDQpqaFnS7e_qNYSQ',
              ).catch(() => {})
            }
            hitSlop={8}
            style={styles.openYtmLink}
          >
            <Text style={styles.openYtmText}>YouTube Music</Text>
            <Feather name="external-link" size={12} color={Colors.textSecondary} />
          </Pressable>
        </View>

        {/* Official Releases or Albums Grid */}
        {musicTier === 'albums' && musicAlbums.length > 0 ? (
          <ScrollView
            horizontal
            decelerationRate="fast"
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.albumRail}
          >
            {musicAlbums.map((alb) => (
              <TactilePressable
                key={alb.browseId}
                onPress={() => {
                  const first = alb.tracks?.[0];
                  if (first) {
                    setActiveWatchVideo({
                      id: first.id,
                      title: `${alb.title} — ${first.title}`,
                      thumbnail: alb.thumbnail,
                      views: first.plays,
                      showViews: first.showPlays,
                      tag: 'YouTube Music Album',
                      duration: first.duration,
                    });
                  } else {
                    WebBrowser.openBrowserAsync(alb.ytMusicUrl).catch(() => {});
                  }
                }}
                style={styles.albumTile}
              >
                <StudioImage source={{ uri: alb.thumbnail }} style={styles.albumCover} />
                <Text style={styles.albumTitle} numberOfLines={1}>
                  {alb.title}
                </Text>
                <Text style={styles.albumSub} numberOfLines={1}>
                  {alb.trackCount} tracks · {alb.artist}
                </Text>
              </TactilePressable>
            ))}
          </ScrollView>
        ) : (
          <View style={styles.ytmSongList}>
            {visibleYtmSongs.slice(0, 8).map((song, idx) => {
              const playsLabel = formatHighlightedPlays(song.plays, song.showPlays);
              return (
                <View key={song.id}>
                  {idx > 0 ? <HairlineDivider insetHorizontal={58} /> : null}
                  <Pressable
                    onPress={() =>
                      setActiveWatchVideo({
                        id: song.id,
                        title: `${song.title} — ${song.artist}`,
                        thumbnail: song.thumbnail,
                        views: song.plays,
                        showViews: song.showPlays,
                        tag: 'YouTube Music',
                        duration: song.duration,
                      })
                    }
                    style={({ pressed }) => [styles.ytmSongRow, pressed && styles.rowPressed]}
                  >
                    <StudioImage source={{ uri: song.thumbnail }} style={styles.ytmSongThumb} />
                    <View style={styles.trackMeta}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {song.title}
                      </Text>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {song.artist}
                        {playsLabel ? ` · ${playsLabel}` : song.duration ? ` · ${song.duration}` : ''}
                      </Text>
                    </View>
                    <Feather name="play" size={16} color={Colors.textSecondary} />
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </View>

      <HairlineDivider insetHorizontal={Spacing.lg} />

      {/* Interactive 4-Stem Soundstage Canvas (Mix Lab) */}
      <View onLayout={(e) => setMixLabY(e.nativeEvent.layout.y)}>
        <LinearGradient
          colors={[currentTrack.ambientHex || '#241812', '#0D0D11', Colors.background]}
          style={styles.ambientStage}
        >
          <View style={styles.mixLabBannerRow}>
            <Text style={styles.mixLabEyebrow}>DEMO STEMS · INTERACTIVE 4-STEM CONSOLE</Text>
          </View>

          <View style={styles.coverStage}>
            <View style={styles.coverWrap}>
              <StudioImage source={heroCover} style={styles.heroCover} contentFit="cover" />
            </View>
          </View>

          <View style={styles.metaHeader}>
            <View style={styles.metaTextCol}>
              <Text style={styles.trackTitle} numberOfLines={1}>
                {currentTrack.title}
              </Text>
              <Text style={styles.artistText} numberOfLines={1}>
                {currentTrack.artist} · {currentTrack.genre}
              </Text>
            </View>

            <View style={styles.bareTools}>
              <TactilePressable
                onPress={async () => {
                  const saved = await toggleSavedTrack(currentTrack.slug);
                  showToast(saved ? `Saved ${currentTrack.title}` : `Removed ${currentTrack.title}`);
                }}
                style={styles.toolIconBtn}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`Toggle save for ${currentTrack.title}`}
              >
                <Feather
                  name="heart"
                  size={19}
                  color={isCurrentSaved ? Colors.ytRed : Colors.textSecondary}
                />
              </TactilePressable>

              <TactilePressable
                onPress={() => cycleSpeed()}
                style={styles.speedTextBtn}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`Speed ${playbackRate}x`}
              >
                <Text style={styles.speedText}>{playbackRate}x</Text>
              </TactilePressable>

              <TactilePressable
                onPress={() => setFullPlayerOpen(true)}
                style={styles.toolIconBtn}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Open full 4-stem mixer console"
              >
                <Feather name="sliders" size={19} color={Colors.textPrimary} />
              </TactilePressable>
            </View>
          </View>

          {/* 1:1 Touch & Drag Scrubber */}
          <View style={styles.scrubberBlock}>
            <View
              onLayout={(e) => setScrubWidth(Math.max(1, e.nativeEvent.layout.width))}
              {...panResponder.panHandlers}
              style={styles.scrubberHit}
              accessibilityRole="adjustable"
              accessibilityLabel="Audio timeline scrubber"
            >
              <View style={styles.scrubberTrack}>
                <View style={[styles.scrubberFill, { width: `${pct}%` }]} />
                <View style={[styles.scrubberThumb, { left: `${pct}%` }]} />
              </View>
            </View>
            <View style={styles.timeRow}>
              <Text style={styles.timeText}>{formatDurationSeconds(displaySec)}</Text>
              <Text style={styles.timeText}>{formatDurationSeconds(durationSec || 20)}</Text>
            </View>
          </View>

          {/* Minimalist Transport Controls */}
          <View style={styles.transportRow}>
            <TactilePressable
              onPress={playPrevTrack}
              style={styles.secBtn}
              accessibilityRole="button"
              accessibilityLabel="Previous track"
            >
              <Feather name="skip-back" size={22} color={Colors.textPrimary} />
            </TactilePressable>

            <TactilePressable
              onPress={togglePlayPause}
              style={styles.playBtn}
              accessibilityRole="button"
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            >
              <Feather
                name={isPlaying ? 'pause' : 'play'}
                size={24}
                color={Colors.textInverse}
              />
            </TactilePressable>

            <TactilePressable
              onPress={playNextTrack}
              style={styles.secBtn}
              accessibilityRole="button"
              accessibilityLabel="Next track"
            >
              <Feather name="skip-forward" size={22} color={Colors.textPrimary} />
            </TactilePressable>
          </View>

          {/* Precision Equal-Width 5-Slot Hairline Stem Strip */}
          <View style={styles.stemConsoleBar}>
            <Pressable
              onPress={() => resetMixer()}
              style={[styles.stemSegment, soloStem === null && styles.stemSegmentActive]}
            >
              <Text
                style={[styles.stemSegText, soloStem === null && styles.stemSegTextActive]}
                numberOfLines={1}
              >
                Full
              </Text>
            </Pressable>

            {STEMS_META.map((stem) => {
              const active = soloStem === stem.key;
              return (
                <Pressable
                  key={stem.key}
                  onPress={() => toggleStemSolo(stem.key)}
                  style={[styles.stemSegment, active && styles.stemSegmentActive]}
                >
                  <Text
                    style={[styles.stemSegText, active && styles.stemSegTextActive]}
                    numberOfLines={1}
                  >
                    {SHORT_STEM_LABELS[stem.key] || stem.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </LinearGradient>

        {/* Demo Stems Catalog List */}
        <View style={styles.queueBlock}>
          <Text style={styles.queueHeading}>Demo Stems · 4-Track Practice</Text>
          {tracks.map((track, idx) => {
            const active = idx === currentTrackIndex;
            const saved = savedTrackIds.includes(track.slug);
            const cover = BrandAssets.covers[track.slug] || BrandAssets.logo;
            return (
              <View key={track.slug}>
                <TactilePressable
                  scaleTo={0.985}
                  onPress={() => selectTrack(idx, true)}
                  style={styles.trackRow}
                  accessibilityRole="button"
                  accessibilityLabel={`Play ${track.title}`}
                >
                  <View style={styles.trackThumbWrap}>
                    <StudioImage source={cover} style={styles.trackThumb} contentFit="cover" />
                  </View>

                  <View style={styles.trackMeta}>
                    <View style={styles.trackTitleRow}>
                      <Text
                        style={[styles.rowTitle, active && { color: Colors.accentBlue }]}
                        numberOfLines={1}
                      >
                        {track.title}
                      </Text>
                      {active ? (
                        <AnimatedWaveform playing={isPlaying} color={Colors.accentBlue} maxHeight={11} />
                      ) : null}
                    </View>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      {track.artist} · {formatDurationSeconds(track.durationSec)}
                    </Text>
                  </View>

                  <Pressable
                    onPress={async (e) => {
                      e.stopPropagation();
                      const nowSaved = await toggleSavedTrack(track.slug);
                      showToast(nowSaved ? `Saved ${track.title}` : `Removed ${track.title}`);
                    }}
                    style={styles.heartBtn}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`Toggle save for ${track.title}`}
                  >
                    <Feather
                      name="heart"
                      size={16}
                      color={saved ? Colors.ytRed : Colors.textMuted}
                    />
                  </Pressable>
                </TactilePressable>

                {idx < tracks.length - 1 ? <HairlineDivider insetHorizontal={Spacing.lg} /> : null}
              </View>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    paddingBottom: 130,
    gap: Spacing.lg,
  },
  ytmSection: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: 12,
  },
  ytmHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  ytmTitleGroup: {
    flex: 1,
    gap: 2,
  },
  ytmBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ytmDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FF0033',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ytmEyebrow: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
    color: '#FF8A80',
  },
  ytmHeading: {
    fontFamily: Fonts.displayBold,
    fontSize: 21,
    lineHeight: 26,
    letterSpacing: -0.35,
    color: Colors.textPrimary,
  },
  jumpMixBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  jumpMixText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  spotlightCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    padding: 11,
  },
  spotlightArt: {
    width: 58,
    height: 58,
    borderRadius: Radii.md,
  },
  spotlightBody: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  spotlightTagPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 0, 51, 0.14)',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  spotlightTagText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9.5,
    letterSpacing: 0.4,
    color: '#FFD54F',
  },
  spotlightTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 15.5,
    color: Colors.textPrimary,
  },
  spotlightSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  spotlightPlayCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FF0033',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ytmControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  ytmTierPills: {
    flexDirection: 'row',
    gap: 6,
  },
  tierBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceElevated,
  },
  tierBtnActive: {
    backgroundColor: Colors.accentWhite,
  },
  tierText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  tierTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textInverse,
  },
  openYtmLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  openYtmText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  albumRail: {
    gap: 12,
    paddingVertical: 2,
  },
  albumTile: {
    width: 132,
    gap: 5,
  },
  albumCover: {
    width: 132,
    height: 132,
    borderRadius: Radii.md,
  },
  albumTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  albumSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  ytmSongList: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    overflow: 'hidden',
  },
  ytmSongRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  rowPressed: {
    backgroundColor: Colors.surfacePressed,
  },
  ytmSongThumb: {
    width: 42,
    height: 42,
    borderRadius: 8,
  },
  ambientStage: {
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm,
    gap: Spacing.lg,
  },
  mixLabBannerRow: {
    paddingHorizontal: Spacing.lg,
  },
  mixLabEyebrow: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    letterSpacing: 0.7,
    color: Colors.textMuted,
  },
  coverStage: {
    alignItems: 'center',
  },
  coverWrap: {
    width: 176,
    height: 176,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
  },
  heroCover: {
    width: '100%',
    height: '100%',
  },
  metaHeader: {
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  metaTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  trackTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -0.3,
    color: Colors.textPrimary,
  },
  artistText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  bareTools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  toolIconBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedTextBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  speedText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  scrubberBlock: {
    paddingHorizontal: Spacing.lg,
    gap: 4,
  },
  scrubberHit: {
    paddingVertical: 12,
  },
  scrubberTrack: {
    height: 3,
    borderRadius: 1.5,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    position: 'relative',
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
  timeText: {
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
  secBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stemConsoleBar: {
    marginHorizontal: Spacing.lg,
    flexDirection: 'row',
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    padding: 3,
  },
  stemSegment: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stemSegmentActive: {
    backgroundColor: Colors.surfaceHighest,
  },
  stemSegText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textMuted,
  },
  stemSegTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textPrimary,
  },
  queueBlock: {
    gap: 4,
    marginTop: 6,
  },
  queueHeading: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xs,
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16.5,
    color: Colors.textPrimary,
    letterSpacing: -0.25,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
  },
  trackThumbWrap: {
    width: 46,
    height: 46,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
  },
  trackThumb: {
    width: '100%',
    height: '100%',
  },
  trackMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  trackTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
    flexShrink: 1,
  },
  rowSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  heartBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
