import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandAssets, STUDIO_HIGHLIGHTS } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { Colors, Fonts, Radii, Spacing, WebInputReset } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { StudioImage } from './studio-image';

/**
 * Instagram-style segmented Studio Highlights Story Viewer with left/right tap
 * navigation and direct reply to Producer Desk Chat.
 */
export function StoryViewerModal() {
  const {
    activeStoryIndex,
    setActiveStoryIndex,
    sendText,
    setActiveTab,
    showToast,
  } = useApp();
  const [replyDraft, setReplyDraft] = useState('');

  if (activeStoryIndex === null) {
    return null;
  }

  const safeIdx = Math.max(0, Math.min(STUDIO_HIGHLIGHTS.length - 1, activeStoryIndex));
  const story = STUDIO_HIGHLIGHTS[safeIdx];

  const coverMap: Record<string, (typeof BrandAssets)['logo']> = {
    'raoprime-charter': BrandAssets.studioHero,
    'stems-vault': BrandAssets.covers['underground-frequency'],
    'voice-notes': BrandAssets.covers['midnight-ragas'],
    'studio-a': BrandAssets.studioHero,
  };
  const bgSource = coverMap[story.id] || BrandAssets.studioHero;

  const goPrev = () => {
    triggerSelectionHaptic();
    if (safeIdx > 0) setActiveStoryIndex(safeIdx - 1);
    else setActiveStoryIndex(null);
  };

  const goNext = () => {
    triggerSelectionHaptic();
    if (safeIdx < STUDIO_HIGHLIGHTS.length - 1) setActiveStoryIndex(safeIdx + 1);
    else setActiveStoryIndex(null);
  };

  const sendStoryReply = async () => {
    const clean = replyDraft.trim();
    if (!clean) return;
    setReplyDraft('');
    setActiveStoryIndex(null);
    setActiveTab('chat');
    await sendText(`[Story: ${story.title}] ${clean}`);
    showToast('Sent message to Producer Desk');
  };

  return (
    <Modal
      visible={activeStoryIndex !== null}
      transparent={false}
      animationType="fade"
      onRequestClose={() => setActiveStoryIndex(null)}
    >
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <StudioImage source={bgSource} style={styles.bgImg} contentFit="cover" />
        <View style={styles.darkOverlay} />

        {/* Progress Bars */}
        <View style={styles.progressRow}>
          {STUDIO_HIGHLIGHTS.map((item, idx) => (
            <View key={item.id} style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: idx <= safeIdx ? '100%' : '0%' },
                ]}
              />
            </View>
          ))}
        </View>

        {/* Story Header */}
        <View style={styles.headerRow}>
          <View style={styles.brandCluster}>
            <View style={styles.avatarWrap}>
              <StudioImage source={BrandAssets.logo} style={styles.avatar} />
            </View>
            <View>
              <Text style={styles.brandName}>{story.label}</Text>
              <Text style={styles.badgeLabel}>{story.badgeText}</Text>
            </View>
          </View>
          <Pressable
            onPress={() => setActiveStoryIndex(null)}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Close story"
          >
            <Ionicons name="close" size={24} color={Colors.accentWhite} />
          </Pressable>
        </View>

        {/* Left / Right Tap Areas */}
        <View style={styles.contentStage}>
          <Pressable style={styles.tapZoneLeft} onPress={goPrev} />
          <Pressable style={styles.tapZoneRight} onPress={goNext} />

          <View style={styles.copyCard} pointerEvents="none">
            <View style={[styles.storyPill, { borderColor: story.ringColor }]}>
              <Text style={[styles.storyPillText, { color: story.ringColor }]}>
                {story.badgeText}
              </Text>
            </View>
            <Text style={styles.storyTitle}>{story.title}</Text>
            <Text style={styles.storySub}>{story.subtitle}</Text>
          </View>
        </View>

        {/* Direct Bottom Reply */}
        <View style={styles.replyBar}>
          <View style={styles.replyInputWrap}>
            <TextInput
              value={replyDraft}
              onChangeText={setReplyDraft}
              placeholder="Send quick message to @raoprime..."
              placeholderTextColor="rgba(255,255,255,0.65)"
              style={styles.replyInput}
              returnKeyType="send"
              onSubmitEditing={sendStoryReply}
            />
          </View>
          <Pressable
            onPress={() => {
              if (replyDraft.trim()) sendStoryReply();
              else {
                setActiveStoryIndex(null);
                setActiveTab('chat');
              }
            }}
            style={styles.sendBtn}
            accessibilityRole="button"
            accessibilityLabel="Send reply in Studio Chat"
          >
            <Ionicons name="paper-plane" size={18} color={Colors.accentWhite} />
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000',
    position: 'relative',
  },
  bgImg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  darkOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(9, 9, 11, 0.72)',
  },
  progressRow: {
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
  },
  progressTrack: {
    flex: 1,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: 'rgba(255,255,255,0.28)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.accentWhite,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
  },
  brandCluster: {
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
  brandName: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 14.5,
    color: Colors.accentWhite,
  },
  badgeLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.75)',
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.48)',
    alignItems: 'center',
    justifyContent: 'center',
    ...WebInputReset,
  },
  contentStage: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.xl,
    paddingBottom: 32,
    position: 'relative',
  },
  tapZoneLeft: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: '36%',
  },
  tapZoneRight: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: '64%',
  },
  copyCard: {
    gap: 10,
  },
  storyPill: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  storyPillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11.5,
  },
  storyTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 28,
    lineHeight: 33,
    color: Colors.accentWhite,
  },
  storySub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 15,
    lineHeight: 22,
    color: 'rgba(255,255,255,0.85)',
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
  },
  replyInputWrap: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  replyInput: {
    color: Colors.accentWhite,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14,
    ...WebInputReset,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surfaceHighest,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
