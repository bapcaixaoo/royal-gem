import type { WebSocket } from 'ws';
import type { TurnTimerSeconds } from '@royal-gem/shared';
import { DuelRoom } from './DuelRoom.js';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const MAX_ROOMS = 50;

export class RoomManager {
  private rooms = new Map<string, DuelRoom>();
  private socketRoomMap = new Map<WebSocket, string>();

  public get roomCount(): number {
    return this.rooms.size;
  }

  public get activeTimers(): number {
    let total = 0;
    for (const room of this.rooms.values()) {
      total += room.activeTimerCount;
    }
    return total;
  }

  private generateCode(): string {
    for (let attempt = 0; attempt < 50; attempt++) {
      let code = '';
      for (let i = 0; i < 4; i++) {
        code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    throw new Error('Could not generate unique room code.');
  }

  public createRoom(
    hostName: string,
    timerSeconds: TurnTimerSeconds,
    socket: WebSocket | null
  ): DuelRoom {
    if (this.rooms.size >= MAX_ROOMS) {
      // Try removing one finished room first
      for (const [id, r] of this.rooms.entries()) {
        if (!r.state || r.state.phase === 'GAME_OVER' || r.getConnectedCount() === 0) {
          this.removeRoom(id);
          break;
        }
      }
    }
    if (this.rooms.size >= MAX_ROOMS) {
      throw new Error('Máy chủ đang đầy phòng (tối đa 50 phòng). Vui lòng thử lại sau ít phút.');
    }

    const roomId = this.generateCode();
    const room = new DuelRoom(roomId, hostName, timerSeconds, socket, (expiredId) => {
      this.removeRoom(expiredId);
    });
    this.rooms.set(roomId, room);
    if (socket) {
      this.socketRoomMap.set(socket, roomId);
    }
    return room;
  }

  public getRoom(roomId: string): DuelRoom | undefined {
    return this.rooms.get(roomId.trim().toUpperCase());
  }

  public getRoomBySocket(socket: WebSocket): DuelRoom | undefined {
    const id = this.socketRoomMap.get(socket);
    if (!id) return undefined;
    return this.rooms.get(id);
  }

  public bindSocket(socket: WebSocket, roomId: string): void {
    this.socketRoomMap.set(socket, roomId.trim().toUpperCase());
  }

  public detachSocket(socket: WebSocket): void {
    const id = this.socketRoomMap.get(socket);
    this.socketRoomMap.delete(socket);
    if (!id) return;
    const room = this.rooms.get(id);
    if (room) {
      room.handleDisconnect(socket);
    }
  }

  public removeRoom(roomId: string): void {
    const key = roomId.trim().toUpperCase();
    const room = this.rooms.get(key);
    if (!room) return;
    room.destroy();
    this.rooms.delete(key);
    for (const [sock, rId] of this.socketRoomMap.entries()) {
      if (rId === key) {
        this.socketRoomMap.delete(sock);
      }
    }
  }

  public destroyAll(): void {
    for (const room of this.rooms.values()) {
      room.destroy();
    }
    this.rooms.clear();
    this.socketRoomMap.clear();
  }
}
