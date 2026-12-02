import AsyncStorage from '@react-native-async-storage/async-storage';
import { DefaultServerConfig } from '../theme';
import type {
  ChatMessage,
  ServerEndpointState,
  ServerMode,
  UserProfile,
  YouTubeFeedResponse,
} from '../types/raoprime';

const KEYS = {
  chatId: 'raoprime_mobile_chat_id',
  profile: 'raoprime_mobile_profile',
  serverMode: 'raoprime_mobile_server_mode',
  customServerUrl: 'raoprime_mobile_custom_server',
  youtubeCache: 'raoprime_mobile_youtube_cache',
  messagesPrefix: 'raoprime_mobile_msgs_',
  demosPrefix: 'raoprime_mobile_demos_',
  savedTracks: 'raoprime_mobile_saved_tracks',
} as const;

export interface StoredDemoEntry {
  id: string;
  artistName: string;
  trackTitle: string;
  genre: string;
  releaseLink?: string;
  fileName?: string;
  submittedAt: string;
  status: string;
}

export function generateGuestRoomId(): string {
  return 'client_' + Math.random().toString(36).slice(2, 7);
}

export function resolveServerUrl(mode: ServerMode, customUrl?: string): string {
  if (mode === 'local') return DefaultServerConfig.localUrl;
  if (mode === 'custom' && customUrl?.trim()) {
    return customUrl.trim().replace(/\/+$/, '');
  }
  return DefaultServerConfig.productionUrl;
}

export function toWebSocketUrl(httpBaseUrl: string): string {
  const clean = httpBaseUrl.replace(/\/+$/, '');
  if (clean.startsWith('https://')) {
    return 'wss://' + clean.slice('https://'.length) + '/ws';
  }
  if (clean.startsWith('http://')) {
    return 'ws://' + clean.slice('http://'.length) + '/ws';
  }
  return `wss://${clean}/ws`;
}

export const AppStorage = {
  async loadOrCreateChatId(): Promise<string> {
    try {
      const existing = await AsyncStorage.getItem(KEYS.chatId);
      if (existing && existing.trim()) return existing.trim();
      const created = generateGuestRoomId();
      await AsyncStorage.setItem(KEYS.chatId, created);
      return created;
    } catch {
      return generateGuestRoomId();
    }
  },

  async setChatId(chatId: string): Promise<string> {
    const cleaned = chatId.trim().replace(/^@/, '') || generateGuestRoomId();
    try {
      await AsyncStorage.setItem(KEYS.chatId, cleaned);
    } catch {}
    return cleaned;
  },

  async loadProfile(chatId: string): Promise<UserProfile> {
    const empty: UserProfile = {
      chatId,
      verified: false,
      status: 'guest',
      provider: 'direct',
      photoUrl: null,
      email: null,
      name: null,
      phoneNumber: null,
      role: 'Indie Vocalist',
      bio: null,
    };
    try {
      const raw = await AsyncStorage.getItem(KEYS.profile);
      if (!raw) return empty;
      const parsed = JSON.parse(raw) as Partial<UserProfile>;
      return { ...empty, ...parsed, chatId };
    } catch {
      return empty;
    }
  },

  async saveProfile(profile: UserProfile): Promise<void> {
    try {
      await AsyncStorage.setItem(KEYS.profile, JSON.stringify(profile));
    } catch {}
  },

  async loadServerState(): Promise<ServerEndpointState> {
    try {
      const [rawMode, rawCustom] = await Promise.all([
        AsyncStorage.getItem(KEYS.serverMode),
        AsyncStorage.getItem(KEYS.customServerUrl),
      ]);
      const mode: ServerMode =
        rawMode === 'local' || rawMode === 'custom' ? rawMode : 'production';
      const customUrl = rawCustom ?? DefaultServerConfig.localUrl;
      return {
        mode,
        customUrl,
        resolvedUrl: resolveServerUrl(mode, customUrl),
      };
    } catch {
      return {
        mode: 'production',
        customUrl: DefaultServerConfig.localUrl,
        resolvedUrl: DefaultServerConfig.productionUrl,
      };
    }
  },

  async saveServerState(mode: ServerMode, customUrl: string): Promise<ServerEndpointState> {
    const resolvedUrl = resolveServerUrl(mode, customUrl);
    try {
      await AsyncStorage.setItem(KEYS.serverMode, mode);
      await AsyncStorage.setItem(KEYS.customServerUrl, customUrl);
    } catch {}
    return { mode, customUrl, resolvedUrl };
  },

  async loadCachedMessages(chatId: string): Promise<ChatMessage[]> {
    try {
      const raw = await AsyncStorage.getItem(KEYS.messagesPrefix + chatId);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as ChatMessage[]) : [];
    } catch {
      return [];
    }
  },

  async saveCachedMessages(chatId: string, messages: ChatMessage[]): Promise<void> {
    try {
      await AsyncStorage.setItem(
        KEYS.messagesPrefix + chatId,
        JSON.stringify(messages.slice(-150)),
      );
    } catch {}
  },

  async loadCachedYoutubeFeed(): Promise<YouTubeFeedResponse | null> {
    try {
      const raw = await AsyncStorage.getItem(KEYS.youtubeCache);
      return raw ? (JSON.parse(raw) as YouTubeFeedResponse) : null;
    } catch {
      return null;
    }
  },

  async saveCachedYoutubeFeed(feed: YouTubeFeedResponse): Promise<void> {
    try {
      await AsyncStorage.setItem(KEYS.youtubeCache, JSON.stringify(feed));
    } catch {}
  },

  async loadSubmittedDemos(chatId: string): Promise<StoredDemoEntry[]> {
    try {
      const raw = await AsyncStorage.getItem(KEYS.demosPrefix + chatId);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as StoredDemoEntry[]) : [];
    } catch {
      return [];
    }
  },

  async addSubmittedDemo(chatId: string, entry: StoredDemoEntry): Promise<StoredDemoEntry[]> {
    const current = await this.loadSubmittedDemos(chatId);
    const next = [entry, ...current.filter((d) => d.id !== entry.id)].slice(0, 20);
    try {
      await AsyncStorage.setItem(KEYS.demosPrefix + chatId, JSON.stringify(next));
    } catch {}
    return next;
  },

  async replaceSubmittedDemos(chatId: string, entries: StoredDemoEntry[]): Promise<StoredDemoEntry[]> {
    const next = entries.slice(0, 20);
    try {
      await AsyncStorage.setItem(KEYS.demosPrefix + chatId, JSON.stringify(next));
    } catch {}
    return next;
  },

  async loadSavedTrackIds(): Promise<string[]> {
    try {
      const raw = await AsyncStorage.getItem(KEYS.savedTracks);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as string[]) : [];
    } catch {
      return [];
    }
  },

  async toggleSavedTrackId(trackId: string): Promise<string[]> {
    const current = await this.loadSavedTrackIds();
    const exists = current.includes(trackId);
    const next = exists ? current.filter((id) => id !== trackId) : [trackId, ...current];
    try {
      await AsyncStorage.setItem(KEYS.savedTracks, JSON.stringify(next));
    } catch {}
    return next;
  },
};
