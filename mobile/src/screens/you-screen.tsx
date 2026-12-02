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
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import { ARTIST_ROLES } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { checkServerHealth } from '../services/api';
import { Colors, DefaultServerConfig, Fonts, Radii, Spacing } from '../theme';
import type { ServerMode } from '../types/raoprime';
import { triggerImpactHaptic, triggerSelectionHaptic } from '../utils/haptics';
import { getDisplayName } from '../utils/message-helpers';
import { AvatarBadge } from '../components/avatar-badge';
import { ThemedText } from '../components/themed-text';

export function YouScreen() {
  const {
    chatId,
    profile,
    saveProfile,
    switchRoom,
    serverState,
    switchServerMode,
    showToast,
  } = useApp();

  const [name, setName] = useState(profile.name ?? '');
  const [role, setRole] = useState(profile.role ?? ARTIST_ROLES[0]);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [phoneNumber, setPhoneNumber] = useState(profile.phoneNumber ?? '');
  const [email, setEmail] = useState(profile.email ?? '');
  const [pendingPhoto, setPendingPhoto] = useState<string | null | undefined>(undefined);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [roomInput, setRoomInput] = useState('');
  const [roomError, setRoomError] = useState<string | null>(null);
  const [customUrlInput, setCustomUrlInput] = useState(serverState.customUrl);
  const [healthText, setHealthText] = useState<string | null>(null);

  useEffect(() => {
    setName(profile.name ?? '');
    setRole(profile.role ?? ARTIST_ROLES[0]);
    setBio(profile.bio ?? '');
    setPhoneNumber(profile.phoneNumber ?? '');
    setEmail(profile.email ?? '');
    setPendingPhoto(undefined);
  }, [profile.chatId, profile.name, profile.role, profile.bio, profile.phoneNumber, profile.email]);

  const handlePickAvatar = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.55,
        base64: true,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      if (!asset.base64) {
        showToast('Could not read photo data.');
        return;
      }
      const mime = asset.mimeType ?? 'image/jpeg';
      const dataUrl = `data:${mime};base64,${asset.base64}`;
      setPendingPhoto(dataUrl);
      triggerSelectionHaptic();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to open photo library');
    }
  };

  const handleSaveProfile = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setSaveError(null);
    triggerImpactHaptic();

    const res = await saveProfile({
      name,
      role,
      bio,
      phoneNumber,
      email,
      photoUrl: pendingPhoto,
    });
    setIsSaving(false);
    if (!res.ok) {
      setSaveError(res.error ?? 'Profile update failed.');
    } else {
      setPendingPhoto(undefined);
    }
  };

  const handleSwitchRoom = async () => {
    setRoomError(null);
    const res = await switchRoom(roomInput);
    if (!res.ok) {
      setRoomError(res.error ?? 'Could not connect room');
    } else {
      setRoomInput('');
    }
  };

  const copyWebChatLink = async () => {
    const webUrl = `${DefaultServerConfig.productionUrl}/chat?chat=${encodeURIComponent(chatId)}`;
    await Clipboard.setStringAsync(webUrl);
    triggerSelectionHaptic();
    showToast('Copied Raoprime Web + App room link');
  };

  const handleServerSwitch = async (mode: ServerMode) => {
    triggerSelectionHaptic();
    await switchServerMode(mode, customUrlInput);
    setHealthText(null);
  };

  const runHealthPing = async () => {
    setHealthText('Checking...');
    try {
      const res = await checkServerHealth(serverState.resolvedUrl);
      setHealthText(`Connected (${res.status}) · uptime ${Math.round(res.uptime ?? 0)}s`);
    } catch (err) {
      setHealthText(err instanceof Error ? err.message : 'Offline');
    }
  };

  const previewProfile =
    pendingPhoto !== undefined ? { ...profile, photoUrl: pendingPhoto } : profile;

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
        {/* Top Artist Identity Banner */}
        <View style={styles.profileHeader}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change profile photo"
            onPress={handlePickAvatar}
            style={({ pressed }) => [styles.avatarHit, pressed && { opacity: 0.8 }]}
          >
            <AvatarBadge profile={previewProfile} size={64} />
            <View style={styles.cameraBadge}>
              <Ionicons name="camera" size={12} color={Colors.textInverse} />
            </View>
          </Pressable>

          <View style={{ flex: 1, gap: 2 }}>
            <ThemedText variant="sectionTitle" numberOfLines={1}>
              {getDisplayName(profile)}
            </ThemedText>
            <ThemedText variant="caption" selectable style={{ color: Colors.accentBlue }}>
              @{chatId} · {profile.role ?? 'Artist'}
            </ThemedText>
            {pendingPhoto !== undefined ? (
              <Pressable onPress={() => setPendingPhoto(null)}>
                <ThemedText variant="caption" style={{ color: Colors.accentRed, marginTop: 2 }}>
                  {pendingPhoto === null ? 'Photo will be cleared' : 'New photo ready · Tap Save'}
                </ThemedText>
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* Cross-Device Ecosystem Sync Card (Web <-> Mobile App) */}
        <View style={styles.groupBox}>
          <View style={styles.groupHeader}>
            <Ionicons name="sync-circle-outline" size={20} color={Colors.accentBlue} />
            <View style={{ flex: 1 }}>
              <ThemedText variant="cardTitle">Web &amp; Mobile Ecosystem Sync</ThemedText>
              <ThemedText variant="caption">
                Use your @room handle to continue the same producer chat between desktop Web and
                this mobile app.
              </ThemedText>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Copy Web and Mobile room link"
            onPress={copyWebChatLink}
            style={({ pressed }) => [
              styles.copyLinkBtn,
              pressed && { backgroundColor: Colors.surfaceHighest },
            ]}
          >
            <Ionicons name="link-outline" size={16} color={Colors.textPrimary} />
            <ThemedText variant="caption" numberOfLines={1} style={styles.copyLinkText}>
              {DefaultServerConfig.productionUrl.replace('https://', '')}/chat?chat={chatId}
            </ThemedText>
            <ThemedText variant="caption" style={{ color: Colors.accentBlue }}>
              Copy
            </ThemedText>
          </Pressable>

          <View style={styles.roomRow}>
            <TextInput
              value={roomInput}
              onChangeText={setRoomInput}
              placeholder="Paste @client_xxx or Web chat URL..."
              placeholderTextColor={Colors.textMuted}
              autoCapitalize="none"
              style={[styles.input, { flex: 1 }]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Switch synced room"
              onPress={handleSwitchRoom}
              style={({ pressed }) => [styles.connectRoomBtn, pressed && { opacity: 0.85 }]}
            >
              <ThemedText variant="caption" style={{ color: Colors.textInverse, fontFamily: Fonts.bodySemiBold }}>
                Connect
              </ThemedText>
            </Pressable>
          </View>
          {roomError ? (
            <ThemedText variant="caption" selectable style={{ color: Colors.accentRed }}>
              {roomError}
            </ThemedText>
          ) : null}
        </View>

        {/* Artist Profile Editor */}
        <View style={styles.groupBox}>
          <ThemedText variant="cardTitle">Artist Profile</ThemedText>

          {saveError ? (
            <ThemedText variant="caption" selectable style={{ color: Colors.accentRed }}>
              {saveError}
            </ThemedText>
          ) : null}

          <View style={styles.fieldGroup}>
            <ThemedText variant="caption">Display or artist name</ThemedText>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Kabir Verma"
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
              maxLength={80}
            />
          </View>

          <View style={styles.fieldGroup}>
            <ThemedText variant="caption">Role / Craft</ThemedText>
            <View style={styles.roleWrap}>
              {ARTIST_ROLES.map((item) => {
                const selected = role === item;
                return (
                  <Pressable
                    key={item}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setRole(item);
                    }}
                    style={[styles.roleChip, selected ? styles.roleChipActive : styles.roleChipIdle]}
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
            <ThemedText variant="caption">Bio / Sound focus</ThemedText>
            <TextInput
              value={bio}
              onChangeText={setBio}
              placeholder="Genre, instruments, or release goals..."
              placeholderTextColor={Colors.textMuted}
              style={[styles.input, { minHeight: 68, textAlignVertical: 'top' }]}
              multiline
              maxLength={260}
            />
          </View>

          <View style={styles.fieldGroup}>
            <ThemedText variant="caption">Phone / WhatsApp</ThemedText>
            <TextInput
              value={phoneNumber}
              onChangeText={setPhoneNumber}
              placeholder="+91 98XXXXXX10"
              placeholderTextColor={Colors.textMuted}
              keyboardType="phone-pad"
              style={styles.input}
              maxLength={40}
            />
          </View>

          <View style={styles.fieldGroup}>
            <ThemedText variant="caption">Email</ThemedText>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="artist@email.com"
              placeholderTextColor={Colors.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              style={styles.input}
              maxLength={120}
            />
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Save artist profile"
            accessibilityState={{ disabled: isSaving, busy: isSaving }}
            disabled={isSaving}
            onPress={handleSaveProfile}
            style={({ pressed }) => [
              styles.saveBtn,
              isSaving && { opacity: 0.55 },
              pressed && { opacity: 0.85 },
            ]}
          >
            {isSaving ? (
              <ActivityIndicator color={Colors.textInverse} />
            ) : (
              <ThemedText variant="cardTitle" style={{ color: Colors.textInverse }}>
                Save &amp; Sync Profile
              </ThemedText>
            )}
          </Pressable>
        </View>

        {/* Backend Endpoint Switcher (Production Render vs Localhost/LAN) */}
        <View style={styles.groupBox}>
          <View style={styles.serverHeader}>
            <ThemedText variant="cardTitle">Studio Server Target</ThemedText>
            <Pressable accessibilityRole="button" onPress={runHealthPing}>
              <ThemedText variant="caption" style={{ color: Colors.accentBlue }}>
                Test Connection
              </ThemedText>
            </Pressable>
          </View>

          <View style={styles.roleWrap}>
            {(
              [
                { key: 'production', label: 'Live (Render)' },
                { key: 'local', label: 'Localhost :4000' },
                { key: 'custom', label: 'Custom LAN URL' },
              ] as const
            ).map((opt) => {
              const selected = serverState.mode === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  accessibilityRole="button"
                  onPress={() => handleServerSwitch(opt.key)}
                  style={[styles.roleChip, selected ? styles.roleChipActive : styles.roleChipIdle]}
                >
                  <ThemedText
                    variant="caption"
                    style={{
                      color: selected ? Colors.textInverse : Colors.textPrimary,
                      fontFamily: selected ? Fonts.bodySemiBold : Fonts.bodyRegular,
                    }}
                  >
                    {opt.label}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>

          {serverState.mode === 'custom' ? (
            <View style={styles.roomRow}>
              <TextInput
                value={customUrlInput}
                onChangeText={setCustomUrlInput}
                placeholder="http://192.168.1.10:4000"
                placeholderTextColor={Colors.textMuted}
                autoCapitalize="none"
                style={[styles.input, { flex: 1 }]}
              />
              <Pressable
                accessibilityRole="button"
                onPress={() => switchServerMode('custom', customUrlInput)}
                style={styles.connectRoomBtn}
              >
                <ThemedText variant="caption" style={{ color: Colors.textInverse }}>
                  Apply
                </ThemedText>
              </Pressable>
            </View>
          ) : null}

          <ThemedText variant="caption" selectable>
            Active endpoint: {serverState.resolvedUrl}
            {healthText ? ` · ${healthText}` : ''}
          </ThemedText>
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
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  avatarHit: {
    position: 'relative',
  },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupBox: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    borderCurve: 'continuous',
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  copyLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  copyLinkText: {
    flex: 1,
    color: Colors.textPrimary,
  },
  roomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  connectRoomBtn: {
    backgroundColor: Colors.accentWhite,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    borderRadius: Radii.md,
  },
  fieldGroup: {
    gap: 5,
  },
  input: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.md,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14,
  },
  roleWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  roleChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.sm,
  },
  roleChipActive: {
    backgroundColor: Colors.accentWhite,
  },
  roleChipIdle: {
    backgroundColor: Colors.surfaceElevated,
  },
  saveBtn: {
    backgroundColor: Colors.accentWhite,
    borderRadius: Radii.pill,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xs,
  },
  serverHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
