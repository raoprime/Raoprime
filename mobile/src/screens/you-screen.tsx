import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import { APP_VERSION, ARTIST_ROLES } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { checkServerHealth } from '../services/api';
import { Colors, Fonts, Radii, Spacing, WebInputReset } from '../theme';
import type { ServerMode } from '../types/raoprime';
import { triggerImpactHaptic, triggerSelectionHaptic } from '../utils/haptics';
import { getDisplayName } from '../utils/message-helpers';
import { AvatarBadge } from '../components/avatar-badge';
import { ThemedText } from '../components/themed-text';
import { VerifiedBadge } from '../components/verified-badge';

/**
 * Plain, human-friendly Account & Preferences screen so every user immediately
 * understands how to save their profile, check submitted songs, update the APK,
 * and connect with the Web portal.
 */
export function YouScreen() {
  const {
    chatId,
    profile,
    serverState,
    switchServerMode,
    switchRoom,
    saveProfile,
    setActiveTab,
    updateInfo,
    isUpdateAvailable,
    isCheckingUpdate,
    checkAppUpdate,
    showToast,
  } = useApp();

  const { submittedDemos, savedTrackIds } = useArtistLibrary(chatId);

  const [name, setName] = useState(profile.name ?? '');
  const [role, setRole] = useState(profile.role ?? ARTIST_ROLES[0]);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [phoneNumber, setPhoneNumber] = useState(profile.phoneNumber ?? '');
  const [email, setEmail] = useState(profile.email ?? '');
  const [photoUrl, setPhotoUrl] = useState<string | null>(profile.photoUrl ?? null);
  const [isSaving, setIsSaving] = useState(false);

  const [showMoreIdentity, setShowMoreIdentity] = useState(false);
  const [showWebSync, setShowWebSync] = useState(false);
  const [roomInput, setRoomInput] = useState('');
  const [customServerInput, setCustomServerInput] = useState(serverState.customUrl);
  const [pingResult, setPingResult] = useState<string | null>(null);

  const syncedKeyRef = useRef<string>('');
  const hasDirtyEditsRef = useRef<boolean>(false);

  useEffect(() => {
    const serverKey = [
      profile.chatId,
      profile.name ?? '',
      profile.role ?? ARTIST_ROLES[0],
      profile.bio ?? '',
      profile.phoneNumber ?? '',
      profile.email ?? '',
      profile.photoUrl ?? '',
    ].join('|');
    const roomChanged = !syncedKeyRef.current.startsWith(`${profile.chatId}|`);
    if (!roomChanged && (syncedKeyRef.current === serverKey || hasDirtyEditsRef.current)) {
      syncedKeyRef.current = serverKey;
      return;
    }
    syncedKeyRef.current = serverKey;
    hasDirtyEditsRef.current = false;
    setName(profile.name ?? '');
    setRole(profile.role ?? ARTIST_ROLES[0]);
    setBio(profile.bio ?? '');
    setPhoneNumber(profile.phoneNumber ?? '');
    setEmail(profile.email ?? '');
    setPhotoUrl(profile.photoUrl ?? null);
  }, [profile]);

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
      hasDirtyEditsRef.current = true;
      if (asset.base64) {
        const mime = asset.mimeType || 'image/jpeg';
        setPhotoUrl(`data:${mime};base64,${asset.base64}`);
      } else {
        setPhotoUrl(asset.uri);
      }
      showToast('Photo staged — tap Save My Profile');
    } catch {
      showToast('Could not select photo');
    }
  };

  const handleSaveProfile = async () => {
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
    } else {
      hasDirtyEditsRef.current = false;
    }
  };

  const handleSwitchRoom = async () => {
    const res = await switchRoom(roomInput);
    if (!res.ok) showToast(res.error ?? 'Invalid room link');
    else setRoomInput('');
  };

  const copyWebChatLink = async () => {
    triggerSelectionHaptic();
    const url = `${serverState.resolvedUrl}/chat?chat=${encodeURIComponent(chatId)}`;
    await Clipboard.setStringAsync(url);
    showToast('Copied web chat link');
  };

  const testEndpoint = async () => {
    triggerSelectionHaptic();
    setPingResult('Checking...');
    try {
      await checkServerHealth(serverState.resolvedUrl);
      setPingResult('Online');
    } catch {
      setPingResult('Offline');
    }
  };

  const currentServerModeLabel = (mode: ServerMode): string => {
    if (mode === 'local') return 'Local';
    if (mode === 'custom') return 'Custom';
    return 'Live';
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Clean Account Header */}
        <View style={styles.profileTopSection}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change profile photo"
            onPress={handlePickAvatar}
            style={styles.avatarTap}
          >
            <AvatarBadge profile={{ ...profile, photoUrl }} size={68} />
            <View style={styles.camBadge}>
              <Ionicons name="camera" size={12} color={Colors.textInverse} />
            </View>
          </Pressable>

          <View style={{ flex: 1, gap: 3 }}>
            <View style={styles.nameRow}>
              <ThemedText variant="sectionTitle" numberOfLines={1} style={styles.heroName}>
                {getDisplayName({ ...profile, name })}
              </ThemedText>
              {profile.verified ? <VerifiedBadge size={16} color={Colors.accentBlue} /> : null}
            </View>
            <Text style={styles.roleText}>{role || 'Creator / Artist'}</Text>
            <Text style={styles.handleLine} selectable>
              Account ID: @{chatId}
            </Text>
          </View>
        </View>

        {/* Step 1: Your Profile Card */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>1. Your Profile</Text>
            <Pressable onPress={() => setShowMoreIdentity((v) => !v)}>
              <Text style={styles.toggleLink}>
                {showMoreIdentity ? 'Hide Phone & Bio' : 'Add Phone & Bio'}
              </Text>
            </Pressable>
          </View>
          <Text style={styles.cardSub}>
            Apna naam save karein taaki studio team aapko Chat aur Songs mein pehchan sake.
          </Text>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Your Name</Text>
            <TextInput
              value={name}
              onChangeText={(val) => {
                hasDirtyEditsRef.current = true;
                setName(val);
              }}
              placeholder="e.g. Kabir Verma"
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>What describes you best?</Text>
            <View style={styles.roleWrap}>
              {ARTIST_ROLES.map((r) => {
                const selected = role === r;
                return (
                  <Pressable
                    key={r}
                    onPress={() => {
                      triggerSelectionHaptic();
                      hasDirtyEditsRef.current = true;
                      setRole(r);
                    }}
                    style={[styles.roleChip, selected ? styles.roleChipActive : styles.roleChipIdle]}
                  >
                    <Text style={[styles.roleChipText, selected && { color: Colors.textInverse }]}>
                      {r}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {showMoreIdentity ? (
            <View style={styles.moreFieldsWrap}>
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>WhatsApp / Phone</Text>
                <TextInput
                  value={phoneNumber}
                  onChangeText={(val) => {
                    hasDirtyEditsRef.current = true;
                    setPhoneNumber(val);
                  }}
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
                  onChangeText={(val) => {
                    hasDirtyEditsRef.current = true;
                    setEmail(val);
                  }}
                  placeholder="artist@email.com"
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  style={styles.input}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>About You / Instruments</Text>
                <TextInput
                  value={bio}
                  onChangeText={(val) => {
                    hasDirtyEditsRef.current = true;
                    setBio(val);
                  }}
                  placeholder="Genre, instruments, or release goals..."
                  placeholderTextColor={Colors.textMuted}
                  multiline
                  style={[styles.input, { minHeight: 60 }]}
                />
              </View>
            </View>
          ) : null}

          <Pressable
            onPress={handleSaveProfile}
            disabled={isSaving}
            style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
            accessibilityLabel="Save artist profile"
            accessibilityState={{ disabled: isSaving, busy: isSaving }}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color={Colors.textInverse} />
            ) : (
              <Text style={styles.saveBtnText}>Save My Profile</Text>
            )}
          </Pressable>
        </View>

        {/* Step 2: My Songs & Activity */}
        <View style={styles.settingsCard}>
          <Pressable onPress={() => setActiveTab('demo')} style={styles.settingsRow}>
            <Ionicons name="cloud-upload-outline" size={20} color={Colors.accentBlue} />
            <View style={{ flex: 1 }}>
              <Text style={styles.settingsTitle}>
                My Submitted Songs ({submittedDemos.length})
              </Text>
              <Text style={styles.settingsSub}>Check or send new songs in Submit tab</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </Pressable>

          <View style={styles.rowDivider} />

          <Pressable onPress={() => setActiveTab('music')} style={styles.settingsRow}>
            <Ionicons name="musical-notes-outline" size={20} color={Colors.accentGreen} />
            <View style={{ flex: 1 }}>
              <Text style={styles.settingsTitle}>Saved Tracks ({savedTrackIds.length})</Text>
              <Text style={styles.settingsSub}>Listen &amp; mix stems in Music tab</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </Pressable>
        </View>

        {/* Step 3: App Updates & Website Sync */}
        <View style={styles.settingsCard}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Check for app updates"
            onPress={() => {
              triggerSelectionHaptic();
              checkAppUpdate(true);
            }}
            style={styles.settingsRow}
          >
            <Ionicons
              name="cloud-download-outline"
              size={20}
              color={isUpdateAvailable ? Colors.accentBlue : Colors.textPrimary}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.settingsTitle}>
                {isUpdateAvailable && updateInfo
                  ? `Update Available (v${updateInfo.latestVersion})`
                  : `App Updates (v${APP_VERSION})`}
              </Text>
              <Text style={styles.settingsSub}>Check &amp; install latest Android APK directly</Text>
            </View>
            {isCheckingUpdate ? (
              <ActivityIndicator size="small" color={Colors.accentBlue} />
            ) : (
              <Text style={styles.toggleLink}>Check</Text>
            )}
          </Pressable>

          <View style={styles.rowDivider} />

          <Pressable onPress={() => setShowWebSync((v) => !v)} style={styles.settingsRow}>
            <Ionicons name="desktop-outline" size={20} color={Colors.textSecondary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.settingsTitle}>Use Same Chat on Website</Text>
              <Text style={styles.settingsSub}>Sync phone chat with laptop or browser</Text>
            </View>
            <Ionicons
              name={showWebSync ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={Colors.textMuted}
            />
          </Pressable>

          {showWebSync ? (
            <View style={styles.roomToolsInner}>
              <View style={styles.syncActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Copy Web and Mobile room link"
                  onPress={copyWebChatLink}
                  style={styles.secondaryPill}
                >
                  <Ionicons name="copy-outline" size={14} color={Colors.textPrimary} />
                  <Text style={styles.secondaryPillText}>Copy Web Link</Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    const url = `${serverState.resolvedUrl}/chat?chat=${encodeURIComponent(chatId)}`;
                    Linking.openURL(url).catch(() => {});
                  }}
                  style={styles.secondaryPill}
                >
                  <Ionicons name="open-outline" size={14} color={Colors.textPrimary} />
                  <Text style={styles.secondaryPillText}>Open in Browser</Text>
                </Pressable>
              </View>

              <View style={styles.roomSwitchRow}>
                <TextInput
                  value={roomInput}
                  onChangeText={setRoomInput}
                  placeholder="Paste website @id to switch room..."
                  placeholderTextColor={Colors.textMuted}
                  autoCapitalize="none"
                  style={[styles.input, { flex: 1 }]}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Switch synced room"
                  onPress={handleSwitchRoom}
                  style={styles.switchBtn}
                >
                  <Text style={styles.switchBtnText}>Join</Text>
                </Pressable>
              </View>

              <View style={styles.serverRow}>
                {(['production', 'local', 'custom'] as ServerMode[]).map((mode) => {
                  const selected = serverState.mode === mode;
                  return (
                    <Pressable
                      key={mode}
                      onPress={() => {
                        triggerSelectionHaptic();
                        switchServerMode(mode, customServerInput);
                      }}
                      style={[
                        styles.modeChip,
                        selected ? styles.roleChipActive : styles.roleChipIdle,
                      ]}
                    >
                      <Text
                        style={[
                          styles.roleChipText,
                          selected && { color: Colors.textInverse },
                        ]}
                      >
                        {currentServerModeLabel(mode)}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable onPress={testEndpoint} style={styles.pingBtn}>
                  <Text style={styles.toggleLink}>{pingResult || 'Test'}</Text>
                </Pressable>
              </View>

              {serverState.mode === 'custom' ? (
                <View style={styles.roomSwitchRow}>
                  <TextInput
                    value={customServerInput}
                    onChangeText={setCustomServerInput}
                    placeholder="http://192.168.1.10:4000"
                    placeholderTextColor={Colors.textMuted}
                    autoCapitalize="none"
                    keyboardType="url"
                    style={[styles.input, { flex: 1 }]}
                  />
                  <Pressable
                    onPress={() => switchServerMode('custom', customServerInput)}
                    style={styles.switchBtn}
                  >
                    <Text style={styles.switchBtnText}>Use</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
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
    gap: Spacing.lg,
  },
  profileTopSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatarTap: {
    position: 'relative',
  },
  camBadge: {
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
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroName: {
    fontSize: 20,
    lineHeight: 24,
  },
  roleText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  handleLine: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textMuted,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  cardSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  toggleLink: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.accentBlue,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textPrimary,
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
  roleWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  roleChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  roleChipActive: {
    backgroundColor: Colors.accentWhite,
    borderColor: Colors.accentWhite,
  },
  roleChipIdle: {
    backgroundColor: Colors.surfaceElevated,
    borderColor: Colors.borderLight,
  },
  roleChipText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  moreFieldsWrap: {
    gap: Spacing.md,
  },
  saveBtn: {
    height: 46,
    backgroundColor: Colors.accentWhite,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textInverse,
  },
  settingsCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    overflow: 'hidden',
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 14,
  },
  settingsTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  settingsSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  rowDivider: {
    height: 1,
    backgroundColor: Colors.borderSubtle,
    marginHorizontal: Spacing.lg,
  },
  roomToolsInner: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  syncActions: {
    flexDirection: 'row',
    gap: 8,
  },
  secondaryPill: {
    flex: 1,
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderRadius: Radii.pill,
  },
  secondaryPillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  roomSwitchRow: {
    flexDirection: 'row',
    gap: 8,
  },
  switchBtn: {
    backgroundColor: Colors.accentWhite,
    borderRadius: Radii.md,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  switchBtnText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textInverse,
  },
  serverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modeChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  pingBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
});
