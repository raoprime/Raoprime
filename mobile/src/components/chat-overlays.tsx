import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  Image as RNImage,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { BrandAssets, STUDIO_HIGHLIGHTS } from '../constants/catalog';
import { Colors, Fonts, HairlineWidth, Radii, Spacing, WebInputReset } from '../theme';
import type { ChatMessage } from '../types/raoprime';
import { triggerSelectionHaptic } from '../utils/haptics';
import {
  formatTimeShort,
  resolveChatAttachment,
  type ResolvedChatAttachment,
} from '../utils/message-helpers';
import { EMOJI_3D_CATALOG, Emoji3D } from './emoji-3d';
import { HairlineDivider, LiveStatusDot, ModalSafeContainer } from './ui-primitives';
import { VerifiedBadge } from './verified-badge';

/**
 * Inline obsidian search strip pinned smoothly beneath the Chat header.
 */
export function ChatSearchBar({
  query,
  onChangeQuery,
  matchCount,
  activeIndex,
  onPrev,
  onNext,
  onClose,
}: {
  query: string;
  onChangeQuery: (q: string) => void;
  matchCount: number;
  activeIndex: number;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  return (
    <View style={styles.searchBar}>
      <Feather name="search" size={16} color={Colors.textMuted} />
      <TextInput
        value={query}
        onChangeText={onChangeQuery}
        placeholder="Find messages, tracks, files..."
        placeholderTextColor={Colors.textMuted}
        autoFocus
        returnKeyType="search"
        style={[styles.searchInput, WebInputReset]}
        accessibilityLabel="Search within chat"
      />
      {query.trim().length > 0 ? (
        <Text style={styles.searchCounter}>
          {matchCount > 0 ? `${activeIndex + 1}/${matchCount}` : '0'}
        </Text>
      ) : null}
      <Pressable
        onPress={onPrev}
        disabled={matchCount === 0}
        style={[styles.searchNavBtn, matchCount === 0 && { opacity: 0.35 }]}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel="Previous match"
      >
        <Feather name="chevron-up" size={18} color={Colors.textPrimary} />
      </Pressable>
      <Pressable
        onPress={onNext}
        disabled={matchCount === 0}
        style={[styles.searchNavBtn, matchCount === 0 && { opacity: 0.35 }]}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel="Next match"
      >
        <Feather name="chevron-down" size={18} color={Colors.textPrimary} />
      </Pressable>
      <Pressable
        onPress={onClose}
        style={styles.searchNavBtn}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Close search"
      >
        <Feather name="x" size={18} color={Colors.textSecondary} />
      </Pressable>
    </View>
  );
}

type EmojiCategoryFilter = 'all' | 'studio' | 'reactions' | 'faces';

const EMOJI_TABS: Array<{ key: EmojiCategoryFilter; label: string; sample: string }> = [
  { key: 'all', label: 'All', sample: '✨' },
  { key: 'studio', label: 'Studio', sample: '🎧' },
  { key: 'reactions', label: 'React', sample: '🔥' },
  { key: 'faces', label: 'Faces', sample: '🤩' },
];

/**
 * Expandable Android 17-style bundled 3D Fluent Emoji tray inside the composer.
 * Tap inserts into draft; long-press fires immediately as a jumbo 3D emoji message.
 */
export function Emoji3DPickerTray({
  onSelectEmoji,
  onSendSoloEmoji,
}: {
  onSelectEmoji: (glyph: string) => void;
  onSendSoloEmoji: (glyph: string) => void;
}) {
  const [category, setCategory] = useState<EmojiCategoryFilter>('all');

  const items = useMemo(() => {
    if (category === 'all') return EMOJI_3D_CATALOG;
    return EMOJI_3D_CATALOG.filter((e) => e.category === category);
  }, [category]);

  return (
    <View style={styles.emojiTray}>
      <View style={styles.emojiTabsRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.emojiTabsScroll}
        >
          {EMOJI_TABS.map((t) => {
            const active = category === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => {
                  triggerSelectionHaptic();
                  setCategory(t.key);
                }}
                style={[styles.emojiTabPill, active && styles.emojiTabPillActive]}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Emoji3D glyph={t.sample} size={15} />
                <Text style={[styles.emojiTabText, active && styles.emojiTabTextActive]}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        style={styles.emojiScroll}
        contentContainerStyle={styles.emojiGrid}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {items.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => {
              triggerSelectionHaptic();
              onSelectEmoji(item.glyph);
            }}
            onLongPress={() => {
              triggerSelectionHaptic();
              onSendSoloEmoji(item.glyph);
            }}
            delayLongPress={280}
            style={({ pressed }) => [styles.emojiCell, pressed && styles.emojiCellPressed]}
            accessibilityRole="button"
            accessibilityLabel={`3D ${item.label} emoji`}
          >
            <Emoji3D glyph={item.glyph} size={34} />
          </Pressable>
        ))}
        <Text style={styles.emojiFooterHint}>Tap to add · Hold any 3D emoji to send immediately</Text>
      </ScrollView>
    </View>
  );
}

/**
 * Full-screen in-app dark lightbox for viewing shared chat photos & artwork cleanly.
 */
export function PhotoLightboxModal({
  photo,
  onClose,
  onToast,
}: {
  photo: { url: string; title: string; subtitle?: string } | null;
  onClose: () => void;
  onToast: (msg: string) => void;
}) {
  if (!photo) return null;

  return (
    <Modal
      visible={Boolean(photo)}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <ModalSafeContainer style={styles.lightboxRoot}>
        <View style={styles.lightboxHeader}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.lightboxTitle} numberOfLines={1}>
              {photo.title}
            </Text>
            {photo.subtitle ? (
              <Text style={styles.lightboxSub} numberOfLines={1}>
                {photo.subtitle}
              </Text>
            ) : null}
          </View>
          <Pressable
            onPress={async () => {
              triggerSelectionHaptic();
              await Clipboard.setStringAsync(photo.url);
              onToast('Image link copied');
            }}
            style={styles.lightboxIconBtn}
            accessibilityRole="button"
            accessibilityLabel="Copy photo link"
          >
            <Feather name="copy" size={18} color={Colors.textPrimary} />
          </Pressable>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              WebBrowser.openBrowserAsync(photo.url).catch(() => {});
            }}
            style={styles.lightboxIconBtn}
            accessibilityRole="button"
            accessibilityLabel="Open photo in browser"
          >
            <Feather name="external-link" size={18} color={Colors.textPrimary} />
          </Pressable>
          <Pressable
            onPress={onClose}
            style={styles.lightboxIconBtn}
            accessibilityRole="button"
            accessibilityLabel="Close photo viewer"
          >
            <Feather name="x" size={20} color={Colors.textPrimary} />
          </Pressable>
        </View>

        <Pressable style={styles.lightboxStage} onPress={onClose}>
          <Image
            source={{ uri: photo.url }}
            style={styles.lightboxImg}
            contentFit="contain"
            transition={120}
          />
        </Pressable>
      </ModalSafeContainer>
    </Modal>
  );
}

type MediaTabKey = 'all' | 'audio' | 'image' | 'document';

/**
 * Clean Obsidian Studio Room & Shared Files Drawer opened from Chat header.
 */
export function RoomInfoModal({
  visible,
  onClose,
  chatId,
  serverUrl,
  isOnline,
  messages,
  onCopyInvite,
  onOpenWebRoom,
  onOpenSwitchRoom,
  onOpenHighlights,
  onOpenPhoto,
  onOpenAttachment,
}: {
  visible: boolean;
  onClose: () => void;
  chatId: string;
  serverUrl: string;
  isOnline: boolean;
  messages: ChatMessage[];
  onCopyInvite: () => void;
  onOpenWebRoom: () => void;
  onOpenSwitchRoom: () => void;
  onOpenHighlights: () => void;
  onOpenPhoto: (url: string, title: string, subtitle?: string) => void;
  onOpenAttachment: (att: ResolvedChatAttachment) => void;
}) {
  const [mediaTab, setMediaTab] = useState<MediaTabKey>('all');

  const attachments = useMemo(() => {
    const cleanBase = serverUrl.replace(/\/+$/, '');
    const list: Array<{
      id: string;
      msg: ChatMessage;
      att: ResolvedChatAttachment;
      absUrl: string;
    }> = [];
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      const att = resolveChatAttachment(m);
      if (!att.isAttachment || !att.downloadUrl) continue;
      const absUrl = att.downloadUrl.startsWith('http')
        ? att.downloadUrl
        : `${cleanBase}${att.downloadUrl.startsWith('/') ? '' : '/'}${att.downloadUrl}`;
      list.push({ id: m.id, msg: m, att, absUrl });
    }
    return list;
  }, [messages, serverUrl]);

  const filtered = useMemo(() => {
    if (mediaTab === 'all') return attachments;
    if (mediaTab === 'document') {
      return attachments.filter((a) => a.att.kind === 'document' || a.att.kind === 'video');
    }
    return attachments.filter((a) => a.att.kind === mediaTab);
  }, [attachments, mediaTab]);

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="slide"
      onRequestClose={onClose}
    >
      <ModalSafeContainer style={styles.infoRoot}>
        <View style={styles.infoTopBar}>
          <Pressable
            onPress={onClose}
            style={styles.infoCloseBtn}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close room details"
          >
            <Feather name="chevron-left" size={22} color={Colors.textPrimary} />
          </Pressable>
          <Text style={styles.infoBarTitle}>Studio room</Text>
          <View style={styles.infoCloseBtn} />
        </View>

        <HairlineDivider />

        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.infoScroll}>
          {/* Desk Hero */}
          <View style={styles.infoHero}>
            <RNImage source={BrandAssets.logo} style={styles.infoLogo} />
            <View style={styles.infoNameRow}>
              <Text style={styles.infoName}>Raoprime Producer Desk</Text>
              <VerifiedBadge size={15} color={Colors.accentBlue} />
            </View>
            <View style={styles.infoStatusRow}>
              <LiveStatusDot
                active={isOnline}
                color={isOnline ? Colors.accentGreen : Colors.accentAmber}
                size={6}
              />
              <Text style={styles.infoHandle}>@{chatId} · Direct A&amp;R Line</Text>
            </View>
          </View>

          {/* Compact 4-action bar */}
          <View style={styles.quickActionGrid}>
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                onCopyInvite();
              }}
              style={({ pressed }) => [styles.quickActionTile, pressed && { opacity: 0.72 }]}
              accessibilityRole="button"
              accessibilityLabel="Copy room invite"
            >
              <Feather name="link-2" size={18} color={Colors.textPrimary} />
              <Text style={styles.quickActionLabel}>Copy link</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                onOpenWebRoom();
              }}
              style={({ pressed }) => [styles.quickActionTile, pressed && { opacity: 0.72 }]}
              accessibilityRole="button"
              accessibilityLabel="Open web room"
            >
              <Feather name="external-link" size={18} color={Colors.textPrimary} />
              <Text style={styles.quickActionLabel}>Web view</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                onClose();
                onOpenSwitchRoom();
              }}
              style={({ pressed }) => [styles.quickActionTile, pressed && { opacity: 0.72 }]}
              accessibilityRole="button"
              accessibilityLabel="Switch studio room"
            >
              <Feather name="repeat" size={18} color={Colors.textPrimary} />
              <Text style={styles.quickActionLabel}>Switch</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                onClose();
                onOpenHighlights();
              }}
              style={({ pressed }) => [styles.quickActionTile, pressed && { opacity: 0.72 }]}
              accessibilityRole="button"
              accessibilityLabel={`View ${STUDIO_HIGHLIGHTS[0].label}`}
            >
              <Feather name="layers" size={18} color={Colors.textPrimary} />
              <Text style={styles.quickActionLabel}>Highlights</Text>
            </Pressable>
          </View>

          <HairlineDivider style={{ marginVertical: 14 }} />

          {/* Shared Files & Media Browser */}
          <View style={styles.mediaSectionHead}>
            <Text style={styles.mediaSectionTitle}>Shared studio files</Text>
            <Text style={styles.mediaCount}>{attachments.length} items</Text>
          </View>

          <View style={styles.mediaFilterRow}>
            {([
              { key: 'all', label: 'All' },
              { key: 'audio', label: 'Audio' },
              { key: 'image', label: 'Photos' },
              { key: 'document', label: 'Docs' },
            ] as const).map((t) => {
              const active = mediaTab === t.key;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setMediaTab(t.key);
                  }}
                  style={[styles.mediaChip, active && styles.mediaChipActive]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.mediaChipText, active && styles.mediaChipTextActive]}>
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {filtered.length === 0 ? (
            <View style={styles.mediaEmpty}>
              <Feather name="folder" size={22} color={Colors.textMuted} />
              <Text style={styles.mediaEmptyText}>No shared files in this filter yet</Text>
            </View>
          ) : (
            <View style={styles.mediaList}>
              {filtered.map(({ id, msg, att, absUrl }) => (
                <Pressable
                  key={id}
                  onPress={() => {
                    triggerSelectionHaptic();
                    if (att.kind === 'image') {
                      onOpenPhoto(
                        absUrl,
                        att.name,
                        att.formattedSize || formatTimeShort(msg.timestamp),
                      );
                    } else {
                      onOpenAttachment(att);
                    }
                  }}
                  style={({ pressed }) => [styles.mediaRow, pressed && { opacity: 0.72 }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${att.name}`}
                >
                  {att.kind === 'image' ? (
                    <Image source={{ uri: absUrl }} style={styles.mediaThumb} contentFit="cover" />
                  ) : (
                    <View style={styles.mediaIconBox}>
                      <Feather
                        name={att.kind === 'audio' ? 'music' : att.kind === 'video' ? 'film' : 'file-text'}
                        size={18}
                        color={att.kind === 'audio' ? Colors.accentBlue : Colors.textPrimary}
                      />
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.mediaRowTitle} numberOfLines={1}>
                      {att.name}
                    </Text>
                    <Text style={styles.mediaRowSub} numberOfLines={1}>
                      {msg.sender === 'Client' ? 'Sent by you' : 'From Producer'} ·{' '}
                      {att.formattedSize || formatTimeShort(msg.timestamp)}
                    </Text>
                  </View>
                  <Feather name="chevron-right" size={16} color={Colors.textMuted} />
                </Pressable>
              ))}
            </View>
          )}
        </ScrollView>
      </ModalSafeContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 46,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14,
    paddingVertical: 6,
  },
  searchCounter: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textSecondary,
    flexShrink: 0,
  },
  searchNavBtn: {
    width: 28,
    height: 28,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiTray: {
    height: 244,
    backgroundColor: Colors.surface,
    borderTopWidth: HairlineWidth,
    borderTopColor: Colors.hairline,
  },
  emojiTabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: Spacing.md,
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
  },
  emojiTabsScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  emojiTabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceElevated,
  },
  emojiTabPillActive: {
    backgroundColor: Colors.accentBlueMuted,
    borderWidth: HairlineWidth,
    borderColor: Colors.accentBlue,
  },
  emojiTabText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  emojiTabTextActive: {
    color: Colors.textPrimary,
  },
  emojiFooterHint: {
    width: '100%',
    textAlign: 'center',
    fontFamily: Fonts.bodyRegular,
    fontSize: 11,
    color: Colors.textMuted,
    paddingTop: 6,
    paddingBottom: 8,
  },
  emojiScroll: {
    flex: 1,
  },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    justifyContent: 'flex-start',
  },
  emojiCell: {
    width: '16.66%',
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.md,
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  emojiCellPressed: {
    backgroundColor: Colors.surfacePressed,
    transform: [{ scale: 0.9 }],
  },
  lightboxRoot: {
    flex: 1,
    backgroundColor: 'rgba(6, 6, 8, 0.98)',
  },
  lightboxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
  },
  lightboxTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  lightboxSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  lightboxIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceElevated,
  },
  lightboxStage: {
    flex: 1,
    padding: Spacing.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  lightboxImg: {
    width: '100%',
    height: '100%',
  },
  infoRoot: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  infoTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 54,
    paddingHorizontal: Spacing.sm,
  },
  infoCloseBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBarTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  infoScroll: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.xxxl,
  },
  infoHero: {
    alignItems: 'center',
    gap: 8,
    marginBottom: Spacing.xl,
  },
  infoLogo: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
  },
  infoNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  infoName: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 18,
    color: Colors.textPrimary,
  },
  infoStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  infoHandle: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  quickActionGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  quickActionTile: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  quickActionLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  mediaSectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  mediaSectionTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  mediaCount: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textMuted,
  },
  mediaFilterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: Spacing.md,
  },
  mediaChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  mediaChipActive: {
    backgroundColor: Colors.accentWhite,
    borderColor: Colors.accentWhite,
  },
  mediaChipText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  mediaChipTextActive: {
    color: Colors.textInverse,
  },
  mediaEmpty: {
    alignItems: 'center',
    paddingVertical: 36,
    gap: 8,
  },
  mediaEmptyText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    color: Colors.textMuted,
  },
  mediaList: {
    gap: 8,
  },
  mediaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  mediaThumb: {
    width: 42,
    height: 42,
    borderRadius: Radii.sm,
    backgroundColor: Colors.surfaceElevated,
  },
  mediaIconBox: {
    width: 42,
    height: 42,
    borderRadius: Radii.sm,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaRowTitle: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  mediaRowSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
});
