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
import { LinearGradient } from 'expo-linear-gradient';
import { APP_VERSION, ARTIST_ROLES, BrandAssets } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { checkServerHealth } from '../services/api';
import { Colors, DefaultServerConfig, Fonts, Radii, Spacing, WebInputReset } from '../theme';
import type { ServerMode } from '../types/raoprime';
import { triggerImpactHaptic, triggerSelectionHaptic } from '../utils/haptics';
import { getDisplayName } from '../utils/message-helpers';
import { AvatarBadge } from '../components/avatar-badge';
import { ThemedText } from '../components/themed-text';
import { VerifiedBadge } from '../components/verified-badge';

/**
 * YouTube-style Artist Account Hub featuring Gradient Channel Hero, 3-Stat Bar,
 * Quick Action Pills, Saved Soundstage Library Shelf, Clean Stage Identity Editor,
 * and Compact Sync & Studio Settings Rows.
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
      : tracks.slice(0, 3);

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
      showToast('Photo staged — tap Save profile');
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
    setPingResult(ok ? 'Online · Latency < 200ms' : 'Unreachable');
  };

  const currentServerModeLabel = (mode: ServerMode): string => {
    if (mode === 'local') return 'Local Dev';
    if (mode === 'custom') return 'Custom URL';
    return 'Render Live';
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
        {/* Flagship YouTube-Style Channel Header */}
        <LinearGradient
          colors={['#20253B', '#14151C']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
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
              <Text style={styles.roleText}>
                {role || 'Indie Artist'} · Studio Portal
              </Text>
              <Pressable
                onPress={async () => {
                  triggerSelectionHaptic();
                  await Clipboard.setStringAsync(`@${chatId}`);
                  showToast(`Copied @${chatId}`);
                }}
                style={styles.handlePill}
              >
                <Text style={styles.handlePillText} selectable>
                  @{chatId}
                </Text>
                <Ionicons name="copy-outline" size={11} color={Colors.textSecondary} />
              </Pressable>
            </View>
          </View>

          <View style={styles.statsBar}>
            <Pressable
              onPress={() => setActiveTab('demo')}
              style={styles.statCell}
            >
              <Text style={styles.statVal}>{submittedDemos.length}</Text>
              <Text style={styles.statLbl}>Submitted</Text>
            </Pressable>
            <View style={styles.statDivider} />
            <Pressable
              onPress={() => setFullPlayerOpen(true)}
              style={styles.statCell}
            >
              <Text style={styles.statVal}>{savedTrackIds.length}</Text>
              <Text style={styles.statLbl}>Saved Stems</Text>
            </Pressable>
            <View style={styles.statDivider} />
            <Pressable
              onPress={() => setActiveTab('chat')}
              style={styles.statCell}
            >
              <Text
                style={[
                  styles.statVal,
                  { color: wsStatus === 'connected' ? Colors.accentGreen : Colors.accentAmber },
                ]}
              >
                {wsStatus === 'connected' ? 'Live' : 'Sync'}
              </Text>
              <Text style={styles.statLbl}>Studio Room</Text>
            </Pressable>
          </View>
        </LinearGradient>

        {/* Horizontal YouTube Quick Action Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickActionRow}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Check for app updates"
            onPress={() => {
              triggerSelectionHaptic();
              checkAppUpdate(true);
            }}
            style={[
              styles.quickPill,
              isUpdateAvailable && { backgroundColor: Colors.accentBlueMuted, borderColor: 'rgba(62,166,255,0.45)' },
            ]}
          >
            {isCheckingUpdate ? (
              <ActivityIndicator size="small" color={Colors.accentBlue} />
            ) : (
              <Ionicons
                name="cloud-download-outline"
                size={15}
                color={isUpdateAvailable ? Colors.accentBlue : Colors.textPrimary}
              />
            )}
            <Text style={[styles.quickPillText, isUpdateAvailable && { color: Colors.accentBlue }]}>
              {isUpdateAvailable && updateInfo
                ? `Update v${updateInfo.latestVersion}`
                : `App v${APP_VERSION}`}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Copy Web and Mobile room link"
            onPress={copyWebChatLink}
            style={styles.quickPill}
          >
            <Ionicons name="link-outline" size={15} color={Colors.textPrimary} />
            <Text style={styles.quickPillText}>Copy Room Link</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              const url = `${serverState.resolvedUrl}/chat?chat=${encodeURIComponent(chatId)}`;
              Linking.openURL(url).catch(() => {});
            }}
            style={styles.quickPill}
          >
            <Ionicons name="open-outline" size={15} color={Colors.textPrimary} />
            <Text style={styles.quickPillText}>Web Portal</Text>
          </Pressable>

          <Pressable onPress={testEndpoint} style={styles.quickPill}>
            <Ionicons name="pulse-outline" size={15} color={Colors.accentGreen} />
            <Text style={styles.quickPillText}>{pingResult || 'Check Server'}</Text>
          </Pressable>
        </ScrollView>

        {/* Your Soundstage Library Shelf */}
        <View style={styles.shelfSection}>
          <View style={styles.shelfHeader}>
            <Text style={styles.shelfTitle}>
              {savedTrackIds.length > 0 ? 'Saved Stems' : 'Recent Soundstage'}
            </Text>
            <Pressable onPress={() => setFullPlayerOpen(true)}>
              <Text style={styles.shelfAction}>Open Mix Lab</Text>
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.shelfRow}
          >
            {savedTracks.map((t) => {
              const idx = tracks.findIndex((item) => item.slug === t.slug);
              const cover = BrandAssets.covers[t.slug] || BrandAssets.logo;
              return (
                <Pressable
                  key={t.slug}
                  onPress={() => {
                    if (idx >= 0) {
                      selectTrack(idx, true);
                      setFullPlayerOpen(true);
                    }
                  }}
                  style={styles.shelfCard}
                >
                  <Image source={cover} style={styles.shelfThumb} />
                  <Text style={styles.shelfTrackTitle} numberOfLines={1}>
                    {t.title}
                  </Text>
                  <Text style={styles.shelfTrackGenre} numberOfLines={1}>
                    {t.genre}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Clean Stage Identity Bar + Optional Contact Drawer */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.sectionEyebrow}>ARTIST IDENTITY</Text>
            <Pressable onPress={() => setShowMoreIdentity((v) => !v)}>
              <Text style={styles.toggleLink}>
                {showMoreIdentity ? 'Hide bio & contact' : 'Edit contact & bio'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Stage / Display Name</Text>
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

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.roleRow}
          >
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
          </ScrollView>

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

              <View style={styles.twoCol}>
                <View style={[styles.fieldGroup, { flex: 1 }]}>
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

                <View style={[styles.fieldGroup, { flex: 1 }]}>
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
              <Text style={styles.saveBtnText}>Save &amp; Sync Identity</Text>
            )}
          </Pressable>
        </View>

        {/* Clean Grouped Room & Studio Endpoint Settings List */}
        <View style={styles.settingsCard}>
          <Pressable
            onPress={() => setShowRoomTools((v) => !v)}
            style={styles.settingsRow}
          >
            <View style={styles.settingsIconBox}>
              <Ionicons name="sync-outline" size={18} color={Colors.accentBlue} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingsTitle}>Switch Room / Sync Session</Text>
              <Text style={styles.settingsSub}>Active handle: @{chatId}</Text>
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

              <Text style={[styles.label, { marginTop: 4 }]}>STUDIO ENDPOINT</Text>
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
              ) : (
                <Text style={styles.endpointHint}>
                  Connected: {serverState.resolvedUrl} (Local fallback {DefaultServerConfig.localUrl})
                </Text>
              )}
            </View>
          ) : null}

          <View style={styles.rowDivider} />

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              checkAppUpdate(true);
            }}
            style={styles.settingsRow}
          >
            <View style={[styles.settingsIconBox, { backgroundColor: Colors.accentGreenSoft }]}>
              <Ionicons name="shield-checkmark-outline" size={18} color={Colors.accentGreen} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingsTitle}>Raoprime Android Studio Build</Text>
              <Text style={styles.settingsSub}>
                v{APP_VERSION} · Affaque Ahmed Studio Portal
              </Text>
            </View>
            <Text style={styles.checkText}>Verify</Text>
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
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  heroCard: {
    borderRadius: Radii.xl,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    padding: Spacing.lg,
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
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  handlePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    marginTop: 2,
  },
  handlePillText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.28)',
    borderRadius: Radii.lg,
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
    color: Colors.textMuted,
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 26,
    backgroundColor: Colors.borderLight,
  },
  quickActionRow: {
    gap: 8,
  },
  quickPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: Radii.pill,
  },
  quickPillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  shelfSection: {
    gap: Spacing.sm,
  },
  shelfHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  shelfTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  shelfAction: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.accentBlue,
  },
  shelfRow: {
    gap: Spacing.sm,
  },
  shelfCard: {
    width: 118,
    gap: 5,
  },
  shelfThumb: {
    width: 118,
    height: 118,
    borderRadius: Radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
  },
  shelfTrackTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  shelfTrackGenre: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11,
    color: Colors.textMuted,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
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
    fontSize: 11.5,
    color: Colors.accentBlue,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  twoCol: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  input: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.md,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderSubtle,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    color: Colors.textPrimary,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14,
    ...WebInputReset,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 6,
  },
  roleChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  roleChipActive: {
    backgroundColor: Colors.accentWhite,
  },
  roleChipIdle: {
    backgroundColor: Colors.surfaceElevated,
  },
  roleChipText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  moreFieldsWrap: {
    gap: Spacing.md,
    paddingTop: 2,
  },
  saveBtn: {
    backgroundColor: Colors.accentWhite,
    borderRadius: Radii.pill,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.textInverse,
  },
  settingsCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderLight,
    overflow: 'hidden',
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
  },
  settingsIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.accentBlueMuted,
    alignItems: 'center',
    justifyContent: 'center',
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
  checkText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.accentBlue,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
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
  },
  endpointHint: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11,
    color: Colors.textMuted,
  },
});
