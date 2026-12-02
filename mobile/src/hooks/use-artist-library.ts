import { useCallback, useEffect, useState } from 'react';
import { fetchArtistDemos } from '../services/api';
import { AppStorage, type StoredDemoEntry } from '../services/storage';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';
import { formatDemoStatusLabel } from '../utils/message-helpers';

type LibrarySnapshot = {
  chatId: string;
  demos: StoredDemoEntry[];
  savedTrackIds: string[];
  ready: boolean;
};

let snapshot: LibrarySnapshot = {
  chatId: '',
  demos: [],
  savedTrackIds: [],
  ready: false,
};

const listeners = new Set<(next: LibrarySnapshot) => void>();

function emit(next: LibrarySnapshot): void {
  snapshot = next;
  listeners.forEach((listener) => listener(next));
}

async function hydrateForRoom(chatId: string): Promise<void> {
  if (!chatId) return;
  const [demos, savedTrackIds] = await Promise.all([
    AppStorage.loadSubmittedDemos(chatId),
    AppStorage.loadSavedTrackIds(),
  ]);
  emit({ chatId, demos, savedTrackIds, ready: true });
}

/**
 * Shared reactive store syncing submitted demos (including live server review status)
 * and saved studio tracks across tabs.
 */
export function useArtistLibrary(chatId: string) {
  const [state, setState] = useState<LibrarySnapshot>(snapshot);

  useEffect(() => {
    listeners.add(setState);
    if (chatId && (!snapshot.ready || snapshot.chatId !== chatId)) {
      hydrateForRoom(chatId).catch(() => {});
    }
    return () => {
      listeners.delete(setState);
    };
  }, [chatId]);

  const recordDemo = useCallback(
    async (
      entry: Omit<StoredDemoEntry, 'submittedAt' | 'status'> & {
        id?: string;
        submittedAt?: string;
        status?: string;
      },
    ) => {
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
        if (!res?.demos?.length) return;
        const local = await AppStorage.loadSubmittedDemos(chatId);
        const byId = new Map<string, StoredDemoEntry>();
        for (const item of local) {
          byId.set(item.id, item);
        }
        for (const srv of res.demos) {
          byId.set(srv.id, {
            id: srv.id,
            artistName: srv.artistName,
            trackTitle: srv.trackTitle,
            genre: srv.genre,
            releaseLink: srv.trackUrl ?? undefined,
            fileName: srv.file?.originalName,
            submittedAt: srv.submittedAt,
            status: formatDemoStatusLabel(srv.status),
          });
        }
        const merged = Array.from(byId.values()).sort(
          (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
        );
        for (const m of merged) {
          await AppStorage.addSubmittedDemo(chatId, m);
        }
        emit({ ...snapshot, chatId, demos: merged, ready: true });
      } catch {
        // Offline gracefully keeps cached submissions
      }
    },
    [chatId],
  );

  const toggleSavedTrack = useCallback(async (trackId: string) => {
    const savedTrackIds = await AppStorage.toggleSavedTrackId(trackId);
    triggerSelectionHaptic();
    emit({ ...snapshot, savedTrackIds, ready: true });
    return savedTrackIds.includes(trackId);
  }, []);

  return {
    submittedDemos: state.demos,
    savedTrackIds: state.savedTrackIds,
    libraryReady: state.ready,
    recordDemo,
    syncServerDemos,
    toggleSavedTrack,
  };
}
