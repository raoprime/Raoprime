import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, type AppStateStatus, Linking, Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import * as WebBrowser from 'expo-web-browser';
import { APP_VERSION, APP_VERSION_CODE } from '../constants/catalog';
import {
  changeUserPassword,
  checkUsernameAvailable,
  deleteChatMessage,
  editChatMessage,
  fetchAppUpdateInfo,
  fetchChatMessages,
  fetchCurrentAuthUser,
  fetchSupportTickets,
  fetchYoutubeFeed,
  loginUserAccount,
  logoutUserAccount,
  markRoomMessagesSeen,
  type PickedUploadFile,
  reactToMessage,
  registerUserAccount,
  sendChatHeartbeat,
  sendChatMessage,
  sendTypingStatus,
  submitSupportTicket,
  updateArtistProfile,
  updateSupportTicketStatus,
  uploadChatFileChunked,
} from '../services/api';
import { AppStorage } from '../services/storage';
import {
  RaoprimeSocketClient,
  type WsConnectionStatus,
  type WsInboundEvent,
} from '../services/ws-client';
import { DefaultServerConfig } from '../theme';
import type {
  AppPreferences,
  AppTabKey,
  AppUpdateInfo,
  AuthUser,
  ChatMessage,
  LocalCacheSummary,
  MediaHistoryItem,
  ReplyQuote,
  ServerEndpointState,
  ServerMode,
  SupportTicketRecord,
  UserProfile,
  YouTubeFeedResponse,
  YouTubeVideoItem,
} from '../types/raoprime';
import {
  appendUniqueMessage,
  mergeChatMessages,
  parseRoomCodeInput,
} from '../utils/message-helpers';
import { setHapticsEnabled, triggerSuccessHaptic } from '../utils/haptics';

interface AppContextValue {
  hydrated: boolean;
  activeTab: AppTabKey;
  setActiveTab: (tab: AppTabKey) => void;
  popTabHistory: () => boolean;
  serverState: ServerEndpointState;
  switchServerMode: (mode: ServerMode, customUrl?: string) => Promise<void>;
  chatId: string;
  switchRoom: (rawRoomInput: string) => Promise<{ ok: boolean; error?: string; chatId?: string }>;
  profile: UserProfile;
  authUser: AuthUser | null;
  isAuthSheetOpen: boolean;
  setAuthSheetOpen: (open: boolean) => void;
  checkUsernameAvailability: (username: string) => Promise<{ available: boolean; normalized: string; reason?: string }>;
  signInWithUsername: (payload: { username: string; password: string }) => Promise<{ ok: boolean; error?: string }>;
  registerWithUsername: (payload: { username: string; password: string; displayName?: string; linkGuestChatId?: string }) => Promise<{ ok: boolean; error?: string }>;
  signOutAccount: () => Promise<void>;
  changePasswordAccount: (currentPassword: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  saveProfile: (patch: {
    name: string;
    role: string;
    bio: string;
    phoneNumber: string;
    email: string;
    photoUrl?: string | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  messages: ChatMessage[];
  messagesLoading: boolean;
  messagesError: string | null;
  isProducerTyping: boolean;
  isRoomEnded: boolean;
  wsStatus: WsConnectionStatus;
  isServerOnline: boolean;
  refreshChat: () => Promise<void>;
  sendText: (text: string, replyTo?: ReplyQuote) => Promise<{ ok: boolean; error?: string }>;
  sendAttachment: (
    file: PickedUploadFile,
    onProgress?: (fraction: number) => void,
  ) => Promise<{ ok: boolean; error?: string }>;
  toggleReaction: (messageId: string, emoji: string) => Promise<void>;
  editMessage: (messageId: string, text: string) => Promise<{ ok: boolean; error?: string }>;
  deleteMessage: (messageId: string) => Promise<void>;
  notifyTyping: (isTyping: boolean) => void;
  youtubeFeed: YouTubeFeedResponse | null;
  youtubeLoading: boolean;
  youtubeError: string | null;
  refreshYoutube: (force?: boolean) => Promise<void>;
  updateInfo: AppUpdateInfo | null;
  isUpdateAvailable: boolean;
  isCheckingUpdate: boolean;
  updateDownloadPct: number | null;
  isUpdateModalOpen: boolean;
  setUpdateModalOpen: (open: boolean) => void;
  isSearchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  isNotificationsOpen: boolean;
  setNotificationsOpen: (open: boolean) => void;
  isProfileEditorOpen: boolean;
  setProfileEditorOpen: (open: boolean) => void;
  isWebSyncOpen: boolean;
  setWebSyncOpen: (open: boolean) => void;
  isSupportOpen: boolean;
  setSupportOpen: (open: boolean) => void;
  supportInitialTopic: string | null;
  openSupportCenter: (topic?: string) => void;
  supportTickets: SupportTicketRecord[];
  refreshSupportTickets: () => Promise<void>;
  createSupportTicket: (payload: {
    category: string;
    priority: 'standard' | 'urgent';
    subject: string;
    description: string;
    contact?: string;
    escalateToChat?: boolean;
  }) => Promise<{ ok: boolean; ticket?: SupportTicketRecord; error?: string }>;
  setSupportTicketStatus: (
    ticketId: string,
    status: 'open' | 'resolved',
  ) => Promise<{ ok: boolean; error?: string }>;
  activeWatchVideo: YouTubeVideoItem | null;
  setActiveWatchVideo: (vid: YouTubeVideoItem | null) => void;
  isWatchMinimized: boolean;
  setWatchMinimized: (min: boolean) => void;
  subscribedToChannel: boolean;
  toggleSubscribeChannel: () => Promise<void>;
  likedVideoIds: string[];
  toggleLikeVideo: (videoId: string) => Promise<boolean>;
  activeShortIndex: number | null;
  setActiveShortIndex: (idx: number | null) => void;
  activeStoryIndex: number | null;
  setActiveStoryIndex: (idx: number | null) => void;
  playbackHistory: MediaHistoryItem[];
  recordHistoryItem: (item: Omit<MediaHistoryItem, 'playedAt'>) => Promise<void>;
  clearPlaybackHistory: () => Promise<void>;
  checkAppUpdate: (manual?: boolean) => Promise<void>;
  installAppUpdate: () => Promise<void>;
  preferences: AppPreferences;
  updatePreferences: (patch: Partial<AppPreferences>) => Promise<void>;
  cacheSummary: LocalCacheSummary;
  refreshCacheSummary: () => Promise<void>;
  clearLocalCaches: () => Promise<void>;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTabState] = useState<AppTabKey>('home');
  const tabHistoryRef = useRef<AppTabKey[]>([]);

  const [serverState, setServerState] = useState<ServerEndpointState>({
    mode: 'production',
    customUrl: DefaultServerConfig.localUrl,
    resolvedUrl: DefaultServerConfig.productionUrl,
  });
  const [chatId, setChatId] = useState<string>('');
  const [profile, setProfile] = useState<UserProfile>({
    chatId: '',
    verified: false,
    status: 'guest',
    provider: 'direct',
    photoUrl: null,
    email: null,
    name: null,
    phoneNumber: null,
    role: 'Indie Vocalist',
    bio: null,
  });

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(true);
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [isProducerTyping, setIsProducerTyping] = useState(false);
  const [isRoomEnded, setIsRoomEnded] = useState(false);
  const [wsStatus, setWsStatus] = useState<WsConnectionStatus>('connecting');
  const [isServerOnline, setIsServerOnline] = useState(false);

  const [youtubeFeed, setYoutubeFeed] = useState<YouTubeFeedResponse | null>(null);
  const [youtubeLoading, setYoutubeLoading] = useState(true);
  const [youtubeError, setYoutubeError] = useState<string | null>(null);
  const hasYoutubeFeedRef = useRef(false);

  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [updateDownloadPct, setUpdateDownloadPct] = useState<number | null>(null);
  const [isUpdateModalOpen, setUpdateModalOpen] = useState(false);

  const [isSearchOpen, setSearchOpen] = useState(false);
  const [isNotificationsOpen, setNotificationsOpen] = useState(false);
  const [isProfileEditorOpen, setProfileEditorOpen] = useState(false);
  const [isWebSyncOpen, setWebSyncOpen] = useState(false);
  const [isAuthSheetOpen, setAuthSheetOpen] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [isSupportOpen, setSupportOpen] = useState(false);
  const [supportInitialTopic, setSupportInitialTopic] = useState<string | null>(null);
  const [supportTickets, setSupportTickets] = useState<SupportTicketRecord[]>([]);
  const [activeWatchVideoState, setActiveWatchVideoState] = useState<YouTubeVideoItem | null>(null);
  const [isWatchMinimized, setWatchMinimized] = useState(false);
  const [subscribedToChannel, setSubscribedToChannel] = useState(false);
  const [likedVideoIds, setLikedVideoIds] = useState<string[]>([]);
  const [activeShortIndex, setActiveShortIndex] = useState<number | null>(null);
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [playbackHistory, setPlaybackHistory] = useState<MediaHistoryItem[]>([]);
  const [preferences, setPreferences] = useState<AppPreferences>({
    hapticsEnabled: true,
    autoPlayNextStem: true,
    defaultPlaybackRate: 1.0,
  });
  const [cacheSummary, setCacheSummary] = useState<LocalCacheSummary>({
    cachedVideosCount: 0,
    cachedMessagesCount: 0,
    savedTracksCount: 0,
    demosCount: 0,
    estimatedKb: 0,
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wsClientRef = useRef<RaoprimeSocketClient | null>(null);
  const chatIdRef = useRef(chatId);
  chatIdRef.current = chatId;
  const serverUrlRef = useRef(serverState.resolvedUrl);
  serverUrlRef.current = serverState.resolvedUrl;
  const activeTabRef = useRef<AppTabKey>(activeTab);
  activeTabRef.current = activeTab;

  const setActiveTab = useCallback((nextTab: AppTabKey) => {
    setActiveTabState((prev) => {
      if (prev === nextTab) return prev;
      if (nextTab === 'home') {
        tabHistoryRef.current = [];
      } else {
        const cleaned = tabHistoryRef.current.filter((t) => t !== prev && t !== nextTab);
        tabHistoryRef.current = [...cleaned, prev].slice(-6);
      }
      return nextTab;
    });
  }, []);

  const popTabHistory = useCallback((): boolean => {
    const prev = tabHistoryRef.current.pop();
    if (prev) {
      setActiveTabState(prev);
      return true;
    }
    if (activeTab !== 'home') {
      setActiveTabState('home');
      return true;
    }
    return false;
  }, [activeTab]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  // Stable callback ref avoids recreating & aborting chat fetches when YouTube feed hydrates
  const loadYoutube = useCallback(async (baseUrl: string, signal?: AbortSignal, forceRefresh = false) => {
    if (!hasYoutubeFeedRef.current) setYoutubeLoading(true);
    setYoutubeError(null);
    try {
      const data = await fetchYoutubeFeed(baseUrl, signal, forceRefresh);
      hasYoutubeFeedRef.current = true;
      setYoutubeFeed(data);
      await AppStorage.saveCachedYoutubeFeed(data);
    } catch (err) {
      if (signal?.aborted) return;
      if (err instanceof Error && err.name === 'ApiError' && (err as { code?: string }).code === 'ABORTED') {
        return;
      }
      setYoutubeError(err instanceof Error ? err.message : 'Could not refresh channel feed');
    } finally {
      setYoutubeLoading(false);
    }
  }, []);

  const loadRoomData = useCallback(
    async (baseUrl: string, roomId: string, signal?: AbortSignal) => {
      if (!roomId) return;
      setMessagesError(null);
      try {
        const res = await fetchChatMessages(
          baseUrl,
          roomId,
          signal,
          activeTabRef.current === 'chat',
        );
        setIsServerOnline(true);
        setMessagesError(null);
        setMessages((prev) => {
          const merged = mergeChatMessages(prev, res.messages || []);
          AppStorage.saveCachedMessages(roomId, merged);
          return merged;
        });
        setIsRoomEnded(Boolean(res.isEnded));
        setIsProducerTyping(Boolean(res.typing?.Raoprime || res.typing?.RP));

        if (res.verification) {
          setProfile((prev) => {
            const next: UserProfile = {
              ...prev,
              chatId: roomId,
              verified: Boolean(res.verification.verified),
              status: res.verification.status ?? prev.status,
              provider: res.verification.provider ?? prev.provider,
              photoUrl: res.verification.photoUrl ?? prev.photoUrl,
              email: res.verification.email ?? prev.email,
              name: res.verification.name ?? prev.name,
              phoneNumber: res.verification.phoneNumber ?? prev.phoneNumber,
              role: res.verification.role ?? prev.role,
              bio: res.verification.bio ?? prev.bio,
            };
            AppStorage.saveProfile(next);
            return next;
          });
        }
      } catch (err) {
        if (signal?.aborted) return;
        if (err instanceof Error && (err as { code?: string }).code === 'ABORTED' && signal?.aborted) {
          return;
        }
        setMessagesError(
          err instanceof Error ? err.message : 'Waking up studio server — tap retry',
        );
      } finally {
        setMessagesLoading(false);
      }
    },
    [],
  );

  // Hydrate persistent state before painting screens
  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      let initialUrlParams: { chat?: string; tab?: AppTabKey; baseUrl?: string } = {};

      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const sp = new URLSearchParams(window.location.search);
        const paramRoom = parseRoomCodeInput(
          sp.get('chat') || sp.get('chatId') || sp.get('room') || '',
        );
        const paramTab = sp.get('tab');
        const paramApi = sp.get('api');
        if (paramRoom) initialUrlParams.chat = paramRoom;
        if (
          paramTab === 'home' ||
          paramTab === 'music' ||
          paramTab === 'chat' ||
          paramTab === 'demo' ||
          paramTab === 'you'
        ) {
          initialUrlParams.tab = paramTab;
        }
        if (paramApi) initialUrlParams.baseUrl = paramApi;
      } else {
        const deepUrl = await Linking.getInitialURL().catch(() => null);
        if (deepUrl) {
          const parsedRoom = parseRoomCodeInput(deepUrl);
          if (parsedRoom) initialUrlParams.chat = parsedRoom;
          if (deepUrl.includes('chat')) initialUrlParams.tab = 'chat';
          else if (deepUrl.includes('music') || deepUrl.includes('soundstage')) initialUrlParams.tab = 'music';
          else if (deepUrl.includes('demo') || deepUrl.includes('submit')) initialUrlParams.tab = 'demo';
          else if (deepUrl.includes('you') || deepUrl.includes('profile')) initialUrlParams.tab = 'you';
        }
      }

      const [storedSrv, storedRoom, cachedYt, storedPrefs, storedAuth] = await Promise.all([
        AppStorage.loadServerState(),
        initialUrlParams.chat
          ? AppStorage.setChatId(initialUrlParams.chat)
          : AppStorage.loadOrCreateChatId(),
        AppStorage.loadCachedYoutubeFeed(),
        AppStorage.loadPreferences(),
        AppStorage.loadAuthSession(),
      ]);

      const resolvedSrv = initialUrlParams.baseUrl
        ? await AppStorage.saveServerState('custom', initialUrlParams.baseUrl)
        : storedSrv;

      const [storedProfile, cachedMsgs, summary, storedHistory, storedLikedVideos, storedSub] = await Promise.all([
        AppStorage.loadProfile(storedRoom),
        AppStorage.loadCachedMessages(storedRoom),
        AppStorage.getCacheSummary(storedRoom),
        AppStorage.loadMediaHistory(),
        AppStorage.loadLikedVideos(),
        AppStorage.loadSubscribedChannel(),
      ]);

      if (!active) return;

      if (storedAuth.token) {
        setAuthToken(storedAuth.token);
      }

      setLikedVideoIds(storedLikedVideos);
      setSubscribedToChannel(storedSub);
      setPlaybackHistory(storedHistory);
      setHapticsEnabled(storedPrefs.hapticsEnabled);
      setPreferences(storedPrefs);
      setCacheSummary(summary);
      setServerState(resolvedSrv);
      setChatId(storedRoom);
      setProfile(storedProfile);
      setMessages(cachedMsgs);
      if (cachedYt) {
        hasYoutubeFeedRef.current = true;
        setYoutubeFeed(cachedYt);
        setYoutubeLoading(false);
      }
      if (cachedMsgs.length > 0) setMessagesLoading(false);
      if (initialUrlParams.tab) setActiveTabState(initialUrlParams.tab);
      setHydrated(true);
    };

    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  // Listen for runtime deep links (raoprime://chat?chat=...)
  useEffect(() => {
    const sub = Linking.addEventListener('url', ({ url }) => {
      const nextRoom = parseRoomCodeInput(url);
      if (nextRoom && nextRoom !== chatIdRef.current) {
        AppStorage.setChatId(nextRoom).then((saved) => {
          setChatId(saved);
          setMessages([]);
          setMessagesLoading(true);
        });
      }
      if (url.includes('chat')) setActiveTab('chat');
      else if (url.includes('music') || url.includes('soundstage')) setActiveTab('music');
      else if (url.includes('demo') || url.includes('submit')) setActiveTab('demo');
      else if (url.includes('you') || url.includes('profile')) setActiveTab('you');
    });
    return () => sub.remove();
  }, [setActiveTab]);

  // WebSocket inbound event handler
  const handleWsEvent = useCallback((payload: WsInboundEvent) => {
    switch (payload.event) {
      case 'chat:message': {
        const msg = payload.message;
        if (!msg) return;
        setMessages((prev) => {
          const next = appendUniqueMessage(prev, msg);
          AppStorage.saveCachedMessages(chatIdRef.current, next);
          return next;
        });
        if (msg.sender === 'Raoprime' || msg.sender === 'RP') {
          setIsProducerTyping(false);
          if (activeTabRef.current === 'chat' && msg.status !== 'seen') {
            markRoomMessagesSeen(serverUrlRef.current, chatIdRef.current);
          }
        }
        break;
      }
      case 'chat:typing': {
        if (payload.sender === 'Raoprime' || payload.sender === 'RP') {
          setIsProducerTyping(Boolean(payload.isTyping));
        }
        break;
      }
      case 'chat:read': {
        setMessages((prev) =>
          prev.map((m) =>
            m.sender === 'Client' && m.status !== 'seen' ? { ...m, status: 'seen' } : m,
          ),
        );
        break;
      }
      case 'chat:reaction': {
        if (!payload.messageId) return;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === payload.messageId ? { ...m, reactions: payload.reactions ?? {} } : m,
          ),
        );
        break;
      }
      case 'chat:edit':
      case 'chat:edited': {
        if (!payload.messageId || !payload.text) return;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === payload.messageId
              ? { ...m, text: payload.text, isEdited: true, editedAt: payload.editedAt }
              : m,
          ),
        );
        break;
      }
      case 'chat:deleted': {
        if (!payload.messageId) return;
        setMessages((prev) => prev.filter((m) => m.id !== payload.messageId));
        break;
      }
      case 'chat:ended': {
        setIsRoomEnded(Boolean(payload.isEnded));
        break;
      }
      case 'chat:verification-updated': {
        setProfile((prev) => {
          const next: UserProfile = {
            ...prev,
            verified: payload.verified ?? prev.verified,
            status: payload.status ?? prev.status,
            provider: payload.provider ?? prev.provider,
            photoUrl: payload.photoUrl !== undefined ? payload.photoUrl : prev.photoUrl,
            email: payload.email !== undefined ? payload.email : prev.email,
            name: payload.name !== undefined ? payload.name : prev.name,
            phoneNumber:
              payload.phoneNumber !== undefined ? payload.phoneNumber : prev.phoneNumber,
            role: payload.role !== undefined ? payload.role : prev.role,
            bio: payload.bio !== undefined ? payload.bio : prev.bio,
          };
          AppStorage.saveProfile(next);
          return next;
        });
        break;
      }
    }
  }, []);

  // Separate effect for YouTube RSS so feed updates never cancel chat requests
  useEffect(() => {
    if (!hydrated) return;
    const ac = new AbortController();
    loadYoutube(serverState.resolvedUrl, ac.signal);
    return () => ac.abort();
  }, [hydrated, serverState.resolvedUrl, loadYoutube]);

  // Chat room WebSocket & fallback polling lifecycle
  useEffect(() => {
    if (!hydrated || !chatId) return;

    const ac = new AbortController();
    loadRoomData(serverState.resolvedUrl, chatId, ac.signal);

    if (!wsClientRef.current) {
      wsClientRef.current = new RaoprimeSocketClient(handleWsEvent, setWsStatus);
    }
    wsClientRef.current.connect(serverState.resolvedUrl, chatId);

    const hbTimer = setInterval(() => {
      if (activeTabRef.current === 'chat') {
        sendChatHeartbeat(serverUrlRef.current, chatIdRef.current);
      }
      if (!wsClientRef.current?.send('ping')) {
        loadRoomData(serverUrlRef.current, chatIdRef.current);
      }
    }, 20000);

    const appStateSub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') {
        wsClientRef.current?.connect(serverUrlRef.current, chatIdRef.current);
        loadRoomData(serverUrlRef.current, chatIdRef.current);
      }
    });

    return () => {
      ac.abort();
      clearInterval(hbTimer);
      appStateSub.remove();
    };
  }, [hydrated, chatId, serverState.resolvedUrl, handleWsEvent, loadRoomData]);

  // Report read receipts only when the user actually opens the Chat screen
  useEffect(() => {
    if (!hydrated || !chatId || activeTab !== 'chat') return;
    markRoomMessagesSeen(serverState.resolvedUrl, chatId);
    setMessages((prev) => {
      const hasUnseen = prev.some(
        (m) => (m.sender === 'Raoprime' || m.sender === 'RP') && m.status !== 'seen',
      );
      if (!hasUnseen) return prev;
      return prev.map((m) =>
        m.sender === 'Raoprime' || m.sender === 'RP' ? { ...m, status: 'seen' } : m,
      );
    });
  }, [hydrated, activeTab, chatId, serverState.resolvedUrl]);

  useEffect(() => {
    return () => {
      wsClientRef.current?.disconnect(true);
    };
  }, []);

  const switchServerMode = useCallback(
    async (mode: ServerMode, customUrl?: string) => {
      const next = await AppStorage.saveServerState(mode, customUrl ?? serverState.customUrl);
      setServerState(next);
      showToast(`Connected target: ${next.resolvedUrl.replace(/^https?:\/\//, '')}`);
    },
    [serverState.customUrl, showToast],
  );

  const switchRoom = useCallback(
    async (
      rawRoomInput: string,
    ): Promise<{ ok: boolean; error?: string; chatId?: string }> => {
      const parsed = parseRoomCodeInput(rawRoomInput);
      if (!parsed) {
        return { ok: false, error: 'Enter a valid room handle (e.g. client_abc12) or Raoprime chat URL.' };
      }
      const saved = await AppStorage.setChatId(parsed);
      const [cachedMsgs, cachedProf] = await Promise.all([
        AppStorage.loadCachedMessages(saved),
        AppStorage.loadProfile(saved),
      ]);
      setMessages(cachedMsgs);
      setMessagesLoading(cachedMsgs.length === 0);
      setProfile(cachedProf);
      setSupportTickets([]);
      setIsRoomEnded(false);
      setChatId(saved);
      triggerSuccessHaptic();
      showToast(`Synced studio room @${saved}`);
      return { ok: true, chatId: saved };
    },
    [showToast],
  );

  const saveProfile = useCallback(
    async (patch: {
      name: string;
      role: string;
      bio: string;
      phoneNumber: string;
      email: string;
      photoUrl?: string | null;
    }): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await updateArtistProfile(serverState.resolvedUrl, {
          chatId,
          name: patch.name,
          role: patch.role,
          bio: patch.bio,
          phoneNumber: patch.phoneNumber,
          email: patch.email,
          photoUrl: patch.photoUrl,
        });
        const merged: UserProfile = {
          ...profile,
          ...res.profile,
          chatId,
        };
        setProfile(merged);
        await AppStorage.saveProfile(merged);
        triggerSuccessHaptic();
        showToast('Artist profile synced across Web & Mobile');
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Profile update failed';
        return { ok: false, error: msg };
      }
    },
    [chatId, profile, serverState.resolvedUrl, showToast],
  );

  const sendText = useCallback(
    async (text: string, replyTo?: ReplyQuote): Promise<{ ok: boolean; error?: string }> => {
      const clean = text.trim();
      if (!clean) return { ok: false, error: 'Message cannot be empty' };
      if (isRoomEnded) return { ok: false, error: 'Conversation has ended' };

      const tempId = 'msg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      const optimistic: ChatMessage = {
        id: tempId,
        sender: 'Client',
        type: 'text',
        text: clean,
        status: 'sending',
        timestamp: new Date().toISOString(),
        replyTo,
        pendingLocal: true,
      };
      setMessages((prev) => [...prev, optimistic]);

      try {
        const res = await sendChatMessage(serverState.resolvedUrl, {
          chatId,
          text: clean,
          id: tempId,
          replyTo,
        });
        setMessages((prev) => {
          const next = appendUniqueMessage(prev, res.message);
          AppStorage.saveCachedMessages(chatId, next);
          return next;
        });
        setIsServerOnline(true);
        setMessagesError(null);
        return { ok: true };
      } catch (err) {
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...m, status: 'failed' } : m)),
        );
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to send message',
        };
      }
    },
    [chatId, isRoomEnded, serverState.resolvedUrl],
  );

  const sendAttachment = useCallback(
    async (
      file: PickedUploadFile,
      onProgress?: (fraction: number) => void,
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await uploadChatFileChunked(serverState.resolvedUrl, chatId, file, onProgress);
        if (res.message) {
          setMessages((prev) => {
            const next = appendUniqueMessage(prev, res.message!);
            AppStorage.saveCachedMessages(chatId, next);
            return next;
          });
        } else {
          await loadRoomData(serverState.resolvedUrl, chatId);
        }
        triggerSuccessHaptic();
        showToast(`Uploaded ${file.name}`);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Upload failed',
        };
      }
    },
    [chatId, loadRoomData, serverState.resolvedUrl, showToast],
  );

  const toggleReaction = useCallback(
    async (messageId: string, emoji: string) => {
      try {
        await reactToMessage(serverState.resolvedUrl, chatId, messageId, emoji);
      } catch {}
    },
    [chatId, serverState.resolvedUrl],
  );

  const editMessage = useCallback(
    async (messageId: string, text: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        await editChatMessage(serverState.resolvedUrl, chatId, messageId, text);
        setMessages((prev) =>
          prev.map((m) => (m.id === messageId ? { ...m, text: text.trim(), isEdited: true } : m)),
        );
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Edit failed' };
      }
    },
    [chatId, serverState.resolvedUrl],
  );

  const deleteMessage = useCallback(
    async (messageId: string) => {
      try {
        await deleteChatMessage(serverState.resolvedUrl, chatId, messageId);
        setMessages((prev) => prev.filter((m) => m.id !== messageId));
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not delete message');
      }
    },
    [chatId, serverState.resolvedUrl, showToast],
  );

  const notifyTyping = useCallback(
    (isTyping: boolean) => {
      const sent = wsClientRef.current?.send('chat:typing', { isTyping });
      if (!sent) {
        sendTypingStatus(serverState.resolvedUrl, chatId, isTyping);
      }
    },
    [chatId, serverState.resolvedUrl],
  );

  const refreshChat = useCallback(async () => {
    await loadRoomData(serverState.resolvedUrl, chatId);
  }, [chatId, loadRoomData, serverState.resolvedUrl]);

  const refreshYoutube = useCallback(async (force = false) => {
    await loadYoutube(serverState.resolvedUrl, undefined, force);
  }, [loadYoutube, serverState.resolvedUrl]);

  const checkAppUpdate = useCallback(
    async (manual = false) => {
      if (manual) setIsCheckingUpdate(true);
      try {
        const info = await fetchAppUpdateInfo(serverState.resolvedUrl);
        setUpdateInfo(info);
        if (info.latestVersionCode > APP_VERSION_CODE) {
          setUpdateModalOpen(true);
          if (manual) showToast(`Update v${info.latestVersion} available`);
        } else if (manual) {
          setUpdateModalOpen(true);
        }
      } catch (err) {
        if (manual) {
          showToast(err instanceof Error ? err.message : 'Unable to check updates');
        }
      } finally {
        if (manual) setIsCheckingUpdate(false);
      }
    },
    [serverState.resolvedUrl, showToast],
  );

  const installAppUpdate = useCallback(async () => {
    const base = serverState.resolvedUrl.replace(/\/+$/, '');
    const rel = updateInfo?.downloadUrl || '/download/android';
    const fullUrl = rel.startsWith('http') ? rel : `${base}${rel}`;

    if (Platform.OS === 'android') {
      try {
        setUpdateDownloadPct(0.04);
        const dest = new File(Paths.cache, 'raoprime-update.apk');
        const downloaded = await File.downloadFileAsync(fullUrl, dest, {
          idempotent: true,
          onProgress: ({ bytesWritten, totalBytes }) => {
            if (totalBytes > 0) {
              setUpdateDownloadPct(Math.min(1, Math.max(0.05, bytesWritten / totalBytes)));
            }
          },
        });
        setUpdateDownloadPct(1);
        const uri = downloaded.contentUri || downloaded.uri;
        await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
          data: uri,
          flags: 1 | 268435456,
          type: 'application/vnd.android.package-archive',
        });
        setUpdateDownloadPct(null);
        return;
      } catch {
        setUpdateDownloadPct(null);
      }
    }

    try {
      await WebBrowser.openBrowserAsync(fullUrl);
    } catch {
      await Linking.openURL(fullUrl).catch(() => {
        showToast('Could not open update download link');
      });
    }
  }, [serverState.resolvedUrl, showToast, updateInfo]);

  const refreshSupportTickets = useCallback(async () => {
    if (!chatId) return;
    try {
      const res = await fetchSupportTickets(serverState.resolvedUrl, chatId);
      if (Array.isArray(res.tickets)) {
        setSupportTickets(res.tickets);
      }
    } catch {
      // Keep cached tickets offline
    }
  }, [chatId, serverState.resolvedUrl]);

  const openSupportCenter = useCallback((topic?: string) => {
    setSupportInitialTopic(topic ?? null);
    setSupportOpen(true);
    refreshSupportTickets();
  }, [refreshSupportTickets]);

  const createSupportTicket = useCallback(
    async (payload: {
      category: string;
      priority: 'standard' | 'urgent';
      subject: string;
      description: string;
      contact?: string;
      escalateToChat?: boolean;
    }): Promise<{ ok: boolean; ticket?: SupportTicketRecord; error?: string }> => {
      try {
        const res = await submitSupportTicket(serverState.resolvedUrl, {
          chatId,
          category: payload.category,
          priority: payload.priority,
          subject: payload.subject,
          description: payload.description,
          contact: payload.contact,
          escalateToChat: payload.escalateToChat ?? true,
          diagnostics: {
            platform: Platform.OS,
            appVersion: APP_VERSION,
            serverMode: serverState.mode,
            wsStatus,
          },
        });
        if (res.ticket) {
          setSupportTickets((prev) => [res.ticket, ...prev.filter((t) => t.id !== res.ticket.id)]);
          if (payload.escalateToChat !== false) {
            loadRoomData(serverState.resolvedUrl, chatId);
          }
        }
        triggerSuccessHaptic();
        return { ok: true, ticket: res.ticket };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to submit support ticket',
        };
      }
    },
    [chatId, loadRoomData, serverState.mode, serverState.resolvedUrl, wsStatus],
  );

  const setSupportTicketStatus = useCallback(
    async (ticketId: string, status: 'open' | 'resolved'): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await updateSupportTicketStatus(serverState.resolvedUrl, ticketId, chatId, status);
        if (res.ticket) {
          setSupportTickets((prev) => prev.map((t) => (t.id === ticketId ? res.ticket : t)));
        }
        triggerSuccessHaptic();
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to update ticket status',
        };
      }
    },
    [chatId, serverState.resolvedUrl],
  );

  useEffect(() => {
    if (!hydrated || !chatId) return;
    refreshSupportTickets();
  }, [hydrated, chatId, refreshSupportTickets]);

  const checkUsernameAvailability = useCallback(
    async (username: string) => {
      try {
        const res = await checkUsernameAvailable(serverUrlRef.current, username);
        return {
          available: Boolean(res.available),
          normalized: res.normalized || username.toLowerCase(),
          reason: res.reason,
        };
      } catch {
        return { available: false, normalized: username.toLowerCase(), reason: 'Unable to check' };
      }
    },
    [],
  );

  const applyAuthenticatedResponse = useCallback(
    async (res: Awaited<ReturnType<typeof loginUserAccount>>) => {
      if (!res.token || !res.user) {
        return { ok: false, error: res.error || 'Authentication failed' };
      }
      await AppStorage.saveAuthSession(res.token, res.user.username);
      setAuthToken(res.token);
      setAuthUser(res.user);
      const nextRoom = await AppStorage.setChatId(res.user.chatId);
      setChatId(nextRoom);
      const nextProfile: UserProfile = {
        ...profile,
        chatId: nextRoom,
        name: res.profile?.name ?? res.user.displayName ?? res.user.username,
        role: res.profile?.role ?? res.user.role ?? profile.role ?? 'Indie Vocalist',
        bio: res.profile?.bio ?? profile.bio ?? null,
        photoUrl: res.profile?.photoUrl ?? res.user.photoUrl ?? profile.photoUrl ?? null,
        verified: Boolean(res.user.verified ?? profile.verified),
        status: res.user.verified ? 'verified' : 'account',
        provider: 'username',
      };
      setProfile(nextProfile);
      await AppStorage.saveProfile(nextProfile);
      setMessages([]);
      setMessagesLoading(true);
      loadRoomData(serverUrlRef.current, nextRoom);
      return { ok: true };
    },
    [loadRoomData, profile],
  );

  const signInWithUsername = useCallback(
    async (payload: { username: string; password: string }) => {
      try {
        const res = await loginUserAccount(serverUrlRef.current, payload);
        const out = await applyAuthenticatedResponse(res);
        if (out.ok) {
          triggerSuccessHaptic();
          showToast(`Signed in as @${res.user?.username || payload.username}`);
        }
        return out;
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Sign in failed' };
      }
    },
    [applyAuthenticatedResponse, showToast],
  );

  const registerWithUsername = useCallback(
    async (payload: { username: string; password: string; displayName?: string; linkGuestChatId?: string }) => {
      try {
        const res = await registerUserAccount(serverUrlRef.current, payload);
        const out = await applyAuthenticatedResponse(res);
        if (out.ok) {
          triggerSuccessHaptic();
          showToast(`Created @${res.user?.username || payload.username}`);
        }
        return out;
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Registration failed' };
      }
    },
    [applyAuthenticatedResponse, showToast],
  );

  const signOutAccount = useCallback(async () => {
    try {
      await logoutUserAccount(serverUrlRef.current, authToken);
    } catch {}
    await AppStorage.saveAuthSession(null, null);
    setAuthToken(null);
    setAuthUser(null);
    triggerSuccessHaptic();
    showToast('Signed out');
  }, [authToken, showToast]);

  const changePasswordAccount = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!authToken) return { ok: false, error: 'Sign in first' };
      try {
        const res = await changeUserPassword(serverUrlRef.current, authToken, currentPassword, newPassword);
        if (res.token && authUser) {
          await AppStorage.saveAuthSession(res.token, authUser.username);
          setAuthToken(res.token);
        }
        triggerSuccessHaptic();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Could not update password' };
      }
    },
    [authToken, authUser],
  );

  useEffect(() => {
    if (!hydrated || !authToken || authUser) return;
    let active = true;
    fetchCurrentAuthUser(serverState.resolvedUrl, authToken)
      .then((res) => {
        if (!active || !res.user) return;
        setAuthUser(res.user);
        if (res.profile) {
          setProfile((prev) => {
            const merged: UserProfile = {
              ...prev,
              chatId: res.user!.chatId || prev.chatId,
              name: res.profile?.name ?? res.user!.displayName ?? prev.name,
              role: res.profile?.role ?? res.user!.role ?? prev.role,
              bio: res.profile?.bio ?? prev.bio,
              photoUrl: res.profile?.photoUrl ?? res.user!.photoUrl ?? prev.photoUrl,
              email: res.profile?.email ?? prev.email,
              phoneNumber: res.profile?.phoneNumber ?? prev.phoneNumber,
              verified: Boolean(res.user!.verified ?? prev.verified),
              status: res.user!.verified ? 'verified' : 'account',
              provider: 'username',
            };
            AppStorage.saveProfile(merged);
            return merged;
          });
        }
        if (res.user.chatId && res.user.chatId !== chatIdRef.current) {
          AppStorage.setChatId(res.user.chatId).then((savedRoom) => {
            if (!active) return;
            setChatId(savedRoom);
          });
        }
      })
      .catch((err) => {
        if (err && typeof err === 'object' && 'status' in err && (err as { status?: number }).status === 401) {
          AppStorage.saveAuthSession(null, null);
          setAuthToken(null);
          setAuthUser(null);
        }
      });
    return () => {
      active = false;
    };
  }, [authToken, authUser, hydrated, serverState.resolvedUrl]);

  const recordHistoryItem = useCallback(async (item: Omit<MediaHistoryItem, 'playedAt'>) => {
    const next = await AppStorage.addMediaHistoryItem(item);
    setPlaybackHistory(next);
  }, []);

  const clearPlaybackHistory = useCallback(async () => {
    await AppStorage.clearMediaHistory();
    setPlaybackHistory([]);
    showToast('Playback history cleared');
  }, [showToast]);

  const setActiveWatchVideo = useCallback(
    (vid: YouTubeVideoItem | null) => {
      setActiveWatchVideoState(vid);
      if (vid) {
        setWatchMinimized(false);
        recordHistoryItem({
          id: vid.id,
          kind: vid.isShort ? 'short' : 'video',
          title: vid.title,
          subtitle: vid.tag || 'Raoprime Studio',
          thumbnail: vid.thumbnail,
          duration: vid.duration,
          views: vid.views,
        });
      } else {
        setWatchMinimized(false);
      }
    },
    [recordHistoryItem],
  );

  const toggleSubscribeChannel = useCallback(async () => {
    const next = !subscribedToChannel;
    setSubscribedToChannel(next);
    await AppStorage.setSubscribedChannel(next);
    triggerSuccessHaptic();
    showToast(next ? 'Subscribed to @raoprime' : 'Unsubscribed');
  }, [showToast, subscribedToChannel]);

  const toggleLikeVideo = useCallback(
    async (videoId: string) => {
      const { liked, list } = await AppStorage.toggleLikedVideo(videoId);
      setLikedVideoIds(list);
      if (liked) triggerSuccessHaptic();
      showToast(liked ? 'Added to Liked videos' : 'Removed like');
      return liked;
    },
    [showToast],
  );

  useEffect(() => {
    if (!hydrated) return;
    checkAppUpdate(false);
  }, [checkAppUpdate, hydrated]);

  const refreshCacheSummary = useCallback(async () => {
    const summary = await AppStorage.getCacheSummary(chatIdRef.current);
    setCacheSummary(summary);
  }, []);

  const updatePreferences = useCallback(async (patch: Partial<AppPreferences>) => {
    const next = await AppStorage.savePreferences(patch);
    setPreferences(next);
    setHapticsEnabled(next.hapticsEnabled);
  }, []);

  const clearLocalCaches = useCallback(async () => {
    await AppStorage.clearLocalCaches(chatIdRef.current);
    await refreshCacheSummary();
    await Promise.all([
      loadYoutube(serverUrlRef.current),
      loadRoomData(serverUrlRef.current, chatIdRef.current),
    ]);
    await refreshCacheSummary();
    triggerSuccessHaptic();
    showToast('Offline cache cleared & refreshed');
  }, [loadRoomData, loadYoutube, refreshCacheSummary, showToast]);

  const isUpdateAvailable = Boolean(
    updateInfo && updateInfo.latestVersionCode > APP_VERSION_CODE,
  );
  const effectiveServerOnline = isServerOnline || wsStatus === 'connected';

  const value = useMemo<AppContextValue>(
    () => ({
      hydrated,
      activeTab,
      setActiveTab,
      popTabHistory,
      serverState,
      switchServerMode,
      chatId,
      switchRoom,
      profile,
      authUser,
      isAuthSheetOpen,
      setAuthSheetOpen,
      checkUsernameAvailability,
      signInWithUsername,
      registerWithUsername,
      signOutAccount,
      changePasswordAccount,
      saveProfile,
      messages,
      messagesLoading,
      messagesError,
      isProducerTyping,
      isRoomEnded,
      wsStatus,
      isServerOnline: effectiveServerOnline,
      refreshChat,
      sendText,
      sendAttachment,
      toggleReaction,
      editMessage,
      deleteMessage,
      notifyTyping,
      youtubeFeed,
      youtubeLoading,
      youtubeError,
      refreshYoutube,
      updateInfo,
      isUpdateAvailable,
      isCheckingUpdate,
      updateDownloadPct,
      isUpdateModalOpen,
      setUpdateModalOpen,
      isSearchOpen,
      setSearchOpen,
      isNotificationsOpen,
      setNotificationsOpen,
      isProfileEditorOpen,
      setProfileEditorOpen,
      isWebSyncOpen,
      setWebSyncOpen,
      isSupportOpen,
      setSupportOpen,
      supportInitialTopic,
      openSupportCenter,
      supportTickets,
      refreshSupportTickets,
      createSupportTicket,
      setSupportTicketStatus,
      activeWatchVideo: activeWatchVideoState,
      setActiveWatchVideo,
      isWatchMinimized,
      setWatchMinimized,
      subscribedToChannel,
      toggleSubscribeChannel,
      likedVideoIds,
      toggleLikeVideo,
      activeShortIndex,
      setActiveShortIndex,
      activeStoryIndex,
      setActiveStoryIndex,
      playbackHistory,
      recordHistoryItem,
      clearPlaybackHistory,
      checkAppUpdate,
      installAppUpdate,
      preferences,
      updatePreferences,
      cacheSummary,
      refreshCacheSummary,
      clearLocalCaches,
      toastMessage,
      showToast,
    }),
    [
      hydrated,
      activeTab,
      setActiveTab,
      popTabHistory,
      serverState,
      switchServerMode,
      chatId,
      switchRoom,
      profile,
      authUser,
      isAuthSheetOpen,
      setAuthSheetOpen,
      checkUsernameAvailability,
      signInWithUsername,
      registerWithUsername,
      signOutAccount,
      changePasswordAccount,
      saveProfile,
      messages,
      messagesLoading,
      messagesError,
      isProducerTyping,
      isRoomEnded,
      wsStatus,
      effectiveServerOnline,
      refreshChat,
      sendText,
      sendAttachment,
      toggleReaction,
      editMessage,
      deleteMessage,
      notifyTyping,
      youtubeFeed,
      youtubeLoading,
      youtubeError,
      refreshYoutube,
      updateInfo,
      isUpdateAvailable,
      isCheckingUpdate,
      updateDownloadPct,
      isUpdateModalOpen,
      setUpdateModalOpen,
      isSearchOpen,
      setSearchOpen,
      isNotificationsOpen,
      setNotificationsOpen,
      isProfileEditorOpen,
      setProfileEditorOpen,
      isWebSyncOpen,
      setWebSyncOpen,
      isSupportOpen,
      supportInitialTopic,
      openSupportCenter,
      supportTickets,
      refreshSupportTickets,
      createSupportTicket,
      setSupportTicketStatus,
      activeWatchVideoState,
      setActiveWatchVideo,
      isWatchMinimized,
      subscribedToChannel,
      toggleSubscribeChannel,
      likedVideoIds,
      toggleLikeVideo,
      activeShortIndex,
      activeStoryIndex,
      playbackHistory,
      recordHistoryItem,
      clearPlaybackHistory,
      checkAppUpdate,
      installAppUpdate,
      preferences,
      updatePreferences,
      cacheSummary,
      refreshCacheSummary,
      clearLocalCaches,
      toastMessage,
      showToast,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
