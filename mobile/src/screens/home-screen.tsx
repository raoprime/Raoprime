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
import { Colors, Fonts, Radii, Shadows, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatCompactViews } from '../utils/message-helpers';
import { ThemedText } from '../components/themed-text';
import { VerifiedBadge } from '../components/verified-badge';

type HomeFilter = 'all' | 'music' | 'videos' | 'charter';

export function HomeScreen() {
  const { youtubeFeed, youtubeLoading, youtubeError, refreshYoutube, setActiveTab } = useApp();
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
  const contentWidth = Math.max(280, winWidth - Spacing.lg * 2);
  const heroHeight = Math.min(168, Math.round(contentWidth * 0.46));
  const videoThumbHeight = Math.min(220, Math.round(contentWidth * (9 / 16)));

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
  const showCharter = homeFilter === 'all' || homeFilter === 'charter';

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
      {/* YouTube-Style Category Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.topFilterBar}
      >
        {(
          [
            { key: 'all', label: 'All' },
            { key: 'music', label: 'Soundstage' },
            { key: 'videos', label: 'Videos' },
            { key: 'charter', label: '100% Rights' },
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
                  fontSize: 12.5,
                }}
              >
                {chip.label}
              </ThemedText>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Compact Editorial Studio Spotlight */}
      {homeFilter === 'all' ? (
        <View style={styles.heroSection}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open soundstage player"
            onPress={() => setFullPlayerOpen(true)}
            style={({ pressed }) => [styles.heroFrame, pressed && { opacity: 0.94 }]}
          >
            <Image
              source={BrandAssets.studioHero}
              resizeMode="cover"
              style={[styles.heroImage, { height: heroHeight }]}
            />
            <View style={styles.heroOverlayBottom}>
              <View style={styles.heroTagPill}>
                <View
                  style={[
                    styles.heroDot,
                    { backgroundColor: isPlaying ? Colors.accentRed : Colors.accentGreen },
                  ]}
                />
                <ThemedText variant="caption" style={styles.studioTagText}>
                  {isPlaying ? 'Playing 4-Stem Master' : 'Studio A · Free Non-Profit Collective'}
                </ThemedText>
              </View>
            </View>
          </Pressable>

          <View style={styles.heroCopy}>
            <ThemedText style={styles.compactHeadline}>
              Music made with heart. Kept free.
            </ThemedText>

            <View style={styles.heroActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isPlaying ? 'Pause playback' : 'Listen to preview'}
                onPress={togglePlayPause}
                style={({ pressed }) => [styles.primaryPill, pressed && { opacity: 0.85 }]}
              >
                <Ionicons
                  name={isPlaying ? 'pause' : 'play'}
                  size={15}
                  color={Colors.textInverse}
                />
                <ThemedText variant="cardTitle" style={styles.primaryPillText}>
                  {isPlaying ? 'Pause' : 'Listen to preview'}
                </ThemedText>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open studio chat"
                onPress={() => {
                  triggerSelectionHaptic();
                  setActiveTab('chat');
                }}
                style={({ pressed }) => [
                  styles.secondaryPill,
                  pressed && { backgroundColor: Colors.surfaceHighest },
                ]}
              >
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={15}
                  color={Colors.textPrimary}
                />
                <ThemedText variant="cardTitle" style={styles.secondaryPillText}>
                  Producer chat
                </ThemedText>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}

      {/* 4-Stem Soundstage Carousel (Immediately visible above the fold) */}
      {showMusic ? (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <ThemedText variant="sectionTitle">Releases &amp; Soundstage</ThemedText>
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
                        size={15}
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

      {/* @raoprime Broadcast Feed */}
      {showVideos ? (
        <View style={styles.section}>
          <View style={styles.ytChannelHeader}>
            <View style={styles.ytIdentity}>
              <Image source={BrandAssets.logo} style={styles.ytAvatar} />
              <View style={{ flex: 1 }}>
                <View style={styles.ytTitleRow}>
                  <ThemedText variant="sectionTitle">Raoprime</ThemedText>
                  <VerifiedBadge size={15} />
                </View>
                <ThemedText variant="caption">
                  {youtubeFeed?.channel?.subscribers ?? '5.95K+'} subscribers ·{' '}
                  {youtubeFeed?.channel?.videoCount ?? '627+'} videos
                </ThemedText>
              </View>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Subscribe on YouTube"
              onPress={openChannel}
              style={({ pressed }) => [styles.ytSubBtn, pressed && { opacity: 0.85 }]}
            >
              <Ionicons name="logo-youtube" size={14} color={Colors.accentWhite} />
              <ThemedText variant="caption" style={styles.ytSubText}>
                YouTube
              </ThemedText>
            </Pressable>
          </View>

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
                    {tabKey === 'featured' ? 'Featured' : 'Latest'}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>

          {youtubeError ? (
            <View style={styles.errorBanner}>
              <ThemedText variant="caption" selectable style={{ flex: 1, color: Colors.textPrimary }}>
                {youtubeFeed ? 'Showing saved feed. ' : ''}
                {youtubeError}
              </ThemedText>
              <Pressable
                accessibilityRole="button"
                onPress={refreshYoutube}
                style={styles.retryLink}
              >
                <ThemedText variant="caption" style={{ color: Colors.accentBlue }}>
                  Retry
                </ThemedText>
              </Pressable>
            </View>
          ) : null}

          {youtubeLoading && !youtubeFeed ? (
            <View style={styles.skeletonList}>
              {[0, 1].map((idx) => (
                <View key={idx} style={styles.skeletonCard}>
                  <View style={styles.skeletonThumb} />
                  <View style={styles.skeletonLineWide} />
                  <View style={styles.skeletonLineShort} />
                </View>
              ))}
            </View>
          ) : displayedVideos.length === 0 ? (
            <View style={styles.emptyBox}>
              <ThemedText variant="subhead">No releases loaded yet.</ThemedText>
              <Pressable accessibilityRole="button" onPress={refreshYoutube} style={styles.chipBtn}>
                <ThemedText variant="caption" style={styles.chipBtnText}>
                  Load @raoprime feed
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
                  style={({ pressed }) => [styles.videoItem, pressed && { opacity: 0.85 }]}
                >
                  <View style={styles.videoThumbWrap}>
                    <Image
                      source={{ uri: vid.thumbnail }}
                      resizeMode="cover"
                      style={[styles.videoThumb, { height: videoThumbHeight }]}
                    />
                    <View style={styles.durationBadge}>
                      <ThemedText variant="caption" style={styles.durationText}>
                        {vid.duration ?? (vid.views ? formatCompactViews(vid.views) : 'Studio Cut')}
                      </ThemedText>
                    </View>
                  </View>

                  <View style={styles.videoMetaRow}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <ThemedText variant="cardTitle" numberOfLines={2}>
                        {vid.title}
                      </ThemedText>
                      <ThemedText variant="caption">
                        Raoprime · {vid.tag ?? formatCompactViews(vid.views)}
                      </ThemedText>
                    </View>
                    <Ionicons name="open-outline" size={16} color={Colors.textSecondary} />
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      ) : null}

      {/* Compact Non-Profit Charter & Metrics Footer */}
      {showCharter ? (
        <View style={styles.section}>
          <View style={styles.charterBox}>
            <ThemedText variant="sectionTitle">Baaki iska dil bada hai.</ThemedText>
            <ThemedText variant="subhead">
              Non-profit studio house · Artists keep 100% copyright &amp; ₹0 studio fees.
            </ThemedText>

            <View style={styles.metricsRow}>
              <View style={styles.metricCell}>
                <ThemedText variant="metric">100%</ThemedText>
                <ThemedText variant="caption">Master rights</ThemedText>
              </View>
              <View style={styles.metricDivider} />
              <View style={styles.metricCell}>
                <ThemedText variant="metric">₹0</ThemedText>
                <ThemedText variant="caption">Studio fee</ThemedText>
              </View>
              <View style={styles.metricDivider} />
              <View style={styles.metricCell}>
                <ThemedText variant="metric">4-Stem</ThemedText>
                <ThemedText variant="caption">Lossless mix</ThemedText>
              </View>
            </View>
          </View>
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
    gap: Spacing.xl,
  },
  topFilterBar: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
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
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderSubtle,
  },
  heroSection: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
  },
  heroFrame: {
    borderRadius: Radii.xl,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: Colors.surface,
    boxShadow: Shadows.card,
  },
  heroImage: {
    width: '100%',
    aspectRatio: 16 / 9,
  },
  heroOverlayBottom: {
    position: 'absolute',
    bottom: Spacing.sm,
    left: Spacing.sm,
    right: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroTagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 15, 17, 0.86)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
  },
  heroDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  studioTagText: {
    color: Colors.textPrimary,
    fontSize: 11,
  },
  heroCopy: {
    gap: Spacing.sm,
  },
  compactHeadline: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 21,
    lineHeight: 27,
    letterSpacing: -0.35,
    color: Colors.textPrimary,
  },
  heroActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  primaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.accentWhite,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    borderRadius: Radii.pill,
  },
  primaryPillText: {
    color: Colors.textInverse,
    fontSize: 13.5,
  },
  secondaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
  },
  secondaryPillText: {
    color: Colors.textPrimary,
    fontSize: 13.5,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.md,
    borderCurve: 'continuous',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    marginTop: Spacing.xs,
  },
  metricCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  metricDivider: {
    width: StyleSheet.hairlineWidth,
    height: 26,
    backgroundColor: Colors.borderLight,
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
    paddingVertical: 7,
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
