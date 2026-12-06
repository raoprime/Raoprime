import React, { useMemo, useRef } from 'react';
import { Animated, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { BrandAssets } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { Colors, Fonts, HairlineWidth, Radii, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatCompactViews, splitYoutubeFeed } from '../utils/message-helpers';
import { EmbedVideoFrame } from './embed-video-frame';
import { StudioImage } from './studio-image';
import { HairlineDivider, ModalSafeContainer, TactilePressable } from './ui-primitives';
import { VerifiedBadge } from './verified-badge';

/**
 * Clean Studio Watch Sheet with hardware-layered video playback, equal 4-tool hairline
 * action strip (zero overflow pills), and Up Next release list.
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

  const swipeDismissY = useRef(new Animated.Value(0)).current;
  const closeWatchRef = useRef(() => setActiveWatchVideo(null));
  closeWatchRef.current = () => setActiveWatchVideo(null);

  const dragResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gs) =>
          gs.dy > 10 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.4,
        onPanResponderMove: (_, gs) => {
          swipeDismissY.setValue(Math.max(0, gs.dy));
        },
        onPanResponderRelease: (_, gs) => {
          if (gs.dy > 105 || gs.vy > 0.65) {
            Animated.timing(swipeDismissY, {
              toValue: 460,
              duration: 160,
              useNativeDriver: true,
            }).start(() => {
              swipeDismissY.setValue(0);
              closeWatchRef.current();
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

  const openExternalYoutube = () => {
    WebBrowser.openBrowserAsync(
      `https://www.youtube.com/watch?v=${activeWatchVideo.id}`,
    ).catch(() => {});
  };

  const shareVideoLink = async () => {
    triggerSelectionHaptic();
    await Clipboard.setStringAsync(`https://www.youtube.com/watch?v=${activeWatchVideo.id}`);
    showToast('Copied link');
  };

  return (
    <Modal
      visible={Boolean(activeWatchVideo)}
      animationType="slide"
      transparent={false}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => setActiveWatchVideo(null)}
    >
      <ModalSafeContainer style={styles.root}>
        <Animated.View
          style={[
            { flex: 1 },
            {
              transform: [{ translateY: swipeDismissY }],
              opacity: swipeDismissY.interpolate({
                inputRange: [0, 320],
                outputRange: [1, 0.35],
                extrapolate: 'clamp',
              }),
            },
          ]}
        >
        {/* Top 16:9 In-App Video Frame (Swipe down to minimize) */}
        <View {...dragResponder.panHandlers} style={styles.playerBox}>
          <EmbedVideoFrame
            key={activeWatchVideo.id}
            videoId={activeWatchVideo.id}
            serverBaseUrl={serverState.resolvedUrl}
            posterUri={activeWatchVideo.thumbnail}
          />
          <Pressable
            onPress={() => setActiveWatchVideo(null)}
            style={styles.minimizeBtn}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Minimize watch player"
          >
            <Feather name="chevron-down" size={20} color={Colors.accentWhite} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
          <View style={styles.metaBlock}>
            <Text style={styles.videoTitle}>{activeWatchVideo.title}</Text>
            <Text style={styles.videoMeta}>
              {formatCompactViews(activeWatchVideo.views)}
              {activeWatchVideo.tag ? ` · ${activeWatchVideo.tag}` : ''}
              {activeWatchVideo.duration ? ` · ${activeWatchVideo.duration}` : ''}
            </Text>
          </View>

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
                {channel?.subscribers || '5.96K+'} subscribers · {channel?.videoCount || '632+'} videos
              </Text>
            </View>
          </View>

          {/* Balanced 4-Column Hairline Tool Bar (no clipped pill scroll) */}
          <View style={styles.toolsBar}>
            <TactilePressable
              onPress={() => {
                setActiveWatchVideo(null);
                setActiveTab('chat');
              }}
              style={styles.toolCell}
            >
              <Feather name="message-circle" size={17} color={Colors.textPrimary} />
              <Text style={styles.toolText}>Desk</Text>
            </TactilePressable>

            <View style={styles.toolRule} />

            <TactilePressable
              onPress={() => {
                setActiveWatchVideo(null);
                setFullPlayerOpen(true);
              }}
              style={styles.toolCell}
            >
              <Feather name="sliders" size={17} color={Colors.textPrimary} />
              <Text style={styles.toolText}>Mix Lab</Text>
            </TactilePressable>

            <View style={styles.toolRule} />

            <TactilePressable onPress={shareVideoLink} style={styles.toolCell}>
              <Feather name="share-2" size={17} color={Colors.textPrimary} />
              <Text style={styles.toolText}>Share</Text>
            </TactilePressable>

            <View style={styles.toolRule} />

            <TactilePressable onPress={openExternalYoutube} style={styles.toolCell}>
              <Feather name="external-link" size={17} color={Colors.textSecondary} />
              <Text style={[styles.toolText, { color: Colors.textSecondary }]}>YouTube</Text>
            </TactilePressable>
          </View>

          {upNext.length > 0 ? (
            <View style={styles.upNextSection}>
              <HairlineDivider />
              <Text style={styles.upNextHeading}>Up Next</Text>
              {upNext.map((vid, idx) => (
                <View key={vid.id}>
                  <TactilePressable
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
                  {idx < upNext.length - 1 ? (
                    <HairlineDivider style={{ marginTop: Spacing.md }} />
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
        </ScrollView>
        </Animated.View>
      </ModalSafeContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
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
    left: 12,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(8, 8, 10, 0.72)',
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
  channelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    overflow: 'hidden',
  },
  avatar: {
    width: 34,
    height: 34,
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
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  toolsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    backgroundColor: Colors.surface,
    paddingVertical: 10,
  },
  toolCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  toolText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
    color: Colors.textPrimary,
  },
  toolRule: {
    width: HairlineWidth,
    height: 24,
    backgroundColor: Colors.hairline,
  },
  upNextSection: {
    gap: Spacing.md,
  },
  upNextHeading: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 15.5,
    color: Colors.textPrimary,
    paddingTop: Spacing.xs,
  },
  upNextCard: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  upNextThumbWrap: {
    width: 132,
    height: 74,
    borderRadius: Radii.sm,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    position: 'relative',
  },
  upNextThumb: {
    width: '100%',
    height: '100%',
  },
  durBadge: {
    position: 'absolute',
    right: 5,
    bottom: 5,
    backgroundColor: 'rgba(8, 8, 10, 0.86)',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 3,
  },
  durText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 10,
    color: Colors.accentWhite,
    fontVariant: ['tabular-nums'],
  },
  upNextMeta: {
    flex: 1,
    gap: 3,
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
