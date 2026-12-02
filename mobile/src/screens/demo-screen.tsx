import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { DEMO_GENRES } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { type PickedUploadFile, submitStudioDemo } from '../services/api';
import { Colors, Fonts, Radii, Spacing } from '../theme';
import { triggerImpactHaptic, triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';
import { ThemedText } from '../components/themed-text';

export function DemoScreen() {
  const { profile, serverState, showToast } = useApp();

  const [artistName, setArtistName] = useState(profile.name ?? '');
  const [trackTitle, setTrackTitle] = useState('');
  const [contactInfo, setContactInfo] = useState(profile.phoneNumber ?? profile.email ?? '');
  const [genre, setGenre] = useState<string>(DEMO_GENRES[0]);
  const [trackUrl, setTrackUrl] = useState('');
  const [story, setStory] = useState('');
  const [attachedFile, setAttachedFile] = useState<PickedUploadFile | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastReceipt, setLastReceipt] = useState<{ id: string; trackTitle: string } | null>(null);

  // Autofill empty fields gently from synced profile without clobbering user edits
  useEffect(() => {
    if (!artistName && profile.name) setArtistName(profile.name);
    if (!contactInfo && (profile.phoneNumber || profile.email)) {
      setContactInfo(profile.phoneNumber || profile.email || '');
    }
  }, [profile.name, profile.phoneNumber, profile.email, artistName, contactInfo]);

  const handlePickAudio = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['audio/*', 'application/zip'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      setAttachedFile({
        uri: asset.uri,
        name: asset.name,
        size: asset.size ?? 0,
        mimeType: asset.mimeType ?? 'audio/mpeg',
        webFile: asset.file,
      });
      setErrorMsg(null);
      triggerSelectionHaptic();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to select audio file');
    }
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setErrorMsg(null);

    if (!artistName.trim() || !trackTitle.trim()) {
      setErrorMsg('Enter both your artist name and track title.');
      return;
    }
    if (!attachedFile && !trackUrl.trim()) {
      setErrorMsg('Attach an audio file or paste a Google Drive / SoundCloud link.');
      return;
    }

    setIsSubmitting(true);
    triggerImpactHaptic();

    try {
      const res = await submitStudioDemo(serverState.resolvedUrl, {
        artistName,
        trackTitle,
        genre,
        trackUrl,
        contactInfo,
        story,
        file: attachedFile,
      });
      setLastReceipt({ id: res.submission.id, trackTitle: res.submission.trackTitle });
      setTrackTitle('');
      setTrackUrl('');
      setStory('');
      setAttachedFile(null);
      triggerSuccessHaptic();
      showToast('Demo received at Raoprime Producer Desk');
    } catch (err) {
      // Preserve form draft on error per expo-data-fetching contract
      setErrorMsg(err instanceof Error ? err.message : 'Demo submission failed. Retry below.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerBlock}>
          <ThemedText variant="sectionTitle">Submit a demo for studio review.</ThemedText>
          <ThemedText variant="subhead">
            Voice memos, raw acoustic takes, or stems — producers reply within 48 hours. 100%
            copyright stays with you.
          </ThemedText>
        </View>

        {lastReceipt ? (
          <View style={styles.receiptBanner}>
            <Ionicons name="checkmark-circle" size={18} color={Colors.accentGreen} />
            <ThemedText variant="caption" selectable style={{ flex: 1, color: Colors.textPrimary }}>
              Saved “{lastReceipt.trackTitle}” to Producer Desk (ID: {lastReceipt.id}).
            </ThemedText>
          </View>
        ) : null}

        {errorMsg ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={16} color={Colors.accentRed} />
            <ThemedText variant="caption" selectable style={{ flex: 1, color: Colors.textPrimary }}>
              {errorMsg}
            </ThemedText>
          </View>
        ) : null}

        <View style={styles.formSection}>
          <View style={styles.fieldGroup}>
            <ThemedText variant="caption" style={styles.label}>
              Artist or stage name
            </ThemedText>
            <TextInput
              value={artistName}
              onChangeText={setArtistName}
              placeholder="e.g. Kabir & The Strings"
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
              maxLength={120}
            />
          </View>

          <View style={styles.fieldGroup}>
            <ThemedText variant="caption" style={styles.label}>
              Track title
            </ThemedText>
            <TextInput
              value={trackTitle}
              onChangeText={setTrackTitle}
              placeholder="Raat Ki Khamoshi"
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
              maxLength={160}
            />
          </View>

          <View style={styles.fieldGroup}>
            <ThemedText variant="caption" style={styles.label}>
              Phone / WhatsApp or email
            </ThemedText>
            <TextInput
              value={contactInfo}
              onChangeText={setContactInfo}
              placeholder="+91 98XXXXXX10 or artist@email.com"
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
              maxLength={160}
            />
          </View>

          <View style={styles.fieldGroup}>
            <ThemedText variant="caption" style={styles.label}>
              Genre
            </ThemedText>
            <View style={styles.genreWrap}>
              {DEMO_GENRES.map((item) => {
                const selected = genre === item;
                return (
                  <Pressable
                    key={item}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setGenre(item);
                    }}
                    style={[
                      styles.genreChip,
                      selected ? styles.genreChipActive : styles.genreChipIdle,
                    ]}
                  >
                    <ThemedText
                      variant="caption"
                      style={{
                        color: selected ? Colors.textInverse : Colors.textPrimary,
                        fontFamily: selected ? Fonts.bodySemiBold : Fonts.bodyRegular,
                      }}
                    >
                      {item}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <ThemedText variant="caption" style={styles.label}>
              Audio file (.mp3, .wav, .flac, .m4a, .zip · up to 50 MB)
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Select audio file for demo"
              onPress={handlePickAudio}
              style={({ pressed }) => [styles.fileDropBox, pressed && { opacity: 0.85 }]}
            >
              <Ionicons
                name={attachedFile ? 'musical-note' : 'cloud-upload-outline'}
                size={22}
                color={Colors.accentBlue}
              />
              <ThemedText variant="subhead" style={{ color: Colors.textPrimary, textAlign: 'center' }}>
                {attachedFile ? attachedFile.name : 'Choose audio file from device'}
              </ThemedText>
              {attachedFile ? (
                <Pressable onPress={() => setAttachedFile(null)}>
                  <ThemedText variant="caption" style={{ color: Colors.accentRed }}>
                    Remove file
                  </ThemedText>
                </Pressable>
              ) : null}
            </Pressable>
          </View>

          <View style={styles.fieldGroup}>
            <ThemedText variant="caption" style={styles.label}>
              Or private Drive / SoundCloud link
            </ThemedText>
            <TextInput
              value={trackUrl}
              onChangeText={setTrackUrl}
              placeholder="https://drive.google.com/... or https://soundcloud.com/..."
              placeholderTextColor={Colors.textMuted}
              autoCapitalize="none"
              keyboardType="url"
              style={styles.input}
              maxLength={500}
            />
          </View>

          <View style={styles.fieldGroup}>
            <ThemedText variant="caption" style={styles.label}>
              Notes for the studio
            </ThemedText>
            <TextInput
              value={story}
              onChangeText={setStory}
              placeholder="Lyrics focus, mood, or mixing support needed..."
              placeholderTextColor={Colors.textMuted}
              style={[styles.input, styles.textArea]}
              multiline
              maxLength={2000}
            />
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send demo to studio"
            accessibilityState={{ disabled: isSubmitting, busy: isSubmitting }}
            disabled={isSubmitting}
            onPress={handleSubmit}
            style={({ pressed }) => [
              styles.submitBtn,
              isSubmitting && { opacity: 0.55 },
              pressed && { opacity: 0.85 },
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator color={Colors.textInverse} />
            ) : (
              <>
                <Ionicons name="paper-plane" size={16} color={Colors.textInverse} />
                <ThemedText variant="cardTitle" style={{ color: Colors.textInverse }}>
                  Send demo to Studio
                </ThemedText>
              </>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: 120,
    gap: Spacing.lg,
  },
  headerBlock: {
    gap: Spacing.xs,
  },
  receiptBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.accentGreenSoft,
    padding: Spacing.md,
    borderRadius: Radii.md,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.accentRedSoft,
    padding: Spacing.md,
    borderRadius: Radii.md,
  },
  formSection: {
    gap: Spacing.lg,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    color: Colors.textSecondary,
  },
  input: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14,
  },
  textArea: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
  genreWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  genreChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radii.sm,
  },
  genreChipActive: {
    backgroundColor: Colors.accentWhite,
  },
  genreChipIdle: {
    backgroundColor: Colors.surface,
  },
  fileDropBox: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.borderLight,
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.accentWhite,
    borderRadius: Radii.pill,
    paddingVertical: 14,
    marginTop: Spacing.xs,
  },
});
