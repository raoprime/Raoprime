import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { BrandAssets, CURATED_SHORTS_FALLBACK, CURATED_YT_MUSIC_FALLBACK } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { AppStorage } from '../services/storage';
import { Colors, Fonts, HairlineWidth, Radii, Spacing, WebInputReset } from '../theme';
import type { YouTubeMusicAlbum } from '../types/raoprime';
import {
  formatDurationSeconds,
  formatHighlightedPlays,
  formatHighlightedViews,
  getMusicCatalogFromFeed,
  searchMediaCatalog,
  splitYoutubeFeed,
} from '../utils/message-helpers';
import { AlbumDetailModal } from './album-detail-modal';
import { StudioImage } from './studio-image';
import { HairlineDivider, ModalSafeContainer, TactilePressable } from './ui-primitives';

const SEARCH_TABS = [
  { key: 'all', label: 'All' },
  { key: 'music', label: 'Songs' },
  { key: 'albums', label: 'Albums' },
  { key: 'videos', label: 'Videos' },
  { key: 'shorts', label: 'Shorts' },
] as const;

type SearchTabKey = (typeof SEARCH_TABS)[number]['key'];
const FALLBACK_SUGGESTIONS = ['Raoprime', 'Acoustic', 'Shorts', 'Lofi'];

/**
 * Clean Search Overlay with bare Feather glyphs, clean suggestion tags, and
 * unobstructed portrait artwork (captions rendered cleanly below thumbnails).
 */
export function SearchModal() {
  const {
    isSearchOpen,
    setSearchOpen,
    youtubeFeed,
    setActiveWatchVideo,
    setActiveShortIndex,
    setActiveTab,
  } = useApp();
  const { tracks, selectTrack, playMusicTrack } = useAudioStudio();

  const [query, setQuery] = useState('');
  const [filterTab, setFilterTab] = useState<SearchTabKey>('all');
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [selectedAlbum, setSelectedAlbum] = useState<YouTubeMusicAlbum | null>(null);

  useEffect(() => {
    if (isSearchOpen) {
      AppStorage.loadRecentSearches().then(setRecentSearches);
    }
  }, [isSearchOpen]);

  const recordSearchTerm = (term?: string) => {
    const clean = (term ?? query).trim();
    if (!clean || clean.length < 2) return;
    AppStorage.addRecentSearch(clean).then(setRecentSearches);
  };

  const { videos, shorts, musicSongs, musicAlbums } = useMemo(() => {
    const split = splitYoutubeFeed(youtubeFeed);
    const catalog = getMusicCatalogFromFeed(youtubeFeed);
    return {
      videos: split.videos,
      shorts: split.shorts.length ? split.shorts : CURATED_SHORTS_FALLBACK,
      musicSongs: catalog.musicSongs.length ? catalog.musicSongs : CURATED_YT_MUSIC_FALLBACK,
      musicAlbums: catalog.musicAlbums,
    };
  }, [youtubeFeed]);

  const dynamicSuggestions = useMemo(() => {
    const picks: string[] = [];
    for (const s of musicSongs.slice(0, 6)) {
      const part = (s.title || '').split('|')[0]?.trim();
      if (part && part.length >= 3 && part.length <= 24 && !picks.includes(part)) {
        picks.push(part);
      }
      if (picks.length >= 4) break;
    }
    for (const fb of FALLBACK_SUGGESTIONS) {
      if (picks.length < 6 && !picks.includes(fb)) picks.push(fb);
    }
    return picks;
  }, [musicSongs]);

  const matchingMusic = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return musicSongs.slice(0, 4);
    return musicSongs.filter(
      (s) => s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q),
    );
  }, [musicSongs, query]);

  const matchingAlbums = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return musicAlbums.slice(0, 4);
    return musicAlbums.filter(
      (a) => a.title.toLowerCase().includes(q) || a.artist.toLowerCase().includes(q),
    );
  }, [musicAlbums, query]);

  const results = useMemo(
    () => searchMediaCatalog(query, videos, shorts, tracks),
    [query, videos, shorts, tracks],
  );

  const showSongs = (filterTab === 'all' || filterTab === 'music') && matchingMusic.length > 0;
  const showAlbums = (filterTab === 'all' || filterTab === 'albums') && matchingAlbums.length > 0;
  const showTracks = filterTab === 'all' && results.tracks.length > 0;
  const showShorts = (filterTab === 'all' || filterTab === 'shorts') && results.shorts.length > 0;
  const showVideos = (filterTab === 'all' || filterTab === 'videos') && results.videos.length > 0;
  const hasResults = showSongs || showAlbums || showTracks || showShorts || showVideos;

  return (
    <Modal
      visible={isSearchOpen}
      animationType="fade"
      transparent={false}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => setSearchOpen(false)}
    >
      <ModalSafeContainer style={styles.root}>
        <View style={styles.topBar}>
          <Pressable
            onPress={() => setSearchOpen(false)}
            style={styles.backBtn}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close search"
          >
            <Feather name="arrow-left" size={20} color={Colors.textPrimary} />
          </Pressable>

          <View style={styles.inputBox}>
            <Feather name="search" size={16} color={Colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search music, videos, or shorts"
              placeholderTextColor={Colors.textMuted}
              autoFocus
              returnKeyType="search"
              onSubmitEditing={() => recordSearchTerm()}
              style={styles.input}
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <Feather name="x" size={16} color={Colors.textSecondary} />
              </Pressable>
            ) : null}
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollBody}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Category Filter Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {SEARCH_TABS.map((tab) => {
              const active = filterTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setFilterTab(tab.key)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && { color: Colors.textInverse }]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Recent Searches Row */}
          {!query.trim() && recentSearches.length > 0 ? (
            <View style={{ gap: 8 }}>
              <View style={styles.recentHeader}>
                <Text style={styles.recentHeading}>Recent</Text>
                <Pressable
                  onPress={() => {
                    AppStorage.clearRecentSearches();
                    setRecentSearches([]);
                  }}
                  hitSlop={8}
                >
                  <Text style={styles.recentClear}>Clear</Text>
                </Pressable>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {recentSearches.map((term) => (
                  <Pressable
                    key={`rec-${term}`}
                    onPress={() => setQuery(term)}
                    style={styles.chip}
                  >
                    <Text style={styles.chipText}>{term}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* Dynamic Trending Suggestions */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {dynamicSuggestions.map((s) => (
              <Pressable
                key={s}
                onPress={() => {
                  setQuery(s);
                  recordSearchTerm(s);
                }}
                style={[styles.chip, query === s && styles.chipActive]}
              >
                <Text style={[styles.chipText, query === s && { color: Colors.textInverse }]}>
                  {s}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {!hasResults ? (
            <View style={styles.emptyWrap}>
              <Feather name="search" size={28} color={Colors.textMuted} />
              <Text style={styles.emptyTitle}>No matches for &quot;{query}&quot;</Text>
              <Text style={styles.emptySub}>
                Try searching Amit Saini, Shorts, Lofi, or ask the Producer Desk.
              </Text>
              <Pressable
                onPress={() => {
                  setSearchOpen(false);
                  setActiveTab('chat');
                }}
                style={styles.chatCta}
              >
                <Text style={styles.chatCtaText}>Message Producer Desk</Text>
              </Pressable>
            </View>
          ) : null}

          {showSongs ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>YouTube Music</Text>
              {matchingMusic.slice(0, filterTab === 'music' ? 25 : 6).map((song, idx, arr) => {
                const playsStr = formatHighlightedPlays(song.plays, song.showPlays);
                return (
                  <View key={song.id}>
                    <TactilePressable
                      scaleTo={0.985}
                      onPress={() => {
                        recordSearchTerm();
                        setSearchOpen(false);
                        playMusicTrack(song, musicSongs, true);
                      }}
                      style={styles.rowItem}
                    >
                      <View style={styles.squareThumbWrap}>
                        <StudioImage
                          source={{ uri: song.thumbnail }}
                          fallbackSource={{ uri: `https://i.ytimg.com/vi/${song.id}/hqdefault.jpg` }}
                          style={styles.squareThumb}
                          contentFit="cover"
                        />
                      </View>
                      <View style={styles.rowMeta}>
                        <Text style={styles.rowTitle} numberOfLines={1}>
                          {song.title}
                        </Text>
                        <Text style={styles.rowSub} numberOfLines={1}>
                          {song.artist}{playsStr ? ` · ${playsStr}` : ''}
                        </Text>
                      </View>
                      <Feather name="play" size={16} color={Colors.textSecondary} />
                    </TactilePressable>
                    {idx < arr.length - 1 ? <HairlineDivider style={{ marginTop: 10 }} /> : null}
                  </View>
                );
              })}
            </View>
          ) : null}

          {showAlbums ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Albums & Singles</Text>
              {matchingAlbums.map((alb, idx) => (
                <View key={alb.browseId}>
                  <TactilePressable
                    scaleTo={0.985}
                    onPress={() => {
                      recordSearchTerm();
                      setSelectedAlbum(alb);
                    }}
                    style={styles.rowItem}
                  >
                    <View style={styles.squareThumbWrap}>
                      <StudioImage
                        source={{ uri: alb.thumbnail }}
                        fallbackSource={
                          alb.tracks?.[0]?.id
                            ? { uri: `https://i.ytimg.com/vi/${alb.tracks[0].id}/hqdefault.jpg` }
                            : BrandAssets.logo
                        }
                        style={styles.squareThumb}
                        contentFit="cover"
                      />
                    </View>
                    <View style={styles.rowMeta}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {alb.title}
                      </Text>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {alb.artist} · {alb.trackCount} tracks
                      </Text>
                    </View>
                    <Feather name="disc" size={16} color={Colors.textSecondary} />
                  </TactilePressable>
                  {idx < matchingAlbums.length - 1 ? <HairlineDivider style={{ marginTop: 10 }} /> : null}
                </View>
              ))}
            </View>
          ) : null}

          {showTracks ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Studio Mixes</Text>
              {results.tracks.map((track, idx) => {
                const trackIdx = tracks.findIndex((t) => t.slug === track.slug);
                const cover = BrandAssets.covers[track.slug] || BrandAssets.logo;
                return (
                  <View key={track.slug}>
                    <TactilePressable
                      scaleTo={0.985}
                      onPress={() => {
                        setSearchOpen(false);
                        selectTrack(Math.max(0, trackIdx), true);
                        setActiveTab('music');
                      }}
                      style={styles.rowItem}
                    >
                      <View style={styles.squareThumbWrap}>
                        <StudioImage source={cover} style={styles.squareThumb} />
                      </View>
                      <View style={styles.rowMeta}>
                        <Text style={styles.rowTitle} numberOfLines={1}>
                          {track.title}
                        </Text>
                        <Text style={styles.rowSub} numberOfLines={1}>
                          {track.genre} · {formatDurationSeconds(track.durationSec)}
                        </Text>
                      </View>
                      <Feather name="play" size={16} color={Colors.textSecondary} />
                    </TactilePressable>
                    {idx < results.tracks.length - 1 ? <HairlineDivider style={{ marginTop: 10 }} /> : null}
                  </View>
                );
              })}
            </View>
          ) : null}

          {showShorts ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Shorts</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.shortsRow}
              >
                {results.shorts.map((shortItem) => {
                  const fullIdx = shorts.findIndex((x) => x.id === shortItem.id);
                  return (
                    <TactilePressable
                      key={shortItem.id}
                      onPress={() => {
                        setSearchOpen(false);
                        setActiveShortIndex(Math.max(0, fullIdx));
                      }}
                      style={styles.shortCardOuter}
                    >
                      <View style={styles.shortPosterFrame}>
                        <StudioImage
                          source={{ uri: shortItem.thumbnail }}
                          style={styles.shortImg}
                          contentFit="cover"
                        />
                      </View>
                      <Text style={styles.shortTitle} numberOfLines={2}>
                        {shortItem.title}
                      </Text>
                    </TactilePressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {showVideos ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Videos</Text>
              {results.videos.map((vid, idx) => (
                <View key={vid.id}>
                  <TactilePressable
                    scaleTo={0.985}
                    onPress={() => {
                      setSearchOpen(false);
                      setActiveWatchVideo(vid);
                    }}
                    style={styles.videoRow}
                  >
                    <View style={styles.videoThumbWrap}>
                      <StudioImage
                        source={{ uri: vid.thumbnail }}
                        fallbackSource={{ uri: `https://i.ytimg.com/vi/${vid.id}/mqdefault.jpg` }}
                        style={styles.videoThumb}
                        contentFit="cover"
                      />
                    </View>
                    <View style={styles.rowMeta}>
                      <Text style={styles.rowTitle} numberOfLines={2}>
                        {vid.title}
                      </Text>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {(() => {
                          const vis = formatHighlightedViews(vid.views, vid.showViews);
                          return vis ? `Raoprime · ${vis}` : 'Raoprime';
                        })()}
                      </Text>
                    </View>
                  </TactilePressable>
                  {idx < results.videos.length - 1 ? <HairlineDivider style={{ marginTop: 12 }} /> : null}
                </View>
              ))}
            </View>
          ) : null}
        </ScrollView>
        <AlbumDetailModal
          album={selectedAlbum}
          fallbackSongs={musicSongs}
          onClose={() => setSelectedAlbum(null)}
        />
      </ModalSafeContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: Colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputBox: {
    flex: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.pill,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14.5,
    color: Colors.textPrimary,
    ...WebInputReset,
  },
  scrollBody: {
    padding: Spacing.lg,
    gap: Spacing.xl,
  },
  chipRow: {
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceElevated,
  },
  chipActive: {
    backgroundColor: Colors.accentWhite,
  },
  chipText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  section: {
    gap: Spacing.md,
  },
  sectionLabel: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 15.5,
    color: Colors.textPrimary,
  },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  squareThumbWrap: {
    width: 46,
    height: 46,
    borderRadius: 8,
    overflow: 'hidden',
  },
  squareThumb: {
    width: 46,
    height: 46,
  },
  rowMeta: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  rowSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  shortsRow: {
    gap: 10,
  },
  shortCardOuter: {
    width: 112,
    gap: 6,
  },
  shortPosterFrame: {
    width: 112,
    height: 176,
    borderRadius: Radii.sm,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  shortImg: {
    width: '100%',
    height: '100%',
  },
  shortTitle: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    lineHeight: 16,
    color: Colors.textPrimary,
  },
  videoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  videoThumbWrap: {
    width: 128,
    height: 72,
    borderRadius: Radii.sm,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  videoThumb: {
    width: '100%',
    height: '100%',
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  emptyTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  emptySub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    maxWidth: 260,
  },
  chatCta: {
    marginTop: 8,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: Radii.md,
  },
  chatCtaText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recentHeading: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  recentClear: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textMuted,
  },
});
