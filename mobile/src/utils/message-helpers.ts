import type {
  ChatMessage,
  StudioTrack,
  UserProfile,
  YouTubeFeedResponse,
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

export function splitYoutubeFeed(feed: YouTubeFeedResponse | null | undefined): {
  videos: YouTubeVideoItem[];
  shorts: YouTubeVideoItem[];
} {
  if (!feed) return { videos: [], shorts: [] };
  const videoMap = new Map<string, YouTubeVideoItem>();
  const shortMap = new Map<string, YouTubeVideoItem>();

  for (const item of feed.videos ?? []) {
    if (item?.id && !videoMap.has(item.id)) videoMap.set(item.id, { ...item, isShort: false });
  }
  for (const item of feed.shorts ?? []) {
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

  return {
    videos: Array.from(videoMap.values()),
    shorts: Array.from(shortMap.values()),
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
