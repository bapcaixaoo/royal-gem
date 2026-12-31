import crypto from 'node:crypto';
import type { WebSocket } from 'ws';
import {
  RuleError,
  applyAction,
  createInitialState,
  otherSeat,
  pickSafeFallbackAction,
  sanitizeEventsForSeat,
  sanitizeStateForSeat,
  type EmoteId,
  type GameAction,
  type GameEvent,
  type GameState,
  type SeatIndex,
  type ServerMessage,
  type TurnTimerSeconds,
} from '@royal-gem/shared';

interface SeatSlot {
  seat: SeatIndex;
  name: string;
  sessionToken: string;
  socket: WebSocket | null;
  connected: boolean;
  isAlive: boolean;
}

export class DuelRoom {
  public readonly roomId: string;
  public readonly timerSeconds: TurnTimerSeconds;
  public readonly createdAt: number;
  public lastActivityAt: number;
  public state: GameState | null = null;
  public destroyed = false;

  private seats: [SeatSlot | null, SeatSlot | null] = [null, null];
  private turnTimer: NodeJS.Timeout | null = null;
  private turnDeadlineMs: number | null = null;
  private ttlTimer: NodeJS.Timeout | null = null;
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private timers = new Set<NodeJS.Timeout>();
  private onExpire: (roomId: string) => void;
  private eventHistory: GameEvent[] = [];

  constructor(
    roomId: string,
    hostName: string,
    timerSeconds: TurnTimerSeconds,
    socket: WebSocket | null,
    onExpire: (roomId: string) => void
  ) {
    this.roomId = roomId;
    this.timerSeconds = timerSeconds;
    this.createdAt = Date.now();
    this.lastActivityAt = this.createdAt;
    this.onExpire = onExpire;

    const token = crypto.randomBytes(16).toString('hex');
    this.seats[0] = {
      seat: 0,
      name: this.sanitizeName(hostName, 'Người chơi 1'),
      sessionToken: token,
      socket,
      connected: socket !== null,
      isAlive: true,
    };
    if (socket) {
      this.attachSocketPong(socket, 0);
      this.startHeartbeatIfNeeded();
    }
    this.scheduleTtl(60_000); // Empty/waiting TTL 60s
  }

  public get activeTimerCount(): number {
    return this.timers.size;
  }

  public getSeatCount(): number {
    return (this.seats[0] ? 1 : 0) + (this.seats[1] ? 1 : 0);
  }

  public getConnectedCount(): number {
    return (this.seats[0]?.connected ? 1 : 0) + (this.seats[1]?.connected ? 1 : 0);
  }

  public getHostToken(): string {
    return this.seats[0]?.sessionToken ?? '';
  }

  public getSeatToken(seat: SeatIndex): string | null {
    return this.seats[seat]?.sessionToken ?? null;
  }

  public findSeatBySocket(socket: WebSocket): SeatIndex | null {
    if (this.seats[0]?.socket === socket) return 0;
    if (this.seats[1]?.socket === socket) return 1;
    return null;
  }

  private sanitizeName(raw: string | undefined, fallback: string): string {
    const clean = (raw ?? '').trim().slice(0, 20);
    return clean.length > 0 ? clean : fallback;
  }

  private registerTimeout(fn: () => void, ms: number): NodeJS.Timeout {
    const t = setTimeout(() => {
      this.timers.delete(t);
      if (!this.destroyed) fn();
    }, ms);
    t.unref?.();
    this.timers.add(t);
    return t;
  }

  private clearManagedTimer(t: NodeJS.Timeout | null): void {
    if (t) {
      clearTimeout(t);
      clearInterval(t);
      this.timers.delete(t);
    }
  }

  private scheduleTtl(ms: number): void {
    this.clearManagedTimer(this.ttlTimer);
    this.ttlTimer = this.registerTimeout(() => {
      this.onExpire(this.roomId);
    }, ms);
  }

  private attachSocketPong(socket: WebSocket, seat: SeatIndex): void {
    socket.on('pong', () => {
      const slot = this.seats[seat];
      if (slot && slot.socket === socket) {
        slot.isAlive = true;
      }
    });
  }

  private startHeartbeatIfNeeded(): void {
    if (this.heartbeatTimer || this.destroyed) return;
    const t = setInterval(() => {
      if (this.destroyed) {
        this.clearManagedTimer(t);
        return;
      }
      let anyOpen = false;
      for (const slot of this.seats) {
        if (!slot || !slot.socket) continue;
        if (!slot.isAlive) {
          this.handleDisconnect(slot.socket);
          continue;
        }
        if (slot.socket.readyState === 1) {
          anyOpen = true;
          slot.isAlive = false;
          try {
            slot.socket.ping();
          } catch {
            this.handleDisconnect(slot.socket);
          }
        }
      }
      if (!anyOpen) {
        this.clearManagedTimer(this.heartbeatTimer);
        this.heartbeatTimer = null;
      }
    }, 25_000);
    t.unref?.();
    this.timers.add(t);
    this.heartbeatTimer = t;
  }

  private send(socket: WebSocket | null, msg: ServerMessage): void {
    if (!socket || socket.readyState !== 1) return;
    try {
      socket.send(JSON.stringify(msg));
    } catch {
      // Ignore send errors on closing sockets
    }
  }

  private sendError(socket: WebSocket | null, code: string, message: string): void {
    this.send(socket, { type: 'ERROR', code, message });
  }

  private broadcastState(events: GameEvent[] = []): void {
    if (!this.state) return;
    const waiting = this.getSeatCount() < 2;
    for (const s of [0, 1] as SeatIndex[]) {
      const slot = this.seats[s];
      if (slot?.socket) {
        this.send(slot.socket, {
          type: 'STATE_SYNC',
          state: sanitizeStateForSeat(this.state, s),
          events: sanitizeEventsForSeat(events, s),
          waitingForOpponent: waiting,
          turnDeadlineMs: this.turnDeadlineMs,
        });
      }
    }
  }

  private restartTurnTimer(): void {
    this.clearManagedTimer(this.turnTimer);
    this.turnTimer = null;
    this.turnDeadlineMs = null;

    if (!this.state || this.state.phase === 'GAME_OVER' || this.timerSeconds <= 0) {
      return;
    }

    const ms = this.timerSeconds * 1000;
    this.turnDeadlineMs = Date.now() + ms;
    this.turnTimer = this.registerTimeout(() => {
      this.handleTurnTimeout();
    }, ms);
  }

  private handleTurnTimeout(): void {
    if (!this.state || this.state.phase === 'GAME_OVER') return;
    try {
      const timedOutSeat = this.state.activeSeat;
      const collectedEvents: GameEvent[] = [];

      // Keep resolving any sub-phases on the timed-out player's turn (up to 8 safety steps)
      for (let step = 0; step < 8; step++) {
        if (!this.state || this.state.phase === 'GAME_OVER') break;
        const fallback = pickSafeFallbackAction(this.state);
        const result = applyAction(this.state, fallback);
        this.state = result.state;
        collectedEvents.push(...result.events);
        if (this.state.activeSeat !== timedOutSeat || this.state.phase === 'MAIN_ACTION') {
          break;
        }
      }

      this.eventHistory.push(...collectedEvents);
      if (this.eventHistory.length > 40) {
        this.eventHistory.splice(0, this.eventHistory.length - 40);
      }
      this.lastActivityAt = Date.now();

      if (this.state.phase === 'GAME_OVER') {
        this.clearManagedTimer(this.turnTimer);
        this.turnTimer = null;
        this.turnDeadlineMs = null;
        this.scheduleTtl(5 * 60_000); // Finished TTL 5 min
      } else {
        this.restartTurnTimer();
        this.scheduleTtl(20 * 60_000);
      }
      this.broadcastState(collectedEvents);
    } catch {
      // Ignore rare timeout errors if state already ended
    }
  }

  public joinSecondPlayer(playerName: string, socket: WebSocket | null): { seat: SeatIndex; sessionToken: string } | null {
    if (this.seats[1] !== null || this.destroyed) return null;
    const token = crypto.randomBytes(16).toString('hex');
    this.seats[1] = {
      seat: 1,
      name: this.sanitizeName(playerName, 'Người chơi 2'),
      sessionToken: token,
      socket,
      connected: socket !== null,
      isAlive: true,
    };
    if (socket) {
      this.attachSocketPong(socket, 1);
      this.startHeartbeatIfNeeded();
    }

    this.state = createInitialState({
      seed: Math.floor(Math.random() * 1_000_000_000),
      playerNames: [this.seats[0]?.name ?? 'Người chơi 1', this.seats[1].name],
    });
    this.eventHistory = [];
    this.lastActivityAt = Date.now();
    this.restartTurnTimer();
    this.scheduleTtl(20 * 60_000); // Active stalled TTL 20 min

    // Send ROOM_JOINED directly to guest (no duplicate STATE_SYNC before ROOM_JOINED)
    if (socket) {
      this.send(socket, {
        type: 'ROOM_JOINED',
        roomId: this.roomId,
        seat: 1,
        sessionToken: token,
        timerSeconds: this.timerSeconds,
        waitingForOpponent: false,
        state: sanitizeStateForSeat(this.state, 1),
        turnDeadlineMs: this.turnDeadlineMs,
      });
    }

    // Notify host
    const host = this.seats[0];
    if (host?.socket) {
      this.send(host.socket, {
        type: 'OPPONENT_STATUS',
        connected: this.seats[1].connected,
      });
      this.send(host.socket, {
        type: 'STATE_SYNC',
        state: sanitizeStateForSeat(this.state, 0),
        events: [],
        waitingForOpponent: false,
        turnDeadlineMs: this.turnDeadlineMs,
      });
    }

    return { seat: 1, sessionToken: token };
  }

  public reconnect(sessionToken: string, socket: WebSocket): SeatIndex | null {
    for (const s of [0, 1] as SeatIndex[]) {
      const slot = this.seats[s];
      if (slot && slot.sessionToken === sessionToken) {
        if (slot.socket && slot.socket !== socket) {
          slot.socket.removeAllListeners();
          try {
            slot.socket.close();
          } catch {
            // ignore
          }
        }
        slot.socket = socket;
        slot.connected = true;
        slot.isAlive = true;
        this.attachSocketPong(socket, s);
        this.startHeartbeatIfNeeded();
        this.lastActivityAt = Date.now();

        this.send(socket, {
          type: 'ROOM_JOINED',
          roomId: this.roomId,
          seat: s,
          sessionToken: slot.sessionToken,
          timerSeconds: this.timerSeconds,
          waitingForOpponent: this.getSeatCount() < 2,
          state: this.state ? sanitizeStateForSeat(this.state, s) : null,
          turnDeadlineMs: this.turnDeadlineMs,
        });

        const oppSlot = this.seats[otherSeat(s)];
        if (oppSlot?.socket) {
          this.send(oppSlot.socket, { type: 'OPPONENT_STATUS', connected: true });
        }

        if (this.state && this.state.phase !== 'GAME_OVER') {
          this.scheduleTtl(20 * 60_000);
        }
        return s;
      }
    }
    return null;
  }

  public handleAction(seat: SeatIndex, action: GameAction): void {
    const slot = this.seats[seat];
    if (!this.state) {
      this.sendError(slot?.socket ?? null, 'NOT_STARTED', 'Phòng chưa đủ 2 người chơi.');
      return;
    }
    if (this.state.phase === 'GAME_OVER') {
      this.sendError(slot?.socket ?? null, 'GAME_OVER', 'Trận đấu đã kết thúc.');
      return;
    }
    if (this.state.activeSeat !== seat) {
      this.sendError(slot?.socket ?? null, 'NOT_YOUR_TURN', 'Chưa đến lượt của bạn.');
      return;
    }

    try {
      const result = applyAction(this.state, action);
      this.state = result.state;
      this.eventHistory.push(...result.events);
      if (this.eventHistory.length > 40) {
        this.eventHistory.splice(0, this.eventHistory.length - 40);
      }
      this.lastActivityAt = Date.now();

      if (this.state.phase === 'GAME_OVER') {
        this.clearManagedTimer(this.turnTimer);
        this.turnTimer = null;
        this.turnDeadlineMs = null;
        this.scheduleTtl(5 * 60_000);
      } else {
        this.restartTurnTimer();
        this.scheduleTtl(20 * 60_000);
      }
      this.broadcastState(result.events);
    } catch (err) {
      const code = err instanceof RuleError ? err.code : 'INVALID_ACTION';
      const msg = err instanceof Error ? err.message : 'Nước đi không hợp lệ.';
      this.sendError(slot?.socket ?? null, code, msg);
    }
  }

  public handleResign(seat: SeatIndex): void {
    if (!this.state || this.state.phase === 'GAME_OVER') return;
    const winner = otherSeat(seat);
    this.state = {
      ...this.state,
      phase: 'GAME_OVER',
      winnerSeat: winner,
      winReason: 'RESIGN',
      winReasons: ['RESIGN'],
      isDraw: false,
      pendingExtraTurn: false,
    };
    const ev: GameEvent = {
      type: 'GAME_OVER',
      winnerSeat: winner,
      winReason: 'RESIGN',
      winReasons: ['RESIGN'],
      isDraw: false,
    };
    this.clearManagedTimer(this.turnTimer);
    this.turnTimer = null;
    this.turnDeadlineMs = null;
    this.scheduleTtl(5 * 60_000);
    this.broadcastState([ev]);
  }

  public handleEmote(seat: SeatIndex, emoteId: EmoteId): void {
    this.lastActivityAt = Date.now();
    for (const slot of this.seats) {
      if (slot?.socket) {
        this.send(slot.socket, { type: 'EMOTE_EVENT', seat, emoteId });
      }
    }
  }

  public handleRematch(): void {
    if (!this.seats[0] || !this.seats[1]) return;
    // Swap seat order so P1 and P2 alternate going first
    const old0 = this.seats[0];
    const old1 = this.seats[1];
    old1.seat = 0;
    old0.seat = 1;
    this.seats = [old1, old0];

    this.state = createInitialState({
      seed: Math.floor(Math.random() * 1_000_000_000),
      playerNames: [this.seats[0]!.name, this.seats[1]!.name],
    });
    this.eventHistory = [];
    this.lastActivityAt = Date.now();
    this.restartTurnTimer();
    this.scheduleTtl(20 * 60_000);

    for (const s of [0, 1] as SeatIndex[]) {
      const slot = this.seats[s];
      if (slot?.socket) {
        this.send(slot.socket, {
          type: 'ROOM_JOINED',
          roomId: this.roomId,
          seat: s,
          sessionToken: slot.sessionToken,
          timerSeconds: this.timerSeconds,
          waitingForOpponent: false,
          state: sanitizeStateForSeat(this.state, s),
          turnDeadlineMs: this.turnDeadlineMs,
        });
      }
    }
  }

  public handleDisconnect(socket: WebSocket): void {
    const seat = this.findSeatBySocket(socket);
    if (seat === null) return;
    const slot = this.seats[seat];
    if (slot) {
      slot.socket = null;
      slot.connected = false;
      slot.isAlive = false;
    }
    try {
      socket.removeAllListeners();
      socket.close();
    } catch {
      // ignore
    }

    const oppSlot = this.seats[otherSeat(seat)];
    if (oppSlot?.socket) {
      this.send(oppSlot.socket, { type: 'OPPONENT_STATUS', connected: false });
    }

    if (this.getConnectedCount() === 0) {
      this.scheduleTtl(60_000);
    }
  }

  public cleanupMatch(): void {
    this.clearManagedTimer(this.turnTimer);
    this.turnTimer = null;
    this.turnDeadlineMs = null;
    this.state = null;
    this.eventHistory.length = 0;
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const t of this.timers) {
      clearTimeout(t);
      clearInterval(t);
    }
    this.timers.clear();
    this.turnTimer = null;
    this.ttlTimer = null;
    this.heartbeatTimer = null;
    this.turnDeadlineMs = null;

    for (const slot of this.seats) {
      if (slot?.socket) {
        try {
          slot.socket.removeAllListeners();
          slot.socket.close();
        } catch {
          // ignore
        }
        slot.socket = null;
      }
    }
    this.seats = [null, null];
    this.state = null;
    this.eventHistory.length = 0;
  }
}
