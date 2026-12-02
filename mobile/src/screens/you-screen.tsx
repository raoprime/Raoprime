import React, { useEffect, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { APP_VERSION, BrandAssets } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { Colors, Fonts, Radii, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatDemoStatusLabel, getDisplayName } from '../utils/message-helpers';
import { AvatarBadge } from '../components/avatar-badge';
import { StudioImage } from '../components/studio-image';
import { VerifiedBadge } from '../components/verified-badge';

/**
 * YouTube "You" tab layout:
 * Clean Identity Hero -> Horizontal Pill Action Rail ->
 * Visual Saved Mixes & Submitted Demos Shelves -> Borderless Utility Rows.
 */
export function YouScreen() {
  const {
    chatId,
    profile,
    serverState,
    setActiveTab,
    setProfileEditorOpen,
    setWebSyncOpen,
    updateInfo,
    isUpdateAvailable,
    checkAppUpdate,
    showToast,
  } = useApp();
  const { tracks, selectTrack } = useAudioStudio();
  const { submittedDemos, savedTrackIds, syncServerDemos } = useArtistLibrary(chatId);

  useEffect(() => {
    syncServerDemos(serverState.resolvedUrl);
  }, [serverState.resolvedUrl, syncServerDemos]);

  const savedTracks = useMemo(() => {
    if (savedTrackIds.length === 0) return [];
    return tracks.filter((t) => savedTrackIds.includes(t.slug));
  }, [savedTrackIds, tracks]);

  const displayMixShelf = savedTracks.length > 0 ? savedTracks : tracks.slice(0, 3);

  const shareHandle = async () => {
    triggerSelectionHaptic();
    const url = `${serverState.resolvedUrl}/chat?chat=${encodeURIComponent(chatId)}`;
    await Clipboard.setStringAsync(url);
    showToast(`Copied @${chatId} sync link`);
  };

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {/* YouTube-Style Channel / Account Hero Row */}
      <View style={styles.heroRow}>
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setProfileEditorOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Edit profile photo and details"
        >
          <AvatarBadge profile={profile} size={70} />
        </Pressable>

        <View style={styles.heroMeta}>
          <View style={styles.nameRow}>
            <Text style={styles.heroName} numberOfLines={1}>
              {getDisplayName(profile)}
            </Text>
            {profile.verified ? <VerifiedBadge size={16} color={Colors.accentBlue} /> : null}
          </View>
          <Text style={styles.handleLine} numberOfLines={1} selectable>
            @{chatId} · {profile.role || 'Artist'}
          </Text>
          {profile.bio ? (
            <Text style={styles.bioLine} numberOfLines={1}>
              {profile.bio}
            </Text>
          ) : null}
        </View>
      </View>

      {/* Horizontal Action Pill Rail (YouTube You-tab style) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pillRail}
      >
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setProfileEditorOpen(true);
          }}
          style={({ pressed }) => [styles.actionPill, pressed && { opacity: 0.8 }]}
          accessibilityRole="button"
          accessibilityLabel="Edit artist profile"
        >
          <Ionicons name="create-outline" size={16} color={Colors.textPrimary} />
          <Text style={styles.actionPillText}>Edit Profile</Text>
        </Pressable>

        <Pressable
          onPress={shareHandle}
          style={({ pressed }) => [styles.actionPill, pressed && { opacity: 0.8 }]}
          accessibilityRole="button"
          accessibilityLabel="Share room handle"
        >
          <Ionicons name="share-social-outline" size={16} color={Colors.textPrimary} />
          <Text style={styles.actionPillText}>Share Link</Text>
        </Pressable>

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setWebSyncOpen(true);
          }}
          style={({ pressed }) => [styles.actionPill, pressed && { opacity: 0.8 }]}
          accessibilityRole="button"
          accessibilityLabel="Open web sync settings"
        >
          <Ionicons name="desktop-outline" size={16} color={Colors.textPrimary} />
          <Text style={styles.actionPillText}>Web Sync</Text>
        </Pressable>

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setActiveTab('chat');
          }}
          style={({ pressed }) => [styles.actionPill, pressed && { opacity: 0.8 }]}
        >
          <Ionicons name="chatbubble-ellipses-outline" size={16} color={Colors.accentBlue} />
          <Text style={styles.actionPillText}>Studio Chat</Text>
        </Pressable>
      </ScrollView>

      {/* Horizontal Saved Mixes / Library Shelf */}
      <View style={styles.shelfBlock}>
        <View style={styles.shelfHeader}>
          <Text style={styles.shelfTitle}>
            {savedTracks.length > 0 ? `Saved Tracks (${savedTracks.length})` : 'Quick Play Stems'}
          </Text>
          <Pressable onPress={() => setActiveTab('music')} style={styles.viewAllPill}>
            <Text style={styles.viewAllText}>Music tab</Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.shelfRow}
        >
          {displayMixShelf.map((track) => {
            const idx = tracks.findIndex((t) => t.slug === track.slug);
            const cover = BrandAssets.covers[track.slug] || BrandAssets.logo;
            return (
              <Pressable
                key={track.slug}
                onPress={() => {
                  selectTrack(Math.max(0, idx), true);
                  setActiveTab('music');
                }}
                style={({ pressed }) => [styles.mixCard, pressed && { opacity: 0.85 }]}
              >
                <View style={styles.mixCoverWrap}>
                  <StudioImage source={cover} style={styles.mixCover} />
                  <View style={styles.mixPlayBadge}>
                    <Ionicons name="play" size={13} color={Colors.textInverse} style={{ marginLeft: 1.5 }} />
                  </View>
                </View>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {track.title}
                </Text>
                <Text style={styles.cardSub} numberOfLines={1}>
                  {track.genre}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Submitted Demos Visual Shelf */}
      <View style={styles.shelfBlock}>
        <View style={styles.shelfHeader}>
          <Text style={styles.shelfTitle}>Submitted Songs ({submittedDemos.length})</Text>
          <Pressable onPress={() => setActiveTab('demo')} style={styles.viewAllPill}>
            <Text style={styles.viewAllText}>Send New</Text>
          </Pressable>
        </View>

        {submittedDemos.length === 0 ? (
          <Pressable
            onPress={() => setActiveTab('demo')}
            style={({ pressed }) => [styles.emptyDemoCard, pressed && { opacity: 0.85 }]}
          >
            <View style={styles.emptyDemoIcon}>
              <Ionicons name="add" size={22} color={Colors.textPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Upload your first song</Text>
              <Text style={styles.cardSub}>Send vocals or mixes directly to @raoprime</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </Pressable>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.shelfRow}
          >
            {submittedDemos.map((demo) => (
              <Pressable
                key={demo.id}
                onPress={() => setActiveTab('demo')}
                style={({ pressed }) => [styles.demoStatusCard, pressed && { opacity: 0.85 }]}
              >
                <View style={styles.statusPill}>
                  <Text style={styles.statusPillText}>{formatDemoStatusLabel(demo.status)}</Text>
                </View>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {demo.trackTitle}
                </Text>
                <Text style={styles.cardSub} numberOfLines={1}>
                  {demo.genre}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>

      {/* Borderless Native Settings / Actions Menu */}
      <View style={styles.menuList}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Check for app updates"
          onPress={() => {
            triggerSelectionHaptic();
            checkAppUpdate(true);
          }}
          style={({ pressed }) => [styles.menuRow, pressed && { opacity: 0.78 }]}
        >
          <Ionicons
            name="cloud-download-outline"
            size={21}
            color={isUpdateAvailable ? Colors.accentBlue : Colors.textPrimary}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.menuTitle}>
              {isUpdateAvailable && updateInfo
                ? `Update Available (v${updateInfo.latestVersion})`
                : `App Updates · v${APP_VERSION}`}
            </Text>
            <Text style={styles.menuSub}>Direct in-app Android APK installer</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
        </Pressable>

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setWebSyncOpen(true);
          }}
          style={({ pressed }) => [styles.menuRow, pressed && { opacity: 0.78 }]}
        >
          <Ionicons name="laptop-outline" size={21} color={Colors.textPrimary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.menuTitle}>Sync Phone &amp; Website</Text>
            <Text style={styles.menuSub}>Switch rooms or continue chat on laptop</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
        </Pressable>

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            WebBrowser.openBrowserAsync('https://www.youtube.com/@raoprime').catch(() => {});
          }}
          style={({ pressed }) => [styles.menuRow, pressed && { opacity: 0.78 }]}
        >
          <Ionicons name="logo-youtube" size={21} color={Colors.ytRed} />
          <View style={{ flex: 1 }}>
            <Text style={styles.menuTitle}>Raoprime on YouTube</Text>
            <Text style={styles.menuSub}>@raoprime · 5.96K+ subscribers</Text>
          </View>
          <Ionicons name="open-outline" size={17} color={Colors.textMuted} />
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
    paddingBottom: Spacing.xxxl,
    gap: Spacing.xl,
  },
  heroRow: {
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  heroMeta: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroName: {
    fontFamily: Fonts.displayBold,
    fontSize: 22,
    lineHeight: 27,
    color: Colors.textPrimary,
  },
  handleLine: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  bioLine: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
  },
  pillRail: {
    paddingHorizontal: Spacing.lg,
    gap: 8,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: Colors.chipSurface,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radii.pill,
  },
  actionPillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  shelfBlock: {
    gap: Spacing.sm,
  },
  shelfHeader: {
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  shelfTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 17.5,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  viewAllPill: {
    borderWidth: 1,
    borderColor: Colors.borderLight,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  viewAllText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  shelfRow: {
    paddingHorizontal: Spacing.lg,
    gap: 12,
  },
  mixCard: {
    width: 130,
    gap: 6,
  },
  mixCoverWrap: {
    width: 130,
    height: 130,
    borderRadius: Radii.md,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    position: 'relative',
  },
  mixCover: {
    width: '100%',
    height: '100%',
  },
  mixPlayBadge: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  cardSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  emptyDemoCard: {
    marginHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.md,
  },
  emptyDemoIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoStatusCard: {
    width: 174,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: 6,
  },
  statusPill: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.accentGreenSoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  statusPillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10.5,
    color: Colors.accentGreen,
  },
  menuList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderSubtle,
    paddingTop: Spacing.xs,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 14,
  },
  menuTitle: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 14.5,
    color: Colors.textPrimary,
  },
  menuSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
});
