import type { ClientMessage, ServerMessage } from '@royal-gem/shared';

const SESSION_KEY = 'rgd_online_session_v1';

export interface SavedSession {
  roomId: string;
  sessionToken: string;
  seat: number;
}

export function loadSavedSession(): SavedSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSession;
    if (parsed.roomId && parsed.sessionToken) return parsed;
  } catch {
    // ignore
  }
  return null;
}

export function saveSession(session: SavedSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_KEY);
    } else {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore
  }
}

export class WsClient {
  private ws: WebSocket | null = null;
  private onMessage: (msg: ServerMessage) => void;
  private onStatus: (status: 'idle' | 'waking' | 'connecting' | 'open' | 'closed') => void;
  private manualClose = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private attempt = 0;
  private lastSession: SavedSession | null = null;
  private cleanupListeners: (() => void) | null = null;

  constructor(
    onMessage: (msg: ServerMessage) => void,
    onStatus: (status: 'idle' | 'waking' | 'connecting' | 'open' | 'closed') => void
  ) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
  }

  private getWsUrl(): string {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  public async wakeServer(): Promise<boolean> {
    this.onStatus('waking');
    for (let i = 0; i < 6; i++) {
      try {
        const res = await fetch('/healthz', { cache: 'no-store' });
        if (res.ok) return true;
      } catch {
        // Render Free cold start retry
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
    return false;
  }

  public connect(initialMsg?: ClientMessage, autoSession?: SavedSession | null): void {
    if (typeof window === 'undefined') return;
    this.manualClose = false;
    if (autoSession !== undefined) this.lastSession = autoSession;

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      if (initialMsg && this.ws.readyState === WebSocket.OPEN) {
        this.send(initialMsg);
      }
      return;
    }

    this.onStatus('connecting');
    const ws = new WebSocket(this.getWsUrl());
    this.ws = ws;

    ws.onopen = () => {
      this.attempt = 0;
      this.onStatus('open');
      if (initialMsg) {
        this.send(initialMsg);
      } else if (this.lastSession) {
        this.send({
          type: 'RECONNECT',
          roomId: this.lastSession.roomId,
          sessionToken: this.lastSession.sessionToken,
        });
      }
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as ServerMessage;
        if (msg.type === 'ROOM_JOINED') {
          const s: SavedSession = {
            roomId: msg.roomId,
            sessionToken: msg.sessionToken,
            seat: msg.seat,
          };
          this.lastSession = s;
          saveSession(s);
        }
        this.onMessage(msg);
      } catch {
        // ignore bad payload
      }
    };

    ws.onclose = () => {
      if (this.ws === ws) this.ws = null;
      if (this.manualClose) {
        this.onStatus('idle');
        return;
      }
      this.onStatus('closed');
      this.scheduleReconnect();
    };

    ws.onerror = () => {
      // onclose handles reconnect
    };

    this.bindLifecycleListeners();
  }

  private bindLifecycleListeners(): void {
    if (this.cleanupListeners || typeof window === 'undefined') return;
    const handleResume = () => {
      if (document.hidden || this.manualClose) return;
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        const saved = this.lastSession ?? loadSavedSession();
        if (saved) {
          this.connect(undefined, saved);
        }
      }
    };
    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('pageshow', handleResume);
    window.addEventListener('online', handleResume);
    this.cleanupListeners = () => {
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('pageshow', handleResume);
      window.removeEventListener('online', handleResume);
    };
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer || this.manualClose) return;
    const saved = this.lastSession ?? loadSavedSession();
    if (!saved) return;
    const delay = Math.min(8000, 1000 * Math.pow(1.6, this.attempt++));
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.manualClose) {
        this.connect(undefined, saved);
      }
    }, delay);
  }

  public send(msg: ClientMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    try {
      this.ws.send(JSON.stringify(msg));
      return true;
    } catch {
      return false;
    }
  }

  public disconnect(clearSaved = false): void {
    this.manualClose = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.cleanupListeners) {
      this.cleanupListeners();
      this.cleanupListeners = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    if (clearSaved) {
      this.lastSession = null;
      saveSession(null);
    }
    this.onStatus('idle');
  }
}
