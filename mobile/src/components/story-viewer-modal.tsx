import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BrandAssets, STUDIO_HIGHLIGHTS } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { Colors, Fonts, HairlineWidth, Radii, Spacing, WebInputReset } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { StudioImage } from './studio-image';
import { ModalSafeContainer } from './ui-primitives';

/**
 * Editorial Studio Highlights Viewer opened cleanly from the top header live
 * indicator or Producer Desk banner without shouting across the Home feed.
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
    setActiveTab('chat', { nested: true });
    await sendText(`[${story.title}] ${clean}`);
    showToast('Sent message to Producer Desk');
  };

  return (
    <Modal
      visible={activeStoryIndex !== null}
      transparent={false}
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={() => setActiveStoryIndex(null)}
    >
      <ModalSafeContainer style={styles.root}>
        <StudioImage source={bgSource} style={styles.bgImg} contentFit="cover" />
        <LinearGradient
          colors={['rgba(8,8,10,0.65)', 'rgba(8,8,10,0.28)', 'rgba(8,8,10,0.94)']}
          style={styles.darkOverlay}
        />

        {/* Hairline Progress Segments */}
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
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close story"
          >
            <Feather name="x" size={20} color={Colors.accentWhite} />
          </Pressable>
        </View>

        <View style={styles.contentStage}>
          <Pressable style={styles.tapZoneLeft} onPress={goPrev} />
          <Pressable style={styles.tapZoneRight} onPress={goNext} />

          <View style={styles.copyCard} pointerEvents="none">
            <Text style={styles.eyebrowText}>{story.badgeText}</Text>
            <Text style={styles.storyTitle}>{story.title}</Text>
            <Text style={styles.storySub}>{story.subtitle}</Text>
          </View>
        </View>

        <View style={styles.replyBar}>
          <View style={styles.replyInputWrap}>
            <TextInput
              value={replyDraft}
              onChangeText={setReplyDraft}
              placeholder="Reply to @raoprime..."
              placeholderTextColor="rgba(255,255,255,0.6)"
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
                setActiveTab('chat', { nested: true });
              }
            }}
            style={styles.sendBtn}
            accessibilityRole="button"
            accessibilityLabel="Send reply in Studio Chat"
          >
            <Feather name="arrow-up" size={18} color={Colors.textInverse} />
          </Pressable>
        </View>
      </ModalSafeContainer>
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
  },
  progressRow: {
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.xs,
  },
  progressTrack: {
    flex: 1,
    height: 2,
    borderRadius: 1,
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
    width: 32,
    height: 32,
    borderRadius: 16,
    overflow: 'hidden',
  },
  avatar: {
    width: 32,
    height: 32,
  },
  brandName: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 14,
    color: Colors.accentWhite,
  },
  badgeLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11,
    color: 'rgba(255,255,255,0.72)',
  },
  closeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    ...WebInputReset,
  },
  contentStage: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.xl,
    paddingBottom: 28,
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
    gap: 8,
  },
  eyebrowText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11.5,
    color: Colors.brandRed,
    letterSpacing: 0.4,
  },
  storyTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 26,
    lineHeight: 32,
    color: Colors.accentWhite,
  },
  storySub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 14.5,
    lineHeight: 21,
    color: 'rgba(255,255,255,0.85)',
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  replyInputWrap: {
    flex: 1,
    height: 42,
    borderRadius: 21,
    borderWidth: HairlineWidth,
    borderColor: 'rgba(255,255,255,0.32)',
    backgroundColor: 'rgba(8,8,10,0.52)',
    paddingHorizontal: 15,
    justifyContent: 'center',
  },
  replyInput: {
    color: Colors.accentWhite,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14,
    ...WebInputReset,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
