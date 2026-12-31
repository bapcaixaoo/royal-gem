import type { GameAction, GameEvent, PublicGameState, SeatIndex } from './types.js';

export type TurnTimerSeconds = 0 | 45 | 60;

export type EmoteId =
  | 'emote_face_happy'
  | 'emote_idea'
  | 'emote_exclamation'
  | 'emote_star'
  | 'emote_laugh'
  | 'emote_drops';

export type ClientMessage =
  | { type: 'CREATE_ROOM'; playerName: string; timerSeconds: TurnTimerSeconds }
  | { type: 'JOIN_ROOM'; roomId: string; playerName: string }
  | { type: 'RECONNECT'; roomId: string; sessionToken: string }
  | { type: 'ACTION'; action: GameAction }
  | { type: 'EMOTE'; emoteId: EmoteId }
  | { type: 'REMATCH' }
  | { type: 'RESIGN' }
  | { type: 'PING' };

export type ServerMessage =
  | {
      type: 'ROOM_JOINED';
      roomId: string;
      seat: SeatIndex;
      sessionToken: string;
      timerSeconds: TurnTimerSeconds;
      waitingForOpponent: boolean;
      state: PublicGameState | null;
      turnDeadlineMs: number | null;
    }
  | {
      type: 'STATE_SYNC';
      state: PublicGameState;
      events: GameEvent[];
      waitingForOpponent: boolean;
      turnDeadlineMs: number | null;
    }
  | {
      type: 'EMOTE_EVENT';
      seat: SeatIndex;
      emoteId: EmoteId;
    }
  | {
      type: 'OPPONENT_STATUS';
      connected: boolean;
    }
  | {
      type: 'ERROR';
      code: string;
      message: string;
    }
  | {
      type: 'PONG';
    };
