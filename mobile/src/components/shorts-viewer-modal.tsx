import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandAssets, CURATED_SHORTS_FALLBACK } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { Colors, Fonts, Radii, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatCompactViews, splitYoutubeFeed } from '../utils/message-helpers';
import { EmbedVideoFrame } from './embed-video-frame';
import { StudioImage } from './studio-image';
import { VerifiedBadge } from './verified-badge';

/**
 * Full-screen vertical swipeable 9:16 Shorts viewer matching YouTube Shorts
 * & Instagram Reels ergonomics with right-hand action rail.
 */
export function ShortsViewerModal() {
  const {
    activeShortIndex,
    setActiveShortIndex,
    youtubeFeed,
    serverState,
    setActiveTab,
    showToast,
  } = useApp();

  const { height: winHeight } = useWindowDimensions();
  const [muted, setMuted] = useState(false);

  const shorts = useMemo(() => {
    const split = splitYoutubeFeed(youtubeFeed);
    return split.shorts.length > 0 ? split.shorts : CURATED_SHORTS_FALLBACK;
  }, [youtubeFeed]);

  if (activeShortIndex === null) {
    return null;
  }

  const currentIdx = Math.max(0, Math.min(shorts.length - 1, activeShortIndex));
  const slideHeight = Math.max(540, winHeight - 40);

  return (
    <Modal
      visible={activeShortIndex !== null}
      animationType="slide"
      transparent={false}
      onRequestClose={() => setActiveShortIndex(null)}
    >
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <View style={styles.topOverlay}>
          <View style={styles.shortsBadgeRow}>
            <Ionicons name="flash" size={18} color={Colors.ytRed} />
            <Text style={styles.shortsHeader}>Shorts</Text>
          </View>
          <Pressable
            onPress={() => setActiveShortIndex(null)}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Close Shorts viewer"
          >
            <Ionicons name="close" size={24} color={Colors.accentWhite} />
          </Pressable>
        </View>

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
          showsVerticalScrollIndicator={false}
          decelerationRate="fast"
          onMomentumScrollEnd={(e) => {
            const idx = Math.round(e.nativeEvent.contentOffset.y / slideHeight);
            if (idx >= 0 && idx < shorts.length) {
              setActiveShortIndex(idx);
            }
          }}
          renderItem={({ item, index }) => {
            const isCurrent = index === currentIdx;
            return (
              <View style={[styles.slide, { height: slideHeight }]}>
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

                {/* Right Action Rail */}
                <View style={styles.rightRail}>
                  <Pressable
                    onPress={() => setMuted((m) => !m)}
                    style={styles.railBtn}
                    accessibilityRole="button"
                    accessibilityLabel={muted ? 'Unmute Short' : 'Mute Short'}
                  >
                    <View style={styles.railCircle}>
                      <Ionicons
                        name={muted ? 'volume-mute' : 'volume-high'}
                        size={20}
                        color={Colors.accentWhite}
                      />
                    </View>
                    <Text style={styles.railLabel}>{muted ? 'Muted' : 'Sound'}</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      setActiveShortIndex(null);
                      setActiveTab('chat');
                    }}
                    style={styles.railBtn}
                  >
                    <View style={styles.railCircle}>
                      <Ionicons name="chatbubble-ellipses" size={20} color={Colors.accentWhite} />
                    </View>
                    <Text style={styles.railLabel}>Chat</Text>
                  </Pressable>

                  <Pressable
                    onPress={async () => {
                      triggerSelectionHaptic();
                      await Clipboard.setStringAsync(`https://www.youtube.com/shorts/${item.id}`);
                      showToast('Copied Short link');
                    }}
                    style={styles.railBtn}
                  >
                    <View style={styles.railCircle}>
                      <Ionicons name="share-social" size={20} color={Colors.accentWhite} />
                    </View>
                    <Text style={styles.railLabel}>Share</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      WebBrowser.openBrowserAsync(`https://www.youtube.com/shorts/${item.id}`).catch(
                        () => {},
                      );
                    }}
                    style={styles.railBtn}
                  >
                    <View style={styles.railCircle}>
                      <Ionicons name="open-outline" size={20} color={Colors.accentWhite} />
                    </View>
                    <Text style={styles.railLabel}>YouTube</Text>
                  </Pressable>
                </View>

                {/* Full-width bottom gradient scrim for clean contrast */}
                <LinearGradient
                  colors={['transparent', 'rgba(0,0,0,0.88)']}
                  style={styles.bottomGradient}
                  pointerEvents="none"
                >
                  <View style={styles.bottomCaption}>
                    <View style={styles.channelCluster}>
                      <View style={styles.chanLogoWrap}>
                        <StudioImage source={BrandAssets.logo} style={styles.chanLogo} />
                      </View>
                      <Text style={styles.chanHandle}>@raoprime</Text>
                      <VerifiedBadge size={14} color={Colors.accentBlue} />
                      <Text style={styles.viewTag}>· {formatCompactViews(item.views)}</Text>
                    </View>
                    <Text style={styles.shortTitle} numberOfLines={2}>
                      {item.title}
                    </Text>
                  </View>
                </LinearGradient>
              </View>
            );
          }}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000',
  },
  topOverlay: {
    position: 'absolute',
    top: 8,
    left: Spacing.lg,
    right: Spacing.lg,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  shortsBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(9, 9, 11, 0.65)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  shortsHeader: {
    fontFamily: Fonts.displayBold,
    fontSize: 16,
    color: Colors.accentWhite,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(9, 9, 11, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slide: {
    width: '100%',
    backgroundColor: '#000',
    position: 'relative',
  },
  posterImg: {
    width: '100%',
    height: '100%',
  },
  rightRail: {
    position: 'absolute',
    right: 12,
    bottom: 92,
    gap: 16,
    alignItems: 'center',
  },
  railBtn: {
    alignItems: 'center',
    gap: 4,
  },
  railCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(9, 9, 11, 0.64)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  railLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11,
    color: Colors.accentWhite,
    textShadowColor: 'rgba(0,0,0,0.9)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  bottomGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 64,
  },
  bottomCaption: {
    paddingRight: 76,
    paddingHorizontal: Spacing.lg,
    paddingBottom: 24,
    gap: 6,
  },
  channelCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chanLogoWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    overflow: 'hidden',
  },
  chanLogo: {
    width: 26,
    height: 26,
  },
  chanHandle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.accentWhite,
  },
  viewTag: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: 'rgba(255,255,255,0.75)',
  },
  shortTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14.5,
    lineHeight: 20,
    color: Colors.accentWhite,
  },
});
