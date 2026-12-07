export type StemName = 'melody' | 'chords' | 'bass' | 'foley';

export interface StemMeta {
  key: StemName;
  label: string;
  defaultVolume: number;
}

export interface StudioTrack {
  slug: string;
  title: string;
  artist: string;
  genre: string;
  durationSec: number;
  ambientHex: string;
  ytUrl: string;
  thumbPath: string;
}

export interface YouTubeVideoItem {
  id: string;
  title: string;
  tag?: string;
  duration?: string;
  published?: string;
  views?: number;
  showViews?: boolean;
  viewsLabel?: string | null;
  rank?: number | null;
  isMostViewed?: boolean;
  isShort?: boolean;
  thumbnail: string;
}

export interface YouTubeChannelInfo {
  handle: string;
  name: string;
  url: string;
  subscribers: string;
  videoCount: string;
}

export interface YouTubeMusicSong {
  id: string;
  title: string;
  artist: string;
  album?: string;
  duration?: string;
  plays: number;
  showPlays?: boolean;
  playsLabel?: string | null;
  rank?: number | null;
  isMostPlayed?: boolean;
  releaseType?: string;
  browseId?: string | null;
  playlistId?: string | null;
  thumbnail: string;
  ytMusicUrl: string;
  youtubeUrl?: string;
}

export interface YouTubeMusicAlbum {
  browseId: string;
  playlistId?: string | null;
  title: string;
  artist: string;
  sub: string;
  thumbnail: string;
  trackCount: number;
  tracks: YouTubeMusicSong[];
  ytMusicUrl: string;
}

export interface YouTubeFeedResponse {
  success: boolean;
  channel: YouTubeChannelInfo;
  mostViewed?: YouTubeVideoItem[];
  longVideosMostViewed?: YouTubeVideoItem[];
  longVideosLatest?: YouTubeVideoItem[];
  shortsMostViewed?: YouTubeVideoItem[];
  shortsLatest?: YouTubeVideoItem[];
  featured: YouTubeVideoItem[];
  videos?: YouTubeVideoItem[];
  shorts?: YouTubeVideoItem[];
  latest: YouTubeVideoItem[];
  musicMostPlayed?: YouTubeMusicSong[];
  musicLatest?: YouTubeMusicSong[];
  musicSongs?: YouTubeMusicSong[];
  musicAlbums?: YouTubeMusicAlbum[];
  musicChannelUrl?: string;
  syncedAt?: string;
  directAudioAvailable?: boolean;
}

export interface AuthUser {
  id: string;
  username: string;
  displayName?: string | null;
  role?: string | null;
  chatId: string;
  photoUrl?: string | null;
  verified?: boolean;
  createdAt?: string;
}

export interface ReplyQuote {
  id: string;
  sender: string;
  text: string;
}

export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'seen' | 'failed';

export interface ChatAttachmentMeta {
  fileId?: string;
  originalName?: string;
  storedName?: string;
  fileSize?: number;
  formattedSize?: string;
  fileType?: string;
  downloadUrl?: string;
}

export interface ChatActionMeta {
  kind: 'demo_submit_invite';
  title?: string;
  subtitle?: string;
  ctaLabel?: string;
}

export interface ChatMessage {
  id: string;
  sender: string;
  type: 'text' | 'file' | 'voice' | 'system' | 'action';
  text?: string;
  action?: ChatActionMeta;
  file?: ChatAttachmentMeta;
  fileName?: string;
  fileSize?: number;
  formattedSize?: string;
  fileType?: string;
  storedName?: string;
  downloadUrl?: string;
  timestamp: string;
  status?: MessageStatus;
  reactions?: Record<string, string>;
  replyTo?: ReplyQuote;
  isEdited?: boolean;
  editedAt?: string;
  pendingLocal?: boolean;
}

export interface UserProfile {
  chatId: string;
  verified: boolean;
  status: string;
  provider: string;
  photoUrl: string | null;
  email: string | null;
  name: string | null;
  phoneNumber: string | null;
  role: string | null;
  bio: string | null;
  isRequested?: boolean;
  updatedAt?: string;
}

export interface ChatMessagesResponse {
  success: boolean;
  chatId: string;
  canonicalChatId: string;
  messages: ChatMessage[];
  typing: Record<string, boolean>;
  online: {
    Client: boolean;
    Raoprime: boolean;
  };
  isEnded: boolean;
  verification: Omit<UserProfile, 'chatId'>;
}

export interface DemoSubmissionRecord {
  id: string;
  artistName: string;
  trackTitle: string;
  genre: string;
  trackUrl: string | null;
  contactInfo: string | null;
  story: string;
  status: 'pending' | 'shortlisted' | 'reviewed' | string;
  submittedAt: string;
  file?: {
    originalName: string;
    storedName: string;
    formattedSize: string;
    mimeType: string;
  } | null;
}

export type ServerMode = 'production' | 'local' | 'custom';

export interface ServerEndpointState {
  mode: ServerMode;
  customUrl: string;
  resolvedUrl: string;
}

export type AppTabKey = 'home' | 'music' | 'chat' | 'you';

export interface StoryHighlight {
  id: string;
  label: string;
  title: string;
  subtitle: string;
  thumbPath: string;
  ringColor: string;
  badgeText: string;
}

export interface AppUpdateInfo {
  platform: string;
  latestVersion: string;
  latestVersionCode: number;
  minSupportedVersionCode: number;
  downloadUrl: string;
  releaseNotes: string;
  sizeBytes?: number;
}

export type SupportCategory =
  | 'Audio & Stems'
  | 'Demo Upload'
  | 'Room Sync & Chat'
  | 'Account & Verification'
  | 'Bug Report';

export type SupportPriority = 'standard' | 'urgent';
export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved';

export interface SupportDiagnosticsPayload {
  success: boolean;
  status: string;
  service: string;
  uptimeSec: number;
  deskOnline: boolean;
  responseSla: string;
  latestAppVersion: string;
  latestVersionCode: number;
  maxDemoSizeMb: number;
  youtubeCacheReady: boolean;
  youtubeCounts: { videos: number; shorts: number };
  firestoreEnabled: boolean;
  wsClientsActive: number;
  checkedAt: string;
}

export interface SupportTicketRecord {
  id: string;
  ticketCode: string;
  chatId: string;
  category: SupportCategory | string;
  priority: SupportPriority | string;
  subject: string;
  description: string;
  contact: string | null;
  diagnostics?: {
    platform?: string;
    appVersion?: string;
    serverMode?: string;
    wsStatus?: string;
  };
  escalateToChat: boolean;
  status: SupportTicketStatus | string;
  createdAt: string;
  updatedAt: string;
  timeline?: Array<{ event: string; by: string; at: string }>;
}

export interface AppPreferences {
  hapticsEnabled: boolean;
  autoPlayNextStem: boolean;
  defaultPlaybackRate: number;
}

export interface MediaHistoryItem {
  id: string;
  kind: 'music' | 'video' | 'short';
  title: string;
  subtitle: string;
  thumbnail: string;
  duration?: string;
  views?: number;
  ytMusicUrl?: string;
  playedAt: string;
}

export interface LocalCacheSummary {
  cachedVideosCount: number;
  cachedMessagesCount: number;
  savedTracksCount: number;
  demosCount: number;
  estimatedKb: number;
}

export interface UserPlaylist {
  id: string;
  name: string;
  songs: YouTubeMusicSong[];
  createdAt: string;
  updatedAt: string;
}

export interface UserCloudLibrary {
  likedSongs: YouTubeMusicSong[];
  likedVideoIds: string[];
  savedTrackIds: string[];
  subscribedChannel: boolean;
  playbackHistory: MediaHistoryItem[];
  playlists: UserPlaylist[];
  updatedAt?: string;
}

export interface MediaComment {
  id: string;
  mediaId: string;
  authorName: string;
  username?: string | null;
  chatId?: string;
  verified?: boolean;
  photoUrl?: string | null;
  text: string;
  createdAt: string;
}
