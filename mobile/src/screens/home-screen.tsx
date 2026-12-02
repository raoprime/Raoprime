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
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import { BrandAssets, CURATED_SHORTS_FALLBACK, STUDIO_HIGHLIGHTS } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { Colors, Fonts, Radii, Spacing } from '../theme';
import type { YouTubeVideoItem } from '../types/raoprime';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatCompactViews, splitYoutubeFeed } from '../utils/message-helpers';
import { StudioImage } from '../components/studio-image';

const VIDEO_FILTERS = ['All', 'Videos', 'Shorts', 'Stems', 'Live'] as const;
type HomeFilter = (typeof VIDEO_FILTERS)[number];

/**
 * YouTube × Instagram mobile Home feed:
 * Story Highlight Rings -> Topic Filter Chips -> Studio Quick Mixes ->
 * 9:16 Portrait Shorts Carousel -> Edge-to-Edge 16:9 Studio Videos.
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
    isPlaying,
    selectTrack,
    togglePlayPause,
    setFullPlayerOpen,
  } = useAudioStudio();

  const [filter, setFilter] = useState<HomeFilter>('All');
  const [refreshing, setRefreshing] = useState(false);
  const [menuVideo, setMenuVideo] = useState<YouTubeVideoItem | null>(null);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshYoutube();
    setRefreshing(false);
  };

  const { videos, shorts } = useMemo(() => {
    const split = splitYoutubeFeed(youtubeFeed);
    return {
      videos: split.videos,
      shorts: split.shorts.length > 0 ? split.shorts : CURATED_SHORTS_FALLBACK,
    };
  }, [youtubeFeed]);

  const filteredVideos = useMemo(() => {
    if (filter === 'Live') {
      return videos.filter(
        (v) =>
          (v.tag ?? '').toLowerCase().includes('live') ||
          v.title.toLowerCase().includes('session') ||
          v.title.toLowerCase().includes('live'),
      );
    }
    return videos;
  }, [filter, videos]);

  const showQuickMixes = filter === 'All' || filter === 'Stems';
  const showShortsShelf = filter === 'All' || filter === 'Shorts';
  const showVideosFeed = filter === 'All' || filter === 'Videos' || filter === 'Live';

  const storyThumbs: Record<string, (typeof BrandAssets)['logo']> = {
    'raoprime-charter': BrandAssets.logo,
    'stems-vault': BrandAssets.covers['underground-frequency'],
    'voice-notes': BrandAssets.covers['midnight-ragas'],
    'studio-a': BrandAssets.studioHero,
  };

  return (
    <View style={styles.root}>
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
        {/* Instagram-Style Studio Story Rings */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.storiesRow}
        >
          {STUDIO_HIGHLIGHTS.map((story, idx) => (
            <Pressable
              key={story.id}
              onPress={() => {
                triggerSelectionHaptic();
                setActiveStoryIndex(idx);
              }}
              style={({ pressed }) => [styles.storyItem, pressed && { opacity: 0.78 }]}
              accessibilityRole="button"
              accessibilityLabel={`Open story ${story.label}`}
            >
              <View style={[styles.storyRing, { borderColor: story.ringColor }]}>
                <View style={styles.storyAvatarClip}>
                  <StudioImage
                    source={storyThumbs[story.id] || BrandAssets.logo}
                    style={styles.storyAvatar}
                  />
                </View>
              </View>
              <Text style={styles.storyLabel} numberOfLines={1}>
                {story.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* YouTube Topic Filter Chips */}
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
                onPress={() => {
                  triggerSelectionHaptic();
                  setFilter(f);
                }}
                style={[styles.filterChip, selected && styles.filterChipActive]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text
                  style={[styles.filterText, selected && { color: Colors.textInverse }]}
                  numberOfLines={1}
                >
                  {f}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Quick Mixes / 4-Stem Soundstage Horizontal Shelf */}
        {showQuickMixes ? (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleCluster}>
                <Ionicons name="musical-notes" size={18} color={Colors.accentBlue} />
                <Text style={styles.sectionHeading}>Studio Stems</Text>
              </View>
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  setActiveTab('music');
                }}
                style={styles.seeAllPill}
                accessibilityRole="button"
                accessibilityLabel="Listen to preview"
              >
                <Text style={styles.seeAllText}>Play &amp; Mix</Text>
                <Ionicons name="chevron-forward" size={14} color={Colors.accentBlue} />
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.mixesRow}
            >
              {tracks.map((track, idx) => {
                const isCurrent = idx === currentTrackIndex;
                const playingThis = isCurrent && isPlaying;
                const cover = BrandAssets.covers[track.slug] || BrandAssets.logo;
                return (
                  <Pressable
                    key={track.slug}
                    onPress={() => {
                      if (isCurrent) togglePlayPause();
                      else selectTrack(idx, true);
                    }}
                    onLongPress={() => setFullPlayerOpen(true)}
                    style={({ pressed }) => [styles.mixTile, pressed && { opacity: 0.85 }]}
                    accessibilityRole="button"
                    accessibilityLabel={`Play ${track.title}`}
                  >
                    <View style={styles.mixArtWrap}>
                      <StudioImage source={cover} style={styles.mixArt} />
                      <LinearGradient
                        colors={['transparent', 'rgba(9,9,11,0.82)']}
                        style={styles.mixGrad}
                      />
                      <View
                        style={[
                          styles.mixPlayBadge,
                          playingThis && { backgroundColor: Colors.accentBlue },
                        ]}
                      >
                        <Ionicons
                          name={playingThis ? 'pause' : 'play'}
                          size={14}
                          color={Colors.textInverse}
                          style={!playingThis ? { marginLeft: 1.5 } : undefined}
                        />
                      </View>
                    </View>
                    <Text style={styles.mixTitle} numberOfLines={1}>
                      {track.title}
                    </Text>
                    <Text style={styles.mixSub} numberOfLines={1}>
                      {track.genre}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {/* Authentic 9:16 Portrait YouTube Shorts Shelf (zero blurry sidebars) */}
        {showShortsShelf && shorts.length > 0 ? (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleCluster}>
                <Ionicons name="flash" size={18} color={Colors.ytRed} />
                <Text style={styles.sectionHeading}>Shorts</Text>
              </View>
              <Pressable
                onPress={() => setActiveShortIndex(0)}
                style={styles.seeAllPill}
              >
                <Text style={styles.seeAllText}>Watch all</Text>
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.shortsRow}
            >
              {shorts.map((shortItem, idx) => (
                <Pressable
                  key={shortItem.id}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setActiveShortIndex(idx);
                  }}
                  style={({ pressed }) => [styles.shortCard, pressed && { opacity: 0.9 }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Watch short ${shortItem.title}`}
                >
                  <StudioImage
                    source={{ uri: shortItem.thumbnail }}
                    style={styles.shortThumb}
                    contentFit="cover"
                  />
                  <LinearGradient
                    colors={['transparent', 'rgba(0,0,0,0.85)']}
                    style={styles.shortGradient}
                  />
                  <View style={styles.shortFooter}>
                    <Text style={styles.shortTitle} numberOfLines={2}>
                      {shortItem.title}
                    </Text>
                    <Text style={styles.shortViews}>
                      {formatCompactViews(shortItem.views)}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Feed Offline Fallback */}
        {youtubeError && videos.length === 0 ? (
          <View style={styles.errorBanner}>
            <Ionicons name="cloud-offline-outline" size={18} color={Colors.textSecondary} />
            <Text style={styles.errorSub}>Feed offline — pull down or retry.</Text>
            <Pressable onPress={() => refreshYoutube()} style={styles.retryLink}>
              <Text style={{ color: Colors.accentBlue, fontFamily: Fonts.bodySemiBold }}>
                Retry
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* Edge-to-Edge YouTube 16:9 Studio Videos Feed */}
        {showVideosFeed ? (
          <View style={styles.videoFeedBlock}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionHeading}>
                {filter === 'Live' ? 'Live Sessions' : 'Studio Videos'}
              </Text>
            </View>

            {youtubeLoading && filteredVideos.length === 0 ? (
              <View style={styles.skeletonList}>
                {[1, 2].map((k) => (
                  <View key={k} style={styles.skeletonCard}>
                    <View style={styles.skeletonThumb} />
                    <View style={styles.skeletonLineWide} />
                    <View style={styles.skeletonLineShort} />
                  </View>
                ))}
              </View>
            ) : filteredVideos.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>No sessions in &quot;{filter}&quot; right now.</Text>
                <Pressable onPress={() => setFilter('All')} style={styles.resetFilterBtn}>
                  <Text style={styles.resetFilterText}>Show all</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.videoList}>
                {filteredVideos.map((vid) => (
                  <Pressable
                    key={vid.id}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setActiveWatchVideo(vid);
                    }}
                    style={({ pressed }) => [styles.ytVideoRowCard, pressed && { opacity: 0.9 }]}
                    accessibilityRole="button"
                    accessibilityLabel={`Watch video ${vid.title}`}
                  >
                    <View style={styles.videoThumbWrap}>
                      <StudioImage
                        source={{ uri: vid.thumbnail }}
                        style={styles.videoThumb}
                        contentFit="cover"
                      />
                      {vid.duration ? (
                        <View style={styles.durationBadge}>
                          <Text style={styles.durationText}>{vid.duration}</Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.ytMetaRow}>
                      <View style={styles.ytChanAvatarWrap}>
                        <StudioImage source={BrandAssets.logo} style={styles.ytChanAvatar} />
                      </View>
                      <View style={styles.ytMetaTextCol}>
                        <Text style={styles.videoTitle} numberOfLines={2}>
                          {vid.title}
                        </Text>
                        <Text style={styles.videoStats} numberOfLines={1}>
                          Raoprime · {formatCompactViews(vid.views)}
                          {vid.tag ? ` · ${vid.tag}` : ''}
                        </Text>
                      </View>
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          triggerSelectionHaptic();
                          setMenuVideo(vid);
                        }}
                        style={styles.moreBtn}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={`Options for ${vid.title}`}
                      >
                        <Ionicons name="ellipsis-vertical" size={16} color={Colors.textSecondary} />
                      </Pressable>
                    </View>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        ) : null}
      </ScrollView>

      {/* Compact 3-Dot Quick Actions Sheet */}
      <Modal
        visible={Boolean(menuVideo)}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuVideo(null)}
      >
        <Pressable style={styles.menuBackdrop} onPress={() => setMenuVideo(null)}>
          <Pressable style={styles.menuSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetGrabber} />
            {menuVideo ? (
              <>
                <Text style={styles.menuTitle} numberOfLines={1}>
                  {menuVideo.title}
                </Text>

                <Pressable
                  onPress={() => {
                    const v = menuVideo;
                    setMenuVideo(null);
                    setActiveWatchVideo(v);
                  }}
                  style={styles.menuRow}
                >
                  <Ionicons name="play-circle-outline" size={20} color={Colors.textPrimary} />
                  <Text style={styles.menuRowText}>Watch in Raoprime</Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    setMenuVideo(null);
                    setActiveTab('chat');
                  }}
                  style={styles.menuRow}
                >
                  <Ionicons name="chatbubble-outline" size={20} color={Colors.textPrimary} />
                  <Text style={styles.menuRowText}>Ask Producer Desk</Text>
                </Pressable>

                <Pressable
                  onPress={async () => {
                    await Clipboard.setStringAsync(`https://www.youtube.com/watch?v=${menuVideo.id}`);
                    setMenuVideo(null);
                    showToast('Copied video link');
                  }}
                  style={styles.menuRow}
                >
                  <Ionicons name="share-social-outline" size={20} color={Colors.textPrimary} />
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
                  <Ionicons name="open-outline" size={20} color={Colors.textPrimary} />
                  <Text style={styles.menuRowText}>Open in YouTube</Text>
                </Pressable>
              </>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  storiesRow: {
    paddingHorizontal: Spacing.lg,
    gap: 14,
  },
  storyItem: {
    width: 68,
    alignItems: 'center',
    gap: 5,
  },
  storyRing: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    padding: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyAvatarClip: {
    width: '100%',
    height: '100%',
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
  },
  storyAvatar: {
    width: '100%',
    height: '100%',
  },
  storyLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  filterRow: {
    paddingHorizontal: Spacing.lg,
    gap: 8,
  },
  filterChip: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: Colors.chipSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: Colors.accentWhite,
  },
  filterText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  sectionBlock: {
    gap: Spacing.sm,
  },
  sectionHeader: {
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitleCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionHeading: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 17.5,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  seeAllPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 4,
  },
  seeAllText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.accentBlue,
  },
  mixesRow: {
    paddingHorizontal: Spacing.lg,
    gap: 12,
  },
  mixTile: {
    width: 126,
    gap: 6,
  },
  mixArtWrap: {
    width: 126,
    height: 126,
    borderRadius: Radii.md,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    position: 'relative',
  },
  mixArt: {
    width: '100%',
    height: '100%',
  },
  mixGrad: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 54,
  },
  mixPlayBadge: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mixTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  mixSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  shortsRow: {
    paddingHorizontal: Spacing.lg,
    gap: 10,
  },
  shortCard: {
    width: 144,
    height: 244,
    borderRadius: Radii.md,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    position: 'relative',
  },
  shortThumb: {
    width: '100%',
    height: '100%',
  },
  shortGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 112,
  },
  shortFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 10,
    gap: 3,
  },
  shortTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    lineHeight: 16.5,
    color: Colors.accentWhite,
  },
  shortViews: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11,
    color: 'rgba(255,255,255,0.78)',
  },
  errorBanner: {
    marginHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    borderRadius: Radii.md,
  },
  errorSub: {
    flex: 1,
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  retryLink: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  videoFeedBlock: {
    gap: Spacing.md,
  },
  skeletonList: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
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
    width: '48%',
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
    backgroundColor: Colors.accentWhite,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: Radii.pill,
  },
  resetFilterText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textInverse,
  },
  videoList: {
    gap: Spacing.xl,
  },
  ytVideoRowCard: {
    gap: 10,
  },
  videoThumbWrap: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: Colors.surfaceElevated,
    position: 'relative',
  },
  videoThumb: {
    width: '100%',
    height: '100%',
  },
  durationBadge: {
    position: 'absolute',
    right: Spacing.sm,
    bottom: Spacing.sm,
    backgroundColor: 'rgba(9, 9, 11, 0.88)',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 4,
  },
  durationText: {
    fontFamily: Fonts.bodyMedium,
    color: Colors.accentWhite,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  ytMetaRow: {
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  ytChanAvatarWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: 'hidden',
    marginTop: 2,
  },
  ytChanAvatar: {
    width: 36,
    height: 36,
  },
  ytMetaTextCol: {
    flex: 1,
    gap: 3,
  },
  videoTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 15,
    lineHeight: 20,
    color: Colors.textPrimary,
  },
  videoStats: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  moreBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'flex-end',
  },
  menuSheet: {
    backgroundColor: Colors.surfaceElevated,
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxl,
    gap: 4,
  },
  sheetGrabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderLight,
    marginBottom: Spacing.sm,
  },
  menuTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 15,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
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
