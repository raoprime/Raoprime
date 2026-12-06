import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import {
  APP_VERSION,
  BrandAssets,
  CURATED_YT_MUSIC_FALLBACK,
  RAOPRIME_TRACKS,
} from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { Colors, Fonts, HairlineWidth, Radii, Spacing } from '../theme';
import { triggerSuccessHaptic } from '../utils/haptics';
import {
  formatDemoStatusLabel,
  formatDurationSeconds,
  formatHighlightedPlays,
  formatTimeShort,
  getDisplayName,
  getMusicCatalogFromFeed,
} from '../utils/message-helpers';
import { AvatarBadge } from '../components/avatar-badge';
import { StudioImage } from '../components/studio-image';
import {
  HairlineDivider,
  LiveStatusDot,
  ModalSafeContainer,
  TactilePressable,
} from '../components/ui-primitives';
import { VerifiedBadge } from '../components/verified-badge';

function IconWell({
  icon,
  color = Colors.textPrimary,
  bg = Colors.surfaceElevated,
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
 * Flagship Artist Hub (`YouScreen`):
 * Obsidian radial studio header, completeness indicator, interactive metrics
 * opening built-in Saved Library & Submitted Demos trackers, and grouped settings cards.
 */
export function YouScreen() {
  const {
    chatId,
    profile,
    authUser,
    setAuthSheetOpen,
    serverState,
    wsStatus,
    isServerOnline,
    isUpdateAvailable,
    updateInfo,
    youtubeFeed,
    supportTickets,
    preferences,
    setActiveTab,
    setActiveWatchVideo,
    setProfileEditorOpen,
    setWebSyncOpen,
    setUpdateModalOpen,
    openSupportCenter,
    showToast,
  } = useApp();
  const { playbackRate, selectTrack } = useAudioStudio();
  const { submittedDemos, savedTrackIds, syncServerDemos, toggleSavedTrack } =
    useArtistLibrary(chatId);

  const [savedModalOpen, setSavedModalOpen] = useState(false);
  const [demosModalOpen, setDemosModalOpen] = useState(false);

  const displayName = getDisplayName(profile);
  const isLive = wsStatus === 'connected' || isServerOnline;
  const openTicketsCount = supportTickets.filter((t) => t.status !== 'resolved').length;

  const savedStemTracks = useMemo(
    () => RAOPRIME_TRACKS.filter((t) => savedTrackIds.includes(t.slug)),
    [savedTrackIds],
  );

  const ytmQuickList = useMemo(() => {
    const parsed = getMusicCatalogFromFeed(youtubeFeed);
    const list = parsed.musicSongs.length > 0 ? parsed.musicSongs : CURATED_YT_MUSIC_FALLBACK;
    return list.slice(0, 8);
  }, [youtubeFeed]);

  const completeness = useMemo(() => {
    let score = 0;
    if (profile.name?.trim()) score += 25;
    if (profile.role?.trim()) score += 25;
    if (profile.bio?.trim()) score += 25;
    if (authUser || profile.photoUrl) score += 25;
    return score;
  }, [authUser, profile.bio, profile.name, profile.photoUrl, profile.role]);

  const handleShareProfile = async () => {
    const inviteUrl = `${serverState.resolvedUrl.replace(/\/+$/, '')}/chat?room=${encodeURIComponent(chatId)}`;
    await Clipboard.setStringAsync(inviteUrl);
    triggerSuccessHaptic();
    showToast(`Copied invite link for @${chatId}`);
  };

  return (
    <View style={styles.screenRoot}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Obsidian Studio Spotlight Identity Card */}
        <LinearGradient
          colors={['#171820', '#101015', Colors.background]}
          locations={[0, 0.55, 1]}
          style={styles.heroWrap}
        >
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <Pressable
                onPress={() => setProfileEditorOpen(true)}
                style={styles.avatarTapWrap}
                accessibilityRole="button"
                accessibilityLabel="Change profile photo or edit identity"
              >
                <AvatarBadge profile={profile} size={74} />
                <View style={styles.cameraCornerBadge}>
                  <Feather name="camera" size={11} color={Colors.accentWhite} />
                </View>
              </Pressable>

              <View style={styles.identityMetaCol}>
                <View style={styles.nameBadgeRow}>
                  <Text style={styles.profileName} numberOfLines={1}>
                    {displayName}
                  </Text>
                  {profile.verified ? <VerifiedBadge size={16} color={Colors.accentBlue} /> : null}
                </View>

                <View style={styles.handleChipRow}>
                  <View style={styles.rolePill}>
                    <Text style={styles.rolePillText} numberOfLines={1}>
                      {profile.role || 'Indie Artist'}
                    </Text>
                  </View>
                  <Text style={styles.handleSub} numberOfLines={1}>
                    {authUser ? `@${authUser.username}` : `Room @${chatId}`}
                  </Text>
                </View>

                <Pressable onPress={() => setProfileEditorOpen(true)} hitSlop={6}>
                  <Text
                    style={[styles.bioPreview, !profile.bio?.trim() && styles.bioPlaceholder]}
                    numberOfLines={2}
                  >
                    {profile.bio?.trim() || 'Add your studio bio, craft & contact info'}
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Profile Completeness Bar (shown cleanly until 100%) */}
            {completeness < 100 ? (
              <Pressable
                onPress={() => setProfileEditorOpen(true)}
                style={styles.completenessBox}
                accessibilityRole="button"
                accessibilityLabel={`Profile completeness ${completeness} percent`}
              >
                <View style={styles.completenessHead}>
                  <Text style={styles.completenessTitle}>
                    Studio profile {completeness}% complete
                  </Text>
                  <Text style={styles.completenessAction}>Finish setup</Text>
                </View>
                <View style={styles.completenessTrack}>
                  <View style={[styles.completenessFill, { width: `${completeness}%` }]} />
                </View>
              </Pressable>
            ) : null}

            {/* Cloud Account Callout when Guest; Quiet Sync Pill when Signed In */}
            {!authUser ? (
              <View style={styles.guestBanner}>
                <View style={styles.guestBannerLeft}>
                  <View style={[styles.iconWell, { backgroundColor: Colors.accentBlueMuted }]}>
                    <Feather name="shield" size={15} color={Colors.accentBlue} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.guestBannerTitle}>Back up your @username</Text>
                    <Text style={styles.guestBannerSub}>
                      Sync demos, mixes & chats across phone and web
                    </Text>
                  </View>
                </View>
                <TactilePressable
                  onPress={() => setAuthSheetOpen(true)}
                  style={styles.guestSignInBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Sign in or create username"
                >
                  <Text style={styles.guestSignInText}>Sign in</Text>
                </TactilePressable>
              </View>
            ) : (
              <Pressable
                onPress={() => setAuthSheetOpen(true)}
                style={styles.syncedPillRow}
                accessibilityRole="button"
                accessibilityLabel="Manage studio account"
              >
                <LiveStatusDot active color={Colors.accentGreen} size={6} />
                <Text style={styles.syncedPillText} numberOfLines={1}>
                  @{authUser.username} · Cloud synced · Room @{chatId}
                </Text>
                <Feather name="chevron-right" size={14} color={Colors.textMuted} />
              </Pressable>
            )}

            {/* Two Balanced Action Buttons */}
            <View style={styles.actionPair}>
              <TactilePressable
                onPress={() => setProfileEditorOpen(true)}
                style={styles.primaryActionBtn}
                accessibilityRole="button"
                accessibilityLabel="Edit artist profile"
              >
                <Feather name="edit-3" size={15} color={Colors.textPrimary} />
                <Text style={styles.primaryActionText}>Edit Profile</Text>
              </TactilePressable>

              <TactilePressable
                onPress={handleShareProfile}
                style={styles.secondaryActionBtn}
                accessibilityRole="button"
                accessibilityLabel="Share studio invite link"
              >
                <Feather name="share-2" size={15} color={Colors.textPrimary} />
                <Text style={styles.secondaryActionText}>Share Pass</Text>
              </TactilePressable>
            </View>
          </View>
        </LinearGradient>

        {/* Interactive 3-Column Studio Metrics Bar (opens in-Profile sheets!) */}
        <View style={styles.metricsWrap}>
          <Pressable
            onPress={() => setSavedModalOpen(true)}
            style={({ pressed }) => [styles.metricCard, pressed && styles.cardPressed]}
            accessibilityRole="button"
            accessibilityLabel={`Open ${savedTrackIds.length} saved items`}
          >
            <Text style={styles.metricNum}>{savedTrackIds.length}</Text>
            <Text style={styles.metricLabel}>Saved</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              syncServerDemos(serverState.resolvedUrl);
              setDemosModalOpen(true);
            }}
            style={({ pressed }) => [styles.metricCard, pressed && styles.cardPressed]}
            accessibilityRole="button"
            accessibilityLabel={`Open ${submittedDemos.length} submitted demos`}
          >
            <Text style={styles.metricNum}>{submittedDemos.length}</Text>
            <Text style={styles.metricLabel}>Demos</Text>
          </Pressable>

          <Pressable
            onPress={() => openSupportCenter()}
            style={({ pressed }) => [styles.metricCard, pressed && styles.cardPressed]}
            accessibilityRole="button"
            accessibilityLabel={`Open ${supportTickets.length} support tickets`}
          >
            <Text style={styles.metricNum}>{supportTickets.length}</Text>
            <Text style={styles.metricLabel}>Tickets</Text>
          </Pressable>
        </View>

        {/* Group 1: Identity & Account */}
        <View style={styles.groupBlock}>
          <Text style={styles.groupHeading}>Identity & Account</Text>
          <View style={styles.groupCard}>
            <Pressable
              onPress={() => setAuthSheetOpen(true)}
              style={({ pressed }) => [styles.groupRow, pressed && styles.rowPressed]}
              accessibilityRole="button"
              accessibilityLabel="Manage Account and Password"
            >
              <IconWell icon="shield" color={Colors.accentBlue} bg={Colors.accentBlueMuted} />
              <View style={styles.rowTextCol}>
                <Text style={styles.rowTitle}>Account & Security</Text>
                <Text style={styles.rowSub} numberOfLines={1}>
                  {authUser
                    ? `Signed in as @${authUser.username}`
                    : 'Sign in or claim an encrypted @username'}
                </Text>
              </View>
              <Feather name="chevron-right" size={16} color={Colors.textMuted} />
            </Pressable>

            <HairlineDivider insetHorizontal={58} />

            <Pressable
              onPress={() => setProfileEditorOpen(true)}
              style={({ pressed }) => [styles.groupRow, pressed && styles.rowPressed]}
              accessibilityRole="button"
              accessibilityLabel="Edit Name, Craft, Bio and Photo"
            >
              <IconWell icon="user" color={Colors.accentGreen} bg={Colors.accentGreenSoft} />
              <View style={styles.rowTextCol}>
                <Text style={styles.rowTitle}>Artist Identity</Text>
                <Text style={styles.rowSub} numberOfLines={1}>
                  Name, avatar, craft role & studio contact
                </Text>
              </View>
              <Feather name="chevron-right" size={16} color={Colors.textMuted} />
            </Pressable>

            <HairlineDivider insetHorizontal={58} />

            <Pressable
              onPress={() => setWebSyncOpen(true)}
              style={({ pressed }) => [styles.groupRow, pressed && styles.rowPressed]}
              accessibilityRole="button"
              accessibilityLabel="Room Handle and Studio Settings"
            >
              <IconWell icon="sliders" color={Colors.accentAmber} bg="rgba(251, 191, 36, 0.14)" />
              <View style={styles.rowTextCol}>
                <Text style={styles.rowTitle}>Studio Settings & Sync</Text>
                <Text style={styles.rowSub} numberOfLines={1}>
                  @{chatId} · {playbackRate}x · Haptics {preferences.hapticsEnabled ? 'On' : 'Off'}
                </Text>
              </View>
              <Feather name="chevron-right" size={16} color={Colors.textMuted} />
            </Pressable>
          </View>
        </View>

        {/* Group 2: Creator Library & Desk */}
        <View style={styles.groupBlock}>
          <Text style={styles.groupHeading}>Creator Desk & Library</Text>
          <View style={styles.groupCard}>
            <Pressable
              onPress={() => setSavedModalOpen(true)}
              style={({ pressed }) => [styles.groupRow, pressed && styles.rowPressed]}
              accessibilityRole="button"
              accessibilityLabel="Saved Mixes and Official Tracks"
            >
              <IconWell icon="heart" color={Colors.ytRed} bg={Colors.ytRedSoft} />
              <View style={styles.rowTextCol}>
                <Text style={styles.rowTitle}>Saved Library</Text>
                <Text style={styles.rowSub} numberOfLines={1}>
                  {savedStemTracks.length > 0
                    ? `${savedStemTracks.length} bookmarked studio stem${savedStemTracks.length > 1 ? 's' : ''}`
                    : 'Bookmarks & @raoprime quick listens'}
                </Text>
              </View>
              <Feather name="chevron-right" size={16} color={Colors.textMuted} />
            </Pressable>

            <HairlineDivider insetHorizontal={58} />

            <Pressable
              onPress={() => {
                syncServerDemos(serverState.resolvedUrl);
                setDemosModalOpen(true);
              }}
              style={({ pressed }) => [styles.groupRow, pressed && styles.rowPressed]}
              accessibilityRole="button"
              accessibilityLabel="Track Submitted Demos"
            >
              <IconWell icon="disc" color={Colors.accentBlue} bg={Colors.accentBlueMuted} />
              <View style={styles.rowTextCol}>
                <Text style={styles.rowTitle}>Submitted Demos</Text>
                <Text style={styles.rowSub} numberOfLines={1}>
                  {submittedDemos.length === 0
                    ? 'Pitch WAV stems or private release links'
                    : `${submittedDemos.length} track${submittedDemos.length > 1 ? 's' : ''} · Latest: ${submittedDemos[0].status}`}
                </Text>
              </View>
              <Feather name="chevron-right" size={16} color={Colors.textMuted} />
            </Pressable>

            <HairlineDivider insetHorizontal={58} />

            <Pressable
              onPress={() => setActiveTab('chat')}
              style={({ pressed }) => [styles.groupRow, pressed && styles.rowPressed]}
              accessibilityRole="button"
              accessibilityLabel="Open Producer Desk Chat"
            >
              <IconWell icon="message-circle" color={Colors.accentGreen} bg={Colors.accentGreenSoft} />
              <View style={styles.rowTextCol}>
                <Text style={styles.rowTitle}>Producer Desk Chat</Text>
                <Text style={styles.rowSub} numberOfLines={1}>
                  Direct studio line · {isLive ? 'Live' : 'Connecting'}
                </Text>
              </View>
              <View style={[styles.livePill, !isLive && styles.offlinePill]}>
                <LiveStatusDot
                  active={isLive}
                  color={isLive ? Colors.accentGreen : Colors.textMuted}
                  size={5.5}
                />
                <Text style={[styles.livePillText, !isLive && { color: Colors.textSecondary }]}>
                  {isLive ? 'Online' : 'Offline'}
                </Text>
              </View>
            </Pressable>
          </View>
        </View>

        {/* Group 3: Support & App Updates */}
        <View style={styles.groupBlock}>
          <Text style={styles.groupHeading}>Support & System</Text>
          <View style={styles.groupCard}>
            <Pressable
              onPress={() => openSupportCenter()}
              style={({ pressed }) => [styles.groupRow, pressed && styles.rowPressed]}
              accessibilityRole="button"
              accessibilityLabel="Support Concierge and Tickets"
            >
              <IconWell icon="headphones" color={Colors.accentBlue} bg={Colors.accentBlueMuted} />
              <View style={styles.rowTextCol}>
                <Text style={styles.rowTitle}>Studio Support Desk</Text>
                <Text style={styles.rowSub} numberOfLines={1}>
                  {openTicketsCount > 0
                    ? `${openTicketsCount} active ticket${openTicketsCount > 1 ? 's' : ''} · Live response`
                    : 'Guides, diagnostics & priority support'}
                </Text>
              </View>
              <Feather name="chevron-right" size={16} color={Colors.textMuted} />
            </Pressable>

            <HairlineDivider insetHorizontal={58} />

            <Pressable
              onPress={() => setUpdateModalOpen(true)}
              style={({ pressed }) => [styles.groupRow, pressed && styles.rowPressed]}
              accessibilityRole="button"
              accessibilityLabel="App Version and Updates"
            >
              <IconWell
                icon="download"
                color={isUpdateAvailable ? Colors.accentGreen : Colors.textSecondary}
                bg={isUpdateAvailable ? Colors.accentGreenSoft : Colors.surfaceElevated}
              />
              <View style={styles.rowTextCol}>
                <Text style={styles.rowTitle}>App Updates</Text>
                <Text style={styles.rowSub} numberOfLines={1}>
                  {isUpdateAvailable
                    ? `Version ${updateInfo?.latestVersion} available`
                    : `Up to date · Raoprime v${APP_VERSION}`}
                </Text>
              </View>
              {isUpdateAvailable ? (
                <View style={styles.updateDotPill}>
                  <Text style={styles.updateDotText}>New</Text>
                </View>
              ) : (
                <Feather name="chevron-right" size={16} color={Colors.textMuted} />
              )}
            </Pressable>
          </View>
        </View>

        {/* Official Channels Strip */}
        <View style={styles.channelsStrip}>
          <TactilePressable
            onPress={() =>
              WebBrowser.openBrowserAsync(
                youtubeFeed?.musicChannelUrl ||
                  'https://music.youtube.com/channel/UCjQBwogDQpqaFnS7e_qNYSQ',
              ).catch(() => {})
            }
            style={styles.channelBtn}
            accessibilityRole="link"
            accessibilityLabel="Open Raoprime on YouTube Music"
          >
            <Feather name="music" size={14} color={Colors.ytRed} />
            <Text style={styles.channelBtnText}>YouTube Music</Text>
          </TactilePressable>

          <TactilePressable
            onPress={() =>
              WebBrowser.openBrowserAsync(
                youtubeFeed?.channel?.url || 'https://www.youtube.com/@raoprime',
              ).catch(() => {})
            }
            style={styles.channelBtn}
            accessibilityRole="link"
            accessibilityLabel="Open @raoprime on YouTube"
          >
            <Feather name="youtube" size={14} color={Colors.accentRed} />
            <Text style={styles.channelBtnText}>@raoprime Channel</Text>
          </TactilePressable>
        </View>
      </ScrollView>

      {/* In-Profile Saved Library Modal */}
      <Modal
        visible={savedModalOpen}
        animationType="slide"
        transparent={false}
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setSavedModalOpen(false)}
      >
        <ModalSafeContainer style={styles.subModalRoot}>
          <View style={styles.subModalHeader}>
            <Pressable
              onPress={() => setSavedModalOpen(false)}
              style={styles.subHeaderBack}
              accessibilityRole="button"
              accessibilityLabel="Back to Profile"
            >
              <Feather name="chevron-left" size={22} color={Colors.textPrimary} />
            </Pressable>
            <Text style={styles.subHeaderTitle}>Saved Library</Text>
            <View style={{ width: 40 }} />
          </View>

          <ScrollView contentContainerStyle={styles.subScrollBody} showsVerticalScrollIndicator={false}>
            <Text style={styles.subSectionLabel}>Saved 4-Stem Mixes ({savedStemTracks.length})</Text>
            {savedStemTracks.length === 0 ? (
              <View style={styles.subEmptyBox}>
                <Feather name="heart" size={24} color={Colors.textMuted} />
                <Text style={styles.subEmptyTitle}>No saved stems yet</Text>
                <Text style={styles.subEmptySub}>
                  Tap the heart icon inside Mix Lab on any 4-stem track to bookmark it here.
                </Text>
                <TactilePressable
                  onPress={() => {
                    setSavedModalOpen(false);
                    setActiveTab('music');
                  }}
                  style={styles.subEmptyBtn}
                >
                  <Text style={styles.subEmptyBtnText}>Explore Mix Lab</Text>
                </TactilePressable>
              </View>
            ) : (
              <View style={styles.subCardList}>
                {savedStemTracks.map((track, idx) => {
                  const catalogIdx = Math.max(
                    0,
                    RAOPRIME_TRACKS.findIndex((t) => t.slug === track.slug),
                  );
                  return (
                    <View key={track.slug}>
                      {idx > 0 ? <HairlineDivider insetHorizontal={66} /> : null}
                      <Pressable
                        onPress={() => {
                          selectTrack(catalogIdx, true);
                          setSavedModalOpen(false);
                          setActiveTab('music');
                        }}
                        style={styles.subItemRow}
                      >
                        <StudioImage
                          source={BrandAssets.covers[track.slug] || BrandAssets.logo}
                          style={styles.subThumb}
                        />
                        <View style={styles.rowTextCol}>
                          <Text style={styles.rowTitle} numberOfLines={1}>
                            {track.title}
                          </Text>
                          <Text style={styles.rowSub} numberOfLines={1}>
                            {track.genre} · {formatDurationSeconds(track.durationSec)}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => toggleSavedTrack(track.slug)}
                          hitSlop={10}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${track.title} from saved`}
                        >
                          <Feather name="heart" size={17} color={Colors.ytRed} />
                        </Pressable>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}

            <Text style={[styles.subSectionLabel, { marginTop: 22 }]}>
              @raoprime Official YouTube Music
            </Text>
            <View style={styles.subCardList}>
              {ytmQuickList.map((song, idx) => {
                const playsText = formatHighlightedPlays(song.plays, song.showPlays);
                return (
                  <View key={song.id}>
                    {idx > 0 ? <HairlineDivider insetHorizontal={66} /> : null}
                    <Pressable
                      onPress={() => {
                        setSavedModalOpen(false);
                        setActiveWatchVideo({
                          id: song.id,
                          title: `${song.title} — ${song.artist}`,
                          thumbnail: song.thumbnail,
                          views: song.plays,
                          showViews: song.showPlays,
                          tag: 'YouTube Music',
                          duration: song.duration,
                        });
                      }}
                      style={styles.subItemRow}
                    >
                      <StudioImage source={{ uri: song.thumbnail }} style={styles.subThumb} />
                      <View style={styles.rowTextCol}>
                        <Text style={styles.rowTitle} numberOfLines={1}>
                          {song.title}
                        </Text>
                        <Text style={styles.rowSub} numberOfLines={1}>
                          {song.artist}
                          {playsText ? ` · ${playsText}` : ''}
                        </Text>
                      </View>
                      <Feather name="play-circle" size={18} color={Colors.accentWhite} />
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </ModalSafeContainer>
      </Modal>

      {/* In-Profile Submitted Demos Modal */}
      <Modal
        visible={demosModalOpen}
        animationType="slide"
        transparent={false}
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setDemosModalOpen(false)}
      >
        <ModalSafeContainer style={styles.subModalRoot}>
          <View style={styles.subModalHeader}>
            <Pressable
              onPress={() => setDemosModalOpen(false)}
              style={styles.subHeaderBack}
              accessibilityRole="button"
              accessibilityLabel="Back to Profile"
            >
              <Feather name="chevron-left" size={22} color={Colors.textPrimary} />
            </Pressable>
            <Text style={styles.subHeaderTitle}>My Demos ({submittedDemos.length})</Text>
            <Pressable
              onPress={() => {
                setDemosModalOpen(false);
                setActiveTab('demo');
              }}
              hitSlop={8}
              style={styles.headerTextBtn}
            >
              <Text style={styles.headerTextBtnLabel}>New Demo</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.subScrollBody} showsVerticalScrollIndicator={false}>
            {submittedDemos.length === 0 ? (
              <View style={styles.subEmptyBox}>
                <Feather name="upload-cloud" size={26} color={Colors.textMuted} />
                <Text style={styles.subEmptyTitle}>No demos pitched yet</Text>
                <Text style={styles.subEmptySub}>
                  Send your WAV mix, vocal take, or private streaming link straight to the Studio A&amp;R desk.
                </Text>
                <TactilePressable
                  onPress={() => {
                    setDemosModalOpen(false);
                    setActiveTab('demo');
                  }}
                  style={styles.subEmptyBtn}
                >
                  <Text style={styles.subEmptyBtnText}>Upload First Track</Text>
                </TactilePressable>
              </View>
            ) : (
              <View style={styles.subCardList}>
                {submittedDemos.map((demo, idx) => {
                  const statusText = formatDemoStatusLabel(demo.status);
                  const isShortlisted = statusText === 'Shortlisted';
                  return (
                    <View key={demo.id}>
                      {idx > 0 ? <HairlineDivider insetHorizontal={Spacing.lg} /> : null}
                      <View style={styles.demoItemRow}>
                        <View style={[styles.iconWell, { backgroundColor: Colors.accentBlueMuted }]}>
                          <Feather name="music" size={16} color={Colors.accentBlue} />
                        </View>
                        <View style={styles.rowTextCol}>
                          <Text style={styles.rowTitle} numberOfLines={1}>
                            {demo.trackTitle}
                          </Text>
                          <Text style={styles.rowSub} numberOfLines={1}>
                            {demo.genre} · {formatTimeShort(demo.submittedAt)}
                            {demo.fileName ? ` · ${demo.fileName}` : ''}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.statusTag,
                            isShortlisted && {
                              backgroundColor: Colors.accentGreenSoft,
                              borderColor: Colors.accentGreen,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusTagText,
                              isShortlisted && { color: Colors.accentGreen },
                            ]}
                          >
                            {statusText}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>
        </ModalSafeContainer>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 140,
  },
  heroWrap: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  heroCard: {
    backgroundColor: 'rgba(18, 18, 23, 0.92)',
    borderRadius: Radii.xl,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    padding: Spacing.lg,
    gap: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  avatarTapWrap: {
    position: 'relative',
  },
  cameraCornerBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1.5,
    borderColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityMetaCol: {
    flex: 1,
    gap: 4,
  },
  nameBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  profileName: {
    fontSize: 21,
    lineHeight: 26,
    fontFamily: Fonts.displayBold,
    color: Colors.textPrimary,
    letterSpacing: -0.35,
    flexShrink: 1,
  },
  handleChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  rolePill: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.pill,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
  },
  rolePillText: {
    fontSize: 11,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textPrimary,
  },
  handleSub: {
    fontSize: 12,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
  },
  bioPreview: {
    fontSize: 12.5,
    lineHeight: 17.5,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  bioPlaceholder: {
    color: Colors.textMuted,
  },
  completenessBox: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 7,
  },
  completenessHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  completenessTitle: {
    fontSize: 11.5,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textSecondary,
  },
  completenessAction: {
    fontSize: 11.5,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.accentBlue,
  },
  completenessTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.surfaceHighest,
    overflow: 'hidden',
  },
  completenessFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: Colors.accentWhite,
  },
  guestBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    padding: 10,
  },
  guestBannerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  guestBannerTitle: {
    fontSize: 13,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textPrimary,
  },
  guestBannerSub: {
    fontSize: 11.5,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
  },
  guestSignInBtn: {
    backgroundColor: Colors.accentWhite,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  guestSignInText: {
    fontSize: 12.5,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textInverse,
  },
  syncedPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  syncedPillText: {
    flex: 1,
    fontSize: 12,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textSecondary,
  },
  actionPair: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryActionBtn: {
    flex: 1,
    height: 40,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceHighest,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  primaryActionText: {
    fontSize: 13.5,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textPrimary,
  },
  secondaryActionBtn: {
    flex: 1,
    height: 40,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  secondaryActionText: {
    fontSize: 13.5,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textPrimary,
  },
  metricsWrap: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
  },
  metricCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 2,
  },
  cardPressed: {
    backgroundColor: Colors.surfaceElevated,
  },
  metricNum: {
    fontSize: 18,
    lineHeight: 22,
    fontFamily: Fonts.displayBold,
    fontVariant: ['tabular-nums'],
    color: Colors.textPrimary,
  },
  metricLabel: {
    fontSize: 11.5,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textSecondary,
  },
  groupBlock: {
    marginTop: 22,
    paddingHorizontal: Spacing.lg,
    gap: 8,
  },
  groupHeading: {
    fontSize: 12,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    paddingLeft: 4,
  },
  groupCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    overflow: 'hidden',
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  rowPressed: {
    backgroundColor: Colors.surfacePressed,
  },
  iconWell: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTextCol: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 14.5,
    lineHeight: 19,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textPrimary,
  },
  rowSub: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.accentGreenSoft,
    borderRadius: Radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  offlinePill: {
    backgroundColor: Colors.surfaceElevated,
  },
  livePillText: {
    fontSize: 11,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.accentGreen,
  },
  updateDotPill: {
    backgroundColor: Colors.accentGreen,
    borderRadius: Radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
  },
  updateDotText: {
    fontSize: 11,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textInverse,
  },
  channelsStrip: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: Spacing.lg,
    marginTop: 22,
  },
  channelBtn: {
    flex: 1,
    height: 40,
    borderRadius: Radii.lg,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  channelBtnText: {
    fontSize: 12.5,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textSecondary,
  },
  subModalRoot: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  subModalHeader: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.sm,
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
  },
  subHeaderBack: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subHeaderTitle: {
    fontSize: 17,
    fontFamily: Fonts.displaySemiBold,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
  headerTextBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  headerTextBtnLabel: {
    fontSize: 13.5,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.accentBlue,
  },
  subScrollBody: {
    padding: Spacing.lg,
    paddingBottom: 60,
    gap: 10,
  },
  subSectionLabel: {
    fontSize: 12,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 4,
  },
  subCardList: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    overflow: 'hidden',
  },
  subItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 12,
  },
  subThumb: {
    width: 42,
    height: 42,
    borderRadius: Radii.sm,
  },
  demoItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  statusTag: {
    borderRadius: Radii.pill,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    backgroundColor: Colors.surfaceElevated,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  statusTagText: {
    fontSize: 11,
    fontFamily: Fonts.bodyMedium,
    color: Colors.textSecondary,
  },
  subEmptyBox: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: 8,
  },
  subEmptyTitle: {
    fontSize: 15,
    fontFamily: Fonts.displaySemiBold,
    color: Colors.textPrimary,
    marginTop: 4,
  },
  subEmptySub: {
    fontSize: 12.5,
    lineHeight: 18,
    fontFamily: Fonts.bodyRegular,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  subEmptyBtn: {
    marginTop: 6,
    backgroundColor: Colors.accentWhite,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: Radii.pill,
  },
  subEmptyBtnText: {
    fontSize: 13,
    fontFamily: Fonts.bodySemiBold,
    color: Colors.textInverse,
  },
});
