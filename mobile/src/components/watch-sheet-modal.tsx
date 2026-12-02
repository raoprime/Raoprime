import React, { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandAssets } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { Colors, Fonts, Radii, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatCompactViews, splitYoutubeFeed } from '../utils/message-helpers';
import { EmbedVideoFrame } from './embed-video-frame';
import { StudioImage } from './studio-image';
import { VerifiedBadge } from './verified-badge';

/**
 * YouTube-native Watch screen with embedded playback, channel strip, action rail,
 * Mix Lab shortcut, and Up Next queue.
 */
export function WatchSheetModal() {
  const {
    activeWatchVideo,
    setActiveWatchVideo,
    serverState,
    youtubeFeed,
    setActiveTab,
    showToast,
  } = useApp();
  const { setFullPlayerOpen } = useAudioStudio();

  const { videos } = useMemo(() => splitYoutubeFeed(youtubeFeed), [youtubeFeed]);

  if (!activeWatchVideo) {
    return null;
  }

  const upNext = videos.filter((v) => v.id !== activeWatchVideo.id);
  const channel = youtubeFeed?.channel;

  const openExternalYoutube = () => {
    triggerSelectionHaptic();
    WebBrowser.openBrowserAsync(
      `https://www.youtube.com/watch?v=${activeWatchVideo.id}`,
    ).catch(() => {});
  };

  const shareVideoLink = async () => {
    triggerSelectionHaptic();
    await Clipboard.setStringAsync(`https://www.youtube.com/watch?v=${activeWatchVideo.id}`);
    showToast('Copied video link');
  };

  return (
    <Modal
      visible={Boolean(activeWatchVideo)}
      animationType="slide"
      transparent={false}
      onRequestClose={() => setActiveWatchVideo(null)}
    >
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        {/* Top 16:9 In-App Video Player */}
        <View style={styles.playerBox}>
          <EmbedVideoFrame
            key={activeWatchVideo.id}
            videoId={activeWatchVideo.id}
            serverBaseUrl={serverState.resolvedUrl}
            posterUri={activeWatchVideo.thumbnail}
          />
          <Pressable
            onPress={() => setActiveWatchVideo(null)}
            style={styles.minimizeBtn}
            accessibilityRole="button"
            accessibilityLabel="Minimize watch player"
          >
            <Ionicons name="chevron-down" size={22} color={Colors.accentWhite} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
          {/* Video Title & Metadata */}
          <View style={styles.metaBlock}>
            <Text style={styles.videoTitle}>{activeWatchVideo.title}</Text>
            <Text style={styles.videoMeta}>
              {formatCompactViews(activeWatchVideo.views)}
              {activeWatchVideo.tag ? ` · ${activeWatchVideo.tag}` : ''}
              {activeWatchVideo.duration ? ` · ${activeWatchVideo.duration}` : ''}
            </Text>
          </View>

          {/* Channel Row */}
          <View style={styles.channelRow}>
            <View style={styles.channelLeft}>
              <View style={styles.avatarWrap}>
                <StudioImage source={BrandAssets.logo} style={styles.avatar} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.channelNameRow}>
                  <Text style={styles.channelName}>Raoprime</Text>
                  <VerifiedBadge size={14} color={Colors.accentBlue} />
                </View>
                <Text style={styles.subCount}>
                  {channel?.subscribers || '5.96K+'} subscribers · {channel?.videoCount || '632+'} videos
                </Text>
              </View>
            </View>

            <Pressable
              onPress={openExternalYoutube}
              style={({ pressed }) => [styles.ytPill, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.ytPillText}>YouTube</Text>
            </Pressable>
          </View>

          {/* Horizontal Action Rail */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.actionsRail}
          >
            <Pressable
              onPress={() => {
                setActiveWatchVideo(null);
                setActiveTab('chat');
              }}
              style={styles.actionPill}
            >
              <Ionicons name="chatbubble-ellipses-outline" size={16} color={Colors.textPrimary} />
              <Text style={styles.actionText}>Ask Producer</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setActiveWatchVideo(null);
                setFullPlayerOpen(true);
              }}
              style={styles.actionPill}
            >
              <Ionicons name="options-outline" size={16} color={Colors.accentBlue} />
              <Text style={styles.actionText}>4-Stem Mix Lab</Text>
            </Pressable>

            <Pressable onPress={shareVideoLink} style={styles.actionPill}>
              <Ionicons name="share-social-outline" size={16} color={Colors.textPrimary} />
              <Text style={styles.actionText}>Share</Text>
            </Pressable>

            <Pressable onPress={openExternalYoutube} style={styles.actionPill}>
              <Ionicons name="open-outline" size={16} color={Colors.textPrimary} />
              <Text style={styles.actionText}>Open App</Text>
            </Pressable>
          </ScrollView>

          {/* Up Next Queue */}
          {upNext.length > 0 ? (
            <View style={styles.upNextSection}>
              <Text style={styles.upNextHeading}>Up Next</Text>
              {upNext.map((vid) => (
                <Pressable
                  key={vid.id}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setActiveWatchVideo(vid);
                  }}
                  style={({ pressed }) => [styles.upNextCard, pressed && { opacity: 0.84 }]}
                >
                  <View style={styles.upNextThumbWrap}>
                    <StudioImage source={{ uri: vid.thumbnail }} style={styles.upNextThumb} />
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
                </Pressable>
              ))}
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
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
    left: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(9, 9, 11, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  metaBlock: {
    gap: 4,
  },
  videoTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 18,
    lineHeight: 24,
    color: Colors.textPrimary,
  },
  videoMeta: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  channelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  channelLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    overflow: 'hidden',
  },
  avatar: {
    width: 38,
    height: 38,
  },
  channelNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  channelName: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14.5,
    color: Colors.textPrimary,
  },
  subCount: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  ytPill: {
    backgroundColor: Colors.accentWhite,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  ytPillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textInverse,
  },
  actionsRail: {
    gap: 8,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: Colors.chipSurface,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radii.pill,
  },
  actionText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  upNextSection: {
    gap: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderSubtle,
  },
  upNextHeading: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  upNextCard: {
    gap: 8,
  },
  upNextThumbWrap: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: Radii.md,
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
    right: 8,
    bottom: 8,
    backgroundColor: 'rgba(9, 9, 11, 0.85)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  durText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11,
    color: Colors.accentWhite,
  },
  upNextMeta: {
    gap: 2,
  },
  upNextTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    lineHeight: 19,
    color: Colors.textPrimary,
  },
  upNextSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
});
