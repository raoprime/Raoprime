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
import { ModalSafeContainer } from './ui-primitives';

/**
 * Clean Artist Profile Sheet using hairline inputs, bare Feather close control,
 * and Android edge-to-edge safe inset bounds.
 */
export function ProfileEditorModal() {
  const {
    profile,
    saveProfile,
    isProfileEditorOpen,
    setProfileEditorOpen,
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
            style={styles.saveTextBtn}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Save artist profile"
          >
            {isSaving ? (
              <ActivityIndicator size="small" color={Colors.accentBlue} />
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
          <View style={styles.avatarRow}>
            <Pressable onPress={handlePickAvatar} style={styles.avatarTap}>
              <AvatarBadge profile={{ ...profile, name, photoUrl }} size={72} />
              <View style={styles.camBadge}>
                <Feather name="camera" size={12} color={Colors.textInverse} />
              </View>
            </Pressable>
            <Pressable onPress={handlePickAvatar} hitSlop={8}>
              <Text style={styles.changePhotoText}>Change photo</Text>
            </Pressable>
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
            <Text style={styles.label}>Primary Role</Text>
            <View style={styles.roleWrap}>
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
                    <Text style={[styles.roleText, selected && styles.roleTextActive]}>
                      {r}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.fieldGroup}>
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

          <View style={styles.fieldGroup}>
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

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Bio / Instruments</Text>
            <View style={styles.lineInputWrap}>
              <TextInput
                value={bio}
                onChangeText={setBio}
                placeholder="Vocals, guitar, Haryanvi folk, mix goals..."
                placeholderTextColor={Colors.textMuted}
                multiline
                style={[styles.input, { minHeight: 68, textAlignVertical: 'top' }]}
              />
            </View>
          </View>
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
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
  },
  closeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    ...WebInputReset,
  },
  headerTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16.5,
    color: Colors.textPrimary,
  },
  saveTextBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    minWidth: 52,
    alignItems: 'flex-end',
  },
  saveText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14.5,
    color: Colors.accentBlue,
  },
  body: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  avatarRow: {
    alignItems: 'center',
    gap: 8,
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
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changePhotoText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.accentBlue,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  lineInputWrap: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.hairlineStrong,
    paddingVertical: 2,
  },
  input: {
    minHeight: 40,
    paddingHorizontal: 0,
    paddingVertical: 8,
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14.5,
    ...WebInputReset,
  },
  roleWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 2,
  },
  roleChip: {
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.sm,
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
});
