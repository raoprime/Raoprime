import { Platform } from 'react-native';

export const YT_IOS_USER_AGENT =
  'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_1 like Mac OS X;)';

const AUDIO_CACHE_TTL_MS = 2 * 60 * 60 * 1000;

export interface ResolvedYoutubeAudio {
  url: string;
  headers?: Record<string, string>;
  durationSec?: number;
  sourceKind: 'direct' | 'proxy';
}

const audioUrlCache = new Map<string, ResolvedYoutubeAudio & { expiresAt: number }>();

/**
 * Resolves a pure audio-only (`audio/mp4` AAC, prioritizing `itag 140` / `mp4a.40.2`) stream.
 * - On Android/iOS: calls YouTube's IOS player endpoint from the device's own IP with matching
 *   `User-Agent` returned inside `headers` for ExoPlayer/AVPlayer.
 * - On Web or if direct resolution fails: uses `/api/youtube/audio/:videoId` ONLY when
 *   `directAudioAvailable` isn't explicitly false, otherwise returns `null` so `EmbedAudioBridge`
 *   takes over instantaneously with zero 404 buffering stall.
 */
export async function resolveYoutubeAudioStream(
  videoId: string,
  serverBaseUrl: string,
  serverDirectProxyAvailable?: boolean,
): Promise<ResolvedYoutubeAudio | null> {
  const cleanId = String(videoId || '').trim();
  if (!cleanId) return null;

  const cleanBase = serverBaseUrl.replace(/\/+$/, '');
  const proxyUrl = `${cleanBase}/api/youtube/audio/${encodeURIComponent(cleanId)}`;
  const isLocalHost = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(cleanBase);

  if (Platform.OS === 'web') {
    if (serverDirectProxyAvailable === true || isLocalHost) {
      return { url: proxyUrl, sourceKind: 'proxy' };
    }
    return null;
  }

  const cached = audioUrlCache.get(cleanId);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      url: cached.url,
      headers: cached.headers,
      durationSec: cached.durationSec,
      sourceKind: cached.sourceKind,
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    const res = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': YT_IOS_USER_AGENT,
      },
      body: JSON.stringify({
        videoId: cleanId,
        context: {
          client: {
            clientName: 'IOS',
            clientVersion: '20.10.4',
            deviceMake: 'Apple',
            deviceModel: 'iPhone16,2',
            osName: 'iOS',
            osVersion: '18.3.1',
            hl: 'en',
            gl: 'IN',
          },
        },
      }),
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = (await res.json()) as {
        playabilityStatus?: { status?: string };
        streamingData?: {
          adaptiveFormats?: Array<{
            itag?: number;
            url?: string;
            mimeType?: string;
            bitrate?: number;
            approxDurationMs?: string | number;
          }>;
        };
      };
      if (data?.playabilityStatus?.status === 'OK') {
        const formats = Array.isArray(data.streamingData?.adaptiveFormats)
          ? data.streamingData.adaptiveFormats
          : [];
        const mp4 = formats
          .filter((f) => Boolean(f.url) && String(f.mimeType || '').includes('audio/mp4'))
          .sort((a, b) => {
            const a140 = a.itag === 140 || String(a.mimeType || '').includes('mp4a.40.2') ? 1 : 0;
            const b140 = b.itag === 140 || String(b.mimeType || '').includes('mp4a.40.2') ? 1 : 0;
            if (a140 !== b140) return b140 - a140;
            return Number(b.bitrate || 0) - Number(a.bitrate || 0);
          });
        const picked =
          mp4[0] || formats.find((f) => Boolean(f.url) && String(f.mimeType || '').startsWith('audio/'));
        if (picked?.url) {
          const durationSec = picked.approxDurationMs
            ? Math.max(1, Math.round(Number(picked.approxDurationMs) / 1000))
            : undefined;
          const resolved: ResolvedYoutubeAudio = {
            url: picked.url,
            headers: { 'User-Agent': YT_IOS_USER_AGENT },
            durationSec,
            sourceKind: 'direct',
          };
          audioUrlCache.set(cleanId, {
            ...resolved,
            expiresAt: Date.now() + AUDIO_CACHE_TTL_MS,
          });
          return resolved;
        }
      }
    }
  } catch {
    // Graceful fallback handled below
  }

  if (serverDirectProxyAvailable === true || isLocalHost) {
    return { url: proxyUrl, sourceKind: 'proxy' };
  }
  return null;
}

export function clearCachedAudioUrl(videoId: string): void {
  audioUrlCache.delete(videoId);
}
