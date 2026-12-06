import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { Colors, Fonts, HairlineWidth, Spacing, WebInputReset } from '../theme';
import { triggerImpactHaptic, triggerSelectionHaptic } from '../utils/haptics';
import { AvatarBadge } from './avatar-badge';
import { HairlineDivider, ModalSafeContainer } from './ui-primitives';

type EditFieldKey = 'name' | 'role' | 'bio' | 'phone' | 'email';

const FIELD_META: Record<
  Exclude<EditFieldKey, 'role'>,
  {
    title: string;
    placeholder: string;
    helper: string;
    maxLength: number;
    multiline?: boolean;
    keyboardType?: 'default' | 'phone-pad' | 'email-address';
    autoCapitalize?: 'none' | 'sentences' | 'words';
  }
> = {
  name: {
    title: 'Name',
    placeholder: 'Your stage or artist name',
    helper: 'Shown on your artist profile and inside studio chat rooms.',
    maxLength: 60,
    autoCapitalize: 'words',
  },
  bio: {
    title: 'Bio',
    placeholder: 'Vocals, lyrics, instruments, or focus',
    helper: 'A short note about your craft so producers know your sound.',
    maxLength: 140,
    multiline: true,
    autoCapitalize: 'sentences',
  },
  phone: {
    title: 'Phone',
    placeholder: '+91 98...',
    helper: 'Private contact shared only with studio producers when needed.',
    maxLength: 24,
    keyboardType: 'phone-pad',
    autoCapitalize: 'none',
  },
  email: {
    title: 'Email',
    placeholder: 'artist@example.com',
    helper: 'Used for master rights confirmations and release receipts.',
    maxLength: 80,
    keyboardType: 'email-address',
    autoCapitalize: 'none',
  },
};

/**
 * ProfileEditorModal — Instagram-style open clean profile editor (v4.0.0).
 *
 * Overview presents centered avatar + clean edge-to-edge tap rows (`Name`,
 * `Craft`, `Bio`, `Phone`, `Email`), drilling into focused single-field views
 * or a full vertical `Craft` list with checkmark selection.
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

  const [name, setName] = useState(profile.name || '');
  const [role, setRole] = useState(profile.role || ARTIST_ROLES[0]);
  const [bio, setBio] = useState(profile.bio || '');
  const [phone, setPhone] = useState(profile.phoneNumber || '');
  const [email, setEmail] = useState(profile.email || '');
  const [photoUrl, setPhotoUrl] = useState<string | null | undefined>(profile.photoUrl);

  const [activeField, setActiveField] = useState<EditFieldKey | null>(null);
  const [fieldDraft, setFieldDraft] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isProfileEditorOpen) {
      setName(profile.name || '');
      setRole(profile.role || ARTIST_ROLES[0]);
      setBio(profile.bio || '');
      setPhone(profile.phoneNumber || '');
      setEmail(profile.email || '');
      setPhotoUrl(profile.photoUrl);
      setActiveField(null);
      setFieldDraft('');
    }
  }, [isProfileEditorOpen, profile]);

  const handleCloseOrBack = () => {
    if (saving) return;
    if (activeField) {
      triggerSelectionHaptic();
      setActiveField(null);
      return;
    }
    setProfileEditorOpen(false);
  };

  const openTextFieldEditor = (key: Exclude<EditFieldKey, 'role'>) => {
    triggerSelectionHaptic();
    const currentVal =
      key === 'name'
        ? name
        : key === 'bio'
          ? bio
          : key === 'phone'
            ? phone
            : email;
    setFieldDraft(currentVal);
    setActiveField(key);
  };

  const commitFieldDraft = () => {
    if (!activeField || activeField === 'role') {
      setActiveField(null);
      return;
    }
    const nextVal = fieldDraft;
    if (activeField === 'name') {
      if (!nextVal.trim()) {
        showToast('Display name cannot be empty');
        return;
      }
      setName(nextVal);
    } else if (activeField === 'bio') {
      setBio(nextVal);
    } else if (activeField === 'phone') {
      setPhone(nextVal);
    } else if (activeField === 'email') {
      setEmail(nextVal);
    }
    triggerSelectionHaptic();
    setActiveField(null);
  };

  const pickAvatar = async () => {
    triggerSelectionHaptic();
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast('Allow photo permissions to choose an avatar');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.45,
        base64: true,
      });
      if (!res.canceled && res.assets?.[0]) {
        const asset = res.assets[0];
        if (asset.base64) {
          const mime = asset.mimeType || 'image/jpeg';
          const dataUri = `data:${mime};base64,${asset.base64}`;
          if (dataUri.length > 250000) {
            showToast('Choose a smaller photo (under 250 KB)');
            return;
          }
          setPhotoUrl(dataUri);
        } else {
          setPhotoUrl(asset.uri);
        }
        triggerImpactHaptic();
      }
    } catch {
      showToast('Could not open image picker');
    }
  };

  const handleSaveProfile = async () => {
    if (!name.trim()) {
      showToast('Enter your display name');
      return;
    }
    setSaving(true);
    const res = await saveProfile({
      name: name.trim(),
      role: role || ARTIST_ROLES[0],
      bio: bio.trim(),
      phoneNumber: phone.trim(),
      email: email.trim(),
      photoUrl,
    });
    setSaving(false);
    if (res.ok) {
      triggerImpactHaptic();
      showToast('Profile updated');
      setProfileEditorOpen(false);
    } else {
      showToast(res.error || 'Could not update profile');
    }
  };

  const renderOverview = () => (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.scrollBody}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Centered Instagram-style Avatar Trigger */}
      <View style={styles.avatarBlock}>
        <Pressable
          onPress={pickAvatar}
          style={({ pressed }) => [pressed && styles.pressedFade]}
          accessibilityRole="button"
          accessibilityLabel="Change profile photo"
        >
          {photoUrl && photoUrl.startsWith('data:') ? (
            <Image source={{ uri: photoUrl }} style={styles.previewAvatar} />
          ) : (
            <AvatarBadge
              profile={{ ...profile, name: name || 'R', photoUrl: photoUrl ?? null }}
              size={80}
            />
          )}
        </Pressable>

        <View style={styles.avatarLinks}>
          <Pressable
            onPress={pickAvatar}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Edit profile picture"
          >
            <Text style={styles.editPictureLink}>Edit picture</Text>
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
                accessibilityRole="button"
                accessibilityLabel="Remove profile picture"
              >
                <Text style={styles.removePictureLink}>Remove</Text>
              </Pressable>
            </>
          ) : null}
        </View>
      </View>

      <HairlineDivider />

      {/* Profile Identity Rows */}
      <View style={styles.tableGroup}>
        <Pressable
          onPress={() => openTextFieldEditor('name')}
          style={({ pressed }) => [styles.fieldRow, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="Edit name"
        >
          <View style={styles.rowBody}>
            <Text style={styles.fieldLabel}>Name</Text>
            <Text style={name.trim() ? styles.fieldValue : styles.fieldPlaceholder}>
              {name.trim() || 'Add your name'}
            </Text>
          </View>
          <Feather name="chevron-right" size={18} color={Colors.textMuted} />
        </Pressable>

        <HairlineDivider insetHorizontal={16} />

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setActiveField('role');
          }}
          style={({ pressed }) => [styles.fieldRow, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="Select artist craft"
        >
          <View style={styles.rowBody}>
            <Text style={styles.fieldLabel}>Craft</Text>
            <Text style={styles.fieldValue}>{role || ARTIST_ROLES[0]}</Text>
          </View>
          <Feather name="chevron-right" size={18} color={Colors.textMuted} />
        </Pressable>

        <HairlineDivider insetHorizontal={16} />

        <Pressable
          onPress={() => openTextFieldEditor('bio')}
          style={({ pressed }) => [styles.fieldRow, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="Edit bio"
        >
          <View style={styles.rowBody}>
            <Text style={styles.fieldLabel}>Bio</Text>
            <Text
              style={bio.trim() ? styles.fieldValue : styles.fieldPlaceholder}
              numberOfLines={3}
            >
              {bio.trim() || 'Tell producers about your vocals, instruments, or vibe'}
            </Text>
          </View>
          <Feather name="chevron-right" size={18} color={Colors.textMuted} />
        </Pressable>
      </View>

      <HairlineDivider />

      {/* Contact Info Section */}
      <View style={styles.sectionHeaderWrap}>
        <Text style={styles.sectionTitle}>Contact info</Text>
      </View>

      <View style={styles.tableGroup}>
        <Pressable
          onPress={() => openTextFieldEditor('phone')}
          style={({ pressed }) => [styles.fieldRow, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="Edit phone number"
        >
          <View style={styles.rowBody}>
            <Text style={styles.fieldLabel}>Phone</Text>
            <Text style={phone.trim() ? styles.fieldValue : styles.fieldPlaceholder}>
              {phone.trim() || 'Add WhatsApp or phone'}
            </Text>
          </View>
          <Feather name="chevron-right" size={18} color={Colors.textMuted} />
        </Pressable>

        <HairlineDivider insetHorizontal={16} />

        <Pressable
          onPress={() => openTextFieldEditor('email')}
          style={({ pressed }) => [styles.fieldRow, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="Edit email address"
        >
          <View style={styles.rowBody}>
            <Text style={styles.fieldLabel}>Email</Text>
            <Text style={email.trim() ? styles.fieldValue : styles.fieldPlaceholder}>
              {email.trim() || 'Add email address'}
            </Text>
          </View>
          <Feather name="chevron-right" size={18} color={Colors.textMuted} />
        </Pressable>
      </View>

      <HairlineDivider />

      {/* Verification Help Link */}
      <Pressable
        onPress={() => {
          triggerSelectionHaptic();
          setProfileEditorOpen(false);
          openSupportCenter('Profile & Verification');
        }}
        style={({ pressed }) => [styles.helpRow, pressed && styles.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel="Account and verification support"
      >
        <Text style={styles.helpLinkText}>Personal & verification support</Text>
        <Feather name="chevron-right" size={18} color={Colors.textMuted} />
      </Pressable>
    </ScrollView>
  );

  const renderRolePicker = () => (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.roleListWrap}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.roleLead}>
        Choose your primary studio craft shown alongside your handle.
      </Text>
      {ARTIST_ROLES.map((item, idx) => {
        const selected = role === item;
        return (
          <React.Fragment key={item}>
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setRole(item);
                setActiveField(null);
              }}
              style={({ pressed }) => [styles.roleRow, pressed && styles.rowPressed]}
              accessibilityRole="button"
              accessibilityLabel={`Select craft ${item}`}
            >
              <Text style={[styles.roleRowText, selected && styles.roleRowTextActive]}>
                {item}
              </Text>
              {selected ? (
                <Feather name="check" size={20} color={Colors.accentBlue} />
              ) : null}
            </Pressable>
            {idx < ARTIST_ROLES.length - 1 ? <HairlineDivider insetHorizontal={16} /> : null}
          </React.Fragment>
        );
      })}
    </ScrollView>
  );

  const renderFieldSubEditor = (key: Exclude<EditFieldKey, 'role'>) => {
    const meta = FIELD_META[key];
    return (
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.subEditorBody}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.subLabel}>{meta.title}</Text>
        <View style={styles.subInputRow}>
          <TextInput
            value={fieldDraft}
            onChangeText={setFieldDraft}
            placeholder={meta.placeholder}
            placeholderTextColor={Colors.textMuted}
            style={[styles.subInput, WebInputReset, meta.multiline && styles.subInputMulti]}
            maxLength={meta.maxLength}
            multiline={Boolean(meta.multiline)}
            keyboardType={meta.keyboardType || 'default'}
            autoCapitalize={meta.autoCapitalize || 'sentences'}
            autoFocus
            returnKeyType={meta.multiline ? 'default' : 'done'}
            onSubmitEditing={meta.multiline ? undefined : commitFieldDraft}
            accessibilityLabel={`${meta.title} input`}
          />
          {fieldDraft.length > 0 && !meta.multiline ? (
            <Pressable
              onPress={() => setFieldDraft('')}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={`Clear ${meta.title}`}
            >
              <Feather name="x-circle" size={16} color={Colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
        <Text style={styles.subHelper}>
          {meta.helper}
          {meta.multiline ? `  (${fieldDraft.length}/${meta.maxLength})` : ''}
        </Text>
      </ScrollView>
    );
  };

  const headerTitle =
    activeField === 'role'
      ? 'Craft'
      : activeField
        ? FIELD_META[activeField].title
        : 'Edit profile';

  return (
    <Modal
      visible={isProfileEditorOpen}
      animationType="slide"
      transparent={false}
      statusBarTranslucent
      navigationBarTranslucent
      presentationStyle="fullScreen"
      onRequestClose={handleCloseOrBack}
    >
      <ModalSafeContainer style={styles.root}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Open Clean Instagram Top Header */}
          <View style={styles.header}>
            <Pressable
              onPress={handleCloseOrBack}
              style={styles.iconBtn}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={activeField ? 'Back to edit profile' : 'Close edit profile'}
            >
              <Feather
                name={activeField ? 'arrow-left' : 'x'}
                size={22}
                color={Colors.textPrimary}
              />
            </Pressable>

            <Text style={styles.headerTitle} numberOfLines={1}>
              {headerTitle}
            </Text>

            {activeField === 'role' ? (
              <View style={styles.iconBtn} />
            ) : (
              <Pressable
                onPress={activeField ? commitFieldDraft : handleSaveProfile}
                disabled={saving}
                style={styles.iconBtn}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={activeField ? 'Apply field edit' : 'Save profile changes'}
              >
                {saving ? (
                  <ActivityIndicator size="small" color={Colors.accentBlue} />
                ) : (
                  <Feather name="check" size={22} color={Colors.accentBlue} />
                )}
              </Pressable>
            )}
          </View>

          {activeField === 'role'
            ? renderRolePicker()
            : activeField
              ? renderFieldSubEditor(activeField)
              : renderOverview()}
        </KeyboardAvoidingView>
      </ModalSafeContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.sm,
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontFamily: Fonts.displaySemiBold,
    color: Colors.textPrimary,
    marginLeft: 4,
    letterSpacing: -0.2,
  },
  scrollBody: {
    paddingBottom: 60,
  },
  avatarBlock: {
    alignItems: 'center',
    paddingVertical: 24,
    gap: 12,
  },
  previewAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  avatarLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  editPictureLink: {
    fontSize: 14,
    fontFamily: Fonts.bodyMedium,
    color: Colors.accentBlue,
  },
  dotSep: {
    fontSize: 14,
    color: Colors.textMuted,
  },
  removePictureLink: {
    fontSize: 14,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textSecondary,
  },
  pressedFade: {
    opacity: 0.72,
  },
  tableGroup: {
    paddingVertical: 2,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 14,
    gap: 12,
  },
  rowPressed: {
    backgroundColor: Colors.surfacePressed,
  },
  rowBody: {
    flex: 1,
    gap: 3,
  },
  fieldLabel: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
  },
  fieldValue: {
    fontSize: 15,
    lineHeight: 21,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textPrimary,
  },
  fieldPlaceholder: {
    fontSize: 15,
    lineHeight: 21,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textMuted,
  },
  sectionHeaderWrap: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 18,
    paddingBottom: 6,
  },
  sectionTitle: {
    fontSize: 13,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textSecondary,
  },
  helpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 16,
  },
  helpLinkText: {
    fontSize: 14.5,
    fontFamily: Fonts.bodyMedium,
    color: Colors.accentBlue,
  },
  roleListWrap: {
    paddingBottom: 40,
  },
  roleLead: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
    paddingHorizontal: Spacing.lg,
    paddingTop: 14,
    paddingBottom: 10,
  },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 16,
  },
  roleRowText: {
    fontSize: 15.5,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textPrimary,
  },
  roleRowTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.accentBlue,
  },
  subEditorBody: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 20,
    gap: 10,
  },
  subLabel: {
    fontSize: 12,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textSecondary,
  },
  subInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderFocus,
    paddingBottom: 8,
    gap: 10,
  },
  subInput: {
    flex: 1,
    color: Colors.textPrimary,
    fontSize: 16,
    lineHeight: 22,
    fontFamily: Fonts.bodyRegular,
    paddingVertical: 4,
  },
  subInputMulti: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  subHelper: {
    fontSize: 12.5,
    lineHeight: 18,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
    marginTop: 4,
  },
});
