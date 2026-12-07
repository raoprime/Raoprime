import { Platform } from 'react-native';
import type {
  AppUpdateInfo,
  ChatMessage,
  ChatMessagesResponse,
  DemoSubmissionRecord,
  MediaComment,
  ReplyQuote,
  SupportDiagnosticsPayload,
  SupportTicketRecord,
  UserCloudLibrary,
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
  timeoutMs = 25000,
  externalSignal?: AbortSignal,
): Promise<T> {
  const method = String(options.method || 'GET').toUpperCase();
  const maxAttempts = method === 'GET' ? 3 : 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const mergedHeaders = {
        Accept: 'application/json',
        ...(options.headers as Record<string, string> | undefined),
      };
      const response = await fetchWithTimeout(
        url,
        { ...options, headers: mergedHeaders },
        timeoutMs,
        externalSignal,
      );
      let data: Record<string, unknown> | null = null;
      try {
        data = (await response.json()) as Record<string, unknown>;
      } catch {
        data = null;
      }

      if (!response.ok) {
        const isTransient = [502, 503, 504].includes(response.status);
        if (isTransient && attempt < maxAttempts && !externalSignal?.aborted) {
          await new Promise((r) => setTimeout(r, attempt * 1500));
          continue;
        }
        const errMsg =
          (typeof data?.error === 'string' && data.error) ||
          (typeof data?.message === 'string' && data.message) ||
          `Server temporarily unavailable (${response.status})`;
        throw new ApiError(errMsg, response.status);
      }

      return (data ?? {}) as T;
    } catch (err) {
      if (externalSignal?.aborted) {
        throw err instanceof ApiError ? err : new ApiError('Request cancelled', 0, 'ABORTED');
      }
      const isRetryable =
        err instanceof ApiError &&
        (err.code === 'NETWORK_ERROR' || err.code === 'ABORTED' || [502, 503, 504].includes(err.status));
      if (isRetryable && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, attempt * 1500));
        continue;
      }
      if (err instanceof ApiError) {
        if (err.code === 'NETWORK_ERROR' || err.code === 'ABORTED') {
          throw new ApiError('Studio server is waking up — please retry in a moment.', 0, err.code);
        }
        throw err;
      }
      throw new ApiError('Studio server is waking up — please retry in a moment.', 0, 'NETWORK_ERROR');
    }
  }

  throw new ApiError('Unable to reach studio server', 0, 'NETWORK_ERROR');
}

export async function checkServerHealth(
  baseUrl: string,
  signal?: AbortSignal,
): Promise<{ status: string; service?: string; uptime?: number }> {
  const url = `${baseUrl.replace(/\/+$/, '')}/api/health`;
  return requestJson(url, { method: 'GET' }, 15000, signal);
}

export async function fetchAppUpdateInfo(
  baseUrl: string,
  signal?: AbortSignal,
): Promise<AppUpdateInfo> {
  const url = `${baseUrl.replace(/\/+$/, '')}/api/app/version`;
  return requestJson<AppUpdateInfo>(url, { method: 'GET' }, 18000, signal);
}

export async function fetchYoutubeFeed(
  baseUrl: string,
  signal?: AbortSignal,
  forceRefresh = false,
): Promise<YouTubeFeedResponse> {
  const clean = baseUrl.replace(/\/+$/, '');
  const url = `${clean}/api/youtube/videos${forceRefresh ? `?refresh=1&t=${Date.now()}` : ''}`;
  return requestJson<YouTubeFeedResponse>(url, { method: 'GET' }, 22000, signal);
}

export async function fetchChatMessages(
  baseUrl: string,
  chatId: string,
  signal?: AbortSignal,
  markRead = true,
): Promise<ChatMessagesResponse> {
  const clean = baseUrl.replace(/\/+$/, '');
  const readerParam = markRead ? '&reader=Client' : '';
  const url = `${clean}/api/chat/messages?chatId=${encodeURIComponent(chatId)}${readerParam}`;
  return requestJson<ChatMessagesResponse>(url, { method: 'GET' }, 25000, signal);
}

export async function markRoomMessagesSeen(baseUrl: string, chatId: string): Promise<void> {
  const clean = baseUrl.replace(/\/+$/, '');
  const url = `${clean}/api/chat/seen`;
  await requestJson(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chatId, reader: 'Client' }),
    },
    6000,
  ).catch(() => {});
}

export function getRoomExportUrl(baseUrl: string, chatId: string): string {
  const clean = baseUrl.replace(/\/+$/, '');
  return `${clean}/api/me/export?chatId=${encodeURIComponent(chatId)}`;
}

export async function fetchVerificationProfile(
  baseUrl: string,
  chatId: string,
  signal?: AbortSignal,
): Promise<UserProfile> {
  const clean = baseUrl.replace(/\/+$/, '');
  const url = `${clean}/api/chat/verification?chatId=${encodeURIComponent(chatId)}`;
  return requestJson<UserProfile>(url, { method: 'GET' }, 20000, signal);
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
  const MAX_CHAT_UPLOAD_BYTES = 25 * 1024 * 1024;
  if (actualSize > MAX_CHAT_UPLOAD_BYTES) {
    throw new ApiError('File exceeds the 25 MB studio upload limit', 400);
  }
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
    chatId?: string;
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
        chatId: payload.chatId?.trim() ?? '',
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
  if (payload.chatId?.trim()) form.append('chatId', payload.chatId.trim());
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

export async function fetchArtistDemos(
  baseUrl: string,
  chatId: string,
  signal?: AbortSignal,
): Promise<{ success: boolean; demos: DemoSubmissionRecord[] }> {
  const clean = baseUrl.replace(/\/+$/, '');
  const url = `${clean}/api/demos/mine?chatId=${encodeURIComponent(chatId)}`;
  return requestJson(url, { method: 'GET' }, 15000, signal);
}

export async function fetchSupportDiagnostics(
  baseUrl: string,
  signal?: AbortSignal,
): Promise<{ diagnostics: SupportDiagnosticsPayload; latencyMs: number }> {
  const clean = baseUrl.replace(/\/+$/, '');
  const t0 = Date.now();
  const diagnostics = await requestJson<SupportDiagnosticsPayload>(
    `${clean}/api/support/diagnostics`,
    { method: 'GET' },
    15000,
    signal,
  );
  return {
    diagnostics,
    latencyMs: Math.max(1, Date.now() - t0),
  };
}

export async function fetchSupportTickets(
  baseUrl: string,
  chatId: string,
  signal?: AbortSignal,
): Promise<{ success: boolean; tickets: SupportTicketRecord[] }> {
  const clean = baseUrl.replace(/\/+$/, '');
  return requestJson(
    `${clean}/api/support/tickets?chatId=${encodeURIComponent(chatId)}`,
    { method: 'GET' },
    15000,
    signal,
  );
}

export async function submitSupportTicket(
  baseUrl: string,
  payload: {
    chatId: string;
    category: string;
    priority: 'standard' | 'urgent';
    subject: string;
    description: string;
    contact?: string;
    escalateToChat?: boolean;
    diagnostics?: Record<string, string>;
  },
): Promise<{ success: boolean; ticket: SupportTicketRecord }> {
  const clean = baseUrl.replace(/\/+$/, '');
  return requestJson(
    `${clean}/api/support/tickets`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    18000,
  );
}

export async function updateSupportTicketStatus(
  baseUrl: string,
  ticketId: string,
  chatId: string,
  status: 'open' | 'resolved',
): Promise<{ success: boolean; ticket: SupportTicketRecord }> {
  const clean = baseUrl.replace(/\/+$/, '');
  return requestJson(
    `${clean}/api/support/tickets/${encodeURIComponent(ticketId)}/status`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chatId, status }),
    },
    15000,
  );
}

export interface AuthSessionResponse {
  success: boolean;
  token?: string;
  user?: {
    id: string;
    username: string;
    displayName?: string | null;
    role?: string | null;
    chatId: string;
    photoUrl?: string | null;
    verified?: boolean;
    createdAt?: string;
  };
  profile?: {
    chatId?: string;
    name?: string | null;
    role?: string | null;
    bio?: string | null;
    photoUrl?: string | null;
    email?: string | null;
    phoneNumber?: string | null;
    verified?: boolean;
    status?: string;
  };
  library?: UserCloudLibrary;
  error?: string;
}

export async function checkUsernameAvailable(
  baseUrl: string,
  username: string,
): Promise<{ success: boolean; valid: boolean; available: boolean; normalized: string; reason?: string }> {
  const clean = baseUrl.replace(/\/+$/, '');
  return requestJson(
    `${clean}/api/auth/check-username?username=${encodeURIComponent(username)}`,
    { method: 'GET' },
    10000,
  );
}

export async function registerUserAccount(
  baseUrl: string,
  payload: { username: string; password: string; displayName?: string; role?: string; linkGuestChatId?: string },
): Promise<AuthSessionResponse> {
  const clean = baseUrl.replace(/\/+$/, '');
  return requestJson(
    `${clean}/api/auth/register`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    18000,
  );
}

export async function loginUserAccount(
  baseUrl: string,
  payload: { username: string; password: string },
): Promise<AuthSessionResponse> {
  const clean = baseUrl.replace(/\/+$/, '');
  return requestJson(
    `${clean}/api/auth/login`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    18000,
  );
}

export async function fetchCurrentAuthUser(
  baseUrl: string,
  token: string,
): Promise<AuthSessionResponse> {
  const clean = baseUrl.replace(/\/+$/, '');
  return requestJson(
    `${clean}/api/auth/me`,
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    },
    12000,
  );
}

export async function logoutUserAccount(
  baseUrl: string,
  token?: string | null,
): Promise<{ success: boolean }> {
  const clean = baseUrl.replace(/\/+$/, '');
  return requestJson(
    `${clean}/api/auth/logout`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({}),
    },
    10000,
  );
}

export async function changeUserPassword(
  baseUrl: string,
  token: string,
  currentPassword: string,
  newPassword: string,
): Promise<AuthSessionResponse> {
  const clean = baseUrl.replace(/\/+$/, '');
  return requestJson(
    `${clean}/api/auth/change-password`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ currentPassword, newPassword }),
    },
    15000,
  );
}

export async function fetchAuthLibrary(
  baseUrl: string,
  token: string,
): Promise<{ success: boolean; library: UserCloudLibrary }> {
  const clean = baseUrl.replace(/\/+$/, '');
  return requestJson(
    `${clean}/api/auth/library`,
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    },
    15000,
  );
}

export async function saveAuthLibrary(
  baseUrl: string,
  token: string,
  library: Partial<UserCloudLibrary>,
): Promise<{ success: boolean; library: UserCloudLibrary }> {
  const clean = baseUrl.replace(/\/+$/, '');
  return requestJson(
    `${clean}/api/auth/library`,
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(library),
    },
    18000,
  );
}

export async function fetchMediaComments(
  baseUrl: string,
  mediaId: string,
  signal?: AbortSignal,
): Promise<{ success: boolean; mediaId: string; count: number; comments: MediaComment[] }> {
  const clean = baseUrl.replace(/\/+$/, '');
  return requestJson(
    `${clean}/api/media/${encodeURIComponent(mediaId)}/comments`,
    { method: 'GET' },
    15000,
    signal,
  );
}

export async function postMediaComment(
  baseUrl: string,
  mediaId: string,
  payload: { text: string; authorName?: string; chatId?: string },
  token?: string | null,
): Promise<{ success: boolean; comment: MediaComment; comments: MediaComment[] }> {
  const clean = baseUrl.replace(/\/+$/, '');
  return requestJson(
    `${clean}/api/media/${encodeURIComponent(mediaId)}/comments`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    },
    15000,
  );
}

export async function deleteMediaComment(
  baseUrl: string,
  mediaId: string,
  commentId: string,
  chatId?: string,
  token?: string | null,
): Promise<{ success: boolean; comments: MediaComment[] }> {
  const clean = baseUrl.replace(/\/+$/, '');
  return requestJson(
    `${clean}/api/media/${encodeURIComponent(mediaId)}/comments/${encodeURIComponent(commentId)}?chatId=${encodeURIComponent(chatId || '')}`,
    {
      method: 'DELETE',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    },
    15000,
  );
}
