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
import { triggerSuccessHaptic } from '../utils/haptics';
import { AvatarBadge } from './avatar-badge';
import { HairlineDivider, ModalSafeContainer, TactilePressable } from './ui-primitives';

/**
 * Flagship Unified 1-Screen Artist Profile Editor (`v5.0.0`):
 * Zero multi-page double-confirm friction — Avatar stage + inline fields +
 * Craft selector pills + dirty-aware single Save action.
 */
export function ProfileEditorModal() {
  const {
    profile,
    authUser,
    chatId,
    isProfileEditorOpen,
    setProfileEditorOpen,
    setAuthSheetOpen,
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
        {/* Clean 3-Slot Editorial Header */}
        <View style={styles.header}>
          <Pressable
            onPress={() => setProfileEditorOpen(false)}
            style={styles.cancelBtn}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Cancel editing profile"
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>

          <Text style={styles.headerTitle}>Edit Profile</Text>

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
              <ActivityIndicator size="small" color={Colors.textInverse} />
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
                <AvatarBadge profile={previewProfile} size={88} />
                <View style={styles.avatarEditBadge}>
                  <Feather name="camera" size={13} color={Colors.accentWhite} />
                </View>
              </Pressable>

              <View style={styles.photoActionRow}>
                <Pressable onPress={pickAvatar} style={styles.photoBtn} hitSlop={6}>
                  <Text style={styles.photoBtnText}>Change photo</Text>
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

            {/* Card 1: Public Artist Identity */}
            <View style={styles.groupBlock}>
              <Text style={styles.groupHeading}>Artist Identity</Text>
              <View style={styles.groupCard}>
                <View style={styles.inputRow}>
                  <Text style={styles.fieldLabel}>Display Name</Text>
                  <TextInput
                    value={name}
                    onChangeText={setName}
                    placeholder="Stage name or artist name"
                    placeholderTextColor={Colors.textMuted}
                    maxLength={40}
                    style={[styles.lineInput, WebInputReset]}
                  />
                </View>

                <HairlineDivider />

                <View style={styles.craftFieldWrap}>
                  <Text style={styles.fieldLabel}>Primary Craft</Text>
                  <View style={styles.craftGrid}>
                    {ARTIST_ROLES.map((item) => {
                      const active = role === item;
                      return (
                        <Pressable
                          key={item}
                          onPress={() => setRole(item)}
                          style={[styles.craftChip, active && styles.craftChipActive]}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                        >
                          <Text
                            style={[
                              styles.craftChipText,
                              active && styles.craftChipTextActive,
                            ]}
                          >
                            {item}
                          </Text>
                          {active ? (
                            <Feather name="check" size={12} color={Colors.textInverse} />
                          ) : null}
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <HairlineDivider />

                <View style={styles.inputRow}>
                  <View style={styles.labelRowBetween}>
                    <Text style={styles.fieldLabel}>Studio Bio</Text>
                    <Text style={styles.charCount}>{bio.length}/140</Text>
                  </View>
                  <TextInput
                    value={bio}
                    onChangeText={setBio}
                    placeholder="Sound, influences, or collaboration goals"
                    placeholderTextColor={Colors.textMuted}
                    multiline
                    maxLength={140}
                    style={[styles.bioInput, WebInputReset]}
                  />
                </View>
              </View>
            </View>

            {/* Card 2: Private Studio Contact */}
            <View style={styles.groupBlock}>
              <Text style={styles.groupHeading}>Private Producer Contact</Text>
              <View style={styles.groupCard}>
                <View style={styles.inputRow}>
                  <Text style={styles.fieldLabel}>WhatsApp / Phone</Text>
                  <TextInput
                    value={phoneNumber}
                    onChangeText={setPhoneNumber}
                    placeholder="+91 98765 43210"
                    placeholderTextColor={Colors.textMuted}
                    keyboardType="phone-pad"
                    maxLength={24}
                    style={[styles.lineInput, WebInputReset]}
                  />
                </View>

                <HairlineDivider />

                <View style={styles.inputRow}>
                  <Text style={styles.fieldLabel}>Email Address</Text>
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    placeholder="you@studio.com"
                    placeholderTextColor={Colors.textMuted}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    maxLength={80}
                    style={[styles.lineInput, WebInputReset]}
                  />
                </View>
              </View>
              <Text style={styles.helperCaption}>
                Shared privately with Raoprime Studio Desk only when pitching demos or support tickets.
              </Text>
            </View>

            {/* Linked Account Quick Switch */}
            <View style={styles.groupBlock}>
              <Pressable
                onPress={() => {
                  setProfileEditorOpen(false);
                  setAuthSheetOpen(true);
                }}
                style={({ pressed }) => [styles.accountCard, pressed && styles.rowPressed]}
                accessibilityRole="button"
                accessibilityLabel="Manage Studio Username Account"
              >
                <View style={styles.accountBadge}>
                  <Feather name="shield" size={16} color={Colors.accentBlue} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.accountTitle}>
                    {authUser ? `@${authUser.username}` : 'Guest Room'}
                  </Text>
                  <Text style={styles.accountSub}>
                    Room @{chatId} · {authUser ? 'Manage password or switch handle' : 'Tap to claim @username'}
                  </Text>
                </View>
                <Feather name="chevron-right" size={16} color={Colors.textMuted} />
              </Pressable>
            </View>

            {/* Full-Width Primary Save CTA at Bottom */}
            <View style={styles.bottomCtaWrap}>
              <TactilePressable
                onPress={handleSaveProfile}
                disabled={!isDirty || isSaving}
                style={[
                  styles.bottomSaveBtn,
                  (!isDirty || isSaving) && styles.bottomSaveBtnDisabled,
                ]}
              >
                {isSaving ? (
                  <ActivityIndicator size="small" color={Colors.textInverse} />
                ) : (
                  <Text
                    style={[
                      styles.bottomSaveText,
                      (!isDirty || isSaving) && styles.bottomSaveTextDisabled,
                    ]}
                  >
                    {isDirty ? 'Save Profile Changes' : 'No Changes to Save'}
                  </Text>
                )}
              </TactilePressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </ModalSafeContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  screenRoot: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
  },
  cancelBtn: {
    paddingVertical: 6,
    paddingRight: 10,
  },
  cancelText: {
    fontSize: 14.5,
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
    minWidth: 64,
    height: 32,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  savePillDisabled: {
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  savePillText: {
    fontSize: 13,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textInverse,
  },
  savePillTextDisabled: {
    color: Colors.textMuted,
  },
  scrollContent: {
    paddingBottom: 60,
  },
  avatarStage: {
    alignItems: 'center',
    paddingTop: 24,
    paddingBottom: 18,
    gap: 12,
  },
  avatarCircleTap: {
    position: 'relative',
  },
  avatarEditBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.surfaceHighest,
    borderWidth: 2,
    borderColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  photoBtn: {
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    borderRadius: Radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  photoBtnText: {
    fontSize: 12.5,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.accentBlue,
  },
  photoRemoveBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  photoRemoveText: {
    fontSize: 12.5,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textMuted,
  },
  groupBlock: {
    paddingHorizontal: Spacing.lg,
    marginTop: 14,
    gap: 8,
  },
  groupHeading: {
    fontSize: 12,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    paddingLeft: 4,
  },
  groupCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    overflow: 'hidden',
  },
  inputRow: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 6,
  },
  labelRowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    fontSize: 12,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textSecondary,
  },
  charCount: {
    fontSize: 11,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  lineInput: {
    fontSize: 15,
    lineHeight: 21,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textPrimary,
    paddingVertical: 2,
  },
  bioInput: {
    fontSize: 14.5,
    lineHeight: 20,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textPrimary,
    minHeight: 62,
    textAlignVertical: 'top',
    paddingVertical: 2,
  },
  craftFieldWrap: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  craftGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  craftChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.background,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    borderRadius: Radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  craftChipActive: {
    backgroundColor: Colors.accentWhite,
    borderColor: Colors.accentWhite,
  },
  craftChipText: {
    fontSize: 12.5,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textSecondary,
  },
  craftChipTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textInverse,
  },
  helperCaption: {
    fontSize: 11.5,
    lineHeight: 16,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textMuted,
    paddingHorizontal: 4,
  },
  accountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  rowPressed: {
    backgroundColor: Colors.surfacePressed,
  },
  accountBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.accentBlueMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountTitle: {
    fontSize: 14,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textPrimary,
  },
  accountSub: {
    fontSize: 12,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
  },
  bottomCtaWrap: {
    paddingHorizontal: Spacing.lg,
    marginTop: 22,
  },
  bottomSaveBtn: {
    height: 46,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomSaveBtnDisabled: {
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  bottomSaveText: {
    fontSize: 14.5,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textInverse,
  },
  bottomSaveTextDisabled: {
    color: Colors.textMuted,
  },
});
