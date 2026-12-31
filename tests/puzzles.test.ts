import { describe, expect, it } from 'vitest';
import {
  TACTICAL_PUZZLES,
  applyAction,
  cloneState,
  totalGemCount,
  verifyPuzzleSolution,
  type GameState,
} from '../shared/src/index.js';

function countGems(s: GameState): number {
  let total = s.bag.length + totalGemCount(s.players[0].gems) + totalGemCount(s.players[1].gems);
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (s.board[r][c] !== null) total += 1;
    }
  }
  return total;
}

describe('Royal Gem Duel — Tactical Puzzles Verification', () => {
  it('has 7 valid puzzles conserving 25 gems and 3 privileges', () => {
    expect(TACTICAL_PUZZLES.length).toBe(7);
    for (const p of TACTICAL_PUZZLES) {
      expect(countGems(p.initialState), `Gem count mismatch in ${p.id}`).toBe(25);
      expect(
        p.initialState.sharedPrivileges +
          p.initialState.players[0].privileges +
          p.initialState.players[1].privileges,
        `Privilege count mismatch in ${p.id}`
      ).toBe(3);
    }
  });

  it('solves every puzzle cleanly through real rules.ts within maxPlayerTurns', () => {
    for (const p of TACTICAL_PUZZLES) {
      const result = verifyPuzzleSolution(p);
      expect(result.solved, `Puzzle failed: ${p.id} (phase=${result.state.phase}, winner=${result.state.winnerSeat}, turns=${result.playerTurns})`).toBe(true);
      expect(result.state.phase).toBe('GAME_OVER');
      expect(result.state.winnerSeat).toBe(0);
      expect(result.playerTurns).toBeLessThanOrEqual(p.maxPlayerTurns);
    }
  });

  it('rejects wrong decisions on key puzzles (no false wins)', () => {
    // Puzzle 2: Picking Emperor instead of Queen gives turn to opponent (no extra_turn)
    const p2 = TACTICAL_PUZZLES.find((p) => p.id === 'p2_queen_extra_turn')!;
    let s2 = cloneState(p2.initialState);
    s2 = applyAction(s2, { type: 'BUY_CARD', cardId: 't1_r_b', fromReserved: false }).state;
    s2 = applyAction(s2, { type: 'RESOLVE_ROYAL_PICK', royalId: 'royal_emperor' }).state;
    expect(s2.phase).not.toBe('GAME_OVER');
    expect(s2.activeSeat).toBe(1);

    // Puzzle 3: Assigning copy_color to sapphire instead of ruby fails Monochrome win
    const p3 = TACTICAL_PUZZLES.find((p) => p.id === 'p3_copy_monochrome')!;
    let s3 = cloneState(p3.initialState);
    s3 = applyAction(s3, { type: 'BUY_CARD', cardId: 't3_wild_2', fromReserved: false }).state;
    s3 = applyAction(s3, { type: 'RESOLVE_COPY_COLOR', color: 'sapphire' }).state;
    expect(s3.phase).not.toBe('GAME_OVER');
    expect(s3.players[0].colorPoints.sapphire).toBe(8);

    // Puzzle 6: Taking 2 pearls grants opponent a privilege (trap!) and forces discard
    const p6 = TACTICAL_PUZZLES.find((p) => p.id === 'p6_avoid_privilege_trap')!;
    let s6 = cloneState(p6.initialState);
    s6 = applyAction(s6, { type: 'TAKE_GEMS', positions: [[0, 0], [0, 1], [0, 2]] }).state;
    expect(s6.players[1].privileges).toBe(1);
    expect(s6.phase).toBe('RESOLVE_DISCARD_GEMS');
    s6 = applyAction(s6, { type: 'RESOLVE_DISCARD_GEMS', gems: ['pearl'] }).state;
    expect(s6.activeSeat).toBe(1);
  });
});
