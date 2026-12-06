import { Platform } from 'react-native';

const AUDIO_CACHE_TTL_MS = 2 * 60 * 60 * 1000;
const audioUrlCache = new Map<string, { url: string; durationSec?: number; expiresAt: number }>();

/**
 * Resolves a pure audio-only (`audio/mp4` AAC) HTTPS stream URL for any YouTube Music
 * release. On Android/iOS, calls YouTube's IOS player client directly from the device's
 * residential/cellular IP so datacenter bot blocks are bypassed cleanly, falling back to
 * the backend `/api/youtube/audio/:videoId` byte-range proxy when needed (and always on Web).
 */
export async function resolveYoutubeAudioStream(
  videoId: string,
  serverBaseUrl: string,
): Promise<{ url: string; durationSec?: number } | null> {
  const cleanId = String(videoId || '').trim();
  if (!cleanId) return null;

  const cleanBase = serverBaseUrl.replace(/\/+$/, '');
  const proxyUrl = `${cleanBase}/api/youtube/audio/${encodeURIComponent(cleanId)}`;

  if (Platform.OS === 'web') {
    return { url: proxyUrl };
  }

  const cached = audioUrlCache.get(cleanId);
  if (cached && cached.expiresAt > Date.now()) {
    return { url: cached.url, durationSec: cached.durationSec };
  }

  try {
    const res = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_1 like Mac OS X;)',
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

    if (res.ok) {
      const data = (await res.json()) as {
        playabilityStatus?: { status?: string };
        streamingData?: {
          adaptiveFormats?: Array<{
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
          .sort((a, b) => Number(b.bitrate || 0) - Number(a.bitrate || 0));
        const picked =
          mp4[0] || formats.find((f) => Boolean(f.url) && String(f.mimeType || '').startsWith('audio/'));
        if (picked?.url) {
          const durationSec = picked.approxDurationMs
            ? Math.max(1, Math.round(Number(picked.approxDurationMs) / 1000))
            : undefined;
          audioUrlCache.set(cleanId, {
            url: picked.url,
            durationSec,
            expiresAt: Date.now() + AUDIO_CACHE_TTL_MS,
          });
          return { url: picked.url, durationSec };
        }
      }
    }
  } catch {
    // Graceful fallback to server audio proxy below
  }

  return { url: proxyUrl };
}

export function clearCachedAudioUrl(videoId: string): void {
  audioUrlCache.delete(videoId);
}
