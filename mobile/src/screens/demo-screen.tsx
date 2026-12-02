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
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { DEMO_GENRE_OPTIONS } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { type PickedUploadFile, submitStudioDemo } from '../services/api';
import { Colors, Fonts, Radii, Spacing, WebInputReset } from '../theme';
import type { DemoSubmissionRecord } from '../types/raoprime';
import { triggerImpactHaptic, triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';
import { formatDemoStatusLabel, formatTimeShort } from '../utils/message-helpers';

type DemoTabMode = 'submit' | 'queue';
type SourceMode = 'file' | 'link';

/**
 * YouTube-Create streamlined 10-second Song Drop:
 * Clean segmented Upload/My Demos switch, unified Audio File / Link toggle,
 * auto-collapsed artist pill when saved, icon genres, and synced A&R queue.
 */
export function DemoScreen() {
  const { chatId, profile, serverState, setActiveTab, showToast } = useApp();
  const { submittedDemos, recordDemo, syncServerDemos } = useArtistLibrary(chatId);

  const [mode, setMode] = useState<DemoTabMode>('submit');
  const [sourceMode, setSourceMode] = useState<SourceMode>('file');
  const [artistName, setArtistName] = useState(profile.name ?? '');
  const [trackTitle, setTrackTitle] = useState('');
  const [genre, setGenre] = useState<string>(DEMO_GENRE_OPTIONS[0].label);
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
    triggerSelectionHaptic();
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
      showToast('Select an audio file or paste a Drive / YouTube link');
      return;
    }

    setIsSubmitting(true);
    triggerImpactHaptic();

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
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Clean Centered Mode Switcher */}
        <View style={styles.segmentWrap}>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setMode('submit');
            }}
            style={[styles.segmentBtn, mode === 'submit' && styles.segmentBtnActive]}
          >
            <Text style={[styles.segmentText, mode === 'submit' && styles.segmentTextActive]}>
              Upload Track
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setMode('queue');
              syncServerDemos(serverState.resolvedUrl);
            }}
            style={[styles.segmentBtn, mode === 'queue' && styles.segmentBtnActive]}
          >
            <Text style={[styles.segmentText, mode === 'queue' && styles.segmentTextActive]}>
              My Demos ({submittedDemos.length})
            </Text>
          </Pressable>
        </View>

        {receipt && mode === 'submit' ? (
          <View style={styles.receiptCard}>
            <Ionicons name="checkmark-circle" size={22} color={Colors.accentGreen} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.receiptTitle}>Sent: {receipt.trackTitle}</Text>
              <Text style={styles.receiptMeta}>
                Producer Desk will reply directly in Chat
              </Text>
            </View>
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setActiveTab('chat');
              }}
              style={styles.receiptChatBtn}
            >
              <Text style={styles.receiptChatText}>Open Chat</Text>
            </Pressable>
          </View>
        ) : null}

        {mode === 'queue' ? (
          <View style={styles.queueWrap}>
            {submittedDemos.length === 0 ? (
              <View style={styles.emptyQueue}>
                <View style={styles.emptyCircle}>
                  <Ionicons name="cloud-upload-outline" size={26} color={Colors.textPrimary} />
                </View>
                <Text style={styles.emptyQueueTitle}>No tracks submitted yet</Text>
                <Text style={styles.emptyQueueSub}>
                  Share an unreleased song or vocal recording with Raoprime.
                </Text>
                <Pressable onPress={() => setMode('submit')} style={styles.submitBtn}>
                  <Text style={styles.submitText}>Upload First Track</Text>
                </Pressable>
              </View>
            ) : (
              submittedDemos.map((item) => (
                <View key={item.id} style={styles.queueCard}>
                  <View style={styles.queueIconBox}>
                    <Ionicons name="musical-notes" size={18} color={Colors.accentBlue} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.queueTitle} numberOfLines={1}>
                      {item.trackTitle}
                    </Text>
                    <Text style={styles.queueSub} numberOfLines={1}>
                      {item.genre} · {formatTimeShort(item.submittedAt)}
                    </Text>
                  </View>
                  <View style={styles.statusPill}>
                    <Text style={styles.statusPillText}>{formatDemoStatusLabel(item.status)}</Text>
                  </View>
                </View>
              ))
            )}
          </View>
        ) : (
          <View style={styles.formBody}>
            {/* Unified Dropzone / Link Toggle Hero */}
            <View style={styles.dropZoneCard}>
              <View style={styles.sourceSwitchRow}>
                <Pressable
                  onPress={() => setSourceMode('file')}
                  style={[styles.sourceChip, sourceMode === 'file' && styles.sourceChipActive]}
                >
                  <Ionicons
                    name="musical-notes-outline"
                    size={15}
                    color={sourceMode === 'file' ? Colors.textInverse : Colors.textPrimary}
                  />
                  <Text
                    style={[
                      styles.sourceChipText,
                      sourceMode === 'file' && { color: Colors.textInverse },
                    ]}
                  >
                    Audio File
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setSourceMode('link')}
                  style={[styles.sourceChip, sourceMode === 'link' && styles.sourceChipActive]}
                >
                  <Ionicons
                    name="link-outline"
                    size={15}
                    color={sourceMode === 'link' ? Colors.textInverse : Colors.textPrimary}
                  />
                  <Text
                    style={[
                      styles.sourceChipText,
                      sourceMode === 'link' && { color: Colors.textInverse },
                    ]}
                  >
                    Paste Link
                  </Text>
                </Pressable>
              </View>

              {sourceMode === 'file' ? (
                <Pressable
                  onPress={handlePickAudio}
                  style={({ pressed }) => [styles.fileDropBox, pressed && { opacity: 0.84 }]}
                  accessibilityRole="button"
                  accessibilityLabel="Select audio file for demo"
                >
                  <View style={styles.dropIconCircle}>
                    <Ionicons
                      name={selectedFile ? 'checkmark' : 'cloud-upload-outline'}
                      size={22}
                      color={selectedFile ? Colors.accentGreen : Colors.accentBlue}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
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
                      hitSlop={8}
                    >
                      <Ionicons name="close-circle" size={20} color={Colors.textMuted} />
                    </Pressable>
                  ) : null}
                </Pressable>
              ) : (
                <TextInput
                  value={trackUrl}
                  onChangeText={setTrackUrl}
                  placeholder="https://drive.google.com/... or YouTube link"
                  placeholderTextColor={Colors.textMuted}
                  autoCapitalize="none"
                  keyboardType="url"
                  style={styles.input}
                />
              )}
            </View>

            {/* Track Title */}
            <TextInput
              value={trackTitle}
              onChangeText={setTrackTitle}
              placeholder="Song title (e.g. Raat Ki Khamoshi)"
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
            />

            {/* Single-Row Icon Genre Carousel */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.genreRow}
            >
              {DEMO_GENRE_OPTIONS.map((g) => {
                const selected = genre === g.label;
                return (
                  <Pressable
                    key={g.label}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setGenre(g.label);
                    }}
                    style={[styles.genreChip, selected && styles.genreChipActive]}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <Ionicons
                      name={g.icon}
                      size={14}
                      color={selected ? Colors.textInverse : Colors.textSecondary}
                    />
                    <Text style={[styles.genreText, selected && { color: Colors.textInverse }]}>
                      {g.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Compact Artist Identity Pill OR Input */}
            {!showArtistField && artistName.trim() ? (
              <Pressable onPress={() => setShowArtistField(true)} style={styles.identityPillRow}>
                <Ionicons name="person-circle-outline" size={18} color={Colors.accentBlue} />
                <Text style={styles.identityPillText}>Submitting as {artistName}</Text>
                <Text style={styles.identityEditLink}>Edit</Text>
              </Pressable>
            ) : (
              <TextInput
                value={artistName}
                onChangeText={setArtistName}
                placeholder="Artist name"
                placeholderTextColor={Colors.textMuted}
                style={styles.input}
              />
            )}

            {/* Collapsible Optional Contact & Studio Note */}
            <Pressable
              onPress={() => setShowOptional((v) => !v)}
              style={styles.optionalToggle}
            >
              <Ionicons
                name={showOptional ? 'chevron-up' : 'add-circle-outline'}
                size={16}
                color={Colors.accentBlue}
              />
              <Text style={styles.optionalText}>
                {showOptional ? 'Hide optional note & WhatsApp' : 'Add WhatsApp or mix note'}
              </Text>
            </Pressable>

            {showOptional ? (
              <View style={styles.optionalBox}>
                <TextInput
                  value={contactInfo}
                  onChangeText={setContactInfo}
                  placeholder="WhatsApp or Email (optional)"
                  placeholderTextColor={Colors.textMuted}
                  autoCapitalize="none"
                  style={styles.input}
                />
                <TextInput
                  value={story}
                  onChangeText={setStory}
                  placeholder="Vocal cleanup or mix request..."
                  placeholderTextColor={Colors.textMuted}
                  multiline
                  style={[styles.input, styles.textArea]}
                />
              </View>
            ) : null}

            <Pressable
              onPress={handleSubmit}
              disabled={isSubmitting}
              style={({ pressed }) => [
                styles.submitBtn,
                isSubmitting && { opacity: 0.6 },
                pressed && { opacity: 0.88 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Send demo to studio"
              accessibilityState={{ disabled: isSubmitting, busy: isSubmitting }}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color={Colors.textInverse} />
              ) : (
                <Text style={styles.submitText}>Submit to Studio</Text>
              )}
            </Pressable>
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
  container: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: Radii.pill,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    height: 36,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: Colors.surfaceHighest,
  },
  segmentText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  segmentTextActive: {
    color: Colors.textPrimary,
  },
  receiptCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.accentGreenSoft,
    borderRadius: Radii.lg,
    padding: Spacing.md,
  },
  receiptTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  receiptMeta: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  receiptChatBtn: {
    backgroundColor: Colors.accentWhite,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  receiptChatText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textInverse,
  },
  queueWrap: {
    gap: Spacing.sm,
  },
  emptyQueue: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: Spacing.sm,
  },
  emptyCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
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
  queueCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.md,
  },
  queueIconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.accentBlueMuted,
    alignItems: 'center',
    justifyContent: 'center',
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
  statusPill: {
    backgroundColor: Colors.accentGreenSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  statusPillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.accentGreen,
  },
  formBody: {
    gap: Spacing.md,
  },
  dropZoneCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  sourceSwitchRow: {
    flexDirection: 'row',
    gap: 8,
  },
  sourceChip: {
    flex: 1,
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceElevated,
  },
  sourceChipActive: {
    backgroundColor: Colors.accentWhite,
  },
  sourceChipText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  fileDropBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.borderLight,
    backgroundColor: Colors.background,
    padding: Spacing.md,
  },
  dropIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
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
    marginTop: 1,
  },
  input: {
    minHeight: 48,
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14.5,
    ...WebInputReset,
  },
  textArea: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  genreRow: {
    gap: 8,
  },
  genreChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.chipSurface,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  genreChipActive: {
    backgroundColor: Colors.accentWhite,
  },
  genreText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  identityPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
  },
  identityPillText: {
    flex: 1,
    fontFamily: Fonts.bodyMedium,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  identityEditLink: {
    fontFamily: Fonts.bodySemiBold,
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
    color: Colors.accentBlue,
  },
  optionalBox: {
    gap: Spacing.sm,
  },
  submitBtn: {
    height: 48,
    backgroundColor: Colors.accentWhite,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    paddingHorizontal: Spacing.xl,
  },
  submitText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14.5,
    color: Colors.textInverse,
  },
});
