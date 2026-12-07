import { useCallback, useEffect, useState } from 'react';
import { fetchArtistDemos } from '../services/api';
import { AppStorage, type StoredDemoEntry } from '../services/storage';
import type { YouTubeMusicSong } from '../types/raoprime';
import { formatDemoStatusLabel } from '../utils/message-helpers';
import { triggerSuccessHaptic } from '../utils/haptics';

type LibrarySnapshot = {
  chatId: string;
  demos: StoredDemoEntry[];
  savedTrackIds: string[];
  likedSongs: YouTubeMusicSong[];
  ready: boolean;
};

let snapshot: LibrarySnapshot = {
  chatId: '',
  demos: [],
  savedTrackIds: [],
  likedSongs: [],
  ready: false,
};

const listeners = new Set<(next: LibrarySnapshot) => void>();
const mutationListeners = new Set<() => void>();

function emit(next: LibrarySnapshot, notifyCloud = false): void {
  snapshot = next;
  listeners.forEach((listener) => listener(next));
  if (notifyCloud) {
    mutationListeners.forEach((cb) => cb());
  }
}

export function subscribeLibraryMutations(cb: () => void): () => void {
  mutationListeners.add(cb);
  return () => mutationListeners.delete(cb);
}

export function getArtistLibrarySnapshot(): { savedTrackIds: string[]; likedSongs: YouTubeMusicSong[] } {
  return {
    savedTrackIds: snapshot.savedTrackIds,
    likedSongs: snapshot.likedSongs,
  };
}

export async function replaceArtistLibraryFromCloud(patch: {
  likedSongs?: YouTubeMusicSong[];
  savedTrackIds?: string[];
}): Promise<void> {
  const nextLiked = patch.likedSongs !== undefined
    ? await AppStorage.setLikedSongs(patch.likedSongs)
    : snapshot.likedSongs;
  const nextSaved = patch.savedTrackIds !== undefined
    ? await AppStorage.setSavedTrackIds(patch.savedTrackIds)
    : snapshot.savedTrackIds;
  emit({ ...snapshot, likedSongs: nextLiked, savedTrackIds: nextSaved, ready: true }, false);
}

async function hydrateForRoom(chatId: string): Promise<void> {
  if (!chatId) return;
  const [demos, savedTrackIds, likedSongs] = await Promise.all([
    AppStorage.loadSubmittedDemos(chatId),
    AppStorage.loadSavedTrackIds(),
    AppStorage.loadLikedSongs(),
  ]);
  emit({ chatId, demos, savedTrackIds, likedSongs, ready: true });
}

/**
 * Shared reactive store syncing submitted demos, saved Mix Lab stems,
 * and liked official YouTube Music songs across tabs.
 */
export function useArtistLibrary(chatId: string) {
  const [state, setState] = useState<LibrarySnapshot>(snapshot);

  useEffect(() => {
    listeners.add(setState);
    if (!snapshot.ready || (chatId && snapshot.chatId !== chatId)) {
      hydrateForRoom(chatId || 'default');
    }
    return () => {
      listeners.delete(setState);
    };
  }, [chatId]);

  const recordDemo = useCallback(
    async (entry: {
      id?: string;
      artistName: string;
      trackTitle: string;
      genre: string;
      releaseLink?: string;
      fileName?: string;
      status?: string;
      submittedAt?: string;
    }) => {
      const targetRoom = chatId || 'default';
      const item: StoredDemoEntry = {
        ...entry,
        id: entry.id || `demo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        submittedAt: entry.submittedAt || new Date().toISOString(),
        status: formatDemoStatusLabel(entry.status || 'pending'),
      };
      const demos = await AppStorage.addSubmittedDemo(targetRoom, item);
      triggerSuccessHaptic();
      emit({ ...snapshot, chatId: targetRoom, demos, ready: true });
      return item;
    },
    [chatId],
  );

  const syncServerDemos = useCallback(
    async (baseUrl: string) => {
      if (!chatId || !baseUrl) return;
      try {
        const res = await fetchArtistDemos(baseUrl, chatId);
        if (!res || !Array.isArray(res.demos)) return;
        const synced = res.demos
          .map((srv) => ({
            id: srv.id,
            artistName: srv.artistName,
            trackTitle: srv.trackTitle,
            genre: srv.genre,
            releaseLink: srv.trackUrl ?? undefined,
            fileName: srv.file?.originalName,
            submittedAt: srv.submittedAt,
            status: formatDemoStatusLabel(srv.status),
          }))
          .sort(
            (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
          );
        await AppStorage.replaceSubmittedDemos(chatId, synced).catch(async () => {
          for (const m of synced) {
            await AppStorage.addSubmittedDemo(chatId, m);
          }
        });
        emit({ ...snapshot, chatId, demos: synced, ready: true });
      } catch {
        // Offline gracefully keeps cached submissions
      }
    },
    [chatId],
  );

  const toggleSavedTrack = useCallback(async (trackId: string) => {
    const savedTrackIds = await AppStorage.toggleSavedTrackId(trackId);
    emit({ ...snapshot, savedTrackIds, ready: true }, true);
    return savedTrackIds.includes(trackId);
  }, []);

  const toggleLikedSong = useCallback(async (song: YouTubeMusicSong) => {
    const likedSongs = await AppStorage.toggleLikedSong(song);
    emit({ ...snapshot, likedSongs, ready: true }, true);
    return likedSongs.some((s) => s.id === song.id);
  }, []);

  return {
    submittedDemos: state.demos,
    savedTrackIds: state.savedTrackIds,
    likedSongs: state.likedSongs,
    libraryReady: state.ready,
    recordDemo,
    syncServerDemos,
    toggleSavedTrack,
    toggleLikedSong,
  };
}
