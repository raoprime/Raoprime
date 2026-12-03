import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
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
  TactilePressable,
} from './ui-primitives';
import { VerifiedBadge } from './verified-badge';

const SPEED_OPTIONS = [0.85, 1.0, 1.25, 1.5] as const;

const SERVER_MODES: Array<{ mode: ServerMode; label: string }> = [
  { mode: 'production', label: 'Production' },
  { mode: 'local', label: 'Localhost' },
  { mode: 'custom', label: 'Custom URL' },
];

/**
 * Full-Screen Obsidian Studio Settings Experience (`v3.2.0` from-scratch redesign):
 * Modular grouped preference & control plane covering:
 * 1) Hero Artist Session, Verified Identity & Web Portal Sync
 * 2) Room Handle Switcher (paired with Desktop Portal)
 * 3) Soundstage & Playback (Speed rail, Auto-Advance, Mix Lab reset)
 * 4) Experience & Tactile Haptics (live-wired to expo-haptics)
 * 5) Server Target & Live Latency Diagnostics
 * 6) Local Offline Cache Telemetry & Safe Purge
 * 7) Support & Concierge, App Updates & Rights Charter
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

  const [roomInput, setRoomInput] = useState('');
  const [roomError, setRoomError] = useState<string | null>(null);
  const [switchingRoom, setSwitchingRoom] = useState(false);

  const [customUrlInput, setCustomUrlInput] = useState(serverState.customUrl);
  const [pingLatencyMs, setPingLatencyMs] = useState<number | null>(null);
  const [pingStatus, setPingStatus] = useState<string>('Ready');
  const [pinging, setPinging] = useState(false);

  const [copiedPortal, setCopiedPortal] = useState(false);
  const [clearingCache, setClearingCache] = useState(false);
  const [charterExpanded, setCharterExpanded] = useState(false);

  const webRoomUrl = `${serverState.resolvedUrl.replace(/\/+$/, '')}/chat?chat=${encodeURIComponent(chatId)}`;
  const resolvedHost = serverState.resolvedUrl.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const openTicketCount = supportTickets.filter((t) => t.status !== 'resolved').length;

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
    setRoomInput('');
    setRoomError(null);
    setCustomUrlInput(serverState.customUrl);
    setCopiedPortal(false);
    refreshCacheSummary();
    runHealthPing(true);
  }, [isWebSyncOpen, serverState.customUrl, refreshCacheSummary, runHealthPing]);

  const handleClose = () => {
    triggerSelectionHaptic();
    setWebSyncOpen(false);
  };

  const handleCopyPortal = async () => {
    triggerSelectionHaptic();
    await Clipboard.setStringAsync(webRoomUrl);
    setCopiedPortal(true);
    showToast(`Copied @${chatId} portal link`);
    setTimeout(() => setCopiedPortal(false), 1800);
  };

  const handleOpenPortal = async () => {
    triggerSelectionHaptic();
    try {
      await WebBrowser.openBrowserAsync(webRoomUrl);
    } catch {
      Linking.openURL(webRoomUrl).catch(() => showToast('Unable to open web browser'));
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

  return (
    <Modal
      visible={isWebSyncOpen}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={handleClose}
    >
      <ModalSafeContainer style={styles.screenRoot} minTop={8} minBottom={14}>
        {/* Architectural Top Navigation Header */}
        <View style={styles.topHeader}>
          <TactilePressable
            onPress={handleClose}
            style={styles.headerBackBtn}
            accessibilityRole="button"
            accessibilityLabel="Close Studio Settings"
          >
            <Feather name="chevron-left" size={20} color={Colors.textPrimary} />
          </TactilePressable>

          <Text style={styles.headerTitle} numberOfLines={1}>
            Studio Settings
          </Text>

          <View style={styles.headerStatusPill}>
            <LiveStatusDot
              active={isServerOnline || pingLatencyMs !== null}
              color={
                isServerOnline || pingLatencyMs !== null
                  ? Colors.accentGreen
                  : Colors.textMuted
              }
              size={6}
            />
            <Text style={styles.headerStatusText} numberOfLines={1}>
              {pingLatencyMs !== null
                ? `${pingLatencyMs} ms`
                : isServerOnline
                  ? 'Live'
                  : 'Offline'}
            </Text>
          </View>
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
            {/* 0. Hero Session & Portal Sync Card */}
            <View style={styles.heroCard}>
              <View style={styles.heroIdentityRow}>
                <AvatarBadge profile={profile} size={46} />
                <View style={styles.heroMeta}>
                  <View style={styles.heroNameRow}>
                    <Text style={styles.heroName} numberOfLines={1}>
                      {getDisplayName(profile)}
                    </Text>
                    {profile.verified ? (
                      <VerifiedBadge size={14} color={Colors.accentBlue} />
                    ) : null}
                  </View>
                  <Text style={styles.heroHandle} numberOfLines={1} selectable>
                    @{chatId} · {profile.role || 'Indie Vocalist'}
                  </Text>
                </View>

                <TactilePressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    setWebSyncOpen(false);
                    setProfileEditorOpen(true);
                  }}
                  style={styles.heroEditBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Edit artist profile"
                >
                  <Feather name="edit-2" size={12} color={Colors.textPrimary} />
                  <Text style={styles.heroEditText}>Edit</Text>
                </TactilePressable>
              </View>

              <HairlineDivider />

              <View style={styles.portalStrip}>
                <View style={styles.portalMeta}>
                  <Text style={styles.portalCaption}>WEB PORTAL SYNC</Text>
                  <Text
                    style={styles.portalUrl}
                    numberOfLines={1}
                    ellipsizeMode="middle"
                    selectable
                  >
                    {resolvedHost}/chat?chat={chatId}
                  </Text>
                </View>

                <View style={styles.portalBtnGroup}>
                  <TactilePressable
                    onPress={handleCopyPortal}
                    style={styles.miniActionBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Copy web portal link"
                  >
                    <Feather
                      name={copiedPortal ? 'check' : 'copy'}
                      size={13}
                      color={copiedPortal ? Colors.accentGreen : Colors.textPrimary}
                    />
                    <Text
                      style={[
                        styles.miniActionText,
                        copiedPortal && { color: Colors.accentGreen },
                      ]}
                    >
                      {copiedPortal ? 'Copied' : 'Copy'}
                    </Text>
                  </TactilePressable>

                  <TactilePressable
                    onPress={handleOpenPortal}
                    style={styles.miniActionBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Open web portal in browser"
                  >
                    <Feather name="external-link" size={13} color={Colors.textPrimary} />
                    <Text style={styles.miniActionText}>Web</Text>
                  </TactilePressable>
                </View>
              </View>
            </View>

            {/* 1. Room Sync & Switcher */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>ROOM SYNC</Text>
              <View style={styles.groupCard}>
                <View style={styles.cardPadBlock}>
                  <Text style={styles.helperCopy}>
                    Mirror desktop &amp; mobile conversations by joining your existing @handle or pasting a Raoprime chat URL.
                  </Text>

                  <View style={styles.inputActionRow}>
                    <TextInput
                      value={roomInput}
                      onChangeText={(txt) => {
                        setRoomInput(txt);
                        if (roomError) setRoomError(null);
                      }}
                      placeholder="@handle or chat URL"
                      placeholderTextColor={Colors.textMuted}
                      autoCapitalize="none"
                      autoCorrect={false}
                      returnKeyType="go"
                      onSubmitEditing={handleJoinRoom}
                      style={[styles.insetInput, WebInputReset]}
                      accessibilityLabel="Studio room handle or URL"
                    />
                    <TactilePressable
                      onPress={handleJoinRoom}
                      disabled={switchingRoom || !roomInput.trim()}
                      style={[
                        styles.primaryCompactBtn,
                        (!roomInput.trim() || switchingRoom) && styles.btnDisabled,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Join studio room"
                    >
                      {switchingRoom ? (
                        <ActivityIndicator size="small" color={Colors.textInverse} />
                      ) : (
                        <Text style={styles.primaryCompactText}>Join</Text>
                      )}
                    </TactilePressable>
                  </View>

                  {roomError ? <Text style={styles.errorText}>{roomError}</Text> : null}
                </View>
              </View>
            </View>

            {/* 2. Soundstage & Audio */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>SOUNDSTAGE &amp; AUDIO</Text>
              <View style={styles.groupCard}>
                <View style={styles.cardPadBlock}>
                  <View style={styles.rowHeaderPair}>
                    <View style={styles.rowIconWrap}>
                      <Feather name="sliders" size={15} color={Colors.textSecondary} />
                    </View>
                    <View style={styles.rowCopyCol}>
                      <Text style={styles.rowTitle}>Stem Playback Speed</Text>
                      <Text style={styles.rowSub}>Applied across all 4-stem showcases</Text>
                    </View>
                    <Text style={styles.valueTag}>{playbackRate}x</Text>
                  </View>

                  <View style={styles.segmentRail}>
                    {SPEED_OPTIONS.map((rate) => {
                      const active = playbackRate === rate;
                      return (
                        <Pressable
                          key={rate}
                          onPress={() => setPlaybackSpeed(rate)}
                          style={[styles.segmentPill, active && styles.segmentPillActive]}
                          accessibilityRole="button"
                          accessibilityLabel={`Playback speed ${rate}x`}
                        >
                          <Text
                            style={[
                              styles.segmentText,
                              active && styles.segmentTextActive,
                            ]}
                          >
                            {rate}x
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <HairlineDivider />

                <View style={styles.settingSwitchRow}>
                  <View style={styles.rowIconWrap}>
                    <Feather name="skip-forward" size={15} color={Colors.textSecondary} />
                  </View>
                  <View style={styles.rowCopyCol}>
                    <Text style={styles.rowTitle}>Auto-Advance Stems</Text>
                    <Text style={styles.rowSub}>
                      Play next studio showcase when track ends
                    </Text>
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

                <HairlineDivider />

                <Pressable
                  onPress={() => resetMixer()}
                  style={({ pressed }) => [styles.menuRow, pressed && styles.rowPressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Reset 4-stem Mix Lab levels"
                >
                  <View style={styles.rowIconWrap}>
                    <Feather name="rotate-ccw" size={15} color={Colors.textSecondary} />
                  </View>
                  <View style={styles.rowCopyCol}>
                    <Text style={styles.rowTitle}>Reset Mix Lab Balance</Text>
                    <Text style={styles.rowSub}>
                      Restore Melody, Chords, Bass &amp; Foley faders
                    </Text>
                  </View>
                  <Text style={styles.rowRightLabel}>Reset</Text>
                  <Feather name="chevron-right" size={15} color={Colors.textMuted} />
                </Pressable>
              </View>
            </View>

            {/* 3. Experience & Haptics */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>EXPERIENCE &amp; FEEDBACK</Text>
              <View style={styles.groupCard}>
                <View style={styles.settingSwitchRow}>
                  <View style={styles.rowIconWrap}>
                    <Feather name="smartphone" size={15} color={Colors.textSecondary} />
                  </View>
                  <View style={styles.rowCopyCol}>
                    <Text style={styles.rowTitle}>Tactile Haptics</Text>
                    <Text style={styles.rowSub}>
                      Subtle feedback on tabs, faders &amp; gestures
                    </Text>
                  </View>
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
            </View>

            {/* 4. Server & Network Diagnostics */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>SERVER &amp; DIAGNOSTICS</Text>
              <View style={styles.groupCard}>
                <View style={styles.cardPadBlock}>
                  <View style={styles.segmentRail}>
                    {SERVER_MODES.map((item) => {
                      const active = serverState.mode === item.mode;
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
                          style={[styles.segmentPill, active && styles.segmentPillActive]}
                          accessibilityRole="button"
                          accessibilityLabel={`Switch server to ${item.label}`}
                        >
                          <Text
                            style={[
                              styles.segmentText,
                              active && styles.segmentTextActive,
                            ]}
                          >
                            {item.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {serverState.mode === 'custom' ? (
                    <View style={styles.inputActionRow}>
                      <TextInput
                        value={customUrlInput}
                        onChangeText={setCustomUrlInput}
                        placeholder="https://studio.example.com"
                        placeholderTextColor={Colors.textMuted}
                        autoCapitalize="none"
                        autoCorrect={false}
                        style={[styles.insetInput, WebInputReset]}
                        accessibilityLabel="Custom studio server URL"
                      />
                      <TactilePressable
                        onPress={() => {
                          triggerSelectionHaptic();
                          switchServerMode('custom', customUrlInput);
                        }}
                        style={styles.primaryCompactBtn}
                        accessibilityRole="button"
                        accessibilityLabel="Apply custom server URL"
                      >
                        <Text style={styles.primaryCompactText}>Save</Text>
                      </TactilePressable>
                    </View>
                  ) : null}
                </View>

                <HairlineDivider />

                <View style={styles.telemetryRow}>
                  <View style={styles.rowIconWrap}>
                    <Feather name="server" size={15} color={Colors.textSecondary} />
                  </View>
                  <View style={styles.rowCopyCol}>
                    <Text style={styles.telemetryHost} numberOfLines={1}>
                      {resolvedHost}
                    </Text>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      {pingStatus}
                    </Text>
                  </View>

                  <TactilePressable
                    onPress={() => runHealthPing(false)}
                    disabled={pinging}
                    style={styles.secondaryPillBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Test studio server ping latency"
                  >
                    {pinging ? (
                      <ActivityIndicator size="small" color={Colors.textPrimary} />
                    ) : (
                      <>
                        <Feather name="activity" size={13} color={Colors.textPrimary} />
                        <Text style={styles.secondaryPillText}>Test Ping</Text>
                      </>
                    )}
                  </TactilePressable>
                </View>
              </View>
            </View>

            {/* 5. Offline Cache & Storage */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>STORAGE &amp; CACHE</Text>
              <View style={styles.groupCard}>
                <View style={styles.telemetryRow}>
                  <View style={styles.rowIconWrap}>
                    <Feather name="hard-drive" size={15} color={Colors.textSecondary} />
                  </View>
                  <View style={styles.rowCopyCol}>
                    <Text style={styles.rowTitle}>Offline Snapshot Cache</Text>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      {cacheSummary.cachedVideosCount} videos · {cacheSummary.cachedMessagesCount} msgs · {cacheSummary.estimatedKb} KB
                    </Text>
                  </View>

                  <TactilePressable
                    onPress={handleClearCache}
                    disabled={clearingCache}
                    style={styles.secondaryPillBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Clear local app cache"
                  >
                    {clearingCache ? (
                      <ActivityIndicator size="small" color={Colors.textPrimary} />
                    ) : (
                      <>
                        <Feather name="trash-2" size={13} color={Colors.textPrimary} />
                        <Text style={styles.secondaryPillText}>Clear</Text>
                      </>
                    )}
                  </TactilePressable>
                </View>
              </View>
            </View>

            {/* 6. Support, Updates & Charter */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>SUPPORT &amp; STUDIO</Text>
              <View style={styles.groupCard}>
                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    setWebSyncOpen(false);
                    openSupportCenter();
                  }}
                  style={({ pressed }) => [styles.menuRow, pressed && styles.rowPressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Open Studio Support Center"
                >
                  <View style={styles.rowIconWrap}>
                    <Feather name="headphones" size={15} color={Colors.textSecondary} />
                  </View>
                  <Text style={styles.menuRowTitle}>Support &amp; Concierge</Text>
                  {openTicketCount > 0 ? (
                    <View style={styles.countBadge}>
                      <Text style={styles.countBadgeText}>{openTicketCount} open</Text>
                    </View>
                  ) : (
                    <Text style={styles.rowRightLabel}>Desk Online</Text>
                  )}
                  <Feather name="chevron-right" size={15} color={Colors.textMuted} />
                </Pressable>

                <HairlineDivider />

                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    setWebSyncOpen(false);
                    checkAppUpdate(true);
                  }}
                  style={({ pressed }) => [styles.menuRow, pressed && styles.rowPressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Check for app updates"
                >
                  <View style={styles.rowIconWrap}>
                    <Feather
                      name="download-cloud"
                      size={15}
                      color={isUpdateAvailable ? Colors.accentBlue : Colors.textSecondary}
                    />
                  </View>
                  <Text style={styles.menuRowTitle}>App Updates</Text>
                  <Text
                    style={[
                      styles.rowRightLabel,
                      isUpdateAvailable && { color: Colors.accentBlue },
                    ]}
                  >
                    {isUpdateAvailable && updateInfo
                      ? `v${updateInfo.latestVersion} Ready`
                      : `v${APP_VERSION}`}
                  </Text>
                  <Feather name="chevron-right" size={15} color={Colors.textMuted} />
                </Pressable>

                <HairlineDivider />

                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    setCharterExpanded((v) => !v);
                  }}
                  style={({ pressed }) => [styles.menuRow, pressed && styles.rowPressed]}
                  accessibilityRole="button"
                  accessibilityLabel="View Artist Rights Charter"
                >
                  <View style={styles.rowIconWrap}>
                    <Feather name="shield" size={15} color={Colors.textSecondary} />
                  </View>
                  <Text style={styles.menuRowTitle}>Artist Rights Charter</Text>
                  <Text style={styles.rowRightLabel}>100% Rights</Text>
                  <Feather
                    name={charterExpanded ? 'chevron-up' : 'chevron-down'}
                    size={15}
                    color={Colors.textMuted}
                  />
                </Pressable>

                {charterExpanded ? (
                  <View style={styles.charterBox}>
                    <Text style={styles.charterCopy}>
                      Raoprime is a zero-commission non-profit music collective. Artists retain 100% master ownership, stems, and publishing royalties — never surrender your creative rights.
                    </Text>
                  </View>
                ) : null}

                <HairlineDivider />

                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    WebBrowser.openBrowserAsync('https://www.youtube.com/@raoprime').catch(() => {});
                  }}
                  style={({ pressed }) => [styles.menuRow, pressed && styles.rowPressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Open @raoprime on YouTube"
                >
                  <View style={styles.rowIconWrap}>
                    <Feather name="youtube" size={15} color={Colors.textSecondary} />
                  </View>
                  <Text style={styles.menuRowTitle}>@raoprime Channel</Text>
                  <Text style={styles.rowRightLabel}>YouTube</Text>
                  <Feather name="external-link" size={14} color={Colors.textMuted} />
                </Pressable>
              </View>
            </View>

            {/* Architectural Signature Footer */}
            <Text style={styles.buildSignature}>
              RAOPRIME STUDIO · v{APP_VERSION} · @{chatId}
            </Text>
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
  topHeader: {
    height: 54,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.background,
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
  },
  headerBackBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontFamily: Fonts.displaySemiBold,
    fontSize: 18,
    letterSpacing: -0.3,
    color: Colors.textPrimary,
  },
  headerStatusPill: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerStatusText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxxl + 24,
    gap: Spacing.xl,
  },
  heroCard: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: Colors.hairlineStrong,
    backgroundColor: Colors.surface,
    padding: Spacing.lg,
    gap: 14,
  },
  heroIdentityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroMeta: {
    flex: 1,
    gap: 2,
  },
  heroNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  heroName: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16.5,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
  heroHandle: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  heroEditBtn: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  heroEditText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  portalStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  portalMeta: {
    flex: 1,
    gap: 2,
  },
  portalCaption: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9.5,
    letterSpacing: 0.9,
    color: Colors.textMuted,
  },
  portalUrl: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  portalBtnGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniActionBtn: {
    height: 30,
    paddingHorizontal: 10,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  miniActionText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
    color: Colors.textPrimary,
  },
  sectionBlock: {
    gap: 8,
  },
  sectionLabel: {
    paddingHorizontal: 4,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10.5,
    letterSpacing: 1.1,
    color: Colors.textMuted,
  },
  groupCard: {
    borderRadius: Radii.lg,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
  },
  cardPadBlock: {
    padding: 14,
    gap: 12,
  },
  helperCopy: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    lineHeight: 18,
    color: Colors.textSecondary,
  },
  inputActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  insetInput: {
    flex: 1,
    height: 42,
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    backgroundColor: '#0A0A0D',
    paddingHorizontal: 12,
    fontFamily: Fonts.bodyRegular,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  primaryCompactBtn: {
    height: 42,
    minWidth: 72,
    paddingHorizontal: 16,
    borderRadius: Radii.md,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryCompactText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textInverse,
  },
  btnDisabled: {
    opacity: 0.42,
  },
  errorText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.accentRed,
  },
  rowHeaderPair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  rowIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCopyCol: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  rowSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    lineHeight: 16,
    color: Colors.textSecondary,
  },
  valueTag: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  segmentRail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 3,
    borderRadius: Radii.md,
    backgroundColor: '#0A0A0D',
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  segmentPill: {
    flex: 1,
    height: 34,
    borderRadius: Radii.sm - 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentPillActive: {
    backgroundColor: Colors.accentWhite,
  },
  segmentText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  segmentTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textInverse,
  },
  settingSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  rowPressed: {
    backgroundColor: Colors.surfacePressed,
  },
  menuRowTitle: {
    flex: 1,
    fontFamily: Fonts.bodyMedium,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  rowRightLabel: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  telemetryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  telemetryHost: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  secondaryPillBtn: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryPillText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accentGreenSoft,
  },
  countBadgeText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.accentGreen,
  },
  charterBox: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 2,
  },
  charterCopy: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    lineHeight: 18.5,
    color: Colors.textSecondary,
    backgroundColor: '#0B0B0F',
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    padding: 12,
  },
  buildSignature: {
    textAlign: 'center',
    fontFamily: Fonts.bodyMedium,
    fontSize: 10.5,
    letterSpacing: 0.9,
    color: Colors.textMuted,
    paddingTop: Spacing.xs,
  },
});
