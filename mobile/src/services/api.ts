import { Platform } from 'react-native';
import type {
  AppUpdateInfo,
  ChatMessage,
  ChatMessagesResponse,
  DemoSubmissionRecord,
  ReplyQuote,
  UserProfile,
  YouTubeFeedResponse,
} from '../types/raoprime';

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 12000,
  externalSignal?: AbortSignal,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onExternalAbort);
  }

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError('Request timed out or cancelled', 0, 'ABORTED');
    }
    throw new ApiError(
      err instanceof Error ? err.message : 'Network connection failed',
      0,
      'NETWORK_ERROR',
    );
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  timeoutMs = 12000,
  externalSignal?: AbortSignal,
): Promise<T> {
  const response = await fetchWithTimeout(url, options, timeoutMs, externalSignal);
  let data: Record<string, unknown> | null = null;
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    data = null;
  }

  if (!response.ok) {
    const errMsg =
      (typeof data?.error === 'string' && data.error) ||
      (typeof data?.message === 'string' && data.message) ||
      `HTTP error ${response.status}`;
    throw new ApiError(errMsg, response.status);
  }

  return (data ?? {}) as T;
}

export async function checkServerHealth(
  baseUrl: string,
  signal?: AbortSignal,
): Promise<{ status: string; service?: string; uptime?: number }> {
  const url = `${baseUrl.replace(/\/+$/, '')}/api/health`;
  return requestJson(url, { method: 'GET' }, 6000, signal);
}

export async function fetchAppUpdateInfo(
  baseUrl: string,
  signal?: AbortSignal,
): Promise<AppUpdateInfo> {
  const url = `${baseUrl.replace(/\/+$/, '')}/api/app/version`;
  return requestJson<AppUpdateInfo>(url, { method: 'GET' }, 8000, signal);
}

export async function fetchYoutubeFeed(
  baseUrl: string,
  signal?: AbortSignal,
): Promise<YouTubeFeedResponse> {
  const url = `${baseUrl.replace(/\/+$/, '')}/api/youtube/videos`;
  return requestJson<YouTubeFeedResponse>(url, { method: 'GET' }, 10000, signal);
}

export async function fetchChatMessages(
  baseUrl: string,
  chatId: string,
  signal?: AbortSignal,
): Promise<ChatMessagesResponse> {
  const clean = baseUrl.replace(/\/+$/, '');
  const url = `${clean}/api/chat/messages?chatId=${encodeURIComponent(chatId)}&reader=Client`;
  return requestJson<ChatMessagesResponse>(url, { method: 'GET' }, 12000, signal);
}

export async function fetchVerificationProfile(
  baseUrl: string,
  chatId: string,
  signal?: AbortSignal,
): Promise<UserProfile> {
  const clean = baseUrl.replace(/\/+$/, '');
  const url = `${clean}/api/chat/verification?chatId=${encodeURIComponent(chatId)}`;
  return requestJson<UserProfile>(url, { method: 'GET' }, 10000, signal);
}

export async function sendChatMessage(
  baseUrl: string,
  payload: {
    chatId: string;
    text: string;
    sender?: string;
    id?: string;
    replyTo?: ReplyQuote;
  },
): Promise<{ success: boolean; message: ChatMessage }> {
  const url = `${baseUrl.replace(/\/+$/, '')}/api/chat/send`;
  return requestJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: 'Client',
      ...payload,
    }),
  });
}

export async function sendTypingStatus(
  baseUrl: string,
  chatId: string,
  isTyping: boolean,
): Promise<void> {
  const url = `${baseUrl.replace(/\/+$/, '')}/api/chat/typing`;
  await requestJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chatId, sender: 'Client', isTyping }),
  }, 5000).catch(() => {});
}

export async function sendChatHeartbeat(baseUrl: string, chatId: string): Promise<void> {
  const url = `${baseUrl.replace(/\/+$/, '')}/api/chat/heartbeat`;
  await requestJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chatId, sender: 'Client' }),
  }, 5000).catch(() => {});
}

export async function reactToMessage(
  baseUrl: string,
  chatId: string,
  messageId: string,
  emoji: string,
): Promise<void> {
  const url = `${baseUrl.replace(/\/+$/, '')}/api/chat/message/react`;
  await requestJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chatId, messageId, emoji, sender: 'Client' }),
  });
}

export async function editChatMessage(
  baseUrl: string,
  chatId: string,
  messageId: string,
  text: string,
): Promise<void> {
  const url = `${baseUrl.replace(/\/+$/, '')}/api/chat/message/edit`;
  await requestJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chatId, messageId, text, sender: 'Client' }),
  });
}

export async function deleteChatMessage(
  baseUrl: string,
  chatId: string,
  messageId: string,
): Promise<void> {
  const url = `${baseUrl.replace(/\/+$/, '')}/api/chat/message/delete`;
  await requestJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chatId, messageId, sender: 'Client' }),
  });
}

export async function updateArtistProfile(
  baseUrl: string,
  payload: {
    chatId: string;
    name?: string | null;
    role?: string | null;
    bio?: string | null;
    phoneNumber?: string | null;
    email?: string | null;
    photoUrl?: string | null;
  },
): Promise<{ success: boolean; chatId: string; profile: UserProfile }> {
  const url = `${baseUrl.replace(/\/+$/, '')}/api/chat/profile/update`;
  return requestJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }, 15000);
}

export interface PickedUploadFile {
  uri: string;
  name: string;
  size: number;
  mimeType: string;
  webFile?: File;
}

export async function uploadChatFileChunked(
  baseUrl: string,
  chatId: string,
  file: PickedUploadFile,
  onProgress?: (fraction: number) => void,
): Promise<{ success: boolean; message?: ChatMessage }> {
  const clean = baseUrl.replace(/\/+$/, '');
  const chunkSize = 512 * 1024;
  const blob: Blob =
    file.webFile ??
    (await (await fetch(file.uri)).blob());
  const actualSize = blob.size || file.size || 1;
  const totalChunks = Math.max(1, Math.ceil(actualSize / chunkSize));
  const uploadId = `mob_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  await requestJson(`${clean}/api/upload/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      uploadId,
      fileName: file.name,
      fileSize: actualSize,
      totalChunks,
      chunkSize,
      fileType: file.mimeType,
      chatId,
      sender: 'Client',
    }),
  });

  for (let i = 0; i < totalChunks; i++) {
    const start = i * chunkSize;
    const end = Math.min(actualSize, start + chunkSize);
    const slice = blob.slice(start, end);
    const res = await fetchWithTimeout(`${clean}/api/upload/chunk`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'x-upload-id': uploadId,
        'x-chunk-index': String(i),
        'x-total-chunks': String(totalChunks),
      },
      body: slice,
    }, 30000);
    if (!res.ok) {
      throw new ApiError(`Chunk ${i + 1} failed`, res.status);
    }
    if (onProgress) onProgress((i + 1) / totalChunks);
  }

  return requestJson(`${clean}/api/upload/finalize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uploadId }),
  }, 60000);
}

export async function submitStudioDemo(
  baseUrl: string,
  payload: {
    artistName: string;
    trackTitle: string;
    genre: string;
    trackUrl?: string;
    contactInfo?: string;
    story?: string;
    file?: PickedUploadFile | null;
  },
): Promise<{ success: boolean; submission: DemoSubmissionRecord }> {
  const clean = baseUrl.replace(/\/+$/, '');
  const endpoint = `${clean}/api/demos/submit`;

  if (!payload.file) {
    return requestJson(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        artistName: payload.artistName.trim(),
        trackTitle: payload.trackTitle.trim(),
        genre: payload.genre,
        trackUrl: payload.trackUrl?.trim() ?? '',
        contactInfo: payload.contactInfo?.trim() ?? '',
        story: payload.story?.trim() ?? '',
      }),
    }, 15000);
  }

  const form = new FormData();
  form.append('artistName', payload.artistName.trim());
  form.append('trackTitle', payload.trackTitle.trim());
  form.append('genre', payload.genre);
  if (payload.trackUrl?.trim()) form.append('trackUrl', payload.trackUrl.trim());
  if (payload.contactInfo?.trim()) form.append('contactInfo', payload.contactInfo.trim());
  if (payload.story?.trim()) form.append('story', payload.story.trim());

  if (Platform.OS === 'web' && payload.file.webFile) {
    form.append('audio', payload.file.webFile, payload.file.name);
  } else {
    const rnFile = {
      uri: payload.file.uri,
      name: payload.file.name,
      type: payload.file.mimeType || 'audio/mpeg',
    };
    form.append('audio', rnFile as unknown as Blob);
  }

  return requestJson(endpoint, {
    method: 'POST',
    body: form,
  }, 60000);
}
