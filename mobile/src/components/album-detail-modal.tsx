import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { Colors, Fonts, HairlineWidth, Radii, Spacing } from '../theme';
import type { YouTubeMusicAlbum, YouTubeMusicSong } from '../types/raoprime';
import { formatHighlightedPlays } from '../utils/message-helpers';
import { SongActionSheet } from './song-action-sheet';
import { StudioImage } from './studio-image';
import { AnimatedWaveform, HairlineDivider, ModalSafeContainer, TactilePressable } from './ui-primitives';

/**
 * Shared Album & Single Release Tracklist sheet reused across HomeScreen and MusicScreen.
 */
export function AlbumDetailModal({
  album,
  fallbackSongs = [],
  onClose,
}: {
  album: YouTubeMusicAlbum | null;
  fallbackSongs?: YouTubeMusicSong[];
  onClose: () => void;
}) {
  const { chatId, showToast } = useApp();
  const {
    playerMode,
    currentMusicSong,
    isPlaying,
    playMusicTrack,
    setFullPlayerOpen,
  } = useAudioStudio();
  const { likedSongs, toggleLikedSong } = useArtistLibrary(chatId);
  const [menuSong, setMenuSong] = useState<YouTubeMusicSong | null>(null);

  if (!album) return null;

  const tracksList: YouTubeMusicSong[] =
    album.tracks && album.tracks.length > 0
      ? album.tracks.map((t) => ({
          ...t,
          thumbnail: t.thumbnail || album.thumbnail,
          album: t.album || album.title,
        }))
      : fallbackSongs.slice(0, 12);

  const likedIdSet = new Set(likedSongs.map((s) => s.id));

  const playAlbumFrom = (index: number, shuffle = false) => {
    if (tracksList.length === 0) {
      WebBrowser.openBrowserAsync(album.ytMusicUrl).catch(() => {});
      return;
    }
    const queue = shuffle
      ? [...tracksList].sort(() => Math.random() - 0.5)
      : tracksList;
    const picked = shuffle ? queue[0] : (tracksList[index] || queue[0]);
    onClose();
    playMusicTrack(picked, queue, true);
  };

  return (
    <Modal
      visible={Boolean(album)}
      animationType="slide"
      transparent={false}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <ModalSafeContainer style={styles.root}>
        <View style={styles.topBar}>
          <Pressable
            onPress={onClose}
            style={styles.backBtn}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close album"
          >
            <Feather name="arrow-left" size={20} color={Colors.textPrimary} />
          </Pressable>
          <Text style={styles.topBarTitle} numberOfLines={1}>
            Release
          </Text>
          <Pressable
            onPress={() => WebBrowser.openBrowserAsync(album.ytMusicUrl).catch(() => {})}
            hitSlop={8}
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Open release on YouTube Music"
          >
            <Feather name="external-link" size={18} color={Colors.textSecondary} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
          <View style={styles.heroWrap}>
            <StudioImage
              source={{ uri: album.thumbnail }}
              fallbackSource={
                album.tracks?.[0]?.id
                  ? { uri: `https://i.ytimg.com/vi/${album.tracks[0].id}/hqdefault.jpg` }
                  : undefined
              }
              style={styles.heroArt}
              contentFit="cover"
            />
            <Text style={styles.albumTitle}>{album.title}</Text>
            <Text style={styles.albumSub}>
              {album.artist} · {tracksList.length} {tracksList.length === 1 ? 'track' : 'tracks'}
            </Text>

            <View style={styles.ctaRow}>
              <TactilePressable
                onPress={() => playAlbumFrom(0, false)}
                style={styles.playAllBtn}
              >
                <Feather name="play" size={15} color={Colors.background} />
                <Text style={styles.playAllText}>Play All</Text>
              </TactilePressable>

              <TactilePressable
                onPress={() => playAlbumFrom(0, true)}
                style={styles.shuffleBtn}
              >
                <Feather name="shuffle" size={15} color={Colors.textPrimary} />
                <Text style={styles.shuffleText}>Shuffle</Text>
              </TactilePressable>
            </View>
          </View>

          <HairlineDivider insetHorizontal={Spacing.lg} />

          <View style={styles.trackList}>
            {tracksList.map((song, idx) => {
              const isCurrent = playerMode === 'music' && currentMusicSong?.id === song.id;
              const isLiked = likedIdSet.has(song.id);
              const playsLabel = formatHighlightedPlays(song.plays, song.showPlays);
              return (
                <View key={`${album.browseId}-${song.id}-${idx}`}>
                  {idx > 0 ? <HairlineDivider insetHorizontal={54} /> : null}
                  <Pressable
                    onPress={() => {
                      if (isCurrent) {
                        onClose();
                        setFullPlayerOpen(true);
                      } else {
                        playAlbumFrom(idx, false);
                      }
                    }}
                    style={({ pressed }) => [styles.trackRow, pressed && styles.rowPressed]}
                  >
                    <View style={styles.idxBox}>
                      {isCurrent && isPlaying ? (
                        <AnimatedWaveform playing color={Colors.accentBlue} maxHeight={12} />
                      ) : (
                        <Text style={[styles.idxNum, isCurrent && { color: Colors.accentBlue }]}>
                          {idx + 1}
                        </Text>
                      )}
                    </View>

                    <View style={styles.trackMeta}>
                      <Text
                        style={[styles.trackTitle, isCurrent && { color: Colors.accentBlue }]}
                        numberOfLines={1}
                      >
                        {song.title}
                      </Text>
                      <Text style={styles.trackSub} numberOfLines={1}>
                        {song.artist}
                        {playsLabel ? ` · ${playsLabel}` : song.duration ? ` · ${song.duration}` : ''}
                      </Text>
                    </View>

                    <Pressable
                      onPress={async (e) => {
                        e.stopPropagation();
                        const added = await toggleLikedSong(song);
                        showToast(added ? `Added ${song.title} to Liked Music` : 'Removed from Liked Music');
                      }}
                      hitSlop={8}
                      style={styles.iconBtn}
                    >
                      <Feather
                        name="heart"
                        size={16}
                        color={isLiked ? Colors.ytRed : Colors.textMuted}
                      />
                    </Pressable>

                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        setMenuSong(song);
                      }}
                      hitSlop={8}
                      style={styles.iconBtn}
                    >
                      <Feather name="more-vertical" size={16} color={Colors.textSecondary} />
                    </Pressable>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </ScrollView>

        <SongActionSheet song={menuSong} onClose={() => setMenuSong(null)} />
      </ModalSafeContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  topBar: {
    height: 48,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: HairlineWidth,
    borderBottomColor: Colors.hairline,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 15.5,
    color: Colors.textPrimary,
  },
  scrollBody: {
    paddingBottom: 60,
  },
  heroWrap: {
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xl,
    gap: 8,
  },
  heroArt: {
    width: 196,
    height: 196,
    borderRadius: 16,
    backgroundColor: Colors.surfaceElevated,
    marginBottom: 8,
  },
  albumTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 21,
    color: Colors.textPrimary,
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  albumSub: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  playAllBtn: {
    height: 40,
    paddingHorizontal: 22,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accentWhite,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  playAllText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.background,
  },
  shuffleBtn: {
    height: 40,
    paddingHorizontal: 18,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceElevated,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  shuffleText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  trackList: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
  },
  rowPressed: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radii.md,
  },
  idxBox: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  idxNum: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 13,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  trackMeta: {
    flex: 1,
    gap: 2,
  },
  trackTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  trackSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  iconBtn: {
    padding: 6,
  },
});
