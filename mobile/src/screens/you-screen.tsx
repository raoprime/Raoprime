import React, { useEffect, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { APP_VERSION } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { Colors, Fonts, HairlineWidth, Radii, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { getDisplayName } from '../utils/message-helpers';
import { AvatarBadge } from '../components/avatar-badge';
import { HairlineDivider, LiveStatusDot, TactilePressable } from '../components/ui-primitives';
import { VerifiedBadge } from '../components/verified-badge';

/**
 * YouScreen — Open Instagram / YouTube clean artist hub (v4.0.0).
 *
 * Pure `#08080A` open canvas with full-bleed hairline rules, slim tonal utility links,
 * bare geometric icons, and edge-to-edge drill-down rows. Zero card wrappers or pill clutter.
 */
export function YouScreen() {
  const {
    chatId,
    profile,
    serverState,
    isServerOnline,
    authUser,
    setActiveTab,
    setProfileEditorOpen,
    setAuthSheetOpen,
    setWebSyncOpen,
    openSupportCenter,
    supportTickets,
    refreshSupportTickets,
    updateInfo,
    isUpdateAvailable,
    checkAppUpdate,
    showToast,
  } = useApp();
  const { tracks } = useAudioStudio();
  const { submittedDemos, savedTrackIds, syncServerDemos } = useArtistLibrary(chatId);

  useEffect(() => {
    syncServerDemos(serverState.resolvedUrl);
    refreshSupportTickets();
  }, [refreshSupportTickets, serverState.resolvedUrl, syncServerDemos]);

  const displayName = getDisplayName(profile);
  const openTicketsCount = useMemo(
    () => supportTickets.filter((t) => t.status === 'open').length,
    [supportTickets],
  );
  const savedCount = savedTrackIds.length;
  const webRoomUrl = `${serverState.resolvedUrl.replace(/\/+$/, '')}/chat?room=${encodeURIComponent(chatId)}`;

  const handleShareProfile = async () => {
    triggerSelectionHaptic();
    try {
      await Clipboard.setStringAsync(webRoomUrl);
      showToast(`Studio handle @${chatId} copied`);
    } catch {
      showToast(`@${chatId}`);
    }
  };

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {/* ── Open Identity Header ───────────────────────────────────────── */}
      <View style={styles.identitySection}>
        <View style={styles.identityHeaderRow}>
          <TactilePressable
            onPress={() => {
              triggerSelectionHaptic();
              setProfileEditorOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Edit profile photo and details"
          >
            <AvatarBadge profile={profile} size={64} />
          </TactilePressable>

          <View style={styles.identityMeta}>
            <View style={styles.nameRow}>
              <Text style={styles.heroName} numberOfLines={2}>
                {displayName}
              </Text>
              {profile.verified ? <VerifiedBadge size={16} color={Colors.accentBlue} /> : null}
            </View>
            <Text style={styles.handleLine}>
              @{authUser ? authUser.username : chatId}
              {profile.role ? ` · ${profile.role}` : ''}
            </Text>
          </View>
        </View>

        {profile.bio ? (
          <Text style={styles.bioLine} numberOfLines={3}>
            {profile.bio}
          </Text>
        ) : null}

        {/* Slim Instagram-style borderless tonal utility actions */}
        <View style={styles.actionStrip}>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setProfileEditorOpen(true);
            }}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.actionBtnPressed]}
            accessibilityRole="button"
            accessibilityLabel="Edit artist profile"
          >
            <Text style={styles.actionBtnText} numberOfLines={1}>
              Edit profile
            </Text>
          </Pressable>

          <Pressable
            onPress={handleShareProfile}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.actionBtnPressed]}
            accessibilityRole="button"
            accessibilityLabel="Copy room handle link"
          >
            <Text style={styles.actionBtnText} numberOfLines={1}>
              Share ID
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setAuthSheetOpen(true);
            }}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.actionBtnPressed]}
            accessibilityRole="button"
            accessibilityLabel={authUser ? `Signed in as ${authUser.username}` : 'Sign in or create account'}
          >
            <Text style={styles.actionBtnText} numberOfLines={1}>
              {authUser ? `@${authUser.username}` : 'Sign in'}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* ── Open Hairline Metric Bar ───────────────────────────────────── */}
      <HairlineDivider />
      <View style={styles.metricsBar}>
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setActiveTab('music');
          }}
          style={({ pressed }) => [styles.metricCell, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="Open Music and studio stems"
        >
          <Text style={styles.metricNumber}>{tracks.length}</Text>
          <Text style={styles.metricLabel}>
            {savedCount > 0 ? `Stems · ${savedCount} saved` : 'Studio Stems'}
          </Text>
        </Pressable>

        <View style={styles.metricDivider} />

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setActiveTab('demo');
          }}
          style={({ pressed }) => [styles.metricCell, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="Open submitted demos"
        >
          <Text style={styles.metricNumber}>{submittedDemos.length}</Text>
          <Text style={styles.metricLabel}>Demos Sent</Text>
        </Pressable>
      </View>
      <HairlineDivider />

      {/* ── Support & Studio Section (Open Edge-to-Edge Rows) ──────────── */}
      <View style={styles.listSection}>
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setAuthSheetOpen(true);
          }}
          style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="Manage username account and password"
        >
          <Feather name="user-check" size={20} color={authUser ? Colors.accentGreen : Colors.textPrimary} />
          <View style={styles.rowTextWrap}>
            <Text style={styles.rowTitle}>
              {authUser ? `@${authUser.username} · Account` : 'Sign in / Create @username'}
            </Text>
            <Text style={styles.rowSub} numberOfLines={1}>
              {authUser ? 'Password & cross-device chat sync active' : 'Sync studio chats across web & phone'}
            </Text>
          </View>
          <Feather name="chevron-right" size={18} color={Colors.textMuted} />
        </Pressable>

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            openSupportCenter();
          }}
          style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="Open Studio Support Center"
        >
          <Feather name="headphones" size={20} color={Colors.textPrimary} />
          <View style={styles.rowTextWrap}>
            <Text style={styles.rowTitle}>Support & concierge</Text>
            <View style={styles.statusSubRow}>
              <LiveStatusDot
                color={isServerOnline ? Colors.accentGreen : Colors.textMuted}
                size={6}
                active={isServerOnline}
              />
              <Text style={styles.rowSub}>
                {openTicketsCount > 0
                  ? `${openTicketsCount} open · < 2h response`
                  : isServerOnline
                    ? 'Desk online · < 2h response'
                    : 'Reconnecting · < 2h response'}
              </Text>
            </View>
          </View>
          <Feather name="chevron-right" size={18} color={Colors.textMuted} />
        </Pressable>

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setActiveTab('chat');
          }}
          style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="Open Live Producer Chat"
        >
          <Feather name="message-circle" size={20} color={Colors.textPrimary} />
          <View style={styles.rowTextWrap}>
            <Text style={styles.rowTitle}>Producer chat</Text>
            <Text style={styles.rowSub} numberOfLines={1}>
              {isServerOnline ? 'Direct room active' : 'Messages queue offline'}
            </Text>
          </View>
          <Feather name="chevron-right" size={18} color={Colors.textMuted} />
        </Pressable>
      </View>

      <HairlineDivider />

      {/* ── System & Links (Open YouTube-Style List) ───────────────────── */}
      <View style={styles.listSection}>
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setWebSyncOpen(true);
          }}
          style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="Open Studio Settings"
        >
          <Feather name="settings" size={20} color={Colors.textPrimary} />
          <View style={styles.rowTextWrap}>
            <Text style={styles.rowTitle}>Settings</Text>
            <Text style={styles.rowSub} numberOfLines={1}>
              Room sync, playback & storage
            </Text>
          </View>
          <Feather name="chevron-right" size={18} color={Colors.textMuted} />
        </Pressable>

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            checkAppUpdate(true);
          }}
          style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="Check for app updates"
        >
          <Feather name="download-cloud" size={20} color={Colors.textPrimary} />
          <View style={styles.rowTextWrap}>
            <Text style={styles.rowTitle}>App updates</Text>
          </View>
          <Text
            style={[
              styles.rowRightValue,
              isUpdateAvailable && { color: Colors.accentBlue },
            ]}
          >
            {isUpdateAvailable && updateInfo
              ? `v${updateInfo.latestVersion} Ready`
              : `v${APP_VERSION}`}
          </Text>
          <Feather name="chevron-right" size={18} color={Colors.textMuted} />
        </Pressable>

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            WebBrowser.openBrowserAsync('https://www.youtube.com/@raoprime').catch(() => {});
          }}
          style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel="Open Raoprime YouTube Channel"
        >
          <Feather name="youtube" size={20} color={Colors.textPrimary} />
          <View style={styles.rowTextWrap}>
            <Text style={styles.rowTitle}>@raoprime Channel</Text>
          </View>
          <Text style={styles.rowRightValue}>YouTube</Text>
          <Feather name="external-link" size={16} color={Colors.textMuted} />
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  container: {
    paddingBottom: 112,
  },
  identitySection: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.lg,
    gap: Spacing.md,
  },
  identityHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  identityMeta: {
    flex: 1,
    gap: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroName: {
    flexShrink: 1,
    fontSize: 20,
    lineHeight: 26,
    fontFamily: Fonts.displaySemiBold,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  handleLine: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
  },
  bioLine: {
    fontSize: 13.5,
    lineHeight: 19,
    fontFamily: Fonts.bodyRegular,
    color: '#D4D4DC',
  },
  actionStrip: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 2,
  },
  actionBtn: {
    flex: 1,
    height: 34,
    borderRadius: Radii.sm,
    backgroundColor: '#191920',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  actionBtnPressed: {
    backgroundColor: '#23232C',
  },
  actionBtnText: {
    fontSize: 13,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textPrimary,
  },
  metricsBar: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricCell: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  metricNumber: {
    fontSize: 18,
    lineHeight: 22,
    fontFamily: Fonts.displaySemiBold,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  metricLabel: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
  },
  metricDivider: {
    width: HairlineWidth,
    height: 28,
    backgroundColor: Colors.hairline,
  },
  listSection: {
    paddingVertical: 4,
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
  rowSub: {
    fontSize: 12.5,
    lineHeight: 17,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
  },
  statusSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowRightValue: {
    fontSize: 13,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
  },
});
