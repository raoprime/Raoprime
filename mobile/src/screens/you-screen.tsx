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
    setUpdateModalOpen,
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

  return (
    <View style={styles.screenRoot}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Flush Big-App Identity Header */}
        <View style={styles.identityHeader}>
          <Pressable
            onPress={() => setProfileEditorOpen(true)}
            style={styles.avatarWrap}
            accessibilityRole="button"
            accessibilityLabel="Edit profile photo"
          >
            <AvatarBadge profile={profile} size={66} />
            <View style={styles.avatarEditDot}>
              <Feather name="edit-2" size={10} color={Colors.accentWhite} />
            </View>
          </Pressable>

          <View style={styles.identityTextCol}>
            <View style={styles.nameRow}>
              <Text style={styles.displayName} numberOfLines={1}>
                {displayName}
              </Text>
              {profile.verified ? <VerifiedBadge size={16} color={Colors.accentBlue} /> : null}
            </View>

            <Pressable
              onPress={() => setAuthSheetOpen(true)}
              style={styles.handlePressable}
              accessibilityRole="button"
              accessibilityLabel={authUser ? `Signed in as @${authUser.username}` : 'Sign in with username'}
            >
              <Text style={styles.handleText} numberOfLines={1}>
                {authUser ? `@${authUser.username} · Room @${chatId}` : `Sign in · Room @${chatId}`}
              </Text>
              <Feather name="chevron-right" size={13} color={Colors.textMuted} />
            </Pressable>

            <Text style={styles.bioLine} numberOfLines={1}>
              {profile.bio?.trim() ? profile.bio.trim() : profile.role || 'Artist · Raoprime Studio'}
            </Text>
          </View>
        </View>

        {/* 2. Horizontal Quick Action Pills (YouTube You-tab pattern) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.actionPillsRow}
        >
          <Pressable
            onPress={() => setAuthSheetOpen(true)}
            style={({ pressed }) => [styles.quickPill, pressed && styles.quickPillPressed]}
            accessibilityRole="button"
            accessibilityLabel="Switch account or sign in"
          >
            <Feather name="users" size={14} color={Colors.textPrimary} />
            <Text style={styles.quickPillText}>
              {authUser ? 'Switch account' : 'Sign in'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setProfileEditorOpen(true)}
            style={({ pressed }) => [styles.quickPill, pressed && styles.quickPillPressed]}
            accessibilityRole="button"
            accessibilityLabel="Edit profile"
          >
            <Feather name="user" size={14} color={Colors.textPrimary} />
            <Text style={styles.quickPillText}>Edit profile</Text>
          </Pressable>

          <Pressable
            onPress={handleShareProfile}
            style={({ pressed }) => [styles.quickPill, pressed && styles.quickPillPressed]}
            accessibilityRole="button"
            accessibilityLabel="Share studio link"
          >
            <Feather name="share-2" size={14} color={Colors.textPrimary} />
            <Text style={styles.quickPillText}>Share</Text>
          </Pressable>

          <Pressable
            onPress={() => setWebSyncOpen(true)}
            style={({ pressed }) => [styles.quickPill, pressed && styles.quickPillPressed]}
            accessibilityRole="button"
            accessibilityLabel="Open Settings"
          >
            <Feather name="settings" size={14} color={Colors.textPrimary} />
            <Text style={styles.quickPillText}>Settings</Text>
          </Pressable>

          <Pressable
            onPress={() => openSupportCenter()}
            style={({ pressed }) => [styles.quickPill, pressed && styles.quickPillPressed]}
            accessibilityRole="button"
            accessibilityLabel="Open Support"
          >
            <Feather name="headphones" size={14} color={Colors.textPrimary} />
            <Text style={styles.quickPillText}>Support</Text>
            {openTicketsCount > 0 ? <View style={styles.pillDot} /> : null}
          </Pressable>
        </ScrollView>

        <HairlineDivider insetHorizontal={Spacing.lg} />

        {/* 3. History Horizontal Media Carousel */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>History</Text>
            <Pressable
              onPress={() => setHistoryModalOpen(true)}
              style={styles.viewAllChip}
              accessibilityRole="button"
              accessibilityLabel="View all watch and listening history"
            >
              <Text style={styles.viewAllText}>View all</Text>
            </Pressable>
          </View>

          {playbackHistory.length > 0 ? (
            <ScrollView
              horizontal
              decelerationRate="fast"
              snapToInterval={154}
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
                    <StudioImage source={{ uri: item.thumbnail }} style={styles.historyThumb} contentFit="cover" />
                    <View style={styles.historyKindTag}>
                      <Feather
                        name={item.kind === 'music' ? 'music' : 'play'}
                        size={9}
                        color={Colors.accentWhite}
                      />
                      <Text style={styles.historyKindText}>
                        {item.kind === 'music' ? 'SONG' : item.kind === 'short' ? 'SHORT' : 'VIDEO'}
                      </Text>
                    </View>
                    {item.duration ? (
                      <View style={styles.historyDurTag}>
                        <Text style={styles.historyDurText}>{item.duration}</Text>
                      </View>
                    ) : null}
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
              snapToInterval={154}
              snapToAlignment="start"
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.carouselRow}
            >
              {ytmSongs.slice(0, 4).map((song) => (
                <TactilePressable
                  key={`seed-${song.id}`}
                  onPress={() => playMusicTrack(song, ytmSongs, true)}
                  style={styles.historyCard}
                  accessibilityRole="button"
                  accessibilityLabel={`Listen to ${song.title}`}
                >
                  <View style={styles.historyThumbWrap}>
                    <StudioImage source={{ uri: song.thumbnail }} style={styles.historyThumb} contentFit="cover" />
                    <View style={styles.historyKindTag}>
                      <Feather name="music" size={9} color={Colors.accentWhite} />
                      <Text style={styles.historyKindText}>SUGGESTED</Text>
                    </View>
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

        <HairlineDivider insetHorizontal={Spacing.lg} />

        {/* 4. Visual Playlists & Library Stack Cards */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Playlists & Library</Text>
            <Pressable
              onPress={() => setActiveTab('music')}
              style={styles.viewAllChip}
              accessibilityRole="button"
              accessibilityLabel="Browse Music"
            >
              <Text style={styles.viewAllText}>Music</Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            decelerationRate="fast"
            snapToInterval={164}
            snapToAlignment="start"
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carouselRow}
          >
            {/* Liked Music Visual Playlist Card */}
            <TactilePressable
              onPress={() => setLikedModalOpen(true)}
              style={styles.playlistCard}
              accessibilityRole="button"
              accessibilityLabel={`Liked Music, ${likedSongs.length} songs`}
            >
              <LinearGradient
                colors={['#4B1222', '#201018', Colors.surface]}
                style={styles.playlistArtBox}
              >
                {latestLikedCover ? (
                  <StudioImage source={{ uri: latestLikedCover }} style={styles.playlistBgArt} contentFit="cover" />
                ) : null}
                <View style={styles.playlistArtOverlay} />
                <View style={styles.playlistIconBadge}>
                  <Feather name="heart" size={20} color={Colors.accentWhite} />
                </View>
                <View style={styles.playlistCountPill}>
                  <Text style={styles.playlistCountText}>{likedSongs.length}</Text>
                </View>
              </LinearGradient>
              <Text style={styles.playlistTitle} numberOfLines={1}>
                Liked Music
              </Text>
              <Text style={styles.playlistSub} numberOfLines={1}>
                {likedSongs.length} {likedSongs.length === 1 ? 'song' : 'songs'} · Private
              </Text>
            </TactilePressable>

            {/* Saved Mixes Visual Playlist Card */}
            <TactilePressable
              onPress={() => setSavedModalOpen(true)}
              style={styles.playlistCard}
              accessibilityRole="button"
              accessibilityLabel={`Saved Mixes, ${savedStemTracks.length} mixes`}
            >
              <LinearGradient
                colors={['#12284A', '#0F1624', Colors.surface]}
                style={styles.playlistArtBox}
              >
                <View style={styles.playlistIconBadge}>
                  <Feather name="sliders" size={20} color={Colors.accentWhite} />
                </View>
                <View style={styles.playlistCountPill}>
                  <Text style={styles.playlistCountText}>{savedStemTracks.length}</Text>
                </View>
              </LinearGradient>
              <Text style={styles.playlistTitle} numberOfLines={1}>
                Saved Mixes
              </Text>
              <Text style={styles.playlistSub} numberOfLines={1}>
                {savedStemTracks.length} studio {savedStemTracks.length === 1 ? 'mix' : 'mixes'}
              </Text>
            </TactilePressable>

            {/* My Demos Visual Card */}
            <TactilePressable
              onPress={() => {
                syncServerDemos(serverState.resolvedUrl).catch(() => {});
                setDemosModalOpen(true);
              }}
              style={styles.playlistCard}
              accessibilityRole="button"
              accessibilityLabel={`My Demos, ${submittedDemos.length} submitted`}
            >
              <LinearGradient
                colors={['#0F3829', '#0D1C17', Colors.surface]}
                style={styles.playlistArtBox}
              >
                <View style={styles.playlistIconBadge}>
                  <Feather name="mic" size={20} color={Colors.accentWhite} />
                </View>
                <View style={styles.playlistCountPill}>
                  <Text style={styles.playlistCountText}>{submittedDemos.length}</Text>
                </View>
              </LinearGradient>
              <Text style={styles.playlistTitle} numberOfLines={1}>
                My Demos
              </Text>
              <Text style={styles.playlistSub} numberOfLines={1}>
                {submittedDemos.length} {submittedDemos.length === 1 ? 'track' : 'tracks'} pitched
              </Text>
            </TactilePressable>

            {/* User-Created Custom Cloud Playlists */}
            {playlists.map((pl) => {
              const coverUri = pl.songs[0]?.thumbnail || ytmSongs[0]?.thumbnail;
              return (
                <TactilePressable
                  key={pl.id}
                  onPress={() => setActivePlaylistId(pl.id)}
                  style={styles.playlistCard}
                  accessibilityRole="button"
                  accessibilityLabel={`Open playlist ${pl.name}`}
                >
                  <LinearGradient
                    colors={['#1F1C3A', '#12131F', Colors.surface]}
                    style={styles.playlistArtBox}
                  >
                    {coverUri ? (
                      <StudioImage source={{ uri: coverUri }} style={styles.playlistBgArt} contentFit="cover" />
                    ) : null}
                    <View style={styles.playlistArtOverlay} />
                    <View style={styles.playlistIconBadge}>
                      <Feather name="list" size={20} color={Colors.accentWhite} />
                    </View>
                    <View style={styles.playlistCountPill}>
                      <Text style={styles.playlistCountText}>{pl.songs.length}</Text>
                    </View>
                  </LinearGradient>
                  <Text style={styles.playlistTitle} numberOfLines={1}>
                    {pl.name}
                  </Text>
                  <Text style={styles.playlistSub} numberOfLines={1}>
                    {pl.songs.length} {pl.songs.length === 1 ? 'song' : 'songs'} · Synced
                  </Text>
                </TactilePressable>
              );
            })}

            {/* Create New Playlist Card */}
            <TactilePressable
              onPress={() => {
                setPlaylistNameDraft('');
                setNewPlaylistModalOpen(true);
              }}
              style={styles.playlistCard}
              accessibilityRole="button"
              accessibilityLabel="Create new playlist"
            >
              <View style={[styles.playlistArtBox, styles.newPlaylistArtBox]}>
                <View style={styles.playlistIconBadge}>
                  <Feather name="plus" size={22} color={Colors.accentWhite} />
                </View>
              </View>
              <Text style={styles.playlistTitle} numberOfLines={1}>
                New playlist
              </Text>
              <Text style={styles.playlistSub} numberOfLines={1}>
                Tap to create
              </Text>
            </TactilePressable>
          </ScrollView>
        </View>

        <HairlineDivider insetHorizontal={Spacing.lg} />

        {/* 5. Concise Studio Actions (3 crisp rows) */}
        <View style={styles.footerGroup}>
          <Pressable
            onPress={() => setActiveTab('demo')}
            style={({ pressed }) => [styles.footerRow, pressed && styles.footerRowPressed]}
            accessibilityRole="button"
            accessibilityLabel="Pitch a demo to Raoprime"
          >
            <Feather name="upload-cloud" size={18} color={Colors.textSecondary} />
            <View style={styles.footerTextCol}>
              <Text style={styles.footerTitle}>Pitch a Demo</Text>
              <Text style={styles.footerSub}>Send vocals or beats to Raoprime Studio</Text>
            </View>
            <Feather name="chevron-right" size={16} color={Colors.textMuted} />
          </Pressable>

          <HairlineDivider insetHorizontal={52} />

          <Pressable
            onPress={() => setActiveTab('chat')}
            style={({ pressed }) => [styles.footerRow, pressed && styles.footerRowPressed]}
            accessibilityRole="button"
            accessibilityLabel="Open Producer Chat"
          >
            <Feather name="message-circle" size={18} color={Colors.textSecondary} />
            <View style={styles.footerTextCol}>
              <Text style={styles.footerTitle}>Producer Chat</Text>
              <Text style={styles.footerSub}>Room @{chatId}</Text>
            </View>
            <LiveStatusDot color={isLive ? Colors.accentGreen : Colors.accentAmber} size={7} />
            <Feather name="chevron-right" size={16} color={Colors.textMuted} />
          </Pressable>

          <HairlineDivider insetHorizontal={52} />

          <Pressable
            onPress={() => setUpdateModalOpen(true)}
            style={({ pressed }) => [styles.footerRow, pressed && styles.footerRowPressed]}
            accessibilityRole="button"
            accessibilityLabel="Check for App Updates"
          >
            <Feather name="download" size={18} color={Colors.textSecondary} />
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
                setActiveTab('demo');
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
                    setActiveTab('demo');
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
    paddingTop: Spacing.md,
    paddingBottom: 110,
    gap: Spacing.lg,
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
  avatarEditDot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1.5,
    borderColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  displayName: {
    fontFamily: Fonts.displayBold,
    fontSize: 21,
    color: Colors.textPrimary,
    letterSpacing: -0.4,
    flexShrink: 1,
  },
  handlePressable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    alignSelf: 'flex-start',
  },
  handleText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  bioLine: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textMuted,
  },
  actionPillsRow: {
    paddingHorizontal: Spacing.lg,
    gap: 8,
  },
  quickPill: {
    height: 34,
    paddingHorizontal: 13,
    borderRadius: 999,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  quickPillPressed: {
    backgroundColor: Colors.surfaceHighest,
  },
  quickPillText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  pillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.accentGreen,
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
    marginHorizontal: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairline,
    overflow: 'hidden',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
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
