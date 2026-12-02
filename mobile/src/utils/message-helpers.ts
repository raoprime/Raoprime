import type { ChatMessage, UserProfile } from '../types/raoprime';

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
