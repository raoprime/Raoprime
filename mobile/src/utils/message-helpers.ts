import type {
  ChatMessage,
  StudioTrack,
  UserProfile,
  YouTubeFeedResponse,
  YouTubeMusicAlbum,
  YouTubeMusicSong,
  YouTubeVideoItem,
} from '../types/raoprime';

/**
 * Extracts a normalized room/chat ID from raw @handle, plain ID, or Raoprime Web URL.
 */
export function parseRoomCodeInput(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  try {
    if (trimmed.includes('://') || trimmed.includes('?')) {
      const normalized = trimmed.startsWith('http') || trimmed.startsWith('raoprime://')
        ? trimmed
        : `https://raoprime.onrender.com/${trimmed.replace(/^\/+/, '')}`;
      const parsed = new URL(normalized);
      const qp =
        parsed.searchParams.get('chat') ||
        parsed.searchParams.get('chatId') ||
        parsed.searchParams.get('room') ||
        parsed.searchParams.get('client');
      if (qp && qp.trim()) {
        return sanitizeRoomSlug(qp);
      }
    }
  } catch {
    // Fallback to plain handle parsing
  }

  return sanitizeRoomSlug(trimmed);
}

export function sanitizeRoomSlug(raw: string): string | null {
  const cleaned = raw.trim().replace(/^@+/, '').toLowerCase().replace(/[^a-z0-9_.-]/g, '');
  return cleaned.length >= 2 ? cleaned.slice(0, 64) : null;
}

/**
 * Merges incoming server messages with optimistic local messages without duplicating IDs.
 */
export function mergeChatMessages(
  current: ChatMessage[],
  incoming: ChatMessage[],
): ChatMessage[] {
  const byId = new Map<string, ChatMessage>();
  for (const m of current) {
    if (m.pendingLocal) byId.set(m.id, m);
  }
  for (const m of incoming) {
    byId.set(m.id, { ...m, pendingLocal: false });
  }
  return Array.from(byId.values()).sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
  );
}

export function appendUniqueMessage(
  list: ChatMessage[],
  incoming: ChatMessage,
): ChatMessage[] {
  const idx = list.findIndex((m) => m.id === incoming.id);
  if (idx >= 0) {
    const next = list.slice();
    next[idx] = { ...incoming, pendingLocal: false };
    return next;
  }
  return [...list, { ...incoming, pendingLocal: false }];
}

export function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatDurationSeconds(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const mins = Math.floor(clamped / 60);
  const rem = clamped % 60;
  return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
}

export function formatCompactViews(count?: number): string {
  if (!count || count <= 0) return 'Live Stream';
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '')}M views`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1).replace(/\.0$/, '')}K views`;
  return `${count} views`;
}

/**
 * Only displays view counts when a video crosses the studio highlight threshold (1,000+ views),
 * hiding raw low view numbers on brand-new / niche uploads.
 */
export function formatHighlightedViews(count?: number, showViews?: boolean): string | null {
  if (showViews === false || !count || count < 1000) return null;
  return formatCompactViews(count);
}

export function getDisplayName(profile: UserProfile | null | undefined): string {
  const name = profile?.name?.trim();
  if (name) return name;
  return 'Guest Artist';
}

export function getAvatarInitial(profile: UserProfile | null | undefined): string {
  const label = profile?.name?.trim() || profile?.chatId || 'G';
  return label.charAt(0).toUpperCase();
}

export function isShortVideoItem(item: YouTubeVideoItem): boolean {
  if (typeof item.isShort === 'boolean') return item.isShort;
  const tag = (item.tag ?? '').toLowerCase();
  const title = (item.title ?? '').toLowerCase();
  const dur = (item.duration ?? '').toLowerCase();
  return tag.includes('short') || title.includes('#short') || dur === 'short';
}

export function formatHighlightedPlays(plays?: number, showPlays?: boolean): string | null {
  if (showPlays === false) return null;
  const n = Number(plays ?? 0);
  if (!Number.isFinite(n) || n < 1000) return null;
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M plays`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K plays`;
  return null;
}

export function getMusicCatalogFromFeed(feed: YouTubeFeedResponse | null | undefined): {
  musicSongs: YouTubeMusicSong[];
  musicMostPlayed: YouTubeMusicSong[];
  musicAlbums: YouTubeMusicAlbum[];
} {
  if (!feed) return { musicSongs: [], musicMostPlayed: [], musicAlbums: [] };
  const songMap = new Map<string, YouTubeMusicSong>();
  for (const s of [...(feed.musicSongs ?? []), ...(feed.musicLatest ?? []), ...(feed.musicMostPlayed ?? [])]) {
    if (s?.id && !songMap.has(s.id)) songMap.set(s.id, s);
  }
  const all = Array.from(songMap.values());
  const mostPlayed = (feed.musicMostPlayed && feed.musicMostPlayed.length > 0)
    ? feed.musicMostPlayed
    : all.filter((s) => (s.plays ?? 0) >= 1000).sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0));

  return {
    musicSongs: all,
    musicMostPlayed: mostPlayed,
    musicAlbums: Array.isArray(feed.musicAlbums) ? feed.musicAlbums : [],
  };
}

export function normalizeUsername(raw: string): string {
  return String(raw || '').trim().toLowerCase().replace(/^@+/, '');
}

export function splitYoutubeFeed(feed: YouTubeFeedResponse | null | undefined): {
  videos: YouTubeVideoItem[];
  shorts: YouTubeVideoItem[];
  videosMostViewed: YouTubeVideoItem[];
  videosLatest: YouTubeVideoItem[];
  shortsMostViewed: YouTubeVideoItem[];
  shortsLatest: YouTubeVideoItem[];
} {
  if (!feed) {
    return {
      videos: [],
      shorts: [],
      videosMostViewed: [],
      videosLatest: [],
      shortsMostViewed: [],
      shortsLatest: [],
    };
  }
  const videoMap = new Map<string, YouTubeVideoItem>();
  const shortMap = new Map<string, YouTubeVideoItem>();

  for (const item of [
    ...(feed.longVideosMostViewed ?? []),
    ...(feed.mostViewed ?? []),
    ...(feed.videos ?? []),
    ...(feed.longVideosLatest ?? []),
  ]) {
    if (item?.id && !videoMap.has(item.id)) videoMap.set(item.id, { ...item, isShort: false });
  }
  for (const item of [...(feed.shortsMostViewed ?? []), ...(feed.shorts ?? []), ...(feed.shortsLatest ?? [])]) {
    if (item?.id && !shortMap.has(item.id)) shortMap.set(item.id, { ...item, isShort: true });
  }
  for (const item of [...(feed.featured ?? []), ...(feed.latest ?? [])]) {
    if (!item?.id) continue;
    if (isShortVideoItem(item)) {
      if (!shortMap.has(item.id)) shortMap.set(item.id, { ...item, isShort: true });
    } else if (!videoMap.has(item.id)) {
      videoMap.set(item.id, { ...item, isShort: false });
    }
  }

  const allVideos = Array.from(videoMap.values());
  const videosMostViewed = allVideos
    .filter((v) => (v.views ?? 0) >= 1000)
    .sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
  const popularVideoIds = new Set(videosMostViewed.map((v) => v.id));
  const videosLatest = allVideos.filter((v) => !popularVideoIds.has(v.id));

  const allShorts = Array.from(shortMap.values());
  const shortsMostViewed = allShorts
    .filter((s) => (s.views ?? 0) >= 1000)
    .sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
  const popularShortIds = new Set(shortsMostViewed.map((s) => s.id));
  const shortsLatest = allShorts.filter((s) => !popularShortIds.has(s.id));

  return {
    videos: [...videosMostViewed, ...videosLatest],
    shorts: [...shortsMostViewed, ...shortsLatest],
    videosMostViewed,
    videosLatest,
    shortsMostViewed,
    shortsLatest,
  };
}

export function searchMediaCatalog(
  query: string,
  videos: YouTubeVideoItem[],
  shorts: YouTubeVideoItem[],
  tracks: StudioTrack[],
): {
  videos: YouTubeVideoItem[];
  shorts: YouTubeVideoItem[];
  tracks: StudioTrack[];
} {
  const q = query.trim().toLowerCase();
  if (!q) {
    return { videos: videos.slice(0, 6), shorts: shorts.slice(0, 6), tracks };
  }
  return {
    videos: videos.filter(
      (v) => v.title.toLowerCase().includes(q) || (v.tag ?? '').toLowerCase().includes(q),
    ),
    shorts: shorts.filter(
      (s) => s.title.toLowerCase().includes(q) || (s.tag ?? '').toLowerCase().includes(q),
    ),
    tracks: tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.genre.toLowerCase().includes(q),
    ),
  };
}

export function formatDemoStatusLabel(status?: string): string {
  const clean = String(status || '').toLowerCase();
  if (clean === 'shortlisted') return 'Shortlisted';
  if (clean === 'reviewed') return 'Reviewed';
  if (clean === 'archived') return 'Archived';
  if (clean === 'queued') return 'Queued';
  return 'In A&R Review';
}

export interface ParsedDeepLinkTarget {
  tab?: 'home' | 'music' | 'chat' | 'demo' | 'you';
  chatId?: string;
  trackId?: string;
  videoId?: string;
  shortId?: string;
  baseUrl?: string;
}

export function parseDeepLinkTarget(rawUrl: string): ParsedDeepLinkTarget {
  const trimmed = String(rawUrl || '').trim();
  const out: ParsedDeepLinkTarget = {};
  if (!trimmed) return out;

  const chatRoom = parseRoomCodeInput(trimmed);
  if (chatRoom && (trimmed.includes('chat=') || trimmed.includes('room=') || trimmed.includes('chatId='))) {
    out.chatId = chatRoom;
  }

  try {
    const normalized = trimmed.includes('://') ? trimmed : `https://raoprime.onrender.com/${trimmed.replace(/^\/+/, '')}`;
    const u = new URL(normalized);
    const sp = u.searchParams;
    const tabParam = sp.get('tab');
    if (tabParam === 'home' || tabParam === 'music' || tabParam === 'chat' || tabParam === 'demo' || tabParam === 'you') {
      out.tab = tabParam;
    }
    const apiParam = sp.get('api');
    if (apiParam) out.baseUrl = apiParam;

    const qpTrack = sp.get('track') || sp.get('song');
    const qpVideo = sp.get('video') || sp.get('watch') || sp.get('v');
    const qpShort = sp.get('short');
    if (qpTrack) out.trackId = qpTrack.trim();
    if (qpVideo) out.videoId = qpVideo.trim();
    if (qpShort) out.shortId = qpShort.trim();

    const hostAndPath = `${u.hostname || ''}${u.pathname || ''}`.toLowerCase();
    const segments = `${u.hostname || ''}${u.pathname || ''}`.split('/').filter(Boolean);
    if (!out.trackId && segments[0]?.toLowerCase() === 'track' && segments[1]) {
      out.trackId = segments[1].trim();
      out.tab = out.tab || 'music';
    } else if (!out.videoId && (segments[0]?.toLowerCase() === 'video' || segments[0]?.toLowerCase() === 'watch') && segments[1]) {
      out.videoId = segments[1].trim();
    } else if (!out.shortId && (segments[0]?.toLowerCase() === 'short' || segments[0]?.toLowerCase() === 'shorts') && segments[1]) {
      out.shortId = segments[1].trim();
    } else if (!out.tab) {
      if (hostAndPath.includes('chat')) out.tab = 'chat';
      else if (hostAndPath.includes('music') || hostAndPath.includes('soundstage')) out.tab = 'music';
      else if (hostAndPath.includes('demo') || hostAndPath.includes('submit')) out.tab = 'demo';
      else if (hostAndPath.includes('you') || hostAndPath.includes('profile')) out.tab = 'you';
    }
  } catch {
    const low = trimmed.toLowerCase();
    if (low.includes('chat')) out.tab = 'chat';
    else if (low.includes('music') || low.includes('soundstage')) out.tab = 'music';
    else if (low.includes('demo') || low.includes('submit')) out.tab = 'demo';
    else if (low.includes('you') || low.includes('profile')) out.tab = 'you';
  }
  return out;
}

export function mergePlaylistCollections<
  T extends { id: string; name: string; songs: Array<{ id: string }>; createdAt?: string; updatedAt?: string },
>(localList: T[], remoteList: T[]): T[] {
  const byId = new Map<string, T>();
  for (const item of [...remoteList, ...localList]) {
    if (!item?.id) continue;
    const prev = byId.get(item.id);
    if (!prev) {
      byId.set(item.id, item);
    } else {
      const prevTime = new Date(prev.updatedAt || prev.createdAt || 0).getTime();
      const curTime = new Date(item.updatedAt || item.createdAt || 0).getTime();
      const newer = curTime >= prevTime ? item : prev;
      const older = curTime >= prevTime ? prev : item;
      const seenSongIds = new Set<string>();
      const mergedSongs: T['songs'] = [];
      for (const s of [...newer.songs, ...older.songs]) {
        if (s?.id && !seenSongIds.has(s.id)) {
          seenSongIds.add(s.id);
          mergedSongs.push(s);
        }
      }
      byId.set(item.id, { ...newer, songs: mergedSongs.slice(0, 100) });
    }
  }
  return Array.from(byId.values()).slice(0, 25);
}

export interface ResolvedChatAttachment {
  isAttachment: boolean;
  name: string;
  formattedSize: string;
  mimeType: string;
  storedName: string;
  downloadUrl: string;
  ext: string;
  kind: 'image' | 'audio' | 'video' | 'document';
}

/**
 * Unifies nested `msg.file` server payloads with legacy top-level message fields.
 */
export function resolveChatAttachment(msg: ChatMessage): ResolvedChatAttachment {
  const f = msg.file || {};
  const name = msg.fileName || f.originalName || (msg.type === 'voice' ? 'Voice Note.m4a' : 'Attachment');
  const formattedSize = msg.formattedSize || f.formattedSize || '';
  const mimeType = (msg.fileType || f.fileType || '').toLowerCase();
  const storedName = msg.storedName || f.storedName || '';
  const downloadUrl = msg.downloadUrl || f.downloadUrl || (storedName ? `/api/download/${storedName}` : '');
  const ext = (name.split('.').pop() || '').toLowerCase();

  const isAttachment = msg.type === 'file' || msg.type === 'voice' || Boolean(msg.file) || Boolean(msg.fileName) || Boolean(downloadUrl);

  let kind: ResolvedChatAttachment['kind'] = 'document';
  if (msg.type === 'voice' || mimeType.startsWith('audio/') || ['mp3', 'wav', 'm4a', 'ogg', 'aac', 'flac', 'webm'].includes(ext) && !mimeType.startsWith('video/')) {
    kind = 'audio';
  } else if (mimeType.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)) {
    kind = 'image';
  } else if (mimeType.startsWith('video/') || ['mp4', 'mov'].includes(ext)) {
    kind = 'video';
  }

  return { isAttachment, name, formattedSize, mimeType, storedName, downloadUrl, ext, kind };
}

/**
 * Extracts graphemes cleanly when a message consists strictly of 1–3 standalone emojis
 * so chat renders them as crisp jumbo 3D stickers.
 */
export function extractStandaloneEmojis(rawText?: string): string[] | null {
  const clean = (rawText || '').trim();
  if (!clean || clean.length > 32) return null;
  if (/[a-zA-Z0-9.,!?@#$%^&*()_+=\-[\]{};:'"<>/\\|`~]/.test(clean)) return null;
  const compact = clean.replace(/\s+/g, '');
  if (!compact) return null;
  const segments = typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(compact), (s) => s.segment)
    : Array.from(compact);
  if (segments.length < 1 || segments.length > 3) return null;
  const emojiRegex = /[\p{Extended_Pictographic}\u2764\uFE0F]/u;
  if (!segments.every((seg) => emojiRegex.test(seg))) return null;
  return segments;
}
