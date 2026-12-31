import { describe, expect, it } from 'vitest';
import { pickSafeFallbackAction } from '../shared/src/index.js';
import { RoomManager } from '../server/src/RoomManager.js';
import { useGameStore } from '../client/src/store/gameStore.js';

describe('Room Lifecycle, Timer Cleanup & Zero Leaks', () => {
  it('creates, plays, finishes, rematches, and GC cleans 30 rooms with 0 activeTimers left and stable heap', () => {
    const manager = new RoomManager();
    const heapBeforeMB = process.memoryUsage().heapUsed / (1024 * 1024);

    for (let i = 0; i < 30; i++) {
      const room = manager.createRoom(`Host_${i}`, 45, null);
      room.joinSecondPlayer(`Guest_${i}`, null);
      expect(room.state).not.toBeNull();

      // Play a few turns
      for (let t = 0; t < 4; t++) {
        if (!room.state || room.state.phase === 'GAME_OVER') break;
        const action = pickSafeFallbackAction(room.state);
        room.handleAction(room.state.activeSeat, action);
      }

      // Resign & Rematch cycle
      if (room.state && room.state.phase !== 'GAME_OVER') {
        room.handleResign(0);
      }
      expect(room.state?.phase).toBe('GAME_OVER');
      room.handleRematch();
      expect(room.state?.phase).toBe('MAIN_ACTION');

      // Remove room and verify cleanup
      manager.removeRoom(room.roomId);
    }

    expect(manager.roomCount).toBe(0);
    expect(manager.activeTimers).toBe(0);
    const heapAfterMB = process.memoryUsage().heapUsed / (1024 * 1024);
    expect(heapAfterMB - heapBeforeMB).toBeLessThan(20);
  });

  it('client store disposeMatch() and resetStore() wipe active match, undo stack, and puzzle state cleanly', () => {
    const store = useGameStore.getState();
    store.startBotGame('easy');
    expect(useGameStore.getState().publicState).not.toBeNull();
    store.disposeMatch();
    expect(useGameStore.getState().publicState).toBeNull();
    expect(useGameStore.getState().localState).toBeNull();
    expect(useGameStore.getState().undoStack).toEqual([]);
    expect(useGameStore.getState().activePuzzleId).toBeNull();
    store.resetStore();
    expect(useGameStore.getState().screen).toBe('lobby');
  });
});
