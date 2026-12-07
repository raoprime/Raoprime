import React, { useState } from 'react';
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
import * as WebBrowser from 'expo-web-browser';
import { useApp } from '../context/app-context';
import { useAudioStudio } from '../context/audio-context';
import { useArtistLibrary } from '../hooks/use-artist-library';
import { Colors, Fonts, HairlineWidth, Radii, Spacing, WebInputReset } from '../theme';
import type { YouTubeMusicSong } from '../types/raoprime';
import { triggerSelectionHaptic } from '../utils/haptics';
import { StudioImage } from './studio-image';
import { HairlineDivider, ModalSafeContainer } from './ui-primitives';

/**
 * Shared 3-dot Song Actions & Add-to-Playlist bottom sheet reused across
 * MusicScreen, HomeScreen, AlbumDetailModal, and FullPlayerSheet.
 */
export function SongActionSheet({
  song,
  onClose,
}: {
  song: YouTubeMusicSong | null;
  onClose: () => void;
}) {
  const {
    chatId,
    playlists,
    createPlaylist,
    addSongToPlaylist,
    showToast,
  } = useApp();
  const { playNextInQueue, appendToQueue } = useAudioStudio();
  const { likedSongs, toggleLikedSong } = useArtistLibrary(chatId);

  const [showPlaylistPicker, setShowPlaylistPicker] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');

  if (!song) return null;
  const isLiked = likedSongs.some((s) => s.id === song.id);

  const closeClean = () => {
    setShowPlaylistPicker(false);
    setNewPlaylistName('');
    onClose();
  };

  return (
    <Modal
      visible={Boolean(song)}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={closeClean}
    >
      <ModalSafeContainer style={styles.backdrop} ignoreTop>
        <Pressable style={styles.backdropHit} onPress={closeClean}>
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.grabber} />

            <View style={styles.header}>
              <StudioImage source={{ uri: song.thumbnail }} style={styles.thumb} contentFit="cover" />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.title} numberOfLines={1}>
                  {song.title}
                </Text>
                <Text style={styles.sub} numberOfLines={1}>
                  {song.artist}{song.duration ? ` · ${song.duration}` : ''}
                </Text>
              </View>
            </View>

            <HairlineDivider />

            {showPlaylistPicker ? (
              <View style={styles.pickerWrap}>
                <View style={styles.pickerHead}>
                  <Pressable onPress={() => setShowPlaylistPicker(false)} hitSlop={8}>
                    <Feather name="arrow-left" size={18} color={Colors.textPrimary} />
                  </Pressable>
                  <Text style={styles.pickerTitle}>Save to playlist</Text>
                </View>

                <View style={styles.createRow}>
                  <TextInput
                    value={newPlaylistName}
                    onChangeText={setNewPlaylistName}
                    placeholder="New playlist name..."
                    placeholderTextColor={Colors.textMuted}
                    maxLength={60}
                    style={[styles.createInput, WebInputReset]}
                    onSubmitEditing={async () => {
                      const pl = await createPlaylist(newPlaylistName, song);
                      if (pl) closeClean();
                    }}
                  />
                  <Pressable
                    onPress={async () => {
                      const pl = await createPlaylist(newPlaylistName, song);
                      if (pl) closeClean();
                    }}
                    style={styles.createBtn}
                  >
                    <Text style={styles.createBtnText}>Create</Text>
                  </Pressable>
                </View>

                <ScrollView style={{ maxHeight: 200 }} showsVerticalScrollIndicator={false}>
                  {playlists.length === 0 ? (
                    <Text style={styles.emptyPlaylistHint}>
                      Create your first playlist above to save tracks.
                    </Text>
                  ) : (
                    playlists.map((pl) => {
                      const alreadyIn = pl.songs.some((s) => s.id === song.id);
                      return (
                        <Pressable
                          key={pl.id}
                          onPress={async () => {
                            await addSongToPlaylist(pl.id, song);
                            closeClean();
                          }}
                          style={({ pressed }) => [styles.actionRow, pressed && styles.rowPressed]}
                        >
                          <Feather
                            name={alreadyIn ? 'check-circle' : 'list'}
                            size={18}
                            color={alreadyIn ? Colors.accentGreen : Colors.textPrimary}
                          />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.actionLabel}>{pl.name}</Text>
                            <Text style={styles.actionSub}>
                              {pl.songs.length} {pl.songs.length === 1 ? 'song' : 'songs'}
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })
                  )}
                </ScrollView>
              </View>
            ) : (
              <View style={styles.actionsWrap}>
                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    playNextInQueue(song);
                    closeClean();
                  }}
                  style={({ pressed }) => [styles.actionRow, pressed && styles.rowPressed]}
                >
                  <Feather name="skip-forward" size={18} color={Colors.textPrimary} />
                  <Text style={styles.actionLabel}>Play next</Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    appendToQueue(song);
                    closeClean();
                  }}
                  style={({ pressed }) => [styles.actionRow, pressed && styles.rowPressed]}
                >
                  <Feather name="plus-circle" size={18} color={Colors.textPrimary} />
                  <Text style={styles.actionLabel}>Add to queue</Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    setShowPlaylistPicker(true);
                  }}
                  style={({ pressed }) => [styles.actionRow, pressed && styles.rowPressed]}
                >
                  <Feather name="folder-plus" size={18} color={Colors.textPrimary} />
                  <Text style={styles.actionLabel}>Add to playlist</Text>
                </Pressable>

                <Pressable
                  onPress={async () => {
                    const added = await toggleLikedSong(song);
                    showToast(added ? `Added ${song.title} to Liked Music` : 'Removed from Liked Music');
                    closeClean();
                  }}
                  style={({ pressed }) => [styles.actionRow, pressed && styles.rowPressed]}
                >
                  <Feather
                    name="heart"
                    size={18}
                    color={isLiked ? Colors.ytRed : Colors.textPrimary}
                  />
                  <Text style={styles.actionLabel}>
                    {isLiked ? 'Remove from Liked Music' : 'Save to Liked Music'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={async () => {
                    triggerSelectionHaptic();
                    await Clipboard.setStringAsync(`raoprime://track/${song.id}`);
                    showToast('Copied Raoprime track link');
                    closeClean();
                  }}
                  style={({ pressed }) => [styles.actionRow, pressed && styles.rowPressed]}
                >
                  <Feather name="share-2" size={18} color={Colors.textPrimary} />
                  <Text style={styles.actionLabel}>Copy deep share link</Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    const url = song.ytMusicUrl || `https://music.youtube.com/watch?v=${song.id}`;
                    closeClean();
                    WebBrowser.openBrowserAsync(url).catch(() => {});
                  }}
                  style={({ pressed }) => [styles.actionRow, pressed && styles.rowPressed]}
                >
                  <Feather name="external-link" size={18} color={Colors.textPrimary} />
                  <Text style={styles.actionLabel}>Open in YouTube Music</Text>
                </Pressable>
              </View>
            )}
          </Pressable>
        </Pressable>
      </ModalSafeContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    backgroundColor: 'rgba(0,0,0,0.72)',
  },
  backdropHit: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderTopWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
    paddingBottom: 24,
    gap: 10,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginBottom: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: Colors.surfaceElevated,
  },
  title: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  sub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  actionsWrap: {
    gap: 2,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 11,
    paddingHorizontal: 6,
    borderRadius: Radii.md,
  },
  rowPressed: {
    backgroundColor: Colors.surfaceElevated,
  },
  actionLabel: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 14.5,
    color: Colors.textPrimary,
  },
  actionSub: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 11.5,
    color: Colors.textSecondary,
  },
  pickerWrap: {
    gap: 10,
  },
  pickerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pickerTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 15.5,
    color: Colors.textPrimary,
  },
  createRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  createInput: {
    flex: 1,
    height: 40,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: HairlineWidth,
    borderColor: Colors.hairlineStrong,
    paddingHorizontal: 12,
    fontFamily: Fonts.bodyRegular,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  createBtn: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: Radii.md,
    backgroundColor: Colors.accentWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createBtnText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.background,
  },
  emptyPlaylistHint: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    color: Colors.textSecondary,
    paddingVertical: 12,
  },
});
