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
 * Decluttered Studio Profile & Support Hub (`v3.1.0`):
 * Zero redundant music carousels or duplicate rows — strictly balanced around:
 * 1) Clean Monochrome Identity Header + Edit / Share ID
 * 2) Compact 2-Stat Studio Summary Strip (links directly to Music / Submit)
 * 3) Signature Priority Studio Support Card (Concierge Hub + Live Desk Chat)
 * 4) Quiet 3-Row Preferences & Sync Block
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
      {/* 1. Calm Architectural Identity Header */}
      <View style={styles.identityCard}>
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
            <Text style={styles.heroName} numberOfLines={1}>
              {getDisplayName(profile)}
            </Text>
            {profile.verified ? <VerifiedBadge size={15} color={Colors.accentBlue} /> : null}
          </View>
          <Text style={styles.handleLine} numberOfLines={1} selectable>
            @{chatId} · {profile.role || 'Indie Vocalist'}
          </Text>
          {profile.bio ? (
            <Text style={styles.bioLine} numberOfLines={1}>
              {profile.bio}
            </Text>
          ) : null}
        </View>

        <View style={styles.identityActions}>
          <TactilePressable
            onPress={shareHandle}
            style={styles.iconCircleBtn}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Copy room handle link"
          >
            <Feather name="share-2" size={14} color={Colors.textPrimary} />
          </TactilePressable>

          <TactilePressable
            onPress={() => {
              triggerSelectionHaptic();
              setProfileEditorOpen(true);
            }}
            style={styles.editPillBtn}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Edit artist profile"
          >
            <Text style={styles.editPillText}>Edit</Text>
          </TactilePressable>
        </View>
      </View>

      {/* 2. Compact 2-Metric Studio Summary (replaces redundant carousels) */}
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
            <Feather name="disc" size={13} color={Colors.textMuted} />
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
              <Feather name="upload-cloud" size={13} color={Colors.textMuted} />
            )}
          </View>
          <Text style={styles.statLabel}>Demos Sent</Text>
        </TactilePressable>
      </View>

      {/* 3. Signature High-Level Studio Support Hub Card */}
      <View style={styles.supportHeroCard}>
        <View style={styles.supportTopRow}>
          <View style={styles.supportStatusCluster}>
            <LiveStatusDot
              active={isServerOnline}
              color={isServerOnline ? Colors.accentGreen : Colors.textMuted}
              size={6}
            />
            <Text style={styles.supportStatusLabel}>
              {isServerOnline ? 'STUDIO SUPPORT · ONLINE' : 'SUPPORT · RECONNECTING'}
            </Text>
          </View>

          <View style={styles.slaPill}>
            <Text style={styles.slaText}>
              {openTicketCount > 0
                ? `${openTicketCount} Active ${openTicketCount === 1 ? 'Ticket' : 'Tickets'}`
                : '< 2h Response'}
            </Text>
          </View>
        </View>

        <View style={styles.supportMainRow}>
          <View style={styles.supportBadgeIcon}>
            <Feather name="headphones" size={19} color={Colors.textPrimary} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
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
              setActiveTab('chat');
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

      {/* 4. Quiet 3-Row Preferences & Studio Links (Zero Duplicates) */}
      <View style={styles.menuCard}>
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setWebSyncOpen(true);
          }}
          style={({ pressed }) => [styles.menuRow, pressed && styles.menuPressed]}
          accessibilityRole="button"
          accessibilityLabel="Open Studio Settings"
        >
          <Feather name="settings" size={17} color={Colors.textSecondary} />
          <View style={styles.menuCopyCol}>
            <Text style={styles.menuColTitle}>Studio Settings</Text>
            <Text style={styles.menuSub} numberOfLines={1}>
              Room, audio &amp; cache
            </Text>
          </View>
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
            color={isUpdateAvailable ? Colors.accentBlue : Colors.textSecondary}
          />
          <Text style={styles.menuTitle}>App Updates</Text>
          <Text
            style={[
              styles.menuRightValue,
              isUpdateAvailable && { color: Colors.accentBlue },
            ]}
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
          <Feather name="youtube" size={17} color={Colors.textSecondary} />
          <Text style={styles.menuTitle}>@raoprime Channel</Text>
          <Text style={styles.menuRightValue}>YouTube</Text>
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
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  identityCard: {
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  identityMeta: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroName: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 20,
    lineHeight: 24,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  handleLine: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  bioLine: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 1,
  },
  identityActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconCircleBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editPillBtn: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editPillText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textPrimary,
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
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  statLabel: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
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
    borderColor: 'rgba(255, 255, 255, 0.13)',
    backgroundColor: '#121218',
    padding: Spacing.lg,
    gap: 15,
  },
  supportTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  supportStatusCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  supportStatusLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10.5,
    letterSpacing: 0.7,
    color: Colors.textSecondary,
  },
  slaPill: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  slaText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11,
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
    backgroundColor: '#1B1B24',
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  supportTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 17.5,
    color: Colors.textPrimary,
    letterSpacing: -0.25,
  },
  supportSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    lineHeight: 17,
    color: Colors.textSecondary,
  },
  supportCtaRow: {
    flexDirection: 'row',
    gap: 10,
  },
  supportPrimaryBtn: {
    flex: 1.45,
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
    paddingVertical: 15,
  },
  menuPressed: {
    backgroundColor: Colors.surfacePressed,
  },
  menuTitle: {
    flex: 1,
    fontFamily: Fonts.bodyMedium,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  menuCopyCol: {
    flex: 1,
    gap: 1.5,
  },
  menuColTitle: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  menuSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textMuted,
  },
  menuRightValue: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
    maxWidth: 125,
  },
});
