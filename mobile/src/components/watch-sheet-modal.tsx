import React, { useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { BrandAssets } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { Colors, Fonts, HairlineWidth, Radii, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatCompactViews, splitYoutubeFeed } from '../utils/message-helpers';
import { CommentsPanel } from './comments-drawer';
import { EmbedVideoFrame } from './embed-video-frame';
import { StudioImage } from './studio-image';
import {
  HairlineDivider,
  TactilePressable,
  useDeviceInsets,
} from './ui-primitives';
import { VerifiedBadge } from './verified-badge';

/**
 * Genuine YouTube Watch Player (`v5.2.0`):
 * - Stays continuously mounted across Watch <-> Mini-Player without interrupting playback.
 * - Swipe down or tap `v` minimizes cleanly into a docked YouTube Mini Video Bar above tabs
 *   while leaving Home, Music, Chat & You 100% scrollable and clickable underneath.
 * - Includes Channel Subscribe pill, Like button, Horizontal Action chips, and Up Next queue.
 */
export function WatchSheetModal() {
  const insets = useDeviceInsets();
  const {
    activeWatchVideo,
    setActiveWatchVideo,
    isWatchMinimized,
    setWatchMinimized,
    subscribedToChannel,
    toggleSubscribeChannel,
    likedVideoIds,
    toggleLikeVideo,
    serverState,
    youtubeFeed,
    setActiveTab,
    showToast,
  } = useApp();
  const { playMusicTrack } = useAudioStudio();

  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [commentsExpanded, setCommentsExpanded] = useState(false);
  const swipeDismissY = useRef(new Animated.Value(0)).current;
  const minimizeRef = useRef(() => setWatchMinimized(true));
  minimizeRef.current = () => setWatchMinimized(true);

  const dragResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gs) =>
          gs.dy > 10 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.4,
        onPanResponderMove: (_, gs) => {
          swipeDismissY.setValue(Math.max(0, gs.dy));
        },
        onPanResponderRelease: (_, gs) => {
          if (gs.dy > 95 || gs.vy > 0.65) {
            Animated.timing(swipeDismissY, {
              toValue: 420,
              duration: 150,
              useNativeDriver: true,
            }).start(() => {
              swipeDismissY.setValue(0);
              minimizeRef.current();
            });
          } else {
            Animated.spring(swipeDismissY, {
              toValue: 0,
              damping: 22,
              stiffness: 260,
              useNativeDriver: true,
            }).start();
          }
        },
        onPanResponderTerminate: () => {
          Animated.spring(swipeDismissY, {
            toValue: 0,
            damping: 22,
            stiffness: 260,
            useNativeDriver: true,
          }).start();
        },
      }),
    [swipeDismissY],
  );

  const { videos } = useMemo(() => splitYoutubeFeed(youtubeFeed), [youtubeFeed]);

  if (!activeWatchVideo) {
    return null;
  }

  const upNext = videos.filter((v) => v.id !== activeWatchVideo.id);
  const channel = youtubeFeed?.channel;
  const isLiked = likedVideoIds.includes(activeWatchVideo.id);
  const tabBarHeight = 56 + Math.max(insets.bottom, 6);

  const openExternalYoutube = () => {
    WebBrowser.openBrowserAsync(
      `https://www.youtube.com/watch?v=${activeWatchVideo.id}`,
    ).catch(() => {});
  };

  const shareVideoLink = async () => {
    triggerSelectionHaptic();
    await Clipboard.setStringAsync(`raoprime://video/${activeWatchVideo.id}`);
    showToast('Copied Raoprime video link');
  };

  const listenAudioOnly = () => {
    playMusicTrack(
      {
        id: activeWatchVideo.id,
        title: activeWatchVideo.title,
        artist: 'Raoprime',
        thumbnail: activeWatchVideo.thumbnail,
        duration: activeWatchVideo.duration,
        plays: activeWatchVideo.views || 0,
        showPlays: activeWatchVideo.showViews,
        ytMusicUrl: `https://music.youtube.com/watch?v=${activeWatchVideo.id}`,
      },
      undefined,
      true,
    );
  };

  return (
    <View
      style={
        isWatchMinimized
          ? [styles.miniDockShell, { bottom: tabBarHeight }]
          : styles.expandedShell
      }
      pointerEvents="box-none"
    >
      {isWatchMinimized ? (
        <View style={styles.miniRow}>
          <Pressable
            onPress={() => setWatchMinimized(false)}
            style={styles.miniThumbWrap}
            accessibilityRole="button"
            accessibilityLabel="Expand video player"
          >
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <EmbedVideoFrame
                key={activeWatchVideo.id}
                videoId={activeWatchVideo.id}
                serverBaseUrl={serverState.resolvedUrl}
                posterUri={activeWatchVideo.thumbnail}
              />
            </View>
          </Pressable>

          <Pressable
            onPress={() => setWatchMinimized(false)}
            style={styles.miniTextCol}
            accessibilityRole="button"
            accessibilityLabel={`Resume watching ${activeWatchVideo.title}`}
          >
            <Text style={styles.miniTitle} numberOfLines={1}>
              {activeWatchVideo.title}
            </Text>
            <Text style={styles.miniSub} numberOfLines={1}>
              Raoprime · Playing video
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setWatchMinimized(false)}
            hitSlop={8}
            style={styles.miniActionBtn}
            accessibilityRole="button"
            accessibilityLabel="Maximize video"
          >
            <Feather name="chevron-up" size={19} color={Colors.textPrimary} />
          </Pressable>

          <Pressable
            onPress={() => setActiveWatchVideo(null)}
            hitSlop={8}
            style={styles.miniActionBtn}
            accessibilityRole="button"
            accessibilityLabel="Close video player"
          >
            <Feather name="x" size={19} color={Colors.textSecondary} />
          </Pressable>
        </View>
      ) : (
        <Animated.View
          style={[
            styles.expandedInner,
            { paddingBottom: Math.max(insets.bottom, 12) },
            {
              transform: [{ translateY: swipeDismissY }],
              opacity: dragResponder ? swipeDismissY.interpolate({
                inputRange: [0, 320],
                outputRange: [1, 0.35],
                extrapolate: 'clamp',
              }) : 1,
            },
          ]}
        >
          {/* Edge-to-Edge 16:9 Video Player with Swipe-Down-to-Minimize */}
          <View {...dragResponder.panHandlers} style={styles.playerBox}>
            <EmbedVideoFrame
              key={activeWatchVideo.id}
              videoId={activeWatchVideo.id}
              serverBaseUrl={serverState.resolvedUrl}
              posterUri={activeWatchVideo.thumbnail}
            />
            <Pressable
              onPress={() => setWatchMinimized(true)}
              style={styles.minimizeBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Minimize watch player"
            >
              <Feather name="chevron-down" size={20} color={Colors.accentWhite} />
            </Pressable>
            <Pressable
              onPress={() => setActiveWatchVideo(null)}
              style={styles.closeTopBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close watch player"
            >
              <Feather name="x" size={17} color={Colors.accentWhite} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
            {/* Title + Expandable Stats Line */}
            <Pressable
              onPress={() => setDetailsExpanded((v) => !v)}
              style={styles.metaBlock}
              accessibilityRole="button"
            >
              <Text style={styles.videoTitle} numberOfLines={detailsExpanded ? 4 : 2}>
                {activeWatchVideo.title}
              </Text>
              <Text style={styles.videoMeta}>
                {formatCompactViews(activeWatchVideo.views)}
                {activeWatchVideo.published ? ` · ${activeWatchVideo.published}` : ''}
                {activeWatchVideo.duration ? ` · ${activeWatchVideo.duration}` : ''}
                {detailsExpanded ? '   less' : '   ...more'}
              </Text>
              {detailsExpanded ? (
                <Text style={styles.expandedDesc}>
                  Official @raoprime release · 100% independent creator rights · Zero ads or paywalls.
                </Text>
              ) : null}
            </Pressable>

            {/* Channel Bar + Subscribe Pill */}
            <View style={styles.channelRow}>
              <View style={styles.avatarWrap}>
                <StudioImage source={BrandAssets.logo} style={styles.avatar} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.channelNameRow}>
                  <Text style={styles.channelName}>Raoprime</Text>
                  <VerifiedBadge size={13} color={Colors.accentBlue} />
                </View>
                <Text style={styles.subCount}>
                  {channel?.subscribers || '5.97K+'} subscribers · {channel?.videoCount || '633+'} videos
                </Text>
              </View>
              <Pressable
                onPress={() => toggleSubscribeChannel()}
                style={[styles.subPill, subscribedToChannel && styles.subPillActive]}
                accessibilityRole="button"
                accessibilityLabel={subscribedToChannel ? 'Subscribed' : 'Subscribe'}
              >
                <Feather
                  name={subscribedToChannel ? 'bell' : 'plus'}
                  size={13}
                  color={subscribedToChannel ? Colors.textPrimary : Colors.background}
                />
                <Text style={[styles.subPillText, subscribedToChannel && styles.subPillTextActive]}>
                  {subscribedToChannel ? 'Subscribed' : 'Subscribe'}
                </Text>
              </Pressable>
            </View>

            {/* YouTube Horizontal Scrollable Pill Strip */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.actionChipsRow}
            >
              <TactilePressable
                onPress={() => toggleLikeVideo(activeWatchVideo.id)}
                style={[styles.actionChip, isLiked && styles.actionChipActive]}
              >
                <Feather
                  name="thumbs-up"
                  size={15}
                  color={isLiked ? Colors.background : Colors.textPrimary}
                />
                <Text style={[styles.actionChipText, isLiked && styles.actionChipTextActive]}>
                  {isLiked ? 'Liked' : 'Like'}
                </Text>
              </TactilePressable>

              <TactilePressable onPress={shareVideoLink} style={styles.actionChip}>
                <Feather name="share-2" size={15} color={Colors.textPrimary} />
                <Text style={styles.actionChipText}>Share</Text>
              </TactilePressable>

              <TactilePressable onPress={listenAudioOnly} style={styles.actionChip}>
                <Feather name="headphones" size={15} color={Colors.textPrimary} />
                <Text style={styles.actionChipText}>Audio Mode</Text>
              </TactilePressable>

              <TactilePressable
                onPress={() => {
                  setWatchMinimized(true);
                  setActiveTab('chat');
                }}
                style={styles.actionChip}
              >
                <Feather name="message-circle" size={15} color={Colors.textPrimary} />
                <Text style={styles.actionChipText}>Chat</Text>
              </TactilePressable>

              <TactilePressable onPress={openExternalYoutube} style={styles.actionChip}>
                <Feather name="external-link" size={15} color={Colors.textPrimary} />
                <Text style={styles.actionChipText}>YouTube</Text>
              </TactilePressable>
            </ScrollView>

            {/* Compact Collapsible Comments Teaser Bar */}
            <View style={styles.commentsBox}>
              <Pressable
                onPress={() => setCommentsExpanded((v) => !v)}
                style={styles.commentsTeaserBtn}
                accessibilityRole="button"
              >
                <View style={styles.commentsTeaserHead}>
                  <Text style={styles.commentsTeaserTitle}>Comments</Text>
                  <Feather
                    name={commentsExpanded ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color={Colors.textSecondary}
                  />
                </View>
                {!commentsExpanded ? (
                  <Text style={styles.commentsTeaserSub}>Tap to view or add a comment</Text>
                ) : null}
              </Pressable>
              {commentsExpanded ? (
                <CommentsPanel mediaId={activeWatchVideo.id} maxListCount={25} />
              ) : null}
            </View>

            {/* Up Next Video Feed */}
            {upNext.length > 0 ? (
              <View style={styles.upNextSection}>
                <HairlineDivider />
                <Text style={styles.upNextHeading}>Up Next</Text>
                {upNext.map((vid) => (
                  <TactilePressable
                    key={vid.id}
                    scaleTo={0.985}
                    onPress={() => setActiveWatchVideo(vid)}
                    style={styles.upNextCard}
                  >
                    <View style={styles.upNextThumbWrap}>
                      <StudioImage
                        source={{ uri: vid.thumbnail }}
                        style={styles.upNextThumb}
                        contentFit="cover"
                      />
                      {vid.duration ? (
                        <View style={styles.durBadge}>
                          <Text style={styles.durText}>{vid.duration}</Text>
                        </View>
                      ) : null}
                    </View>
                    <View style={styles.upNextMeta}>
                      <Text style={styles.upNextTitle} numberOfLines={2}>
                        {vid.title}
                      </Text>
                      <Text style={styles.upNextSub} numberOfLines={1}>
                        Raoprime · {formatCompactViews(vid.views)}
                      </Text>
                    </View>
                  </TactilePressable>
                ))}
              </View>
            ) : null}
          </ScrollView>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  expandedShell: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 45,
    backgroundColor: Colors.background,
  },
  expandedInner: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  miniDockShell: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 60,
    zIndex: 40,
    backgroundColor: Colors.surfaceElevated,
    borderTopWidth: HairlineWidth,
    borderTopColor: Colors.hairlineStrong,
  },
  miniRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniThumbWrap: {
    width: 106,
    height: 60,
    backgroundColor: '#000',
    position: 'relative',
    overflow: 'hidden',
  },
  miniTextCol: {
    flex: 1,
    paddingHorizontal: 10,
    gap: 2,
  },
  miniTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  miniSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  miniActionBtn: {
    width: 40,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerBox: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
    position: 'relative',
  },
  minimizeBtn: {
    position: 'absolute',
    top: 10,
    left: 12,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(8, 8, 10, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeTopBtn: {
    position: 'absolute',
    top: 10,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(8, 8, 10, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingBottom: Spacing.xxxl,
    gap: Spacing.md,
  },
  metaBlock: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: 4,
  },
  videoTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 17.5,
    lineHeight: 23,
    color: Colors.textPrimary,
  },
  videoMeta: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  expandedDesc: {
    marginTop: 6,
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    lineHeight: 18,
    color: Colors.textMuted,
  },
  channelRow: {
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: 'hidden',
  },
  avatar: {
    width: 36,
    height: 36,
  },
  channelNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  channelName: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  subCount: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  subPill: {
    height: 32,
    paddingHorizontal: 13,
    borderRadius: 999,
    backgroundColor: Colors.accentWhite,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  subPillActive: {
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
  },
  subPillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.background,
  },
  subPillTextActive: {
    color: Colors.textPrimary,
  },
  actionChipsRow: {
    paddingHorizontal: Spacing.lg,
    gap: 8,
  },
  actionChip: {
    height: 34,
    paddingHorizontal: 13,
    borderRadius: 999,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionChipActive: {
    backgroundColor: Colors.accentWhite,
    borderColor: Colors.accentWhite,
  },
  actionChipText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  actionChipTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.background,
  },
  upNextSection: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
    marginTop: 4,
  },
  commentsBox: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 2,
    gap: Spacing.sm,
  },
  commentsTeaserBtn: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: Radii.lg,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 3,
  },
  commentsTeaserHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  commentsTeaserTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  commentsTeaserSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  upNextHeading: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  upNextCard: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  upNextThumbWrap: {
    width: 144,
    aspectRatio: 16 / 9,
    borderRadius: Radii.sm,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    position: 'relative',
  },
  upNextThumb: {
    width: '100%',
    height: '100%',
  },
  durBadge: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    backgroundColor: 'rgba(8, 8, 10, 0.85)',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 3,
  },
  durText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 10,
    color: Colors.accentWhite,
  },
  upNextMeta: {
    flex: 1,
    gap: 4,
  },
  upNextTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    lineHeight: 18,
    color: Colors.textPrimary,
  },
  upNextSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
});
