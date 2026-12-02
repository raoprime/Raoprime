import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  TextStyle,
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
import * as WebBrowser from 'expo-web-browser';
import { BrandAssets, STUDIO_HIGHLIGHTS } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { Colors, Fonts, Radii, Spacing, WebInputReset } from '../theme';
import type { ChatMessage, ReplyQuote, StoryHighlight } from '../types/raoprime';
import { triggerImpactHaptic, triggerSelectionHaptic } from '../utils/haptics';
import { formatDurationSeconds, formatTimeShort } from '../utils/message-helpers';
import { ThemedText } from '../components/themed-text';

const QUICK_PROMPTS = [
  { label: 'Mix feedback', text: 'Sharing a vocal take for studio mix feedback.' },
  { label: 'Release charter', text: 'Tell me about your 100% artist ownership release charter.' },
  { label: '@raoprime live', text: 'Interested in pitching a live studio session for @raoprime.' },
];

const QUICK_REACTIONS = ['❤️', '🔥', '👍', '🎧'];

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
  const [replyTarget, setReplyTarget] = useState<ReplyQuote | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [selectedStory, setSelectedStory] = useState<StoryHighlight | null>(null);
  const [actionMsg, setActionMsg] = useState<ChatMessage | null>(null);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [inputHeight, setInputHeight] = useState(24);

  const listRef = useRef<FlatList<ChatMessage> | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 250);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, []);

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (!value) setInputHeight(24);
    notifyTyping(value.trim().length > 0);
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    if (value.trim().length > 0) {
      typingTimerRef.current = setTimeout(() => notifyTyping(false), 2600);
    }
  };

  const handleSubmitDraft = async () => {
    const clean = draft.trim();
    if (!clean) return;
    triggerImpactHaptic();

    if (editingMsg) {
      const targetId = editingMsg.id;
      const res = await editMessage(targetId, clean);
      if (res.ok) {
        setEditingMsg(null);
        setDraft('');
      } else {
        showToast(res.error ?? 'Failed to edit message');
      }
      return;
    }

    const currentReply = replyTarget ?? undefined;
    setDraft('');
    setReplyTarget(null);
    notifyTyping(false);

    const res = await sendText(clean, currentReply);
    if (!res.ok) {
      setDraft(clean);
      showToast(res.error ?? 'Could not deliver message');
    } else {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    }
  };

  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['audio/*', 'image/*', 'application/zip', '*/*'],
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
      if (!res.ok) showToast(res.error ?? 'Attachment failed');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to attach file');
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
          interruptionMode: 'doNotMix',
        }).catch(() => {});
      }
      if (cancel || !recordedUri) return;

      const ext = Platform.OS === 'web' ? 'webm' : 'm4a';
      const mime = Platform.OS === 'web' ? 'audio/webm' : 'audio/m4a';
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

  const copyRoomId = async () => {
    await Clipboard.setStringAsync(`@${chatId}`);
    triggerSelectionHaptic();
    showToast(`Copied room ID @${chatId}`);
  };

  const openAttachment = async (msg: ChatMessage) => {
    const raw = msg.downloadUrl || (msg.storedName ? `/api/download/${msg.storedName}` : '');
    if (!raw) return;
    const fullUrl = raw.startsWith('http')
      ? raw
      : `${serverState.resolvedUrl.replace(/\/+$/, '')}${raw}`;
    await WebBrowser.openBrowserAsync(fullUrl).catch(() => {});
  };

  const renderMessageItem = useCallback(
    ({ item }: { item: ChatMessage }) => {
      const isClient =
        item.sender === 'Client' || (item.sender !== 'Raoprime' && item.sender !== 'RP');
      const isSystem = item.type === 'system';

      if (isSystem) {
        return (
          <View style={styles.systemPillWrap}>
            <ThemedText variant="caption" style={styles.systemPillText}>
              {item.text}
            </ThemedText>
          </View>
        );
      }

      const reactionEntries = Object.entries(item.reactions ?? {});
      const isAttachment = item.type === 'file' || item.type === 'voice' || Boolean(item.fileName);

      return (
        <View style={[styles.msgRow, isClient ? styles.msgRowEnd : styles.msgRowStart]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Message options"
            onLongPress={() => {
              triggerSelectionHaptic();
              setActionMsg(item);
            }}
            onPress={() => {
              if (isAttachment) openAttachment(item);
              else setActionMsg(item);
            }}
            style={({ pressed }) => [
              styles.bubble,
              isClient ? styles.bubbleOut : styles.bubbleIn,
              pressed && { opacity: 0.9 },
            ]}
          >
            {item.replyTo ? (
              <View style={styles.replyQuoteBox}>
                <ThemedText variant="caption" style={styles.replyQuoteSender}>
                  {item.replyTo.sender}
                </ThemedText>
                <ThemedText variant="caption" numberOfLines={2} style={styles.replyQuoteBody}>
                  {item.replyTo.text}
                </ThemedText>
              </View>
            ) : null}

            {isAttachment ? (
              <View style={styles.fileRow}>
                <View style={styles.fileIconBox}>
                  <Ionicons
                    name={
                      (item.fileType ?? '').startsWith('audio') || item.type === 'voice'
                        ? 'musical-notes'
                        : 'document-attach'
                    }
                    size={18}
                    color={Colors.accentWhite}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <ThemedText variant="cardTitle" numberOfLines={1} style={styles.fileTitle}>
                    {item.fileName ?? 'Studio attachment'}
                  </ThemedText>
                  <ThemedText variant="caption" style={styles.fileSub}>
                    {item.formattedSize ?? 'Tap to open in Vault'}
                  </ThemedText>
                </View>
              </View>
            ) : (
              <ThemedText
                selectable
                style={[
                  styles.msgText,
                  { color: isClient ? Colors.bubbleOutboundText : Colors.bubbleInboundText },
                ]}
              >
                {item.text}
              </ThemedText>
            )}

            <View style={styles.metaFooter}>
              {item.isEdited ? (
                <ThemedText variant="caption" style={styles.metaTime}>
                  edited
                </ThemedText>
              ) : null}
              <ThemedText variant="caption" style={styles.metaTime}>
                {formatTimeShort(item.timestamp)}
              </ThemedText>
              {isClient ? (
                <Ionicons
                  name={
                    item.status === 'failed'
                      ? 'alert-circle'
                      : item.status === 'seen' || item.status === 'delivered'
                      ? 'checkmark-done'
                      : 'checkmark'
                  }
                  size={13}
                  color={
                    item.status === 'failed'
                      ? Colors.accentRed
                      : item.status === 'seen'
                      ? Colors.accentBlue
                      : 'rgba(255,255,255,0.65)'
                  }
                />
              ) : null}
            </View>
          </Pressable>

          {reactionEntries.length > 0 ? (
            <View style={styles.reactionsBadge}>
              {reactionEntries.map(([who, emoji]) => (
                <ThemedText key={who} variant="caption" style={{ fontSize: 12 }}>
                  {emoji}
                </ThemedText>
              ))}
            </View>
          ) : null}
        </View>
      );
    },
    [],
  );

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 92 : 0}
    >
      {/* Single Unified Studio Bar (combines @room handle + compact Studio highlights) */}
      <View style={styles.storyStripWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.storyStrip}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Copy room handle @${chatId}`}
            onPress={copyRoomId}
            style={({ pressed }) => [styles.roomChip, pressed && { opacity: 0.78 }]}
          >
            <View
              style={[
                styles.presenceDot,
                { backgroundColor: wsStatus === 'connected' ? Colors.accentGreen : Colors.accentAmber },
              ]}
            />
            <ThemedText variant="caption" selectable style={styles.roomPillText}>
              @{chatId}
            </ThemedText>
            <Ionicons name="copy-outline" size={11} color={Colors.accentBlue} />
          </Pressable>

          {STUDIO_HIGHLIGHTS.map((story) => {
            const art =
              story.thumbPath === '/assets/rp-logo.jpg'
                ? BrandAssets.logo
                : story.thumbPath === '/assets/cover-underground.jpg'
                ? BrandAssets.covers['underground-frequency']
                : story.thumbPath === '/assets/cover-acoustic.jpg'
                ? BrandAssets.covers['midnight-ragas']
                : BrandAssets.studioHero;
            return (
              <Pressable
                key={story.id}
                accessibilityRole="button"
                accessibilityLabel={`Open story ${story.label}`}
                onPress={() => {
                  triggerSelectionHaptic();
                  setSelectedStory(story);
                }}
                style={({ pressed }) => [styles.storyChip, pressed && { opacity: 0.78 }]}
              >
                <View style={styles.storyChipThumbWrap}>
                  <Image source={art} style={styles.storyThumb} />
                  <View style={[styles.storyLiveDot, { backgroundColor: story.ringColor }]} />
                </View>
                <ThemedText variant="caption" numberOfLines={1} style={styles.storyLabel}>
                  {story.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Non-blocking Network Error Strip while preserving cached chat */}
      {messagesError ? (
        <View style={styles.inlineErrorBar}>
          <ThemedText variant="caption" selectable style={{ flex: 1, color: Colors.textPrimary }}>
            {messagesError}
          </ThemedText>
          <Pressable accessibilityRole="button" onPress={refreshChat}>
            <ThemedText variant="caption" style={{ color: Colors.accentBlue }}>
              Retry
            </ThemedText>
          </Pressable>
        </View>
      ) : null}

      {/* Isolated Four-state Chat Viewport (prevents scroll bleed into composer dock) */}
      <View style={styles.messageViewport}>
        {messagesLoading && messages.length === 0 ? (
          <View style={styles.skeletonWrap}>
            <View style={[styles.skeletonBubble, { alignSelf: 'flex-start', width: '62%' }]} />
            <View style={[styles.skeletonBubble, { alignSelf: 'flex-end', width: '74%' }]} />
            <View style={[styles.skeletonBubble, { alignSelf: 'flex-start', width: '48%' }]} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={renderMessageItem}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.messageListContent,
              messages.length === 0 && styles.emptyListFill,
            ]}
            onContentSizeChange={() => {
              if (messages.length > 0) {
                listRef.current?.scrollToEnd({ animated: false });
              }
            }}
            ListEmptyComponent={
              <View style={styles.welcomeContainer}>
                <Image source={BrandAssets.logo} style={styles.welcomeAvatar} />
                <ThemedText variant="sectionTitle" style={styles.welcomeTitle}>
                  Hello from Raoprime
                </ThemedText>
                <ThemedText variant="subhead" style={styles.welcomeSub}>
                  Direct producer room · Zero logins · Synced live with web studio
                </ThemedText>
                <View style={styles.promptWrap}>
                  {QUICK_PROMPTS.map((p) => (
                    <Pressable
                      key={p.label}
                      accessibilityRole="button"
                      onPress={() => sendText(p.text)}
                      style={({ pressed }) => [
                        styles.promptChip,
                        pressed && { backgroundColor: Colors.surfaceHighest },
                      ]}
                    >
                      <ThemedText variant="cardTitle" style={{ fontSize: 13 }}>
                        {p.label}
                      </ThemedText>
                      <ThemedText variant="caption" numberOfLines={1}>
                        {p.text}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>
              </View>
            }
          />
        )}
      </View>

      {/* Isolated Bottom Composer Dock */}
      <View style={styles.composerDock}>
        {isProducerTyping ? (
          <View style={styles.typingStrip}>
            <ThemedText variant="caption" style={{ color: Colors.accentBlue }}>
              Raoprime is typing...
            </ThemedText>
          </View>
        ) : null}

        {/* Upload Progress Pill */}
        {uploadPct !== null ? (
          <View style={styles.uploadBar}>
            <ThemedText variant="caption" style={{ color: Colors.textPrimary }}>
              Uploading attachment · {Math.round(uploadPct * 100)}%
            </ThemedText>
          </View>
        ) : null}

        {/* Reply / Edit Context Banner */}
        {replyTarget || editingMsg ? (
          <View style={styles.contextBanner}>
            <View style={{ flex: 1 }}>
              <ThemedText variant="caption" style={{ color: Colors.accentBlue }}>
                {editingMsg ? 'Editing message' : `Replying to ${replyTarget?.sender}`}
              </ThemedText>
              <ThemedText variant="caption" numberOfLines={1}>
                {editingMsg ? editingMsg.text : replyTarget?.text}
              </ThemedText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel reply or edit"
              onPress={() => {
                setReplyTarget(null);
                setEditingMsg(null);
                if (editingMsg) setDraft('');
              }}
              style={{ padding: 6 }}
            >
              <Ionicons name="close" size={18} color={Colors.textSecondary} />
            </Pressable>
          </View>
        ) : null}

        {/* Voice Note Active Bar OR Text Composer */}
        {isRoomEnded ? (
          <View style={styles.endedNotice}>
            <ThemedText variant="caption">
              This session was closed by Studio Admin. Switch rooms in the You tab to start fresh.
            </ThemedText>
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
              <ThemedText variant="cardTitle" style={{ fontVariant: ['tabular-nums'] }}>
                Recording · {formatDurationSeconds((recorderState.durationMillis ?? 0) / 1000)}
              </ThemedText>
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
              accessibilityRole="button"
              accessibilityLabel="Attach audio stem or document"
              onPress={handlePickDocument}
              style={({ pressed }) => [styles.composerIconBtn, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name="add-circle-outline" size={24} color={Colors.textSecondary} />
            </Pressable>

            <View style={styles.inputPillWrap}>
              <TextInput
                value={draft}
                onChangeText={handleDraftChange}
                placeholder="Message Raoprime..."
                placeholderTextColor={Colors.textMuted}
                numberOfLines={1}
                onContentSizeChange={(e) => {
                  const h = Math.ceil(e.nativeEvent.contentSize.height);
                  if (draft.length > 0) setInputHeight(Math.min(96, Math.max(24, h)));
                }}
                style={[styles.textInput, { height: draft.length === 0 ? 24 : inputHeight }]}
                multiline
                maxLength={2000}
                returnKeyType="send"
              />
            </View>

            {draft.trim().length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Send message"
                onPress={handleSubmitDraft}
                style={({ pressed }) => [styles.sendPillBtn, pressed && { opacity: 0.85 }]}
              >
                <Ionicons name="arrow-up" size={18} color={Colors.textInverse} />
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Record voice memo"
                onPress={startVoiceRecording}
                style={({ pressed }) => [styles.composerIconBtn, pressed && { opacity: 0.7 }]}
              >
                <Ionicons name="mic-outline" size={22} color={Colors.textSecondary} />
              </Pressable>
            )}
          </View>
        )}
      </View>

      {/* Story Highlight Sheet */}
      <Modal
        visible={selectedStory !== null}
        animationType="fade"
        transparent
        onRequestClose={() => setSelectedStory(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.storySheet}>
            <View style={styles.storySheetTop}>
              <ThemedText variant="caption" style={{ color: Colors.accentBlue }}>
                {selectedStory?.badgeText}
              </ThemedText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close story"
                onPress={() => setSelectedStory(null)}
                style={{ padding: 6 }}
              >
                <Ionicons name="close" size={22} color={Colors.textPrimary} />
              </Pressable>
            </View>
            <ThemedText variant="sectionTitle">{selectedStory?.title}</ThemedText>
            <ThemedText variant="subhead">{selectedStory?.subtitle}</ThemedText>
            <View style={styles.storyReactionRow}>
              {QUICK_REACTIONS.map((emoji) => (
                <Pressable
                  key={emoji}
                  accessibilityRole="button"
                  onPress={() => {
                    if (selectedStory) {
                      sendText(`Reacted ${emoji} to story: ${selectedStory.title}`);
                    }
                    setSelectedStory(null);
                  }}
                  style={styles.reactionChip}
                >
                  <ThemedText style={{ fontSize: 18 }}>{emoji}</ThemedText>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </Modal>

      {/* Message Contextual Action Sheet */}
      <Modal
        visible={actionMsg !== null}
        animationType="fade"
        transparent
        onRequestClose={() => setActionMsg(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setActionMsg(null)}>
          <View style={styles.actionSheet}>
            <View style={styles.reactionStrip}>
              {QUICK_REACTIONS.map((emoji) => (
                <Pressable
                  key={emoji}
                  accessibilityRole="button"
                  onPress={() => {
                    if (actionMsg) toggleReaction(actionMsg.id, emoji);
                    setActionMsg(null);
                  }}
                  style={styles.reactionChip}
                >
                  <ThemedText style={{ fontSize: 20 }}>{emoji}</ThemedText>
                </Pressable>
              ))}
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (actionMsg) {
                  setReplyTarget({
                    id: actionMsg.id,
                    sender: actionMsg.sender,
                    text: actionMsg.text || actionMsg.fileName || 'Attachment',
                  });
                }
                setActionMsg(null);
              }}
              style={({ pressed }) => [styles.actionRow, pressed && { backgroundColor: Colors.surfacePressed }]}
            >
              <Ionicons name="return-up-back-outline" size={18} color={Colors.textPrimary} />
              <ThemedText variant="body">Reply</ThemedText>
            </Pressable>

            {actionMsg?.text ? (
              <Pressable
                accessibilityRole="button"
                onPress={async () => {
                  if (actionMsg?.text) {
                    await Clipboard.setStringAsync(actionMsg.text);
                    showToast('Copied message text');
                  }
                  setActionMsg(null);
                }}
                style={({ pressed }) => [styles.actionRow, pressed && { backgroundColor: Colors.surfacePressed }]}
              >
                <Ionicons name="copy-outline" size={18} color={Colors.textPrimary} />
                <ThemedText variant="body">Copy text</ThemedText>
              </Pressable>
            ) : null}

            {actionMsg && actionMsg.sender === 'Client' && actionMsg.type === 'text' ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setEditingMsg(actionMsg);
                  setDraft(actionMsg.text ?? '');
                  setActionMsg(null);
                }}
                style={({ pressed }) => [styles.actionRow, pressed && { backgroundColor: Colors.surfacePressed }]}
              >
                <Ionicons name="create-outline" size={18} color={Colors.textPrimary} />
                <ThemedText variant="body">Edit message</ThemedText>
              </Pressable>
            ) : null}

            {actionMsg && actionMsg.sender === 'Client' ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  deleteMessage(actionMsg.id);
                  setActionMsg(null);
                }}
                style={({ pressed }) => [styles.actionRow, pressed && { backgroundColor: Colors.surfacePressed }]}
              >
                <Ionicons name="trash-outline" size={18} color={Colors.accentRed} />
                <ThemedText variant="body" style={{ color: Colors.accentRed }}>
                  Unsend message
                </ThemedText>
              </Pressable>
            ) : null}
          </View>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
    overflow: 'hidden',
  },
  presenceDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  roomChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(62, 166, 255, 0.12)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(62, 166, 255, 0.25)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  roomPillText: {
    color: Colors.accentBlue,
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
  },
  storyStripWrap: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.borderSubtle,
    backgroundColor: Colors.background,
  },
  storyStrip: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
    gap: 8,
  },
  storyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderSubtle,
    borderRadius: Radii.pill,
    paddingLeft: 5,
    paddingRight: 11,
    paddingVertical: 5,
  },
  storyChipThumbWrap: {
    width: 20,
    height: 20,
    borderRadius: 10,
    position: 'relative',
  },
  storyThumb: {
    width: '100%',
    height: '100%',
    borderRadius: 10,
  },
  storyLiveDot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    borderWidth: 1.5,
    borderColor: Colors.surface,
  },
  storyLabel: {
    fontSize: 11.5,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textPrimary,
  },
  inlineErrorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surfaceElevated,
    gap: Spacing.sm,
  },
  messageViewport: {
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
  skeletonWrap: {
    flex: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
    justifyContent: 'flex-end',
  },
  skeletonBubble: {
    height: 44,
    borderRadius: Radii.lg,
    backgroundColor: Colors.surfaceElevated,
  },
  messageListContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xl,
    gap: Spacing.sm,
  },
  emptyListFill: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  welcomeContainer: {
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.xl,
  },
  welcomeAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  welcomeTitle: {
    textAlign: 'center',
  },
  welcomeSub: {
    textAlign: 'center',
    maxWidth: 280,
  },
  promptWrap: {
    width: '100%',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  promptChip: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderCurve: 'continuous',
    padding: Spacing.md,
    gap: 2,
  },
  systemPillWrap: {
    alignSelf: 'center',
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    marginVertical: Spacing.xs,
  },
  systemPillText: {
    color: Colors.textSecondary,
  },
  msgRow: {
    marginVertical: 2,
    maxWidth: '84%',
  },
  msgRowEnd: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  msgRowStart: {
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
  },
  bubble: {
    borderRadius: Radii.lg,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    gap: 4,
  },
  bubbleOut: {
    backgroundColor: Colors.bubbleOutbound,
    borderWidth: 1,
    borderColor: 'rgba(138, 180, 248, 0.22)',
  },
  bubbleIn: {
    backgroundColor: Colors.bubbleInbound,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
  },
  replyQuoteBox: {
    backgroundColor: 'rgba(0,0,0,0.22)',
    borderRadius: Radii.sm,
    borderLeftWidth: 2,
    borderLeftColor: Colors.accentBlue,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    marginBottom: 4,
  },
  replyQuoteSender: {
    color: Colors.accentBlue,
    fontSize: 11,
  },
  replyQuoteBody: {
    color: 'rgba(255,255,255,0.75)',
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minWidth: 180,
  },
  fileIconBox: {
    width: 34,
    height: 34,
    borderRadius: Radii.sm,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileTitle: {
    color: Colors.accentWhite,
    fontSize: 13.5,
  },
  fileSub: {
    color: 'rgba(255,255,255,0.72)',
  },
  msgText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 14.5,
    lineHeight: 20,
  },
  metaFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  metaTime: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.65)',
    fontVariant: ['tabular-nums'],
  },
  reactionsBadge: {
    flexDirection: 'row',
    backgroundColor: '#18191D',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderSubtle,
    borderRadius: Radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 4,
    gap: 4,
  },
  uploadBar: {
    backgroundColor: Colors.surfaceElevated,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 6,
  },
  contextBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderSubtle,
  },
  endedNotice: {
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    alignItems: 'center',
  },
  voiceBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderSubtle,
  },
  voiceCancelBtn: {
    padding: Spacing.sm,
  },
  voiceTimerCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  recDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.accentRed,
  },
  voiceSendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerDock: {
    backgroundColor: Colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderSubtle,
    zIndex: 10,
    elevation: 8,
  },
  typingStrip: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 6,
    paddingBottom: 2,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    gap: Spacing.sm,
    backgroundColor: Colors.background,
  },
  composerIconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputPillWrap: {
    flex: 1,
    minHeight: 40,
    maxHeight: 112,
    backgroundColor: '#18191D',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    justifyContent: 'center',
  },
  textInput: {
    width: '100%',
    minHeight: 24,
    maxHeight: 96,
    paddingVertical: 0,
    paddingTop: 2,
    backgroundColor: 'transparent',
    borderWidth: 0,
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14.5,
    lineHeight: 20,
    ...WebInputReset,
  },
  sendPillBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  storySheet: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.xl,
    borderCurve: 'continuous',
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  storySheetTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  storyReactionRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingTop: Spacing.sm,
  },
  actionSheet: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.xl,
    borderCurve: 'continuous',
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  reactionStrip: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.borderSubtle,
  },
  reactionChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.md,
  },
});
