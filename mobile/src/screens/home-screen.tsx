import React, { useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import { BrandAssets } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { Colors, Fonts, Radii, Shadows, Spacing } from '../theme';
import type { YouTubeVideoItem } from '../types/raoprime';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatCompactViews } from '../utils/message-helpers';
import { ThemedText } from '../components/themed-text';
import { VerifiedBadge } from '../components/verified-badge';

const VIDEO_FILTERS = ['All', 'Featured', 'Singles', 'Live Sessions'] as const;
type VideoFilter = (typeof VIDEO_FILTERS)[number];

/**
 * YouTube + Spotify style Creator Home Hub featuring Soundstage 4-stem
 * preview cards, Quick Studio Shortcuts, live @raoprimemusic video feed,
 * and an In-App Video Preview Bottom Sheet.
 */
export function HomeScreen() {
  const {
    chatId,
    youtubeFeed,
    youtubeLoading,
    youtubeError,
    refreshYoutube,
    setActiveTab,
    showToast,
  } = useApp();
  const {
    tracks,
    currentTrackIndex,
    currentTrack,
    isPlaying,
    selectTrack,
    togglePlayPause,
    setFullPlayerOpen,
  } = useAudioStudio();

  const { savedTrackIds, toggleSavedTrack } = useArtistLibrary(chatId);
  const [filter, setFilter] = useState<VideoFilter>('All');
  const [refreshing, setRefreshing] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<YouTubeVideoItem | null>(null);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshYoutube();
    setRefreshing(false);
  };

  const videos = useMemo(() => {
    if (!youtubeFeed) return [];
    const seen = new Set<string>();
    const combined: YouTubeVideoItem[] = [];
    for (const v of [...(youtubeFeed.featured ?? []), ...(youtubeFeed.latest ?? [])]) {
      if (!v?.id || seen.has(v.id)) continue;
      seen.add(v.id);
      combined.push(v);
    }
    if (filter === 'Featured') return youtubeFeed.featured ?? combined.slice(0, 2);
    if (filter === 'Singles') {
      return combined.filter((v) => (v.tag ?? '').toLowerCase().includes('single'));
    }
    if (filter === 'Live Sessions') {
      return combined.filter(
        (v) =>
          (v.tag ?? '').toLowerCase().includes('live') ||
          v.title.toLowerCase().includes('session') ||
          v.title.toLowerCase().includes('unplugged'),
      );
    }
    return combined;
  }, [filter, youtubeFeed]);

  const openVideoExternal = (videoId: string) => {
    triggerSelectionHaptic();
    WebBrowser.openBrowserAsync(`https://www.youtube.com/watch?v=${videoId}`).catch(() => {});
  };

  const isCurrentSaved = savedTrackIds.includes(currentTrack.slug);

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
        {/* Flagship Studio Gradient Hero Banner */}
        <View style={styles.heroCard}>
          <Image source={BrandAssets.studioHero} style={styles.heroImage} />
          <LinearGradient
            colors={['rgba(15,15,17,0.12)', 'rgba(15,15,17,0.68)', '#101116']}
            locations={[0, 0.5, 1]}
            style={styles.heroOverlay}
          >
            <View style={styles.heroTopBadges}>
              <View style={styles.heroPillBadge}>
                <Ionicons name="radio" size={11} color={Colors.accentBlue} />
                <Text style={styles.heroBadgeText}>RAOPRIME SOUNDSTAGE</Text>
              </View>

              <Pressable
                onPress={async () => {
                  const saved = await toggleSavedTrack(currentTrack.slug);
                  showToast(
                    saved ? `Saved ${currentTrack.title}` : `Removed ${currentTrack.title}`,
                  );
                }}
                style={({ pressed }) => [styles.heroSaveBtn, pressed && { opacity: 0.8 }]}
                accessibilityRole="button"
                accessibilityLabel="Bookmark current studio track"
              >
                <Ionicons
                  name={isCurrentSaved ? 'heart' : 'heart-outline'}
                  size={16}
                  color={isCurrentSaved ? Colors.accentRed : Colors.accentWhite}
                />
              </Pressable>
            </View>

            <View style={styles.heroCopy}>
              <ThemedText variant="heroTitle" style={styles.heroTitle}>
                Where raw voices meet mastery.
              </ThemedText>
              <Text style={styles.heroSub}>
                Solo acoustic, vocal, bass, or foley stems in real time — or send your next mix straight
                to Affaque Ahmed&apos;s team.
              </Text>
              <View style={styles.heroActions}>
                <Pressable
                  onPress={togglePlayPause}
                  style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.86 }]}
                  accessibilityRole="button"
                  accessibilityLabel={isPlaying ? 'Pause playback' : 'Listen to preview'}
                >
                  <Ionicons
                    name={isPlaying ? 'pause' : 'play'}
                    size={16}
                    color={Colors.textInverse}
                  />
                  <Text style={styles.primaryBtnText}>
                    {isPlaying ? 'Pause preview' : 'Listen to preview'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    setFullPlayerOpen(true);
                  }}
                  style={({ pressed }) => [styles.secondaryBtn, pressed && { opacity: 0.8 }]}
                  accessibilityRole="button"
                  accessibilityLabel="Open 4-Stem Mix Lab console"
                >
                  <Ionicons name="options-outline" size={16} color={Colors.textPrimary} />
                  <Text style={styles.secondaryBtnText}>4-Stem Mix Lab</Text>
                </Pressable>
              </View>
            </View>
          </LinearGradient>
        </View>

        {/* Studio Quick-Launch Actions (Direct Chat + Demo Drop) */}
        <View style={styles.studioQuickGrid}>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setActiveTab('chat');
            }}
            style={({ pressed }) => [styles.studioQuickCard, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
            accessibilityLabel="Message producer desk"
          >
            <View style={[styles.quickIconBox, { backgroundColor: Colors.accentBlueMuted }]}>
              <Ionicons name="chatbubble-ellipses" size={18} color={Colors.accentBlue} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.quickTitle}>Producer Desk</Text>
              <Text style={styles.quickSub}>Live feedback &amp; stems</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
          </Pressable>

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setActiveTab('demo');
            }}
            style={({ pressed }) => [styles.studioQuickCard, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
            accessibilityLabel="Pitch track for A and R"
          >
            <View style={[styles.quickIconBox, { backgroundColor: Colors.accentGreenSoft }]}>
              <Ionicons name="cloud-upload" size={18} color={Colors.accentGreen} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.quickTitle}>Submit Demo</Text>
              <Text style={styles.quickSub}>100% ownership</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
          </Pressable>
        </View>

        {/* Soundstage Releases Horizontal Carousel */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeader}>
            <View>
              <ThemedText variant="sectionTitle">Soundstage Releases</ThemedText>
              <Text style={styles.sectionSub}>Tap any cover to audition its 4-stem master</Text>
            </View>
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setFullPlayerOpen(true);
              }}
              style={styles.sectionActionPill}
            >
              <Text style={styles.sectionActionText}>Mix Lab</Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carouselScroll}
          >
            {tracks.map((track, idx) => {
              const active = idx === currentTrackIndex;
              const saved = savedTrackIds.includes(track.slug);
              const cover = BrandAssets.covers[track.slug] || BrandAssets.logo;
              return (
                <Pressable
                  key={track.slug}
                  onPress={() => selectTrack(idx, true)}
                  style={({ pressed }) => [styles.trackCard, pressed && { opacity: 0.88 }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Play ${track.title}`}
                >
                  <View style={[styles.trackCoverWrap, active && { borderColor: Colors.accentWhite }]}>
                    <Image source={cover} style={styles.trackCover} />
                    {active ? (
                      <View style={styles.playingBadge}>
                        <Ionicons
                          name={isPlaying ? 'volume-high' : 'pause'}
                          size={12}
                          color={Colors.textInverse}
                        />
                        <Text style={styles.playingBadgeText}>
                          {isPlaying ? 'Playing' : 'Ready'}
                        </Text>
                      </View>
                    ) : null}

                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        toggleSavedTrack(track.slug);
                      }}
                      style={styles.trackBookmarkPill}
                      accessibilityRole="button"
                      accessibilityLabel={`Toggle save for ${track.title}`}
                    >
                      <Ionicons
                        name={saved ? 'heart' : 'heart-outline'}
                        size={14}
                        color={saved ? Colors.accentRed : Colors.accentWhite}
                      />
                    </Pressable>
                  </View>
                  <Text style={styles.trackCardTitle} numberOfLines={1}>
                    {track.title}
                  </Text>
                  <Text style={styles.trackCardGenre} numberOfLines={1}>
                    {track.genre}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Live @raoprimemusic YouTube Channel Feed */}
        <View style={styles.sectionBlock}>
          <View style={styles.channelRow}>
            <View style={styles.channelLeft}>
              <Image source={BrandAssets.logo} style={styles.channelAvatar} />
              <View>
                <View style={styles.channelTitleRow}>
                  <ThemedText variant="sectionTitle">
                    {youtubeFeed?.channel?.name || 'Raoprime'}
                  </ThemedText>
                  <VerifiedBadge size={16} color={Colors.accentBlue} />
                </View>
                <Text style={styles.channelSub}>
                  {youtubeFeed?.channel?.handle || '@raoprimemusic'} ·{' '}
                  {youtubeFeed?.channel?.subscribers || 'Official Channel'}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                WebBrowser.openBrowserAsync(
                  youtubeFeed?.channel?.url || 'https://www.youtube.com/@raoprimemusic',
                ).catch(() => {});
              }}
              style={styles.ytChannelBtn}
              accessibilityRole="link"
            >
              <Text style={styles.ytChannelText}>Subscribe</Text>
            </Pressable>
          </View>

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
                  style={[styles.filterChip, selected ? styles.filterChipActive : styles.filterChipIdle]}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                >
                  <Text style={[styles.filterText, selected && { color: Colors.textInverse }]}>
                    {f}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {youtubeError && !youtubeFeed ? (
            <View style={styles.errorBanner}>
              <Ionicons name="cloud-offline-outline" size={18} color={Colors.textSecondary} />
              <Text style={styles.errorSub}>Feed offline — pull down or tap retry.</Text>
              <Pressable onPress={() => refreshYoutube()} style={styles.retryLink}>
                <Text style={{ color: Colors.accentBlue, fontFamily: Fonts.bodySemiBold }}>Retry</Text>
              </Pressable>
            </View>
          ) : null}

          {youtubeLoading && videos.length === 0 ? (
            <View style={styles.skeletonList}>
              {[1, 2].map((k) => (
                <View key={k} style={styles.skeletonCard}>
                  <View style={styles.skeletonThumb} />
                  <View style={styles.skeletonLineWide} />
                  <View style={styles.skeletonLineShort} />
                </View>
              ))}
            </View>
          ) : videos.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No releases match &quot;{filter}&quot; right now.</Text>
              <Pressable onPress={() => setFilter('All')} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnText}>Show all releases</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.videoList}>
              {videos.map((vid) => (
                <Pressable
                  key={vid.id}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setSelectedVideo(vid);
                  }}
                  style={({ pressed }) => [styles.videoItem, pressed && { opacity: 0.9 }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Watch ${vid.title}`}
                >
                  <View style={styles.videoThumbWrap}>
                    <Image source={{ uri: vid.thumbnail }} style={styles.videoThumb} />
                    <View style={styles.playOverlayBadge}>
                      <Ionicons name="play" size={14} color={Colors.accentWhite} />
                    </View>
                    {vid.duration ? (
                      <View style={styles.durationBadge}>
                        <Text style={styles.durationText}>{vid.duration}</Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.videoMetaRow}>
                    <Image source={BrandAssets.logo} style={styles.miniChannelAvatar} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.videoTitle} numberOfLines={2}>
                        {vid.title}
                      </Text>
                      <Text style={styles.videoStats} numberOfLines={1}>
                        Raoprime · {vid.tag || 'Release'} · {formatCompactViews(vid.views)}
                      </Text>
                    </View>
                    <Ionicons name="ellipsis-vertical" size={16} color={Colors.textMuted} />
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* In-App YouTube Video Preview Modal Sheet */}
      <Modal
        visible={Boolean(selectedVideo)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedVideo(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setSelectedVideo(null)}>
          <Pressable style={styles.videoSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetGrabber} />
            {selectedVideo ? (
              <>
                <View style={styles.sheetThumbWrap}>
                  <Image source={{ uri: selectedVideo.thumbnail }} style={styles.sheetThumb} />
                  <LinearGradient
                    colors={['transparent', 'rgba(15,15,17,0.85)']}
                    style={styles.sheetThumbFade}
                  />
                  {selectedVideo.duration ? (
                    <View style={styles.durationBadge}>
                      <Text style={styles.durationText}>{selectedVideo.duration}</Text>
                    </View>
                  ) : null}
                </View>

                <Text style={styles.sheetVideoTitle}>{selectedVideo.title}</Text>
                <Text style={styles.sheetVideoMeta}>
                  Raoprime · {selectedVideo.tag || 'Official Release'} ·{' '}
                  {formatCompactViews(selectedVideo.views)}
                </Text>

                <View style={styles.sheetActions}>
                  <Pressable
                    onPress={() => {
                      const vidId = selectedVideo.id;
                      setSelectedVideo(null);
                      openVideoExternal(vidId);
                    }}
                    style={({ pressed }) => [styles.primaryBtn, { flex: 1 }, pressed && { opacity: 0.88 }]}
                    accessibilityRole="link"
                    accessibilityLabel="Stream full video on YouTube"
                  >
                    <Ionicons name="logo-youtube" size={18} color={Colors.accentRed} />
                    <Text style={styles.primaryBtnText}>Watch on YouTube</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      setSelectedVideo(null);
                      setActiveTab('chat');
                    }}
                    style={({ pressed }) => [styles.secondaryBtn, { flex: 1 }, pressed && { opacity: 0.85 }]}
                    accessibilityRole="button"
                    accessibilityLabel="Discuss track in producer chat"
                  >
                    <Ionicons name="chatbubble-outline" size={16} color={Colors.textPrimary} />
                    <Text style={styles.secondaryBtnText}>Ask Producer</Text>
                  </Pressable>
                </View>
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
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.xl,
  },
  heroCard: {
    borderRadius: Radii.xl,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    height: 300,
    boxShadow: Shadows.card,
  },
  heroImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  heroOverlay: {
    flex: 1,
    padding: Spacing.lg,
    justifyContent: 'space-between',
  },
  heroTopBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroPillBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(15,15,17,0.78)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  heroBadgeText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    letterSpacing: 1.1,
    color: Colors.textPrimary,
  },
  heroSaveBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(15,15,17,0.72)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCopy: {
    gap: Spacing.sm,
  },
  heroTitle: {
    fontSize: 25,
    lineHeight: 30,
    color: Colors.accentWhite,
  },
  heroSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(241, 241, 241, 0.82)',
  },
  heroActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    paddingTop: 2,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: Colors.accentWhite,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: Radii.pill,
  },
  primaryBtnText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textInverse,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: 'rgba(28, 30, 38, 0.92)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: Radii.pill,
  },
  secondaryBtnText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  studioQuickGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  studioQuickCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    padding: 12,
  },
  quickIconBox: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  quickSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11,
    color: Colors.textMuted,
  },
  sectionBlock: {
    gap: Spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  sectionSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  sectionActionPill: {
    backgroundColor: Colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  sectionActionText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11.5,
    color: Colors.textPrimary,
  },
  carouselScroll: {
    gap: Spacing.md,
    paddingRight: Spacing.md,
  },
  trackCard: {
    width: 152,
    gap: 6,
  },
  trackCoverWrap: {
    width: 152,
    height: 152,
    borderRadius: Radii.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: 'transparent',
    position: 'relative',
  },
  trackCover: {
    width: '100%',
    height: '100%',
  },
  playingBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.accentWhite,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  playingBadgeText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.textInverse,
  },
  trackBookmarkPill: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(15,15,17,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackCardTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  trackCardGenre: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textMuted,
  },
  channelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  channelLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  channelAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
  },
  channelTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  channelSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  ytChannelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accentWhite,
  },
  ytChannelText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textInverse,
  },
  filterRow: {
    gap: Spacing.sm,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  filterChipActive: {
    backgroundColor: Colors.accentWhite,
  },
  filterChipIdle: {
    backgroundColor: Colors.surfaceElevated,
  },
  filterText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surfaceElevated,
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
  skeletonList: {
    gap: Spacing.md,
  },
  skeletonCard: {
    gap: Spacing.sm,
  },
  skeletonThumb: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: Radii.lg,
    backgroundColor: Colors.surfaceElevated,
  },
  skeletonLineWide: {
    height: 14,
    width: '75%',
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
    paddingVertical: Spacing.xxl,
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
  },
  emptyText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  videoList: {
    gap: Spacing.xl,
  },
  videoItem: {
    gap: Spacing.sm,
  },
  videoThumbWrap: {
    borderRadius: Radii.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: Colors.surface,
    position: 'relative',
  },
  videoThumb: {
    width: '100%',
    aspectRatio: 16 / 9,
  },
  playOverlayBadge: {
    position: 'absolute',
    top: Spacing.sm,
    left: Spacing.sm,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(15,15,17,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationBadge: {
    position: 'absolute',
    right: Spacing.sm,
    bottom: Spacing.sm,
    backgroundColor: 'rgba(15, 15, 17, 0.88)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  durationText: {
    fontFamily: Fonts.bodyMedium,
    color: Colors.textPrimary,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  videoMetaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  miniChannelAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    marginTop: 2,
  },
  videoTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14.5,
    lineHeight: 20,
    color: Colors.textPrimary,
  },
  videoStats: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  videoSheet: {
    backgroundColor: '#161820',
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
    gap: Spacing.md,
  },
  sheetGrabber: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderLight,
  },
  sheetThumbWrap: {
    borderRadius: Radii.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  sheetThumb: {
    width: '100%',
    aspectRatio: 16 / 9,
  },
  sheetThumbFade: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  sheetVideoTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 18,
    lineHeight: 24,
    color: Colors.textPrimary,
  },
  sheetVideoMeta: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  sheetActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
});
