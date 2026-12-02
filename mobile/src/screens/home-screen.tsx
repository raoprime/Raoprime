import React, { useState } from 'react';
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { BrandAssets, RAOPRIME_TRACKS } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { Colors, Fonts, Radii, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatCompactViews } from '../utils/message-helpers';
import { ThemedText } from '../components/themed-text';

type HomeFilter = 'all' | 'music' | 'videos' | 'charter';

export function HomeScreen() {
  const { youtubeFeed, youtubeLoading, youtubeError, refreshYoutube } = useApp();
  const {
    currentTrackIndex,
    isPlaying,
    selectTrack,
    togglePlayPause,
    setFullPlayerOpen,
  } = useAudioStudio();

  const [homeFilter, setHomeFilter] = useState<HomeFilter>('all');
  const [ytTab, setYtTab] = useState<'featured' | 'latest'>('featured');
  const [refreshing, setRefreshing] = useState(false);
  const { width: winWidth } = useWindowDimensions();
  const videoThumbHeight = Math.round(winWidth * (9 / 16));

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshYoutube();
    setRefreshing(false);
  };

  const openVideoUrl = async (videoId: string) => {
    triggerSelectionHaptic();
    const url = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
    await WebBrowser.openBrowserAsync(url).catch(() => {});
  };

  const openChannel = async () => {
    triggerSelectionHaptic();
    await WebBrowser.openBrowserAsync('https://www.youtube.com/@raoprime').catch(() => {});
  };

  const displayedVideos =
    ytTab === 'latest'
      ? youtubeFeed?.latest ?? youtubeFeed?.featured ?? []
      : youtubeFeed?.featured ?? [];

  const showMusic = homeFilter === 'all' || homeFilter === 'music';
  const showVideos = homeFilter === 'all' || homeFilter === 'videos';
  const showCharter = homeFilter === 'charter';

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={Colors.textPrimary}
        />
      }
    >
      {/* Pure YouTube-Style Top Filter Chips (Zero Website Hero Clutter) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.topFilterBar}
      >
        {(
          [
            { key: 'all', label: 'All' },
            { key: 'music', label: 'Music' },
            { key: 'videos', label: 'Videos' },
            { key: 'charter', label: 'Open Charter' },
          ] as const
        ).map((chip) => {
          const active = homeFilter === chip.key;
          return (
            <Pressable
              key={chip.key}
              accessibilityRole="button"
              onPress={() => {
                triggerSelectionHaptic();
                setHomeFilter(chip.key);
              }}
              style={[
                styles.topFilterChip,
                active ? styles.topFilterChipActive : styles.topFilterChipIdle,
              ]}
            >
              <ThemedText
                variant="caption"
                style={{
                  color: active ? Colors.textInverse : Colors.textPrimary,
                  fontFamily: active ? Fonts.bodySemiBold : Fonts.bodyMedium,
                  fontSize: 13,
                }}
              >
                {chip.label}
              </ThemedText>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Native Soundstage Shelf (Immediately Front-and-Center) */}
      {showMusic ? (
        <View style={styles.musicSection}>
          <View style={styles.sectionHeader}>
            <ThemedText variant="sectionTitle">Soundstage</ThemedText>
            <View style={styles.headerActionGroup}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isPlaying ? 'Pause playback' : 'Listen to preview'}
                onPress={togglePlayPause}
                style={({ pressed }) => [styles.playChipBtn, pressed && { opacity: 0.85 }]}
              >
                <Ionicons
                  name={isPlaying ? 'pause' : 'play'}
                  size={13}
                  color={Colors.textInverse}
                />
                <ThemedText variant="caption" style={styles.playChipText}>
                  {isPlaying ? 'Pause' : 'Play'}
                </ThemedText>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open 4-Stem Mix Lab console"
                onPress={() => setFullPlayerOpen(true)}
                style={({ pressed }) => [styles.chipBtn, pressed && { opacity: 0.72 }]}
              >
                <Ionicons name="options-outline" size={14} color={Colors.textPrimary} />
                <ThemedText variant="caption" style={styles.chipBtnText}>
                  Mix Lab
                </ThemedText>
              </Pressable>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carouselRow}
          >
            {RAOPRIME_TRACKS.map((track, idx) => {
              const active = currentTrackIndex === idx;
              const art = BrandAssets.covers[track.slug] ?? BrandAssets.studioHero;
              return (
                <Pressable
                  key={track.slug}
                  accessibilityRole="button"
                  accessibilityLabel={`Play ${track.title}`}
                  onPress={() => selectTrack(idx, true)}
                  style={({ pressed }) => [styles.trackCard, pressed && { opacity: 0.85 }]}
                >
                  <View style={[styles.coverBox, active && styles.coverBoxActive]}>
                    <Image source={art} style={styles.coverImg} />
                    <View style={styles.playOverlayBadge}>
                      <Ionicons
                        name={active && isPlaying ? 'pause' : 'play'}
                        size={14}
                        color={Colors.textInverse}
                      />
                    </View>
                  </View>
                  <ThemedText variant="cardTitle" numberOfLines={1} style={styles.trackName}>
                    {track.title}
                  </ThemedText>
                  <ThemedText variant="caption" numberOfLines={1}>
                    {track.genre}
                  </ThemedText>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Pure YouTube Android Full-Bleed Video Feed */}
      {showVideos ? (
        <View style={styles.videosSection}>
          <View style={styles.feedFilterStrip}>
            <View style={styles.ytFilterRow}>
              {(['featured', 'latest'] as const).map((tabKey) => {
                const active = ytTab === tabKey;
                return (
                  <Pressable
                    key={tabKey}
                    accessibilityRole="button"
                    onPress={() => {
                      triggerSelectionHaptic();
                      setYtTab(tabKey);
                    }}
                    style={[
                      styles.filterChip,
                      active ? styles.filterChipActive : styles.filterChipIdle,
                    ]}
                  >
                    <ThemedText
                      variant="caption"
                      style={{
                        color: active ? Colors.textInverse : Colors.textPrimary,
                        fontFamily: Fonts.bodyMedium,
                      }}
                    >
                      {tabKey === 'featured' ? 'Featured Videos' : 'Latest Uploads'}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>

            <Pressable accessibilityRole="button" onPress={openChannel} style={{ paddingVertical: 4 }}>
              <ThemedText variant="caption" style={{ color: Colors.accentBlue }}>
                @raoprime · {youtubeFeed?.channel?.subscribers ?? '5.95K+'}
              </ThemedText>
            </Pressable>
          </View>

          {youtubeError ? (
            <View style={[styles.errorBanner, { marginHorizontal: Spacing.lg }]}>
              <ThemedText variant="caption" selectable style={{ flex: 1, color: Colors.textPrimary }}>
                {youtubeFeed ? 'Showing saved feed. ' : ''}
                {youtubeError}
              </ThemedText>
              <Pressable accessibilityRole="button" onPress={refreshYoutube} style={styles.retryLink}>
                <ThemedText variant="caption" style={{ color: Colors.accentBlue }}>
                  Retry
                </ThemedText>
              </Pressable>
            </View>
          ) : null}

          {youtubeLoading && !youtubeFeed ? (
            <View style={[styles.skeletonList, { paddingHorizontal: Spacing.lg }]}>
              {[0, 1].map((idx) => (
                <View key={idx} style={styles.skeletonCard}>
                  <View style={styles.skeletonThumb} />
                  <View style={styles.skeletonLineWide} />
                  <View style={styles.skeletonLineShort} />
                </View>
              ))}
            </View>
          ) : displayedVideos.length === 0 ? (
            <View style={[styles.emptyBox, { marginHorizontal: Spacing.lg }]}>
              <ThemedText variant="subhead">No videos loaded yet.</ThemedText>
              <Pressable accessibilityRole="button" onPress={refreshYoutube} style={styles.chipBtn}>
                <ThemedText variant="caption" style={styles.chipBtnText}>
                  Reload @raoprime
                </ThemedText>
              </Pressable>
            </View>
          ) : (
            <View style={styles.videoList}>
              {displayedVideos.map((vid) => (
                <Pressable
                  key={vid.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Watch ${vid.title}`}
                  onPress={() => openVideoUrl(vid.id)}
                  style={({ pressed }) => [styles.videoItem, pressed && { opacity: 0.88 }]}
                >
                  <View style={styles.videoThumbEdge}>
                    <Image
                      source={{ uri: vid.thumbnail }}
                      resizeMode="cover"
                      style={[styles.videoThumb, { height: videoThumbHeight }]}
                    />
                    <View style={styles.durationBadge}>
                      <ThemedText variant="caption" style={styles.durationText}>
                        {vid.duration ?? (vid.views ? formatCompactViews(vid.views) : 'Studio')}
                      </ThemedText>
                    </View>
                  </View>

                  <View style={styles.videoDetailsRow}>
                    <Image source={BrandAssets.logo} style={styles.ytFeedAvatar} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <ThemedText variant="cardTitle" numberOfLines={2} style={{ fontSize: 14.5 }}>
                        {vid.title}
                      </ThemedText>
                      <ThemedText variant="caption">
                        Raoprime · {vid.tag ?? formatCompactViews(vid.views)}
                      </ThemedText>
                    </View>
                    <Ionicons name="open-outline" size={16} color={Colors.textMuted} />
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      ) : null}

      {/* Open Charter Sheet Section (Visible on Charter chip or scrolled to bottom) */}
      {showCharter || homeFilter === 'all' ? (
        <View style={styles.charterFooterStrip}>
          <ThemedText variant="caption" style={{ color: Colors.textSecondary }}>
            Raoprime Open Charter · 100% Artist Master Ownership · ₹0 Studio Fee
          </ThemedText>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    paddingBottom: 148,
    gap: Spacing.lg,
  },
  topFilterBar: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    gap: Spacing.sm,
  },
  topFilterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.sm,
  },
  topFilterChipActive: {
    backgroundColor: Colors.accentWhite,
  },
  topFilterChipIdle: {
    backgroundColor: Colors.surfaceElevated,
  },
  musicSection: {
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  videosSection: {
    gap: Spacing.md,
  },
  feedFilterStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
  },
  headerActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  playChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accentWhite,
  },
  playChipText: {
    color: Colors.textInverse,
    fontFamily: Fonts.bodySemiBold,
  },
  videoThumbEdge: {
    width: '100%',
    backgroundColor: Colors.surface,
    position: 'relative',
  },
  videoDetailsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.sm,
  },
  ytFeedAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginTop: 2,
  },
  charterFooterStrip: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderSubtle,
    alignItems: 'center',
  },
  section: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  chipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceElevated,
  },
  chipBtnText: {
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyMedium,
  },
  carouselRow: {
    gap: Spacing.md,
    paddingRight: Spacing.lg,
  },
  trackCard: {
    width: 152,
    gap: 6,
  },
  coverBox: {
    width: 152,
    height: 152,
    borderRadius: Radii.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: Colors.surface,
  },
  coverBoxActive: {
    borderWidth: 2,
    borderColor: Colors.accentWhite,
  },
  coverImg: {
    width: '100%',
    height: '100%',
  },
  stemPill: {
    position: 'absolute',
    left: Spacing.sm,
    bottom: Spacing.sm,
    backgroundColor: 'rgba(15, 15, 15, 0.85)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.sm,
  },
  stemPillText: {
    color: Colors.textPrimary,
    fontSize: 10,
  },
  playOverlayBadge: {
    position: 'absolute',
    right: Spacing.sm,
    bottom: Spacing.sm,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackName: {
    fontSize: 14,
  },
  charterBox: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    borderCurve: 'continuous',
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  charterGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  charterCell: {
    flex: 1,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.md,
    borderCurve: 'continuous',
    padding: Spacing.md,
    gap: 4,
  },
  charterCellHighlight: {
    backgroundColor: Colors.accentBlueMuted,
  },
  ytChannelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  ytIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  ytAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  ytTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ytSubBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.accentRed,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  ytSubText: {
    color: Colors.accentWhite,
    fontFamily: Fonts.bodySemiBold,
  },
  ytFilterRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.sm,
  },
  filterChipActive: {
    backgroundColor: Colors.accentWhite,
  },
  filterChipIdle: {
    backgroundColor: Colors.surfaceElevated,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surfaceElevated,
    padding: Spacing.md,
    borderRadius: Radii.md,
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
  },
  videoThumb: {
    width: '100%',
    aspectRatio: 16 / 9,
  },
  durationBadge: {
    position: 'absolute',
    right: Spacing.sm,
    bottom: Spacing.sm,
    backgroundColor: 'rgba(15, 15, 15, 0.88)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  durationText: {
    color: Colors.textPrimary,
    fontSize: 11,
  },
  videoMetaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
});
