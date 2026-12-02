import { useCallback, useEffect, useState } from 'react';
import { AppStorage, type StoredDemoEntry } from '../services/storage';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';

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
 * Shared reactive store syncing submitted demos and saved studio tracks across tabs.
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
    async (entry: Omit<StoredDemoEntry, 'id' | 'submittedAt' | 'status'>) => {
      const targetRoom = chatId || 'default';
      const item: StoredDemoEntry = {
        ...entry,
        id: `demo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        submittedAt: new Date().toISOString(),
        status: 'In A&R Review',
      };
      const demos = await AppStorage.addSubmittedDemo(targetRoom, item);
      triggerSuccessHaptic();
      emit({ ...snapshot, chatId: targetRoom, demos, ready: true });
      return item;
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
    toggleSavedTrack,
  };
}
