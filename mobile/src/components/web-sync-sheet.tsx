import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  LayoutAnimation,
  Linking,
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
import * as WebBrowser from 'expo-web-browser';
import { APP_VERSION } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { checkServerHealth } from '../services/api';
import {
  Colors,
  DefaultServerConfig,
  Fonts,
  HairlineWidth,
  Radii,
  Spacing,
  WebInputReset,
} from '../theme';
import type { ServerMode } from '../types/raoprime';
import { triggerImpactHaptic, triggerSelectionHaptic } from '../utils/haptics';
import {
  HairlineDivider,
  LiveStatusDot,
  ModalSafeContainer,
} from './ui-primitives';

type SettingsPage = 'main' | 'room' | 'charter' | 'diagnostics';

const SPEED_OPTIONS = [0.85, 1.0, 1.25, 1.5] as const;

const SERVER_OPTIONS: Array<{ mode: ServerMode; label: string; hint: string }> = [
  { mode: 'production', label: 'Raoprime Cloud', hint: 'raoprime.onrender.com' },
  { mode: 'local', label: 'Local Studio', hint: 'localhost:4000' },
  { mode: 'custom', label: 'Custom Server', hint: 'LAN IP or staging host' },
];

const PAGE_TITLES: Record<SettingsPage, string> = {
  main: 'Settings',
  room: 'Switch Room',
  charter: 'Rights Charter',
  diagnostics: 'Server & Diagnostics',
};

/**
 * Calm, clutter-free Studio Settings (`v3.4.0`):
 * Zero duplicate profile/support/update clutter, zero visible developer debug noise,
 * grouped soft-matte obsidian panels with generous negative space and clean hierarchy.
 * (Developer network/diagnostics remains accessible via long-press on the version footer.)
 */
export function WebSyncSheet() {
  const {
    chatId,
    serverState,
    isServerOnline,
    switchServerMode,
    switchRoom,
    isWebSyncOpen,
    setWebSyncOpen,
    preferences,
    updatePreferences,
    cacheSummary,
    refreshCacheSummary,
    clearLocalCaches,
    showToast,
  } = useApp();

  const { playbackRate, setPlaybackSpeed, resetMixer } = useAudioStudio();

  const [subPage, setSubPage] = useState<SettingsPage>('main');
  const [roomInput, setRoomInput] = useState('');
  const [roomError, setRoomError] = useState<string | null>(null);
  const [switchingRoom, setSwitchingRoom] = useState(false);

  const [copiedPortal, setCopiedPortal] = useState(false);
  const [clearingCache, setClearingCache] = useState(false);

  const [customUrlInput, setCustomUrlInput] = useState(serverState.customUrl);
  const [pingLatencyMs, setPingLatencyMs] = useState<number | null>(null);
  const [pingStatus, setPingStatus] = useState<string>('Ready');
  const [pinging, setPinging] = useState(false);

  const webRoomUrl = `${serverState.resolvedUrl.replace(/\/+$/, '')}/chat?chat=${encodeURIComponent(chatId)}`;
  const resolvedHost = serverState.resolvedUrl.replace(/^https?:\/\//, '').replace(/\/+$/, '');

  const navigateTo = (next: SettingsPage) => {
    triggerSelectionHaptic();
    if (Platform.OS !== 'web') {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
    setSubPage(next);
  };

  const runHealthPing = useCallback(
    async (silent = false) => {
      setPinging(true);
      if (!silent) triggerSelectionHaptic();
      const t0 = Date.now();
      try {
        await checkServerHealth(serverState.resolvedUrl);
        const ms = Math.max(1, Date.now() - t0);
        setPingLatencyMs(ms);
        setPingStatus(`Operational · ${ms} ms`);
      } catch {
        setPingLatencyMs(null);
        setPingStatus('Unreachable');
      } finally {
        setPinging(false);
      }
    },
    [serverState.resolvedUrl],
  );

  useEffect(() => {
    if (!isWebSyncOpen) return;
    setSubPage('main');
    setRoomInput('');
    setRoomError(null);
    setCopiedPortal(false);
    setCustomUrlInput(serverState.customUrl);
    refreshCacheSummary();
  }, [isWebSyncOpen, serverState.customUrl, refreshCacheSummary]);

  const handleBackPress = () => {
    if (subPage !== 'main') {
      navigateTo('main');
      return;
    }
    triggerSelectionHaptic();
    setWebSyncOpen(false);
  };

  const handleCopyPortal = async () => {
    triggerSelectionHaptic();
    await Clipboard.setStringAsync(webRoomUrl);
    setCopiedPortal(true);
    showToast(`Copied @${chatId} link`);
    setTimeout(() => setCopiedPortal(false), 1800);
  };

  const handleOpenPortal = async () => {
    triggerSelectionHaptic();
    try {
      await WebBrowser.openBrowserAsync(webRoomUrl);
    } catch {
      Linking.openURL(webRoomUrl).catch(() => showToast('Unable to open browser'));
    }
  };

  const handleJoinRoom = async () => {
    setRoomError(null);
    setSwitchingRoom(true);
    const res = await switchRoom(roomInput);
    setSwitchingRoom(false);
    if (!res.ok) {
      setRoomError(res.error ?? 'Enter a valid studio handle or link');
      return;
    }
    setRoomInput('');
    refreshCacheSummary();
    navigateTo('main');
  };

  const handleClearCache = async () => {
    if (clearingCache) return;
    triggerImpactHaptic();
    setClearingCache(true);
    try {
      await clearLocalCaches();
    } finally {
      setClearingCache(false);
    }
  };

  const renderMainIndex = () => (
    <View style={styles.mainStack}>
      {/* Group 1: Studio Sync */}
      <View style={styles.groupWrap}>
        <Text style={styles.groupTitle}>Studio Sync</Text>
        <View style={styles.panel}>
          <View style={styles.roomRow}>
            <View style={{ gap: 2 }}>
              <Text style={styles.rowLabel}>Active Studio Room</Text>
              <Text style={styles.roomHandle} numberOfLines={1} ellipsizeMode="middle">
                @{chatId}
              </Text>
            </View>

            <View style={styles.iconPair}>
              <Pressable
                onPress={handleCopyPortal}
                style={({ pressed }) => [styles.softChipBtn, pressed && styles.chipPressed]}
                accessibilityRole="button"
                accessibilityLabel="Copy studio room link"
              >
                <Feather
                  name={copiedPortal ? 'check' : 'copy'}
                  size={13}
                  color={copiedPortal ? Colors.accentGreen : Colors.textPrimary}
                />
                <Text
                  style={[
                    styles.softChipText,
                    copiedPortal && { color: Colors.accentGreen },
                  ]}
                >
                  {copiedPortal ? 'Copied' : 'Copy Link'}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleOpenPortal}
                style={({ pressed }) => [styles.softChipBtn, pressed && styles.chipPressed]}
                accessibilityRole="button"
                accessibilityLabel="Open studio room on web"
              >
                <Feather name="external-link" size={13} color={Colors.textPrimary} />
                <Text style={styles.softChipText}>Open Web</Text>
              </Pressable>
            </View>
          </View>

          <HairlineDivider insetHorizontal={16} />

          <Pressable
            onPress={() => navigateTo('room')}
            style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
            accessibilityRole="button"
            accessibilityLabel="Switch Studio Room"
          >
            <Feather name="repeat" size={17} color={Colors.textSecondary} />
            <Text style={styles.rowTitle}>Switch Room Handle</Text>
            <Feather name="chevron-right" size={16} color={Colors.textMuted} />
          </Pressable>
        </View>
      </View>

      {/* Group 2: Audio & Playback */}
      <View style={styles.groupWrap}>
        <Text style={styles.groupTitle}>Audio &amp; Playback</Text>
        <View style={styles.panel}>
          <View style={styles.speedBlock}>
            <View style={styles.speedHeader}>
              <Feather name="sliders" size={17} color={Colors.textSecondary} />
              <Text style={styles.rowTitle}>Playback Speed</Text>
              <Text style={styles.mutedValue}>{playbackRate}x</Text>
            </View>

            <View style={styles.speedRail}>
              {SPEED_OPTIONS.map((rate) => {
                const active = playbackRate === rate;
                return (
                  <Pressable
                    key={rate}
                    onPress={() => setPlaybackSpeed(rate)}
                    style={[styles.speedTab, active && styles.speedTabActive]}
                    accessibilityRole="button"
                    accessibilityLabel={`Playback speed ${rate}x`}
                  >
                    <Text
                      style={[
                        styles.speedText,
                        active && styles.speedTextActive,
                      ]}
                    >
                      {rate}x
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <HairlineDivider insetHorizontal={16} />

          <View style={styles.listRow}>
            <Feather name="skip-forward" size={17} color={Colors.textSecondary} />
            <Text style={styles.rowTitle}>Auto-Play Next Track</Text>
            <Switch
              value={preferences.autoPlayNextStem}
              onValueChange={(next) => {
                triggerSelectionHaptic();
                updatePreferences({ autoPlayNextStem: next });
              }}
              trackColor={{ false: '#262630', true: Colors.accentGreen }}
              thumbColor={Colors.accentWhite}
              accessibilityLabel="Toggle auto-play next track"
            />
          </View>

          <HairlineDivider insetHorizontal={16} />

          <View style={styles.listRow}>
            <Feather name="smartphone" size={17} color={Colors.textSecondary} />
            <Text style={styles.rowTitle}>Haptics</Text>
            <Switch
              value={preferences.hapticsEnabled}
              onValueChange={async (enabled) => {
                await updatePreferences({ hapticsEnabled: enabled });
                if (enabled) triggerSelectionHaptic();
              }}
              trackColor={{ false: '#262630', true: Colors.accentGreen }}
              thumbColor={Colors.accentWhite}
              accessibilityLabel="Toggle haptics"
            />
          </View>

          <HairlineDivider insetHorizontal={16} />

          <Pressable
            onPress={() => resetMixer()}
            style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
            accessibilityRole="button"
            accessibilityLabel="Reset studio mixer balance"
          >
            <Feather name="rotate-ccw" size={17} color={Colors.textSecondary} />
            <Text style={styles.rowTitle}>Reset Studio Mixer</Text>
            <Feather name="chevron-right" size={16} color={Colors.textMuted} />
          </Pressable>
        </View>
      </View>

      {/* Group 3: General */}
      <View style={styles.groupWrap}>
        <Text style={styles.groupTitle}>General</Text>
        <View style={styles.panel}>
          <Pressable
            onPress={handleClearCache}
            disabled={clearingCache}
            style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
            accessibilityRole="button"
            accessibilityLabel="Clear offline cache"
          >
            <Feather name="trash-2" size={17} color={Colors.textSecondary} />
            <Text style={styles.rowTitle}>Clear Cache</Text>
            {clearingCache ? (
              <ActivityIndicator size="small" color={Colors.textSecondary} />
            ) : (
              <Text style={styles.mutedValue}>{cacheSummary.estimatedKb} KB</Text>
            )}
          </Pressable>

          <HairlineDivider insetHorizontal={16} />

          <Pressable
            onPress={() => navigateTo('charter')}
            style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
            accessibilityRole="button"
            accessibilityLabel="View Artist Rights Charter"
          >
            <Feather name="shield" size={17} color={Colors.textSecondary} />
            <Text style={styles.rowTitle} numberOfLines={1}>
              Rights Charter
            </Text>
            <Text style={styles.mutedValue} numberOfLines={1}>
              100% Rights
            </Text>
            <Feather name="chevron-right" size={16} color={Colors.textMuted} />
          </Pressable>
        </View>
      </View>

      {/* Quiet Version Signature (long-press opens hidden Server Diagnostics if needed) */}
      <Pressable
        onLongPress={() => {
          triggerImpactHaptic();
          runHealthPing(true);
          navigateTo('diagnostics');
        }}
        delayLongPress={650}
        style={styles.footerPress}
        accessibilityRole="button"
        accessibilityLabel="Raoprime version information"
      >
        <Text style={styles.footerText}>Raoprime Studio · v{APP_VERSION}</Text>
      </Pressable>
    </View>
  );

  const renderRoomSubPage = () => (
    <View style={styles.subWrap}>
      <Text style={styles.subLead}>
        Enter your desktop room handle or paste a Raoprime Web chat link to sync conversations across your devices.
      </Text>

      <View style={styles.panel}>
        <View style={styles.subPad}>
          <TextInput
            value={roomInput}
            onChangeText={(txt) => {
              setRoomInput(txt);
              if (roomError) setRoomError(null);
            }}
            placeholder="@handle or chat link"
            placeholderTextColor={Colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={handleJoinRoom}
            style={[styles.cleanInput, WebInputReset]}
            accessibilityLabel="Studio room handle or URL"
          />

          <Pressable
            onPress={handleJoinRoom}
            disabled={switchingRoom || !roomInput.trim()}
            style={({ pressed }) => [
              styles.fullPrimaryBtn,
              (!roomInput.trim() || switchingRoom) && { opacity: 0.42 },
              pressed && { opacity: 0.85 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Join studio room"
          >
            {switchingRoom ? (
              <ActivityIndicator size="small" color={Colors.textInverse} />
            ) : (
              <Text style={styles.fullPrimaryText}>Sync Room</Text>
            )}
          </Pressable>

          {roomError ? <Text style={styles.errorText}>{roomError}</Text> : null}
        </View>
      </View>
    </View>
  );

  const renderCharterSubPage = () => (
    <View style={styles.subWrap}>
      <View style={styles.panel}>
        <View style={styles.subPad}>
          <Text style={styles.charterTitle}>100% Creator Ownership</Text>
          <Text style={styles.charterBody}>
            Raoprime operates as an independent, zero-commission non-profit studio house for singers, songwriters, and producers.
          </Text>
          <Text style={styles.charterBody}>
            Every demo, voice note, and multi-track stem shared in the Studio stays exclusively yours — 100% master and publishing rights remain with the artist forever.
          </Text>
        </View>
      </View>
    </View>
  );

  const renderDiagnosticsSubPage = () => (
    <View style={styles.subWrap}>
      <Text style={styles.groupTitle}>Server Endpoint</Text>
      <View style={styles.panel}>
        {SERVER_OPTIONS.map((item, idx) => {
          const selected = serverState.mode === item.mode;
          return (
            <View key={item.mode}>
              {idx > 0 ? <HairlineDivider insetHorizontal={16} /> : null}
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  if (item.mode === 'custom') {
                    switchServerMode('custom', customUrlInput || DefaultServerConfig.localUrl);
                  } else {
                    switchServerMode(item.mode);
                  }
                }}
                style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.rowTitle}>{item.label}</Text>
                  <Text style={styles.rowSub}>{item.hint}</Text>
                </View>
                {selected ? <Feather name="check" size={17} color={Colors.accentWhite} /> : null}
              </Pressable>
            </View>
          );
        })}

        {serverState.mode === 'custom' ? (
          <>
            <HairlineDivider insetHorizontal={16} />
            <View style={styles.subPad}>
              <TextInput
                value={customUrlInput}
                onChangeText={setCustomUrlInput}
                placeholder="https://studio.example.com"
                placeholderTextColor={Colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.cleanInput, WebInputReset]}
              />
              <Pressable
                onPress={() => switchServerMode('custom', customUrlInput)}
                style={styles.fullPrimaryBtn}
              >
                <Text style={styles.fullPrimaryText}>Apply Server</Text>
              </Pressable>
            </View>
          </>
        ) : null}
      </View>

      <Text style={styles.groupTitle}>Connection Health</Text>
      <View style={styles.panel}>
        <View style={styles.listRow}>
          <LiveStatusDot
            active={isServerOnline || pingLatencyMs !== null}
            color={isServerOnline || pingLatencyMs !== null ? Colors.accentGreen : Colors.textMuted}
            size={7}
          />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.rowTitle} numberOfLines={1}>
              {resolvedHost}
            </Text>
            <Text style={styles.rowSub}>{pingStatus}</Text>
          </View>
          <Pressable onPress={() => runHealthPing(false)} style={styles.softChipBtn}>
            {pinging ? (
              <ActivityIndicator size="small" color={Colors.textPrimary} />
            ) : (
              <Text style={styles.softChipText}>Ping</Text>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );

  return (
    <Modal
      visible={isWebSyncOpen}
      animationType="slide"
      transparent={false}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={handleBackPress}
    >
      <ModalSafeContainer style={styles.screenRoot} minTop={10} minBottom={16}>
        {/* Calm Header */}
        <View style={styles.header}>
          <Pressable
            onPress={handleBackPress}
            style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.65 }]}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close Studio Settings"
          >
            <Feather
              name={subPage === 'main' ? 'chevron-left' : 'arrow-left'}
              size={22}
              color={Colors.textPrimary}
            />
          </Pressable>

          <Text style={styles.headerTitle} numberOfLines={1}>
            {PAGE_TITLES[subPage]}
          </Text>
        </View>

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {subPage === 'main' ? renderMainIndex() : null}
            {subPage === 'room' ? renderRoomSubPage() : null}
            {subPage === 'charter' ? renderCharterSubPage() : null}
            {subPage === 'diagnostics' ? renderDiagnosticsSubPage() : null}
          </ScrollView>
        </KeyboardAvoidingView>
      </ModalSafeContainer>
    </Modal>
  );
}

export const StudioSettingsSheet = WebSyncSheet;

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  screenRoot: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    height: 58,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.background,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontFamily: Fonts.displaySemiBold,
    fontSize: 22,
    letterSpacing: -0.45,
    color: Colors.textPrimary,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: Spacing.xxxl + 24,
  },
  mainStack: {
    gap: 24,
  },
  groupWrap: {
    gap: 9,
  },
  groupTitle: {
    paddingHorizontal: 4,
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    letterSpacing: -0.1,
    color: Colors.textSecondary,
  },
  panel: {
    borderRadius: 16,
    backgroundColor: '#111116',
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    overflow: 'hidden',
  },
  roomRow: {
    paddingHorizontal: 16,
    paddingVertical: 15,
    gap: 11,
  },
  rowLabel: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  roomHandle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
  iconPair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  softChipBtn: {
    flex: 1,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: Radii.pill,
    backgroundColor: '#1B1B22',
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  chipPressed: {
    opacity: 0.72,
  },
  softChipText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  listRow: {
    minHeight: 54,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  rowPressed: {
    backgroundColor: Colors.surfacePressed,
  },
  rowTitle: {
    flex: 1,
    fontFamily: Fonts.bodyMedium,
    fontSize: 14.5,
    color: Colors.textPrimary,
  },
  rowSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  mutedValue: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  speedBlock: {
    paddingHorizontal: 16,
    paddingVertical: 15,
    gap: 12,
  },
  speedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  speedRail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 3,
    borderRadius: 11,
    backgroundColor: '#09090C',
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  speedTab: {
    flex: 1,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedTabActive: {
    backgroundColor: '#24242E',
    borderWidth: HairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  speedText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  speedTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textPrimary,
  },
  footerPress: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  footerText: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textMuted,
  },
  subWrap: {
    gap: 14,
  },
  subLead: {
    paddingHorizontal: 4,
    fontFamily: Fonts.bodyRegular,
    fontSize: 13.5,
    lineHeight: 20,
    color: Colors.textSecondary,
  },
  subPad: {
    padding: 16,
    gap: 12,
  },
  cleanInput: {
    height: 46,
    borderRadius: 11,
    backgroundColor: '#09090C',
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    paddingHorizontal: 14,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14.5,
    color: Colors.textPrimary,
  },
  fullPrimaryBtn: {
    height: 46,
    borderRadius: 11,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullPrimaryText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textInverse,
  },
  errorText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.accentRed,
  },
  charterTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 17,
    color: Colors.textPrimary,
    letterSpacing: -0.25,
  },
  charterBody: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 21,
    color: Colors.textSecondary,
  },
});
