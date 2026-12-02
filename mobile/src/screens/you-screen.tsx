import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { APP_VERSION, ARTIST_ROLES, BrandAssets } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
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
 * Clean, zero-cutoff Artist Profile & Studio Settings Hub with wrapped pills,
 * equal-width action row, vertical library rows, and safe typing protection.
 */
export function YouScreen() {
  const {
    chatId,
    profile,
    wsStatus,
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

  const { tracks, selectTrack, setFullPlayerOpen } = useAudioStudio();
  const { submittedDemos, savedTrackIds } = useArtistLibrary(chatId);

  const [name, setName] = useState(profile.name ?? '');
  const [role, setRole] = useState(profile.role ?? ARTIST_ROLES[0]);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [phoneNumber, setPhoneNumber] = useState(profile.phoneNumber ?? '');
  const [email, setEmail] = useState(profile.email ?? '');
  const [photoUrl, setPhotoUrl] = useState<string | null>(profile.photoUrl ?? null);
  const [isSaving, setIsSaving] = useState(false);

  const [showMoreIdentity, setShowMoreIdentity] = useState(false);
  const [showRoomTools, setShowRoomTools] = useState(false);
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

  const savedTracks =
    savedTrackIds.length > 0
      ? tracks.filter((t) => savedTrackIds.includes(t.slug))
      : tracks.slice(0, 2);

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
      showToast('Photo ready — tap Save Profile');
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
    showToast('Copied studio sync link');
  };

  const testEndpoint = async () => {
    triggerSelectionHaptic();
    setPingResult('Checking...');
    const ok = await checkServerHealth(serverState.resolvedUrl);
    setPingResult(ok ? 'Online' : 'Offline');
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
        {/* Clean Uncluttered Profile Header directly on Canvas */}
        <View style={styles.profileTopSection}>
          <View style={styles.identityRow}>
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
              <Text style={styles.roleText}>{role || 'Indie Artist'}</Text>
              <Text style={styles.handleLine} selectable>
                @{chatId}
              </Text>
            </View>
          </View>

          <View style={styles.statsBar}>
            <Pressable onPress={() => setActiveTab('demo')} style={styles.statCell}>
              <Text style={styles.statVal}>{submittedDemos.length}</Text>
              <Text style={styles.statLbl}>Submitted</Text>
            </Pressable>
            <View style={styles.statDivider} />
            <Pressable onPress={() => setActiveTab('music')} style={styles.statCell}>
              <Text style={styles.statVal}>{savedTrackIds.length}</Text>
              <Text style={styles.statLbl}>Saved</Text>
            </Pressable>
            <View style={styles.statDivider} />
            <Pressable onPress={() => setActiveTab('chat')} style={styles.statCell}>
              <Text
                style={[
                  styles.statVal,
                  { color: wsStatus === 'connected' ? Colors.accentGreen : Colors.accentAmber },
                ]}
              >
                {wsStatus === 'connected' ? 'Live' : 'Sync'}
              </Text>
              <Text style={styles.statLbl}>Room Status</Text>
            </Pressable>
          </View>

          {/* Two Balanced Equal-Width Buttons (zero clipping) */}
          <View style={styles.actionBtnRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Copy Web and Mobile room link"
              onPress={copyWebChatLink}
              style={({ pressed }) => [styles.actionBtn, pressed && { opacity: 0.85 }]}
            >
              <Ionicons name="link-outline" size={16} color={Colors.textPrimary} />
              <Text style={styles.actionBtnText} numberOfLines={1}>
                Copy Room Link
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Check for app updates"
              onPress={() => {
                triggerSelectionHaptic();
                checkAppUpdate(true);
              }}
              style={({ pressed }) => [
                styles.actionBtn,
                isUpdateAvailable && styles.actionBtnBlue,
                pressed && { opacity: 0.85 },
              ]}
            >
              {isCheckingUpdate ? (
                <ActivityIndicator size="small" color={Colors.accentBlue} />
              ) : (
                <Ionicons
                  name="cloud-download-outline"
                  size={16}
                  color={isUpdateAvailable ? Colors.accentBlue : Colors.textPrimary}
                />
              )}
              <Text
                style={[styles.actionBtnText, isUpdateAvailable && { color: Colors.accentBlue }]}
                numberOfLines={1}
              >
                {isUpdateAvailable && updateInfo
                  ? `Update v${updateInfo.latestVersion}`
                  : `App v${APP_VERSION}`}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Clean Identity Editor Card */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.sectionEyebrow}>ARTIST IDENTITY</Text>
            <Pressable onPress={() => setShowMoreIdentity((v) => !v)}>
              <Text style={styles.toggleLink}>
                {showMoreIdentity ? 'Hide details' : 'Edit contact & bio'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Stage Name</Text>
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

          {/* Clean Wrapped Role Pills (zero right-edge clipping) */}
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

          {showMoreIdentity ? (
            <View style={styles.moreFieldsWrap}>
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Bio &amp; Sound</Text>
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
              <Text style={styles.saveBtnText}>Save Profile</Text>
            )}
          </Pressable>
        </View>

        {/* Clean Vertical Saved Tracks List (zero truncated horizontal cards) */}
        <View style={styles.settingsCard}>
          <View style={styles.shelfHeaderRow}>
            <Text style={styles.sectionEyebrow}>
              {savedTrackIds.length > 0 ? 'SAVED STEMS' : 'STUDIO PICKS'}
            </Text>
            <Pressable onPress={() => setActiveTab('music')}>
              <Text style={styles.toggleLink}>See all</Text>
            </Pressable>
          </View>

          {savedTracks.map((t, idx) => {
            const trackIdx = tracks.findIndex((item) => item.slug === t.slug);
            const cover = BrandAssets.covers[t.slug] || BrandAssets.logo;
            return (
              <View key={t.slug}>
                <Pressable
                  onPress={() => {
                    if (trackIdx >= 0) {
                      selectTrack(trackIdx, true);
                      setFullPlayerOpen(true);
                    }
                  }}
                  style={styles.savedRow}
                >
                  <Image source={cover} style={styles.savedThumb} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.settingsTitle} numberOfLines={1}>
                      {t.title}
                    </Text>
                    <Text style={styles.settingsSub} numberOfLines={1}>
                      {t.genre}
                    </Text>
                  </View>
                  <Ionicons name="play-circle-outline" size={20} color={Colors.textSecondary} />
                </Pressable>
                {idx < savedTracks.length - 1 ? <View style={styles.rowDivider} /> : null}
              </View>
            );
          })}
        </View>

        {/* Clean Grouped Room & Studio Settings */}
        <View style={styles.settingsCard}>
          <Pressable onPress={() => setShowRoomTools((v) => !v)} style={styles.settingsRow}>
            <Ionicons name="sync-outline" size={19} color={Colors.accentBlue} />
            <View style={{ flex: 1 }}>
              <Text style={styles.settingsTitle}>Switch Room / Server</Text>
              <Text style={styles.settingsSub}>@{chatId}</Text>
            </View>
            <Ionicons
              name={showRoomTools ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={Colors.textMuted}
            />
          </Pressable>

          {showRoomTools ? (
            <View style={styles.roomToolsInner}>
              <View style={styles.roomSwitchRow}>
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
                  style={styles.switchBtn}
                >
                  <Text style={styles.switchBtnText}>Join</Text>
                </Pressable>
              </View>

              <View style={styles.modeGrid}>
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

          <View style={styles.rowDivider} />

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              const url = `${serverState.resolvedUrl}/chat?chat=${encodeURIComponent(chatId)}`;
              Linking.openURL(url).catch(() => {});
            }}
            style={styles.settingsRow}
          >
            <Ionicons name="open-outline" size={19} color={Colors.textSecondary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.settingsTitle}>Open Web Portal</Text>
              <Text style={styles.settingsSub} numberOfLines={1}>
                {serverState.resolvedUrl.replace(/^https?:\/\//, '')}
              </Text>
            </View>
            <Pressable onPress={testEndpoint}>
              <Text style={styles.toggleLink}>{pingResult || 'Ping'}</Text>
            </Pressable>
          </Pressable>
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
    gap: Spacing.md,
  },
  identityRow: {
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
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Colors.borderSubtle,
    paddingVertical: 10,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statVal: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  statLbl: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: Colors.borderSubtle,
  },
  actionBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderRadius: Radii.pill,
  },
  actionBtnBlue: {
    borderColor: Colors.accentBlue,
    backgroundColor: Colors.accentBlueMuted,
  },
  actionBtnText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textPrimary,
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
  sectionEyebrow: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10.5,
    letterSpacing: 1,
    color: Colors.textMuted,
  },
  toggleLink: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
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
  shelfHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: 6,
  },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
  },
  savedThumb: {
    width: 42,
    height: 42,
    borderRadius: 8,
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
  roomSwitchRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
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
  modeGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  modeChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
});
