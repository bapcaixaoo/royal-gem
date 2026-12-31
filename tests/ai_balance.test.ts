import { describe, expect, it } from 'vitest';
import {
  applyAction,
  chooseAiAction,
  createInitialState,
  nextRandom,
  type AiDifficulty,
  type WinReason,
} from '../shared/src/index.js';

function simulateMatch(seed: number, diff0: AiDifficulty, diff1: AiDifficulty) {
  let state = createInitialState({ seed });
  let rngState = (seed ^ 0x9e3779b9) >>> 0;
  const rng = () => {
    const r = nextRandom(rngState);
    rngState = r.nextState;
    return r.value;
  };

  let steps = 0;
  while (state.phase !== 'GAME_OVER' && steps < 260) {
    const diff = state.activeSeat === 0 ? diff0 : diff1;
    const action = chooseAiAction(state, diff, rng);
    const res = applyAction(state, action);
    state = res.state;
    steps += 1;
  }

  return {
    finished: state.phase === 'GAME_OVER',
    winnerSeat: state.winnerSeat,
    winReason: state.winReason,
    turns: state.turnNumber,
    steps,
    isDraw: state.isDraw,
  };
}

describe('Royal Gem Duel — AI Self-Play Balance (>= 120 matches)', () => {
  it('simulates 120 matches across Easy/Medium/Hard with 0 deadlocks, balanced P1/P2, and all 3 win reasons', () => {
    const winReasonCounts: Record<WinReason, number> = {
      PRESTIGE: 0,
      CROWNS: 0,
      MONOCHROME: 0,
      TIEBREAK: 0,
      RESIGN: 0,
    };

    // 40 Easy vs Medium
    let emMedWins = 0;
    for (let i = 0; i < 40; i++) {
      const m = simulateMatch(1000 + i, 'easy', 'medium');
      expect(m.finished).toBe(true);
      if (m.winnerSeat === 1) emMedWins += 1;
      if (m.winReason) winReasonCounts[m.winReason] += 1;
    }

    // 40 Medium vs Hard
    let mhHardWins = 0;
    for (let i = 0; i < 40; i++) {
      const m = simulateMatch(2000 + i, 'medium', 'hard');
      expect(m.finished).toBe(true);
      if (m.winnerSeat === 1) mhHardWins += 1;
      if (m.winReason) winReasonCounts[m.winReason] += 1;
    }

    // 40 Hard P1 vs Hard P2 (fairness check)
    let hhP1Wins = 0;
    let hhP2Wins = 0;
    let totalTurns = 0;
    for (let i = 0; i < 40; i++) {
      const m = simulateMatch(3000 + i, 'hard', 'hard');
      expect(m.finished).toBe(true);
      totalTurns += m.turns;
      if (m.winnerSeat === 0) hhP1Wins += 1;
      if (m.winnerSeat === 1) hhP2Wins += 1;
      if (m.winReason) winReasonCounts[m.winReason] += 1;
    }

    console.log('\n=== AI BALANCE SIMULATION (120 MATCHES) ===');
    console.log(`Easy vs Medium: Medium won ${emMedWins}/40 (${Math.round((emMedWins / 40) * 100)}%)`);
    console.log(`Medium vs Hard: Hard won ${mhHardWins}/40 (${Math.round((mhHardWins / 40) * 100)}%)`);
    console.log(`Hard P1 vs Hard P2: P1 ${hhP1Wins} - P2 ${hhP2Wins} (avg ${(totalTurns / 40).toFixed(1)} turns)`);
    console.log('Win reasons:', winReasonCounts);

    // Stronger bot should win comfortably over Easy
    expect(emMedWins).toBeGreaterThanOrEqual(20);
    // Hard vs Hard should be reasonably balanced (neither side > 80%)
    expect(hhP1Wins).toBeLessThanOrEqual(32);
    expect(hhP2Wins).toBeLessThanOrEqual(32);
    // All 3 primary win conditions should appear naturally
    expect(winReasonCounts.PRESTIGE).toBeGreaterThan(0);
    expect(winReasonCounts.CROWNS).toBeGreaterThan(0);
    expect(winReasonCounts.MONOCHROME).toBeGreaterThan(0);
  });
});
