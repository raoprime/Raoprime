import { toWebSocketUrl } from './storage';
import type { ChatMessage, UserProfile } from '../types/raoprime';

export type WsConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'offline';

export type WsInboundEvent =
  | { event: 'chat:message'; chatId?: string; message?: ChatMessage }
  | { event: 'chat:typing'; chatId?: string; sender?: string; isTyping?: boolean }
  | { event: 'chat:presence'; chatId?: string; isAdminOnline?: boolean; isClientOnline?: boolean }
  | { event: 'chat:read'; chatId?: string; reader?: string }
  | { event: 'chat:reaction'; chatId?: string; messageId?: string; reactions?: Record<string, string> }
  | { event: 'chat:edit' | 'chat:edited'; chatId?: string; messageId?: string; text?: string; editedAt?: string }
  | { event: 'chat:deleted'; chatId?: string; messageId?: string }
  | { event: 'chat:ended'; chatId?: string; isEnded?: boolean }
  | ({ event: 'chat:verification-updated'; chatId?: string } & Partial<UserProfile>);

export class RaoprimeSocketClient {
  private ws: WebSocket | null = null;
  private baseUrl = '';
  private chatId = '';
  private intentionallyClosed = false;
  private retryCount = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private keepaliveTimer: ReturnType<typeof setInterval> | null = null;
  private statusListener: (status: WsConnectionStatus) => void;
  private eventListener: (payload: WsInboundEvent) => void;

  constructor(
    onEvent: (payload: WsInboundEvent) => void,
    onStatus: (status: WsConnectionStatus) => void,
  ) {
    this.eventListener = onEvent;
    this.statusListener = onStatus;
  }

  connect(baseUrl: string, chatId: string): void {
    const cleanBase = baseUrl.replace(/\/+$/, '');
    const cleanRoom = chatId.trim();
    if (!cleanBase || !cleanRoom) return;

    if (
      this.ws &&
      this.ws.readyState === WebSocket.OPEN &&
      this.baseUrl === cleanBase &&
      this.chatId === cleanRoom
    ) {
      return;
    }

    this.disconnect(false);
    this.baseUrl = cleanBase;
    this.chatId = cleanRoom;
    this.intentionallyClosed = false;
    this.openSocket();
  }

  private openSocket(): void {
    if (this.intentionallyClosed || !this.baseUrl || !this.chatId) return;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.statusListener(this.retryCount === 0 ? 'connecting' : 'reconnecting');

    try {
      const wsUrl = toWebSocketUrl(this.baseUrl);
      const socket = new WebSocket(wsUrl);
      this.ws = socket;

      socket.onopen = () => {
        if (this.ws !== socket) return;
        this.retryCount = 0;
        this.statusListener('connected');
        this.send('join', { chatId: this.chatId, role: 'Client', sender: 'Client' });
        if (this.keepaliveTimer) clearInterval(this.keepaliveTimer);
        this.keepaliveTimer = setInterval(() => {
          this.send('ping');
        }, 25000);
      };

      socket.onmessage = (event) => {
        if (this.ws !== socket) return;
        try {
          const parsed = JSON.parse(String(event.data)) as WsInboundEvent;
          if (!parsed || !parsed.event) return;
          const evRoom = (parsed.chatId ?? '').toLowerCase().trim();
          const curRoom = this.chatId.toLowerCase().trim();
          if (evRoom && evRoom !== curRoom && evRoom !== 'all') return;
          this.eventListener(parsed);
        } catch {}
      };

      socket.onclose = () => {
        if (this.ws !== socket) return;
        this.ws = null;
        if (this.intentionallyClosed) {
          this.statusListener('offline');
          return;
        }
        this.scheduleReconnect();
      };

      socket.onerror = () => {
        if (this.ws !== socket) return;
        // Let onclose drive exponential reconnect cleanly
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.intentionallyClosed) return;
    this.retryCount += 1;
    const baseDelay = Math.min(12000, 1000 * Math.pow(1.6, Math.min(this.retryCount, 5)));
    const jitter = Math.round(Math.random() * 450);
    this.statusListener('reconnecting');
    this.reconnectTimer = setTimeout(() => this.openSocket(), baseDelay + jitter);
  }

  send(event: string, data: Record<string, unknown> = {}): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    try {
      this.ws.send(
        JSON.stringify({
          event,
          chatId: this.chatId,
          role: 'Client',
          sender: 'Client',
          ...data,
        }),
      );
      return true;
    } catch {
      return false;
    }
  }

  disconnect(permanent = true): void {
    if (permanent) this.intentionallyClosed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.keepaliveTimer) {
      clearInterval(this.keepaliveTimer);
      this.keepaliveTimer = null;
    }
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      try {
        old.close();
      } catch {}
    }
    if (permanent) {
      this.statusListener('offline');
    }
  }
}
