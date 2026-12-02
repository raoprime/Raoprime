import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { triggerImpactHaptic, triggerSelectionHaptic } from '../utils/haptics';
import { AvatarBadge } from './avatar-badge';
import { HairlineDivider, ModalSafeContainer } from './ui-primitives';

/**
 * Decluttered Studio Profile Editor:
 * Architectural obsidian header, horizontal craft selector, inline photo controls,
 * hairline fields, and quick escalation link to Studio Support.
 */
export function ProfileEditorModal() {
  const {
    profile,
    saveProfile,
    isProfileEditorOpen,
    setProfileEditorOpen,
    openSupportCenter,
    showToast,
  } = useApp();

  const [name, setName] = useState(profile.name ?? '');
  const [role, setRole] = useState(profile.role ?? ARTIST_ROLES[0]);
  const [phoneNumber, setPhoneNumber] = useState(profile.phoneNumber ?? '');
  const [email, setEmail] = useState(profile.email ?? '');
  const [bio, setBio] = useState(profile.bio ?? '');
  const [photoUrl, setPhotoUrl] = useState<string | null>(profile.photoUrl ?? null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isProfileEditorOpen) {
      setName(profile.name ?? '');
      setRole(profile.role ?? ARTIST_ROLES[0]);
      setPhoneNumber(profile.phoneNumber ?? '');
      setEmail(profile.email ?? '');
      setBio(profile.bio ?? '');
      setPhotoUrl(profile.photoUrl ?? null);
    }
  }, [isProfileEditorOpen, profile]);

  const handlePickAvatar = async () => {
    triggerSelectionHaptic();
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted && Platform.OS !== 'web') {
        showToast('Gallery access needed to change photo');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.6,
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

  const handleSave = async () => {
    setIsSaving(true);
    triggerImpactHaptic();
    const res = await saveProfile({
      name,
      role,
      bio,
      phoneNumber,
      email,
      photoUrl,
    });
    setIsSaving(false);
    if (!res.ok) {
      showToast(res.error ?? 'Save failed');
      return;
    }
    setProfileEditorOpen(false);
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
      <ModalSafeContainer style={styles.root}>
        <View style={styles.header}>
          <Pressable
            onPress={() => setProfileEditorOpen(false)}
            style={styles.closeBtn}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close profile editor"
          >
            <Feather name="x" size={20} color={Colors.textPrimary} />
          </Pressable>
          <Text style={styles.headerTitle}>Edit Profile</Text>
          <Pressable
            onPress={handleSave}
            disabled={isSaving}
            style={styles.savePill}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Save artist profile"
          >
            {isSaving ? (
              <ActivityIndicator size="small" color={Colors.textInverse} />
            ) : (
              <Text style={styles.saveText}>Save</Text>
            )}
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.avatarCard}>
            <Pressable onPress={handlePickAvatar} style={styles.avatarTap}>
              <AvatarBadge profile={{ ...profile, name, photoUrl }} size={68} />
              <View style={styles.camBadge}>
                <Feather name="camera" size={12} color={Colors.textPrimary} />
              </View>
            </Pressable>
            <View style={styles.avatarActions}>
              <Pressable onPress={handlePickAvatar} hitSlop={8}>
                <Text style={styles.changePhotoText}>Upload photo</Text>
              </Pressable>
              {photoUrl ? (
                <>
                  <Text style={styles.dotSep}>·</Text>
                  <Pressable
                    onPress={() => {
                      triggerSelectionHaptic();
                      setPhotoUrl(null);
                    }}
                    hitSlop={8}
                  >
                    <Text style={styles.removePhotoText}>Remove</Text>
                  </Pressable>
                </>
              ) : null}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Display Name</Text>
            <View style={styles.lineInputWrap}>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="e.g. Kabir Verma"
                placeholderTextColor={Colors.textMuted}
                style={styles.input}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Primary Craft</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.roleStrip}
            >
              {ARTIST_ROLES.map((r) => {
                const selected = role === r;
                return (
                  <Pressable
                    key={r}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setRole(r);
                    }}
                    style={[styles.roleChip, selected && styles.roleChipActive]}
                  >
                    <Text style={[styles.roleText, selected && styles.roleTextActive]}>{r}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.twoColRow}>
            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.label}>WhatsApp / Phone</Text>
              <View style={styles.lineInputWrap}>
                <TextInput
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                  placeholder="+91 98XXXX"
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="phone-pad"
                  style={styles.input}
                />
              </View>
            </View>

            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.label}>Email</Text>
              <View style={styles.lineInputWrap}>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="artist@email.com"
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  style={styles.input}
                />
              </View>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Bio / Focus</Text>
            <View style={styles.lineInputWrap}>
              <TextInput
                value={bio}
                onChangeText={setBio}
                placeholder="Vocals, instruments, mix goals..."
                placeholderTextColor={Colors.textMuted}
                multiline
                style={[styles.input, { minHeight: 54, textAlignVertical: 'top' }]}
              />
            </View>
          </View>

          <HairlineDivider />

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setProfileEditorOpen(false);
              openSupportCenter('Account & Verification');
            }}
            style={styles.supportHelpRow}
          >
            <Feather name="headphones" size={16} color={Colors.textSecondary} />
            <Text style={styles.supportHelpText}>Need verified badge or account help? Open Support</Text>
            <Feather name="chevron-right" size={16} color={Colors.textMuted} />
          </Pressable>
        </ScrollView>
      </ModalSafeContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: Colors.background,
  },
  header: {
    height: 52,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
  },
  closeBtn: {
    width: 34,
    height: 34,
    alignItems: 'flex-start',
    justifyContent: 'center',
    ...WebInputReset,
  },
  headerTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  savePill: {
    backgroundColor: Colors.accentWhite,
    borderRadius: Radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 6,
    minWidth: 62,
    alignItems: 'center',
  },
  saveText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textInverse,
  },
  body: {
    padding: Spacing.lg,
    gap: 18,
    paddingBottom: Spacing.xxxl,
  },
  avatarCard: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  avatarTap: {
    position: 'relative',
  },
  camBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  changePhotoText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  dotSep: {
    color: Colors.textMuted,
    fontSize: 13,
  },
  removePhotoText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.accentRed,
  },
  fieldGroup: {
    gap: 6,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 14,
  },
  label: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  lineInputWrap: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.hairlineStrong,
    paddingVertical: 1,
  },
  input: {
    minHeight: 38,
    paddingHorizontal: 0,
    paddingVertical: 7,
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14,
    ...WebInputReset,
  },
  roleStrip: {
    gap: 8,
    paddingTop: 4,
  },
  roleChip: {
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  roleChipActive: {
    backgroundColor: Colors.accentWhite,
    borderColor: Colors.accentWhite,
  },
  roleText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  roleTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textInverse,
  },
  supportHelpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  supportHelpText: {
    flex: 1,
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
});
