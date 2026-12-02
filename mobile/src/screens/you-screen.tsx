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
 * Decluttered Studio Profile & Support Hub (`v3.1.1`):
 * Clean full-width Identity Header (zero overlap or vertical slicing on 360px screens) ->
 * Compact 2-Stat Studio Summary Strip -> Signature Raoprime Red Priority Support Card ->
 * Crisp 3-Row Preferences Group.
 */
export function YouScreen() {
  const {
    chatId,
    profile,
    serverState,
    isServerOnline,
    setActiveTab,
    setProfileEditorOpen,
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
  }, [serverState.resolvedUrl, syncServerDemos, refreshSupportTickets]);

  const openTicketCount = useMemo(
    () => supportTickets.filter((t) => t.status !== 'resolved').length,
    [supportTickets],
  );

  const shareHandle = async () => {
    triggerSelectionHaptic();
    const url = `${serverState.resolvedUrl}/chat?chat=${encodeURIComponent(chatId)}`;
    await Clipboard.setStringAsync(url);
    showToast(`Copied @${chatId} link`);
  };

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {/* 1. Spacious Architectural Identity Header (zero squeeze on 360px width) */}
      <View style={styles.identityCard}>
        <View style={styles.identityTopRow}>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setProfileEditorOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Edit profile photo and details"
          >
            <AvatarBadge profile={profile} size={56} />
          </Pressable>

          <View style={styles.identityMeta}>
            <View style={styles.nameRow}>
              <Text style={styles.heroName} numberOfLines={2}>
                {getDisplayName(profile)}
              </Text>
              {profile.verified ? <VerifiedBadge size={15} color={Colors.accentBlue} /> : null}
            </View>
            <Text style={styles.handleLine} numberOfLines={1} selectable>
              @{chatId} · {profile.role || 'Indie Vocalist'}
            </Text>
            {profile.bio ? (
              <Text style={styles.bioLine} numberOfLines={2}>
                {profile.bio}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.identityActionsRow}>
          <TactilePressable
            onPress={() => {
              triggerSelectionHaptic();
              setProfileEditorOpen(true);
            }}
            style={styles.actionPillBtn}
            accessibilityRole="button"
            accessibilityLabel="Edit artist profile"
          >
            <Feather name="edit-2" size={13} color={Colors.textPrimary} />
            <Text style={styles.actionPillText}>Edit Profile</Text>
          </TactilePressable>

          <TactilePressable
            onPress={shareHandle}
            style={styles.actionPillBtn}
            accessibilityRole="button"
            accessibilityLabel="Copy room handle link"
          >
            <Feather name="share-2" size={13} color={Colors.textSecondary} />
            <Text style={styles.actionPillTextMuted}>Share Link</Text>
          </TactilePressable>
        </View>
      </View>

      {/* 2. Compact 2-Metric Studio Summary */}
      <View style={styles.statsCard}>
        <TactilePressable
          onPress={() => {
            triggerSelectionHaptic();
            setActiveTab('music');
          }}
          style={styles.statCell}
          accessibilityRole="button"
          accessibilityLabel="Open Music and studio stems"
        >
          <View style={styles.statTop}>
            <Text style={styles.statNumber}>{savedTrackIds.length || tracks.length}</Text>
            <Feather name="disc" size={14} color={Colors.brandRed} />
          </View>
          <Text style={styles.statLabel}>Studio Stems</Text>
        </TactilePressable>

        <View style={styles.verticalRule} />

        <TactilePressable
          onPress={() => {
            triggerSelectionHaptic();
            setActiveTab('demo');
          }}
          style={styles.statCell}
          accessibilityRole="button"
          accessibilityLabel="Open submitted demos"
        >
          <View style={styles.statTop}>
            <Text style={styles.statNumber}>{submittedDemos.length}</Text>
            {submittedDemos.length > 0 ? (
              <View style={styles.activeDot} />
            ) : (
              <Feather name="upload-cloud" size={14} color={Colors.textMuted} />
            )}
          </View>
          <Text style={styles.statLabel}>Demos Sent</Text>
        </TactilePressable>
      </View>

      {/* 3. Signature Priority Studio Support Card (collision-free header on 360px) */}
      <View style={styles.supportHeroCard}>
        <View style={styles.supportTopRow}>
          <View style={styles.supportStatusCluster}>
            <LiveStatusDot
              active={isServerOnline}
              color={isServerOnline ? Colors.accentGreen : Colors.textMuted}
              size={6}
            />
            <Text style={styles.supportStatusLabel} numberOfLines={1}>
              {isServerOnline ? 'STUDIO SUPPORT · ONLINE' : 'SUPPORT · RECONNECTING'}
            </Text>
          </View>

          <View style={styles.slaPill}>
            <Text style={styles.slaText}>
              {openTicketCount > 0
                ? `${openTicketCount} Active`
                : '< 2h SLA'}
            </Text>
          </View>
        </View>

        <View style={styles.supportMainRow}>
          <View style={styles.supportBadgeIcon}>
            <Feather name="headphones" size={19} color={Colors.brandRed} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text style={styles.supportTitle}>Support &amp; Concierge</Text>
            <Text style={styles.supportSub}>
              Live diagnostics, priority tickets &amp; direct producer escalation
            </Text>
          </View>
        </View>

        <View style={styles.supportCtaRow}>
          <TactilePressable
            onPress={() => {
              triggerSelectionHaptic();
              openSupportCenter();
            }}
            style={styles.supportPrimaryBtn}
            accessibilityRole="button"
            accessibilityLabel="Open Studio Support Center"
          >
            <Feather name="life-buoy" size={15} color={Colors.textInverse} />
            <Text style={styles.supportPrimaryText}>Get Support</Text>
            <Feather name="arrow-up-right" size={14} color={Colors.textInverse} />
          </TactilePressable>

          <TactilePressable
            onPress={() => {
              triggerSelectionHaptic();
              setActiveTab('chat', { nested: true });
            }}
            style={styles.supportSecondaryBtn}
            accessibilityRole="button"
            accessibilityLabel="Open Live Producer Chat"
          >
            <Feather name="message-circle" size={14} color={Colors.textPrimary} />
            <Text style={styles.supportSecondaryText}>Live Chat</Text>
          </TactilePressable>
        </View>
      </View>

      {/* 4. Quiet 3-Row Preferences & Studio Links */}
      <View style={styles.menuCard}>
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setWebSyncOpen(true);
          }}
          style={({ pressed }) => [styles.menuRow, pressed && styles.menuPressed]}
          accessibilityRole="button"
          accessibilityLabel="Sync Web and Studio Room"
        >
          <Feather name="sliders" size={17} color={Colors.textSecondary} />
          <Text style={styles.menuTitle}>Web &amp; Room Sync</Text>
          <Text style={styles.menuRightValue} numberOfLines={1}>
            @{chatId}
          </Text>
          <Feather name="chevron-right" size={16} color={Colors.textMuted} />
        </Pressable>

        <HairlineDivider />

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            checkAppUpdate(true);
          }}
          style={({ pressed }) => [styles.menuRow, pressed && styles.menuPressed]}
          accessibilityRole="button"
          accessibilityLabel="Check for app updates"
        >
          <Feather
            name="download-cloud"
            size={17}
            color={isUpdateAvailable ? Colors.brandRed : Colors.textSecondary}
          />
          <Text style={styles.menuTitle}>App Updates</Text>
          <Text
            style={[
              styles.menuRightValue,
              isUpdateAvailable && { color: Colors.brandRed, fontFamily: Fonts.bodySemiBold },
            ]}
            numberOfLines={1}
          >
            {isUpdateAvailable && updateInfo
              ? `v${updateInfo.latestVersion} Ready`
              : `v${APP_VERSION}`}
          </Text>
          <Feather name="chevron-right" size={16} color={Colors.textMuted} />
        </Pressable>

        <HairlineDivider />

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            WebBrowser.openBrowserAsync('https://www.youtube.com/@raoprime').catch(() => {});
          }}
          style={({ pressed }) => [styles.menuRow, pressed && styles.menuPressed]}
          accessibilityRole="button"
          accessibilityLabel="Open Raoprime YouTube Channel"
        >
          <Feather name="youtube" size={17} color={Colors.brandRed} />
          <Text style={styles.menuTitle}>@raoprime Channel</Text>
          <Text style={styles.menuRightValue} numberOfLines={1}>
            YouTube
          </Text>
          <Feather name="external-link" size={15} color={Colors.textMuted} />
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
    paddingTop: Spacing.lg,
    paddingBottom: 52,
    gap: Spacing.lg,
  },
  identityCard: {
    paddingHorizontal: Spacing.lg,
    gap: 12,
  },
  identityTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  identityMeta: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroName: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 20,
    lineHeight: 26,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  handleLine: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    lineHeight: 18,
    color: Colors.textSecondary,
  },
  bioLine: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    lineHeight: 18,
    color: Colors.textMuted,
    marginTop: 1,
  },
  identityActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  actionPillBtn: {
    flex: 1,
    height: 36,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  actionPillText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  actionPillTextMuted: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  statsCard: {
    marginHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radii.lg,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    backgroundColor: Colors.surface,
    paddingVertical: 13,
  },
  statCell: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    gap: 3,
  },
  statTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statNumber: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 20,
    lineHeight: 24,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  statLabel: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    lineHeight: 16,
    color: Colors.textSecondary,
  },
  activeDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.accentGreen,
  },
  verticalRule: {
    width: HairlineWidth,
    height: 34,
    backgroundColor: Colors.hairline,
  },
  supportHeroCard: {
    marginHorizontal: Spacing.lg,
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: Colors.surface,
    padding: Spacing.lg,
    gap: 14,
  },
  supportTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  supportStatusCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    minWidth: 0,
  },
  supportStatusLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.45,
    color: Colors.textSecondary,
  },
  slaPill: {
    flexShrink: 0,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
  },
  slaText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 10.5,
    lineHeight: 14,
    color: Colors.textPrimary,
  },
  supportMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  supportBadgeIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.brandRedSoft,
    borderWidth: HairlineWidth,
    borderColor: Colors.brandRedBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  supportTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 17.5,
    lineHeight: 22,
    color: Colors.textPrimary,
    letterSpacing: -0.25,
  },
  supportSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    lineHeight: 17.5,
    color: Colors.textSecondary,
  },
  supportCtaRow: {
    flexDirection: 'row',
    gap: 10,
  },
  supportPrimaryBtn: {
    flex: 1.4,
    height: 42,
    borderRadius: Radii.md,
    backgroundColor: Colors.accentWhite,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  supportPrimaryText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.textInverse,
  },
  supportSecondaryBtn: {
    flex: 1,
    height: 42,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  supportSecondaryText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  menuCard: {
    marginHorizontal: Spacing.lg,
    borderRadius: Radii.lg,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.lg,
    minHeight: 52,
    paddingVertical: 14,
  },
  menuPressed: {
    backgroundColor: Colors.surfacePressed,
  },
  menuTitle: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 14,
    lineHeight: 19,
    color: Colors.textPrimary,
    flexShrink: 0,
  },
  menuRightValue: {
    flex: 1,
    minWidth: 0,
    textAlign: 'right',
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    lineHeight: 17,
    color: Colors.textSecondary,
    marginLeft: 8,
  },
});
