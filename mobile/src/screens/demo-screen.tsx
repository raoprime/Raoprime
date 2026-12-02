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
 * Step-by-step, crystal-clear Song Submission screen explaining exactly what to
 * fill, clearly offering Audio File OR Drive/YouTube Link, plus submission queue.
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
      showToast('Step 1: Apna naam ya artist name daalein');
      return;
    }
    if (!trackTitle.trim()) {
      showToast('Step 2: Apne gaane ka naam likhein');
      return;
    }
    if (!selectedFile && !trackUrl.trim()) {
      showToast('Audio file chuno ya Google Drive / YouTube link daalo');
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
      showToast('Gaana studio desk ko mil gaya!');
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not send right now — please retry');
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
        {/* Clear Self-Explanatory Header */}
        <View style={styles.topHeader}>
          <View style={{ flex: 1 }}>
            <ThemedText variant="sectionTitle" style={styles.pageTitle}>
              Send Your Song
            </ThemedText>
            <Text style={styles.pageSub}>Apna demo ya recording seedha studio team ko bhejein</Text>
          </View>

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setMode(mode === 'submit' ? 'queue' : 'submit');
            }}
            style={styles.queueTogglePill}
          >
            <Text style={styles.queueToggleText}>
              {mode === 'submit' ? `My Songs (${submittedDemos.length})` : 'Send New'}
            </Text>
          </Pressable>
        </View>

        {/* Simple 3-Step Guide Card */}
        {mode === 'submit' && !receipt ? (
          <View style={styles.guideCard}>
            <Text style={styles.guideTitle}>Kaise bhejein? (3 Aasan Steps)</Text>
            <Text style={styles.guideStep}>1. Apna naam aur gaane ka title daalein</Text>
            <Text style={styles.guideStep}>
              2. Phone se Audio File chuno YA Google Drive/YouTube link paste karo
            </Text>
            <Text style={styles.guideStep}>
              3. Send dabao — studio team Chat mein aapko reply karegi
            </Text>
          </View>
        ) : null}

        {receipt ? (
          <View style={styles.receiptCard}>
            <View style={styles.receiptTop}>
              <Ionicons name="checkmark-circle" size={22} color={Colors.accentGreen} />
              <View style={{ flex: 1 }}>
                <Text style={styles.receiptTitle}>Sent: {receipt.trackTitle}</Text>
                <Text style={styles.receiptMeta}>
                  {receipt.artistName} · Studio team aapko Chat mein reply karegi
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
              <Text style={styles.receiptLink}>Open Producer Desk Chat</Text>
              <Ionicons name="chevron-forward" size={14} color={Colors.accentBlue} />
            </Pressable>
          </View>
        ) : null}

        {mode === 'queue' ? (
          <View style={styles.card}>
            {submittedDemos.length === 0 ? (
              <View style={styles.emptyQueue}>
                <Text style={styles.emptyQueueTitle}>Abhi koi gaana nahi bheja</Text>
                <Text style={styles.emptyQueueSub}>
                  Apna pehla song ya raw recording bhejne ke liye neeche button dabaiye.
                </Text>
                <Pressable onPress={() => setMode('submit')} style={styles.submitBtn}>
                  <Text style={styles.submitText}>Send First Song</Text>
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
              <Text style={styles.fieldLabel}>1. Your Name *</Text>
              <TextInput
                value={artistName}
                onChangeText={setArtistName}
                placeholder="e.g. Kabir & The Strings"
                placeholderTextColor={Colors.textMuted}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>2. Song Title *</Text>
              <TextInput
                value={trackTitle}
                onChangeText={setTrackTitle}
                placeholder="Raat Ki Khamoshi"
                placeholderTextColor={Colors.textMuted}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>3. Song Style</Text>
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

            {/* Crystal Clear Choice: File OR Link */}
            <View style={styles.uploadOptionBox}>
              <Text style={styles.uploadBoxTitle}>4. Song File ya Link (Dono mein se koi 1) *</Text>

              <Pressable
                onPress={handlePickAudio}
                style={({ pressed }) => [styles.fileBtn, pressed && { opacity: 0.85 }]}
                accessibilityRole="button"
                accessibilityLabel="Select audio file for demo"
              >
                <Ionicons
                  name={selectedFile ? 'checkmark-circle' : 'musical-notes-outline'}
                  size={20}
                  color={selectedFile ? Colors.accentGreen : Colors.accentBlue}
                />
                <Text style={styles.fileBtnText} numberOfLines={1}>
                  {selectedFile ? selectedFile.name : 'Option A: Phone se Audio File Chuno'}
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

              <View style={styles.orDividerRow}>
                <View style={styles.orLine} />
                <Text style={styles.orText}>YA / OR</Text>
                <View style={styles.orLine} />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.helperSmall}>Option B: Google Drive / YouTube / SoundCloud Link</Text>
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
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>5. WhatsApp Number or Email (Optional)</Text>
              <TextInput
                value={contactInfo}
                onChangeText={setContactInfo}
                placeholder="+91 98XXXXXX10 or artist@email.com"
                placeholderTextColor={Colors.textMuted}
                autoCapitalize="none"
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>6. Short Message (Optional)</Text>
              <TextInput
                value={story}
                onChangeText={setStory}
                placeholder="Short note (mood, vocal cleanup, or stem mix request)..."
                placeholderTextColor={Colors.textMuted}
                multiline
                style={[styles.input, styles.textArea]}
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
                <Text style={styles.submitText}>Send Song to Studio</Text>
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
    gap: Spacing.md,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  pageTitle: {
    fontSize: 23,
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
  guideCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    padding: Spacing.md,
    gap: 5,
  },
  guideTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.accentBlue,
    marginBottom: 2,
  },
  guideStep: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
    lineHeight: 18,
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
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  helperSmall: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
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
    minHeight: 68,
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
  uploadOptionBox: {
    backgroundColor: Colors.background,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  uploadBoxTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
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
    fontSize: 13,
    color: Colors.textPrimary,
  },
  orDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 2,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.borderSubtle,
  },
  orText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10.5,
    color: Colors.textMuted,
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
