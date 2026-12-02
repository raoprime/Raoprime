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
import * as WebBrowser from 'expo-web-browser';
import { BrandAssets, STUDIO_HIGHLIGHTS } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { Colors, Fonts, Radii, Spacing, WebInputReset } from '../theme';
import type { ChatMessage, ReplyQuote } from '../types/raoprime';
import { triggerImpactHaptic, triggerSelectionHaptic } from '../utils/haptics';
import { formatDurationSeconds, formatTimeShort } from '../utils/message-helpers';
import { VerifiedBadge } from '../components/verified-badge';

const QUICK_PROMPTS = [
  { label: 'Mix feedback', icon: 'options-outline' as const, text: 'Sharing a vocal take for studio mix feedback.' },
  { label: 'Release charter', icon: 'shield-checkmark-outline' as const, text: 'Tell me about your 100% artist ownership release charter.' },
  { label: '@raoprime live', icon: 'radio-outline' as const, text: 'Interested in pitching a live studio session for @raoprime.' },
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

/**
 * Ultra-clean direct producer room with untruncated header, crisp message
 * bubbles, inline attachment picker, and zero unnecessary card clutter.
 */
export function ChatScreen() {
  const {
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
    setActiveStoryIndex,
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
    showToast(`Copied room @${chatId}`);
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
    notifyTyping(false);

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

  const statusText = isRoomEnded
    ? 'Session ended'
    : isProducerTyping
      ? 'Typing...'
      : isServerOnline || wsStatus === 'connected'
        ? 'Online'
        : 'Waking studio server...';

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
                style={({ pressed }) => [
                  styles.bubble,
                  isClient ? styles.bubbleClient : styles.bubbleProducer,
                  pressed && { opacity: 0.9 },
                ]}
              >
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
                    <View style={styles.filePlayDot}>
                      <Ionicons
                        name={isAudioFile ? 'play' : 'document-attach'}
                        size={15}
                        color={Colors.textInverse}
                      />
                    </View>
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={styles.fileTitle} numberOfLines={1}>
                        {item.type === 'voice' ? 'Voice Note' : item.fileName || 'Attachment'}
                      </Text>
                      {isAudioFile ? (
                        <View style={styles.waveRow}>
                          {[8, 14, 10, 18, 12, 16, 9, 15, 11, 13, 8, 14].map((h, i) => (
                            <View key={i} style={[styles.waveBar, { height: h }]} />
                          ))}
                        </View>
                      ) : null}
                      <Text style={styles.fileSub}>
                        {item.formattedSize || (isAudioFile ? 'Tap to listen' : 'Tap to view')}
                      </Text>
                    </View>
                  </View>
                ) : null}

                {item.text ? <Text style={styles.msgText}>{item.text}</Text> : null}

                <View style={styles.metaFooter}>
                  {item.isEdited ? <Text style={styles.editedTag}>edited</Text> : null}
                  <Text style={styles.metaTime}>{formatTimeShort(item.timestamp)}</Text>
                  {isClient ? (
                    item.status === 'sending' ? (
                      <ActivityIndicator size={10} color={Colors.accentWhite} />
                    ) : item.status === 'failed' ? (
                      <Ionicons name="alert-circle" size={13} color={Colors.accentRed} />
                    ) : item.status === 'seen' ? (
                      <Ionicons name="checkmark-done" size={14} color="#BAE6FD" />
                    ) : (
                      <Ionicons
                        name={item.status === 'delivered' ? 'checkmark-done' : 'checkmark'}
                        size={14}
                        color="rgba(255,255,255,0.75)"
                      />
                    )
                  ) : null}
                </View>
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
      <Image source={BrandAssets.logo} style={styles.bannerLogo} />
      <View style={styles.bannerTitleRow}>
        <Text style={styles.bannerTitle}>Raoprime Producer Desk</Text>
        <VerifiedBadge size={15} color={Colors.accentBlue} />
      </View>
      <Text style={styles.bannerDesc}>
        @{chatId} · Direct studio line for vocals &amp; mixes
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.bannerStoriesRow}
      >
        {STUDIO_HIGHLIGHTS.map((h, idx) => (
          <Pressable
            key={h.id}
            onPress={() => {
              triggerSelectionHaptic();
              setActiveStoryIndex(idx);
            }}
            style={styles.bannerStoryChip}
          >
            <View style={[styles.bannerStoryDot, { backgroundColor: h.ringColor }]} />
            <Text style={styles.bannerStoryLabel}>{h.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );

  return (
    <View style={styles.root}>
      {/* Crisp Untruncated Direct Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              popTabHistory();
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
              setActiveStoryIndex(0);
            }}
            style={styles.avatarWrap}
            accessibilityRole="button"
            accessibilityLabel={`Open story ${STUDIO_HIGHLIGHTS[0].label}`}
          >
            <Image source={BrandAssets.logo} style={styles.headerAvatar} />
            <View
              style={[
                styles.onlineDotBadge,
                {
                  backgroundColor:
                    isServerOnline || wsStatus === 'connected'
                      ? Colors.accentGreen
                      : Colors.accentAmber,
                },
              ]}
            />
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
            style={({ pressed }) => [styles.headerIconBtn, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
            accessibilityLabel={`Copy room handle @${chatId}`}
          >
            <Ionicons name="link-outline" size={20} color={Colors.textPrimary} />
          </Pressable>

          <Pressable
            onPress={openWebRoom}
            style={({ pressed }) => [styles.headerIconBtn, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
            accessibilityLabel="Open room in browser"
          >
            <Ionicons name="open-outline" size={19} color={Colors.textPrimary} />
          </Pressable>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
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
            data={messages}
            keyExtractor={(m) => m.id}
            renderItem={renderMessage}
            ListHeaderComponent={StudioBanner}
            ListFooterComponent={
              isProducerTyping ? (
                <View style={styles.typingIndicator}>
                  <Image source={BrandAssets.logo} style={styles.typingMiniAvatar} />
                  <View style={styles.typingBubble}>
                    <Text style={styles.typingText}>Typing...</Text>
                  </View>
                </View>
              ) : undefined
            }
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}

        {uploadPct !== null ? (
          <View style={styles.uploadBar}>
            <Text style={styles.uploadLabel}>
              Uploading · {Math.round(uploadPct * 100)}%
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
              accessibilityRole="button"
              accessibilityLabel="Cancel reply or edit"
            >
              <Ionicons name="close-circle" size={20} color={Colors.textSecondary} />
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
                  onPress={() => {
                    triggerSelectionHaptic();
                    sendText(p.text);
                  }}
                  style={({ pressed }) => [styles.starterCard, pressed && { opacity: 0.82 }]}
                  accessibilityRole="button"
                >
                  <Ionicons name={p.icon} size={15} color={Colors.accentBlue} />
                  <Text style={styles.starterChipText}>{p.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {isRoomEnded ? (
          <View style={styles.endedNotice}>
            <Text style={styles.endedText}>Session archived. Switch handles in You tab.</Text>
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
      </KeyboardAvoidingView>

      {/* Attachment Picker Sheet */}
      <Modal
        visible={attachModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAttachModalOpen(false)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setAttachModalOpen(false)}>
          <Pressable style={styles.attachSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetGrabber} />
            <Text style={styles.sheetHeading}>Attach Studio File</Text>

            <View style={styles.attachGrid}>
              <Pressable
                onPress={() => handlePickDocument(['audio/*', 'application/zip'])}
                style={styles.attachTile}
              >
                <Ionicons name="musical-notes" size={22} color={Colors.accentBlue} />
                <Text style={styles.attachTileTitle}>Audio / ZIP</Text>
              </Pressable>

              <Pressable onPress={handlePickPhoto} style={styles.attachTile}>
                <Ionicons name="image" size={22} color={Colors.accentGreen} />
                <Text style={styles.attachTileTitle}>Photo</Text>
              </Pressable>

              <Pressable onPress={() => handlePickDocument(['*/*'])} style={styles.attachTile}>
                <Ionicons name="document-text" size={22} color={Colors.accentAmber} />
                <Text style={styles.attachTileTitle}>Document</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Message Actions Modal */}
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
  headerRow: {
    height: 54,
    paddingHorizontal: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.background,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarWrap: {
    position: 'relative',
  },
  headerAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  onlineDotBadge: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: Colors.background,
  },
  headerMeta: {
    flex: 1,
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
    fontSize: 12,
    color: Colors.textSecondary,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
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
  },
  listContent: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
  },
  bannerWrap: {
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    gap: 6,
  },
  bannerLogo: {
    width: 52,
    height: 52,
    borderRadius: 26,
    marginBottom: 4,
  },
  bannerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  bannerTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  bannerDesc: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  bannerStoriesRow: {
    gap: 8,
    marginTop: 10,
    paddingHorizontal: 4,
  },
  bannerStoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.chipSurface,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  bannerStoryDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  bannerStoryLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  bottomStarterDock: {
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderSubtle,
    backgroundColor: Colors.background,
  },
  bottomStarterScroll: {
    paddingHorizontal: Spacing.md,
    gap: 8,
  },
  starterCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: Radii.pill,
  },
  starterChipText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  datePillWrap: {
    alignItems: 'center',
    marginVertical: Spacing.md,
  },
  datePillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10.5,
    color: Colors.textMuted,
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
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 4,
  },
  bubbleClient: {
    backgroundColor: Colors.bubbleOutbound,
    borderBottomRightRadius: 4,
  },
  bubbleProducer: {
    backgroundColor: Colors.bubbleInbound,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderBottomLeftRadius: 4,
  },
  replyQuote: {
    borderLeftWidth: 2,
    borderLeftColor: Colors.accentBlue,
    backgroundColor: 'rgba(0,0,0,0.22)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  replyQuoteSender: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.accentBlue,
    fontSize: 11,
  },
  replyQuoteBody: {
    fontFamily: Fonts.bodyRegular,
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
  },
  fileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(0,0,0,0.28)',
    borderRadius: 12,
    padding: 10,
    minWidth: 190,
  },
  filePlayDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 18,
  },
  waveBar: {
    width: 3,
    borderRadius: 1.5,
    backgroundColor: 'rgba(255,255,255,0.75)',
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
    color: Colors.accentWhite,
    fontSize: 14.5,
    lineHeight: 20,
  },
  metaFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
  },
  editedTag: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 10,
    color: 'rgba(255,255,255,0.65)',
  },
  metaTime: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 10,
    color: 'rgba(255,255,255,0.72)',
    fontVariant: ['tabular-nums'],
  },
  reactionsBadge: {
    flexDirection: 'row',
    gap: 3,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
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
    paddingTop: 8,
  },
  typingMiniAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  typingBubble: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
  },
  typingText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.accentBlue,
  },
  uploadBar: {
    backgroundColor: Colors.surface,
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
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
  },
  replyStripe: {
    width: 3,
    height: 28,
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
    padding: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
    alignItems: 'center',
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
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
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
    backgroundColor: Colors.background,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
  },
  attachBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputShell: {
    flex: 1,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: 21,
    borderWidth: 1,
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
    borderWidth: 1,
    borderColor: Colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  attachSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    borderTopWidth: 1,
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
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    gap: 6,
  },
  attachTileTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  reactionRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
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
