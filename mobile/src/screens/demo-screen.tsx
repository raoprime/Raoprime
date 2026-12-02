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
import { LinearGradient } from 'expo-linear-gradient';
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
 * Flagship Artist A&R Portal with Studio Charter header, segmented New Demo /
 * Submissions Queue switcher, dropzone file picker, and persistent history.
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
      showToast('Select an audio file or paste a stream link');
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
        {/* Flagship Gradient A&R Charter Card */}
        <LinearGradient
          colors={['#20263D', '#14161E']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.charterCard}
        >
          <View style={styles.charterTop}>
            <View style={styles.eyebrowPill}>
              <Ionicons name="sparkles" size={11} color={Colors.accentBlue} />
              <Text style={styles.eyebrowText}>RAOPRIME A&amp;R · OPEN CALL</Text>
            </View>
            <Text style={styles.charterBadge}>Zero Fees</Text>
          </View>

          <ThemedText variant="heroTitle" style={styles.charterTitle}>
            Pitch your unreleased track
          </ThemedText>
          <Text style={styles.charterSub}>
            Direct listening desk with Affaque Ahmed&apos;s production engineers — artists keep 100%
            master rights and creative ownership.
          </Text>

          <View style={styles.metricRow}>
            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>100%</Text>
              <Text style={styles.metricLbl}>Master Rights</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>&lt; 48h</Text>
              <Text style={styles.metricLbl}>Studio Reply</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>WAV/MP3</Text>
              <Text style={styles.metricLbl}>Direct Stems</Text>
            </View>
          </View>
        </LinearGradient>

        {/* Segmented Intake vs Queue Switcher */}
        <View style={styles.segmentWrap}>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setMode('submit');
            }}
            style={[styles.segmentBtn, mode === 'submit' && styles.segmentBtnActive]}
          >
            <Text style={[styles.segmentText, mode === 'submit' && styles.segmentTextActive]}>
              New Submission
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setMode('queue');
            }}
            style={[styles.segmentBtn, mode === 'queue' && styles.segmentBtnActive]}
          >
            <Text style={[styles.segmentText, mode === 'queue' && styles.segmentTextActive]}>
              My Demos ({submittedDemos.length})
            </Text>
          </Pressable>
        </View>

        {/* Verified Receipt Card */}
        {receipt ? (
          <View style={styles.receiptCard}>
            <View style={styles.receiptHeader}>
              <Ionicons name="checkmark-circle" size={22} color={Colors.accentGreen} />
              <View style={{ flex: 1 }}>
                <Text style={styles.receiptTitle}>Queued: {receipt.trackTitle}</Text>
                <Text style={styles.receiptMeta}>
                  {receipt.artistName} · {receipt.genre} · Ref {receipt.id}
                </Text>
              </View>
            </View>
            <View style={styles.receiptActions}>
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  setActiveTab('chat');
                }}
                style={({ pressed }) => [styles.receiptLinkBtn, pressed && { opacity: 0.85 }]}
              >
                <Ionicons name="chatbubble-outline" size={14} color={Colors.accentBlue} />
                <Text style={styles.receiptLinkText}>Discuss in Producer Desk</Text>
              </Pressable>

              <Pressable onPress={() => setMode('queue')} style={styles.receiptQueueLink}>
                <Text style={styles.receiptQueueText}>View queue</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {mode === 'queue' ? (
          <View style={styles.queueCard}>
            {submittedDemos.length === 0 ? (
              <View style={styles.emptyQueue}>
                <Ionicons name="disc-outline" size={34} color={Colors.textMuted} />
                <Text style={styles.emptyQueueTitle}>No demos queued yet</Text>
                <Text style={styles.emptyQueueSub}>
                  Pitch your first song or stem demo and track A&amp;R review status here.
                </Text>
                <Pressable onPress={() => setMode('submit')} style={styles.submitBtnCompact}>
                  <Text style={styles.submitText}>Submit first demo</Text>
                </Pressable>
              </View>
            ) : (
              submittedDemos.map((item) => (
                <View key={item.id} style={styles.queueItem}>
                  <View style={styles.queueIconCircle}>
                    <Ionicons name="musical-notes" size={17} color={Colors.accentBlue} />
                  </View>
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
              ))
            )}
          </View>
        ) : (
          <View style={styles.formStack}>
            {/* Section 1: Artist & Genre Identity */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionEyebrow}>1 · TRACK IDENTITY</Text>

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
                <Text style={styles.fieldLabel}>Primary Genre</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.genreRow}
                >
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
                        <Text
                          style={[
                            styles.genreText,
                            selected && { color: Colors.textInverse },
                          ]}
                        >
                          {g}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            </View>

            {/* Section 2: Audio File, Link & Notes */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionEyebrow}>2 · MASTER AUDIO OR LINK</Text>

              <Pressable
                onPress={handlePickAudio}
                style={({ pressed }) => [styles.dropZone, pressed && { opacity: 0.85 }]}
                accessibilityRole="button"
                accessibilityLabel="Select audio file for demo"
              >
                <View style={styles.dropIconCircle}>
                  <Ionicons
                    name={selectedFile ? 'musical-note' : 'cloud-upload-outline'}
                    size={22}
                    color={selectedFile ? Colors.accentGreen : Colors.accentBlue}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.dropTitle} numberOfLines={1}>
                    {selectedFile ? selectedFile.name : 'Choose WAV, MP3 or ZIP Stems'}
                  </Text>
                  <Text style={styles.dropSub}>
                    {selectedFile
                      ? `${Math.max(1, Math.round((selectedFile.size || 0) / 1024))} KB ready`
                      : 'Supports studio lossless files up to 50 MB'}
                  </Text>
                </View>
                {selectedFile ? (
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      setSelectedFile(null);
                    }}
                    style={styles.clearFileBtn}
                  >
                    <Ionicons name="close-circle" size={19} color={Colors.textMuted} />
                  </Pressable>
                ) : (
                  <Ionicons name="add-circle-outline" size={20} color={Colors.textSecondary} />
                )}
              </Pressable>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Private Stream / Drive Link (Optional)</Text>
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
                <>
                  <Ionicons name="send" size={16} color={Colors.textInverse} />
                  <Text style={styles.submitText}>Submit demo to Raoprime</Text>
                </>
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
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.md,
  },
  charterCard: {
    borderRadius: Radii.xl,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  charterTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.accentBlueMuted,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  eyebrowText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    letterSpacing: 1,
    color: Colors.accentBlue,
  },
  charterBadge: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.accentGreen,
  },
  charterTitle: {
    fontSize: 22,
    lineHeight: 28,
  },
  charterSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    lineHeight: 18,
    color: Colors.textSecondary,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.28)',
    borderRadius: Radii.lg,
    paddingVertical: 10,
    marginTop: 4,
  },
  metricBox: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  metricVal: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 14,
    color: Colors.accentWhite,
  },
  metricLbl: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 10.5,
    color: Colors.textMuted,
  },
  metricDivider: {
    width: StyleSheet.hairlineWidth,
    height: 26,
    backgroundColor: Colors.borderLight,
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: Radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: Colors.accentWhite,
  },
  segmentText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  segmentTextActive: {
    color: Colors.textInverse,
  },
  receiptCard: {
    backgroundColor: 'rgba(43, 166, 64, 0.12)',
    borderRadius: Radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(43, 166, 64, 0.45)',
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  receiptHeader: {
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
  receiptActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  receiptLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  receiptLinkText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.accentBlue,
  },
  receiptQueueLink: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceElevated,
  },
  receiptQueueText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
    color: Colors.textPrimary,
  },
  queueCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  emptyQueue: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    gap: 8,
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
    maxWidth: 260,
  },
  submitBtnCompact: {
    backgroundColor: Colors.accentWhite,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    marginTop: 6,
  },
  queueItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.lg,
    padding: 12,
  },
  queueIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.accentBlueMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  queueSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  statusPill: {
    backgroundColor: Colors.accentGreenSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  statusPillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.accentGreen,
  },
  formStack: {
    gap: Spacing.md,
  },
  sectionCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  sectionEyebrow: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10.5,
    letterSpacing: 1,
    color: Colors.textMuted,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  input: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.md,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderSubtle,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14,
    ...WebInputReset,
  },
  textArea: {
    minHeight: 74,
    textAlignVertical: 'top',
  },
  genreRow: {
    gap: 6,
  },
  genreChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  genreChipActive: {
    backgroundColor: Colors.accentWhite,
  },
  genreChipIdle: {
    backgroundColor: Colors.surfaceElevated,
  },
  genreText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  dropZone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: 'rgba(62, 166, 255, 0.06)',
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(62, 166, 255, 0.35)',
    padding: Spacing.md,
  },
  dropIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  dropSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  clearFileBtn: {
    padding: 4,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.accentWhite,
    borderRadius: Radii.pill,
    paddingVertical: 14,
  },
  submitText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textInverse,
  },
});
