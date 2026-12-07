import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import {
  BrandAssets,
  CURATED_SHORTS_FALLBACK,
  CURATED_YT_MUSIC_FALLBACK,
  STUDIO_HIGHLIGHTS,
} from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { Colors, Fonts, HairlineWidth, Radii, Spacing } from '../theme';
import type { YouTubeMusicAlbum, YouTubeMusicSong, YouTubeVideoItem } from '../types/raoprime';
import {
  formatDurationSeconds,
  formatHighlightedPlays,
  formatHighlightedViews,
  getMusicCatalogFromFeed,
  splitYoutubeFeed,
} from '../utils/message-helpers';
import { AlbumDetailModal } from '../components/album-detail-modal';
import { SongActionSheet } from '../components/song-action-sheet';
import { StudioImage } from '../components/studio-image';
import {
  AnimatedWaveform,
  FeedShimmerSkeleton,
  HairlineDivider,
  ModalSafeContainer,
  TactilePressable,
} from '../components/ui-primitives';

const VIDEO_FILTERS = ['All', 'Music', 'Shorts', 'Videos'] as const;
type HomeFilter = (typeof VIDEO_FILTERS)[number];

/**
 * Editorial Home discovery stream:
 * Clean underline category tabs -> Unobstructed Studio Stems artwork ->
 * Clean portrait Shorts (titles strictly below posters, zero text-over-text) ->
 * Hairline-divided Studio Video feed.
 */
export function HomeScreen() {
  const {
    youtubeFeed,
    youtubeLoading,
    youtubeError,
    refreshYoutube,
    setActiveTab,
    setActiveWatchVideo,
    setActiveShortIndex,
    setActiveStoryIndex,
    showToast,
  } = useApp();
  const {
    tracks,
    currentTrackIndex,
    currentMusicSong,
    playerMode,
    isPlaying,
    selectTrack,
    playMusicTrack,
    setFullPlayerOpen,
  } = useAudioStudio();

  const [filter, setFilter] = useState<HomeFilter>('All');
  const [musicTier, setMusicTier] = useState<'all' | 'mostPlayed' | 'albums'>('all');
  const [shortsTier, setShortsTier] = useState<'all' | 'mostViewed' | 'latest'>('all');
  const [videoTier, setVideoTier] = useState<'all' | 'mostViewed' | 'latest'>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [menuVideo, setMenuVideo] = useState<YouTubeVideoItem | null>(null);
  const [selectedAlbum, setSelectedAlbum] = useState<YouTubeMusicAlbum | null>(null);
  const [menuSong, setMenuSong] = useState<YouTubeMusicSong | null>(null);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshYoutube();
    setRefreshing(false);
  };

  const { videos, shorts, videosMostViewed, videosLatest, shortsMostViewed, shortsLatest, musicSongs, musicMostPlayed, musicAlbums } = useMemo(() => {
    const split = splitYoutubeFeed(youtubeFeed);
    const allShorts =
      split.shorts.length > 0
        ? split.shorts
        : [...CURATED_SHORTS_FALLBACK].sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
    const ytm = getMusicCatalogFromFeed(youtubeFeed);
    const allSongs = ytm.musicSongs.length > 0 ? ytm.musicSongs : CURATED_YT_MUSIC_FALLBACK;
    const topSongs = ytm.musicMostPlayed.length > 0
      ? ytm.musicMostPlayed
      : allSongs.filter((s) => (s.plays ?? 0) >= 1000).sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0));
    return {
      videos: split.videos,
      shorts: allShorts,
      videosMostViewed: split.videosMostViewed,
      videosLatest: split.videosLatest,
      shortsMostViewed: split.shortsMostViewed.length > 0
        ? split.shortsMostViewed
        : allShorts.filter((s) => (s.views ?? 0) >= 1000),
      shortsLatest: split.shortsLatest,
      musicSongs: allSongs,
      musicMostPlayed: topSongs,
      musicAlbums: ytm.musicAlbums,
    };
  }, [youtubeFeed]);

  const displayedSongs = useMemo(() => {
    if (musicTier === 'mostPlayed') return musicMostPlayed;
    return musicSongs;
  }, [musicMostPlayed, musicSongs, musicTier]);

  const displayedShorts = useMemo(() => {
    if (shortsTier === 'mostViewed') return shortsMostViewed;
    if (shortsTier === 'latest') return shortsLatest.length > 0 ? shortsLatest : shorts;
    return shorts;
  }, [shorts, shortsLatest, shortsMostViewed, shortsTier]);

  const filteredVideos = useMemo(() => {
    let base = videos;
    if (videoTier === 'mostViewed') base = videosMostViewed;
    else if (videoTier === 'latest') base = videosLatest.length > 0 ? videosLatest : videos;
    return base;
  }, [videoTier, videos, videosLatest, videosMostViewed]);

  const showMusicCatalog = filter === 'All' || filter === 'Music';
  const showShortsShelf = filter === 'All' || filter === 'Shorts';
  const showVideosFeed = filter === 'All' || filter === 'Videos';
  const showQuickMixes = filter === 'Music';

  return (
    <View style={styles.root}>
      {/* Editorial Underline Category Strip (zero pill box clutter) */}
      <View style={styles.filterBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {VIDEO_FILTERS.map((f) => {
            const selected = filter === f;
            return (
              <Pressable
                key={f}
                onPress={() => setFilter(f)}
                style={styles.filterTab}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.filterText, selected && styles.filterTextActive]} numberOfLines={1}>
                  {f}
                </Text>
                {selected ? <View style={styles.filterUnderline} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.accentWhite}
          />
        }
      >
        {/* STUDIO STORY HIGHLIGHTS RINGS (Instagram-inspired clean circular rings) */}
        {filter === 'All' ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.storiesRow}
          >
            {STUDIO_HIGHLIGHTS.map((story, idx) => {
              const coverMap: Record<string, (typeof BrandAssets)['logo']> = {
                'raoprime-charter': BrandAssets.logo,
                'stems-vault': BrandAssets.covers['underground-frequency'],
                'voice-notes': BrandAssets.covers['midnight-ragas'],
                'studio-a': BrandAssets.studioHero,
              };
              const img = coverMap[story.id] || BrandAssets.logo;
              return (
                <TactilePressable
                  key={story.id}
                  scaleTo={0.94}
                  onPress={() => setActiveStoryIndex(idx)}
                  style={styles.storyRingTile}
                  accessibilityRole="button"
                  accessibilityLabel={`View studio highlight ${story.label}`}
                >
                  <LinearGradient
                    colors={['#E11D48', '#F59E0B', '#FB7185']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.storyRingGrad}
                  >
                    <View style={styles.storyRingGap}>
                      <StudioImage source={img} style={styles.storyRingImg} contentFit="cover" />
                    </View>
                  </LinearGradient>
                  <Text style={styles.storyRingLabel} numberOfLines={1}>
                    {story.label}
                  </Text>
                </TactilePressable>
              );
            })}
          </ScrollView>
        ) : null}

        {/* OFFICIAL YOUTUBE MUSIC CATALOG ON TOP (@raoprime YouTube Music — Audio-Only Player) */}
        {showMusicCatalog ? (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionHeading}>YouTube Music</Text>
              <TactilePressable
                onPress={() => setActiveTab('music')}
                style={styles.sectionAction}
                accessibilityRole="button"
                accessibilityLabel="Open Music tab"
              >
                <Text style={styles.sectionActionText}>See all</Text>
                <Feather name="chevron-right" size={14} color={Colors.textSecondary} />
              </TactilePressable>
            </View>

            {filter === 'Music' ? (
              <View style={styles.tierStrip}>
                {(['all', 'mostPlayed', 'albums'] as const).map((tier) => {
                  const active = musicTier === tier;
                  const label = tier === 'all' ? 'Songs' : tier === 'mostPlayed' ? 'Popular' : 'Albums';
                  return (
                    <Pressable
                      key={tier}
                      onPress={() => setMusicTier(tier)}
                      style={[styles.tierPill, active && styles.tierPillActive]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Text style={[styles.tierPillText, active && styles.tierPillTextActive]}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {musicTier === 'albums' && musicAlbums.length > 0 ? (
              <ScrollView
                horizontal
                decelerationRate="fast"
                snapToInterval={140}
                snapToAlignment="start"
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.mixesRow}
              >
                {musicAlbums.map((alb) => (
                  <TactilePressable
                    key={alb.browseId}
                    onPress={() => setSelectedAlbum(alb)}
                    style={styles.mixTile}
                    accessibilityRole="button"
                    accessibilityLabel={`Open album ${alb.title}`}
                  >
                    <View style={styles.mixArtWrap}>
                      <StudioImage
                        source={{ uri: alb.thumbnail }}
                        fallbackSource={
                          alb.tracks?.[0]?.id
                            ? { uri: `https://i.ytimg.com/vi/${alb.tracks[0].id}/hqdefault.jpg` }
                            : BrandAssets.logo
                        }
                        style={styles.mixArt}
                        contentFit="cover"
                      />
                      <View style={styles.ytmPlayBadge}>
                        <Feather name="disc" size={9} color={Colors.accentWhite} />
                        <Text style={styles.ytmPlayBadgeText}>{alb.trackCount} tracks</Text>
                      </View>
                    </View>
                    <Text style={styles.mixTitle} numberOfLines={1}>
                      {alb.title}
                    </Text>
                    <Text style={styles.mixSub} numberOfLines={1}>
                      {alb.artist}
                    </Text>
                  </TactilePressable>
                ))}
              </ScrollView>
            ) : (
              <ScrollView
                horizontal
                decelerationRate="fast"
                snapToInterval={140}
                snapToAlignment="start"
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.mixesRow}
              >
                {displayedSongs.slice(0, 14).map((song) => {
                  const playsText = formatHighlightedPlays(song.plays, song.showPlays);
                  const isCurrentMusic = playerMode === 'music' && currentMusicSong?.id === song.id;
                  return (
                    <TactilePressable
                      key={song.id}
                      onPress={() => {
                        if (isCurrentMusic) {
                          setFullPlayerOpen(true);
                        } else {
                          playMusicTrack(song, displayedSongs, true);
                        }
                      }}
                      onLongPress={() => setMenuSong(song)}
                      style={styles.mixTile}
                      accessibilityRole="button"
                      accessibilityLabel={`Listen to ${song.title}`}
                    >
                      <View style={styles.mixArtWrap}>
                        <StudioImage
                          source={{ uri: song.thumbnail }}
                          fallbackSource={{ uri: `https://i.ytimg.com/vi/${song.id}/hqdefault.jpg` }}
                          style={styles.mixArt}
                          contentFit="cover"
                        />
                        {isCurrentMusic && isPlaying ? (
                          <View style={styles.liveArtPill}>
                            <AnimatedWaveform playing color={Colors.accentWhite} maxHeight={11} />
                          </View>
                        ) : null}
                        {playsText ? (
                          <View style={styles.ytmPlayBadge}>
                            <Feather name="music" size={9} color={Colors.accentWhite} />
                            <Text style={styles.ytmPlayBadgeText}>
                              {playsText.replace(' plays', '')}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={[styles.mixTitle, isCurrentMusic && { color: Colors.accentBlue }]} numberOfLines={1}>
                        {song.title}
                      </Text>
                      <Text style={styles.mixSub} numberOfLines={1}>
                        {song.artist}{song.duration ? ` · ${song.duration}` : ''}
                      </Text>
                    </TactilePressable>
                  );
                })}
              </ScrollView>
            )}
          </View>
        ) : null}

        {showMusicCatalog && showShortsShelf ? <HairlineDivider insetHorizontal={Spacing.lg} /> : null}

        {/* Clean Portrait Shorts Rail (YouTube Shorts icon header + tight snap physics) */}
        {showShortsShelf && shorts.length > 0 ? (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <View style={styles.shortsHeadCluster}>
                <View style={styles.shortsIconBadge}>
                  <Feather name="zap" size={12} color={Colors.accentWhite} />
                </View>
                <Text style={styles.sectionHeading}>Shorts</Text>
              </View>
              <TactilePressable
                onPress={() => setActiveShortIndex(0)}
                style={styles.sectionAction}
                accessibilityRole="button"
                accessibilityLabel="Watch Shorts reel"
              >
                <Text style={styles.sectionActionText}>Watch reel</Text>
                <Feather name="chevron-right" size={14} color={Colors.textSecondary} />
              </TactilePressable>
            </View>

            {filter === 'Shorts' ? (
              <View style={styles.tierStrip}>
                {(['all', 'mostViewed', 'latest'] as const).map((tier) => {
                  const active = shortsTier === tier;
                  const label = tier === 'all' ? 'All' : tier === 'mostViewed' ? 'Popular' : 'Latest';
                  return (
                    <Pressable
                      key={tier}
                      onPress={() => setShortsTier(tier)}
                      style={[styles.tierPill, active && styles.tierPillActive]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Text style={[styles.tierPillText, active && styles.tierPillTextActive]}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            <ScrollView
              horizontal
              decelerationRate="fast"
              snapToInterval={148}
              snapToAlignment="start"
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.mixesRow}
            >
              {(filter === 'Shorts' ? displayedShorts : displayedShorts.slice(0, 14)).map((shortItem) => {
                const reelIdx = Math.max(0, shorts.findIndex((s) => s.id === shortItem.id));
                const shortViews = formatHighlightedViews(shortItem.views, shortItem.showViews);
                return (
                  <TactilePressable
                    key={shortItem.id}
                    onPress={() => setActiveShortIndex(reelIdx)}
                    style={styles.shortCardOuter}
                    accessibilityRole="button"
                    accessibilityLabel={`Watch short ${shortItem.title}`}
                  >
                    <View style={styles.shortPosterFrame}>
                      <StudioImage
                        source={{ uri: shortItem.thumbnail }}
                        fallbackSource={{ uri: `https://i.ytimg.com/vi/${shortItem.id}/hqdefault.jpg` }}
                        style={styles.shortThumb}
                        contentFit="cover"
                      />
                      {shortViews ? (
                        <View style={styles.shortViewsBadge}>
                          <Feather name="play" size={9} color={Colors.accentWhite} />
                          <Text style={styles.shortViewsText}>
                            {shortViews.replace(' views', '')}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.shortCaption} numberOfLines={2}>
                      {shortItem.title}
                    </Text>
                  </TactilePressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {showShortsShelf && showVideosFeed ? (
          <HairlineDivider insetHorizontal={Spacing.lg} />
        ) : null}

        {/* Feed Offline Fallback */}
        {youtubeError && videos.length === 0 ? (
          <View style={styles.errorBanner}>
            <Feather name="wifi-off" size={16} color={Colors.textSecondary} />
            <Text style={styles.errorSub}>Feed offline — pull down or retry</Text>
            <Pressable onPress={() => refreshYoutube()} hitSlop={8}>
              <Text style={styles.retryLinkText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Editorial Studio Releases / 16:9 Videos Feed */}
        {showVideosFeed ? (
          <View style={styles.videoFeedBlock}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionHeading}>Videos</Text>
              <Text style={styles.sectionMetaText}>{filteredVideos.length} videos</Text>
            </View>

            {filter === 'Videos' ? (
              <View style={styles.tierStrip}>
                {(['all', 'mostViewed', 'latest'] as const).map((tier) => {
                  const active = videoTier === tier;
                  const label = tier === 'all' ? 'All' : tier === 'mostViewed' ? 'Popular' : 'Latest';
                  return (
                    <Pressable
                      key={tier}
                      onPress={() => setVideoTier(tier)}
                      style={[styles.tierPill, active && styles.tierPillActive]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Text style={[styles.tierPillText, active && styles.tierPillTextActive]}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {youtubeLoading && filteredVideos.length === 0 ? (
              <FeedShimmerSkeleton count={2} />
            ) : filteredVideos.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>No sessions under {filter} right now</Text>
                <Pressable onPress={() => setFilter('All')} style={styles.resetFilterBtn}>
                  <Text style={styles.resetFilterText}>Show all releases</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.videoList}>
                {filteredVideos.map((vid, idx) => (
                  <View key={vid.id}>
                    <TactilePressable
                      scaleTo={0.99}
                      onPress={() => setActiveWatchVideo(vid)}
                      style={styles.videoRowCard}
                      accessibilityRole="button"
                      accessibilityLabel={`Watch video ${vid.title}`}
                    >
                      <View style={styles.videoThumbWrap}>
                        <StudioImage
                          source={{ uri: vid.thumbnail }}
                          fallbackSource={{ uri: `https://i.ytimg.com/vi/${vid.id}/mqdefault.jpg` }}
                          style={styles.videoThumb}
                          contentFit="cover"
                        />
                        {vid.duration ? (
                          <View style={styles.durationBadge}>
                            <Text style={styles.durationText}>{vid.duration}</Text>
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.videoMetaRow}>
                        <View style={styles.ytChanAvatarWrap}>
                          <StudioImage source={BrandAssets.logo} style={styles.ytChanAvatar} contentFit="cover" />
                        </View>
                        <View style={styles.videoMetaCol}>
                          <Text style={styles.videoTitle} numberOfLines={2}>
                            {vid.title}
                          </Text>
                          <View style={styles.videoStatsRow}>
                            <Text style={styles.videoStats} numberOfLines={1}>
                              Raoprime
                            </Text>
                            {(() => {
                              const visViews = formatHighlightedViews(vid.views, vid.showViews);
                              if (!visViews) return null;
                              return (
                                <View style={styles.videoViewsInline}>
                                  <Feather name="play" size={9.5} color={Colors.textSecondary} />
                                  <Text style={styles.videoStats}>
                                    {visViews.replace(/\s*views?/i, '')}
                                  </Text>
                                </View>
                              );
                            })()}
                            <Text style={[styles.videoStats, { marginLeft: 8 }]} numberOfLines={1}>
                              {vid.published || 'Recent'}
                            </Text>
                          </View>
                        </View>
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            setMenuVideo(vid);
                          }}
                          style={styles.moreBtn}
                          hitSlop={10}
                          accessibilityRole="button"
                          accessibilityLabel={`Options for ${vid.title}`}
                        >
                          <Feather name="more-horizontal" size={18} color={Colors.textSecondary} />
                        </Pressable>
                      </View>
                    </TactilePressable>
                  </View>
                ))}
              </View>
            )}
          </View>
        ) : null}

        {showVideosFeed && showQuickMixes ? <HairlineDivider insetHorizontal={Spacing.lg} /> : null}

        {/* INTERACTIVE STUDIO MIXES AT THE BOTTOM */}
        {showQuickMixes ? (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.sectionHeading}>Studio Mixes</Text>
                <Text style={styles.sectionMetaText}>
                  Interactive songs with custom vocals & beat sliders
                </Text>
              </View>
              <TactilePressable
                onPress={() => setActiveTab('music')}
                style={styles.sectionAction}
                accessibilityRole="button"
                accessibilityLabel="Open Music mixer"
              >
                <Text style={styles.sectionActionText}>Open Music</Text>
                <Feather name="chevron-right" size={14} color={Colors.textSecondary} />
              </TactilePressable>
            </View>

            <ScrollView
              horizontal
              decelerationRate="fast"
              snapToInterval={140}
              snapToAlignment="start"
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.mixesRow}
            >
              {tracks.map((track, idx) => {
                const isCurrent = playerMode === 'stems' && idx === currentTrackIndex;
                const playingThis = isCurrent && isPlaying;
                const cover = BrandAssets.covers[track.slug] || BrandAssets.logo;
                return (
                  <TactilePressable
                    key={track.slug}
                    onPress={() => {
                      if (isCurrent) {
                        setFullPlayerOpen(true);
                      } else {
                        selectTrack(idx, true);
                      }
                    }}
                    onLongPress={() => setFullPlayerOpen(true)}
                    style={styles.mixTile}
                    accessibilityRole="button"
                    accessibilityLabel={`Play ${track.title}`}
                  >
                    <View style={styles.mixArtWrap}>
                      <StudioImage source={cover} style={styles.mixArt} contentFit="cover" />
                      {playingThis ? (
                        <View style={styles.liveArtPill}>
                          <AnimatedWaveform playing color={Colors.accentWhite} maxHeight={11} />
                        </View>
                      ) : null}
                    </View>
                    <Text
                      style={[styles.mixTitle, isCurrent && { color: Colors.accentBlue }]}
                      numberOfLines={1}
                    >
                      {track.title}
                    </Text>
                    <Text style={styles.mixSub} numberOfLines={1}>
                      {track.genre} · {formatDurationSeconds(track.durationSec)}
                    </Text>
                  </TactilePressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}
      </ScrollView>

      {/* Clean Hairline Action Sheet */}
      <Modal
        visible={Boolean(menuVideo)}
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        animationType="fade"
        onRequestClose={() => setMenuVideo(null)}
      >
        <ModalSafeContainer style={styles.menuBackdrop} ignoreTop>
          <Pressable style={styles.menuBackdropHit} onPress={() => setMenuVideo(null)}>
            <Pressable style={styles.menuSheet} onPress={(e) => e.stopPropagation()}>
              <View style={styles.sheetGrabber} />
              {menuVideo ? (
                <>
                  <Text style={styles.menuTitle} numberOfLines={1}>
                    {menuVideo.title}
                  </Text>
                  <HairlineDivider />

                  <Pressable
                    onPress={() => {
                      const v = menuVideo;
                      setMenuVideo(null);
                      setActiveWatchVideo(v);
                    }}
                    style={styles.menuRow}
                  >
                    <Feather name="play" size={18} color={Colors.textPrimary} />
                    <Text style={styles.menuRowText}>Play inside Raoprime</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      setMenuVideo(null);
                      setActiveTab('chat');
                    }}
                    style={styles.menuRow}
                  >
                    <Feather name="message-circle" size={18} color={Colors.textPrimary} />
                    <Text style={styles.menuRowText}>Discuss with Producer Desk</Text>
                  </Pressable>

                  <Pressable
                    onPress={async () => {
                      await Clipboard.setStringAsync(`raoprime://video/${menuVideo.id}`);
                      setMenuVideo(null);
                      showToast('Copied Raoprime video link');
                    }}
                    style={styles.menuRow}
                  >
                    <Feather name="share-2" size={18} color={Colors.textPrimary} />
                    <Text style={styles.menuRowText}>Copy Share Link</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      const id = menuVideo.id;
                      setMenuVideo(null);
                      WebBrowser.openBrowserAsync(`https://www.youtube.com/watch?v=${id}`).catch(
                        () => {},
                      );
                    }}
                    style={styles.menuRow}
                  >
                    <Feather name="external-link" size={18} color={Colors.textSecondary} />
                    <Text style={[styles.menuRowText, { color: Colors.textSecondary }]}>
                      Open on YouTube
                    </Text>
                  </Pressable>
                </>
              ) : null}
            </Pressable>
          </Pressable>
        </ModalSafeContainer>
      </Modal>

      <AlbumDetailModal
        album={selectedAlbum}
        fallbackSongs={musicSongs}
        onClose={() => setSelectedAlbum(null)}
      />
      <SongActionSheet song={menuSong} onClose={() => setMenuSong(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  filterBarWrap: {
    backgroundColor: Colors.background,
  },
  storiesRow: {
    paddingHorizontal: Spacing.lg,
    gap: 14,
    paddingTop: 4,
    paddingBottom: 4,
  },
  storyRingTile: {
    width: 66,
    alignItems: 'center',
    gap: 5,
  },
  storyRingGrad: {
    width: 62,
    height: 62,
    borderRadius: 31,
    padding: 2.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyRingGap: {
    width: 57,
    height: 57,
    borderRadius: 28.5,
    padding: 2,
    backgroundColor: Colors.background,
    overflow: 'hidden',
  },
  storyRingImg: {
    width: '100%',
    height: '100%',
    borderRadius: 27,
  },
  storyRingLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  filterRow: {
    paddingHorizontal: Spacing.lg,
    gap: 22,
  },
  filterTab: {
    paddingVertical: 11,
    position: 'relative',
    alignItems: 'center',
  },
  filterText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13.5,
    color: Colors.textMuted,
  },
  filterTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textPrimary,
  },
  filterUnderline: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    borderRadius: 1,
    backgroundColor: Colors.accentWhite,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  sectionBlock: {
    gap: Spacing.md,
  },
  shortsHeadCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  shortsIconBadge: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: Colors.ytRed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeader: {
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tierStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    gap: 8,
  },
  tierPill: {
    height: 30,
    paddingHorizontal: 13,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tierPillActive: {
    backgroundColor: Colors.accentWhite,
  },
  tierPillText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  tierPillTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.background,
  },
  sectionHeading: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16.5,
    color: Colors.textPrimary,
    letterSpacing: -0.25,
  },
  sectionAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 2,
  },
  sectionActionText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  sectionMetaText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  mixesRow: {
    paddingHorizontal: Spacing.lg,
    gap: 12,
  },
  mixTile: {
    width: 128,
    gap: 6,
  },
  mixArtWrap: {
    width: 128,
    height: 128,
    borderRadius: Radii.md,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    position: 'relative',
  },
  mixArt: {
    width: '100%',
    height: '100%',
  },
  liveArtPill: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(8, 8, 10, 0.78)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  mixTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  ytmPlayBadge: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(10, 10, 14, 0.80)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  ytmPlayBadgeText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10.5,
    color: Colors.accentWhite,
    fontVariant: ['tabular-nums'],
  },
  mixSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  shortsRow: {
    paddingHorizontal: Spacing.lg,
    gap: 12,
  },
  shortCardOuter: {
    width: 136,
    gap: 7,
  },
  shortPosterFrame: {
    width: 136,
    height: 218,
    borderRadius: Radii.md,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    position: 'relative',
  },
  shortThumb: {
    width: '100%',
    height: '100%',
  },
  shortViewsBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(8, 8, 10, 0.76)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
  },
  shortViewsText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 10.5,
    color: Colors.accentWhite,
    fontVariant: ['tabular-nums'],
  },
  shortCaption: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    lineHeight: 16.5,
    color: Colors.textPrimary,
  },
  errorBanner: {
    marginHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  errorSub: {
    flex: 1,
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  retryLinkText: {
    color: Colors.accentBlue,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
  },
  videoFeedBlock: {
    gap: Spacing.md,
  },
  skeletonList: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.lg,
  },
  skeletonCard: {
    gap: Spacing.sm,
  },
  skeletonThumb: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceElevated,
  },
  skeletonLineWide: {
    height: 14,
    width: '78%',
    borderRadius: 6,
    backgroundColor: Colors.surfaceElevated,
  },
  skeletonLineShort: {
    height: 12,
    width: '45%',
    borderRadius: 6,
    backgroundColor: Colors.surface,
  },
  emptyBox: {
    marginHorizontal: Spacing.lg,
    paddingVertical: Spacing.xxl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  emptyText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13.5,
    color: Colors.textSecondary,
  },
  resetFilterBtn: {
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  resetFilterText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  videoList: {
    gap: 22,
  },
  videoRowCard: {
    gap: 11,
  },
  videoThumbWrap: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: Colors.surfaceElevated,
    position: 'relative',
  },
  ytChanAvatarWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    marginTop: 2,
  },
  ytChanAvatar: {
    width: 38,
    height: 38,
  },
  videoThumb: {
    width: '100%',
    height: '100%',
  },
  durationBadge: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    backgroundColor: 'rgba(8, 8, 10, 0.84)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  popularBadge: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(20, 12, 14, 0.9)',
    borderWidth: HairlineWidth,
    borderColor: 'rgba(255, 107, 53, 0.55)',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 6,
  },
  popularBadgeText: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.accentWhite,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  durationText: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.accentWhite,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  videoMetaRow: {
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  videoMetaCol: {
    flex: 1,
    gap: 3,
  },
  videoTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 15.5,
    lineHeight: 21,
    color: Colors.textPrimary,
  },
  videoStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'nowrap',
  },
  videoViewsInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginLeft: 8,
  },
  videoStats: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  moreBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBackdrop: {
    backgroundColor: 'rgba(0,0,0,0.72)',
  },
  menuBackdropHit: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  menuSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    borderTopWidth: HairlineWidth,
    borderTopColor: Colors.hairlineStrong,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xl,
    gap: Spacing.xs,
  },
  sheetGrabber: {
    alignSelf: 'center',
    width: 34,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: Colors.hairlineStrong,
    marginBottom: Spacing.xs,
  },
  menuTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.textSecondary,
    paddingVertical: Spacing.xs,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 13,
  },
  menuRowText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 14.5,
    color: Colors.textPrimary,
  },
});
