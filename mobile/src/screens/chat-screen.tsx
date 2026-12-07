import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  ImageBackground,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  Image as RNImage,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as WebBrowser from 'expo-web-browser';
import { BrandAssets, STUDIO_HIGHLIGHTS } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { Colors, Fonts, HairlineWidth, Radii, Spacing, WebInputReset } from '../theme';
import type { ChatMessage, ReplyQuote } from '../types/raoprime';
import { triggerImpactHaptic, triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';
import {
  extractStandaloneEmojis,
  formatDurationSeconds,
  formatTimeShort,
  resolveChatAttachment,
  type ResolvedChatAttachment,
} from '../utils/message-helpers';
import { ChatAudioBubble } from '../components/chat-audio-bubble';
import {
  ChatSearchBar,
  Emoji3DPickerTray,
  PhotoLightboxModal,
  RoomInfoModal,
} from '../components/chat-overlays';
import { EMOJI_3D_CATALOG, Emoji3D, QUICK_REACTION_GLYPHS } from '../components/emoji-3d';
import { LiveStatusDot, ModalSafeContainer, useDeviceInsets } from '../components/ui-primitives';
import { VerifiedBadge } from '../components/verified-badge';

const QUICK_PROMPTS = [
  { label: 'Mix feedback', text: 'Sharing a vocal take for studio mix feedback.' },
  { label: 'Release charter', text: 'Tell me about your 100% artist ownership release charter.' },
  { label: 'Pitch @raoprime', text: 'Interested in pitching a live studio session for @raoprime.' },
];

function formatDateLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'TODAY';
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) return 'TODAY';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate()
  ) {
    return 'YESTERDAY';
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' }).toUpperCase();
}

interface ReactionCountPill {
  emoji: string;
  count: number;
  myReacted: boolean;
}

function groupMessageReactions(reactions?: Record<string, string>): ReactionCountPill[] {
  if (!reactions) return [];
  const map = new Map<string, { count: number; myReacted: boolean }>();
  for (const [who, glyph] of Object.entries(reactions)) {
    if (!glyph) continue;
    const prev = map.get(glyph) || { count: 0, myReacted: false };
    prev.count += 1;
    if (who === 'Client') prev.myReacted = true;
    map.set(glyph, prev);
  }
  return Array.from(map.entries()).map(([emoji, meta]) => ({
    emoji,
    count: meta.count,
    myReacted: meta.myReacted,
  }));
}

interface DecoratedRow {
  msg: ChatMessage;
  dateLabel?: string;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  att: ResolvedChatAttachment;
  jumboEmojis: string[] | null;
  reactionsList: ReactionCountPill[];
}

/**
 * Swipe-to-reply row wrapper with horizontal drag resistance, double-tap 3D ❤️ pop,
 * and clean WhatsApp/Instagram timing.
 */
function SwipeableBubbleRow({
  isClient,
  isFirstInGroup,
  onSwipeReply,
  children,
}: {
  isClient: boolean;
  isFirstInGroup: boolean;
  onSwipeReply: () => void;
  children: (triggerDoubleTapHeart: () => void) => React.ReactNode;
}) {
  const translateX = useRef(new Animated.Value(0)).current;
  const heartScale = useRef(new Animated.Value(0)).current;
  const heartOpacity = useRef(new Animated.Value(0)).current;
  const armedRef = useRef(false);
  const swipeCbRef = useRef(onSwipeReply);
  swipeCbRef.current = onSwipeReply;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gs) =>
          gs.dx > 12 && Math.abs(gs.dx) > Math.abs(gs.dy) * 1.5,
        onPanResponderGrant: () => {
          armedRef.current = false;
        },
        onPanResponderMove: (_, gs) => {
          const clamped = Math.max(0, Math.min(64, gs.dx));
          translateX.setValue(clamped);
          if (clamped >= 42 && !armedRef.current) {
            armedRef.current = true;
            triggerSelectionHaptic();
          } else if (clamped < 42 && armedRef.current) {
            armedRef.current = false;
          }
        },
        onPanResponderRelease: (_, gs) => {
          const shouldReply = gs.dx >= 42 || armedRef.current;
          Animated.spring(translateX, {
            toValue: 0,
            damping: 18,
            stiffness: 260,
            useNativeDriver: true,
          }).start();
          if (shouldReply) swipeCbRef.current();
        },
        onPanResponderTerminate: () => {
          Animated.spring(translateX, {
            toValue: 0,
            damping: 18,
            stiffness: 260,
            useNativeDriver: true,
          }).start();
        },
      }),
    [translateX],
  );

  const triggerHeartBurst = useCallback(() => {
    heartScale.setValue(0.45);
    heartOpacity.setValue(1);
    Animated.parallel([
      Animated.spring(heartScale, {
        toValue: 1.25,
        damping: 10,
        stiffness: 240,
        useNativeDriver: true,
      }),
      Animated.timing(heartOpacity, {
        toValue: 0,
        duration: 560,
        delay: 180,
        useNativeDriver: true,
      }),
    ]).start();
  }, [heartOpacity, heartScale]);

  const replyIconOpacity = translateX.interpolate({
    inputRange: [8, 42],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const replyIconScale = translateX.interpolate({
    inputRange: [8, 42],
    outputRange: [0.65, 1.05],
    extrapolate: 'clamp',
  });

  return (
    <View style={[styles.rowOuter, isFirstInGroup && styles.msgRowSpaced]} {...panResponder.panHandlers}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.swipeReplyBadge,
          { opacity: replyIconOpacity, transform: [{ scale: replyIconScale }] },
        ]}
      >
        <Feather name="corner-up-left" size={14} color={Colors.accentWhite} />
      </Animated.View>

      <Animated.View
        style={[
          styles.msgRow,
          isClient ? styles.msgRowEnd : styles.msgRowStart,
          { transform: [{ translateX }] },
        ]}
      >
        {children(triggerHeartBurst)}
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[
          styles.heartBurstFloat,
          isClient ? styles.heartBurstRight : styles.heartBurstLeft,
          { opacity: heartOpacity, transform: [{ scale: heartScale }] },
        ]}
      >
        <Emoji3D glyph="❤️" size={44} />
      </Animated.View>
    </View>
  );
}

/**
 * Direct Producer Desk room (v4.0.0):
 * Crisp WhatsApp/IG-smooth obsidian messaging with grouped bubbles, swipe-to-reply,
 * double-tap 3D ❤️ reactions, inline waveform audio player, full-screen photo lightbox,
 * in-chat search, Room Shared Files sheet, and offline Microsoft Fluent 3D emoji drawer.
 */
export function ChatScreen() {
  const {
    activeTab,
    chatId,
    serverState,
    messages,
    messagesLoading,
    messagesError,
    isProducerTyping,
    isRoomEnded,
    wsStatus,
    isServerOnline,
    popTabHistory,
    setActiveTab,
    setActiveStoryIndex,
    setWebSyncOpen,
    setDemoSubmitOpen,
    refreshChat,
    sendText,
    retryOutboxMessage,
    sendAttachment,
    toggleReaction,
    editMessage,
    deleteMessage,
    notifyTyping,
    showToast,
  } = useApp();
  const insets = useDeviceInsets();

  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<ReplyQuote | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [actionMsg, setActionMsg] = useState<ChatMessage | null>(null);
  const [expandedReactionCatalog, setExpandedReactionCatalog] = useState(false);
  const [attachModalOpen, setAttachModalOpen] = useState(false);
  const [emojiDrawerOpen, setEmojiDrawerOpen] = useState(false);
  const [roomInfoOpen, setRoomInfoOpen] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<{
    url: string;
    title: string;
    subtitle?: string;
  } | null>(null);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);

  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [inputHeight, setInputHeight] = useState(26);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const [androidKbPad, setAndroidKbPad] = useState(0);

  const chatRootRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const closedHeightRef = useRef(0);
  const keyboardVisibleRef = useRef(false);
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const listRef = useRef<FlatList<DecoratedRow> | null>(null);
  const inputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const lastTypingEmitRef = useRef(0);
  const lastTapMapRef = useRef<Map<string, number>>(new Map());
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Android Edge-to-Edge keyboard lift so composer sits flush above Gboard across SDK 24-37
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      if (activeTabRef.current !== 'chat') return;
      keyboardVisibleRef.current = true;
      const kbH = e.endCoordinates?.height || 0;
      const kbTop = e.endCoordinates?.screenY || 0;
      if (kbH <= 40) return;
      setTimeout(() => {
        chatRootRef.current?.measureInWindow((_x: number, rootY: number, _w: number, rootH: number) => {
          if (!keyboardVisibleRef.current) return;
          const baseH = closedHeightRef.current;
          const osResized = baseH > 0 && rootH < baseH - 60;
          if (osResized) {
            setAndroidKbPad(0);
          } else {
            const rootBottom = rootY + rootH;
            const overlap = kbTop > 80 && rootBottom > kbTop ? rootBottom - kbTop : 0;
            const resolvedPad = overlap > 60 ? Math.max(overlap, kbH) : kbH;
            if (resolvedPad > 40) {
              setAndroidKbPad(resolvedPad + 10);
            }
          }
          setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
        });
      }, 60);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      keyboardVisibleRef.current = false;
      setAndroidKbPad(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (activeTab !== 'chat' && androidKbPad > 0) {
      keyboardVisibleRef.current = false;
      setAndroidKbPad(0);
    }
  }, [activeTab, androidKbPad]);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 250);

  const decoratedRows = useMemo<DecoratedRow[]>(() => {
    const cleanBase = serverState.resolvedUrl.replace(/\/+$/, '');
    let prevDay = '';
    return messages.map((msg, index) => {
      const dateStr = formatDateLabel(msg.timestamp);
      const dateLabel = dateStr !== prevDay ? dateStr : undefined;
      if (dateLabel) prevDay = dateStr;

      const prev = index > 0 ? messages[index - 1] : null;
      const next = index < messages.length - 1 ? messages[index + 1] : null;

      const prevTs = prev ? new Date(prev.timestamp).getTime() : 0;
      const curTs = new Date(msg.timestamp).getTime();
      const nextTs = next ? new Date(next.timestamp).getTime() : 0;

      const sameAsPrev =
        Boolean(prev) &&
        prev!.type !== 'system' &&
        msg.type !== 'system' &&
        prev!.sender === msg.sender &&
        !dateLabel &&
        Math.abs(curTs - prevTs) < 3 * 60 * 1000;

      const nextHasDateBreak = Boolean(next && formatDateLabel(next.timestamp) !== dateStr);
      const sameAsNext =
        Boolean(next) &&
        next!.type !== 'system' &&
        msg.type !== 'system' &&
        next!.sender === msg.sender &&
        !nextHasDateBreak &&
        Math.abs(nextTs - curTs) < 3 * 60 * 1000;

      const att = resolveChatAttachment(msg);
      if (att.downloadUrl && !att.downloadUrl.startsWith('http')) {
        att.downloadUrl = `${cleanBase}${att.downloadUrl.startsWith('/') ? '' : '/'}${att.downloadUrl}`;
      }

      const jumboEmojis =
        msg.type === 'text' && !att.isAttachment && !msg.replyTo
          ? extractStandaloneEmojis(msg.text)
          : null;

      return {
        msg,
        dateLabel,
        isFirstInGroup: !sameAsPrev,
        isLastInGroup: !sameAsNext,
        att,
        jumboEmojis,
        reactionsList: groupMessageReactions(msg.reactions),
      };
    });
  }, [messages, serverState.resolvedUrl]);

  const msgIndexById = useMemo(() => {
    const map = new Map<string, number>();
    decoratedRows.forEach((row, i) => map.set(row.msg.id, i));
    return map;
  }, [decoratedRows]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const indices: number[] = [];
    decoratedRows.forEach((row, idx) => {
      if (row.msg.type === 'system') return;
      const haystack = `${row.msg.text || ''} ${row.att.name || ''}`.toLowerCase();
      if (haystack.includes(q)) indices.push(idx);
    });
    return indices;
  }, [decoratedRows, searchQuery]);

  const jumpToIndex = useCallback(
    (index: number) => {
      if (index < 0 || index >= decoratedRows.length) return;
      const targetId = decoratedRows[index]?.msg.id;
      listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.45 });
      if (targetId) {
        setHighlightedMsgId(targetId);
        if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = setTimeout(() => setHighlightedMsgId(null), 1300);
      }
    },
    [decoratedRows],
  );

  useEffect(() => {
    if (searchMatches.length > 0) {
      const last = searchMatches.length - 1;
      setActiveMatchIdx(last);
      jumpToIndex(searchMatches[last]);
    } else {
      setActiveMatchIdx(0);
    }
  }, [searchMatches, jumpToIndex]);

  useEffect(() => {
    if (decoratedRows.length > 0 && !showScrollDown && !searchOpen) {
      const timer = setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 90);
      return () => clearTimeout(timer);
    }
  }, [decoratedRows.length, searchOpen, showScrollDown]);

  const handleCopyRoomId = async () => {
    triggerSelectionHaptic();
    await Clipboard.setStringAsync(`${serverState.resolvedUrl.replace(/\/+$/, '')}/chat?room=${encodeURIComponent(chatId)}`);
    showToast(`Invite link copied for @${chatId}`);
  };

  const openWebRoom = () => {
    const url = `${serverState.resolvedUrl.replace(/\/+$/, '')}/chat?chat=${encodeURIComponent(chatId)}`;
    WebBrowser.openBrowserAsync(url).catch(() => {});
  };

  const handleDraftChange = (val: string) => {
    setDraft(val);
    const now = Date.now();
    if (val.trim().length > 0 && now - lastTypingEmitRef.current > 2000) {
      lastTypingEmitRef.current = now;
      notifyTyping(true);
    } else if (val.trim().length === 0) {
      notifyTyping(false);
    }
  };

  const handleSend = async (explicitText?: string) => {
    const clean = (explicitText ?? draft).trim();
    if (!clean) return;
    if (!explicitText) {
      setDraft('');
      setInputHeight(26);
    }
    notifyTyping(false);

    if (editingMsg && !explicitText) {
      const target = editingMsg;
      setEditingMsg(null);
      const res = await editMessage(target.id, clean);
      if (!res.ok) showToast(res.error ?? 'Could not edit message');
      return;
    }

    const quote = replyTo ?? undefined;
    setReplyTo(null);
    const res = await sendText(clean, quote);
    if (!res.ok) {
      if (!explicitText) setDraft(clean);
      showToast(res.error ?? 'Message failed');
    } else {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    }
  };

  const beginReply = useCallback((msg: ChatMessage) => {
    const att = resolveChatAttachment(msg);
    setEditingMsg(null);
    setReplyTo({
      id: msg.id,
      sender: msg.sender === 'Client' ? 'You' : 'Raoprime',
      text: msg.text || (att.isAttachment ? att.name : 'Attachment'),
    });
    setTimeout(() => inputRef.current?.focus(), 60);
  }, []);

  const handlePickDocument = async (mimeTypes: string[]) => {
    setAttachModalOpen(false);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: mimeTypes,
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      setUploadPct(0.05);
      const res = await sendAttachment(
        {
          uri: asset.uri,
          name: asset.name,
          size: asset.size ?? 0,
          mimeType: asset.mimeType ?? 'application/octet-stream',
          webFile: asset.file,
        },
        (frac) => setUploadPct(frac),
      );
      if (!res.ok) showToast(res.error ?? 'Upload failed');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'File selection failed');
    } finally {
      setUploadPct(null);
    }
  };

  const handlePickPhoto = async () => {
    setAttachModalOpen(false);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted && Platform.OS !== 'web') {
        showToast('Photo library access needed for images');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      const name = asset.fileName || `studio_img_${Date.now()}.jpg`;
      setUploadPct(0.08);
      const uploadRes = await sendAttachment(
        {
          uri: asset.uri,
          name,
          size: asset.fileSize ?? 0,
          mimeType: asset.mimeType || 'image/jpeg',
          webFile: (asset as { file?: File }).file,
        },
        (frac) => setUploadPct(frac),
      );
      if (!uploadRes.ok) showToast(uploadRes.error ?? 'Image upload failed');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not attach image');
    } finally {
      setUploadPct(null);
    }
  };

  const startVoiceRecording = async () => {
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        showToast('Microphone access is needed for voice notes.');
        return;
      }
      if (Platform.OS !== 'web') {
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
          interruptionMode: 'doNotMix',
          shouldPlayInBackground: false,
          shouldRouteThroughEarpiece: false,
        });
      }
      await recorder.prepareToRecordAsync();
      recorder.record();
      setEmojiDrawerOpen(false);
      setIsRecordingVoice(true);
      triggerImpactHaptic();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Microphone unavailable on this device');
      setIsRecordingVoice(false);
    }
  };

  const stopAndSendVoice = async (cancel = false) => {
    try {
      await recorder.stop();
      const recordedUri = recorder.uri;
      setIsRecordingVoice(false);
      if (Platform.OS !== 'web') {
        await setAudioModeAsync({
          allowsRecording: false,
          shouldPlayInBackground: true,
          playsInSilentMode: true,
          interruptionMode: 'duckOthers',
          shouldRouteThroughEarpiece: false,
        });
      }
      if (cancel || !recordedUri) return;

      const ext = Platform.OS === 'web' ? 'webm' : 'm4a';
      const mime = Platform.OS === 'web' ? 'audio/webm' : 'audio/mp4';
      setUploadPct(0.1);
      const res = await sendAttachment(
        {
          uri: recordedUri,
          name: `voice_note_${Date.now()}.${ext}`,
          size: 0,
          mimeType: mime,
        },
        (frac) => setUploadPct(frac),
      );
      if (!res.ok) showToast(res.error ?? 'Voice memo upload failed');
      else triggerSuccessHaptic();
    } catch (err) {
      setIsRecordingVoice(false);
      showToast(err instanceof Error ? err.message : 'Voice note failed');
    } finally {
      setUploadPct(null);
    }
  };

  const openDocumentExternal = async (att: ResolvedChatAttachment) => {
    if (!att.downloadUrl) return;
    await WebBrowser.openBrowserAsync(att.downloadUrl).catch(() => {});
  };

  const liveOnline = isServerOnline || wsStatus === 'connected';
  const statusText = isRoomEnded
    ? 'Session ended'
    : isProducerTyping
      ? 'Typing...'
      : liveOnline
        ? `Online · @${chatId}`
        : 'Syncing room...';

  const renderMessage = useCallback(
    ({ item: row }: { item: DecoratedRow }) => {
      const { msg, dateLabel, isFirstInGroup, isLastInGroup, att, jumboEmojis, reactionsList } = row;

      if (msg.type === 'system') {
        return (
          <View>
            {dateLabel ? (
              <View style={styles.datePillWrap}>
                <Text style={styles.datePillText}>{dateLabel}</Text>
              </View>
            ) : null}
            <View style={styles.systemRow}>
              <Text style={styles.systemText}>{msg.text}</Text>
            </View>
          </View>
        );
      }

      const isClient = msg.sender === 'Client';
      const isHighlighted = highlightedMsgId === msg.id;

      // WhatsApp / Telegram-style stacked bubble radius math
      const bubbleShapeStyle = isClient
        ? {
            borderRadius: 18,
            borderTopRightRadius: isFirstInGroup ? 18 : 5,
            borderBottomRightRadius: isLastInGroup ? 6 : 5,
          }
        : {
            borderRadius: 18,
            borderTopLeftRadius: isFirstInGroup ? 18 : 5,
            borderBottomLeftRadius: isLastInGroup ? 6 : 5,
          };

      return (
        <View>
          {dateLabel ? (
            <View style={styles.datePillWrap}>
              <Text style={styles.datePillText}>{dateLabel}</Text>
            </View>
          ) : null}

          <SwipeableBubbleRow
            isClient={isClient}
            isFirstInGroup={isFirstInGroup}
            onSwipeReply={() => beginReply(msg)}
          >
            {(triggerHeartBurst) => {
              const handleBubblePress = () => {
                const now = Date.now();
                const prevTap = lastTapMapRef.current.get(msg.id) || 0;
                if (now - prevTap < 270) {
                  lastTapMapRef.current.delete(msg.id);
                  triggerImpactHaptic();
                  triggerHeartBurst();
                  toggleReaction(msg.id, '❤️');
                  return;
                }
                lastTapMapRef.current.set(msg.id, now);
                if (att.isAttachment && att.kind === 'image' && att.downloadUrl) {
                  setLightboxPhoto({
                    url: att.downloadUrl,
                    title: att.name,
                    subtitle: att.formattedSize || formatTimeShort(msg.timestamp),
                  });
                } else if (att.isAttachment && att.kind !== 'audio') {
                  openDocumentExternal(att);
                }
              };

              return (
                <>
                  {!isClient ? (
                    <View style={styles.inboundAvatarCol}>
                      {isLastInGroup ? (
                        <RNImage source={BrandAssets.logo} style={styles.msgProducerAvatar} />
                      ) : null}
                    </View>
                  ) : null}

                  <View
                    style={[
                      styles.bubbleColumn,
                      isClient ? styles.bubbleColEnd : styles.bubbleColStart,
                      reactionsList.length > 0 && { marginBottom: 10 },
                    ]}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Message"
                      delayLongPress={260}
                      onLongPress={() => {
                        triggerImpactHaptic();
                        setExpandedReactionCatalog(false);
                        setActionMsg(msg);
                      }}
                      onPress={handleBubblePress}
                      style={({ pressed }) => [
                        jumboEmojis
                          ? styles.jumboBubble
                          : [
                              styles.bubble,
                              isClient ? styles.bubbleClient : styles.bubbleProducer,
                              bubbleShapeStyle,
                              att.isAttachment && att.kind === 'image' && styles.bubbleImagePad,
                            ],
                        isHighlighted && styles.bubbleHighlightRing,
                        pressed && !jumboEmojis && { opacity: 0.92 },
                      ]}
                    >
                      {msg.replyTo ? (
                        <Pressable
                          onPress={() => {
                            const targetIdx = msgIndexById.get(msg.replyTo!.id);
                            if (targetIdx !== undefined) {
                              jumpToIndex(targetIdx);
                            }
                          }}
                          style={[
                            styles.replyQuote,
                            isClient ? styles.replyQuoteClient : styles.replyQuoteProducer,
                          ]}
                        >
                          <Text style={styles.replyQuoteSender} numberOfLines={1}>
                            {msg.replyTo.sender}
                          </Text>
                          <Text style={styles.replyQuoteBody} numberOfLines={2}>
                            {msg.replyTo.text}
                          </Text>
                        </Pressable>
                      ) : null}

                      {/* Rich Inline Attachments */}
                      {att.isAttachment && att.kind === 'image' && att.downloadUrl ? (
                        <View style={styles.photoAttachmentWrap}>
                          <Image
                            source={{ uri: att.downloadUrl }}
                            style={styles.photoAttachmentImg}
                            contentFit="cover"
                            transition={140}
                          />
                        </View>
                      ) : att.isAttachment && att.kind === 'audio' && att.downloadUrl ? (
                        <ChatAudioBubble
                          uri={att.downloadUrl}
                          title={att.name}
                          formattedSize={att.formattedSize}
                          isVoice={msg.type === 'voice'}
                          isClient={isClient}
                        />
                      ) : att.isAttachment ? (
                        <View
                          style={[
                            styles.docCard,
                            isClient ? styles.docCardClient : styles.docCardProducer,
                          ]}
                        >
                          <View
                            style={[
                              styles.docIconCircle,
                              isClient && { backgroundColor: 'rgba(255,255,255,0.2)' },
                            ]}
                          >
                            <Feather
                              name={att.kind === 'video' ? 'film' : 'file-text'}
                              size={16}
                              color={Colors.accentWhite}
                            />
                          </View>
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text style={styles.docTitle} numberOfLines={1}>
                              {att.name}
                            </Text>
                            <Text style={styles.docSub}>
                              {(att.ext || 'FILE').toUpperCase()}
                              {att.formattedSize ? ` · ${att.formattedSize}` : ''}
                            </Text>
                          </View>
                          <Feather name="download" size={15} color="rgba(255,255,255,0.8)" />
                        </View>
                      ) : null}

                      {/* Interactive Admin Demo Submission Card OR Jumbo 3D Sticker Row OR Crisp Body Copy */}
                      {msg.action?.kind === 'demo_submit_invite' ? (
                        <View style={styles.demoInviteCard}>
                          <View style={styles.demoInviteBadge}>
                            <Feather name="upload-cloud" size={12} color="#F3D6DC" />
                            <Text style={styles.demoInviteBadgeText}>RAOPRIME A&amp;R INVITE</Text>
                          </View>
                          <Text style={styles.demoInviteTitle}>
                            {msg.action.title || 'Demo Submission Unlocked'}
                          </Text>
                          {msg.action.subtitle ? (
                            <Text style={styles.demoInviteSub}>{msg.action.subtitle}</Text>
                          ) : null}
                          <Pressable
                            onPress={() => {
                              triggerImpactHaptic();
                              setDemoSubmitOpen(true);
                            }}
                            style={({ pressed }) => [styles.demoInviteBtn, pressed && { opacity: 0.85 }]}
                            accessibilityRole="button"
                            accessibilityLabel="Open Submit Studio"
                          >
                            <Text style={styles.demoInviteBtnText}>
                              {msg.action.ctaLabel || 'Open Submit Studio'}
                            </Text>
                            <Feather name="arrow-right" size={14} color="#140A0D" />
                          </Pressable>
                        </View>
                      ) : jumboEmojis ? (
                        <View style={styles.jumboRow}>
                          {jumboEmojis.map((glyph, idx) => (
                            <Emoji3D key={`${msg.id}_j_${idx}`} glyph={glyph} size={48} />
                          ))}
                        </View>
                      ) : msg.text ? (
                        <Text
                          style={[
                            styles.msgText,
                            att.isAttachment && att.kind === 'image' && styles.photoCaptionText,
                          ]}
                        >
                          {msg.text}
                        </Text>
                      ) : null}

                      {/* Footer timestamp + delivery/seen tick */}
                      <View
                        style={[
                          styles.metaFooter,
                          jumboEmojis && styles.jumboMetaPill,
                          att.isAttachment && att.kind === 'image' && !msg.text && styles.photoMetaPadding,
                        ]}
                      >
                        {msg.isEdited ? <Text style={styles.editedTag}>edited</Text> : null}
                        <Text
                          style={[
                            styles.metaTime,
                            !isClient && !jumboEmojis && { color: Colors.textSecondary },
                          ]}
                        >
                          {formatTimeShort(msg.timestamp)}
                        </Text>
                        {isClient ? (
                          msg.status === 'sending' ? (
                            <ActivityIndicator size={10} color={Colors.accentWhite} />
                          ) : msg.status === 'failed' ? (
                            <Pressable
                              onPress={() => retryOutboxMessage(msg.id)}
                              hitSlop={8}
                              style={styles.retryInlinePill}
                              accessibilityRole="button"
                              accessibilityLabel="Retry sending queued message"
                            >
                              <Feather name="alert-circle" size={11} color={Colors.accentRed} />
                              <Text style={styles.retryInlineText}>Tap to retry</Text>
                            </Pressable>
                          ) : msg.status === 'seen' ? (
                            <Ionicons name="checkmark-done" size={14} color="#7DD3FC" />
                          ) : (
                            <Ionicons
                              name={msg.status === 'delivered' ? 'checkmark-done' : 'checkmark'}
                              size={14}
                              color="rgba(255,255,255,0.72)"
                            />
                          )
                        ) : null}
                      </View>
                    </Pressable>

                    {/* Deduplicated Floating 3D Reaction Pills */}
                    {reactionsList.length > 0 ? (
                      <View
                        style={[
                          styles.reactionsRowFloat,
                          isClient ? { alignSelf: 'flex-end' } : { alignSelf: 'flex-start' },
                        ]}
                      >
                        {reactionsList.map((r) => (
                          <Pressable
                            key={r.emoji}
                            onPress={() => {
                              triggerSelectionHaptic();
                              toggleReaction(msg.id, r.emoji);
                            }}
                            style={({ pressed }) => [
                              styles.reactionPill,
                              r.myReacted && styles.reactionPillActive,
                              pressed && { opacity: 0.78 },
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel={`Reaction ${r.emoji}`}
                          >
                            <Emoji3D glyph={r.emoji} size={15} />
                            {r.count > 1 ? (
                              <Text style={styles.reactionCountText}>{r.count}</Text>
                            ) : null}
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                  </View>
                </>
              );
            }}
          </SwipeableBubbleRow>
        </View>
      );
    },
    [beginReply, highlightedMsgId, jumpToIndex, msgIndexById, toggleReaction],
  );

  const StudioBanner = (
    <View style={styles.bannerWrap}>
      <RNImage source={BrandAssets.logo} style={styles.bannerLogo} />
      <View style={styles.bannerTitleRow}>
        <Text style={styles.bannerTitle}>Raoprime Producer Desk</Text>
        <VerifiedBadge size={14} color={Colors.accentBlue} />
      </View>
      <Text style={styles.bannerDesc}>
        Direct obsidian studio line · @{chatId}
      </Text>

      <View style={styles.bannerLinksRow}>
        {STUDIO_HIGHLIGHTS.slice(0, 3).map((h, idx) => (
          <React.Fragment key={h.id}>
            {idx > 0 ? <Text style={styles.bannerSep}>·</Text> : null}
            <Pressable
              onPress={() => setActiveStoryIndex(idx)}
              hitSlop={6}
            >
              <Text style={styles.bannerLinkText}>{h.label}</Text>
            </Pressable>
          </React.Fragment>
        ))}
      </View>
    </View>
  );

  return (
    <View
      ref={chatRootRef}
      onLayout={(e) => {
        if (!keyboardVisibleRef.current) {
          closedHeightRef.current = e.nativeEvent.layout.height;
        }
      }}
      style={styles.root}
    >
      {/* Streamlined Single-Row Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Pressable
            onPress={() => popTabHistory()}
            style={styles.backBtn}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Back to previous screen"
          >
            <Feather name="chevron-left" size={22} color={Colors.textPrimary} />
          </Pressable>

          <Pressable
            onPress={() => setRoomInfoOpen(true)}
            style={({ pressed }) => [styles.headerProfileTrigger, pressed && { opacity: 0.78 }]}
            accessibilityRole="button"
            accessibilityLabel="Open studio room details and shared files"
          >
            <View style={styles.avatarWrap}>
              <RNImage source={BrandAssets.logo} style={styles.headerAvatar} />
              <View
                style={[
                  styles.avatarOnlineDot,
                  {
                    backgroundColor: isProducerTyping
                      ? Colors.accentBlue
                      : liveOnline
                        ? Colors.accentGreen
                        : Colors.accentAmber,
                  },
                ]}
              />
            </View>

            <View style={styles.headerMeta}>
              <View style={styles.headerTitleRow}>
                <Text style={styles.headerName}>Raoprime</Text>
                <VerifiedBadge size={13} color={Colors.accentBlue} />
              </View>
              <Text
                style={[styles.headerStatus, isProducerTyping && { color: Colors.accentBlue }]}
                numberOfLines={1}
              >
                {statusText}
              </Text>
            </View>
          </Pressable>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => {
              setEmojiDrawerOpen(false);
              setSearchOpen((prev) => {
                if (prev) setSearchQuery('');
                return !prev;
              });
            }}
            style={[styles.headerIconBtn, searchOpen && styles.headerIconBtnActive]}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Search in chat"
          >
            <Feather
              name="search"
              size={18}
              color={searchOpen ? Colors.accentWhite : Colors.textSecondary}
            />
          </Pressable>

          <Pressable
            onPress={() => setRoomInfoOpen(true)}
            style={styles.headerIconBtn}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Studio room files and info"
          >
            <Feather name="info" size={18} color={Colors.textSecondary} />
          </Pressable>
        </View>
      </View>

      {searchOpen ? (
        <ChatSearchBar
          query={searchQuery}
          onChangeQuery={setSearchQuery}
          matchCount={searchMatches.length}
          activeIndex={activeMatchIdx}
          onPrev={() => {
            if (searchMatches.length === 0) return;
            const prevIdx = (activeMatchIdx - 1 + searchMatches.length) % searchMatches.length;
            setActiveMatchIdx(prevIdx);
            jumpToIndex(searchMatches[prevIdx]);
          }}
          onNext={() => {
            if (searchMatches.length === 0) return;
            const nextIdx = (activeMatchIdx + 1) % searchMatches.length;
            setActiveMatchIdx(nextIdx);
            jumpToIndex(searchMatches[nextIdx]);
          }}
          onClose={() => {
            setSearchOpen(false);
            setSearchQuery('');
          }}
        />
      ) : null}

      <KeyboardAvoidingView
        style={[
          styles.flex,
          Platform.OS === 'android' && androidKbPad > 0 ? { paddingBottom: androidKbPad } : null,
        ]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top : 0}
      >
        <ImageBackground
          source={BrandAssets.chatWallpaper}
          resizeMode="repeat"
          style={styles.chatWallpaperStage}
          imageStyle={styles.chatWallpaperImg}
        >
          {messagesError && messages.length === 0 ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{messagesError}</Text>
              <Pressable onPress={() => refreshChat()}>
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          ) : null}

          {messagesLoading && messages.length === 0 ? (
            <View style={styles.centerBox}>
              <ActivityIndicator color={Colors.accentWhite} />
            </View>
          ) : (
            <FlatList
              ref={listRef}
              data={decoratedRows}
              keyExtractor={(r) => r.msg.id}
              renderItem={renderMessage}
              ListHeaderComponent={StudioBanner}
              ListFooterComponent={
                isProducerTyping ? (
                  <View style={styles.typingIndicator}>
                    <RNImage source={BrandAssets.logo} style={styles.typingMiniAvatar} />
                    <View style={styles.typingBubble}>
                      <LiveStatusDot active color={Colors.accentBlue} size={6} />
                      <Text style={styles.typingText}>Typing...</Text>
                    </View>
                  </View>
                ) : undefined
              }
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              onScroll={(e) => {
                const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
                const distFromBottom =
                  contentSize.height - (contentOffset.y + layoutMeasurement.height);
                setShowScrollDown(distFromBottom > 260);
              }}
              scrollEventThrottle={100}
              onScrollToIndexFailed={({ index }) => {
                listRef.current?.scrollToOffset({
                  offset: Math.max(0, index * 86),
                  animated: true,
                });
                setTimeout(() => {
                  listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.45 });
                }, 180);
              }}
            />
          )}

          {showScrollDown ? (
            <Pressable
              onPress={() => {
                setShowScrollDown(false);
                listRef.current?.scrollToEnd({ animated: true });
              }}
              style={({ pressed }) => [styles.scrollBottomFab, pressed && { opacity: 0.84 }]}
              accessibilityRole="button"
              accessibilityLabel="Jump to latest messages"
            >
              <Feather name="chevron-down" size={20} color={Colors.accentWhite} />
            </Pressable>
          ) : null}
        </ImageBackground>

        {uploadPct !== null ? (
          <View style={styles.uploadBar}>
            <Text style={styles.uploadLabel}>
              Uploading studio file · {Math.round(uploadPct * 100)}%
            </Text>
            <View style={styles.uploadTrack}>
              <View style={[styles.uploadFill, { width: `${Math.round(uploadPct * 100)}%` }]} />
            </View>
          </View>
        ) : null}

        {replyTo || editingMsg ? (
          <View style={styles.replyComposerBar}>
            <View style={styles.replyStripe} />
            <View style={{ flex: 1 }}>
              <Text style={styles.replyBarTitle}>
                {editingMsg ? 'Editing message' : `Replying to ${replyTo?.sender}`}
              </Text>
              <Text style={styles.replyBarSub} numberOfLines={1}>
                {editingMsg ? editingMsg.text : replyTo?.text}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                setReplyTo(null);
                setEditingMsg(null);
                if (editingMsg) setDraft('');
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Cancel reply or edit"
            >
              <Feather name="x" size={18} color={Colors.textSecondary} />
            </Pressable>
          </View>
        ) : null}

        {!messagesLoading && messages.length === 0 && !isRoomEnded ? (
          <View style={styles.bottomStarterDock}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.bottomStarterScroll}
            >
              {QUICK_PROMPTS.map((p) => (
                <Pressable
                  key={p.label}
                  onPress={() => sendText(p.text)}
                  style={({ pressed }) => [styles.starterCard, pressed && { opacity: 0.72 }]}
                  accessibilityRole="button"
                >
                  <Text style={styles.starterChipText}>{p.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {isRoomEnded ? (
          <View style={styles.endedNotice}>
            <Text style={styles.endedText}>Session archived · Switch handle in Settings</Text>
          </View>
        ) : isRecordingVoice ? (
          <View style={styles.voiceBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Discard voice recording"
              onPress={() => stopAndSendVoice(true)}
              style={styles.voiceCancelBtn}
            >
              <Feather name="trash-2" size={18} color={Colors.accentRed} />
            </Pressable>

            <View style={styles.voiceTimerCluster}>
              <LiveStatusDot active color={Colors.accentRed} size={7} />
              <Text style={styles.voiceTimerText}>
                Recording · {formatDurationSeconds((recorderState.durationMillis ?? 0) / 1000)}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send voice recording"
              onPress={() => stopAndSendVoice(false)}
              style={styles.voiceSendBtn}
            >
              <Feather name="arrow-up" size={18} color={Colors.textInverse} />
            </Pressable>
          </View>
        ) : (
          <View style={styles.composerRow}>
            <Pressable
              onPress={() => {
                setEmojiDrawerOpen(false);
                setAttachModalOpen(true);
              }}
              style={({ pressed }) => [styles.composerIconBtn, pressed && { opacity: 0.7 }]}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Attach audio stem, photo, or document"
            >
              <Feather name="plus" size={22} color={Colors.textPrimary} />
            </Pressable>

            <View style={styles.inputShell}>
              <TextInput
                ref={inputRef}
                value={draft}
                onChangeText={handleDraftChange}
                onFocus={() => {
                  setEmojiDrawerOpen(false);
                  setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 140);
                }}
                onContentSizeChange={(e) => {
                  const nextH = Math.min(126, Math.max(26, Math.ceil(e.nativeEvent.contentSize.height)));
                  setInputHeight(nextH);
                }}
                placeholder="Message Raoprime..."
                placeholderTextColor="#7D7D8C"
                multiline
                style={[styles.textInput, WebInputReset, { height: inputHeight }]}
                onSubmitEditing={() => {
                  if (Platform.OS === 'web') handleSend();
                }}
              />

              <Pressable
                onPress={() => {
                  if (emojiDrawerOpen) {
                    setEmojiDrawerOpen(false);
                  } else {
                    inputRef.current?.blur();
                    setEmojiDrawerOpen(true);
                  }
                }}
                hitSlop={6}
                style={styles.inlineEmojiBtn}
                accessibilityRole="button"
                accessibilityLabel="Toggle 3D emoji tray"
              >
                <Feather
                  name={emojiDrawerOpen ? 'chevron-down' : 'smile'}
                  size={20}
                  color={emojiDrawerOpen ? Colors.accentBlue : Colors.textSecondary}
                />
              </Pressable>
            </View>

            {draft.trim().length > 0 ? (
              <Pressable
                onPress={() => handleSend()}
                style={({ pressed }) => [styles.sendBtn, pressed && { opacity: 0.85 }]}
                accessibilityRole="button"
                accessibilityLabel="Send message"
              >
                <Feather name="arrow-up" size={20} color={Colors.textInverse} />
              </Pressable>
            ) : (
              <Pressable
                onPress={startVoiceRecording}
                style={({ pressed }) => [styles.composerIconBtn, pressed && { opacity: 0.7 }]}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Record voice memo"
              >
                <Feather name="mic" size={21} color={Colors.textPrimary} />
              </Pressable>
            )}
          </View>
        )}

        {emojiDrawerOpen && !isRecordingVoice && !isRoomEnded ? (
          <Emoji3DPickerTray
            onSelectEmoji={(glyph) => handleDraftChange(`${draft}${glyph}`)}
            onSendSoloEmoji={(glyph) => handleSend(glyph)}
          />
        ) : null}
      </KeyboardAvoidingView>

      {/* Attachment Picker Sheet */}
      <Modal
        visible={attachModalOpen}
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        animationType="fade"
        onRequestClose={() => setAttachModalOpen(false)}
      >
        <ModalSafeContainer style={styles.sheetBackdrop} ignoreTop>
          <Pressable style={styles.sheetBackdropHit} onPress={() => setAttachModalOpen(false)}>
            <Pressable style={styles.attachSheet} onPress={(e) => e.stopPropagation()}>
              <View style={styles.sheetGrabber} />
              <Text style={styles.sheetHeading}>Share to Studio Room</Text>

              <View style={styles.attachGrid}>
                <Pressable
                  onPress={() => handlePickDocument(['audio/*', 'application/zip'])}
                  style={styles.attachTile}
                >
                  <Feather name="music" size={20} color={Colors.accentBlue} />
                  <Text style={styles.attachTileTitle}>Audio / ZIP</Text>
                </Pressable>

                <Pressable onPress={handlePickPhoto} style={styles.attachTile}>
                  <Feather name="image" size={20} color={Colors.textPrimary} />
                  <Text style={styles.attachTileTitle}>Photo</Text>
                </Pressable>

                <Pressable onPress={() => handlePickDocument(['*/*'])} style={styles.attachTile}>
                  <Feather name="file-text" size={20} color={Colors.textPrimary} />
                  <Text style={styles.attachTileTitle}>Document</Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    setAttachModalOpen(false);
                    setDemoSubmitOpen(true);
                  }}
                  style={styles.attachTile}
                >
                  <Feather name="upload-cloud" size={20} color={Colors.accentGreen} />
                  <Text style={styles.attachTileTitle}>Pitch Demo</Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </ModalSafeContainer>
      </Modal>

      {/* Long-Press Floating 3D Reactions + Actions Sheet */}
      <Modal
        visible={Boolean(actionMsg)}
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        animationType="fade"
        onRequestClose={() => setActionMsg(null)}
      >
        <ModalSafeContainer style={styles.sheetBackdrop} ignoreTop>
          <Pressable style={styles.sheetBackdropHit} onPress={() => setActionMsg(null)}>
            <Pressable style={styles.attachSheet} onPress={(e) => e.stopPropagation()}>
              <View style={styles.sheetGrabber} />

              <View style={styles.reactionRow}>
                {QUICK_REACTION_GLYPHS.map((glyph) => {
                  const active = actionMsg?.reactions?.Client === glyph;
                  return (
                    <Pressable
                      key={glyph}
                      onPress={() => {
                        triggerSelectionHaptic();
                        if (actionMsg) toggleReaction(actionMsg.id, glyph);
                        setActionMsg(null);
                      }}
                      style={[styles.reactionChip, active && styles.reactionChipActive]}
                      accessibilityRole="button"
                      accessibilityLabel={`React with ${glyph}`}
                    >
                      <Emoji3D glyph={glyph} size={28} />
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => setExpandedReactionCatalog((prev) => !prev)}
                  style={[
                    styles.reactionChip,
                    expandedReactionCatalog && styles.reactionChipActive,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="More 3D reactions"
                >
                  <Feather
                    name={expandedReactionCatalog ? 'chevron-up' : 'plus'}
                    size={18}
                    color={Colors.textPrimary}
                  />
                </Pressable>
              </View>

              {expandedReactionCatalog ? (
                <ScrollView
                  style={{ maxHeight: 150, marginBottom: 8 }}
                  contentContainerStyle={styles.expandedReactGrid}
                  showsVerticalScrollIndicator={false}
                >
                  {EMOJI_3D_CATALOG.map((item) => (
                    <Pressable
                      key={item.id}
                      onPress={() => {
                        triggerSelectionHaptic();
                        if (actionMsg) toggleReaction(actionMsg.id, item.glyph);
                        setActionMsg(null);
                      }}
                      style={styles.expandedReactBtn}
                    >
                      <Emoji3D glyph={item.glyph} size={28} />
                    </Pressable>
                  ))}
                </ScrollView>
              ) : null}

              <Pressable
                style={styles.menuRow}
                onPress={() => {
                  if (actionMsg) beginReply(actionMsg);
                  setActionMsg(null);
                }}
              >
                <Feather name="corner-up-left" size={18} color={Colors.textPrimary} />
                <Text style={styles.menuLabel}>Reply</Text>
              </Pressable>

              {actionMsg?.text ? (
                <Pressable
                  style={styles.menuRow}
                  onPress={async () => {
                    if (actionMsg?.text) {
                      await Clipboard.setStringAsync(actionMsg.text);
                      showToast('Copied text');
                    }
                    setActionMsg(null);
                  }}
                >
                  <Feather name="copy" size={18} color={Colors.textPrimary} />
                  <Text style={styles.menuLabel}>Copy</Text>
                </Pressable>
              ) : null}

              {actionMsg ? (() => {
                const att = resolveChatAttachment(actionMsg);
                if (!att.isAttachment || !att.downloadUrl) return null;
                const cleanUrl = att.downloadUrl.startsWith('http')
                  ? att.downloadUrl
                  : `${serverState.resolvedUrl.replace(/\/+$/, '')}${att.downloadUrl.startsWith('/') ? '' : '/'}${att.downloadUrl}`;
                return (
                  <Pressable
                    style={styles.menuRow}
                    onPress={() => {
                      const target = { ...att, downloadUrl: cleanUrl };
                      setActionMsg(null);
                      if (target.kind === 'image') {
                        setLightboxPhoto({
                          url: cleanUrl,
                          title: target.name,
                          subtitle: target.formattedSize,
                        });
                      } else {
                        openDocumentExternal(target);
                      }
                    }}
                  >
                    <Feather
                      name={att.kind === 'image' ? 'maximize-2' : 'download'}
                      size={18}
                      color={Colors.textPrimary}
                    />
                    <Text style={styles.menuLabel}>
                      {att.kind === 'image' ? 'View full photo' : 'Open / download file'}
                    </Text>
                  </Pressable>
                );
              })() : null}

              {actionMsg && actionMsg.sender === 'Client' && actionMsg.type === 'text' ? (
                <Pressable
                  style={styles.menuRow}
                  onPress={() => {
                    setEditingMsg(actionMsg);
                    setDraft(actionMsg.text || '');
                    setActionMsg(null);
                    setTimeout(() => inputRef.current?.focus(), 60);
                  }}
                >
                  <Feather name="edit-2" size={18} color={Colors.textPrimary} />
                  <Text style={styles.menuLabel}>Edit message</Text>
                </Pressable>
              ) : null}

              {actionMsg && actionMsg.sender === 'Client' ? (
                <Pressable
                  style={styles.menuRow}
                  onPress={() => {
                    deleteMessage(actionMsg.id);
                    setActionMsg(null);
                  }}
                >
                  <Feather name="trash-2" size={18} color={Colors.accentRed} />
                  <Text style={[styles.menuLabel, { color: Colors.accentRed }]}>Unsend message</Text>
                </Pressable>
              ) : null}
            </Pressable>
          </Pressable>
        </ModalSafeContainer>
      </Modal>

      <PhotoLightboxModal
        photo={lightboxPhoto}
        onClose={() => setLightboxPhoto(null)}
        onToast={showToast}
      />

      <RoomInfoModal
        visible={roomInfoOpen}
        onClose={() => setRoomInfoOpen(false)}
        chatId={chatId}
        serverUrl={serverState.resolvedUrl}
        isOnline={liveOnline}
        messages={messages}
        onCopyInvite={handleCopyRoomId}
        onOpenWebRoom={openWebRoom}
        onOpenSwitchRoom={() => setWebSyncOpen(true)}
        onOpenHighlights={() => setActiveStoryIndex(0)}
        onOpenPhoto={(url, title, subtitle) => {
          setRoomInfoOpen(false);
          setLightboxPhoto({ url, title, subtitle });
        }}
        onOpenAttachment={(att) => openDocumentExternal(att)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  flex: {
    flex: 1,
  },
  chatWallpaperStage: {
    flex: 1,
    backgroundColor: Colors.background,
    overflow: 'hidden',
  },
  chatWallpaperImg: {
    opacity: 0.94,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 58,
    paddingHorizontal: Spacing.sm,
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
    backgroundColor: Colors.background,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerProfileTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    gap: 10,
  },
  avatarWrap: {
    position: 'relative',
  },
  headerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
  },
  avatarOnlineDot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.background,
  },
  headerMeta: {
    flex: 1,
    minWidth: 0,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  headerName: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 15.5,
    color: Colors.textPrimary,
  },
  headerStatus: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingRight: 4,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconBtnActive: {
    backgroundColor: Colors.surfaceElevated,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    backgroundColor: Colors.accentRedSoft,
    borderBottomWidth: HairlineWidth,
    borderBottomColor: 'rgba(248,113,113,0.22)',
  },
  errorText: {
    color: Colors.accentRed,
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
  },
  retryText: {
    color: Colors.accentWhite,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: 24,
  },
  bannerWrap: {
    alignItems: 'center',
    paddingTop: 14,
    paddingBottom: 22,
    paddingHorizontal: Spacing.md,
    gap: 5,
  },
  bannerLogo: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    marginBottom: 4,
  },
  bannerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bannerTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  bannerDesc: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  bannerLinksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  bannerLinkText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.accentBlue,
  },
  bannerSep: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  datePillWrap: {
    alignSelf: 'center',
    marginVertical: 14,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(14, 14, 19, 0.92)',
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
  },
  datePillText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 10.5,
    letterSpacing: 0.6,
    color: Colors.textMuted,
  },
  systemRow: {
    alignItems: 'center',
    marginVertical: 6,
    paddingHorizontal: Spacing.lg,
  },
  systemText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  rowOuter: {
    position: 'relative',
    marginBottom: 2.5,
  },
  swipeReplyBadge: {
    position: 'absolute',
    left: 2,
    top: '50%',
    marginTop: -14,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.surfaceHighest,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartBurstFloat: {
    position: 'absolute',
    top: '50%',
    marginTop: -22,
    zIndex: 10,
  },
  heartBurstLeft: {
    left: 52,
  },
  heartBurstRight: {
    right: 26,
  },
  msgRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  msgRowSpaced: {
    marginTop: 11,
  },
  msgRowStart: {
    justifyContent: 'flex-start',
  },
  msgRowEnd: {
    justifyContent: 'flex-end',
  },
  inboundAvatarCol: {
    width: 30,
    marginRight: 6,
    alignItems: 'center',
  },
  msgProducerAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  bubbleColumn: {
    maxWidth: '80%',
  },
  bubbleColStart: {
    alignItems: 'flex-start',
  },
  bubbleColEnd: {
    alignItems: 'flex-end',
  },
  bubble: {
    paddingHorizontal: 13,
    paddingVertical: 8.5,
    gap: 5,
  },
  bubbleProducer: {
    backgroundColor: Colors.bubbleInbound,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  bubbleClient: {
    backgroundColor: Colors.bubbleOutbound,
  },
  bubbleImagePad: {
    paddingHorizontal: 4,
    paddingTop: 4,
    paddingBottom: 6,
  },
  jumboBubble: {
    paddingHorizontal: 4,
    paddingVertical: 2,
    gap: 4,
  },
  jumboRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  jumboMetaPill: {
    alignSelf: 'flex-end',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  bubbleHighlightRing: {
    borderWidth: 1.5,
    borderColor: Colors.accentBlue,
  },
  replyQuote: {
    paddingLeft: 9,
    paddingRight: 8,
    paddingVertical: 5,
    borderRadius: Radii.sm,
    borderLeftWidth: 2.5,
    marginBottom: 2,
  },
  replyQuoteClient: {
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderLeftColor: 'rgba(255,255,255,0.75)',
  },
  replyQuoteProducer: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderLeftColor: Colors.accentBlue,
  },
  replyQuoteSender: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.accentWhite,
  },
  replyQuoteBody: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: 'rgba(255,255,255,0.78)',
  },
  photoAttachmentWrap: {
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
  },
  photoAttachmentImg: {
    width: 224,
    height: 224,
  },
  photoCaptionText: {
    paddingHorizontal: 8,
    paddingTop: 4,
  },
  photoMetaPadding: {
    paddingHorizontal: 8,
  },
  docCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: Radii.md,
    minWidth: 200,
    maxWidth: 256,
  },
  docCardClient: {
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  docCardProducer: {
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  docIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.accentWhite,
  },
  docSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11,
    color: 'rgba(255,255,255,0.72)',
  },
  msgText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 15,
    lineHeight: 21,
    color: Colors.accentWhite,
  },
  metaFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  editedTag: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 10,
    fontStyle: 'italic',
    color: 'rgba(255,255,255,0.68)',
  },
  metaTime: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 10.5,
    color: 'rgba(255,255,255,0.74)',
  },
  reactionsRowFloat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: -6,
    paddingHorizontal: 4,
  },
  reactionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.surfaceElevated,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radii.pill,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
  },
  reactionPillActive: {
    backgroundColor: '#1E293B',
    borderColor: Colors.accentBlue,
  },
  reactionCountText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.textPrimary,
  },
  typingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  typingMiniAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  typingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: Colors.bubbleInbound,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  typingText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  scrollBottomFab: {
    position: 'absolute',
    right: 16,
    bottom: 14,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadBar: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
    backgroundColor: Colors.surface,
    borderTopWidth: HairlineWidth,
    borderTopColor: Colors.hairline,
    gap: 5,
  },
  uploadLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  uploadTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: Colors.surfaceHighest,
    overflow: 'hidden',
  },
  uploadFill: {
    height: '100%',
    backgroundColor: Colors.accentBlue,
  },
  replyComposerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    backgroundColor: Colors.surface,
    borderTopWidth: HairlineWidth,
    borderTopColor: Colors.hairline,
  },
  replyStripe: {
    width: 3,
    height: 28,
    borderRadius: 2,
    backgroundColor: Colors.accentBlue,
  },
  replyBarTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.accentBlue,
  },
  replyBarSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  bottomStarterDock: {
    paddingVertical: 8,
    borderTopWidth: HairlineWidth,
    borderTopColor: Colors.hairline,
    backgroundColor: Colors.background,
  },
  bottomStarterScroll: {
    paddingHorizontal: Spacing.md,
    gap: 8,
  },
  starterCard: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  starterChipText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  endedNotice: {
    paddingVertical: 14,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    borderTopWidth: HairlineWidth,
    borderTopColor: Colors.hairline,
    backgroundColor: Colors.surface,
  },
  endedText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textMuted,
  },
  voiceBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#0C0C10',
    borderTopWidth: HairlineWidth,
    borderTopColor: Colors.hairlineStrong,
  },
  voiceCancelBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: Colors.accentRedSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceTimerCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  voiceTimerText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  voiceSendBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 9,
    paddingHorizontal: 10,
    paddingVertical: 11,
    backgroundColor: '#0B0B0F',
    borderTopWidth: HairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  composerIconBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#16161E',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputShell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    minHeight: 50,
    borderRadius: 25,
    backgroundColor: '#16161E',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    paddingLeft: 18,
    paddingRight: 10,
    paddingVertical: 11,
    gap: 8,
  },
  textInput: {
    flex: 1,
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyRegular,
    fontSize: 15.5,
    lineHeight: 22,
    padding: 0,
    textAlignVertical: 'center',
  },
  inlineEmojiBtn: {
    width: 32,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'flex-end',
  },
  sheetBackdropHit: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  attachSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
    paddingBottom: Spacing.xxl,
    borderTopWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    gap: 8,
  },
  sheetGrabber: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.surfaceHighest,
    alignSelf: 'center',
    marginBottom: 6,
  },
  sheetHeading: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  attachGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  attachTile: {
    width: '48%',
    flexGrow: 1,
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: Radii.lg,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  attachTileTitle: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  reactionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  reactionChip: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reactionChipActive: {
    backgroundColor: Colors.accentBlueMuted,
    borderColor: Colors.accentBlue,
  },
  expandedReactGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingVertical: 4,
  },
  expandedReactBtn: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceElevated,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  menuLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  retryInlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 999,
    backgroundColor: 'rgba(242, 184, 181, 0.14)',
  },
  retryInlineText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 10,
    color: Colors.accentRed,
  },
  demoInviteCard: {
    minWidth: 224,
    maxWidth: 272,
    gap: 8,
    paddingTop: 2,
  },
  demoInviteBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(225, 29, 72, 0.2)',
  },
  demoInviteBadgeText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    letterSpacing: 0.5,
    color: '#F3D6DC',
  },
  demoInviteTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  demoInviteSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    lineHeight: 18,
    color: Colors.textSecondary,
  },
  demoInviteBtn: {
    marginTop: 2,
    height: 38,
    borderRadius: 999,
    backgroundColor: '#F3D6DC',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
  },
  demoInviteBtnText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: '#140A0D',
  },
});
