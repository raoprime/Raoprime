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
import * as WebBrowser from 'expo-web-browser';
import { BrandAssets } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { Colors, Fonts, Radii, Spacing } from '../theme';
import type { YouTubeVideoItem } from '../types/raoprime';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatCompactViews } from '../utils/message-helpers';
import { ThemedText } from '../components/themed-text';

const VIDEO_FILTERS = ['All', 'Featured', 'Singles', 'Live'] as const;
type VideoFilter = (typeof VIDEO_FILTERS)[number];

/**
 * Clean original Raoprime Home feed: distraction-free photography above crisp
 * action buttons, separated cleanly from the dedicated Soundstage Music tab.
 */
export function HomeScreen() {
  const {
    youtubeFeed,
    youtubeLoading,
    youtubeError,
    refreshYoutube,
    setActiveTab,
  } = useApp();
  const { isPlaying, togglePlayPause, setFullPlayerOpen } = useAudioStudio();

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
    if (filter === 'Live') {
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
        {/* Clean Editorial Studio Showcase (zero text overlaid on photo) */}
        <View style={styles.heroCard}>
          <View style={styles.heroMediaWrap}>
            <Image source={BrandAssets.studioHero} style={styles.heroImage} resizeMode="cover" />
          </View>
          <View style={styles.heroBody}>
            <Text style={styles.heroEyebrow}>RAOPRIME SOUNDSTAGE</Text>
            <ThemedText variant="heroTitle" style={styles.heroTitle}>
              Where raw voices meet mastery.
            </ThemedText>
            <Text style={styles.heroSub}>
              Audition 4-stem masters live or send an unreleased track to our producers.
            </Text>

            <View style={styles.heroActions}>
              <Pressable
                onPress={togglePlayPause}
                style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85 }]}
                accessibilityRole="button"
                accessibilityLabel={isPlaying ? 'Pause playback' : 'Listen to preview'}
              >
                <Ionicons
                  name={isPlaying ? 'pause' : 'play'}
                  size={16}
                  color={Colors.textInverse}
                />
                <Text style={styles.primaryBtnText} numberOfLines={1}>
                  {isPlaying ? 'Pause' : 'Listen Preview'}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  setFullPlayerOpen(true);
                }}
                style={({ pressed }) => [styles.secondaryBtn, pressed && { opacity: 0.85 }]}
                accessibilityRole="button"
                accessibilityLabel="Open 4-Stem Mix Lab console"
              >
                <Ionicons name="options-outline" size={16} color={Colors.textPrimary} />
                <Text style={styles.secondaryBtnText} numberOfLines={1}>
                  4-Stem Mix Lab
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* Clean Original Studio Sessions Video Feed */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeader}>
            <View>
              <ThemedText variant="sectionTitle">Studio Sessions</ThemedText>
              <Text style={styles.sectionSub}>@raoprimemusic · Original drops</Text>
            </View>
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setActiveTab('music');
              }}
              style={styles.catalogLinkPill}
            >
              <Text style={styles.catalogLinkText}>All Tracks</Text>
              <Ionicons name="chevron-forward" size={14} color={Colors.accentBlue} />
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
                  style={[
                    styles.filterChip,
                    selected ? styles.filterChipActive : styles.filterChipIdle,
                  ]}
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

          {youtubeError && !youtubeFeed ? (
            <View style={styles.errorBanner}>
              <Ionicons name="cloud-offline-outline" size={18} color={Colors.textSecondary} />
              <Text style={styles.errorSub}>Feed offline — pull down or retry.</Text>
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
              <Text style={styles.emptyText}>No sessions in &quot;{filter}&quot; right now.</Text>
              <Pressable onPress={() => setFilter('All')} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnText}>Show all</Text>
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
                  style={({ pressed }) => [styles.videoCard, pressed && { opacity: 0.9 }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Watch ${vid.title}`}
                >
                  <View style={styles.videoThumbWrap}>
                    <Image source={{ uri: vid.thumbnail }} style={styles.videoThumb} />
                    {vid.duration ? (
                      <View style={styles.durationBadge}>
                        <Text style={styles.durationText}>{vid.duration}</Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.videoMeta}>
                    <Text style={styles.videoTitle} numberOfLines={2}>
                      {vid.title}
                    </Text>
                    <Text style={styles.videoStats} numberOfLines={1}>
                      {vid.tag || 'Studio Release'} · {formatCompactViews(vid.views)}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Clean In-App Video Details Sheet */}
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
                </View>

                <Text style={styles.sheetVideoTitle}>{selectedVideo.title}</Text>
                <Text style={styles.sheetVideoMeta}>
                  Raoprime · {selectedVideo.tag || 'Release'} · {formatCompactViews(selectedVideo.views)}
                </Text>

                <View style={styles.sheetActions}>
                  <Pressable
                    onPress={() => {
                      const vidId = selectedVideo.id;
                      setSelectedVideo(null);
                      openVideoExternal(vidId);
                    }}
                    style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.88 }]}
                    accessibilityRole="link"
                    accessibilityLabel="Stream full video on YouTube"
                  >
                    <Ionicons name="play-circle" size={18} color={Colors.textInverse} />
                    <Text style={styles.primaryBtnText}>Watch Video</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      setSelectedVideo(null);
                      setActiveTab('chat');
                    }}
                    style={({ pressed }) => [styles.secondaryBtn, pressed && { opacity: 0.85 }]}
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
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.xxl,
  },
  heroCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    overflow: 'hidden',
  },
  heroMediaWrap: {
    width: '100%',
    height: 196,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroBody: {
    padding: Spacing.lg,
    gap: 8,
  },
  heroEyebrow: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10.5,
    letterSpacing: 1.1,
    color: Colors.accentBlue,
  },
  heroTitle: {
    fontSize: 22,
    lineHeight: 27,
  },
  heroSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13.5,
    lineHeight: 19,
    color: Colors.textSecondary,
  },
  heroActions: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 6,
  },
  primaryBtn: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: Colors.accentWhite,
    borderRadius: Radii.pill,
  },
  primaryBtnText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.textInverse,
  },
  secondaryBtn: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderRadius: Radii.pill,
  },
  secondaryBtnText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  sectionBlock: {
    gap: Spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  catalogLinkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  catalogLinkText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.accentBlue,
  },
  filterRow: {
    gap: 8,
  },
  filterChip: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  filterChipActive: {
    backgroundColor: Colors.accentWhite,
    borderColor: Colors.accentWhite,
  },
  filterChipIdle: {
    backgroundColor: Colors.surface,
    borderColor: Colors.borderLight,
  },
  filterText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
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
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderRadius: Radii.lg,
  },
  emptyText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  videoList: {
    gap: Spacing.lg,
  },
  videoCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: Radii.lg,
    overflow: 'hidden',
  },
  videoThumbWrap: {
    width: '100%',
    height: 196,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: Colors.surfaceElevated,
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
  videoMeta: {
    padding: Spacing.md,
    gap: 4,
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
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    borderTopWidth: 1,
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
    width: '100%',
    height: 196,
    borderRadius: Radii.lg,
    overflow: 'hidden',
  },
  sheetThumb: {
    width: '100%',
    height: '100%',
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
    gap: 10,
    paddingTop: Spacing.xs,
  },
});
