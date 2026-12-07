import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { ARTIST_ROLES } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { Colors, Fonts, HairlineWidth, Radii, Spacing, WebInputReset } from '../theme';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';
import { AvatarBadge } from './avatar-badge';
import { HairlineDivider, ModalSafeContainer } from './ui-primitives';

/**
 * Flagship Borderless Artist Profile Editor (`v5.8.0`):
 * Instagram / Spotify-grade open obsidian layout — centered avatar stage,
 * borderless underline rows, horizontal tonal craft selector, and single header Save.
 */
export function ProfileEditorModal() {
  const {
    profile,
    isProfileEditorOpen,
    setProfileEditorOpen,
    saveProfile,
    showToast,
  } = useApp();

  const [name, setName] = useState('');
  const [role, setRole] = useState<string>(ARTIST_ROLES[0]);
  const [bio, setBio] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isProfileEditorOpen) return;
    setName(profile.name ?? '');
    setRole(profile.role ?? ARTIST_ROLES[0]);
    setBio(profile.bio ?? '');
    setPhoneNumber(profile.phoneNumber ?? '');
    setEmail(profile.email ?? '');
    setPhotoUrl(profile.photoUrl ?? null);
    setIsSaving(false);
  }, [isProfileEditorOpen, profile]);

  const isDirty =
    name.trim() !== (profile.name ?? '').trim() ||
    role !== (profile.role ?? ARTIST_ROLES[0]) ||
    bio.trim() !== (profile.bio ?? '').trim() ||
    phoneNumber.trim() !== (profile.phoneNumber ?? '').trim() ||
    email.trim() !== (profile.email ?? '').trim() ||
    photoUrl !== (profile.photoUrl ?? null);

  const pickAvatar = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted && Platform.OS !== 'web') {
        showToast('Photo library access needed for avatar');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.72,
        base64: true,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      if (asset.base64) {
        const mime = asset.mimeType || 'image/jpeg';
        setPhotoUrl(`data:${mime};base64,${asset.base64}`);
      } else {
        setPhotoUrl(asset.uri);
      }
    } catch {
      showToast('Could not select photo');
    }
  };

  const handleSaveProfile = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const res = await saveProfile({
        name: name.trim(),
        role,
        bio: bio.trim(),
        phoneNumber: phoneNumber.trim(),
        email: email.trim(),
        photoUrl,
      });
      if (res.ok) {
        triggerSuccessHaptic();
        showToast('Profile updated');
        setProfileEditorOpen(false);
      } else {
        showToast(res.error ?? 'Could not save profile');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const previewProfile = {
    ...profile,
    name: name.trim() || profile.name,
    photoUrl,
  };

  return (
    <Modal
      visible={isProfileEditorOpen}
      animationType="slide"
      transparent={false}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => setProfileEditorOpen(false)}
    >
      <ModalSafeContainer style={styles.screenRoot}>
        {/* Minimalist 3-Slot Editorial Header */}
        <View style={styles.header}>
          <Pressable
            onPress={() => setProfileEditorOpen(false)}
            style={styles.cancelBtn}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Cancel editing profile"
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>

          <Text style={styles.headerTitle}>Edit profile</Text>

          <Pressable
            onPress={handleSaveProfile}
            disabled={!isDirty || isSaving}
            style={({ pressed }) => [
              styles.savePillBtn,
              (!isDirty || isSaving) && styles.savePillDisabled,
              pressed && isDirty && { opacity: 0.85 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Save profile changes"
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#140A0D" />
            ) : (
              <Text
                style={[
                  styles.savePillText,
                  (!isDirty || isSaving) && styles.savePillTextDisabled,
                ]}
              >
                Save
              </Text>
            )}
          </Pressable>
        </View>

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Avatar Hero Stage */}
            <View style={styles.avatarStage}>
              <Pressable onPress={pickAvatar} style={styles.avatarCircleTap}>
                <AvatarBadge profile={previewProfile} size={92} />
                <View style={styles.avatarEditBadge}>
                  <Feather name="camera" size={14} color="#140A0D" />
                </View>
              </Pressable>

              <View style={styles.photoActionRow}>
                <Pressable onPress={pickAvatar} style={styles.photoBtn} hitSlop={6}>
                  <Text style={styles.photoBtnText}>Edit picture</Text>
                </Pressable>
                {photoUrl ? (
                  <Pressable
                    onPress={() => setPhotoUrl(null)}
                    style={styles.photoRemoveBtn}
                    hitSlop={6}
                  >
                    <Text style={styles.photoRemoveText}>Remove</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>

            {/* Open Borderless Artist Fields */}
            <View style={styles.sectionWrap}>
              <Text style={styles.sectionEyebrow}>PUBLIC PROFILE</Text>

              <View style={styles.inlineRow}>
                <Text style={styles.inlineLabel}>Name</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Stage or artist name"
                  placeholderTextColor={Colors.textMuted}
                  maxLength={40}
                  style={[styles.inlineInput, WebInputReset]}
                />
              </View>
              <HairlineDivider />

              <View style={styles.inlineRowTop}>
                <View style={styles.bioHeaderCol}>
                  <Text style={styles.inlineLabel}>Bio</Text>
                  <Text style={styles.charCount}>{bio.length}/140</Text>
                </View>
                <TextInput
                  value={bio}
                  onChangeText={setBio}
                  placeholder="Sound, influences, or vibe..."
                  placeholderTextColor={Colors.textMuted}
                  multiline
                  maxLength={140}
                  style={[styles.bioInput, WebInputReset]}
                />
              </View>
              <HairlineDivider />

              <View style={styles.craftBlock}>
                <Text style={styles.inlineLabel}>Primary craft</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.craftScroll}
                >
                  {ARTIST_ROLES.map((item) => {
                    const active = role === item;
                    return (
                      <Pressable
                        key={item}
                        onPress={() => {
                          triggerSelectionHaptic();
                          setRole(item);
                        }}
                        style={[styles.craftPill, active && styles.craftPillActive]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                      >
                        <Text
                          style={[
                            styles.craftPillText,
                            active && styles.craftPillTextActive,
                          ]}
                        >
                          {item}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            </View>

            {/* Open Borderless Private Contact */}
            <View style={styles.sectionWrap}>
              <Text style={styles.sectionEyebrow}>PRIVATE STUDIO CONTACT</Text>

              <View style={styles.inlineRow}>
                <Text style={styles.inlineLabel}>Phone</Text>
                <TextInput
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                  placeholder="+91 98765 43210"
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="phone-pad"
                  maxLength={24}
                  style={[styles.inlineInput, WebInputReset]}
                />
              </View>
              <HairlineDivider />

              <View style={styles.inlineRow}>
                <Text style={styles.inlineLabel}>Email</Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@studio.com"
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  maxLength={80}
                  style={[styles.inlineInput, WebInputReset]}
                />
              </View>
              <HairlineDivider />

              <Text style={styles.helperCaption}>
                Shared privately with Raoprime Studio Desk only when pitching demos or opening support tickets.
              </Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </ModalSafeContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  flex: {
    flex: 1,
  },
  header: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
  },
  cancelBtn: {
    paddingVertical: 6,
    paddingRight: 8,
  },
  cancelText: {
    fontSize: 15,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textSecondary,
  },
  headerTitle: {
    fontSize: 16.5,
    fontFamily: Fonts.displaySemiBold,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
  savePillBtn: {
    backgroundColor: '#F3D6DC',
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    minWidth: 66,
    alignItems: 'center',
  },
  savePillDisabled: {
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  savePillText: {
    fontSize: 13.5,
    fontFamily: Fonts.bodySemiBold,
    color: '#140A0D',
  },
  savePillTextDisabled: {
    color: Colors.textMuted,
  },
  scrollContent: {
    paddingBottom: 56,
  },
  avatarStage: {
    alignItems: 'center',
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xl,
    gap: 12,
  },
  avatarCircleTap: {
    position: 'relative',
  },
  avatarEditBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F3D6DC',
    borderWidth: 2.5,
    borderColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  photoBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  photoBtnText: {
    fontSize: 13,
    fontFamily: Fonts.bodySemiBold,
    color: '#F3D6DC',
  },
  photoRemoveBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  photoRemoveText: {
    fontSize: 13,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textMuted,
  },
  sectionWrap: {
    paddingHorizontal: Spacing.lg,
    marginTop: 12,
  },
  sectionEyebrow: {
    fontSize: 11,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textMuted,
    letterSpacing: 0.9,
    marginBottom: 8,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 14,
  },
  inlineRowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 14,
    gap: 14,
  },
  inlineLabel: {
    width: 82,
    fontSize: 14,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textSecondary,
  },
  bioHeaderCol: {
    width: 82,
    gap: 4,
    paddingTop: 2,
  },
  charCount: {
    fontSize: 11,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  inlineInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textPrimary,
    paddingVertical: 2,
  },
  bioInput: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textPrimary,
    minHeight: 54,
    textAlignVertical: 'top',
    paddingVertical: 0,
  },
  craftBlock: {
    paddingVertical: 14,
    gap: 10,
  },
  craftScroll: {
    gap: 8,
    paddingRight: Spacing.md,
  },
  craftPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  craftPillActive: {
    backgroundColor: '#F3D6DC',
  },
  craftPillText: {
    fontSize: 13,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textSecondary,
  },
  craftPillTextActive: {
    color: '#140A0D',
    fontFamily: Fonts.bodySemiBold,
  },
  helperCaption: {
    fontSize: 12,
    lineHeight: 17,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textMuted,
    marginTop: 12,
  },
});
