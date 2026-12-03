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
import { getDisplayName } from '../utils/message-helpers';
import { AvatarBadge } from './avatar-badge';
import {
  HairlineDivider,
  LiveStatusDot,
  ModalSafeContainer,
} from './ui-primitives';
import { VerifiedBadge } from './verified-badge';

type SettingsPage = 'main' | 'room' | 'audio' | 'server' | 'cache' | 'charter';

const SPEED_OPTIONS: Array<{ rate: number; label: string; hint: string }> = [
  { rate: 0.85, label: '0.85x', hint: 'Practice & vocal detail tempo' },
  { rate: 1.0, label: '1.0x', hint: 'Studio reference tempo (default)' },
  { rate: 1.25, label: '1.25x', hint: 'Quick audition preview' },
  { rate: 1.5, label: '1.5x', hint: 'Fast stem scan' },
];

const SERVER_OPTIONS: Array<{ mode: ServerMode; label: string; hint: string }> = [
  { mode: 'production', label: 'Raoprime Cloud', hint: 'raoprime.onrender.com (Default)' },
  { mode: 'local', label: 'Local Studio', hint: 'localhost:4000 development server' },
  { mode: 'custom', label: 'Custom Server', hint: 'Connect via LAN IP or staging URL' },
];

const SUBPAGE_TITLES: Record<SettingsPage, string> = {
  main: 'Settings',
  room: 'Room & Web Sync',
  audio: 'Audio & Soundstage',
  server: 'Server Connection',
  cache: 'Storage & Cache',
  charter: 'Artist Rights Charter',
};

/**
 * Calm Editorial Obsidian Settings (`v3.3.0`):
 * Pure open `#08080A` canvas with flat hairline list groups, crisp bare Feather glyphs,
 * zero nested card clutter, proper Android translucent edge-to-edge Modal bars,
 * and structured drill-down sub-screens for Room Sync, Audio, Server, Storage, and Charter.
 */
export function WebSyncSheet() {
  const {
    chatId,
    profile,
    serverState,
    isServerOnline,
    switchServerMode,
    switchRoom,
    isWebSyncOpen,
    setWebSyncOpen,
    setProfileEditorOpen,
    openSupportCenter,
    supportTickets,
    updateInfo,
    isUpdateAvailable,
    checkAppUpdate,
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

  const [customUrlInput, setCustomUrlInput] = useState(serverState.customUrl);
  const [pingLatencyMs, setPingLatencyMs] = useState<number | null>(null);
  const [pingStatus, setPingStatus] = useState<string>('Not checked');
  const [pinging, setPinging] = useState(false);
  const [clearingCache, setClearingCache] = useState(false);

  const webRoomUrl = `${serverState.resolvedUrl.replace(/\/+$/, '')}/chat?chat=${encodeURIComponent(chatId)}`;
  const resolvedHost = serverState.resolvedUrl.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const openTicketCount = supportTickets.filter((t) => t.status !== 'resolved').length;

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
        const res = await checkServerHealth(serverState.resolvedUrl);
        const ms = Math.max(1, Date.now() - t0);
        setPingLatencyMs(ms);
        setPingStatus(`${res.service || 'Raoprime Studio'} · ${ms} ms`);
      } catch {
        setPingLatencyMs(null);
        setPingStatus('Unreachable — check target URL');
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
    setCustomUrlInput(serverState.customUrl);
    refreshCacheSummary();
    runHealthPing(true);
  }, [isWebSyncOpen, serverState.customUrl, refreshCacheSummary, runHealthPing]);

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
    showToast(`Copied @${chatId} link`);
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
      setRoomError(res.error ?? 'Enter a valid studio room handle or link');
      return;
    }
    setRoomInput('');
    refreshCacheSummary();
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
    <>
      {/* Identity Account Row (open canvas, zero heavy card border) */}
      <Pressable
        onPress={() => {
          triggerSelectionHaptic();
          setWebSyncOpen(false);
          setProfileEditorOpen(true);
        }}
        style={({ pressed }) => [styles.accountRow, pressed && styles.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel="Edit artist profile"
      >
        <AvatarBadge profile={profile} size={42} />
        <View style={styles.accountMeta}>
          <View style={styles.nameInline}>
            <Text style={styles.accountName} numberOfLines={1}>
              {getDisplayName(profile)}
            </Text>
            {profile.verified ? <VerifiedBadge size={14} color={Colors.accentBlue} /> : null}
          </View>
          <Text style={styles.accountSub} numberOfLines={1}>
            @{chatId} · {profile.role || 'Indie Vocalist'}
          </Text>
        </View>
        <Text style={styles.rowValue}>Edit</Text>
        <Feather name="chevron-right" size={16} color={Colors.textMuted} />
      </Pressable>

      <HairlineDivider />

      {/* Workspace Group */}
      <View style={styles.sectionGroup}>
        <Text style={styles.sectionHeading}>WORKSPACE</Text>

        <Pressable
          onPress={() => navigateTo('room')}
          style={({ pressed }) => [styles.flatRow, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="Room and Web Sync"
        >
          <Feather name="refresh-cw" size={18} color={Colors.textSecondary} />
          <Text style={styles.flatRowTitle}>Room &amp; Web Sync</Text>
          <Text style={styles.rowValue} numberOfLines={1}>
            @{chatId}
          </Text>
          <Feather name="chevron-right" size={16} color={Colors.textMuted} />
        </Pressable>

        <Pressable
          onPress={() => navigateTo('audio')}
          style={({ pressed }) => [styles.flatRow, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="Audio and Soundstage"
        >
          <Feather name="sliders" size={18} color={Colors.textSecondary} />
          <Text style={styles.flatRowTitle}>Audio &amp; Soundstage</Text>
          <Text style={styles.rowValue} numberOfLines={1}>
            {playbackRate}x{preferences.autoPlayNextStem ? ' · Auto' : ''}
          </Text>
          <Feather name="chevron-right" size={16} color={Colors.textMuted} />
        </Pressable>

        <View style={styles.flatRow}>
          <Feather name="smartphone" size={18} color={Colors.textSecondary} />
          <Text style={styles.flatRowTitle}>Tactile Feedback</Text>
          <Switch
            value={preferences.hapticsEnabled}
            onValueChange={async (enabled) => {
              await updatePreferences({ hapticsEnabled: enabled });
              if (enabled) triggerSelectionHaptic();
            }}
            trackColor={{ false: Colors.surfaceHighest, true: Colors.accentGreen }}
            thumbColor={Colors.accentWhite}
            accessibilityLabel="Toggle tactile haptics"
          />
        </View>
      </View>

      <HairlineDivider />

      {/* System & Data Group */}
      <View style={styles.sectionGroup}>
        <Text style={styles.sectionHeading}>SYSTEM &amp; DATA</Text>

        <Pressable
          onPress={() => navigateTo('server')}
          style={({ pressed }) => [styles.flatRow, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="Server Connection"
        >
          <Feather name="wifi" size={18} color={Colors.textSecondary} />
          <Text style={styles.flatRowTitle}>Server Connection</Text>
          <View style={styles.inlineStatus}>
            <LiveStatusDot
              active={isServerOnline || pingLatencyMs !== null}
              color={
                isServerOnline || pingLatencyMs !== null
                  ? Colors.accentGreen
                  : Colors.textMuted
              }
              size={6}
            />
            <Text style={styles.rowValue} numberOfLines={1}>
              {serverState.mode === 'production'
                ? 'Cloud'
                : serverState.mode === 'local'
                  ? 'Local'
                  : 'Custom'}
            </Text>
          </View>
          <Feather name="chevron-right" size={16} color={Colors.textMuted} />
        </Pressable>

        <Pressable
          onPress={() => navigateTo('cache')}
          style={({ pressed }) => [styles.flatRow, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="Storage and Cache"
        >
          <Feather name="hard-drive" size={18} color={Colors.textSecondary} />
          <Text style={styles.flatRowTitle}>Storage &amp; Cache</Text>
          <Text style={styles.rowValue} numberOfLines={1}>
            {cacheSummary.estimatedKb} KB
          </Text>
          <Feather name="chevron-right" size={16} color={Colors.textMuted} />
        </Pressable>
      </View>

      <HairlineDivider />

      {/* Support & Info Group */}
      <View style={styles.sectionGroup}>
        <Text style={styles.sectionHeading}>SUPPORT &amp; STUDIO</Text>

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setWebSyncOpen(false);
            openSupportCenter();
          }}
          style={({ pressed }) => [styles.flatRow, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="Open Studio Support Center"
        >
          <Feather name="headphones" size={18} color={Colors.textSecondary} />
          <Text style={styles.flatRowTitle}>Support &amp; Concierge</Text>
          <Text
            style={[
              styles.rowValue,
              openTicketCount > 0 && { color: Colors.accentGreen },
            ]}
          >
            {openTicketCount > 0 ? `${openTicketCount} open` : 'Desk Online'}
          </Text>
          <Feather name="chevron-right" size={16} color={Colors.textMuted} />
        </Pressable>

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setWebSyncOpen(false);
            checkAppUpdate(true);
          }}
          style={({ pressed }) => [styles.flatRow, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="Check for app updates"
        >
          <Feather
            name="download-cloud"
            size={18}
            color={isUpdateAvailable ? Colors.accentBlue : Colors.textSecondary}
          />
          <Text style={styles.flatRowTitle}>App Updates</Text>
          <Text
            style={[
              styles.rowValue,
              isUpdateAvailable && { color: Colors.accentBlue },
            ]}
          >
            {isUpdateAvailable && updateInfo
              ? `v${updateInfo.latestVersion} Ready`
              : `v${APP_VERSION}`}
          </Text>
          <Feather name="chevron-right" size={16} color={Colors.textMuted} />
        </Pressable>

        <Pressable
          onPress={() => navigateTo('charter')}
          style={({ pressed }) => [styles.flatRow, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="View Artist Rights Charter"
        >
          <Feather name="shield" size={18} color={Colors.textSecondary} />
          <Text style={styles.flatRowTitle}>Artist Rights Charter</Text>
          <Text style={styles.rowValue}>100% Rights</Text>
          <Feather name="chevron-right" size={16} color={Colors.textMuted} />
        </Pressable>

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            WebBrowser.openBrowserAsync('https://www.youtube.com/@raoprime').catch(() => {});
          }}
          style={({ pressed }) => [styles.flatRow, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="Open @raoprime on YouTube"
        >
          <Feather name="youtube" size={18} color={Colors.textSecondary} />
          <Text style={styles.flatRowTitle}>@raoprime Channel</Text>
          <Text style={styles.rowValue}>YouTube</Text>
          <Feather name="external-link" size={15} color={Colors.textMuted} />
        </Pressable>
      </View>

      <Text style={styles.footerVersion}>Raoprime Studio · v{APP_VERSION}</Text>
    </>
  );

  const renderRoomSubPage = () => (
    <View style={styles.subContent}>
      <View style={styles.subIntroBlock}>
        <Text style={styles.subEyebrow}>ACTIVE ROOM HANDLE</Text>
        <Text style={styles.subBigHandle} selectable>
          @{chatId}
        </Text>
        <Text style={styles.subHint} numberOfLines={2} selectable>
          {webRoomUrl}
        </Text>
      </View>

      <HairlineDivider />

      <Pressable
        onPress={handleCopyPortal}
        style={({ pressed }) => [styles.flatRow, pressed && styles.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel="Copy web portal link"
      >
        <Feather name="copy" size={18} color={Colors.textSecondary} />
        <Text style={styles.flatRowTitle}>Copy Web Portal Link</Text>
        <Feather name="chevron-right" size={16} color={Colors.textMuted} />
      </Pressable>

      <Pressable
        onPress={handleOpenPortal}
        style={({ pressed }) => [styles.flatRow, pressed && styles.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel="Open web portal in browser"
      >
        <Feather name="external-link" size={18} color={Colors.textSecondary} />
        <Text style={styles.flatRowTitle}>Open in Browser</Text>
        <Feather name="chevron-right" size={16} color={Colors.textMuted} />
      </Pressable>

      <HairlineDivider />

      <View style={styles.subFormBlock}>
        <Text style={styles.sectionHeadingClean}>SWITCH OR JOIN ROOM</Text>
        <Text style={styles.subHint}>
          Enter your desktop @handle or paste a Raoprime chat URL to sync conversations and support tickets.
        </Text>
        <View style={styles.inputRow}>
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
              styles.whiteActionBtn,
              (!roomInput.trim() || switchingRoom) && { opacity: 0.4 },
              pressed && { opacity: 0.84 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Join studio room"
          >
            {switchingRoom ? (
              <ActivityIndicator size="small" color={Colors.textInverse} />
            ) : (
              <Text style={styles.whiteActionText}>Join</Text>
            )}
          </Pressable>
        </View>
        {roomError ? <Text style={styles.errorText}>{roomError}</Text> : null}
      </View>
    </View>
  );

  const renderAudioSubPage = () => (
    <View style={styles.subContent}>
      <Text style={styles.subSectionPad}>DEFAULT PLAYBACK SPEED</Text>
      {SPEED_OPTIONS.map((opt) => {
        const selected = playbackRate === opt.rate;
        return (
          <Pressable
            key={opt.rate}
            onPress={() => setPlaybackSpeed(opt.rate)}
            style={({ pressed }) => [styles.radioRow, pressed && styles.rowPressed]}
            accessibilityRole="button"
            accessibilityLabel={`Playback speed ${opt.label}`}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.flatRowTitleOnly}>{opt.label}</Text>
              <Text style={styles.subHint}>{opt.hint}</Text>
            </View>
            {selected ? <Feather name="check" size={18} color={Colors.accentWhite} /> : null}
          </Pressable>
        );
      })}

      <HairlineDivider />

      <Text style={styles.subSectionPad}>PLAYLIST &amp; MIXER</Text>

      <View style={styles.flatRow}>
        <Feather name="skip-forward" size={18} color={Colors.textSecondary} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.flatRowTitleOnly}>Auto-Advance Stems</Text>
          <Text style={styles.subHint}>Play next studio showcase automatically</Text>
        </View>
        <Switch
          value={preferences.autoPlayNextStem}
          onValueChange={(next) => {
            triggerSelectionHaptic();
            updatePreferences({ autoPlayNextStem: next });
          }}
          trackColor={{ false: Colors.surfaceHighest, true: Colors.accentGreen }}
          thumbColor={Colors.accentWhite}
          accessibilityLabel="Toggle auto-advance stems"
        />
      </View>

      <Pressable
        onPress={() => resetMixer()}
        style={({ pressed }) => [styles.flatRow, pressed && styles.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel="Reset 4-stem Mix Lab levels"
      >
        <Feather name="rotate-ccw" size={18} color={Colors.textSecondary} />
        <Text style={styles.flatRowTitle}>Reset 4-Stem Mix Lab Balance</Text>
        <Feather name="chevron-right" size={16} color={Colors.textMuted} />
      </Pressable>
    </View>
  );

  const renderServerSubPage = () => (
    <View style={styles.subContent}>
      <Text style={styles.subSectionPad}>SERVER ENDPOINT</Text>
      {SERVER_OPTIONS.map((item) => {
        const selected = serverState.mode === item.mode;
        return (
          <Pressable
            key={item.mode}
            onPress={() => {
              triggerSelectionHaptic();
              if (item.mode === 'custom') {
                switchServerMode('custom', customUrlInput || DefaultServerConfig.localUrl);
              } else {
                switchServerMode(item.mode);
              }
            }}
            style={({ pressed }) => [styles.radioRow, pressed && styles.rowPressed]}
            accessibilityRole="button"
            accessibilityLabel={`Switch server to ${item.label}`}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.flatRowTitleOnly}>{item.label}</Text>
              <Text style={styles.subHint}>{item.hint}</Text>
            </View>
            {selected ? <Feather name="check" size={18} color={Colors.accentWhite} /> : null}
          </Pressable>
        );
      })}

      {serverState.mode === 'custom' ? (
        <View style={styles.subFormBlock}>
          <View style={styles.inputRow}>
            <TextInput
              value={customUrlInput}
              onChangeText={setCustomUrlInput}
              placeholder="https://studio.example.com"
              placeholderTextColor={Colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              style={[styles.cleanInput, WebInputReset]}
              accessibilityLabel="Custom studio server URL"
            />
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                switchServerMode('custom', customUrlInput);
              }}
              style={({ pressed }) => [styles.whiteActionBtn, pressed && { opacity: 0.84 }]}
              accessibilityRole="button"
              accessibilityLabel="Apply custom server URL"
            >
              <Text style={styles.whiteActionText}>Apply</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <HairlineDivider />

      <Text style={styles.subSectionPad}>HEALTH TELEMETRY</Text>
      <View style={styles.flatRow}>
        <LiveStatusDot
          active={isServerOnline || pingLatencyMs !== null}
          color={isServerOnline || pingLatencyMs !== null ? Colors.accentGreen : Colors.textMuted}
          size={7}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.flatRowTitleOnly} numberOfLines={1}>
            {resolvedHost}
          </Text>
          <Text style={styles.subHint}>{pingStatus}</Text>
        </View>
      </View>

      <Pressable
        onPress={() => runHealthPing(false)}
        disabled={pinging}
        style={({ pressed }) => [styles.flatRow, pressed && styles.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel="Test studio server ping latency"
      >
        {pinging ? (
          <ActivityIndicator size="small" color={Colors.textPrimary} />
        ) : (
          <Feather name="activity" size={18} color={Colors.textSecondary} />
        )}
        <Text style={styles.flatRowTitle}>
          {pinging ? 'Testing Server Latency...' : 'Run Ping Test'}
        </Text>
        <Text style={styles.rowValue}>
          {pingLatencyMs !== null ? `${pingLatencyMs} ms` : 'Check'}
        </Text>
      </Pressable>
    </View>
  );

  const renderCacheSubPage = () => (
    <View style={styles.subContent}>
      <Text style={styles.subSectionPad}>OFFLINE FOOTPRINT</Text>

      <View style={styles.kvRow}>
        <Text style={styles.flatRowTitle}>Cached YouTube Feed</Text>
        <Text style={styles.rowValue}>{cacheSummary.cachedVideosCount} videos</Text>
      </View>
      <View style={styles.kvRow}>
        <Text style={styles.flatRowTitle}>Cached Chat Snapshot</Text>
        <Text style={styles.rowValue}>{cacheSummary.cachedMessagesCount} messages</Text>
      </View>
      <View style={styles.kvRow}>
        <Text style={styles.flatRowTitle}>Submitted Demos</Text>
        <Text style={styles.rowValue}>{cacheSummary.demosCount} items</Text>
      </View>
      <View style={styles.kvRow}>
        <Text style={styles.flatRowTitle}>Saved Stems</Text>
        <Text style={styles.rowValue}>{cacheSummary.savedTracksCount} tracks</Text>
      </View>
      <View style={styles.kvRow}>
        <Text style={styles.flatRowTitle}>Total Cached Size</Text>
        <Text style={[styles.rowValue, { color: Colors.textPrimary }]}>
          {cacheSummary.estimatedKb} KB
        </Text>
      </View>

      <HairlineDivider />

      <Pressable
        onPress={handleClearCache}
        disabled={clearingCache}
        style={({ pressed }) => [styles.flatRow, pressed && styles.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel="Clear local app cache"
      >
        {clearingCache ? (
          <ActivityIndicator size="small" color={Colors.accentRed} />
        ) : (
          <Feather name="trash-2" size={18} color={Colors.accentRed} />
        )}
        <Text style={[styles.flatRowTitle, { color: Colors.accentRed }]}>
          {clearingCache ? 'Clearing Offline Cache...' : 'Clear Offline Cache'}
        </Text>
      </Pressable>

      <Text style={[styles.subHint, { paddingHorizontal: 20 }]}>
        Clears cached media metadata and re-fetches fresh data from the server. Your @{chatId} handle and demos remain safe.
      </Text>
    </View>
  );

  const renderCharterSubPage = () => (
    <View style={styles.subContent}>
      <View style={styles.charterBody}>
        <Text style={styles.charterLead}>100% Creator Ownership. Zero Commission.</Text>
        <Text style={styles.charterPara}>
          Raoprime is built as an independent, non-profit creative house for vocalists, producers, songwriters, and engineers.
        </Text>
        <Text style={styles.charterPara}>
          Any demo, voice memo, or multi-track stem shared in the Studio remains exclusively yours. Artists keep 100% master ownership and publishing rights with zero label lock-in.
        </Text>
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
        {/* Minimalist Editorial Header Bar */}
        <View style={styles.header}>
          <Pressable
            onPress={handleBackPress}
            style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.65 }]}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close Studio Settings"
          >
            <Feather name="arrow-left" size={20} color={Colors.textPrimary} />
          </Pressable>

          <Text style={styles.headerTitle} numberOfLines={1}>
            {SUBPAGE_TITLES[subPage]}
          </Text>
        </View>

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollBody}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {subPage === 'main' ? renderMainIndex() : null}
            {subPage === 'room' ? renderRoomSubPage() : null}
            {subPage === 'audio' ? renderAudioSubPage() : null}
            {subPage === 'server' ? renderServerSubPage() : null}
            {subPage === 'cache' ? renderCacheSubPage() : null}
            {subPage === 'charter' ? renderCharterSubPage() : null}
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
    height: 54,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.background,
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontFamily: Fonts.displaySemiBold,
    fontSize: 19,
    letterSpacing: -0.3,
    color: Colors.textPrimary,
  },
  scrollBody: {
    paddingBottom: Spacing.xxxl + 20,
  },
  accountRow: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  accountMeta: {
    flex: 1,
    gap: 2,
  },
  nameInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  accountName: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
  accountSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  sectionGroup: {
    paddingVertical: 6,
  },
  sectionHeading: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 6,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    letterSpacing: 0.9,
    color: Colors.textMuted,
  },
  sectionHeadingClean: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    letterSpacing: 0.9,
    color: Colors.textMuted,
  },
  flatRow: {
    minHeight: 54,
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  rowPressed: {
    backgroundColor: Colors.surfacePressed,
  },
  flatRowTitle: {
    flex: 1,
    fontFamily: Fonts.bodyMedium,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  flatRowTitleOnly: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  rowValue: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    color: Colors.textSecondary,
    maxWidth: 130,
    fontVariant: ['tabular-nums'],
  },
  inlineStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerVersion: {
    textAlign: 'center',
    paddingVertical: 22,
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textMuted,
  },
  subContent: {
    paddingTop: 4,
  },
  subIntroBlock: {
    paddingHorizontal: 20,
    paddingVertical: 18,
    gap: 4,
  },
  subEyebrow: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10.5,
    letterSpacing: 0.9,
    color: Colors.textMuted,
  },
  subBigHandle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 22,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  subHint: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
  },
  subFormBlock: {
    paddingHorizontal: 20,
    paddingVertical: 18,
    gap: 10,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  cleanInput: {
    flex: 1,
    height: 44,
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    backgroundColor: Colors.surface,
    paddingHorizontal: 14,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  whiteActionBtn: {
    height: 44,
    minWidth: 74,
    paddingHorizontal: 18,
    borderRadius: Radii.md,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whiteActionText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.textInverse,
  },
  errorText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.accentRed,
  },
  subSectionPad: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 6,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    letterSpacing: 0.9,
    color: Colors.textMuted,
  },
  radioRow: {
    minHeight: 58,
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  kvRow: {
    minHeight: 48,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  charterBody: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    gap: 14,
  },
  charterLead: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 18,
    color: Colors.textPrimary,
    letterSpacing: -0.25,
  },
  charterPara: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 14.5,
    lineHeight: 22,
    color: Colors.textSecondary,
  },
});
