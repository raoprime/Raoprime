import React, { useMemo, useRef, useState } from 'react';
import {
  FlatList,
  PanResponder,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import { BrandAssets, CURATED_YT_MUSIC_FALLBACK, STEMS_META } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { Colors, Fonts, HairlineWidth, Radii, Spacing, WebInputReset } from '../theme';
import type { YouTubeMusicAlbum, YouTubeMusicSong } from '../types/raoprime';
import { triggerSelectionHaptic } from '../utils/haptics';
import {
  formatDurationSeconds,
  formatHighlightedPlays,
  getMusicCatalogFromFeed,
} from '../utils/message-helpers';
import { AlbumDetailModal } from '../components/album-detail-modal';
import { SongActionSheet } from '../components/song-action-sheet';
import { StudioImage } from '../components/studio-image';
import { AnimatedWaveform, HairlineDivider, TactilePressable } from '../components/ui-primitives';

const CLEAN_MIXER_LABELS: Record<string, string> = {
  melody: 'Vocals',
  chords: 'Keys',
  bass: 'Beat',
  foley: 'Ambience',
};

const MUSIC_TABS = [
  { key: 'all', label: 'All' },
  { key: 'popular', label: 'Popular' },
  { key: 'albums', label: 'Albums' },
  { key: 'mixer', label: 'Mixer' },
] as const;

type MusicTabKey = (typeof MUSIC_TABS)[number]['key'];

/**
 * Pure Music Hub (`v5.1.0`):
 * Audio-only @raoprime YouTube Music catalogue with background playback,
 * liked library syncing, albums, and clean interactive studio mixes.
 */
export function MusicScreen() {
  const { chatId, youtubeFeed, youtubeLoading, refreshYoutube, showToast } = useApp();
  const {
    tracks,
    currentTrack,
    currentTrackIndex,
    currentMusicSong,
    playerMode,
    isPlaying,
    currentTimeSec,
    durationSec,
    playbackRate,
    soloStem,
    selectTrack,
    playMusicTrack,
    togglePlayPause,
    playNextTrack,
    playPrevTrack,
    seekTo,
    cycleSpeed,
    setFullPlayerOpen,
    toggleStemSolo,
    resetMixer,
  } = useAudioStudio();

  const { savedTrackIds, toggleSavedTrack, likedSongs, toggleLikedSong } = useArtistLibrary(chatId);
  const [activeSection, setActiveSection] = useState<MusicTabKey>('all');
  const [filterQuery, setFilterQuery] = useState('');
  const [selectedAlbum, setSelectedAlbum] = useState<YouTubeMusicAlbum | null>(null);
  const [menuSong, setMenuSong] = useState<YouTubeMusicSong | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [scrubWidth, setScrubWidth] = useState(1);
  const [dragPct, setDragPct] = useState<number | null>(null);

  const handleManualSync = async () => {
    setRefreshing(true);
    await refreshYoutube(true);
    setRefreshing(false);
    showToast('Music synced with @raoprime & YouTube Music');
  };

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
  const visibleSongs = useMemo(() => {
    const base = activeSection === 'popular' ? topYtmSongs : allYtmSongs;
    const q = filterQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (s) => s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q),
    );
  }, [activeSection, allYtmSongs, filterQuery, topYtmSongs]);
  const spotlightSong = topYtmSongs[0] || allYtmSongs[0];
  const likedIdSet = useMemo(() => new Set(likedSongs.map((s) => s.id)), [likedSongs]);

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

  const mixerCover = BrandAssets.covers[currentTrack.slug] || BrandAssets.logo;
  const livePct =
    durationSec > 0 ? Math.min(100, Math.max(0, (currentTimeSec / durationSec) * 100)) : 0;
  const pct = dragPct !== null ? dragPct : livePct;
  const displaySec = dragPct !== null ? (dragPct / 100) * (durationSec || 20) : currentTimeSec;
  const isCurrentMixSaved = savedTrackIds.includes(currentTrack.slug);

  const isSpotlightPlaying =
    Boolean(spotlightSong) &&
    playerMode === 'music' &&
    currentMusicSong?.id === spotlightSong?.id &&
    isPlaying;

  const TopHeaderAndChips = (
    <View style={{ gap: Spacing.md }}>
      {/* Clean Page Header with Live Sync Action */}
      <View style={styles.header}>
        <View style={styles.headerTextCol}>
          <Text style={styles.pageTitle}>Music</Text>
          <Text style={styles.pageSub}>
            Synced live · {allYtmSongs.length} songs · Background audio
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable
            onPress={handleManualSync}
            hitSlop={8}
            style={styles.ytmExternalBtn}
            accessibilityRole="button"
            accessibilityLabel="Sync latest music"
          >
            <Feather name="refresh-cw" size={13} color={Colors.textSecondary} />
            <Text style={styles.ytmExternalText}>{refreshing ? 'Syncing' : 'Sync'}</Text>
          </Pressable>
          <Pressable
            onPress={() =>
              WebBrowser.openBrowserAsync(
                youtubeFeed?.musicChannelUrl ||
                  'https://music.youtube.com/channel/UCvPDJnGcviiuxluDW1zdBFg',
              ).catch(() => {})
            }
            hitSlop={8}
            style={styles.ytmExternalBtn}
            accessibilityRole="button"
            accessibilityLabel="Open Raoprime YouTube Music channel"
          >
            <Feather name="external-link" size={14} color={Colors.textSecondary} />
            <Text style={styles.ytmExternalText}>YTM</Text>
          </Pressable>
        </View>
      </View>

      {/* Aligned Category Chip Strip */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipBar}
      >
        {MUSIC_TABS.map((tab) => {
          const active = activeSection === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setActiveSection(tab.key)}
              style={[styles.chip, active && styles.chipActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  if (activeSection === 'all' || activeSection === 'popular') {
    const songsHeader = (
      <View style={styles.sectionBlock}>
        {TopHeaderAndChips}

        {/* Inline Catalog Search Filter */}
        <View style={styles.searchFilterWrap}>
          <Feather name="search" size={15} color={Colors.textMuted} />
          <TextInput
            value={filterQuery}
            onChangeText={setFilterQuery}
            placeholder="Filter songs or artists..."
            placeholderTextColor={Colors.textMuted}
            style={[styles.searchFilterInput, WebInputReset]}
            returnKeyType="search"
          />
          {filterQuery.length > 0 ? (
            <Pressable onPress={() => setFilterQuery('')} hitSlop={8}>
              <Feather name="x" size={15} color={Colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>

        {activeSection === 'all' && !filterQuery.trim() && spotlightSong ? (
          <TactilePressable
            scaleTo={0.985}
            onPress={() => {
              if (playerMode === 'music' && currentMusicSong?.id === spotlightSong.id) {
                setFullPlayerOpen(true);
              } else {
                playMusicTrack(spotlightSong, visibleSongs, true);
              }
            }}
            style={styles.spotlightCard}
            accessibilityRole="button"
            accessibilityLabel={`Play ${spotlightSong.title}`}
          >
            <StudioImage source={{ uri: spotlightSong.thumbnail }} style={styles.spotlightArt} contentFit="cover" />
            <View style={styles.spotlightMeta}>
              <Text style={styles.spotlightEyebrow}>FEATURED TRACK</Text>
              <Text style={styles.spotlightTitle} numberOfLines={1}>
                {spotlightSong.title}
              </Text>
              <Text style={styles.spotlightSub} numberOfLines={1}>
                {spotlightSong.artist}
                {formatHighlightedPlays(spotlightSong.plays, spotlightSong.showPlays)
                  ? ` · ${formatHighlightedPlays(spotlightSong.plays, spotlightSong.showPlays)}`
                  : spotlightSong.duration
                    ? ` · ${spotlightSong.duration}`
                    : ''}
              </Text>
            </View>
            <View style={styles.spotlightPlayCircle}>
              {isSpotlightPlaying ? (
                <AnimatedWaveform playing color={Colors.accentWhite} maxHeight={13} />
              ) : (
                <Feather name="play" size={16} color={Colors.accentWhite} />
              )}
            </View>
          </TactilePressable>
        ) : null}

        <View style={styles.listSectionHeader}>
          <Text style={styles.sectionTitle}>
            {activeSection === 'popular' ? 'Popular Songs' : 'Songs'}
          </Text>
          <Text style={styles.countMeta}>{visibleSongs.length} tracks</Text>
        </View>
      </View>
    );

    return (
      <View style={styles.root}>
        <FlatList
          data={visibleSongs}
          keyExtractor={(item, index) => `${item.id}-${index}`}
          ListHeaderComponent={songsHeader}
          ListHeaderComponentStyle={{ marginBottom: 8 }}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Feather name="music" size={22} color={Colors.textMuted} />
              <Text style={styles.emptyText}>No songs match "{filterQuery}"</Text>
            </View>
          }
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          initialNumToRender={16}
          maxToRenderPerBatch={14}
          windowSize={9}
          removeClippedSubviews
          refreshControl={
            <RefreshControl
              refreshing={refreshing || youtubeLoading}
              onRefresh={handleManualSync}
              tintColor={Colors.accentWhite}
            />
          }
          renderItem={({ item: song, index: idx }) => {
            const playsLabel = formatHighlightedPlays(song.plays, song.showPlays);
            const isCurrent = playerMode === 'music' && currentMusicSong?.id === song.id;
            const isLiked = likedIdSet.has(song.id);
            const isFirst = idx === 0;
            const isLast = idx === visibleSongs.length - 1;
            return (
              <View
                style={[
                  styles.virtualRowShell,
                  isFirst && styles.virtualRowFirst,
                  isLast && styles.virtualRowLast,
                ]}
              >
                {idx > 0 ? <HairlineDivider insetHorizontal={70} /> : null}
                <Pressable
                  onPress={() => {
                    if (isCurrent) {
                      setFullPlayerOpen(true);
                    } else {
                      playMusicTrack(song, visibleSongs, true);
                    }
                  }}
                  style={({ pressed }) => [styles.songRow, pressed && styles.rowPressed]}
                  accessibilityRole="button"
                  accessibilityLabel={`Play ${song.title}`}
                >
                  <View style={styles.songArtWrap}>
                    <StudioImage source={{ uri: song.thumbnail }} style={styles.songArt} contentFit="cover" />
                    {isCurrent && isPlaying ? (
                      <View style={styles.artOverlay}>
                        <AnimatedWaveform playing color={Colors.accentWhite} maxHeight={11} />
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.songMeta}>
                    <Text
                      style={[styles.songTitle, isCurrent && { color: Colors.accentBlue }]}
                      numberOfLines={1}
                    >
                      {song.title}
                    </Text>
                    <Text style={styles.songSub} numberOfLines={1}>
                      {song.artist}
                      {playsLabel ? ` · ${playsLabel}` : song.duration ? ` · ${song.duration}` : ''}
                    </Text>
                  </View>

                  <Pressable
                    onPress={async (e) => {
                      e.stopPropagation();
                      const added = await toggleLikedSong(song);
                      showToast(added ? `Added ${song.title} to Liked Music` : 'Removed from Liked Music');
                    }}
                    hitSlop={10}
                    style={styles.heartBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Like ${song.title}`}
                  >
                    <Feather
                      name="heart"
                      size={17}
                      color={isLiked ? Colors.ytRed : Colors.textMuted}
                    />
                  </Pressable>

                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      setMenuSong(song);
                    }}
                    hitSlop={10}
                    style={styles.heartBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Options for ${song.title}`}
                  >
                    <Feather name="more-vertical" size={16} color={Colors.textSecondary} />
                  </Pressable>
                </Pressable>
              </View>
            );
          }}
        />
        <SongActionSheet song={menuSong} onClose={() => setMenuSong(null)} />
        <AlbumDetailModal
          album={selectedAlbum}
          fallbackSongs={allYtmSongs}
          onClose={() => setSelectedAlbum(null)}
        />
      </View>
    );
  }

  return (
    <View style={styles.root}>
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing || youtubeLoading}
          onRefresh={handleManualSync}
          tintColor={Colors.accentWhite}
        />
      }
    >
      {TopHeaderAndChips}

      {/* ALBUMS VIEW */}
      {activeSection === 'albums' ? (
        <View style={styles.sectionBlock}>
          <View style={styles.listSectionHeader}>
            <Text style={styles.sectionTitle}>Albums & Singles</Text>
            <Text style={styles.countMeta}>{musicAlbums.length} releases</Text>
          </View>

          {musicAlbums.length > 0 ? (
            <View style={styles.albumGrid}>
              {musicAlbums.map((alb) => (
                <TactilePressable
                  key={alb.browseId}
                  scaleTo={0.985}
                  onPress={() => setSelectedAlbum(alb)}
                  style={styles.albumCard}
                  accessibilityRole="button"
                  accessibilityLabel={`Open album ${alb.title}`}
                >
                  <StudioImage source={{ uri: alb.thumbnail }} style={styles.albumArt} contentFit="cover" />
                  <View style={styles.albumInfo}>
                    <Text style={styles.albumTitle} numberOfLines={1}>
                      {alb.title}
                    </Text>
                    <Text style={styles.albumArtist} numberOfLines={1}>
                      {alb.artist}
                    </Text>
                    <Text style={styles.albumMeta}>
                      {alb.trackCount} {alb.trackCount === 1 ? 'song' : 'songs'} · Tap to listen
                    </Text>
                  </View>
                  <View style={styles.albumPlayPill}>
                    <Feather name="play" size={14} color={Colors.accentWhite} />
                  </View>
                </TactilePressable>
              ))}
            </View>
          ) : (
            <View style={styles.emptyBox}>
              <Feather name="disc" size={22} color={Colors.textMuted} />
              <Text style={styles.emptyText}>No albums loaded right now</Text>
            </View>
          )}
        </View>
      ) : null}

      {/* STUDIO MIXER (clean labels, zero technical jargon) */}
      {activeSection === 'mixer' ? (
        <View style={styles.sectionBlock}>
          <LinearGradient
            colors={[currentTrack.ambientHex || '#241812', '#101015', Colors.surface]}
            style={styles.mixerCard}
          >
            <View style={styles.mixerTopRow}>
              <StudioImage source={mixerCover} style={styles.mixerCover} contentFit="cover" />
              <View style={styles.mixerMeta}>
                <Text style={styles.mixerEyebrow}>INTERACTIVE MIXER</Text>
                <Text style={styles.mixerTitle} numberOfLines={1}>
                  {currentTrack.title}
                </Text>
                <Text style={styles.mixerArtist} numberOfLines={1}>
                  {currentTrack.artist} · {currentTrack.genre}
                </Text>
              </View>
              <Pressable
                onPress={async () => {
                  const saved = await toggleSavedTrack(currentTrack.slug);
                  showToast(saved ? `Saved ${currentTrack.title}` : `Removed ${currentTrack.title}`);
                }}
                hitSlop={8}
                style={styles.mixerIconBtn}
                accessibilityRole="button"
                accessibilityLabel={`Save mix ${currentTrack.title}`}
              >
                <Feather
                  name="heart"
                  size={18}
                  color={isCurrentMixSaved ? Colors.ytRed : Colors.textSecondary}
                />
              </Pressable>
            </View>

            {/* Scrubber */}
            <View style={styles.scrubberBlock}>
              <View
                onLayout={(e) => setScrubWidth(Math.max(1, e.nativeEvent.layout.width))}
                {...panResponder.panHandlers}
                style={styles.scrubberHit}
                accessibilityRole="adjustable"
                accessibilityLabel="Seek mixer timeline"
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

            {/* Transport + Speed */}
            <View style={styles.transportRow}>
              <TactilePressable
                onPress={cycleSpeed}
                style={styles.speedPill}
                accessibilityRole="button"
                accessibilityLabel={`Playback speed ${playbackRate}x`}
              >
                <Text style={styles.speedText}>{playbackRate}x</Text>
              </TactilePressable>

              <TactilePressable
                onPress={playPrevTrack}
                style={styles.secTransportBtn}
                accessibilityRole="button"
                accessibilityLabel="Previous mix"
              >
                <Feather name="skip-back" size={20} color={Colors.textPrimary} />
              </TactilePressable>

              <TactilePressable
                onPress={() => {
                  if (playerMode !== 'stems') {
                    selectTrack(currentTrackIndex, true);
                  } else {
                    togglePlayPause();
                  }
                }}
                style={styles.playBtn}
                accessibilityRole="button"
                accessibilityLabel={playerMode === 'stems' && isPlaying ? 'Pause' : 'Play'}
              >
                <Feather
                  name={playerMode === 'stems' && isPlaying ? 'pause' : 'play'}
                  size={22}
                  color={Colors.textInverse}
                />
              </TactilePressable>

              <TactilePressable
                onPress={playNextTrack}
                style={styles.secTransportBtn}
                accessibilityRole="button"
                accessibilityLabel="Next mix"
              >
                <Feather name="skip-forward" size={20} color={Colors.textPrimary} />
              </TactilePressable>

              <TactilePressable
                onPress={() => setFullPlayerOpen(true)}
                style={styles.speedPill}
                accessibilityRole="button"
                accessibilityLabel="Open full mixer controls"
              >
                <Feather name="sliders" size={16} color={Colors.textPrimary} />
              </TactilePressable>
            </View>

            {/* Clean Instrument Focus Strip */}
            <View style={styles.stemStrip}>
              <Pressable
                onPress={() => resetMixer()}
                style={[styles.stemChip, soloStem === null && styles.stemChipActive]}
              >
                <Text
                  style={[styles.stemChipText, soloStem === null && styles.stemChipTextActive]}
                  numberOfLines={1}
                >
                  Full Mix
                </Text>
              </Pressable>
              {STEMS_META.map((stem) => {
                const active = soloStem === stem.key;
                return (
                  <Pressable
                    key={stem.key}
                    onPress={() => toggleStemSolo(stem.key)}
                    style={[styles.stemChip, active && styles.stemChipActive]}
                  >
                    <Text
                      style={[styles.stemChipText, active && styles.stemChipTextActive]}
                      numberOfLines={1}
                    >
                      {CLEAN_MIXER_LABELS[stem.key] || stem.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </LinearGradient>

          <View style={styles.listSectionHeader}>
            <Text style={styles.sectionTitle}>Studio Mixes</Text>
            <Text style={styles.countMeta}>{tracks.length} mixes</Text>
          </View>

          <View style={styles.songList}>
            {tracks.map((track, idx) => {
              const active = playerMode === 'stems' && idx === currentTrackIndex;
              const saved = savedTrackIds.includes(track.slug);
              const cover = BrandAssets.covers[track.slug] || BrandAssets.logo;
              return (
                <View key={track.slug}>
                  {idx > 0 ? <HairlineDivider insetHorizontal={70} /> : null}
                  <Pressable
                    onPress={() => selectTrack(idx, true)}
                    style={({ pressed }) => [styles.songRow, pressed && styles.rowPressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`Play studio mix ${track.title}`}
                  >
                    <View style={styles.songArtWrap}>
                      <StudioImage source={cover} style={styles.songArt} contentFit="cover" />
                    </View>
                    <View style={styles.songMeta}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text
                          style={[styles.songTitle, active && { color: Colors.accentBlue }]}
                          numberOfLines={1}
                        >
                          {track.title}
                        </Text>
                        {active ? (
                          <AnimatedWaveform playing={isPlaying} color={Colors.accentBlue} maxHeight={11} />
                        ) : null}
                      </View>
                      <Text style={styles.songSub} numberOfLines={1}>
                        {track.artist} · {formatDurationSeconds(track.durationSec)}
                      </Text>
                    </View>
                    <Pressable
                      onPress={async (e) => {
                        e.stopPropagation();
                        const nowSaved = await toggleSavedTrack(track.slug);
                        showToast(nowSaved ? `Saved ${track.title}` : `Removed ${track.title}`);
                      }}
                      hitSlop={10}
                      style={styles.heartBtn}
                    >
                      <Feather
                        name="heart"
                        size={17}
                        color={saved ? Colors.ytRed : Colors.textMuted}
                      />
                    </Pressable>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}
    </ScrollView>
    <SongActionSheet song={menuSong} onClose={() => setMenuSong(null)} />
    <AlbumDetailModal
      album={selectedAlbum}
      fallbackSongs={allYtmSongs}
      onClose={() => setSelectedAlbum(null)}
    />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    paddingTop: Spacing.md,
    paddingBottom: 110,
    gap: Spacing.md,
  },
  header: {
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerTextCol: {
    flex: 1,
    gap: 2,
  },
  pageTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 22,
    color: Colors.textPrimary,
    letterSpacing: -0.4,
  },
  pageSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  ytmExternalBtn: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: 8,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  ytmExternalText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11.5,
    color: Colors.textPrimary,
  },
  chipBar: {
    paddingHorizontal: Spacing.lg,
    gap: 8,
  },
  chip: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: Colors.accentWhite,
    borderColor: Colors.accentWhite,
  },
  chipText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  chipTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.background,
  },
  sectionBlock: {
    gap: Spacing.md,
  },
  spotlightCard: {
    marginHorizontal: Spacing.lg,
    padding: 12,
    borderRadius: Radii.lg,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  spotlightArt: {
    width: 66,
    height: 66,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceElevated,
  },
  spotlightMeta: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  spotlightEyebrow: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    letterSpacing: 0.7,
    color: Colors.ytRed,
  },
  spotlightTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 15.5,
    color: Colors.textPrimary,
  },
  spotlightSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  spotlightPlayCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.ytRed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listSectionHeader: {
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 17,
    color: Colors.textPrimary,
    letterSpacing: -0.25,
  },
  countMeta: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  songList: {
    marginHorizontal: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    overflow: 'hidden',
  },
  songRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  rowPressed: {
    backgroundColor: Colors.surfaceElevated,
  },
  songArtWrap: {
    width: 48,
    height: 48,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    position: 'relative',
  },
  songArt: {
    width: '100%',
    height: '100%',
  },
  artOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(8, 8, 12, 0.62)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  songMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  songTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  songSub: {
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
  albumGrid: {
    paddingHorizontal: Spacing.lg,
    gap: 10,
  },
  albumCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: Radii.lg,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  albumArt: {
    width: 68,
    height: 68,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceElevated,
  },
  albumInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  albumTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  albumArtist: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  albumMeta: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textMuted,
  },
  albumPlayPill: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.ytRed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    marginHorizontal: Spacing.lg,
    paddingVertical: 34,
    borderRadius: Radii.lg,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  mixerCard: {
    marginHorizontal: Spacing.lg,
    padding: 16,
    borderRadius: Radii.lg,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    gap: 14,
  },
  mixerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  mixerCover: {
    width: 58,
    height: 58,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceElevated,
  },
  mixerMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  mixerEyebrow: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    letterSpacing: 0.7,
    color: Colors.accentBlue,
  },
  mixerTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  mixerArtist: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  mixerIconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrubberBlock: {
    gap: 4,
  },
  scrubberHit: {
    paddingVertical: 10,
  },
  scrubberTrack: {
    height: 3,
    borderRadius: 1.5,
    backgroundColor: 'rgba(255,255,255,0.16)',
    position: 'relative',
  },
  scrubberFill: {
    height: 3,
    borderRadius: 1.5,
    backgroundColor: Colors.accentWhite,
  },
  scrubberThumb: {
    position: 'absolute',
    top: -4.5,
    marginLeft: -6,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.accentWhite,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  speedPill: {
    width: 40,
    height: 32,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  secTransportBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stemStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  stemChip: {
    height: 30,
    paddingHorizontal: 11,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: HairlineWidth,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stemChipActive: {
    backgroundColor: Colors.accentWhite,
    borderColor: Colors.accentWhite,
  },
  stemChipText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  stemChipTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.background,
  },
  searchFilterWrap: {
    marginHorizontal: Spacing.lg,
    height: 40,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchFilterInput: {
    flex: 1,
    fontFamily: Fonts.bodyRegular,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  virtualRowShell: {
    marginHorizontal: Spacing.lg,
    backgroundColor: Colors.surface,
    borderLeftWidth: HairlineWidth,
    borderRightWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  virtualRowFirst: {
    borderTopWidth: HairlineWidth,
    borderTopLeftRadius: Radii.lg,
    borderTopRightRadius: Radii.lg,
    overflow: 'hidden',
  },
  virtualRowLast: {
    borderBottomWidth: HairlineWidth,
    borderBottomLeftRadius: Radii.lg,
    borderBottomRightRadius: Radii.lg,
    overflow: 'hidden',
  },
});
