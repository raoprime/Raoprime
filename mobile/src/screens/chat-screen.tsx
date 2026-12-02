import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandAssets, STUDIO_HIGHLIGHTS } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { Colors, Fonts, Radii, Spacing, WebInputReset } from '../theme';
import type { ChatMessage, ReplyQuote, StoryHighlight } from '../types/raoprime';
import { triggerImpactHaptic, triggerSelectionHaptic } from '../utils/haptics';
import {
  formatDurationSeconds,
  formatTimeShort,
  getDisplayName,
} from '../utils/message-helpers';
import { AvatarBadge } from '../components/avatar-badge';
import { ThemedText } from '../components/themed-text';
import { VerifiedBadge } from '../components/verified-badge';

const QUICK_PROMPTS = [
  { label: 'Mix feedback', text: 'Sharing a vocal take for studio mix feedback.' },
  { label: 'Release charter', text: 'Tell me about your 100% artist ownership release charter.' },
  { label: '@raoprime live', text: 'Interested in pitching a live studio session for @raoprime.' },
  { label: 'Stem check', text: 'Checking recommended WAV format and headroom for stem uploads.' },
];

const QUICK_REACTIONS = ['❤️', '🔥', '👍', '🎧'];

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

export function ChatScreen() {
  const insets = useSafeAreaInsets();
  const {
    chatId,
    profile,
    serverState,
    messages,
    messagesLoading,
    messagesError,
    isProducerTyping,
    isRoomEnded,
    wsStatus,
    setActiveTab,
    refreshChat,
    sendText,
    sendAttachment,
    toggleReaction,
    editMessage,
    deleteMessage,
    notifyTyping,
    showToast,
  } = useApp();

  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<ReplyQuote | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [actionMsg, setActionMsg] = useState<ChatMessage | null>(null);
  const [activeStory, setActiveStory] = useState<StoryHighlight | null>(null);
  const [attachModalOpen, setAttachModalOpen] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [inputHeight, setInputHeight] = useState(24);

  const listRef = useRef<FlatList<ChatMessage> | null>(null);
  const lastTypingEmitRef = useRef(0);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 250);

  useEffect(() => {
    if (messages.length > 0) {
      const timer = setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 90);
      return () => clearTimeout(timer);
    }
  }, [messages.length]);

  const handleCopyRoomId = async () => {
    triggerSelectionHaptic();
    await Clipboard.setStringAsync(`@${chatId}`);
    showToast(`Copied @${chatId}`);
  };

  const openWebRoom = () => {
    triggerSelectionHaptic();
    const url = `${serverState.resolvedUrl}/chat?chat=${encodeURIComponent(chatId)}`;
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

  const handleSend = async () => {
    const clean = draft.trim();
    if (!clean) return;
    triggerSelectionHaptic();
    setDraft('');
    setInputHeight(24);

    if (editingMsg) {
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
      setDraft(clean);
      showToast(res.error ?? 'Message failed');
    }
  };

  const handlePickDocument = async (mimeTypes: string[]) => {
    setAttachModalOpen(false);
    triggerSelectionHaptic();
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
    triggerSelectionHaptic();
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
    } catch (err) {
      setIsRecordingVoice(false);
      showToast(err instanceof Error ? err.message : 'Voice note failed');
    } finally {
      setUploadPct(null);
    }
  };

  const openAttachment = async (msg: ChatMessage) => {
    const raw = msg.downloadUrl || (msg.storedName ? `/api/download/${msg.storedName}` : '');
    if (!raw) return;
    const fullUrl = raw.startsWith('http')
      ? raw
      : `${serverState.resolvedUrl}${raw.startsWith('/') ? '' : '/'}${raw}`;
    triggerSelectionHaptic();
    await WebBrowser.openBrowserAsync(fullUrl);
  };

  const statusColor =
    wsStatus === 'connected'
      ? Colors.accentGreen
      : wsStatus === 'connecting' || wsStatus === 'reconnecting'
        ? Colors.accentAmber
        : Colors.textMuted;

  const statusText = isRoomEnded
    ? 'Session ended'
    : isProducerTyping
      ? 'Producer is typing...'
      : wsStatus === 'connected'
        ? 'Producer Desk · Active now'
        : 'Connecting studio room...';

  const dateBreaks = useMemo(() => {
    const map = new Map<string, string>();
    let prevDay = '';
    for (const m of messages) {
      const label = formatDateLabel(m.timestamp);
      if (label !== prevDay) {
        map.set(m.id, label);
        prevDay = label;
      }
    }
    return map;
  }, [messages]);

  const renderMessage = useCallback(
    ({ item, index }: { item: ChatMessage; index: number }) => {
      const dateHeader = dateBreaks.get(item.id);
      const prev = index > 0 ? messages[index - 1] : null;
      const isGrouped = Boolean(prev && prev.sender === item.sender && !dateHeader);

      if (item.type === 'system') {
        return (
          <View>
            {dateHeader ? (
              <View style={styles.datePillWrap}>
                <Text style={styles.datePillText}>{dateHeader}</Text>
              </View>
            ) : null}
            <View style={styles.systemRow}>
              <Text style={styles.systemText}>{item.text}</Text>
            </View>
          </View>
        );
      }

      const isClient = item.sender === 'Client';
      const reactionEntries = Object.entries(item.reactions ?? {});
      const isAttachment = item.type === 'file' || item.type === 'voice' || Boolean(item.fileName);
      const isAudioFile = (item.fileType ?? '').startsWith('audio') || item.type === 'voice';

      const bubbleInner = (
        <>
          {!isClient && !isGrouped ? (
            <View style={styles.inboundAuthorRow}>
              <Text style={styles.inboundAuthor}>Raoprime Producer</Text>
              <VerifiedBadge size={11} color={Colors.accentBlue} />
            </View>
          ) : null}

          {item.replyTo ? (
            <View style={styles.replyQuote}>
              <Text style={styles.replyQuoteSender} numberOfLines={1}>
                {item.replyTo.sender}
              </Text>
              <Text style={styles.replyQuoteBody} numberOfLines={2}>
                {item.replyTo.text}
              </Text>
            </View>
          ) : null}

          {isAttachment ? (
            <View style={styles.fileCard}>
              <View style={[styles.fileIconCircle, isAudioFile && styles.fileIconAudio]}>
                <Ionicons
                  name={isAudioFile ? 'musical-notes' : 'document-attach'}
                  size={18}
                  color={isAudioFile ? Colors.accentBlue : Colors.accentWhite}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fileTitle} numberOfLines={1}>
                  {item.type === 'voice' ? 'Studio Voice Note' : item.fileName || 'Audio / File'}
                </Text>
                <Text style={styles.fileSub}>
                  {item.formattedSize || (isAudioFile ? 'Tap to listen' : 'Tap to preview')}
                </Text>
              </View>
              <Ionicons name="open-outline" size={16} color={Colors.textSecondary} />
            </View>
          ) : null}

          {item.text ? <Text style={styles.msgText}>{item.text}</Text> : null}

          <View style={styles.metaFooter}>
            {item.isEdited ? <Text style={styles.editedTag}>edited</Text> : null}
            <Text style={styles.metaTime}>{formatTimeShort(item.timestamp)}</Text>
            {isClient ? (
              item.status === 'sending' ? (
                <ActivityIndicator size={10} color={Colors.textMuted} />
              ) : item.status === 'failed' ? (
                <Ionicons name="alert-circle" size={13} color={Colors.accentRed} />
              ) : item.status === 'seen' ? (
                <Ionicons name="checkmark-done" size={14} color={Colors.accentBlue} />
              ) : (
                <Ionicons
                  name={item.status === 'delivered' ? 'checkmark-done' : 'checkmark'}
                  size={14}
                  color="rgba(255,255,255,0.65)"
                />
              )
            ) : null}
          </View>
        </>
      );

      return (
        <View>
          {dateHeader ? (
            <View style={styles.datePillWrap}>
              <Text style={styles.datePillText}>{dateHeader}</Text>
            </View>
          ) : null}

          <View
            style={[
              styles.msgRow,
              isClient ? styles.msgRowEnd : styles.msgRowStart,
              !isGrouped && styles.msgRowSpaced,
            ]}
          >
            {!isClient ? (
              <View style={styles.inboundAvatarCol}>
                {!isGrouped ? (
                  <Image source={BrandAssets.logo} style={styles.msgProducerAvatar} />
                ) : null}
              </View>
            ) : null}

            <View style={[styles.bubbleColumn, isClient ? styles.bubbleColEnd : styles.bubbleColStart]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Message options"
                onLongPress={() => {
                  triggerImpactHaptic();
                  setActionMsg(item);
                }}
                onPress={() => {
                  if (isAttachment) openAttachment(item);
                  else setActionMsg(item);
                }}
                style={({ pressed }) => [pressed && { opacity: 0.9 }]}
              >
                {isClient ? (
                  <LinearGradient
                    colors={['#223859', '#192435']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.bubble, styles.bubbleClient]}
                  >
                    {bubbleInner}
                  </LinearGradient>
                ) : (
                  <View style={[styles.bubble, styles.bubbleProducer]}>{bubbleInner}</View>
                )}
              </Pressable>

              {reactionEntries.length > 0 ? (
                <View style={styles.reactionsBadge}>
                  {reactionEntries.map(([who, emoji]) => (
                    <Text key={who} style={{ fontSize: 12 }}>
                      {emoji}
                    </Text>
                  ))}
                </View>
              ) : null}
            </View>
          </View>
        </View>
      );
    },
    [dateBreaks, messages, serverState.resolvedUrl],
  );

  const StudioBanner = (
    <View style={styles.bannerWrap}>
      <LinearGradient
        colors={['#1B2030', '#13151C']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.studioCard}
      >
        <View style={styles.bannerAvatarStack}>
          <Image source={BrandAssets.logo} style={styles.bannerLogo} />
          <View style={styles.bannerUserAvatar}>
            <AvatarBadge profile={profile} size={40} />
          </View>
        </View>

        <View style={styles.bannerTitleRow}>
          <Text style={styles.bannerTitle}>Raoprime Producer Desk</Text>
          <VerifiedBadge size={15} color={Colors.accentBlue} />
        </View>
        <Text style={styles.bannerDesc}>
          Direct studio channel for {getDisplayName(profile)} (@{chatId}). Send WAV stems, raw vocals,
          or arrangement notes — messages sync live with the browser studio.
        </Text>

        <View style={styles.capabilityRow}>
          <View style={styles.capChip}>
            <Ionicons name="flash" size={11} color={Colors.accentBlue} />
            <Text style={styles.capText}>&lt; 24h Avg Reply</Text>
          </View>
          <View style={styles.capChip}>
            <Ionicons name="musical-notes" size={11} color={Colors.accentGreen} />
            <Text style={styles.capText}>4-Stem Review</Text>
          </View>
          <View style={styles.capChip}>
            <Ionicons name="lock-closed" size={11} color={Colors.textSecondary} />
            <Text style={styles.capText}>Encrypted Room</Text>
          </View>
        </View>

        <View style={styles.bannerActionRow}>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setActiveTab('demo');
            }}
            style={({ pressed }) => [styles.bannerBtnPrimary, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
            accessibilityLabel="Pitch demo from chat"
          >
            <Ionicons name="cloud-upload-outline" size={14} color={Colors.textInverse} />
            <Text style={styles.bannerBtnPrimaryText}>Submit Demo</Text>
          </Pressable>

          <Pressable
            onPress={openWebRoom}
            style={({ pressed }) => [styles.bannerBtnSecondary, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
            accessibilityLabel="Open synced web chat"
          >
            <Ionicons name="open-outline" size={14} color={Colors.textPrimary} />
            <Text style={styles.bannerBtnSecondaryText}>Web Sync</Text>
          </Pressable>
        </View>

        {messages.length === 0 ? (
          <View style={styles.starterGrid}>
            <Text style={styles.starterTitle}>QUICK STUDIO TOPICS</Text>
            <View style={styles.starterChips}>
              {QUICK_PROMPTS.map((p) => (
                <Pressable
                  key={p.label}
                  onPress={() => {
                    triggerSelectionHaptic();
                    sendText(p.text);
                  }}
                  style={({ pressed }) => [styles.starterChip, pressed && { opacity: 0.8 }]}
                  accessibilityRole="button"
                >
                  <Text style={styles.starterChipText}>{p.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </LinearGradient>
    </View>
  );

  return (
    <View style={styles.root}>
      {/* Flagship Obsidian Producer Header */}
      <LinearGradient
        colors={['#171923', Colors.background]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.headerWrap, { paddingTop: Math.max(insets.top, 8) }]}
      >
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setActiveTab('home');
              }}
              style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
              accessibilityLabel="Back to Home feed"
            >
              <Ionicons name="chevron-back" size={22} color={Colors.textPrimary} />
            </Pressable>

            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setActiveStory(STUDIO_HIGHLIGHTS[0]);
              }}
              style={styles.storyRingWrap}
              accessibilityRole="button"
              accessibilityLabel={`Open story ${STUDIO_HIGHLIGHTS[0].label}`}
            >
              <View style={[styles.storyRing, { borderColor: Colors.accentGreen }]}>
                <Image source={BrandAssets.logo} style={styles.headerAvatar} />
              </View>
              <View style={[styles.onlineDotBadge, { backgroundColor: statusColor }]} />
            </Pressable>

            <View style={styles.headerMeta}>
              <View style={styles.headerTitleRow}>
                <Text style={styles.headerName}>Raoprime</Text>
                <VerifiedBadge size={14} color={Colors.accentBlue} />
              </View>
              <Text
                style={[styles.headerStatus, isProducerTyping && { color: Colors.accentBlue }]}
                numberOfLines={1}
              >
                {statusText}
              </Text>
            </View>
          </View>

          <View style={styles.headerRight}>
            <Pressable
              onPress={handleCopyRoomId}
              style={({ pressed }) => [styles.roomChip, pressed && { opacity: 0.8 }]}
              accessibilityRole="button"
              accessibilityLabel={`Copy room handle @${chatId}`}
            >
              <Text style={styles.roomChipText}>@{chatId}</Text>
              <Ionicons name="copy-outline" size={12} color={Colors.textSecondary} />
            </Pressable>

            <Pressable
              onPress={openWebRoom}
              style={({ pressed }) => [styles.headerIconBtn, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
              accessibilityLabel="Open room in browser"
            >
              <Ionicons name="open-outline" size={18} color={Colors.textPrimary} />
            </Pressable>
          </View>
        </View>
      </LinearGradient>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <LinearGradient
          colors={['#101219', Colors.background, '#111218']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.flex}
        >
          {messagesError ? (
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
              <Text style={styles.loadingText}>Syncing studio room @{chatId}...</Text>
            </View>
          ) : (
            <FlatList
              ref={listRef}
              data={messages}
              keyExtractor={(m) => m.id}
              renderItem={renderMessage}
              ListHeaderComponent={StudioBanner}
              ListFooterComponent={
                isProducerTyping ? (
                  <View style={styles.typingIndicator}>
                    <Image source={BrandAssets.logo} style={styles.typingMiniAvatar} />
                    <View style={styles.typingBubble}>
                      <Text style={styles.typingText}>Producer is typing...</Text>
                    </View>
                  </View>
                ) : undefined
              }
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
            />
          )}

          {/* Upload Progress Strip */}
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

          {/* Quick Suggestion Ribbon when active conversation */}
          {!isRoomEnded && !isRecordingVoice && messages.length > 0 && draft.length === 0 ? (
            <View style={styles.quickStripWrap}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.quickStripScroll}
              >
                {QUICK_PROMPTS.map((p) => (
                  <Pressable
                    key={p.label}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setDraft(p.text);
                    }}
                    style={({ pressed }) => [styles.quickPill, pressed && { opacity: 0.78 }]}
                  >
                    <Ionicons name="sparkles-outline" size={11} color={Colors.accentBlue} />
                    <Text style={styles.quickPillText}>{p.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* Reply / Edit Strip */}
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
                accessibilityRole="button"
                accessibilityLabel="Cancel reply or edit"
              >
                <Ionicons name="close-circle" size={20} color={Colors.textSecondary} />
              </Pressable>
            </View>
          ) : null}

          {/* Composer Bar */}
          {isRoomEnded ? (
            <View style={styles.endedNotice}>
              <Ionicons name="lock-closed-outline" size={15} color={Colors.textMuted} />
              <Text style={styles.endedText}>
                Studio session closed. Switch handles in You tab to open a new thread.
              </Text>
            </View>
          ) : isRecordingVoice ? (
            <View style={styles.voiceBar}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Discard voice recording"
                onPress={() => stopAndSendVoice(true)}
                style={styles.voiceCancelBtn}
              >
                <Ionicons name="trash-outline" size={20} color={Colors.accentRed} />
              </Pressable>

              <View style={styles.voiceTimerCluster}>
                <View style={styles.recDot} />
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
                <Ionicons name="arrow-up" size={18} color={Colors.textInverse} />
              </Pressable>
            </View>
          ) : (
            <View style={styles.composerRow}>
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  setAttachModalOpen(true);
                }}
                style={({ pressed }) => [styles.attachBtn, pressed && { opacity: 0.75 }]}
                accessibilityRole="button"
                accessibilityLabel="Attach audio stem or document"
              >
                <Ionicons name="add" size={22} color={Colors.textPrimary} />
              </Pressable>

              <View style={styles.inputShell}>
                <TextInput
                  value={draft}
                  onChangeText={handleDraftChange}
                  onContentSizeChange={(e) => {
                    const nextH = Math.min(108, Math.max(24, Math.ceil(e.nativeEvent.contentSize.height)));
                    setInputHeight(nextH);
                  }}
                  placeholder="Message Raoprime..."
                  placeholderTextColor={Colors.textMuted}
                  multiline
                  style={[styles.textInput, { height: inputHeight }]}
                  onSubmitEditing={() => {
                    if (Platform.OS === 'web') handleSend();
                  }}
                />
              </View>

              {draft.trim().length > 0 ? (
                <Pressable
                  onPress={handleSend}
                  style={({ pressed }) => [styles.sendBtn, pressed && { opacity: 0.85 }]}
                  accessibilityRole="button"
                  accessibilityLabel="Send message"
                >
                  <Ionicons name="arrow-up" size={18} color={Colors.textInverse} />
                </Pressable>
              ) : (
                <Pressable
                  onPress={startVoiceRecording}
                  style={({ pressed }) => [styles.composerIconBtn, pressed && { opacity: 0.7 }]}
                  accessibilityRole="button"
                  accessibilityLabel="Record voice memo"
                >
                  <Ionicons name="mic-outline" size={21} color={Colors.textPrimary} />
                </Pressable>
              )}
            </View>
          )}
        </LinearGradient>
      </KeyboardAvoidingView>

      {/* Rich Attachment Action Sheet Modal */}
      <Modal
        visible={attachModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAttachModalOpen(false)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setAttachModalOpen(false)}>
          <Pressable style={styles.attachSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetGrabber} />
            <Text style={styles.sheetHeading}>Share to Studio Room</Text>

            <View style={styles.attachGrid}>
              <Pressable
                onPress={() => handlePickDocument(['audio/*', 'application/zip'])}
                style={({ pressed }) => [styles.attachTile, pressed && { opacity: 0.82 }]}
              >
                <View style={[styles.attachIconCircle, { backgroundColor: 'rgba(62,166,255,0.16)' }]}>
                  <Ionicons name="musical-notes" size={22} color={Colors.accentBlue} />
                </View>
                <Text style={styles.attachTileTitle}>Audio / Stem</Text>
                <Text style={styles.attachTileSub}>WAV, MP3, ZIP</Text>
              </Pressable>

              <Pressable
                onPress={handlePickPhoto}
                style={({ pressed }) => [styles.attachTile, pressed && { opacity: 0.82 }]}
              >
                <View style={[styles.attachIconCircle, { backgroundColor: 'rgba(43,166,64,0.16)' }]}>
                  <Ionicons name="image" size={22} color={Colors.accentGreen} />
                </View>
                <Text style={styles.attachTileTitle}>Cover / Photo</Text>
                <Text style={styles.attachTileSub}>Artwork, notes</Text>
              </Pressable>

              <Pressable
                onPress={() => handlePickDocument(['*/*'])}
                style={({ pressed }) => [styles.attachTile, pressed && { opacity: 0.82 }]}
              >
                <View style={[styles.attachIconCircle, { backgroundColor: 'rgba(245,158,11,0.16)' }]}>
                  <Ionicons name="document-text" size={22} color={Colors.accentAmber} />
                </View>
                <Text style={styles.attachTileTitle}>Document</Text>
                <Text style={styles.attachTileSub}>Lyrics, PDF</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Studio Story Highlight Viewer */}
      <Modal
        visible={Boolean(activeStory)}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveStory(null)}
      >
        <View style={styles.storyOverlay}>
          {activeStory ? (
            <View style={styles.storyCard}>
              <View style={styles.storyTopRow}>
                <View style={styles.storyBadgePill}>
                  <Text style={styles.storyBadgeText}>{activeStory.badgeText}</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close story"
                  onPress={() => setActiveStory(null)}
                >
                  <Ionicons name="close" size={24} color={Colors.accentWhite} />
                </Pressable>
              </View>
              <ThemedText variant="heroTitle" style={{ marginTop: Spacing.lg }}>
                {activeStory.title}
              </ThemedText>
              <ThemedText variant="body" style={styles.storySub}>
                {activeStory.subtitle}
              </ThemedText>
            </View>
          ) : null}
        </View>
      </Modal>

      {/* Message Quick Action Sheet */}
      <Modal
        visible={Boolean(actionMsg)}
        transparent
        animationType="fade"
        onRequestClose={() => setActionMsg(null)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setActionMsg(null)}>
          <Pressable style={styles.attachSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.reactionRow}>
              {QUICK_REACTIONS.map((emoji) => (
                <Pressable
                  key={emoji}
                  onPress={() => {
                    if (actionMsg) toggleReaction(actionMsg.id, emoji);
                    setActionMsg(null);
                  }}
                  style={styles.reactionChip}
                >
                  <Text style={{ fontSize: 20 }}>{emoji}</Text>
                </Pressable>
              ))}
            </View>

            <Pressable
              style={styles.menuRow}
              onPress={() => {
                if (actionMsg) {
                  setReplyTo({
                    id: actionMsg.id,
                    sender: actionMsg.sender,
                    text: actionMsg.text || actionMsg.fileName || 'Attachment',
                  });
                }
                setActionMsg(null);
              }}
            >
              <Ionicons name="arrow-undo-outline" size={19} color={Colors.textPrimary} />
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
                <Ionicons name="copy-outline" size={19} color={Colors.textPrimary} />
                <Text style={styles.menuLabel}>Copy</Text>
              </Pressable>
            ) : null}

            {actionMsg && actionMsg.sender === 'Client' && actionMsg.type === 'text' ? (
              <Pressable
                style={styles.menuRow}
                onPress={() => {
                  setEditingMsg(actionMsg);
                  setDraft(actionMsg.text || '');
                  setActionMsg(null);
                }}
              >
                <Ionicons name="pencil-outline" size={19} color={Colors.textPrimary} />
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
                <Ionicons name="trash-outline" size={19} color={Colors.accentRed} />
                <Text style={[styles.menuLabel, { color: Colors.accentRed }]}>Delete message</Text>
              </Pressable>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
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
  headerWrap: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.borderSubtle,
  },
  headerRow: {
    height: 58,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyRingWrap: {
    position: 'relative',
  },
  storyRing: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  onlineDotBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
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
    fontSize: 16,
    color: Colors.textPrimary,
  },
  headerStatus: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  roomChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  roomChipText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.accentRedSoft,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
  },
  errorText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  retryText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.accentBlue,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  loadingText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  listContent: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
  },
  bannerWrap: {
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  studioCard: {
    borderRadius: Radii.xl,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: 10,
  },
  bannerAvatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bannerLogo: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#191C27',
  },
  bannerUserAvatar: {
    marginLeft: -10,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#191C27',
  },
  bannerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bannerTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 17,
    color: Colors.textPrimary,
  },
  bannerDesc: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    lineHeight: 18,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  capabilityRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
  },
  capChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: Radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  capText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 10.5,
    color: Colors.textSecondary,
  },
  bannerActionRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 2,
  },
  bannerBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.accentWhite,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  bannerBtnPrimaryText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textInverse,
  },
  bannerBtnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  bannerBtnSecondaryText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  starterGrid: {
    width: '100%',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderSubtle,
    paddingTop: 12,
    marginTop: 4,
    gap: 8,
    alignItems: 'center',
  },
  starterTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    letterSpacing: 1,
    color: Colors.textMuted,
  },
  starterChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 7,
  },
  starterChip: {
    backgroundColor: Colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  starterChipText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  datePillWrap: {
    alignItems: 'center',
    marginVertical: Spacing.md,
  },
  datePillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10.5,
    letterSpacing: 0.6,
    color: Colors.textMuted,
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  systemRow: {
    alignItems: 'center',
    marginVertical: 4,
  },
  systemText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textMuted,
  },
  msgRow: {
    flexDirection: 'row',
    marginBottom: 4,
    gap: 8,
  },
  msgRowSpaced: {
    marginTop: 8,
  },
  msgRowStart: {
    justifyContent: 'flex-start',
  },
  msgRowEnd: {
    justifyContent: 'flex-end',
  },
  inboundAvatarCol: {
    width: 26,
    alignItems: 'center',
    justifyContent: 'flex-end',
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
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingVertical: 9,
    gap: 4,
  },
  bubbleClient: {
    borderBottomRightRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(62,166,255,0.22)',
  },
  bubbleProducer: {
    backgroundColor: Colors.bubbleInbound,
    borderBottomLeftRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderSubtle,
  },
  inboundAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  inboundAuthor: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.accentBlue,
  },
  replyQuote: {
    borderLeftWidth: 2,
    borderLeftColor: Colors.accentBlue,
    backgroundColor: 'rgba(0,0,0,0.24)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 2,
  },
  replyQuoteSender: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.accentBlue,
    fontSize: 11,
  },
  replyQuoteBody: {
    fontFamily: Fonts.bodyRegular,
    color: 'rgba(255,255,255,0.75)',
    fontSize: 12,
  },
  fileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(0,0,0,0.28)',
    borderRadius: 12,
    padding: 9,
    minWidth: 195,
  },
  fileIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileIconAudio: {
    backgroundColor: Colors.accentBlueMuted,
  },
  fileTitle: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.accentWhite,
    fontSize: 13,
  },
  fileSub: {
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
    fontSize: 11,
  },
  msgText: {
    fontFamily: Fonts.bodyRegular,
    color: Colors.textPrimary,
    fontSize: 14.5,
    lineHeight: 20,
  },
  metaFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
    marginTop: 1,
  },
  editedTag: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 10,
    color: Colors.textMuted,
  },
  metaTime: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 10,
    color: 'rgba(255,255,255,0.65)',
    fontVariant: ['tabular-nums'],
  },
  reactionsBadge: {
    flexDirection: 'row',
    gap: 3,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    borderRadius: Radii.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginTop: -6,
  },
  typingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 10,
  },
  typingMiniAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  typingBubble: {
    backgroundColor: Colors.bubbleInbound,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderSubtle,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
  },
  typingText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.accentBlue,
  },
  uploadBar: {
    backgroundColor: Colors.surfaceElevated,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
    gap: 5,
  },
  uploadLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  uploadTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  uploadFill: {
    height: '100%',
    backgroundColor: Colors.accentBlue,
  },
  quickStripWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderSubtle,
    backgroundColor: '#121318',
    paddingVertical: 7,
  },
  quickStripScroll: {
    paddingHorizontal: Spacing.md,
    gap: 7,
  },
  quickPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  quickPillText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
    color: Colors.textPrimary,
  },
  replyComposerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#151720',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderSubtle,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
  },
  replyStripe: {
    width: 3,
    height: 30,
    borderRadius: 2,
    backgroundColor: Colors.accentBlue,
  },
  replyBarTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11.5,
    color: Colors.accentBlue,
  },
  replyBarSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  endedNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#14151B',
    padding: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderSubtle,
  },
  endedText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textMuted,
  },
  voiceBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#14151B',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  voiceCancelBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.accentRedSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceTimerCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  recDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: Colors.accentRed,
  },
  voiceTimerText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  voiceSendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    backgroundColor: '#131419',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
  },
  attachBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputShell: {
    flex: 1,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 40,
    justifyContent: 'center',
  },
  textInput: {
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14.5,
    lineHeight: 20,
    ...WebInputReset,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'flex-end',
  },
  attachSheet: {
    backgroundColor: '#181A22',
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxl,
    gap: Spacing.md,
  },
  sheetGrabber: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderLight,
  },
  sheetHeading: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  attachGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  attachTile: {
    flex: 1,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    padding: Spacing.md,
    alignItems: 'center',
    gap: 6,
  },
  attachIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachTileTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  attachTileSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 10.5,
    color: Colors.textMuted,
  },
  storyOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.88)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  storyCard: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    padding: Spacing.xl,
  },
  storyTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  storyBadgePill: {
    backgroundColor: Colors.accentBlueMuted,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  storyBadgeText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.accentBlue,
  },
  storySub: {
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
  },
  reactionRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingBottom: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.borderSubtle,
  },
  reactionChip: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
  },
  menuLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 15,
    color: Colors.textPrimary,
  },
});
