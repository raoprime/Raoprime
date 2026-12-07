import AsyncStorage from '@react-native-async-storage/async-storage';
import { DefaultServerConfig } from '../theme';
import type {
  ChatMessage,
  MediaHistoryItem,
  ServerEndpointState,
  ServerMode,
  UserPlaylist,
  UserProfile,
  YouTubeFeedResponse,
  YouTubeMusicSong,
} from '../types/raoprime';

const KEYS = {
  chatId: 'raoprime_mobile_chat_id',
  profile: 'raoprime_mobile_profile',
  serverMode: 'raoprime_mobile_server_mode',
  customServerUrl: 'raoprime_mobile_custom_server',
  youtubeCache: 'raoprime_mobile_youtube_cache',
  messagesPrefix: 'raoprime_mobile_msgs_',
  outboxPrefix: 'raoprime_mobile_outbox_',
  demosPrefix: 'raoprime_mobile_demos_',
  savedTracks: 'raoprime_mobile_saved_tracks',
  likedMusicSongs: 'raoprime_mobile_liked_songs',
  likedVideos: 'raoprime_mobile_liked_videos',
  subscribedChannel: 'raoprime_mobile_subscribed_channel',
  mediaHistory: 'raoprime_mobile_media_history',
  playlists: 'raoprime_mobile_playlists_v1',
  recentSearches: 'raoprime_mobile_recent_searches_v1',
  preferences: 'raoprime_mobile_prefs',
} as const;

const DEFAULT_PREFERENCES = {
  hapticsEnabled: true,
  autoPlayNextStem: true,
  defaultPlaybackRate: 1.0,
};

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

  async loadAuthSession(): Promise<{ token: string | null; username: string | null }> {
    try {
      const raw = await AsyncStorage.getItem('raoprime_auth_session_v1');
      if (!raw) return { token: null, username: null };
      const parsed = JSON.parse(raw) as { token?: string; username?: string };
      return {
        token: parsed.token || null,
        username: parsed.username || null,
      };
    } catch {
      return { token: null, username: null };
    }
  },

  async saveAuthSession(token: string | null, username: string | null): Promise<void> {
    try {
      if (token && username) {
        await AsyncStorage.setItem(
          'raoprime_auth_session_v1',
          JSON.stringify({ token, username }),
        );
      } else {
        await AsyncStorage.removeItem('raoprime_auth_session_v1');
      }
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

  async loadLikedSongs(): Promise<YouTubeMusicSong[]> {
    try {
      const raw = await AsyncStorage.getItem(KEYS.likedMusicSongs);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as YouTubeMusicSong[]) : [];
    } catch {
      return [];
    }
  },

  async toggleLikedSong(song: YouTubeMusicSong): Promise<YouTubeMusicSong[]> {
    const current = await this.loadLikedSongs();
    const exists = current.some((s) => s.id === song.id);
    const next = exists ? current.filter((s) => s.id !== song.id) : [song, ...current].slice(0, 60);
    try {
      await AsyncStorage.setItem(KEYS.likedMusicSongs, JSON.stringify(next));
    } catch {}
    return next;
  },

  async loadMediaHistory(): Promise<MediaHistoryItem[]> {
    try {
      const raw = await AsyncStorage.getItem(KEYS.mediaHistory);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as MediaHistoryItem[]) : [];
    } catch {
      return [];
    }
  },

  async addMediaHistoryItem(item: Omit<MediaHistoryItem, 'playedAt'>): Promise<MediaHistoryItem[]> {
    const current = await this.loadMediaHistory();
    const entry: MediaHistoryItem = { ...item, playedAt: new Date().toISOString() };
    const next = [entry, ...current.filter((h) => h.id !== item.id)].slice(0, 24);
    try {
      await AsyncStorage.setItem(KEYS.mediaHistory, JSON.stringify(next));
    } catch {}
    return next;
  },

  async clearMediaHistory(): Promise<void> {
    try {
      await AsyncStorage.removeItem(KEYS.mediaHistory);
    } catch {}
  },

  async loadPreferences(): Promise<{
    hapticsEnabled: boolean;
    autoPlayNextStem: boolean;
    defaultPlaybackRate: number;
  }> {
    try {
      const raw = await AsyncStorage.getItem(KEYS.preferences);
      if (!raw) return { ...DEFAULT_PREFERENCES };
      const parsed = JSON.parse(raw) as Partial<typeof DEFAULT_PREFERENCES>;
      return {
        hapticsEnabled:
          typeof parsed.hapticsEnabled === 'boolean'
            ? parsed.hapticsEnabled
            : DEFAULT_PREFERENCES.hapticsEnabled,
        autoPlayNextStem:
          typeof parsed.autoPlayNextStem === 'boolean'
            ? parsed.autoPlayNextStem
            : DEFAULT_PREFERENCES.autoPlayNextStem,
        defaultPlaybackRate:
          typeof parsed.defaultPlaybackRate === 'number' &&
          [0.85, 1, 1.25, 1.5].includes(parsed.defaultPlaybackRate)
            ? parsed.defaultPlaybackRate
            : DEFAULT_PREFERENCES.defaultPlaybackRate,
      };
    } catch {
      return { ...DEFAULT_PREFERENCES };
    }
  },

  async savePreferences(
    prefs: Partial<{
      hapticsEnabled: boolean;
      autoPlayNextStem: boolean;
      defaultPlaybackRate: number;
    }>,
  ): Promise<{
    hapticsEnabled: boolean;
    autoPlayNextStem: boolean;
    defaultPlaybackRate: number;
  }> {
    const current = await this.loadPreferences();
    const next = { ...current, ...prefs };
    try {
      await AsyncStorage.setItem(KEYS.preferences, JSON.stringify(next));
    } catch {}
    return next;
  },

  async getCacheSummary(chatId: string): Promise<{
    cachedVideosCount: number;
    cachedMessagesCount: number;
    savedTracksCount: number;
    demosCount: number;
    estimatedKb: number;
  }> {
    try {
      const [ytRaw, msgRaw, demoRaw, trackRaw] = await Promise.all([
        AsyncStorage.getItem(KEYS.youtubeCache),
        chatId ? AsyncStorage.getItem(KEYS.messagesPrefix + chatId) : Promise.resolve(null),
        chatId ? AsyncStorage.getItem(KEYS.demosPrefix + chatId) : Promise.resolve(null),
        AsyncStorage.getItem(KEYS.savedTracks),
      ]);
      const ytParsed = ytRaw ? (JSON.parse(ytRaw) as YouTubeFeedResponse) : null;
      const msgParsed = msgRaw ? JSON.parse(msgRaw) : [];
      const demoParsed = demoRaw ? JSON.parse(demoRaw) : [];
      const trackParsed = trackRaw ? JSON.parse(trackRaw) : [];

      const ytCount =
        (Array.isArray(ytParsed?.videos) ? ytParsed.videos.length : 0) +
        (Array.isArray(ytParsed?.shorts) ? ytParsed.shorts.length : 0) +
        (Array.isArray(ytParsed?.featured) && !ytParsed?.videos ? ytParsed.featured.length : 0);

      const totalBytes =
        (ytRaw?.length || 0) +
        (msgRaw?.length || 0) +
        (demoRaw?.length || 0) +
        (trackRaw?.length || 0);

      return {
        cachedVideosCount: ytCount,
        cachedMessagesCount: Array.isArray(msgParsed) ? msgParsed.length : 0,
        demosCount: Array.isArray(demoParsed) ? demoParsed.length : 0,
        savedTracksCount: Array.isArray(trackParsed) ? trackParsed.length : 0,
        estimatedKb: Math.max(0, Math.round((totalBytes / 1024) * 10) / 10),
      };
    } catch {
      return {
        cachedVideosCount: 0,
        cachedMessagesCount: 0,
        demosCount: 0,
        savedTracksCount: 0,
        estimatedKb: 0,
      };
    }
  },

  async clearLocalCaches(chatId: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(KEYS.youtubeCache);
      if (chatId) {
        await AsyncStorage.removeItem(KEYS.messagesPrefix + chatId);
      }
    } catch {}
  },

  async loadLikedVideos(): Promise<string[]> {
    try {
      const raw = await AsyncStorage.getItem(KEYS.likedVideos);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  },

  async toggleLikedVideo(videoId: string): Promise<{ liked: boolean; list: string[] }> {
    const clean = String(videoId || '').trim();
    const cur = await this.loadLikedVideos();
    const exists = cur.includes(clean);
    const next = exists ? cur.filter((id) => id !== clean) : [clean, ...cur].slice(0, 120);
    try {
      await AsyncStorage.setItem(KEYS.likedVideos, JSON.stringify(next));
    } catch {}
    return { liked: !exists, list: next };
  },

  async loadSubscribedChannel(): Promise<boolean> {
    try {
      return (await AsyncStorage.getItem(KEYS.subscribedChannel)) === '1';
    } catch {
      return false;
    }
  },

  async setSubscribedChannel(val: boolean): Promise<boolean> {
    try {
      await AsyncStorage.setItem(KEYS.subscribedChannel, val ? '1' : '0');
    } catch {}
    return val;
  },

  async setLikedSongs(songs: YouTubeMusicSong[]): Promise<YouTubeMusicSong[]> {
    const clean = songs.slice(0, 120);
    try {
      await AsyncStorage.setItem(KEYS.likedMusicSongs, JSON.stringify(clean));
    } catch {}
    return clean;
  },

  async setSavedTrackIds(ids: string[]): Promise<string[]> {
    const clean = Array.from(new Set(ids)).slice(0, 50);
    try {
      await AsyncStorage.setItem(KEYS.savedTracks, JSON.stringify(clean));
    } catch {}
    return clean;
  },

  async setLikedVideos(ids: string[]): Promise<string[]> {
    const clean = Array.from(new Set(ids)).slice(0, 150);
    try {
      await AsyncStorage.setItem(KEYS.likedVideos, JSON.stringify(clean));
    } catch {}
    return clean;
  },

  async setMediaHistory(items: MediaHistoryItem[]): Promise<MediaHistoryItem[]> {
    const clean = items.slice(0, 40);
    try {
      await AsyncStorage.setItem(KEYS.mediaHistory, JSON.stringify(clean));
    } catch {}
    return clean;
  },

  async loadChatOutbox(chatId: string): Promise<ChatMessage[]> {
    try {
      const raw = await AsyncStorage.getItem(KEYS.outboxPrefix + chatId);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? (parsed as ChatMessage[]) : [];
    } catch {
      return [];
    }
  },

  async saveChatOutbox(chatId: string, queue: ChatMessage[]): Promise<void> {
    try {
      if (queue.length === 0) {
        await AsyncStorage.removeItem(KEYS.outboxPrefix + chatId);
      } else {
        await AsyncStorage.setItem(KEYS.outboxPrefix + chatId, JSON.stringify(queue.slice(-30)));
      }
    } catch {}
  },

  async loadPlaylists(): Promise<UserPlaylist[]> {
    try {
      const raw = await AsyncStorage.getItem(KEYS.playlists);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? (parsed as UserPlaylist[]) : [];
    } catch {
      return [];
    }
  },

  async savePlaylists(playlists: UserPlaylist[]): Promise<UserPlaylist[]> {
    const clean = playlists.slice(0, 25);
    try {
      await AsyncStorage.setItem(KEYS.playlists, JSON.stringify(clean));
    } catch {}
    return clean;
  },

  async loadRecentSearches(): Promise<string[]> {
    try {
      const raw = await AsyncStorage.getItem(KEYS.recentSearches);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string').slice(0, 10) : [];
    } catch {
      return [];
    }
  },

  async addRecentSearch(query: string): Promise<string[]> {
    const clean = query.trim().slice(0, 60);
    if (!clean) return this.loadRecentSearches();
    const cur = await this.loadRecentSearches();
    const next = [clean, ...cur.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 10);
    try {
      await AsyncStorage.setItem(KEYS.recentSearches, JSON.stringify(next));
    } catch {}
    return next;
  },

  async clearRecentSearches(): Promise<void> {
    try {
      await AsyncStorage.removeItem(KEYS.recentSearches);
    } catch {}
  },
};
