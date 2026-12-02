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
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ARTIST_ROLES } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { Colors, Fonts, Radii, Spacing, WebInputReset } from '../theme';
import { triggerImpactHaptic, triggerSelectionHaptic } from '../utils/haptics';
import { AvatarBadge } from './avatar-badge';

/**
 * Clean modal bottom sheet for editing Artist identity without polluting
 * the main You tab canvas.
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
      onRequestClose={() => setProfileEditorOpen(false)}
    >
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable
            onPress={() => setProfileEditorOpen(false)}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Close profile editor"
          >
            <Ionicons name="close" size={22} color={Colors.textPrimary} />
          </Pressable>
          <Text style={styles.headerTitle}>Edit Profile</Text>
          <Pressable
            onPress={handleSave}
            disabled={isSaving}
            style={styles.savePill}
            accessibilityRole="button"
            accessibilityLabel="Save artist profile"
          >
            {isSaving ? (
              <ActivityIndicator size="small" color={Colors.textInverse} />
            ) : (
              <Text style={styles.savePillText}>Save</Text>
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
              <AvatarBadge profile={{ ...profile, name, photoUrl }} size={76} />
              <View style={styles.camBadge}>
                <Ionicons name="camera" size={14} color={Colors.textInverse} />
              </View>
            </Pressable>
            <Pressable onPress={handlePickAvatar}>
              <Text style={styles.changePhotoText}>Change profile photo</Text>
            </Pressable>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Display Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Kabir Verma"
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
            />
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
                    <Text style={[styles.roleText, selected && { color: Colors.textInverse }]}>
                      {r}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>WhatsApp / Phone</Text>
            <TextInput
              value={phoneNumber}
              onChangeText={setPhoneNumber}
              placeholder="+91 98XXXX"
              placeholderTextColor={Colors.textMuted}
              keyboardType="phone-pad"
              style={styles.input}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Email</Text>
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

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Bio / Instruments</Text>
            <TextInput
              value={bio}
              onChangeText={setBio}
              placeholder="Vocals, guitar, Haryanvi folk, mix goals..."
              placeholderTextColor={Colors.textMuted}
              multiline
              style={[styles.input, { minHeight: 76, textAlignVertical: 'top' }]}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    height: 54,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.tabBarRim,
  },
  closeBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 17,
    color: Colors.textPrimary,
  },
  savePill: {
    backgroundColor: Colors.accentWhite,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    minWidth: 66,
    alignItems: 'center',
  },
  savePillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textInverse,
  },
  body: {
    padding: Spacing.lg,
    gap: Spacing.lg,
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
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.accentBlue,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  input: {
    minHeight: 46,
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14.5,
    ...WebInputReset,
  },
  roleWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  roleChip: {
    backgroundColor: Colors.chipSurface,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  roleChipActive: {
    backgroundColor: Colors.accentWhite,
  },
  roleText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
});
