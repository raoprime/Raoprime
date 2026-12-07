import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { DEMO_GENRES } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { type PickedUploadFile, submitStudioDemo } from '../services/api';
import { Colors, Fonts, HairlineWidth, Radii, Spacing, WebInputReset } from '../theme';
import type { DemoSubmissionRecord } from '../types/raoprime';
import { triggerSuccessHaptic } from '../utils/haptics';
import { formatDemoStatusLabel, formatTimeShort } from '../utils/message-helpers';
import { HairlineDivider, TactilePressable } from '../components/ui-primitives';

type DemoTabMode = 'submit' | 'queue';
type SourceMode = 'file' | 'link';

/**
 * Architectural Song Drop & A&R Tracking Screen:
 * Underline tab switch -> Single-layer dashed upload surface -> Clean hairline
 * form fields -> Wrap-safe tonal genre selectors -> Crisp primary action.
 */
export function DemoScreen({ onClose }: { onClose?: () => void } = {}) {
  const { chatId, profile, serverState, setActiveTab, showToast } = useApp();
  const { submittedDemos, recordDemo, syncServerDemos } = useArtistLibrary(chatId);

  const [mode, setMode] = useState<DemoTabMode>('submit');
  const [sourceMode, setSourceMode] = useState<SourceMode>('file');
  const [artistName, setArtistName] = useState(profile.name ?? '');
  const [trackTitle, setTrackTitle] = useState('');
  const [genre, setGenre] = useState<string>(DEMO_GENRES[0]);
  const [trackUrl, setTrackUrl] = useState('');
  const [contactInfo, setContactInfo] = useState(profile.phoneNumber ?? profile.email ?? '');
  const [story, setStory] = useState('');
  const [showOptional, setShowOptional] = useState(false);
  const [showArtistField, setShowArtistField] = useState(!profile.name?.trim());
  const [selectedFile, setSelectedFile] = useState<PickedUploadFile | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<DemoSubmissionRecord | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  useEffect(() => {
    if (!artistName && profile.name) {
      setArtistName(profile.name);
      setShowArtistField(false);
    }
    if (!contactInfo && (profile.phoneNumber || profile.email)) {
      setContactInfo(profile.phoneNumber || profile.email || '');
    }
  }, [artistName, contactInfo, profile.email, profile.name, profile.phoneNumber]);

  useEffect(() => {
    syncServerDemos(serverState.resolvedUrl);
  }, [serverState.resolvedUrl, syncServerDemos]);

  const handlePickAudio = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['audio/*', 'application/zip'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      setSelectedFile({
        uri: asset.uri,
        name: asset.name,
        size: asset.size ?? 0,
        mimeType: asset.mimeType ?? 'audio/mpeg',
        webFile: asset.file,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not select audio file');
    }
  };

  const handleSubmit = async () => {
    if (!artistName.trim()) {
      setShowArtistField(true);
      showToast('Enter your name or artist name');
      return;
    }
    if (!trackTitle.trim()) {
      showToast('Enter your track title');
      return;
    }
    if (!selectedFile && !trackUrl.trim()) {
      showToast('Pick an audio file or paste a Drive / YouTube link');
      return;
    }

    setIsSubmitting(true);

    const cleanArtist = artistName.trim();
    const cleanTitle = trackTitle.trim();
    const cleanUrl = trackUrl.trim();

    try {
      const res = await submitStudioDemo(serverState.resolvedUrl, {
        chatId,
        artistName: cleanArtist,
        trackTitle: cleanTitle,
        genre,
        trackUrl: cleanUrl || undefined,
        contactInfo: contactInfo.trim() || undefined,
        story: story.trim() || undefined,
        file: selectedFile,
      });

      await recordDemo({
        id: res.submission?.id,
        artistName: cleanArtist,
        trackTitle: cleanTitle,
        genre,
        releaseLink: cleanUrl || undefined,
        fileName: selectedFile?.name,
        status: res.submission?.status || 'pending',
        submittedAt: res.submission?.submittedAt,
      });

      setReceipt(res.submission);
      setTrackTitle('');
      setTrackUrl('');
      setStory('');
      setSelectedFile(null);
      triggerSuccessHaptic();
      showToast('Track sent to Studio Desk');
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not send right now — retry');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Modal Close Bar when launched from Chat Admin Invite / Profile */}
      {onClose ? (
        <View style={styles.modalHeaderBar}>
          <Pressable
            onPress={onClose}
            style={styles.modalBackBtn}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close Submit Studio"
          >
            <Feather name="arrow-left" size={20} color={Colors.textPrimary} />
          </Pressable>
          <Text style={styles.modalHeaderTitle}>Submit Studio</Text>
          <View style={styles.modalBackBtn} />
        </View>
      ) : null}

      {/* Editorial Top Underline Tab Strip */}
      <View style={styles.tabBar}>
        <Pressable
          onPress={() => setMode('submit')}
          style={styles.tabItem}
          accessibilityRole="button"
          accessibilityState={{ selected: mode === 'submit' }}
        >
          <Text style={[styles.tabLabel, mode === 'submit' && styles.tabLabelActive]}>
            Upload Track
          </Text>
          {mode === 'submit' ? <View style={styles.tabUnderline} /> : null}
        </Pressable>

        <Pressable
          onPress={() => {
            setMode('queue');
            syncServerDemos(serverState.resolvedUrl);
          }}
          style={styles.tabItem}
          accessibilityRole="button"
          accessibilityState={{ selected: mode === 'queue' }}
        >
          <Text style={[styles.tabLabel, mode === 'queue' && styles.tabLabelActive]}>
            My Demos ({submittedDemos.length})
          </Text>
          {mode === 'queue' ? <View style={styles.tabUnderline} /> : null}
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {receipt && mode === 'submit' ? (
          <View style={styles.receiptBanner}>
            <Feather name="check-circle" size={18} color={Colors.accentGreen} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.receiptTitle}>Sent · {receipt.trackTitle}</Text>
              <Text style={styles.receiptMeta}>Producer Desk replies directly inside Chat</Text>
            </View>
            <Pressable
              onPress={() => {
                if (onClose) onClose();
                else setActiveTab('chat');
              }}
              hitSlop={8}
            >
              <Text style={styles.receiptChatLink}>{onClose ? 'Back to Chat' : 'Open Chat'}</Text>
            </Pressable>
          </View>
        ) : null}

        {mode === 'queue' ? (
          <View style={styles.queueWrap}>
            {submittedDemos.length === 0 ? (
              <View style={styles.emptyQueue}>
                <Feather name="upload-cloud" size={28} color={Colors.textMuted} />
                <Text style={styles.emptyQueueTitle}>No tracks submitted yet</Text>
                <Text style={styles.emptyQueueSub}>
                  Send an unreleased song or vocal memo to the Raoprime mixing desk.
                </Text>
                <Pressable onPress={() => setMode('submit')} style={styles.emptyActionLink}>
                  <Text style={styles.emptyActionText}>Upload First Track</Text>
                </Pressable>
              </View>
            ) : (
              submittedDemos.map((item, idx) => (
                <View key={item.id}>
                  <View style={styles.queueRow}>
                    <View style={styles.queueMetaCol}>
                      <Text style={styles.queueTitle} numberOfLines={1}>
                        {item.trackTitle}
                      </Text>
                      <Text style={styles.queueSub} numberOfLines={1}>
                        {item.genre} · {formatTimeShort(item.submittedAt)}
                      </Text>
                    </View>
                    <View style={styles.queueStatusCluster}>
                      <View style={styles.statusDot} />
                      <Text style={styles.statusLabel}>{formatDemoStatusLabel(item.status)}</Text>
                    </View>
                  </View>
                  {idx < submittedDemos.length - 1 ? <HairlineDivider /> : null}
                </View>
              ))
            )}
          </View>
        ) : (
          <View style={styles.formBody}>
            {/* Clean Single-Layer Source Header + Dropzone */}
            <View style={styles.sourceSection}>
              <View style={styles.sourceHeaderRow}>
                <Text style={styles.fieldLabel}>
                  {sourceMode === 'file' ? 'Audio Source' : 'Streaming or Drive URL'}
                </Text>
                <Pressable
                  onPress={() => setSourceMode((m) => (m === 'file' ? 'link' : 'file'))}
                  hitSlop={8}
                >
                  <Text style={styles.sourceSwitchLink}>
                    {sourceMode === 'file' ? 'Paste link instead' : 'Pick audio file'}
                  </Text>
                </Pressable>
              </View>

              {sourceMode === 'file' ? (
                <TactilePressable
                  scaleTo={0.985}
                  onPress={handlePickAudio}
                  style={styles.fileDropBox}
                  accessibilityRole="button"
                  accessibilityLabel="Select audio file for demo"
                >
                  <Feather
                    name={selectedFile ? 'check-circle' : 'upload-cloud'}
                    size={22}
                    color={selectedFile ? Colors.accentGreen : Colors.textPrimary}
                  />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.dropTitle} numberOfLines={1}>
                      {selectedFile ? selectedFile.name : 'Choose audio or vocal file'}
                    </Text>
                    <Text style={styles.dropSub}>
                      {selectedFile ? 'Tap to replace file' : 'MP3 · WAV · M4A · ZIP'}
                    </Text>
                  </View>
                  {selectedFile ? (
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        setSelectedFile(null);
                      }}
                      hitSlop={10}
                    >
                      <Feather name="x" size={18} color={Colors.textMuted} />
                    </Pressable>
                  ) : null}
                </TactilePressable>
              ) : (
                <View style={styles.lineInputWrap}>
                  <TextInput
                    value={trackUrl}
                    onChangeText={setTrackUrl}
                    placeholder="https://drive.google.com/... or YouTube link"
                    placeholderTextColor={Colors.textMuted}
                    autoCapitalize="none"
                    keyboardType="url"
                    style={styles.lineInput}
                  />
                </View>
              )}
            </View>

            {/* Hairline Track Title Field */}
            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>Track Title</Text>
              <View style={styles.lineInputWrap}>
                <TextInput
                  value={trackTitle}
                  onChangeText={setTrackTitle}
                  placeholder="e.g. Raat Ki Khamoshi"
                  placeholderTextColor={Colors.textMuted}
                  style={styles.lineInput}
                />
              </View>
            </View>

            {/* Clean Wrapping Genre Selector (zero edge clipping) */}
            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>Genre</Text>
              <View style={styles.genreGrid}>
                {DEMO_GENRES.map((g) => {
                  const selected = genre === g;
                  return (
                    <Pressable
                      key={g}
                      onPress={() => setGenre(g)}
                      style={[styles.genreOption, selected && styles.genreOptionActive]}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                    >
                      <Text
                        style={[
                          styles.genreText,
                          selected && styles.genreTextActive,
                        ]}
                      >
                        {g}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Artist Identity Line */}
            {!showArtistField && artistName.trim() ? (
              <View style={styles.identityLineRow}>
                <Feather name="user" size={15} color={Colors.textSecondary} />
                <Text style={styles.identityLineText}>Submitting as {artistName}</Text>
                <Pressable onPress={() => setShowArtistField(true)} hitSlop={8}>
                  <Text style={styles.identityEditLink}>Edit</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.fieldBlock}>
                <Text style={styles.fieldLabel}>Artist Name</Text>
                <View style={styles.lineInputWrap}>
                  <TextInput
                    value={artistName}
                    onChangeText={setArtistName}
                    placeholder="Your stage or artist name"
                    placeholderTextColor={Colors.textMuted}
                    style={styles.lineInput}
                  />
                </View>
              </View>
            )}

            {/* Collapsible Optional Contact & Mix Note */}
            <Pressable
              onPress={() => setShowOptional((v) => !v)}
              style={styles.optionalToggle}
            >
              <Feather
                name={showOptional ? 'chevron-up' : 'plus'}
                size={15}
                color={Colors.textSecondary}
              />
              <Text style={styles.optionalText}>
                {showOptional ? 'Hide WhatsApp & mix notes' : 'Add WhatsApp or mix note'}
              </Text>
            </Pressable>

            {showOptional ? (
              <View style={styles.optionalBox}>
                <View style={styles.lineInputWrap}>
                  <TextInput
                    value={contactInfo}
                    onChangeText={setContactInfo}
                    placeholder="WhatsApp or Email (optional)"
                    placeholderTextColor={Colors.textMuted}
                    autoCapitalize="none"
                    style={styles.lineInput}
                  />
                </View>
                <View style={styles.lineInputWrap}>
                  <TextInput
                    value={story}
                    onChangeText={setStory}
                    placeholder="Vocal cleanup or mix instructions..."
                    placeholderTextColor={Colors.textMuted}
                    multiline
                    style={[styles.lineInput, styles.textArea]}
                  />
                </View>
              </View>
            ) : null}

            <TactilePressable
              scaleTo={0.98}
              onPress={handleSubmit}
              disabled={isSubmitting}
              style={[styles.submitBtn, isSubmitting && { opacity: 0.6 }]}
              accessibilityRole="button"
              accessibilityLabel="Send demo to studio"
              accessibilityState={{ disabled: isSubmitting, busy: isSubmitting }}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color={Colors.textInverse} />
              ) : (
                <Text style={styles.submitText}>Send to Studio Desk</Text>
              )}
            </TactilePressable>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  modalHeaderBar: {
    height: 48,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalBackBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalHeaderTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
    paddingHorizontal: Spacing.lg,
    gap: 24,
  },
  tabItem: {
    paddingVertical: 12,
    position: 'relative',
  },
  tabLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13.5,
    color: Colors.textMuted,
  },
  tabLabelActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textPrimary,
  },
  tabUnderline: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    borderRadius: 1,
    backgroundColor: Colors.accentWhite,
  },
  container: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  receiptBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: 'rgba(52, 211, 153, 0.35)',
    backgroundColor: Colors.accentGreenSoft,
  },
  receiptTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  receiptMeta: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  receiptChatLink: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.accentGreen,
  },
  queueWrap: {
    gap: 4,
  },
  emptyQueue: {
    alignItems: 'center',
    paddingVertical: 56,
    gap: 10,
  },
  emptyQueueTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  emptyQueueSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    maxWidth: 260,
  },
  emptyActionLink: {
    marginTop: 6,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
  },
  emptyActionText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  queueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    gap: 12,
  },
  queueMetaCol: {
    flex: 1,
    gap: 2,
  },
  queueTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14.5,
    color: Colors.textPrimary,
  },
  queueSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  queueStatusCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.accentGreen,
  },
  statusLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  formBody: {
    gap: Spacing.xl,
  },
  sourceSection: {
    gap: 8,
  },
  sourceHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sourceSwitchLink: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.accentBlue,
  },
  fileDropBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.hairlineStrong,
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.md,
    paddingVertical: 16,
  },
  dropTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  dropSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  fieldBlock: {
    gap: 6,
  },
  fieldLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  lineInputWrap: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.hairlineStrong,
    paddingVertical: 2,
  },
  lineInput: {
    minHeight: 42,
    paddingHorizontal: 0,
    paddingVertical: 8,
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyRegular,
    fontSize: 15,
    ...WebInputReset,
  },
  textArea: {
    minHeight: 64,
    textAlignVertical: 'top',
  },
  genreGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 2,
  },
  genreOption: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.sm,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  genreOptionActive: {
    backgroundColor: Colors.accentWhite,
    borderColor: Colors.accentWhite,
  },
  genreText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  genreTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textInverse,
  },
  identityLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
  },
  identityLineText: {
    flex: 1,
    fontFamily: Fonts.bodyMedium,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  identityEditLink: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.accentBlue,
  },
  optionalToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  optionalText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  optionalBox: {
    gap: Spacing.md,
  },
  submitBtn: {
    height: 46,
    backgroundColor: Colors.accentWhite,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  submitText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14.5,
    color: Colors.textInverse,
  },
});
