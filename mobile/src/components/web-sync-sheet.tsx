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
import { Colors, DefaultServerConfig, Fonts, Radii, Spacing, WebInputReset } from '../theme';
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
  bg = 'rgba(255,255,255,0.06)',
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
 * Flagship Borderless Studio Settings (`v5.8.0`):
 * Spotify / Apple Settings-grade open obsidian list — zero outer card boxes,
 * clean circular tonal icon wells, inline speed pills, and sleek sub-pages.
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
          : 'Settings';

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
      {/* Section 1: Account & Sync */}
      <View style={styles.sectionBlock}>
        <Text style={styles.sectionHeading}>ACCOUNT &amp; SYNC</Text>
        <Pressable
          onPress={() => {
            setWebSyncOpen(false);
            setAuthSheetOpen(true);
          }}
          style={({ pressed }) => [styles.settingRow, pressed && styles.rowPressed]}
        >
          <SettingIconWell icon="shield" color="#F3D6DC" bg="rgba(225, 29, 72, 0.18)" />
          <View style={styles.rowTextCol}>
            <Text style={styles.rowTitle}>Studio Account</Text>
            <Text style={styles.rowSub} numberOfLines={1}>
              {authUser ? `@${authUser.username} · Password protected` : 'Sign in or claim @username'}
            </Text>
          </View>
          <Feather name="chevron-right" size={17} color={Colors.textMuted} />
        </Pressable>

        <Pressable
          onPress={() => setSubPage('room')}
          style={({ pressed }) => [styles.settingRow, pressed && styles.rowPressed]}
        >
          <SettingIconWell icon="refresh-cw" color={Colors.accentAmber} bg="rgba(251, 191, 36, 0.14)" />
          <View style={styles.rowTextCol}>
            <Text style={styles.rowTitle}>Room Handle &amp; Sync</Text>
            <Text style={styles.rowSub} numberOfLines={1}>
              @{chatId} · {isLive ? 'Synced live' : 'Connecting'}
            </Text>
          </View>
          <LiveStatusDot active={isLive} color={isLive ? Colors.accentGreen : Colors.textMuted} size={6} />
          <Feather name="chevron-right" size={17} color={Colors.textMuted} style={{ marginLeft: 4 }} />
        </Pressable>
      </View>

      <HairlineDivider insetHorizontal={Spacing.lg} />

      {/* Section 2: Playback & Touch */}
      <View style={styles.sectionBlock}>
        <Text style={styles.sectionHeading}>PLAYBACK &amp; TOUCH</Text>

        <View style={styles.speedBlock}>
          <View style={styles.speedHeader}>
            <SettingIconWell icon="sliders" color={Colors.accentGreen} bg={Colors.accentGreenSoft} />
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>Playback Speed</Text>
              <Text style={styles.rowSub}>Applies across songs &amp; studio mixes</Text>
            </View>
          </View>
          <View style={styles.speedPillRow}>
            {SPEED_OPTIONS.map((rate) => {
              const active = Math.abs(playbackRate - rate) < 0.01;
              return (
                <Pressable
                  key={rate}
                  onPress={() => setPlaybackSpeed(rate)}
                  style={[styles.speedPill, active && styles.speedPillActive]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.speedPillText, active && styles.speedPillTextActive]}>
                    {rate}x
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.settingRow}>
          <SettingIconWell icon="play-circle" color={Colors.textPrimary} />
          <View style={styles.rowTextCol}>
            <Text style={styles.rowTitle}>Auto-play Next Song</Text>
            <Text style={styles.rowSub}>Continuous queue playback</Text>
          </View>
          <Switch
            value={preferences.autoPlayNextStem}
            onValueChange={(val) => {
              if (val) triggerSelectionHaptic();
              updatePreferences({ autoPlayNextStem: val });
            }}
            trackColor={{ false: Colors.surfaceHighest, true: 'rgba(225, 29, 72, 0.42)' }}
            thumbColor={preferences.autoPlayNextStem ? '#F3D6DC' : Colors.textMuted}
          />
        </View>

        <View style={styles.settingRow}>
          <SettingIconWell icon="smartphone" color={Colors.accentBlue} bg={Colors.accentBlueMuted} />
          <View style={styles.rowTextCol}>
            <Text style={styles.rowTitle}>Precision Haptics</Text>
            <Text style={styles.rowSub}>Subtle feedback on tab switches &amp; saves</Text>
          </View>
          <Switch
            value={preferences.hapticsEnabled}
            onValueChange={(val) => {
              if (val) triggerSelectionHaptic();
              updatePreferences({ hapticsEnabled: val });
            }}
            trackColor={{ false: Colors.surfaceHighest, true: 'rgba(225, 29, 72, 0.42)' }}
            thumbColor={preferences.hapticsEnabled ? '#F3D6DC' : Colors.textMuted}
          />
        </View>

        <Pressable
          onPress={handleResetMixTap}
          style={({ pressed }) => [styles.settingRow, pressed && styles.rowPressed]}
        >
          <SettingIconWell icon="rotate-ccw" color={Colors.accentRed} bg={Colors.accentRedSoft} />
          <View style={styles.rowTextCol}>
            <Text style={[styles.rowTitle, confirmMixReset && { color: Colors.accentRed }]}>
              {confirmMixReset ? 'Tap again to confirm reset' : 'Reset Mixer Levels'}
            </Text>
            <Text style={styles.rowSub}>Restore vocals, keys &amp; beat sliders</Text>
          </View>
        </Pressable>
      </View>

      <HairlineDivider insetHorizontal={Spacing.lg} />

      {/* Section 3: Storage & Network */}
      <View style={styles.sectionBlock}>
        <Text style={styles.sectionHeading}>STORAGE &amp; NETWORK</Text>

        <View style={styles.storageBlock}>
          <View style={styles.settingRowCompact}>
            <SettingIconWell icon="hard-drive" color={Colors.textPrimary} />
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>Local App Storage</Text>
              <Text style={styles.rowSub}>
                {cacheSummary.estimatedKb} KB cached · {cacheSummary.cachedVideosCount} videos ·{' '}
                {cacheSummary.cachedMessagesCount} msgs
              </Text>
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
              style={({ pressed }) => [styles.tonalActionChip, pressed && { opacity: 0.72 }]}
            >
              {clearingCache ? (
                <ActivityIndicator size="small" color={Colors.textPrimary} />
              ) : (
                <>
                  <Feather name="trash-2" size={13} color={Colors.textPrimary} />
                  <Text style={styles.tonalActionText}>Clear cache</Text>
                </>
              )}
            </Pressable>

            <Pressable
              onPress={handleExportStudioJson}
              style={({ pressed }) => [styles.tonalActionChip, pressed && { opacity: 0.72 }]}
            >
              <Feather name="copy" size={13} color="#F3D6DC" />
              <Text style={[styles.tonalActionText, { color: '#F3D6DC' }]}>Export JSON</Text>
            </Pressable>
          </View>
        </View>

        <Pressable
          onPress={() => setSubPage('diagnostics')}
          style={({ pressed }) => [styles.settingRow, pressed && styles.rowPressed]}
        >
          <SettingIconWell icon="server" color={Colors.textPrimary} />
          <View style={styles.rowTextCol}>
            <Text style={styles.rowTitle}>Server &amp; Diagnostics</Text>
            <Text style={styles.rowSub} numberOfLines={1}>
              {serverState.mode.toUpperCase()} · {serverState.resolvedUrl.replace(/^https?:\/\//, '')}
            </Text>
          </View>
          <Feather name="chevron-right" size={17} color={Colors.textMuted} />
        </Pressable>
      </View>

      <HairlineDivider insetHorizontal={Spacing.lg} />

      {/* Section 4: About */}
      <View style={styles.sectionBlock}>
        <Text style={styles.sectionHeading}>ABOUT RAOPRIME</Text>
        <Pressable
          onPress={() => setSubPage('charter')}
          style={({ pressed }) => [styles.settingRow, pressed && styles.rowPressed]}
        >
          <SettingIconWell icon="award" color={Colors.accentGreen} bg={Colors.accentGreenSoft} />
          <View style={styles.rowTextCol}>
            <Text style={styles.rowTitle}>100% Ownership Charter</Text>
            <Text style={styles.rowSub}>Zero label cut · Non-profit studio house</Text>
          </View>
          <Feather name="chevron-right" size={17} color={Colors.textMuted} />
        </Pressable>

        <Pressable
          onPress={() => checkAppUpdate(true)}
          style={({ pressed }) => [styles.settingRow, pressed && styles.rowPressed]}
        >
          <SettingIconWell icon="info" color={Colors.textSecondary} />
          <View style={styles.rowTextCol}>
            <Text style={styles.rowTitle}>App Version</Text>
            <Text style={styles.rowSub}>
              v{APP_VERSION} (Build {APP_VERSION_CODE})
              {isUpdateAvailable ? ` · New v${updateInfo?.latestVersion}` : ''}
            </Text>
          </View>
          {isCheckingUpdate ? (
            <ActivityIndicator size="small" color="#F3D6DC" />
          ) : (
            <Feather name="refresh-cw" size={15} color={Colors.textMuted} />
          )}
        </Pressable>
      </View>
    </ScrollView>
  );

  const renderRoomSubPage = () => (
    <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
      <View style={styles.subPageSection}>
        <View style={styles.heroTonalBox}>
          <View style={styles.heroStatusTop}>
            <Text style={styles.sectionHeading}>CURRENT STUDIO ROOM</Text>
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

      <View style={styles.subPageSection}>
        <Text style={styles.sectionHeading}>JOIN ANOTHER ROOM</Text>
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
            <ActivityIndicator size="small" color="#140A0D" />
          ) : (
            <Text style={styles.primarySolidText}>Join &amp; Sync Room</Text>
          )}
        </TactilePressable>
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
      <View style={styles.subPageSection}>
        <Text style={styles.sectionHeading}>CONNECTION STATUS</Text>
        <View style={styles.heroTonalBox}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <LiveStatusDot active={isLive} color={isLive ? Colors.accentGreen : Colors.accentRed} size={7} />
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>{isLive ? 'Server Operational' : 'Server Unreachable'}</Text>
              <Text style={styles.rowSub}>
                WebSocket: {wsStatus} · {diagInfo ? `${diagInfo.latencyMs}ms` : serverState.resolvedUrl}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.subPageSection}>
        <Text style={styles.sectionHeading}>BACKEND ENDPOINT</Text>
        {SERVER_OPTIONS.map((opt) => {
          const active = serverState.mode === opt.mode;
          return (
            <Pressable
              key={opt.mode}
              onPress={() => {
                if (opt.mode === 'custom') {
                  switchServerMode('custom', customUrlInput.trim() || serverState.customUrl);
                } else {
                  switchServerMode(opt.mode);
                }
              }}
              style={({ pressed }) => [styles.settingRowCompact, pressed && styles.rowPressed]}
            >
              <View style={styles.rowTextCol}>
                <Text style={[styles.rowTitle, active && { color: '#F3D6DC' }]}>{opt.title}</Text>
                <Text style={styles.rowSub} numberOfLines={1}>
                  {opt.mode === 'custom' ? customUrlInput || opt.subtitle : opt.subtitle}
                </Text>
              </View>
              {active ? <Feather name="check" size={18} color="#F3D6DC" /> : null}
            </Pressable>
          );
        })}
      </View>

      {serverState.mode === 'custom' ? (
        <View style={styles.subPageSection}>
          <Text style={styles.sectionHeading}>CUSTOM SERVER URL</Text>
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
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    gap: 8,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontFamily: Fonts.displayBold,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  scrollContent: {
    paddingBottom: 60,
  },
  sectionBlock: {
    paddingTop: 18,
    paddingBottom: 10,
  },
  sectionHeading: {
    fontSize: 11,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textMuted,
    letterSpacing: 0.9,
    paddingHorizontal: Spacing.lg,
    marginBottom: 8,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
    gap: 13,
  },
  settingRowCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 13,
  },
  rowPressed: {
    backgroundColor: Colors.surfacePressed,
  },
  iconWell: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTextCol: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textPrimary,
  },
  rowSub: {
    fontSize: 12.5,
    lineHeight: 17,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
  },
  speedBlock: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    gap: 12,
  },
  speedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  speedPillRow: {
    flexDirection: 'row',
    gap: 8,
    paddingLeft: 49,
  },
  speedPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
  },
  speedPillActive: {
    backgroundColor: '#F3D6DC',
  },
  speedPillText: {
    fontSize: 13,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textSecondary,
  },
  speedPillTextActive: {
    color: '#140A0D',
  },
  storageBlock: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: 6,
    gap: 10,
  },
  storageActionsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingLeft: 49,
  },
  tonalActionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  tonalActionText: {
    fontSize: 12.5,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textPrimary,
  },
  subPageSection: {
    paddingHorizontal: Spacing.lg,
    marginTop: 18,
    gap: 12,
  },
  heroTonalBox: {
    backgroundColor: 'rgba(255,255,255,0.045)',
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  heroStatusTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  roomBigHandle: {
    fontSize: 22,
    fontFamily: Fonts.displayBold,
    color: Colors.textPrimary,
    letterSpacing: -0.4,
  },
  subLead: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
  },
  tonalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: Radii.pill,
    paddingVertical: 11,
    marginTop: 4,
  },
  tonalBtnText: {
    fontSize: 13.5,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textPrimary,
  },
  boxInput: {
    backgroundColor: 'rgba(255,255,255,0.055)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14.5,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textPrimary,
  },
  errorText: {
    fontSize: 12.5,
    fontFamily: Fonts.bodyMedium,
    color: Colors.accentRed,
  },
  primarySolidBtn: {
    backgroundColor: '#F3D6DC',
    borderRadius: Radii.pill,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primarySolidText: {
    fontSize: 14.5,
    fontFamily: Fonts.bodySemiBold,
    color: '#140A0D',
  },
  charterWrap: {
    padding: Spacing.xl,
    gap: 16,
  },
  charterTitle: {
    fontSize: 22,
    fontFamily: Fonts.displayBold,
    color: Colors.textPrimary,
    letterSpacing: -0.4,
  },
  charterBody: {
    fontSize: 14.5,
    lineHeight: 22,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
  },
});
