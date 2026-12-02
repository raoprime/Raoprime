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
import { DEMO_GENRES } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { type PickedUploadFile, submitStudioDemo } from '../services/api';
import { Colors, Fonts, Radii, Spacing, WebInputReset } from '../theme';
import type { DemoSubmissionRecord } from '../types/raoprime';
import { triggerImpactHaptic, triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';
import { formatTimeShort } from '../utils/message-helpers';
import { ThemedText } from '../components/themed-text';

type DemoTabMode = 'submit' | 'queue';

/**
 * Clean, zero-clutter Demo Intake Desk & Submission Queue.
 */
export function DemoScreen() {
  const { chatId, profile, serverState, setActiveTab, showToast } = useApp();
  const { submittedDemos, recordDemo } = useArtistLibrary(chatId);

  const [mode, setMode] = useState<DemoTabMode>('submit');
  const [artistName, setArtistName] = useState(profile.name ?? '');
  const [trackTitle, setTrackTitle] = useState('');
  const [genre, setGenre] = useState<string>(DEMO_GENRES[0]);
  const [trackUrl, setTrackUrl] = useState('');
  const [contactInfo, setContactInfo] = useState(profile.phoneNumber ?? profile.email ?? '');
  const [story, setStory] = useState('');
  const [selectedFile, setSelectedFile] = useState<PickedUploadFile | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<DemoSubmissionRecord | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  useEffect(() => {
    if (!artistName && profile.name) setArtistName(profile.name);
    if (!contactInfo && (profile.phoneNumber || profile.email)) {
      setContactInfo(profile.phoneNumber || profile.email || '');
    }
  }, [artistName, contactInfo, profile.email, profile.name, profile.phoneNumber]);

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
      showToast('Enter your artist or project name');
      return;
    }
    if (!trackTitle.trim()) {
      showToast('Enter the demo track title');
      return;
    }
    if (!selectedFile && !trackUrl.trim()) {
      showToast('Attach an audio file or paste a stream link');
      return;
    }

    setIsSubmitting(true);
    triggerImpactHaptic();

    const cleanArtist = artistName.trim();
    const cleanTitle = trackTitle.trim();
    const cleanUrl = trackUrl.trim();

    try {
      const res = await submitStudioDemo(serverState.resolvedUrl, {
        artistName: cleanArtist,
        trackTitle: cleanTitle,
        genre,
        trackUrl: cleanUrl || undefined,
        contactInfo: contactInfo.trim() || undefined,
        story: story.trim() || undefined,
        file: selectedFile,
      });

      await recordDemo({
        artistName: cleanArtist,
        trackTitle: cleanTitle,
        genre,
        releaseLink: cleanUrl || undefined,
        fileName: selectedFile?.name,
      });

      setReceipt(res.submission);
      setTrackTitle('');
      setTrackUrl('');
      setStory('');
      setSelectedFile(null);
      triggerSuccessHaptic();
      showToast('Demo received by Raoprime A&R');
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Demo submission failed');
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
        {/* Clean Minimal Title Header */}
        <View style={styles.topHeader}>
          <View style={{ flex: 1 }}>
            <ThemedText variant="sectionTitle" style={styles.pageTitle}>
              Submit Demo
            </ThemedText>
            <Text style={styles.pageSub}>100% artist ownership · Direct A&amp;R review</Text>
          </View>

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setMode(mode === 'submit' ? 'queue' : 'submit');
            }}
            style={styles.queueTogglePill}
          >
            <Text style={styles.queueToggleText}>
              {mode === 'submit' ? `Queue (${submittedDemos.length})` : 'New Demo'}
            </Text>
          </Pressable>
        </View>

        {receipt ? (
          <View style={styles.receiptCard}>
            <View style={styles.receiptTop}>
              <Ionicons name="checkmark-circle" size={20} color={Colors.accentGreen} />
              <View style={{ flex: 1 }}>
                <Text style={styles.receiptTitle}>Queued: {receipt.trackTitle}</Text>
                <Text style={styles.receiptMeta}>
                  {receipt.artistName} · {receipt.genre}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setActiveTab('chat');
              }}
              style={styles.receiptActionRow}
            >
              <Text style={styles.receiptLink}>Message Producer Desk</Text>
              <Ionicons name="chevron-forward" size={14} color={Colors.accentBlue} />
            </Pressable>
          </View>
        ) : null}

        {mode === 'queue' ? (
          <View style={styles.card}>
            {submittedDemos.length === 0 ? (
              <View style={styles.emptyQueue}>
                <Text style={styles.emptyQueueTitle}>No demos queued yet</Text>
                <Text style={styles.emptyQueueSub}>
                  Send your first track or audio link to track studio review status here.
                </Text>
                <Pressable onPress={() => setMode('submit')} style={styles.submitBtn}>
                  <Text style={styles.submitText}>Submit first demo</Text>
                </Pressable>
              </View>
            ) : (
              submittedDemos.map((item, idx) => (
                <View key={item.id}>
                  <View style={styles.queueItem}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.queueTitle} numberOfLines={1}>
                        {item.trackTitle}
                      </Text>
                      <Text style={styles.queueSub} numberOfLines={1}>
                        {item.artistName} · {item.genre} · {formatTimeShort(item.submittedAt)}
                      </Text>
                    </View>
                    <View style={styles.statusPill}>
                      <Text style={styles.statusPillText}>{item.status}</Text>
                    </View>
                  </View>
                  {idx < submittedDemos.length - 1 ? <View style={styles.divider} /> : null}
                </View>
              ))
            )}
          </View>
        ) : (
          <View style={styles.card}>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Artist / Project Name *</Text>
              <TextInput
                value={artistName}
                onChangeText={setArtistName}
                placeholder="e.g. Kabir & The Strings"
                placeholderTextColor={Colors.textMuted}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Track Title *</Text>
              <TextInput
                value={trackTitle}
                onChangeText={setTrackTitle}
                placeholder="Raat Ki Khamoshi"
                placeholderTextColor={Colors.textMuted}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Genre</Text>
              <View style={styles.genreWrap}>
                {DEMO_GENRES.map((g) => {
                  const selected = genre === g;
                  return (
                    <Pressable
                      key={g}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setGenre(g);
                      }}
                      style={[
                        styles.genreChip,
                        selected ? styles.genreChipActive : styles.genreChipIdle,
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                    >
                      <Text style={[styles.genreText, selected && { color: Colors.textInverse }]}>
                        {g}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Master Audio File</Text>
              <Pressable
                onPress={handlePickAudio}
                style={({ pressed }) => [styles.fileBtn, pressed && { opacity: 0.85 }]}
                accessibilityRole="button"
                accessibilityLabel="Select audio file for demo"
              >
                <Ionicons
                  name={selectedFile ? 'musical-note' : 'cloud-upload-outline'}
                  size={19}
                  color={selectedFile ? Colors.accentGreen : Colors.accentBlue}
                />
                <Text style={styles.fileBtnText} numberOfLines={1}>
                  {selectedFile
                    ? selectedFile.name
                    : 'Choose WAV, MP3 or ZIP Stems'}
                </Text>
                {selectedFile ? (
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      setSelectedFile(null);
                    }}
                  >
                    <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
                  </Pressable>
                ) : null}
              </Pressable>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Stream / Drive Link</Text>
              <TextInput
                value={trackUrl}
                onChangeText={setTrackUrl}
                placeholder="https://drive.google.com/... or https://soundcloud.com/..."
                placeholderTextColor={Colors.textMuted}
                autoCapitalize="none"
                keyboardType="url"
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Producer Note</Text>
              <TextInput
                value={story}
                onChangeText={setStory}
                placeholder="Short note (mood, vocal cleanup, or stem mix request)..."
                placeholderTextColor={Colors.textMuted}
                multiline
                style={[styles.input, styles.textArea]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>WhatsApp / Email</Text>
              <TextInput
                value={contactInfo}
                onChangeText={setContactInfo}
                placeholder="+91 98XXXXXX10 or artist@email.com"
                placeholderTextColor={Colors.textMuted}
                autoCapitalize="none"
                style={styles.input}
              />
            </View>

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
                <Text style={styles.submitText}>Submit Demo</Text>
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
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  pageTitle: {
    fontSize: 24,
    lineHeight: 28,
  },
  pageSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  queueTogglePill: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  queueToggleText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  receiptCard: {
    backgroundColor: Colors.accentGreenSoft,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.4)',
    padding: Spacing.md,
    gap: 8,
  },
  receiptTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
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
  receiptActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  receiptLink: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.accentBlue,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  emptyQueue: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    gap: Spacing.sm,
  },
  emptyQueueTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  emptyQueueSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  queueItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: 10,
  },
  queueTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  queueSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  statusPill: {
    backgroundColor: Colors.accentGreenSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  statusPillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10.5,
    color: Colors.accentGreen,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderSubtle,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  input: {
    minHeight: 46,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14.5,
    ...WebInputReset,
  },
  textArea: {
    minHeight: 74,
    textAlignVertical: 'top',
  },
  genreWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  genreChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  genreChipActive: {
    backgroundColor: Colors.accentWhite,
    borderColor: Colors.accentWhite,
  },
  genreChipIdle: {
    backgroundColor: Colors.surfaceElevated,
    borderColor: Colors.borderLight,
  },
  genreText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  fileBtn: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    paddingHorizontal: Spacing.md,
  },
  fileBtnText: {
    flex: 1,
    fontFamily: Fonts.bodyMedium,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  submitBtn: {
    height: 48,
    backgroundColor: Colors.accentWhite,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xs,
    paddingHorizontal: Spacing.xl,
  },
  submitText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14.5,
    color: Colors.textInverse,
  },
});
