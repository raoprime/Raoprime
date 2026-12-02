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

export function HomeScreen() {
  const { youtubeFeed, youtubeLoading, youtubeError, refreshYoutube, setActiveTab } = useApp();
  const {
    currentTrackIndex,
    isPlaying,
    selectTrack,
    togglePlayPause,
    setFullPlayerOpen,
  } = useAudioStudio();

  const [ytTab, setYtTab] = useState<'featured' | 'latest'>('featured');
  const [refreshing, setRefreshing] = useState(false);
  const { width: winWidth } = useWindowDimensions();
  const contentWidth = Math.max(280, winWidth - Spacing.lg * 2);
  const heroHeight = Math.min(210, Math.round(contentWidth * (9 / 16)));
  const videoThumbHeight = Math.min(240, Math.round(contentWidth * (9 / 16)));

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
      {/* Hero Studio Section (Zero gradient clutter, tactile architectural craft) */}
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
          <View style={styles.heroOverlayTop}>
            <View style={styles.studioTag}>
              <ThemedText variant="caption" style={styles.studioTagText}>
                Studio A · Mastering Suite
              </ThemedText>
            </View>
            <View
              style={[
                styles.liveBadge,
                { backgroundColor: isPlaying ? Colors.accentRed : 'rgba(15,15,15,0.82)' },
              ]}
            >
              <ThemedText variant="caption" style={styles.liveBadgeText}>
                {isPlaying ? 'Playing live' : 'Ready'}
              </ThemedText>
            </View>
          </View>
        </Pressable>

        <View style={styles.heroCopy}>
          <ThemedText variant="caption" style={styles.kicker}>
            INDEPENDENT NON-PROFIT MUSIC HOUSE
          </ThemedText>
          <ThemedText variant="heroTitle">
            Music made with heart. Kept free for everyone.
          </ThemedText>
          <ThemedText variant="subhead">
            Free mixing, lossless 4-stem masters, and direct producer collaboration — artists retain
            100% ownership.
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
                size={16}
                color={Colors.textInverse}
              />
              <ThemedText variant="cardTitle" style={styles.primaryPillText}>
                {isPlaying ? 'Pause playback' : 'Listen to preview'}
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
                size={16}
                color={Colors.textPrimary}
              />
              <ThemedText variant="cardTitle" style={styles.secondaryPillText}>
                Producer chat
              </ThemedText>
            </Pressable>
          </View>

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
              <ThemedText variant="metric">
                {youtubeFeed?.channel?.subscribers ?? '5.95K+'}
              </ThemedText>
              <ThemedText variant="caption">YouTube subscribers</ThemedText>
            </View>
          </View>
        </View>
      </View>

      {/* 4-Stem Soundstage Carousel */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <ThemedText variant="sectionTitle">Releases &amp; Soundstage</ThemedText>
            <ThemedText variant="caption">
              Tap any release to audition or open the 4-Stem Mix Lab.
            </ThemedText>
          </View>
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
                  <View style={styles.stemPill}>
                    <ThemedText variant="caption" style={styles.stemPillText}>
                      4 Stems
                    </ThemedText>
                  </View>
                  <View style={styles.playOverlayBadge}>
                    <Ionicons
                      name={active && isPlaying ? 'pause' : 'play'}
                      size={16}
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

      {/* Open Charter Comparison */}
      <View style={styles.section}>
        <View style={styles.charterBox}>
          <ThemedText variant="caption" style={styles.kicker}>
            OPEN CHARTER
          </ThemedText>
          <ThemedText variant="sectionTitle">Baaki iska dil bada hai.</ThemedText>
          <ThemedText variant="subhead">
            Commercial deals lock copyright and take up to 80% of royalties. Raoprime runs strictly
            non-profit so creators keep 100%.
          </ThemedText>

          <View style={styles.charterGrid}>
            <View style={styles.charterCell}>
              <ThemedText variant="caption">Commercial 80/20</ThemedText>
              <ThemedText variant="cardTitle" style={{ color: Colors.textSecondary }}>
                You keep 20%
              </ThemedText>
            </View>
            <View style={[styles.charterCell, styles.charterCellHighlight]}>
              <ThemedText variant="caption" style={{ color: Colors.accentBlue }}>
                Raoprime Charter
              </ThemedText>
              <ThemedText variant="cardTitle" style={{ color: Colors.accentBlue }}>
                You keep 100%
              </ThemedText>
            </View>
          </View>
        </View>
      </View>

      {/* @raoprime Broadcast Feed (4-state resilient data shelf) */}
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
                {youtubeFeed?.channel?.handle ?? '@raoprime'} ·{' '}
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
                  {tabKey === 'featured' ? 'Featured' : 'Latest uploads'}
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    paddingBottom: 120,
    gap: Spacing.xxl,
  },
  heroSection: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    gap: Spacing.lg,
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
  heroOverlayTop: {
    position: 'absolute',
    top: Spacing.md,
    left: Spacing.md,
    right: Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  studioTag: {
    backgroundColor: 'rgba(15, 15, 15, 0.82)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  studioTagText: {
    color: Colors.textPrimary,
    fontSize: 11,
  },
  liveBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  liveBadgeText: {
    color: Colors.accentWhite,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
  },
  heroCopy: {
    gap: Spacing.md,
  },
  kicker: {
    letterSpacing: 1.1,
    color: Colors.textMuted,
    fontSize: 10.5,
  },
  heroActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  primaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.accentWhite,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 11,
    borderRadius: Radii.pill,
  },
  primaryPillText: {
    color: Colors.textInverse,
    fontSize: 13.5,
  },
  secondaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surfaceElevated,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 11,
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
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderCurve: 'continuous',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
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
