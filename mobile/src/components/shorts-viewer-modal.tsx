import React, { useMemo, useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { BrandAssets, CURATED_SHORTS_FALLBACK } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { Colors, Fonts, HairlineWidth, Radii, Spacing, WebInputReset } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatHighlightedViews, splitYoutubeFeed } from '../utils/message-helpers';
import { CommentsPanel } from './comments-drawer';
import { EmbedVideoFrame } from './embed-video-frame';
import { StudioImage } from './studio-image';
import { HairlineDivider, ModalSafeContainer } from './ui-primitives';
import { VerifiedBadge } from './verified-badge';

/**
 * Unobstructed Portrait Clips Viewer:
 * Dedicated matte top bar + clean 9:16 video stage + structured studio footer below
 * so native player controls NEVER overlap app titles, symbols, or Android's gesture bar.
 */
export function ShortsViewerModal() {
  const {
    activeShortIndex,
    setActiveShortIndex,
    youtubeFeed,
    serverState,
    likedVideoIds,
    toggleLikeVideo,
    subscribedToChannel,
    toggleSubscribeChannel,
    setActiveTab,
    showToast,
  } = useApp();

  const { height: winHeight } = useWindowDimensions();
  const [measuredHeight, setMeasuredHeight] = useState(0);
  const [muted, setMuted] = useState(false);
  const [commentsShortId, setCommentsShortId] = useState<string | null>(null);

  const setActiveShortIdxRef = useRef(setActiveShortIndex);
  setActiveShortIdxRef.current = setActiveShortIndex;
  const viewabilityConfigRef = useRef({ itemVisiblePercentThreshold: 75 });
  const onViewableItemsChangedRef = useRef(
    ({ viewableItems }: { viewableItems: Array<{ index?: number | null; isViewable?: boolean }> }) => {
      const top = viewableItems[0];
      if (top && typeof top.index === 'number') {
        setActiveShortIdxRef.current(top.index);
      }
    },
  );

  const dismissY = useRef(new Animated.Value(0)).current;
  const closeShortsRef = useRef(() => setActiveShortIndex(null));
  closeShortsRef.current = () => setActiveShortIndex(null);

  const headerSwipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gs) =>
          gs.dy > 8 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.4,
        onPanResponderMove: (_, gs) => dismissY.setValue(Math.max(0, gs.dy)),
        onPanResponderRelease: (_, gs) => {
          if (gs.dy > 80 || gs.vy > 0.6) {
            Animated.timing(dismissY, {
              toValue: 440,
              duration: 150,
              useNativeDriver: true,
            }).start(() => {
              dismissY.setValue(0);
              closeShortsRef.current();
            });
          } else {
            Animated.spring(dismissY, {
              toValue: 0,
              damping: 22,
              stiffness: 280,
              useNativeDriver: true,
            }).start();
          }
        },
        onPanResponderTerminate: () => {
          Animated.spring(dismissY, {
            toValue: 0,
            damping: 22,
            stiffness: 280,
            useNativeDriver: true,
          }).start();
        },
      }),
    [dismissY],
  );

  const shorts = useMemo(() => {
    const split = splitYoutubeFeed(youtubeFeed);
    return split.shorts.length > 0 ? split.shorts : CURATED_SHORTS_FALLBACK;
  }, [youtubeFeed]);

  if (activeShortIndex === null) {
    return null;
  }

  const currentIdx = Math.max(0, Math.min(shorts.length - 1, activeShortIndex));
  const slideHeight = measuredHeight > 280 ? measuredHeight : Math.max(460, winHeight - 180);

  return (
    <Modal
      visible={activeShortIndex !== null}
      animationType="slide"
      transparent={false}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => setActiveShortIndex(null)}
    >
      <ModalSafeContainer style={styles.root}>
        <Animated.View
          style={[
            { flex: 1 },
            {
              transform: [{ translateY: dismissY }],
              opacity: dismissY.interpolate({
                inputRange: [0, 300],
                outputRange: [1, 0.35],
                extrapolate: 'clamp',
              }),
            },
          ]}
        >
        {/* Clean Swipe-to-Dismiss Header Above Video */}
        <View {...headerSwipeResponder.panHandlers} style={styles.headerBar}>
          <Text style={styles.clipsLabel}>Clips</Text>
          <Text style={styles.indexCount}>
            {currentIdx + 1} / {shorts.length}
          </Text>
          <Pressable
            onPress={() => setActiveShortIndex(null)}
            style={styles.closeBtn}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close Shorts viewer"
          >
            <Feather name="x" size={20} color={Colors.accentWhite} />
          </Pressable>
        </View>

        <HairlineDivider />

        {/* Dynamic Measured Vertical Pager */}
        <View
          style={styles.pagerStage}
          onLayout={(e) => {
            const h = e.nativeEvent.layout.height;
            if (h > 200 && Math.abs(h - measuredHeight) > 2) {
              setMeasuredHeight(h);
            }
          }}
        >
          <FlatList
            data={shorts}
            keyExtractor={(item) => item.id}
            initialScrollIndex={currentIdx}
            getItemLayout={(_, index) => ({
              length: slideHeight,
              offset: slideHeight * index,
              index,
            })}
            pagingEnabled
            snapToInterval={slideHeight}
            snapToAlignment="start"
            disableIntervalMomentum
            showsVerticalScrollIndicator={false}
            decelerationRate="fast"
            viewabilityConfig={viewabilityConfigRef.current}
            onViewableItemsChanged={onViewableItemsChangedRef.current}
            onMomentumScrollEnd={(e) => {
              const idx = Math.round(e.nativeEvent.contentOffset.y / slideHeight);
              if (idx >= 0 && idx < shorts.length) {
                setActiveShortIndex(idx);
              }
            }}
            renderItem={({ item, index }) => {
              const isCurrent = index === currentIdx;
              const isLiked = likedVideoIds.includes(item.id);
              const vLabel = formatHighlightedViews(item.views, item.showViews);
              return (
                <View style={[styles.slide, { height: slideHeight }]}>
                  <View style={styles.videoStage}>
                    {isCurrent ? (
                      <EmbedVideoFrame
                        videoId={item.id}
                        serverBaseUrl={serverState.resolvedUrl}
                        posterUri={item.thumbnail}
                        muted={muted}
                        loop
                        contentFit="cover"
                      />
                    ) : (
                      <StudioImage
                        source={{ uri: item.thumbnail }}
                        style={styles.posterImg}
                        contentFit="cover"
                      />
                    )}

                    {/* Floating Right-Side YouTube Shorts Rail */}
                    <View style={styles.rightActionRail}>
                      <Pressable
                        onPress={() => toggleLikeVideo(item.id)}
                        style={[styles.railBtn, isLiked && styles.railBtnActive]}
                        accessibilityRole="button"
                        accessibilityLabel="Like Short"
                      >
                        <Feather
                          name="thumbs-up"
                          size={19}
                          color={isLiked ? Colors.background : Colors.accentWhite}
                        />
                        <Text style={[styles.railLbl, isLiked && styles.railLblActive]}>
                          {isLiked ? 'Liked' : 'Like'}
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => setMuted((m) => !m)}
                        style={styles.railBtn}
                        accessibilityRole="button"
                        accessibilityLabel={muted ? 'Unmute Clip' : 'Mute Clip'}
                      >
                        <Feather
                          name={muted ? 'volume-x' : 'volume-2'}
                          size={19}
                          color={Colors.accentWhite}
                        />
                        <Text style={styles.railLbl}>{muted ? 'Muted' : 'Sound'}</Text>
                      </Pressable>

                      <Pressable
                        onPress={() => setCommentsShortId(item.id)}
                        style={styles.railBtn}
                        accessibilityRole="button"
                        accessibilityLabel="Comments on Short"
                      >
                        <Feather name="message-square" size={18} color={Colors.accentWhite} />
                        <Text style={styles.railLbl}>Notes</Text>
                      </Pressable>

                      <Pressable
                        onPress={() => {
                          setActiveShortIndex(null);
                          setActiveTab('chat');
                        }}
                        style={styles.railBtn}
                        accessibilityRole="button"
                        accessibilityLabel="Discuss in Chat"
                      >
                        <Feather name="message-circle" size={19} color={Colors.accentWhite} />
                        <Text style={styles.railLbl}>Chat</Text>
                      </Pressable>

                      <Pressable
                        onPress={async () => {
                          triggerSelectionHaptic();
                          await Clipboard.setStringAsync(`raoprime://short/${item.id}`);
                          showToast('Copied Short link');
                        }}
                        style={styles.railBtn}
                        accessibilityRole="button"
                        accessibilityLabel="Share Short"
                      >
                        <Feather name="share-2" size={19} color={Colors.accentWhite} />
                        <Text style={styles.railLbl}>Share</Text>
                      </Pressable>

                      <Pressable
                        onPress={() => {
                          WebBrowser.openBrowserAsync(`https://www.youtube.com/shorts/${item.id}`).catch(
                            () => {},
                          );
                        }}
                        style={styles.railBtn}
                        accessibilityRole="button"
                        accessibilityLabel="Open on YouTube"
                      >
                        <Feather name="external-link" size={18} color={Colors.accentWhite} />
                        <Text style={styles.railLbl}>YT</Text>
                      </Pressable>
                    </View>
                  </View>

                  <HairlineDivider />

                  {/* Bottom Channel + Subscribe + Caption Strip */}
                  <View style={styles.footerDock}>
                    <View style={styles.channelCluster}>
                      <View style={styles.chanLogoWrap}>
                        <StudioImage source={BrandAssets.logo} style={styles.chanLogo} />
                      </View>
                      <Text style={styles.chanHandle}>@raoprime</Text>
                      <VerifiedBadge size={12} color={Colors.accentBlue} />
                      <Pressable
                        onPress={() => toggleSubscribeChannel()}
                        style={[styles.shortSubPill, subscribedToChannel && styles.shortSubPillActive]}
                      >
                        <Text
                          style={[
                            styles.shortSubText,
                            subscribedToChannel && styles.shortSubTextActive,
                          ]}
                        >
                          {subscribedToChannel ? 'Subscribed' : 'Subscribe'}
                        </Text>
                      </Pressable>
                      {vLabel ? <Text style={styles.viewTag}>· {vLabel}</Text> : null}
                    </View>
                    <Text style={styles.shortTitle} numberOfLines={2}>
                      {item.title}
                    </Text>
                  </View>
                </View>
              );
            }}
          />
        </View>
        </Animated.View>

        {commentsShortId ? (
          <View style={styles.commentsDrawerOverlay}>
            <Pressable style={{ flex: 1 }} onPress={() => setCommentsShortId(null)} />
            <View style={styles.commentsDrawerCard}>
              <View style={styles.commentsDrawerHead}>
                <Text style={styles.clipsLabel}>Short Discussion</Text>
                <Pressable onPress={() => setCommentsShortId(null)} hitSlop={8}>
                  <Feather name="x" size={19} color={Colors.textPrimary} />
                </Pressable>
              </View>
              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 360 }}>
                <CommentsPanel mediaId={commentsShortId} />
              </ScrollView>
            </View>
          </View>
        ) : null}
      </ModalSafeContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  headerBar: {
    height: 48,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.background,
  },
  clipsLabel: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16.5,
    color: Colors.textPrimary,
  },
  indexCount: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  closeBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    ...WebInputReset,
  },
  pagerStage: {
    flex: 1,
  },
  slide: {
    width: '100%',
    backgroundColor: Colors.background,
  },
  videoStage: {
    flex: 1,
    backgroundColor: '#000',
    marginHorizontal: Spacing.sm,
    marginVertical: 6,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    position: 'relative',
  },
  rightActionRail: {
    position: 'absolute',
    right: 10,
    bottom: 64,
    gap: 8,
    alignItems: 'center',
  },
  railBtn: {
    width: 44,
    paddingVertical: 7,
    borderRadius: 22,
    backgroundColor: 'rgba(12, 12, 16, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  railBtnActive: {
    backgroundColor: Colors.accentWhite,
  },
  railLbl: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 9.5,
    color: Colors.accentWhite,
  },
  railLblActive: {
    color: Colors.background,
    fontFamily: Fonts.bodySemiBold,
  },
  shortSubPill: {
    marginLeft: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: Colors.accentWhite,
  },
  shortSubPillActive: {
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
  },
  shortSubText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10.5,
    color: Colors.background,
  },
  shortSubTextActive: {
    color: Colors.textPrimary,
  },
  posterImg: {
    width: '100%',
    height: '100%',
  },
  footerDock: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    gap: 10,
    backgroundColor: Colors.background,
  },
  captionCol: {
    gap: 4,
  },
  channelCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chanLogoWrap: {
    width: 22,
    height: 22,
    borderRadius: 11,
    overflow: 'hidden',
  },
  chanLogo: {
    width: 22,
    height: 22,
  },
  chanHandle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  viewTag: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  shortTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    lineHeight: 19,
    color: Colors.textPrimary,
  },
  toolsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
    paddingHorizontal: Spacing.xs,
  },
  toolBtn: {
    width: 40,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    ...WebInputReset,
  },
  commentsDrawerOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'flex-end',
  },
  commentsDrawerCard: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderTopWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    padding: Spacing.lg,
    gap: 10,
  },
  commentsDrawerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
