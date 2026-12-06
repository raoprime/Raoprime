import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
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
import type { ServerMode } from '../types/raoprime';
import { Colors, Fonts, HairlineWidth, Radii, Spacing, WebInputReset } from '../theme';
import { triggerImpactHaptic, triggerSelectionHaptic } from '../utils/haptics';
import { HairlineDivider, ModalSafeContainer } from './ui-primitives';

type SettingsPage = 'main' | 'room' | 'speed' | 'charter' | 'diagnostics';

const SPEED_OPTIONS: Array<{ rate: number; label: string; hint: string }> = [
  { rate: 0.85, label: '0.85x', hint: 'Slower · Practice vocals & phrasing' },
  { rate: 1, label: '1x', hint: 'Normal speed' },
  { rate: 1.25, label: '1.25x', hint: 'Slightly faster review' },
  { rate: 1.5, label: '1.5x', hint: 'Quick draft pass' },
];

const SERVER_OPTIONS: Array<{ mode: ServerMode; label: string; hint: string }> = [
  { mode: 'production', label: 'Raoprime Cloud', hint: 'raoprime.onrender.com' },
  { mode: 'local', label: 'Local Studio', hint: 'localhost:4000' },
  { mode: 'custom', label: 'Custom Server', hint: 'Enter private URL' },
];

const PAGE_TITLES: Record<SettingsPage, string> = {
  main: 'Settings',
  room: 'Studio room',
  speed: 'Playback speed',
  charter: 'Rights charter',
  diagnostics: 'Server & diagnostics',
};

/**
 * WebSyncSheet / StudioSettingsSheet — Pure Instagram / YouTube Open Settings (v4.0.0).
 *
 * Open `#08080A` canvas, quiet grouped typography, full-bleed hairline rules,
 * bare crisp icons, and native drill-down lists (`Studio room`, `Playback speed`,
 * `Rights charter`, and long-press `Server & diagnostics`). Zero panel boxes or pill clutter.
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
  const [roomInput, setRoomInput] = useState(chatId);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [customUrl, setCustomUrl] = useState(serverState.customUrl || '');
  const [probeState, setProbeState] = useState<'idle' | 'probing' | 'ok' | 'fail'>('idle');
  const [probeText, setProbeText] = useState<string | null>(null);
  const [clearingCache, setClearingCache] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [mixerResetNotice, setMixerResetNotice] = useState(false);

  const webChatUrl = `${serverState.resolvedUrl.replace(/\/+$/, '')}/chat?room=${encodeURIComponent(chatId)}`;

  useEffect(() => {
    if (isWebSyncOpen) {
      setSubPage('main');
      setRoomInput(chatId);
      setRoomError(null);
      setCustomUrl(serverState.customUrl || '');
      setProbeState('idle');
      setProbeText(null);
      refreshCacheSummary();
    }
  }, [chatId, isWebSyncOpen, refreshCacheSummary, serverState.customUrl]);

  const navigateTo = useCallback((page: SettingsPage) => {
    triggerSelectionHaptic();
    setSubPage(page);
  }, []);

  const handleBackOrClose = useCallback(() => {
    if (subPage !== 'main') {
      triggerSelectionHaptic();
      setSubPage('main');
      setRoomError(null);
      return;
    }
    setWebSyncOpen(false);
  }, [setWebSyncOpen, subPage]);

  const copyRoomLink = async () => {
    triggerSelectionHaptic();
    try {
      await Clipboard.setStringAsync(webChatUrl);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2200);
      showToast('Room invite link copied');
    } catch {
      showToast(`Room @${chatId}`);
    }
  };

  const openWebPortal = () => {
    triggerSelectionHaptic();
    WebBrowser.openBrowserAsync(webChatUrl).catch(() => {
      showToast('Unable to open browser');
    });
  };

  const handleJoinRoom = async () => {
    setRoomError(null);
    const res = await switchRoom(roomInput);
    if (!res.ok) {
      setRoomError(res.error || 'Enter a valid room handle (letters & numbers)');
      return;
    }
    triggerImpactHaptic();
    showToast(`Switched to @${res.chatId}`);
    setSubPage('main');
  };

  const runServerProbe = async () => {
    setProbeState('probing');
    setProbeText(null);
    const t0 = Date.now();
    try {
      const health = await checkServerHealth(serverState.resolvedUrl);
      const ms = Date.now() - t0;
      setProbeState('ok');
      setProbeText(`Online · ${health.status || 'healthy'} (${ms} ms)`);
    } catch {
      setProbeState('fail');
      setProbeText('Server did not respond in time');
    }
  };

  const handleClearCache = async () => {
    if (clearingCache) return;
    setClearingCache(true);
    triggerSelectionHaptic();
    await clearLocalCaches();
    setClearingCache(false);
    showToast('Offline media cache cleared');
  };

  const formatRateBadge = (rate: number) => `${rate}x`;

  const renderMainSettings = () => (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Group 1: Studio room */}
      <Text style={styles.sectionHeader}>Studio room</Text>

      <Pressable
        onPress={() => navigateTo('room')}
        style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel="Studio room and web sync"
      >
        <Feather name="at-sign" size={20} color={Colors.textPrimary} />
        <View style={styles.rowTextWrap}>
          <Text style={styles.rowTitle}>Room handle</Text>
          <Text style={styles.rowSub} numberOfLines={1}>
            Switch room, copy invite link & open web
          </Text>
        </View>
        <Text style={styles.rightValue} numberOfLines={1}>
          @{chatId}
        </Text>
        <Feather name="chevron-right" size={18} color={Colors.textMuted} />
      </Pressable>

      <HairlineDivider />

      {/* Group 2: Playback & sound */}
      <Text style={styles.sectionHeader}>Playback & sound</Text>

      <Pressable
        onPress={() => navigateTo('speed')}
        style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel="Select playback speed"
      >
        <Feather name="sliders" size={20} color={Colors.textPrimary} />
        <View style={styles.rowTextWrap}>
          <Text style={styles.rowTitle}>Playback speed</Text>
          <Text style={styles.rowSub} numberOfLines={1}>
            Stem & instrumental tempo
          </Text>
        </View>
        <Text style={styles.rightValue}>{formatRateBadge(playbackRate)}</Text>
        <Feather name="chevron-right" size={18} color={Colors.textMuted} />
      </Pressable>

      <View style={styles.listRow}>
        <Feather name="skip-forward" size={20} color={Colors.textPrimary} />
        <View style={styles.rowTextWrap}>
          <Text style={styles.rowTitle}>Auto-play next track</Text>
          <Text style={styles.rowSub}>Continue stem queue automatically</Text>
        </View>
        <Switch
          value={preferences.autoPlayNextStem}
          onValueChange={(val) => {
            triggerSelectionHaptic();
            updatePreferences({ autoPlayNextStem: val });
          }}
          trackColor={{ false: '#2A2A34', true: Colors.accentBlue }}
          thumbColor={Colors.accentWhite}
          accessibilityLabel="Toggle auto-play next track"
        />
      </View>

      <View style={styles.listRow}>
        <Feather name="smartphone" size={20} color={Colors.textPrimary} />
        <View style={styles.rowTextWrap}>
          <Text style={styles.rowTitle}>Haptic feedback</Text>
          <Text style={styles.rowSub}>Tactile vibration response</Text>
        </View>
        <Switch
          value={preferences.hapticsEnabled}
          onValueChange={(val) => {
            updatePreferences({ hapticsEnabled: val });
          }}
          trackColor={{ false: '#2A2A34', true: Colors.accentBlue }}
          thumbColor={Colors.accentWhite}
          accessibilityLabel="Toggle haptics"
        />
      </View>

      <Pressable
        onPress={() => {
          triggerSelectionHaptic();
          resetMixer();
          setMixerResetNotice(true);
          setTimeout(() => setMixerResetNotice(false), 2200);
          showToast('Studio mixer levels reset to 100%');
        }}
        style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel="Reset studio mixer balance"
      >
        <Feather name="refresh-cw" size={20} color={Colors.textPrimary} />
        <View style={styles.rowTextWrap}>
          <Text style={styles.rowTitle}>Reset studio mixer</Text>
          <Text style={[styles.rowSub, mixerResetNotice && { color: Colors.accentGreen }]}>
            {mixerResetNotice
              ? 'All stems restored to 100%'
              : 'Restore vocals, drums & instrumental balance'}
          </Text>
        </View>
        <Feather name="chevron-right" size={18} color={Colors.textMuted} />
      </Pressable>

      <HairlineDivider />

      {/* Group 3: Storage & legal */}
      <Text style={styles.sectionHeader}>Storage & legal</Text>

      <Pressable
        onPress={handleClearCache}
        style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel="Clear offline cache"
      >
        <Feather name="trash-2" size={20} color={Colors.textPrimary} />
        <View style={styles.rowTextWrap}>
          <Text style={styles.rowTitle}>Clear cache</Text>
          <Text style={styles.rowSub}>
            {cacheSummary.cachedVideosCount} videos · {cacheSummary.cachedMessagesCount} messages
          </Text>
        </View>
        {clearingCache ? (
          <ActivityIndicator size="small" color={Colors.accentBlue} />
        ) : (
          <Text style={styles.rightValue}>{cacheSummary.estimatedKb} KB</Text>
        )}
      </Pressable>

      <Pressable
        onPress={() => {
          triggerSelectionHaptic();
          const exportUrl = `${serverState.resolvedUrl.replace(/\/+$/, '')}/api/me/export?chatId=${encodeURIComponent(chatId)}`;
          WebBrowser.openBrowserAsync(exportUrl).catch(() => {
            showToast('Unable to download export in browser');
          });
        }}
        style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel="Export studio room data"
      >
        <Feather name="download" size={20} color={Colors.textPrimary} />
        <View style={styles.rowTextWrap}>
          <Text style={styles.rowTitle}>Export room data</Text>
          <Text style={styles.rowSub}>Download messages, demos & profile JSON</Text>
        </View>
        <Feather name="external-link" size={18} color={Colors.textMuted} />
      </Pressable>

      <Pressable
        onPress={() => navigateTo('charter')}
        style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel="View Artist Rights Charter"
      >
        <Feather name="shield" size={20} color={Colors.textPrimary} />
        <View style={styles.rowTextWrap}>
          <Text style={styles.rowTitle}>Rights charter</Text>
        </View>
        <Text style={styles.rightValue}>100% Ownership</Text>
        <Feather name="chevron-right" size={18} color={Colors.textMuted} />
      </Pressable>

      <HairlineDivider />

      {/* Quiet Version Footer (Long-press opens hidden Server & Diagnostics) */}
      <Pressable
        onLongPress={() => {
          triggerImpactHaptic();
          navigateTo('diagnostics');
        }}
        onPress={() => showToast(`Raoprime Studio v${APP_VERSION}`)}
        delayLongPress={450}
        style={styles.footerPress}
        accessibilityRole="button"
        accessibilityLabel="Raoprime version information"
      >
        <Text style={styles.footerText}>Raoprime Studio · v{APP_VERSION}</Text>
      </Pressable>
    </ScrollView>
  );

  const renderRoomSubPage = () => (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.subIntroWrap}>
        <Text style={styles.fieldLabel}>Current room</Text>
        <Text style={styles.roomBigHandle}>@{chatId}</Text>
        <Text style={styles.subLead} numberOfLines={2}>
          {webChatUrl}
        </Text>
      </View>

      <HairlineDivider />

      <Pressable
        onPress={copyRoomLink}
        style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel="Copy studio room link"
      >
        <Feather name={copiedNotice ? 'check' : 'copy'} size={20} color={copiedNotice ? Colors.accentGreen : Colors.textPrimary} />
        <View style={styles.rowTextWrap}>
          <Text style={styles.rowTitle}>Copy invite link</Text>
          <Text style={[styles.rowSub, copiedNotice && { color: Colors.accentGreen }]}>
            {copiedNotice ? 'Invite link copied to clipboard' : 'Share or paste into desktop browser'}
          </Text>
        </View>
      </Pressable>

      <HairlineDivider insetHorizontal={16} />

      <Pressable
        onPress={openWebPortal}
        style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel="Open studio room on web"
      >
        <Feather name="external-link" size={20} color={Colors.textPrimary} />
        <View style={styles.rowTextWrap}>
          <Text style={styles.rowTitle}>Open web studio</Text>
          <Text style={styles.rowSub}>Launch synced chat room in browser</Text>
        </View>
      </Pressable>

      <HairlineDivider />

      <View style={styles.subFormWrap}>
        <Text style={styles.sectionHeaderNoPad}>Switch or join room</Text>
        <Text style={styles.subLead}>
          Enter an artist handle or paste any Raoprime Web chat link to sync conversations.
        </Text>

        <TextInput
          value={roomInput}
          onChangeText={(txt) => {
            setRoomInput(txt);
            setRoomError(null);
          }}
          placeholder="@handle or chat room URL"
          placeholderTextColor={Colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.lineInput, WebInputReset]}
          returnKeyType="done"
          onSubmitEditing={handleJoinRoom}
          accessibilityLabel="Studio room handle or URL"
        />

        {roomError ? <Text style={styles.errorText}>{roomError}</Text> : null}

        <Pressable
          onPress={handleJoinRoom}
          style={({ pressed }) => [styles.tonalSubmitBtn, pressed && styles.tonalSubmitPressed]}
          accessibilityRole="button"
          accessibilityLabel="Join studio room"
        >
          <Text style={styles.tonalSubmitText}>Connect room</Text>
        </Pressable>
      </View>
    </ScrollView>
  );

  const renderSpeedSubPage = () => (
    <ScrollView style={styles.flex} contentContainerStyle={styles.scrollContent}>
      <Text style={styles.subPageLead}>
        Choose default playback speed across vocal stems and instrumentals.
      </Text>

      {SPEED_OPTIONS.map((opt, idx) => {
        const selected = playbackRate === opt.rate;
        return (
          <React.Fragment key={opt.rate}>
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setPlaybackSpeed(opt.rate);
                setSubPage('main');
              }}
              style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
              accessibilityRole="button"
              accessibilityLabel={`Playback speed ${opt.rate}x`}
            >
              <View style={styles.rowTextWrap}>
                <Text style={[styles.rowTitle, selected && styles.activeAccentText]}>
                  {opt.label}
                </Text>
                <Text style={styles.rowSub}>{opt.hint}</Text>
              </View>
              {selected ? (
                <Feather name="check" size={20} color={Colors.accentBlue} />
              ) : null}
            </Pressable>
            {idx < SPEED_OPTIONS.length - 1 ? <HairlineDivider insetHorizontal={16} /> : null}
          </React.Fragment>
        );
      })}
    </ScrollView>
  );

  const renderCharterSubPage = () => (
    <ScrollView style={styles.flex} contentContainerStyle={styles.charterWrap}>
      <Text style={styles.charterTitle}>100% Creator Ownership</Text>
      <Text style={styles.charterBody}>
        Raoprime operates as an independent, zero-commission non-profit studio house for singers, songwriters, and producers.
      </Text>
      <HairlineDivider />
      <Text style={styles.charterBody}>
        Every demo, voice note, and multi-track stem shared in the Studio stays exclusively yours — 100% master and publishing rights remain with the artist forever.
      </Text>
      <HairlineDivider />
      <Text style={styles.charterBody}>
        We never claim ownership, royalties, or exclusive distribution over uploaded recordings.
      </Text>
    </ScrollView>
  );

  const renderDiagnosticsSubPage = () => (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.subIntroWrap}>
        <Text style={styles.fieldLabel}>Active studio server</Text>
        <Text style={styles.rowTitle}>
          {isServerOnline ? 'Connected' : 'Offline'} · {serverState.resolvedUrl}
        </Text>
        <Text style={styles.rowSub}>Room @{chatId}</Text>
      </View>

      <HairlineDivider />

      <Text style={styles.sectionHeader}>Endpoint mode</Text>
      {SERVER_OPTIONS.map((opt, idx) => {
        const selected = serverState.mode === opt.mode;
        return (
          <React.Fragment key={opt.mode}>
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                switchServerMode(opt.mode, customUrl);
              }}
              style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
              accessibilityRole="button"
              accessibilityLabel={`Switch server to ${opt.label}`}
            >
              <View style={styles.rowTextWrap}>
                <Text style={[styles.rowTitle, selected && styles.activeAccentText]}>
                  {opt.label}
                </Text>
                <Text style={styles.rowSub}>{opt.hint}</Text>
              </View>
              {selected ? (
                <Feather name="check" size={20} color={Colors.accentBlue} />
              ) : null}
            </Pressable>
            {idx < SERVER_OPTIONS.length - 1 ? <HairlineDivider insetHorizontal={16} /> : null}
          </React.Fragment>
        );
      })}

      {serverState.mode === 'custom' ? (
        <View style={styles.subFormWrap}>
          <TextInput
            value={customUrl}
            onChangeText={setCustomUrl}
            placeholder="https://studio.example.com"
            placeholderTextColor={Colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            style={[styles.lineInput, WebInputReset]}
            accessibilityLabel="Custom studio server URL"
          />
          <Pressable
            onPress={() => {
              switchServerMode('custom', customUrl);
              showToast('Custom endpoint applied');
            }}
            style={({ pressed }) => [styles.tonalSubmitBtn, pressed && styles.tonalSubmitPressed]}
            accessibilityRole="button"
            accessibilityLabel="Apply custom server URL"
          >
            <Text style={styles.tonalSubmitText}>Apply endpoint</Text>
          </Pressable>
        </View>
      ) : null}

      <HairlineDivider />

      <Pressable
        onPress={runServerProbe}
        disabled={probeState === 'probing'}
        style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel="Test studio server connection"
      >
        <Feather name="activity" size={20} color={Colors.textPrimary} />
        <View style={styles.rowTextWrap}>
          <Text style={styles.rowTitle}>Test server latency</Text>
          <Text
            style={[
              styles.rowSub,
              probeState === 'ok' && { color: Colors.accentGreen },
              probeState === 'fail' && { color: Colors.accentRed },
            ]}
          >
            {probeText || 'Ping active health endpoint'}
          </Text>
        </View>
        {probeState === 'probing' ? (
          <ActivityIndicator size="small" color={Colors.accentBlue} />
        ) : (
          <Feather name="chevron-right" size={18} color={Colors.textMuted} />
        )}
      </Pressable>
    </ScrollView>
  );

  return (
    <Modal
      visible={isWebSyncOpen}
      animationType="slide"
      transparent={false}
      statusBarTranslucent
      navigationBarTranslucent
      presentationStyle="fullScreen"
      onRequestClose={handleBackOrClose}
    >
      <ModalSafeContainer style={styles.screenRoot}>
        {/* Clean Open Native Navigation Bar */}
        <View style={styles.header}>
          <Pressable
            onPress={handleBackOrClose}
            style={styles.backBtn}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={subPage === 'main' ? 'Close Studio Settings' : 'Back'}
          >
            <Feather name="arrow-left" size={22} color={Colors.textPrimary} />
          </Pressable>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {PAGE_TITLES[subPage]}
          </Text>
        </View>

        {subPage === 'main' ? renderMainSettings() : null}
        {subPage === 'room' ? renderRoomSubPage() : null}
        {subPage === 'speed' ? renderSpeedSubPage() : null}
        {subPage === 'charter' ? renderCharterSubPage() : null}
        {subPage === 'diagnostics' ? renderDiagnosticsSubPage() : null}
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
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
    gap: 4,
  },
  backBtn: {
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
    letterSpacing: -0.2,
  },
  scrollContent: {
    paddingBottom: 60,
  },
  sectionHeader: {
    fontSize: 13,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textSecondary,
    paddingHorizontal: Spacing.lg,
    paddingTop: 18,
    paddingBottom: 6,
  },
  sectionHeaderNoPad: {
    fontSize: 13,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textSecondary,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 15,
    gap: 14,
  },
  rowPressed: {
    backgroundColor: Colors.surfacePressed,
  },
  rowTextWrap: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textPrimary,
  },
  activeAccentText: {
    color: Colors.accentBlue,
    fontFamily: Fonts.bodySemiBold,
  },
  rowSub: {
    fontSize: 12.5,
    lineHeight: 17,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
  },
  rightValue: {
    fontSize: 13,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
    maxWidth: 135,
  },
  footerPress: {
    alignItems: 'center',
    paddingVertical: 28,
  },
  footerText: {
    fontSize: 12.5,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textMuted,
  },
  subIntroWrap: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: 18,
    gap: 4,
  },
  fieldLabel: {
    fontSize: 12,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textSecondary,
  },
  roomBigHandle: {
    fontSize: 20,
    lineHeight: 26,
    fontFamily: Fonts.displaySemiBold,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  subLead: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
  },
  subPageLead: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
    paddingHorizontal: Spacing.lg,
    paddingTop: 16,
    paddingBottom: 8,
  },
  subFormWrap: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: 18,
    gap: 12,
  },
  lineInput: {
    color: Colors.textPrimary,
    fontSize: 16,
    lineHeight: 22,
    fontFamily: Fonts.bodyRegular,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderFocus,
    paddingVertical: 10,
  },
  tonalSubmitBtn: {
    height: 42,
    borderRadius: Radii.sm,
    backgroundColor: '#191920',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  tonalSubmitPressed: {
    backgroundColor: '#24242E',
  },
  tonalSubmitText: {
    fontSize: 14,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textPrimary,
  },
  errorText: {
    fontSize: 12.5,
    fontFamily: Fonts.bodyMedium,
    color: Colors.accentRed,
  },
  charterWrap: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: 20,
    gap: 16,
  },
  charterTitle: {
    fontSize: 20,
    fontFamily: Fonts.displaySemiBold,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  charterBody: {
    fontSize: 14.5,
    lineHeight: 22,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
  },
});
