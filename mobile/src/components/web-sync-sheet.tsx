import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { APP_VERSION, APP_VERSION_CODE } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { fetchSupportDiagnostics } from '../services/api';
import { Colors, DefaultServerConfig, Fonts, HairlineWidth, Radii, Spacing, WebInputReset } from '../theme';
import type { ServerMode, SupportDiagnosticsPayload } from '../types/raoprime';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';
import { parseRoomCodeInput } from '../utils/message-helpers';
import { HairlineDivider, LiveStatusDot, ModalSafeContainer, TactilePressable } from './ui-primitives';

type SettingsPage = 'main' | 'room' | 'charter' | 'diagnostics';

const SPEED_OPTIONS = [0.85, 1, 1.25, 1.5] as const;

const SERVER_OPTIONS: Array<{
  mode: ServerMode;
  title: string;
  subtitle: string;
}> = [
  {
    mode: 'production',
    title: 'Raoprime Cloud',
    subtitle: DefaultServerConfig.productionUrl,
  },
  {
    mode: 'local',
    title: 'Local Studio Server',
    subtitle: Platform.OS === 'android' ? '10.0.2.2:4000' : DefaultServerConfig.localUrl,
  },
  {
    mode: 'custom',
    title: 'Custom Endpoint',
    subtitle: 'Set private LAN or tunnel URL',
  },
];

function SettingIconWell({
  icon,
  color = Colors.textPrimary,
  bg = Colors.surfaceElevated,
}: {
  icon: keyof typeof Feather.glyphMap;
  color?: string;
  bg?: string;
}) {
  return (
    <View style={[styles.iconWell, { backgroundColor: bg }]}>
      <Feather name={icon} size={16} color={color} />
    </View>
  );
}

/**
 * Flagship Grouped Studio Settings & Cross-Device Sync (`v5.0.0`):
 * Inline Playback Speed segmenter, clean Switch controls (haptic strictly on turn-on),
 * visible Cache usage breakdown + JSON export, transparent Diagnostics, and Room Sync.
 */
export function WebSyncSheet() {
  const {
    chatId,
    authUser,
    profile,
    serverState,
    isWebSyncOpen,
    setWebSyncOpen,
    setAuthSheetOpen,
    switchRoom,
    switchServerMode,
    isServerOnline,
    wsStatus,
    preferences,
    updatePreferences,
    cacheSummary,
    refreshCacheSummary,
    clearLocalCaches,
    isCheckingUpdate,
    updateInfo,
    isUpdateAvailable,
    checkAppUpdate,
    supportTickets,
    showToast,
  } = useApp();

  const { playbackRate, setPlaybackSpeed, resetMixer } = useAudioStudio();
  const { submittedDemos, savedTrackIds } = useArtistLibrary(chatId);

  const [subPage, setSubPage] = useState<SettingsPage>('main');
  const [roomInput, setRoomInput] = useState('');
  const [customUrlInput, setCustomUrlInput] = useState(serverState.customUrl);
  const [busy, setBusy] = useState(false);
  const [clearingCache, setClearingCache] = useState(false);
  const [confirmMixReset, setConfirmMixReset] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [diagInfo, setDiagInfo] = useState<{
    diagnostics: SupportDiagnosticsPayload;
    latencyMs: number;
  } | null>(null);

  useEffect(() => {
    if (isWebSyncOpen) {
      setSubPage('main');
      setRoomInput('');
      setCustomUrlInput(serverState.customUrl);
      setErrorMsg(null);
      setConfirmMixReset(false);
      refreshCacheSummary();
    }
  }, [isWebSyncOpen, refreshCacheSummary, serverState.customUrl]);

  useEffect(() => {
    if (subPage !== 'diagnostics' || !serverState.resolvedUrl) return;
    fetchSupportDiagnostics(serverState.resolvedUrl)
      .then((res) => setDiagInfo(res))
      .catch(() => setDiagInfo(null));
  }, [serverState.resolvedUrl, subPage]);

  const isLive = wsStatus === 'connected' || isServerOnline;
  const pageTitle =
    subPage === 'room'
      ? 'Room Handle & Sync'
      : subPage === 'charter'
        ? '100% Ownership Charter'
        : subPage === 'diagnostics'
          ? 'Server & Diagnostics'
          : 'Studio Settings';

  const handleCopyInvite = async () => {
    const url = `${serverState.resolvedUrl.replace(/\/+$/, '')}/chat?room=${encodeURIComponent(chatId)}`;
    await Clipboard.setStringAsync(url);
    triggerSelectionHaptic();
    showToast(`Copied invite for @${chatId}`);
  };

  const handleJoinRoom = async () => {
    const parsed = parseRoomCodeInput(roomInput);
    if (!parsed) {
      setErrorMsg('Paste a valid @handle or Web Chat invite link.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    const res = await switchRoom(parsed);
    setBusy(false);
    if (res.ok) {
      triggerSuccessHaptic();
      showToast(`Synced to room @${res.chatId}`);
      setSubPage('main');
    } else {
      setErrorMsg(res.error || 'Could not join room');
    }
  };

  const handleExportStudioJson = async () => {
    const snapshot = {
      appVersion: APP_VERSION,
      versionCode: APP_VERSION_CODE,
      exportedAt: new Date().toISOString(),
      chatId,
      username: authUser?.username ?? null,
      profile,
      preferences,
      savedTrackIds,
      submittedDemos,
      supportTicketsCount: supportTickets.length,
    };
    await Clipboard.setStringAsync(JSON.stringify(snapshot, null, 2));
    triggerSuccessHaptic();
    showToast('Studio backup JSON copied to clipboard');
  };

  const handleResetMixTap = () => {
    if (!confirmMixReset) {
      setConfirmMixReset(true);
      setTimeout(() => setConfirmMixReset(false), 3000);
      return;
    }
    setConfirmMixReset(false);
    resetMixer();
    triggerSuccessHaptic();
  };

  const renderMainSettings = () => (
    <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      {/* Group 1: Identity & Room */}
      <View style={styles.groupBlock}>
        <Text style={styles.groupHeading}>Account & Sync</Text>
        <View style={styles.groupCard}>
          <Pressable
            onPress={() => {
              setWebSyncOpen(false);
              setAuthSheetOpen(true);
            }}
            style={({ pressed }) => [styles.groupRow, pressed && styles.rowPressed]}
          >
            <SettingIconWell icon="shield" color={Colors.accentBlue} bg={Colors.accentBlueMuted} />
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>Studio Account</Text>
              <Text style={styles.rowSub} numberOfLines={1}>
                {authUser ? `@${authUser.username} · Password protected` : 'Sign in or register @username'}
              </Text>
            </View>
            <Feather name="chevron-right" size={16} color={Colors.textMuted} />
          </Pressable>

          <HairlineDivider insetHorizontal={58} />

          <Pressable
            onPress={() => setSubPage('room')}
            style={({ pressed }) => [styles.groupRow, pressed && styles.rowPressed]}
          >
            <SettingIconWell
              icon="refresh-cw"
              color={Colors.accentAmber}
              bg="rgba(251, 191, 36, 0.14)"
            />
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>Room Handle & Sync</Text>
              <Text style={styles.rowSub} numberOfLines={1}>
                Active room @{chatId} · {isLive ? 'Live' : 'Connecting'}
              </Text>
            </View>
            <LiveStatusDot active={isLive} color={isLive ? Colors.accentGreen : Colors.textMuted} size={6} />
            <Feather name="chevron-right" size={16} color={Colors.textMuted} style={{ marginLeft: 4 }} />
          </Pressable>
        </View>
      </View>

      {/* Group 2: Audio & Interaction */}
      <View style={styles.groupBlock}>
        <Text style={styles.groupHeading}>Audio & Touch</Text>
        <View style={styles.groupCard}>
          <View style={styles.speedBlock}>
            <View style={styles.speedHeader}>
              <SettingIconWell icon="sliders" color={Colors.accentGreen} bg={Colors.accentGreenSoft} />
              <View style={styles.rowTextCol}>
                <Text style={styles.rowTitle}>Mix Lab Playback Speed</Text>
                <Text style={styles.rowSub}>Applies across 4-stem practice players</Text>
              </View>
            </View>
            <View style={styles.speedSegmentRow}>
              {SPEED_OPTIONS.map((rate) => {
                const active = Math.abs(playbackRate - rate) < 0.01;
                return (
                  <Pressable
                    key={rate}
                    onPress={() => setPlaybackSpeed(rate)}
                    style={[styles.speedSegBtn, active && styles.speedSegBtnActive]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.speedSegText, active && styles.speedSegTextActive]}>
                      {rate}x
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <HairlineDivider />

          <View style={styles.groupRow}>
            <SettingIconWell icon="play-circle" color={Colors.textPrimary} />
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>Auto-play Next Stem</Text>
              <Text style={styles.rowSub}>Seamless studio queue rotation</Text>
            </View>
            <Switch
              value={preferences.autoPlayNextStem}
              onValueChange={(val) => {
                if (val) triggerSelectionHaptic();
                updatePreferences({ autoPlayNextStem: val });
              }}
              trackColor={{ false: Colors.surfaceHighest, true: Colors.accentGreenSoft }}
              thumbColor={preferences.autoPlayNextStem ? Colors.accentGreen : Colors.textMuted}
            />
          </View>

          <HairlineDivider insetHorizontal={58} />

          <View style={styles.groupRow}>
            <SettingIconWell icon="smartphone" color={Colors.accentBlue} bg={Colors.accentBlueMuted} />
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>Precision Haptics</Text>
              <Text style={styles.rowSub}>Tactile cues only on key gestures & saves</Text>
            </View>
            <Switch
              value={preferences.hapticsEnabled}
              onValueChange={(val) => {
                if (val) triggerSelectionHaptic();
                updatePreferences({ hapticsEnabled: val });
              }}
              trackColor={{ false: Colors.surfaceHighest, true: Colors.accentGreenSoft }}
              thumbColor={preferences.hapticsEnabled ? Colors.accentGreen : Colors.textMuted}
            />
          </View>

          <HairlineDivider insetHorizontal={58} />

          <Pressable
            onPress={handleResetMixTap}
            style={({ pressed }) => [styles.groupRow, pressed && styles.rowPressed]}
          >
            <SettingIconWell icon="rotate-ccw" color={Colors.accentRed} bg={Colors.accentRedSoft} />
            <View style={styles.rowTextCol}>
              <Text style={[styles.rowTitle, confirmMixReset && { color: Colors.accentRed }]}>
                {confirmMixReset ? 'Tap again to reset stems' : 'Reset Mix Lab Levels'}
              </Text>
              <Text style={styles.rowSub}>Restore all 4 stems to balanced defaults</Text>
            </View>
          </Pressable>
        </View>
      </View>

      {/* Group 3: Cache & Diagnostics */}
      <View style={styles.groupBlock}>
        <Text style={styles.groupHeading}>Storage & Network</Text>
        <View style={styles.groupCard}>
          <View style={styles.storageBox}>
            <View style={styles.storageStatsRow}>
              <View style={styles.statMini}>
                <Text style={styles.statMiniVal}>{cacheSummary.cachedVideosCount}</Text>
                <Text style={styles.statMiniLbl}>Videos</Text>
              </View>
              <View style={styles.statMini}>
                <Text style={styles.statMiniVal}>{cacheSummary.cachedMessagesCount}</Text>
                <Text style={styles.statMiniLbl}>Msgs</Text>
              </View>
              <View style={styles.statMini}>
                <Text style={styles.statMiniVal}>{cacheSummary.demosCount}</Text>
                <Text style={styles.statMiniLbl}>Demos</Text>
              </View>
              <View style={styles.statMini}>
                <Text style={styles.statMiniVal}>{cacheSummary.estimatedKb} KB</Text>
                <Text style={styles.statMiniLbl}>Cache</Text>
              </View>
            </View>

            <View style={styles.storageActionsRow}>
              <Pressable
                disabled={clearingCache}
                onPress={async () => {
                  setClearingCache(true);
                  await clearLocalCaches();
                  setClearingCache(false);
                }}
                style={({ pressed }) => [styles.pillBtn, pressed && styles.rowPressed]}
              >
                {clearingCache ? (
                  <ActivityIndicator size="small" color={Colors.textPrimary} />
                ) : (
                  <>
                    <Feather name="trash-2" size={13} color={Colors.textPrimary} />
                    <Text style={styles.pillBtnText}>Clear Cache</Text>
                  </>
                )}
              </Pressable>

              <Pressable
                onPress={handleExportStudioJson}
                style={({ pressed }) => [styles.pillBtn, pressed && styles.rowPressed]}
              >
                <Feather name="copy" size={13} color={Colors.accentBlue} />
                <Text style={[styles.pillBtnText, { color: Colors.accentBlue }]}>Export JSON</Text>
              </Pressable>
            </View>
          </View>

          <HairlineDivider />

          <Pressable
            onPress={() => setSubPage('diagnostics')}
            style={({ pressed }) => [styles.groupRow, pressed && styles.rowPressed]}
          >
            <SettingIconWell icon="server" color={Colors.textPrimary} />
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>Server & Diagnostics</Text>
              <Text style={styles.rowSub} numberOfLines={1}>
                {serverState.mode.toUpperCase()} · {serverState.resolvedUrl.replace(/^https?:\/\//, '')}
              </Text>
            </View>
            <Feather name="chevron-right" size={16} color={Colors.textMuted} />
          </Pressable>
        </View>
      </View>

      {/* Group 4: Charter & Version */}
      <View style={styles.groupBlock}>
        <Text style={styles.groupHeading}>About Raoprime</Text>
        <View style={styles.groupCard}>
          <Pressable
            onPress={() => setSubPage('charter')}
            style={({ pressed }) => [styles.groupRow, pressed && styles.rowPressed]}
          >
            <SettingIconWell icon="award" color={Colors.accentGreen} bg={Colors.accentGreenSoft} />
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>100% Ownership Charter</Text>
              <Text style={styles.rowSub}>Zero label cut · Non-profit studio house</Text>
            </View>
            <Feather name="chevron-right" size={16} color={Colors.textMuted} />
          </Pressable>

          <HairlineDivider insetHorizontal={58} />

          <Pressable
            onPress={() => checkAppUpdate(true)}
            style={({ pressed }) => [styles.groupRow, pressed && styles.rowPressed]}
          >
            <SettingIconWell icon="info" color={Colors.textSecondary} />
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>Check App Version</Text>
              <Text style={styles.rowSub}>
                v{APP_VERSION} (Build {APP_VERSION_CODE})
                {isUpdateAvailable ? ` · New v${updateInfo?.latestVersion}` : ''}
              </Text>
            </View>
            {isCheckingUpdate ? (
              <ActivityIndicator size="small" color={Colors.accentBlue} />
            ) : (
              <Feather name="refresh-cw" size={15} color={Colors.textMuted} />
            )}
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );

  const renderRoomSubPage = () => (
    <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
      <View style={styles.groupBlock}>
        <View style={styles.heroStatusCard}>
          <View style={styles.heroStatusTop}>
            <Text style={styles.fieldLabel}>CURRENT STUDIO ROOM</Text>
            <LiveStatusDot active={isLive} color={isLive ? Colors.accentGreen : Colors.textMuted} size={6} />
          </View>
          <Text style={styles.roomBigHandle}>@{chatId}</Text>
          <Text style={styles.subLead}>
            Messages, demos, and support tickets automatically mirror with your desktop browser session.
          </Text>

          <TactilePressable onPress={handleCopyInvite} style={styles.tonalBtn}>
            <Feather name="copy" size={14} color={Colors.textPrimary} />
            <Text style={styles.tonalBtnText}>Copy Web Sync Link</Text>
          </TactilePressable>
        </View>
      </View>

      <View style={styles.groupBlock}>
        <Text style={styles.groupHeading}>Join Another Room</Text>
        <View style={styles.groupCard}>
          <View style={styles.formInner}>
            <TextInput
              value={roomInput}
              onChangeText={(txt) => {
                setRoomInput(txt);
                setErrorMsg(null);
              }}
              placeholder="Paste @handle or raoprime.onrender.com/chat?room=..."
              placeholderTextColor={Colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              style={[styles.boxInput, WebInputReset]}
            />
            {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
            <TactilePressable onPress={handleJoinRoom} disabled={busy} style={styles.primarySolidBtn}>
              {busy ? (
                <ActivityIndicator size="small" color={Colors.textInverse} />
              ) : (
                <Text style={styles.primarySolidText}>Join & Sync Room</Text>
              )}
            </TactilePressable>
          </View>
        </View>
      </View>
    </ScrollView>
  );

  const renderCharterSubPage = () => (
    <ScrollView contentContainerStyle={styles.charterWrap}>
      <Text style={styles.charterTitle}>Zero Label Cut. 100% Ownership.</Text>
      <Text style={styles.charterBody}>
        Raoprime Studio House was built to keep independent vocalists, producers, lyricists, and
        instrumentalists completely free of predatory label splits or hidden distribution lock-ins.
      </Text>
      <Text style={styles.charterBody}>
        Every stem, demo upload, voice note, and master recording stays strictly yours. When you send
        tracks to our Producer Desk for complimentary feedback or mixing, you retain full master
        and publishing rights forever.
      </Text>
    </ScrollView>
  );

  const renderDiagnosticsSubPage = () => (
    <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
      <View style={styles.groupBlock}>
        <Text style={styles.groupHeading}>Live Connection Status</Text>
        <View style={styles.groupCard}>
          <View style={styles.groupRow}>
            <LiveStatusDot active={isLive} color={isLive ? Colors.accentGreen : Colors.accentRed} size={7} />
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>{isLive ? 'Server Operational' : 'Server Unreachable'}</Text>
              <Text style={styles.rowSub}>
                WebSocket: {wsStatus} · {diagInfo ? `Desk SLA ${diagInfo.diagnostics.responseSla} · ${diagInfo.latencyMs}ms` : serverState.resolvedUrl}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.groupBlock}>
        <Text style={styles.groupHeading}>Select Backend Endpoint</Text>
        <View style={styles.groupCard}>
          {SERVER_OPTIONS.map((opt, idx) => {
            const active = serverState.mode === opt.mode;
            return (
              <View key={opt.mode}>
                {idx > 0 ? <HairlineDivider /> : null}
                <Pressable
                  onPress={() => {
                    if (opt.mode === 'custom') {
                      switchServerMode('custom', customUrlInput.trim() || serverState.customUrl);
                    } else {
                      switchServerMode(opt.mode);
                    }
                  }}
                  style={({ pressed }) => [styles.groupRow, pressed && styles.rowPressed]}
                >
                  <View style={styles.rowTextCol}>
                    <Text style={[styles.rowTitle, active && { color: Colors.accentBlue }]}>
                      {opt.title}
                    </Text>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      {opt.mode === 'custom' ? customUrlInput || opt.subtitle : opt.subtitle}
                    </Text>
                  </View>
                  {active ? <Feather name="check" size={18} color={Colors.accentBlue} /> : null}
                </Pressable>
              </View>
            );
          })}
        </View>
      </View>

      {serverState.mode === 'custom' ? (
        <View style={styles.groupBlock}>
          <Text style={styles.groupHeading}>Custom Server URL</Text>
          <View style={styles.groupCard}>
            <View style={styles.formInner}>
              <TextInput
                value={customUrlInput}
                onChangeText={setCustomUrlInput}
                placeholder="http://192.168.1.50:4000"
                placeholderTextColor={Colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.boxInput, WebInputReset]}
              />
              <TactilePressable
                onPress={async () => {
                  const trimmed = customUrlInput.trim();
                  if (!trimmed.startsWith('http')) {
                    showToast('Enter http:// or https:// URL');
                    return;
                  }
                  await switchServerMode('custom', trimmed);
                  triggerSuccessHaptic();
                  showToast('Updated custom endpoint');
                }}
                style={styles.primarySolidBtn}
              >
                <Text style={styles.primarySolidText}>Save Custom Endpoint</Text>
              </TactilePressable>
            </View>
          </View>
        </View>
      ) : null}
    </ScrollView>
  );

  return (
    <Modal
      visible={isWebSyncOpen}
      animationType="slide"
      transparent={false}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => {
        if (subPage !== 'main') setSubPage('main');
        else setWebSyncOpen(false);
      }}
    >
      <ModalSafeContainer style={styles.screenRoot}>
        <View style={styles.header}>
          <Pressable
            onPress={() => {
              if (subPage !== 'main') setSubPage('main');
              else setWebSyncOpen(false);
            }}
            style={styles.backBtn}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={subPage !== 'main' ? 'Back to settings' : 'Close settings'}
          >
            <Feather
              name={subPage !== 'main' ? 'chevron-left' : 'x'}
              size={22}
              color={Colors.textPrimary}
            />
          </Pressable>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {pageTitle}
          </Text>
        </View>

        {subPage === 'main' ? renderMainSettings() : null}
        {subPage === 'room' ? renderRoomSubPage() : null}
        {subPage === 'charter' ? renderCharterSubPage() : null}
        {subPage === 'diagnostics' ? renderDiagnosticsSubPage() : null}
      </ModalSafeContainer>
    </Modal>
  );
}

export const StudioSettingsSheet = WebSyncSheet;

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
    gap: 4,
  },
  backBtn: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: 17.5,
    fontFamily: Fonts.displaySemiBold,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
  scrollContent: {
    paddingBottom: 60,
  },
  groupBlock: {
    paddingHorizontal: Spacing.lg,
    marginTop: 18,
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
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  rowPressed: {
    backgroundColor: Colors.surfacePressed,
  },
  iconWell: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTextCol: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 14.5,
    lineHeight: 19,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textPrimary,
  },
  rowSub: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
  },
  speedBlock: {
    padding: 14,
    gap: 12,
  },
  speedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  speedSegmentRow: {
    flexDirection: 'row',
    backgroundColor: Colors.background,
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    padding: 3,
    gap: 4,
  },
  speedSegBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  speedSegBtnActive: {
    backgroundColor: Colors.accentWhite,
  },
  speedSegText: {
    fontSize: 13,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textSecondary,
  },
  speedSegTextActive: {
    color: Colors.textInverse,
  },
  storageBox: {
    padding: 14,
    gap: 12,
  },
  storageStatsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statMini: {
    flex: 1,
    backgroundColor: Colors.background,
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    paddingVertical: 9,
    alignItems: 'center',
    gap: 2,
  },
  statMiniVal: {
    fontSize: 13.5,
    fontFamily: Fonts.displayBold,
    fontVariant: ['tabular-nums'],
    color: Colors.textPrimary,
  },
  statMiniLbl: {
    fontSize: 10.5,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textMuted,
  },
  storageActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pillBtn: {
    flex: 1,
    height: 36,
    borderRadius: Radii.md,
    backgroundColor: Colors.background,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pillBtnText: {
    fontSize: 12.5,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textPrimary,
  },
  heroStatusCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    padding: 16,
    gap: 8,
  },
  heroStatusTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    fontSize: 11,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textMuted,
    letterSpacing: 0.7,
  },
  roomBigHandle: {
    fontSize: 22,
    lineHeight: 28,
    fontFamily: Fonts.displayBold,
    color: Colors.textPrimary,
    letterSpacing: -0.35,
  },
  subLead: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
  },
  tonalBtn: {
    marginTop: 6,
    height: 40,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  tonalBtnText: {
    fontSize: 13.5,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textPrimary,
  },
  formInner: {
    padding: 14,
    gap: 10,
  },
  boxInput: {
    backgroundColor: Colors.background,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: Colors.textPrimary,
    fontSize: 14,
    fontFamily: Fonts.bodyRegular,
  },
  primarySolidBtn: {
    height: 42,
    borderRadius: Radii.md,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primarySolidText: {
    fontSize: 14,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textInverse,
  },
  errorText: {
    fontSize: 12.5,
    fontFamily: Fonts.bodyMedium,
    color: Colors.accentRed,
  },
  charterWrap: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: 24,
    gap: 16,
  },
  charterTitle: {
    fontSize: 21,
    fontFamily: Fonts.displayBold,
    color: Colors.textPrimary,
    letterSpacing: -0.35,
  },
  charterBody: {
    fontSize: 14.5,
    lineHeight: 23,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
  },
});
