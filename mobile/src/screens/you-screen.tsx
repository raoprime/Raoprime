import React, { useEffect, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { APP_VERSION, BrandAssets } from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { Colors, Fonts, HairlineWidth, Radii, Spacing } from '../theme';
import { triggerSelectionHaptic } from '../utils/haptics';
import { formatDemoStatusLabel, getDisplayName } from '../utils/message-helpers';
import { AvatarBadge } from '../components/avatar-badge';
import { StudioImage } from '../components/studio-image';
import { HairlineDivider, TactilePressable } from '../components/ui-primitives';
import { VerifiedBadge } from '../components/verified-badge';

/**
 * Calm Studio Account & Library Hub:
 * Clean Identity Header -> 3-column hairline Quick Action Grid (zero clipping) ->
 * Unobstructed Stems Shelf -> Hairline Demo Tracker -> Clean Settings Rows.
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
    showToast(`Copied @${chatId} link`);
  };

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {/* Clean Identity Row */}
      <View style={styles.heroRow}>
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setProfileEditorOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Edit profile photo and details"
        >
          <AvatarBadge profile={profile} size={58} />
        </Pressable>

        <View style={styles.heroMeta}>
          <View style={styles.nameRow}>
            <Text style={styles.heroName} numberOfLines={1}>
              {getDisplayName(profile)}
            </Text>
            {profile.verified ? <VerifiedBadge size={15} color={Colors.accentBlue} /> : null}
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

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setProfileEditorOpen(true);
          }}
          style={styles.editTextBtn}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Edit artist profile"
        >
          <Text style={styles.editLinkText}>Edit</Text>
        </Pressable>
      </View>

      {/* Equal 3-Column Hairline Action Strip (no horizontal overflow or borders) */}
      <View style={styles.actionGrid}>
        <TactilePressable
          onPress={shareHandle}
          style={styles.actionCell}
          accessibilityRole="button"
          accessibilityLabel="Share room handle"
        >
          <Feather name="share-2" size={17} color={Colors.textPrimary} />
          <Text style={styles.actionCellText}>Share Link</Text>
        </TactilePressable>

        <View style={styles.verticalRule} />

        <TactilePressable
          onPress={() => {
            triggerSelectionHaptic();
            setWebSyncOpen(true);
          }}
          style={styles.actionCell}
          accessibilityRole="button"
          accessibilityLabel="Open web sync settings"
        >
          <Feather name="monitor" size={17} color={Colors.textPrimary} />
          <Text style={styles.actionCellText}>Web Sync</Text>
        </TactilePressable>

        <View style={styles.verticalRule} />

        <TactilePressable
          onPress={() => {
            triggerSelectionHaptic();
            setActiveTab('chat');
          }}
          style={styles.actionCell}
          accessibilityRole="button"
          accessibilityLabel="Open Studio Chat"
        >
          <Feather name="message-circle" size={17} color={Colors.textPrimary} />
          <Text style={styles.actionCellText}>Producer Desk</Text>
        </TactilePressable>
      </View>

      <HairlineDivider insetHorizontal={Spacing.lg} />

      {/* Unobstructed Saved / Quick Play Artwork Shelf */}
      <View style={styles.shelfBlock}>
        <View style={styles.shelfHeader}>
          <Text style={styles.shelfTitle}>
            {savedTracks.length > 0 ? `Saved Audio (${savedTracks.length})` : 'Quick Play Stems'}
          </Text>
          <Pressable onPress={() => setActiveTab('music')} hitSlop={8}>
            <Text style={styles.shelfLinkText}>Open player</Text>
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
              <TactilePressable
                key={track.slug}
                onPress={() => {
                  selectTrack(Math.max(0, idx), true);
                  setActiveTab('music');
                }}
                style={styles.mixCard}
              >
                <View style={styles.mixCoverWrap}>
                  <StudioImage source={cover} style={styles.mixCover} contentFit="cover" />
                </View>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {track.title}
                </Text>
                <Text style={styles.cardSub} numberOfLines={1}>
                  {track.genre}
                </Text>
              </TactilePressable>
            );
          })}
        </ScrollView>
      </View>

      <HairlineDivider insetHorizontal={Spacing.lg} />

      {/* Submitted Demos Section */}
      <View style={styles.shelfBlock}>
        <View style={styles.shelfHeader}>
          <Text style={styles.shelfTitle}>Submitted Songs ({submittedDemos.length})</Text>
          <Pressable onPress={() => setActiveTab('demo')} hitSlop={8}>
            <Text style={styles.shelfLinkText}>Upload new</Text>
          </Pressable>
        </View>

        {submittedDemos.length === 0 ? (
          <TactilePressable
            scaleTo={0.985}
            onPress={() => setActiveTab('demo')}
            style={styles.emptyDemoRow}
          >
            <Feather name="plus-circle" size={18} color={Colors.textSecondary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Send an unreleased track</Text>
              <Text style={styles.cardSub}>Direct vocal &amp; stem review with @raoprime</Text>
            </View>
            <Feather name="chevron-right" size={17} color={Colors.textMuted} />
          </TactilePressable>
        ) : (
          <View style={styles.demoList}>
            {submittedDemos.map((demo) => (
              <TactilePressable
                key={demo.id}
                scaleTo={0.985}
                onPress={() => setActiveTab('demo')}
                style={styles.demoRow}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {demo.trackTitle}
                  </Text>
                  <Text style={styles.cardSub} numberOfLines={1}>
                    {demo.genre}
                  </Text>
                </View>
                <View style={styles.statusCluster}>
                  <View style={styles.statusDot} />
                  <Text style={styles.statusText}>{formatDemoStatusLabel(demo.status)}</Text>
                </View>
              </TactilePressable>
            ))}
          </View>
        )}
      </View>

      <HairlineDivider insetHorizontal={Spacing.lg} />

      {/* Clean Hairline Utility List */}
      <View style={styles.menuList}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Check for app updates"
          onPress={() => {
            triggerSelectionHaptic();
            checkAppUpdate(true);
          }}
          style={({ pressed }) => [styles.menuRow, pressed && { opacity: 0.7 }]}
        >
          <Feather
            name="download-cloud"
            size={19}
            color={isUpdateAvailable ? Colors.accentBlue : Colors.textSecondary}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.menuTitle}>
              {isUpdateAvailable && updateInfo
                ? `Update Available · v${updateInfo.latestVersion}`
                : `App Updates · v${APP_VERSION}`}
            </Text>
            <Text style={styles.menuSub}>Direct Android release installer</Text>
          </View>
          <Feather name="chevron-right" size={17} color={Colors.textMuted} />
        </Pressable>

        <HairlineDivider insetHorizontal={Spacing.lg} />

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setWebSyncOpen(true);
          }}
          style={({ pressed }) => [styles.menuRow, pressed && { opacity: 0.7 }]}
        >
          <Feather name="sliders" size={19} color={Colors.textSecondary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.menuTitle}>Sync Phone &amp; Website</Text>
            <Text style={styles.menuSub}>Switch studio rooms or server target</Text>
          </View>
          <Feather name="chevron-right" size={17} color={Colors.textMuted} />
        </Pressable>

        <HairlineDivider insetHorizontal={Spacing.lg} />

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            WebBrowser.openBrowserAsync('https://www.youtube.com/@raoprime').catch(() => {});
          }}
          style={({ pressed }) => [styles.menuRow, pressed && { opacity: 0.7 }]}
        >
          <Feather name="youtube" size={19} color={Colors.textSecondary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.menuTitle}>Raoprime on YouTube</Text>
            <Text style={styles.menuSub}>@raoprime · 5.96K+ subscribers</Text>
          </View>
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
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  heroRow: {
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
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
    fontFamily: Fonts.displaySemiBold,
    fontSize: 20,
    lineHeight: 25,
    color: Colors.textPrimary,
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
    marginTop: 2,
  },
  editTextBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  editLinkText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  actionGrid: {
    marginHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    backgroundColor: Colors.surface,
    paddingVertical: 11,
  },
  actionCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  actionCellText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
    color: Colors.textPrimary,
  },
  verticalRule: {
    width: HairlineWidth,
    height: 26,
    backgroundColor: Colors.hairline,
  },
  shelfBlock: {
    gap: Spacing.md,
  },
  shelfHeader: {
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  shelfTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16.5,
    color: Colors.textPrimary,
    letterSpacing: -0.25,
  },
  shelfLinkText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  shelfRow: {
    paddingHorizontal: Spacing.lg,
    gap: 12,
  },
  mixCard: {
    width: 118,
    gap: 6,
  },
  mixCoverWrap: {
    width: 118,
    height: 118,
    borderRadius: Radii.md,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  mixCover: {
    width: '100%',
    height: '100%',
  },
  cardTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  cardSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  emptyDemoRow: {
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  demoList: {
    paddingHorizontal: Spacing.lg,
    gap: 10,
  },
  demoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    gap: 12,
  },
  statusCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.accentGreen,
  },
  statusText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  menuList: {
    gap: 0,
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
