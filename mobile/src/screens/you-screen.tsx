import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import {
  APP_VERSION,
  BrandAssets,
  CURATED_YT_MUSIC_FALLBACK,
  RAOPRIME_TRACKS,
} from '../constants/catalog';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { Colors, Fonts, HairlineWidth, Radii, Spacing, WebInputReset } from '../theme';
import type { UserPlaylist } from '../types/raoprime';
import { triggerSuccessHaptic } from '../utils/haptics';
import {
  formatDemoStatusLabel,
  formatDurationSeconds,
  formatHighlightedPlays,
  formatTimeShort,
  getDisplayName,
  getMusicCatalogFromFeed,
  splitYoutubeFeed,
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

/**
 * Media-First Flagship "You" Tab (`v5.1.0`):
 * Clean flush channel identity header, horizontal action pill bar,
 * live History shelf, visual Liked Music & Saved Playlists cards,
 * and concise Studio shortcuts (Settings gear lives cleanly in TopAppBar).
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
    playbackHistory,
    clearPlaybackHistory,
    playlists,
    createPlaylist,
    removeSongFromPlaylist,
    deletePlaylist,
    setActiveTab,
    setActiveWatchVideo,
    setActiveShortIndex,
    setProfileEditorOpen,
    setWebSyncOpen,
    setDemoSubmitOpen,
    setUpdateModalOpen,
    setSearchOpen,
    setNotificationsOpen,
    openSupportCenter,
    showToast,
  } = useApp();
  const {
    playMusicTrack,
    selectTrack,
    playerMode,
    currentMusicSong,
  } = useAudioStudio();
  const {
    submittedDemos,
    savedTrackIds,
    likedSongs,
    syncServerDemos,
    toggleSavedTrack,
    toggleLikedSong,
  } = useArtistLibrary(chatId);

  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [likedModalOpen, setLikedModalOpen] = useState(false);
  const [savedModalOpen, setSavedModalOpen] = useState(false);
  const [demosModalOpen, setDemosModalOpen] = useState(false);
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [newPlaylistModalOpen, setNewPlaylistModalOpen] = useState(false);
  const [playlistNameDraft, setPlaylistNameDraft] = useState('');

  const activePlaylist: UserPlaylist | null = useMemo(
    () => playlists.find((p) => p.id === activePlaylistId) || null,
    [activePlaylistId, playlists],
  );

  const displayName = getDisplayName(profile);
  const isLive = wsStatus === 'connected' || isServerOnline;
  const openTicketsCount = supportTickets.filter((t) => t.status !== 'resolved').length;

  const savedStemTracks = useMemo(
    () => RAOPRIME_TRACKS.filter((t) => savedTrackIds.includes(t.slug)),
    [savedTrackIds],
  );

  const { ytmSongs, shortsList } = useMemo(() => {
    const music = getMusicCatalogFromFeed(youtubeFeed);
    const split = splitYoutubeFeed(youtubeFeed);
    return {
      ytmSongs: music.musicSongs.length > 0 ? music.musicSongs : CURATED_YT_MUSIC_FALLBACK,
      shortsList: split.shorts,
    };
  }, [youtubeFeed]);

  const handleShareProfile = async () => {
    const inviteUrl = `${serverState.resolvedUrl.replace(/\/+$/, '')}/chat?room=${encodeURIComponent(chatId)}`;
    await Clipboard.setStringAsync(inviteUrl);
    triggerSuccessHaptic();
    showToast(`Copied invite link for @${chatId}`);
  };

  const openHistoryItem = (item: (typeof playbackHistory)[number]) => {
    if (item.kind === 'music') {
      const matched = ytmSongs.find((s) => s.id === item.id) || {
        id: item.id,
        title: item.title,
        artist: item.subtitle || 'Raoprime',
        thumbnail: item.thumbnail,
        duration: item.duration || '',
        plays: item.views || 0,
        showPlays: false,
        ytMusicUrl: item.ytMusicUrl || `https://music.youtube.com/watch?v=${item.id}`,
      };
      playMusicTrack(matched, ytmSongs, true);
      return;
    }
    if (item.kind === 'short') {
      const idx = shortsList.findIndex((s) => s.id === item.id);
      if (idx >= 0) {
        setActiveShortIndex(idx);
        return;
      }
    }
    setActiveWatchVideo({
      id: item.id,
      title: item.title,
      thumbnail: item.thumbnail,
      duration: item.duration,
      views: item.views,
    });
  };

  const latestLikedCover = likedSongs[0]?.thumbnail || ytmSongs[0]?.thumbnail;
  const hasAlertDot = isUpdateAvailable || submittedDemos.length > 0 || openTicketsCount > 0;

  return (
    <View style={styles.screenRoot}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Atmospheric Obsidian-Crimson Top Wash + Integrated Actions (Inspired by Flagship Studio UI) */}
        <LinearGradient
          colors={['#2B1218', '#140C0F', Colors.background]}
          locations={[0, 0.56, 1]}
          style={styles.heroWash}
        >
          {/* Integrated Top Utility Bar */}
          <View style={styles.topUtilityRow}>
            <Pressable
              onPress={() => setAuthSheetOpen(true)}
              style={({ pressed }) => [styles.accountsPill, pressed && { opacity: 0.78 }]}
              accessibilityRole="button"
              accessibilityLabel="Switch account or sign in"
            >
              <Text style={styles.accountsPillText} numberOfLines={1}>
                {authUser ? `@${authUser.username}` : 'Accounts'}
              </Text>
              <Feather name="chevron-down" size={14} color={Colors.textPrimary} />
            </Pressable>

            <View style={styles.topIconsRow}>
              <Pressable
                onPress={() => setNotificationsOpen(true)}
                style={styles.topIconBtn}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Activity and updates"
              >
                <Feather name="bell" size={19} color={Colors.textPrimary} />
                {hasAlertDot ? <View style={styles.topAlertDot} /> : null}
              </Pressable>

              <Pressable
                onPress={() => setSearchOpen(true)}
                style={styles.topIconBtn}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Search Raoprime"
              >
                <Feather name="search" size={19} color={Colors.textPrimary} />
              </Pressable>

              <Pressable
                onPress={() => openSupportCenter()}
                style={styles.topIconBtn}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Studio Support"
              >
                <Feather name="headphones" size={19} color={Colors.textPrimary} />
              </Pressable>

              <Pressable
                onPress={() => setWebSyncOpen(true)}
                style={styles.topIconBtn}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Studio Settings"
              >
                <Feather name="settings" size={19} color={Colors.textPrimary} />
              </Pressable>
            </View>
          </View>

          {/* Identity Header */}
          <View style={styles.identityHeader}>
            <Pressable
              onPress={() => setProfileEditorOpen(true)}
              style={styles.avatarWrap}
              accessibilityRole="button"
              accessibilityLabel="Edit profile photo"
            >
              <AvatarBadge profile={profile} size={70} />
            </Pressable>

            <View style={styles.identityTextCol}>
              <View style={styles.nameRow}>
                <Text style={styles.displayName} numberOfLines={1}>
                  {displayName}
                </Text>
                {profile.verified ? <VerifiedBadge size={17} color={Colors.accentBlue} /> : null}
              </View>

              <Pressable
                onPress={() => setAuthSheetOpen(true)}
                style={styles.handlePressable}
                accessibilityRole="button"
                accessibilityLabel={authUser ? `Signed in as @${authUser.username}` : 'Sign in with username'}
              >
                <Text style={styles.handleText} numberOfLines={1}>
                  {authUser ? `@${authUser.username}` : `@${chatId}`}
                </Text>
              </Pressable>

              <Text style={styles.bioLine} numberOfLines={1}>
                {profile.bio?.trim() ? profile.bio.trim() : profile.role || 'Artist · Raoprime Studio'}
              </Text>
            </View>
          </View>

          {/* Dual Full-Width Tonal Action Pills */}
          <View style={styles.dualCtaRow}>
            <TactilePressable
              scaleTo={0.97}
              onPress={() => setProfileEditorOpen(true)}
              style={styles.primarySoftPill}
              accessibilityRole="button"
              accessibilityLabel="Edit profile"
            >
              <Text style={styles.primarySoftPillText}>Edit profile</Text>
            </TactilePressable>

            <TactilePressable
              scaleTo={0.97}
              onPress={handleShareProfile}
              style={styles.secondaryGlassPill}
              accessibilityRole="button"
              accessibilityLabel="Share studio link"
            >
              <Text style={styles.secondaryGlassPillText}>Share room</Text>
            </TactilePressable>
          </View>
        </LinearGradient>

        {/* 2. Borderless History Horizontal Shelf */}
        <View style={styles.sectionBlock}>
          <Pressable
            onPress={() => setHistoryModalOpen(true)}
            style={styles.sectionHeaderRow}
            accessibilityRole="button"
            accessibilityLabel="View all watch and listening history"
          >
            <View style={styles.sectionTitleChevron}>
              <Text style={styles.sectionTitle}>History</Text>
              <Feather name="chevron-right" size={18} color={Colors.textSecondary} />
            </View>
            <Text style={styles.viewAllText}>View all</Text>
          </Pressable>

          {playbackHistory.length > 0 ? (
            <ScrollView
              horizontal
              decelerationRate="fast"
              snapToInterval={164}
              snapToAlignment="start"
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.carouselRow}
            >
              {playbackHistory.slice(0, 12).map((item) => (
                <TactilePressable
                  key={`${item.kind}-${item.id}`}
                  onPress={() => openHistoryItem(item)}
                  style={styles.historyCard}
                  accessibilityRole="button"
                  accessibilityLabel={`Resume ${item.title}`}
                >
                  <View style={styles.historyThumbWrap}>
                    <StudioImage
                      source={{ uri: item.thumbnail }}
                      fallbackSource={{ uri: `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg` }}
                      style={styles.historyThumb}
                      contentFit="cover"
                    />
                    <View style={styles.historyDurTag}>
                      <Text style={styles.historyDurText}>
                        {item.duration || (item.kind === 'music' ? 'SONG' : item.kind === 'short' ? 'SHORT' : 'VIDEO')}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.historyTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={styles.historySub} numberOfLines={1}>
                    {item.subtitle}
                  </Text>
                </TactilePressable>
              ))}
            </ScrollView>
          ) : (
            <ScrollView
              horizontal
              decelerationRate="fast"
              snapToInterval={164}
              snapToAlignment="start"
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.carouselRow}
            >
              {ytmSongs.slice(0, 5).map((song) => (
                <TactilePressable
                  key={`seed-${song.id}`}
                  onPress={() => playMusicTrack(song, ytmSongs, true)}
                  style={styles.historyCard}
                  accessibilityRole="button"
                  accessibilityLabel={`Listen to ${song.title}`}
                >
                  <View style={styles.historyThumbWrap}>
                    <StudioImage
                      source={{ uri: song.thumbnail }}
                      fallbackSource={{ uri: `https://i.ytimg.com/vi/${song.id}/hqdefault.jpg` }}
                      style={styles.historyThumb}
                      contentFit="cover"
                    />
                    {song.duration ? (
                      <View style={styles.historyDurTag}>
                        <Text style={styles.historyDurText}>{song.duration}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.historyTitle} numberOfLines={2}>
                    {song.title}
                  </Text>
                  <Text style={styles.historySub} numberOfLines={1}>
                    {song.artist}
                  </Text>
                </TactilePressable>
              ))}
            </ScrollView>
          )}
        </View>

        {/* 3. Stacked-Folder Library List (Zero Cluttered Boxes) */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Library</Text>
            <Pressable
              onPress={() => {
                setPlaylistNameDraft('');
                setNewPlaylistModalOpen(true);
              }}
              style={styles.newPlaylistChip}
              accessibilityRole="button"
              accessibilityLabel="Create new playlist"
            >
              <Feather name="plus" size={14} color={Colors.textPrimary} />
              <Text style={styles.viewAllText}>New playlist</Text>
            </Pressable>
          </View>

          <View style={styles.libraryList}>
            {/* Liked Music Stacked Folder Row */}
            <Pressable
              onPress={() => setLikedModalOpen(true)}
              style={({ pressed }) => [styles.libraryRow, pressed && styles.footerRowPressed]}
              accessibilityRole="button"
              accessibilityLabel={`Liked Music, ${likedSongs.length} songs`}
            >
              <View style={styles.stackWrap}>
                <View style={styles.stackLip} />
                <View style={styles.stackThumbBox}>
                  {latestLikedCover ? (
                    <StudioImage source={{ uri: latestLikedCover }} style={styles.stackImg} contentFit="cover" />
                  ) : null}
                  <View style={styles.stackScrim} />
                  <View style={styles.stackBadge}>
                    <Feather name="heart" size={11} color={Colors.accentWhite} />
                  </View>
                </View>
              </View>
              <View style={styles.libraryMeta}>
                <Text style={styles.libraryTitle} numberOfLines={1}>
                  Liked music
                </Text>
                <Text style={styles.librarySub} numberOfLines={1}>
                  {likedSongs.length} {likedSongs.length === 1 ? 'song' : 'songs'} · Private
                </Text>
              </View>
              <Feather name="chevron-right" size={17} color={Colors.textMuted} />
            </Pressable>

            {/* User Cloud-Synced Custom Playlists */}
            {playlists.map((pl) => {
              const coverUri = pl.songs[0]?.thumbnail || ytmSongs[0]?.thumbnail;
              return (
                <Pressable
                  key={pl.id}
                  onPress={() => setActivePlaylistId(pl.id)}
                  style={({ pressed }) => [styles.libraryRow, pressed && styles.footerRowPressed]}
                  accessibilityRole="button"
                  accessibilityLabel={`Open playlist ${pl.name}`}
                >
                  <View style={styles.stackWrap}>
                    <View style={styles.stackLip} />
                    <View style={styles.stackThumbBox}>
                      {coverUri ? (
                        <StudioImage
                          source={{ uri: coverUri }}
                          fallbackSource={
                            pl.songs[0]?.id
                              ? { uri: `https://i.ytimg.com/vi/${pl.songs[0].id}/hqdefault.jpg` }
                              : BrandAssets.logo
                          }
                          style={styles.stackImg}
                          contentFit="cover"
                        />
                      ) : null}
                      <View style={styles.stackScrim} />
                      <View style={styles.stackBadge}>
                        <Feather name="list" size={11} color={Colors.accentWhite} />
                      </View>
                    </View>
                  </View>
                  <View style={styles.libraryMeta}>
                    <Text style={styles.libraryTitle} numberOfLines={1}>
                      {pl.name}
                    </Text>
                    <Text style={styles.librarySub} numberOfLines={1}>
                      {pl.songs.length} {pl.songs.length === 1 ? 'song' : 'songs'} · Synced
                    </Text>
                  </View>
                  <Feather name="chevron-right" size={17} color={Colors.textMuted} />
                </Pressable>
              );
            })}

            {/* Saved Mixes Stacked Row */}
            <Pressable
              onPress={() => setSavedModalOpen(true)}
              style={({ pressed }) => [styles.libraryRow, pressed && styles.footerRowPressed]}
              accessibilityRole="button"
              accessibilityLabel={`Saved Mixes, ${savedStemTracks.length} mixes`}
            >
              <View style={styles.stackWrap}>
                <View style={styles.stackLip} />
                <View style={[styles.stackThumbBox, { backgroundColor: '#162338' }]}>
                  <StudioImage source={BrandAssets.covers['midnight-ragas']} style={styles.stackImg} contentFit="cover" />
                  <View style={styles.stackScrim} />
                  <View style={styles.stackBadge}>
                    <Feather name="sliders" size={11} color={Colors.accentWhite} />
                  </View>
                </View>
              </View>
              <View style={styles.libraryMeta}>
                <Text style={styles.libraryTitle} numberOfLines={1}>
                  Saved mixes
                </Text>
                <Text style={styles.librarySub} numberOfLines={1}>
                  {savedStemTracks.length} interactive studio {savedStemTracks.length === 1 ? 'mix' : 'mixes'}
                </Text>
              </View>
              <Feather name="chevron-right" size={17} color={Colors.textMuted} />
            </Pressable>

            {/* My Demos Stacked Row */}
            <Pressable
              onPress={() => {
                syncServerDemos(serverState.resolvedUrl).catch(() => {});
                setDemosModalOpen(true);
              }}
              style={({ pressed }) => [styles.libraryRow, pressed && styles.footerRowPressed]}
              accessibilityRole="button"
              accessibilityLabel={`My Demos, ${submittedDemos.length} submitted`}
            >
              <View style={styles.stackWrap}>
                <View style={styles.stackLip} />
                <View style={[styles.stackThumbBox, { backgroundColor: '#132820' }]}>
                  <StudioImage source={BrandAssets.studioHero} style={styles.stackImg} contentFit="cover" />
                  <View style={styles.stackScrim} />
                  <View style={styles.stackBadge}>
                    <Feather name="mic" size={11} color={Colors.accentWhite} />
                  </View>
                </View>
              </View>
              <View style={styles.libraryMeta}>
                <Text style={styles.libraryTitle} numberOfLines={1}>
                  My demos
                </Text>
                <Text style={styles.librarySub} numberOfLines={1}>
                  {submittedDemos.length} {submittedDemos.length === 1 ? 'track' : 'tracks'} pitched
                </Text>
              </View>
              <Feather name="chevron-right" size={17} color={Colors.textMuted} />
            </Pressable>
          </View>
        </View>

        <HairlineDivider insetHorizontal={Spacing.lg} />

        {/* 4. Open Borderless Studio Operations Rows (No Card Box) */}
        <View style={styles.footerGroup}>
          <Pressable
            onPress={() => setDemoSubmitOpen(true)}
            style={({ pressed }) => [styles.footerRow, pressed && styles.footerRowPressed]}
            accessibilityRole="button"
            accessibilityLabel="Pitch a demo to Raoprime"
          >
            <Feather name="upload-cloud" size={19} color={Colors.textSecondary} />
            <View style={styles.footerTextCol}>
              <Text style={styles.footerTitle}>Pitch a Demo</Text>
              <Text style={styles.footerSub}>Send vocals or beats to Raoprime Studio</Text>
            </View>
            <Feather name="chevron-right" size={16} color={Colors.textMuted} />
          </Pressable>

          <Pressable
            onPress={() => setActiveTab('chat')}
            style={({ pressed }) => [styles.footerRow, pressed && styles.footerRowPressed]}
            accessibilityRole="button"
            accessibilityLabel="Open Producer Chat"
          >
            <Feather name="message-circle" size={19} color={Colors.textSecondary} />
            <View style={styles.footerTextCol}>
              <Text style={styles.footerTitle}>Producer Chat</Text>
              <Text style={styles.footerSub}>Room @{chatId}</Text>
            </View>
            <LiveStatusDot color={isLive ? Colors.accentGreen : Colors.accentAmber} size={7} />
            <Feather name="chevron-right" size={16} color={Colors.textMuted} />
          </Pressable>

          <Pressable
            onPress={() => setUpdateModalOpen(true)}
            style={({ pressed }) => [styles.footerRow, pressed && styles.footerRowPressed]}
            accessibilityRole="button"
            accessibilityLabel="Check for App Updates"
          >
            <Feather name="download" size={19} color={Colors.textSecondary} />
            <View style={styles.footerTextCol}>
              <Text style={styles.footerTitle}>App Updates</Text>
              <Text style={styles.footerSub}>
                {isUpdateAvailable && updateInfo?.latestVersion
                  ? `Update ready · v${updateInfo.latestVersion}`
                  : `Version ${APP_VERSION}`}
              </Text>
            </View>
            {isUpdateAvailable ? <View style={styles.updateDot} /> : null}
            <Feather name="chevron-right" size={16} color={Colors.textMuted} />
          </Pressable>
        </View>
      </ScrollView>

      {/* HISTORY MODAL */}
      <Modal
        visible={historyModalOpen}
        animationType="slide"
        transparent={false}
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setHistoryModalOpen(false)}
      >
        <ModalSafeContainer style={styles.modalRoot}>
          <View style={styles.modalHeader}>
            <Pressable
              onPress={() => setHistoryModalOpen(false)}
              style={styles.modalBackBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close History"
            >
              <Feather name="arrow-left" size={20} color={Colors.textPrimary} />
            </Pressable>
            <Text style={styles.modalTitle}>History</Text>
            {playbackHistory.length > 0 ? (
              <Pressable
                onPress={async () => {
                  await clearPlaybackHistory();
                  showToast('Cleared watch & listening history');
                }}
                hitSlop={8}
                style={styles.clearBtn}
              >
                <Text style={styles.clearBtnText}>Clear all</Text>
              </Pressable>
            ) : (
              <View style={{ width: 56 }} />
            )}
          </View>

          <ScrollView contentContainerStyle={styles.modalListContent}>
            {playbackHistory.length === 0 ? (
              <View style={styles.emptyCard}>
                <Feather name="clock" size={26} color={Colors.textMuted} />
                <Text style={styles.emptyTitle}>Nothing played yet</Text>
                <Text style={styles.emptySub}>
                  Songs, videos, and Shorts you play will appear here for one-tap resume.
                </Text>
              </View>
            ) : (
              playbackHistory.map((item) => (
                <Pressable
                  key={`modal-${item.kind}-${item.id}`}
                  onPress={() => {
                    setHistoryModalOpen(false);
                    openHistoryItem(item);
                  }}
                  style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
                >
                  <StudioImage source={{ uri: item.thumbnail }} style={styles.listThumb} contentFit="cover" />
                  <View style={styles.listMeta}>
                    <Text style={styles.listTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.listSub} numberOfLines={1}>
                      {item.subtitle} · {item.kind === 'music' ? 'Song' : item.kind === 'short' ? 'Short' : 'Video'}
                    </Text>
                  </View>
                  <Feather name="play" size={16} color={Colors.textSecondary} />
                </Pressable>
              ))
            )}
          </ScrollView>
        </ModalSafeContainer>
      </Modal>

      {/* LIKED MUSIC MODAL */}
      <Modal
        visible={likedModalOpen}
        animationType="slide"
        transparent={false}
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setLikedModalOpen(false)}
      >
        <ModalSafeContainer style={styles.modalRoot}>
          <View style={styles.modalHeader}>
            <Pressable
              onPress={() => setLikedModalOpen(false)}
              style={styles.modalBackBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close Liked Music"
            >
              <Feather name="arrow-left" size={20} color={Colors.textPrimary} />
            </Pressable>
            <Text style={styles.modalTitle}>Liked Music</Text>
            {likedSongs.length > 0 ? (
              <Pressable
                onPress={() => {
                  setLikedModalOpen(false);
                  playMusicTrack(likedSongs[0], likedSongs, true);
                }}
                style={styles.playAllBtn}
              >
                <Feather name="play" size={12} color={Colors.background} />
                <Text style={styles.playAllText}>Play all</Text>
              </Pressable>
            ) : (
              <View style={{ width: 64 }} />
            )}
          </View>

          <ScrollView contentContainerStyle={styles.modalListContent}>
            {likedSongs.length === 0 ? (
              <View style={styles.emptyCard}>
                <Feather name="heart" size={26} color={Colors.ytRed} />
                <Text style={styles.emptyTitle}>No liked songs yet</Text>
                <Text style={styles.emptySub}>
                  Tap the heart icon on any song in Music or the audio player to build your collection.
                </Text>
              </View>
            ) : (
              likedSongs.map((song) => {
                const isPlayingThis = playerMode === 'music' && currentMusicSong?.id === song.id;
                return (
                  <Pressable
                    key={`liked-${song.id}`}
                    onPress={() => {
                      setLikedModalOpen(false);
                      playMusicTrack(song, likedSongs, true);
                    }}
                    style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
                  >
                    <StudioImage source={{ uri: song.thumbnail }} style={styles.listThumb} contentFit="cover" />
                    <View style={styles.listMeta}>
                      <Text
                        style={[styles.listTitle, isPlayingThis && { color: Colors.accentBlue }]}
                        numberOfLines={1}
                      >
                        {song.title}
                      </Text>
                      <Text style={styles.listSub} numberOfLines={1}>
                        {song.artist}{song.duration ? ` · ${song.duration}` : ''}
                      </Text>
                    </View>
                    <Pressable
                      onPress={async (e) => {
                        e.stopPropagation();
                        await toggleLikedSong(song);
                        showToast(`Removed ${song.title}`);
                      }}
                      hitSlop={10}
                      style={{ padding: 6 }}
                    >
                      <Feather name="heart" size={17} color={Colors.ytRed} />
                    </Pressable>
                  </Pressable>
                );
              })
            )}

            <Text style={styles.modalSectionLabel}>SUGGESTED FROM @RAOPRIME</Text>
            {ytmSongs.slice(0, 6).map((song) => {
              const plays = formatHighlightedPlays(song.plays, song.showPlays);
              return (
                <Pressable
                  key={`sug-${song.id}`}
                  onPress={() => {
                    setLikedModalOpen(false);
                    playMusicTrack(song, ytmSongs, true);
                  }}
                  style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
                >
                  <StudioImage source={{ uri: song.thumbnail }} style={styles.listThumb} contentFit="cover" />
                  <View style={styles.listMeta}>
                    <Text style={styles.listTitle} numberOfLines={1}>
                      {song.title}
                    </Text>
                    <Text style={styles.listSub} numberOfLines={1}>
                      {song.artist}{plays ? ` · ${plays}` : ''}
                    </Text>
                  </View>
                  <Feather name="play" size={16} color={Colors.textSecondary} />
                </Pressable>
              );
            })}
          </ScrollView>
        </ModalSafeContainer>
      </Modal>

      {/* SAVED MIXES MODAL */}
      <Modal
        visible={savedModalOpen}
        animationType="slide"
        transparent={false}
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setSavedModalOpen(false)}
      >
        <ModalSafeContainer style={styles.modalRoot}>
          <View style={styles.modalHeader}>
            <Pressable
              onPress={() => setSavedModalOpen(false)}
              style={styles.modalBackBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close Saved Mixes"
            >
              <Feather name="arrow-left" size={20} color={Colors.textPrimary} />
            </Pressable>
            <Text style={styles.modalTitle}>Saved Mixes</Text>
            <View style={{ width: 38 }} />
          </View>

          <ScrollView contentContainerStyle={styles.modalListContent}>
            {savedStemTracks.length === 0 ? (
              <View style={styles.emptyCard}>
                <Feather name="sliders" size={26} color={Colors.textMuted} />
                <Text style={styles.emptyTitle}>No saved studio mixes yet</Text>
                <Text style={styles.emptySub}>
                  Heart any interactive mix under Music → Mixer to keep it here.
                </Text>
              </View>
            ) : (
              savedStemTracks.map((track) => {
                const trackIdx = RAOPRIME_TRACKS.findIndex((t) => t.slug === track.slug);
                const cover = BrandAssets.covers[track.slug] || BrandAssets.logo;
                return (
                  <Pressable
                    key={track.slug}
                    onPress={() => {
                      setSavedModalOpen(false);
                      selectTrack(Math.max(0, trackIdx), true);
                    }}
                    style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
                  >
                    <StudioImage source={cover} style={styles.listThumb} />
                    <View style={styles.listMeta}>
                      <Text style={styles.listTitle} numberOfLines={1}>
                        {track.title}
                      </Text>
                      <Text style={styles.listSub} numberOfLines={1}>
                        {track.artist} · {formatDurationSeconds(track.durationSec)}
                      </Text>
                    </View>
                    <Pressable
                      onPress={async (e) => {
                        e.stopPropagation();
                        await toggleSavedTrack(track.slug);
                        showToast(`Removed ${track.title}`);
                      }}
                      hitSlop={8}
                      style={{ padding: 6 }}
                    >
                      <Feather name="heart" size={17} color={Colors.ytRed} />
                    </Pressable>
                  </Pressable>
                );
              })
            )}
          </ScrollView>
        </ModalSafeContainer>
      </Modal>

      {/* MY DEMOS MODAL */}
      <Modal
        visible={demosModalOpen}
        animationType="slide"
        transparent={false}
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setDemosModalOpen(false)}
      >
        <ModalSafeContainer style={styles.modalRoot}>
          <View style={styles.modalHeader}>
            <Pressable
              onPress={() => setDemosModalOpen(false)}
              style={styles.modalBackBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close My Demos"
            >
              <Feather name="arrow-left" size={20} color={Colors.textPrimary} />
            </Pressable>
            <Text style={styles.modalTitle}>My Demos</Text>
            <Pressable
              onPress={() => {
                setDemosModalOpen(false);
                setDemoSubmitOpen(true);
              }}
              style={styles.playAllBtn}
            >
              <Feather name="plus" size={13} color={Colors.background} />
              <Text style={styles.playAllText}>Pitch</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.modalListContent}>
            {submittedDemos.length === 0 ? (
              <View style={styles.emptyCard}>
                <Feather name="mic" size={26} color={Colors.textMuted} />
                <Text style={styles.emptyTitle}>No demos pitched yet</Text>
                <Text style={styles.emptySub}>
                  Send your vocals, rough mixes, or beats directly to Raoprime Studio.
                </Text>
                <Pressable
                  onPress={() => {
                    setDemosModalOpen(false);
                    setDemoSubmitOpen(true);
                  }}
                  style={styles.emptyPrimaryBtn}
                >
                  <Text style={styles.emptyPrimaryText}>Submit a Demo</Text>
                </Pressable>
              </View>
            ) : (
              submittedDemos.map((demo) => {
                const statusLabel = formatDemoStatusLabel(demo.status);
                const cleanStatus = String(demo.status || '').toLowerCase();
                const statusColor =
                  cleanStatus.includes('shortlist')
                    ? Colors.accentGreen
                    : cleanStatus.includes('review') && cleanStatus !== 'in a&r review'
                      ? Colors.accentBlue
                      : Colors.accentAmber;
                return (
                  <View key={demo.id} style={styles.demoCard}>
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={styles.listTitle} numberOfLines={1}>
                        {demo.trackTitle}
                      </Text>
                      <Text style={styles.listSub} numberOfLines={1}>
                        {demo.genre} · {formatTimeShort(demo.submittedAt)}
                      </Text>
                    </View>
                    <View style={[styles.demoStatusBadge, { borderColor: `${statusColor}66` }]}>
                      <Text style={[styles.demoStatusText, { color: statusColor }]}>
                        {statusLabel}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>
        </ModalSafeContainer>
      </Modal>

      {/* CUSTOM PLAYLIST DETAIL MODAL */}
      <Modal
        visible={Boolean(activePlaylist)}
        animationType="slide"
        transparent={false}
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setActivePlaylistId(null)}
      >
        <ModalSafeContainer style={styles.modalRoot}>
          <View style={styles.modalHeader}>
            <Pressable
              onPress={() => setActivePlaylistId(null)}
              style={styles.modalBackBtn}
              hitSlop={8}
            >
              <Feather name="arrow-left" size={20} color={Colors.textPrimary} />
            </Pressable>
            <Text style={styles.modalTitle} numberOfLines={1}>
              {activePlaylist?.name || 'Playlist'}
            </Text>
            {activePlaylist && activePlaylist.songs.length > 0 ? (
              <Pressable
                onPress={() => {
                  const first = activePlaylist.songs[0];
                  const queue = activePlaylist.songs;
                  setActivePlaylistId(null);
                  playMusicTrack(first, queue, true);
                }}
                style={styles.playAllBtn}
              >
                <Feather name="play" size={12} color={Colors.background} />
                <Text style={styles.playAllText}>Play</Text>
              </Pressable>
            ) : (
              <View style={{ width: 52 }} />
            )}
          </View>

          <ScrollView contentContainerStyle={styles.modalListContent}>
            {!activePlaylist || activePlaylist.songs.length === 0 ? (
              <View style={styles.emptyCard}>
                <Feather name="music" size={26} color={Colors.textMuted} />
                <Text style={styles.emptyTitle}>Empty playlist</Text>
                <Text style={styles.emptySub}>
                  Tap the 3-dot menu on any song in Music to add tracks to this playlist.
                </Text>
                <Pressable
                  onPress={() => {
                    setActivePlaylistId(null);
                    setActiveTab('music');
                  }}
                  style={styles.emptyPrimaryBtn}
                >
                  <Text style={styles.emptyPrimaryText}>Browse Music</Text>
                </Pressable>
              </View>
            ) : (
              activePlaylist.songs.map((song) => (
                <Pressable
                  key={`pl-${activePlaylist.id}-${song.id}`}
                  onPress={() => {
                    setActivePlaylistId(null);
                    playMusicTrack(song, activePlaylist.songs, true);
                  }}
                  style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
                >
                  <StudioImage source={{ uri: song.thumbnail }} style={styles.listThumb} contentFit="cover" />
                  <View style={styles.listMeta}>
                    <Text style={styles.listTitle} numberOfLines={1}>
                      {song.title}
                    </Text>
                    <Text style={styles.listSub} numberOfLines={1}>
                      {song.artist}{song.duration ? ` · ${song.duration}` : ''}
                    </Text>
                  </View>
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      removeSongFromPlaylist(activePlaylist.id, song.id);
                    }}
                    hitSlop={8}
                    style={{ padding: 6 }}
                  >
                    <Feather name="x" size={16} color={Colors.textMuted} />
                  </Pressable>
                </Pressable>
              ))
            )}

            {activePlaylist ? (
              <Pressable
                onPress={async () => {
                  const idToDel = activePlaylist.id;
                  setActivePlaylistId(null);
                  await deletePlaylist(idToDel);
                }}
                style={styles.deletePlaylistBtn}
              >
                <Feather name="trash-2" size={15} color={Colors.accentRed} />
                <Text style={styles.deletePlaylistText}>Delete playlist</Text>
              </Pressable>
            ) : null}
          </ScrollView>
        </ModalSafeContainer>
      </Modal>

      {/* CREATE NEW PLAYLIST MODAL */}
      <Modal
        visible={newPlaylistModalOpen}
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        animationType="fade"
        onRequestClose={() => setNewPlaylistModalOpen(false)}
      >
        <ModalSafeContainer style={styles.newPlaylistBackdrop}>
          <Pressable
            style={styles.newPlaylistHit}
            onPress={() => setNewPlaylistModalOpen(false)}
          >
            <Pressable style={styles.newPlaylistCard} onPress={(e) => e.stopPropagation()}>
              <Text style={styles.emptyTitle}>New Playlist</Text>
              <TextInput
                value={playlistNameDraft}
                onChangeText={setPlaylistNameDraft}
                placeholder="Night Drive, Desi Lo-Fi..."
                placeholderTextColor={Colors.textMuted}
                maxLength={60}
                autoFocus
                style={[styles.newPlaylistInput, WebInputReset]}
                onSubmitEditing={async () => {
                  const created = await createPlaylist(playlistNameDraft);
                  if (created) setNewPlaylistModalOpen(false);
                }}
              />
              <View style={styles.newPlaylistBtnRow}>
                <Pressable
                  onPress={() => setNewPlaylistModalOpen(false)}
                  style={styles.clearBtn}
                >
                  <Text style={styles.clearBtnText}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={async () => {
                    const created = await createPlaylist(playlistNameDraft);
                    if (created) setNewPlaylistModalOpen(false);
                  }}
                  style={styles.playAllBtn}
                >
                  <Text style={styles.playAllText}>Create</Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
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
    paddingBottom: 112,
    gap: Spacing.lg,
  },
  heroWash: {
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
    gap: 16,
  },
  topUtilityRow: {
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 44,
  },
  accountsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: 14,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.11)',
    maxWidth: 180,
  },
  accountsPillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  topIconsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  topIconBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  topAlertDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.ytRed,
    borderWidth: 1,
    borderColor: '#211015',
  },
  identityHeader: {
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarWrap: {
    position: 'relative',
  },
  identityTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  displayName: {
    fontFamily: Fonts.displayBold,
    fontSize: 23,
    color: Colors.textPrimary,
    letterSpacing: -0.5,
    flexShrink: 1,
  },
  handlePressable: {
    alignSelf: 'flex-start',
  },
  handleText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  bioLine: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textMuted,
  },
  dualCtaRow: {
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  primarySoftPill: {
    flex: 1,
    height: 40,
    borderRadius: Radii.pill,
    backgroundColor: '#F3D6DC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primarySoftPillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: '#170B0E',
  },
  secondaryGlassPill: {
    flex: 1,
    height: 40,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryGlassPillText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  sectionTitleChevron: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  newPlaylistChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 30,
    paddingHorizontal: 12,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
  },
  libraryList: {
    gap: 6,
  },
  libraryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
  },
  stackWrap: {
    width: 100,
    alignItems: 'center',
  },
  stackLip: {
    width: 82,
    height: 4,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    marginBottom: 2,
  },
  stackThumbBox: {
    width: 100,
    height: 56,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#2B151D',
    position: 'relative',
  },
  stackImg: {
    width: '100%',
    height: '100%',
  },
  stackScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(8, 8, 12, 0.22)',
  },
  stackBadge: {
    position: 'absolute',
    right: 5,
    bottom: 5,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(10, 10, 14, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  libraryMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  libraryTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  librarySub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  sectionBlock: {
    gap: Spacing.md,
  },
  sectionHeaderRow: {
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 18,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  viewAllChip: {
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewAllText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  carouselRow: {
    paddingHorizontal: Spacing.lg,
    gap: 12,
  },
  historyCard: {
    width: 142,
    gap: 6,
  },
  historyThumbWrap: {
    width: 142,
    height: 82,
    borderRadius: Radii.md,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    position: 'relative',
  },
  historyThumb: {
    width: '100%',
    height: '100%',
  },
  historyKindTag: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(8, 8, 12, 0.84)',
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 5,
  },
  historyKindText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9.5,
    color: Colors.accentWhite,
  },
  historyDurTag: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    backgroundColor: 'rgba(8, 8, 12, 0.84)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  historyDurText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 9.5,
    color: Colors.accentWhite,
    fontVariant: ['tabular-nums'],
  },
  historyTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12.5,
    lineHeight: 16,
    color: Colors.textPrimary,
  },
  historySub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  playlistCard: {
    width: 152,
    gap: 6,
  },
  playlistArtBox: {
    width: 152,
    height: 98,
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playlistBgArt: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    opacity: 0.42,
  },
  playlistArtOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(8, 8, 12, 0.32)',
  },
  playlistIconBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playlistCountPill: {
    position: 'absolute',
    bottom: 7,
    right: 7,
    backgroundColor: 'rgba(8, 8, 12, 0.85)',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  playlistCountText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.accentWhite,
    fontVariant: ['tabular-nums'],
  },
  playlistTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  playlistSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  footerGroup: {
    gap: 2,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 14,
  },
  footerRowPressed: {
    backgroundColor: Colors.surfaceElevated,
  },
  footerTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  footerTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  footerSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  updateDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.accentBlue,
  },
  modalRoot: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  modalHeader: {
    height: 54,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
  },
  modalBackBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 17,
    color: Colors.textPrimary,
  },
  clearBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  clearBtnText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  playAllBtn: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: Colors.accentWhite,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  playAllText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.background,
  },
  modalListContent: {
    padding: Spacing.lg,
    paddingBottom: 60,
    gap: 10,
  },
  modalSectionLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    letterSpacing: 0.7,
    color: Colors.textMuted,
    marginTop: 10,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  rowPressed: {
    backgroundColor: Colors.surfaceElevated,
  },
  listThumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: Colors.surfaceElevated,
  },
  listMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  listTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  listSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  emptyCard: {
    paddingVertical: 34,
    paddingHorizontal: 24,
    borderRadius: Radii.lg,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  emptySub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  emptyPrimaryBtn: {
    marginTop: 6,
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPrimaryText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.background,
  },
  demoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
  },
  demoStatusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: HairlineWidth,
  },
  demoStatusText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
  },
  newPlaylistArtBox: {
    backgroundColor: Colors.surface,
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: Colors.hairlineStrong,
  },
  deletePlaylistBtn: {
    marginTop: 14,
    height: 42,
    borderRadius: Radii.md,
    borderWidth: HairlineWidth,
    borderColor: 'rgba(242, 184, 181, 0.25)',
    backgroundColor: 'rgba(95, 27, 27, 0.22)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  deletePlaylistText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.accentRed,
  },
  newPlaylistBackdrop: {
    backgroundColor: 'rgba(0,0,0,0.74)',
  },
  newPlaylistHit: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  newPlaylistCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    padding: Spacing.xl,
    gap: 14,
  },
  newPlaylistInput: {
    height: 44,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    paddingHorizontal: 14,
    fontFamily: Fonts.bodyRegular,
    fontSize: 14.5,
    color: Colors.textPrimary,
  },
  newPlaylistBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
  },
});
