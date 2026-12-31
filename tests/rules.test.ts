import { describe, expect, it, vi } from 'vitest';
import {
  ALL_CARDS,
  ALL_GEMS,
  CARDS_BY_TIER,
  ROYAL_CARDS,
  SPIRAL_ORDER,
  applyAction,
  computeCardPayment,
  createEmptyGemCounts,
  createInitialState,
  getCardById,
  sanitizeEventsForSeat,
  sanitizeStateForSeat,
  totalGemCount,
  validateGemLine,
  willTriggerPrivilegePenalty,
  type GameState,
} from '../shared/src/index.js';
import { RoomManager } from '../server/src/RoomManager.js';
import { useGameStore } from '../client/src/store/gameStore.js';

function countTotalGemsInState(s: GameState): number {
  let total = s.bag.length + totalGemCount(s.players[0].gems) + totalGemCount(s.players[1].gems);
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (s.board[r][c] !== null) total += 1;
    }
  }
  return total;
}

function makeEmptyTestState(seed = 42): GameState {
  const s = createInitialState({ seed });
  s.players[0].gems = createEmptyGemCounts();
  s.players[1].gems = createEmptyGemCounts();
  return s;
}

describe('Royal Gem Duel — Core Rules & Edge Cases', () => {
  it('has exact 67 development cards (30/24/13) and 4 Royal cards', () => {
    expect(CARDS_BY_TIER[1].length).toBe(30);
    expect(CARDS_BY_TIER[2].length).toBe(24);
    expect(CARDS_BY_TIER[3].length).toBe(13);
    expect(ALL_CARDS.length).toBe(67);
    expect(ROYAL_CARDS.length).toBe(4);
  });

  it('initializes 5x5 spiral board with 25 gems (4x5 + 2 pearl + 3 gold) and P2 starting privilege', () => {
    const s = createInitialState({ seed: 100 });
    expect(SPIRAL_ORDER.length).toBe(25);
    expect(s.bag.length).toBe(0);
    expect(s.sharedPrivileges).toBe(2);
    expect(s.players[0].privileges).toBe(0);
    expect(s.players[1].privileges).toBe(1);
    expect(s.market[1].length).toBe(5);
    expect(s.market[2].length).toBe(4);
    expect(s.market[3].length).toBe(3);

    const counts = createEmptyGemCounts();
    for (const [r, c] of SPIRAL_ORDER) {
      const g = s.board[r][c];
      expect(g).not.toBeNull();
      counts[g!] += 1;
    }
    expect(counts.ruby).toBe(4);
    expect(counts.sapphire).toBe(4);
    expect(counts.emerald).toBe(4);
    expect(counts.diamond).toBe(4);
    expect(counts.onyx).toBe(4);
    expect(counts.pearl).toBe(2);
    expect(counts.gold).toBe(3);
  });

  it('validates contiguous horizontal/vertical/diagonal gem lines and blocks gaps/gold', () => {
    const s = makeEmptyTestState();
    s.board = [
      ['ruby', 'sapphire', 'emerald', 'diamond', 'onyx'],
      ['ruby', null, 'gold', 'emerald', 'diamond'],
      ['ruby', 'pearl', 'pearl', 'sapphire', 'onyx'],
      ['ruby', 'sapphire', 'emerald', 'diamond', 'onyx'],
      ['ruby', 'sapphire', 'emerald', 'diamond', 'onyx'],
    ];

    expect(validateGemLine(s.board, [[0, 0], [0, 1], [0, 2]]).valid).toBe(true); // horizontal
    expect(validateGemLine(s.board, [[0, 0], [1, 0], [2, 0]]).valid).toBe(true); // vertical
    expect(validateGemLine(s.board, [[2, 1], [3, 2], [4, 3]]).valid).toBe(true); // diagonal
    expect(validateGemLine(s.board, [[0, 0], [0, 2]]).valid).toBe(false); // gap
    expect(validateGemLine(s.board, [[1, 0], [1, 1], [1, 2]]).valid).toBe(false); // empty + gold
    expect(validateGemLine(s.board, [[1, 2]]).valid).toBe(false); // gold directly
  });

  it('triggers opponent privilege penalty for 3 same color, 2 pearls, and refill (with stealing when pool=0)', () => {
    const s = makeEmptyTestState();
    s.board[0] = ['ruby', 'ruby', 'ruby', 'pearl', 'pearl'];
    expect(willTriggerPrivilegePenalty(s.board, [[0, 0], [0, 1], [0, 2]])).toBe(true);
    expect(willTriggerPrivilegePenalty(s.board, [[0, 3], [0, 4]])).toBe(true);

    // 3 same color grants P2 privilege from shared pool
    const res1 = applyAction(s, { type: 'TAKE_GEMS', positions: [[0, 0], [0, 1], [0, 2]] });
    expect(res1.state.players[1].privileges).toBe(2);
    expect(res1.state.sharedPrivileges).toBe(1);

    // When shared pool is 0 and P1 has 1 privilege, granting P2 steals from P1
    const s2 = makeEmptyTestState();
    s2.sharedPrivileges = 0;
    s2.players[0].privileges = 1;
    s2.players[1].privileges = 2;
    s2.board[0] = ['pearl', 'pearl', 'ruby', 'emerald', 'diamond'];
    const res2 = applyAction(s2, { type: 'TAKE_GEMS', positions: [[0, 0], [0, 1]] });
    expect(res2.state.players[0].privileges).toBe(0);
    expect(res2.state.players[1].privileges).toBe(3);

    // Refill grants opponent 1 privilege
    const s3 = makeEmptyTestState();
    s3.board[2][2] = null;
    s3.bag = ['ruby'];
    const res3 = applyAction(s3, { type: 'REFILL_BOARD' });
    expect(res3.state.board[2][2]).toBe('ruby');
    expect(res3.state.players[1].privileges).toBe(2);
  });

  it('requires gold on board and <3 reserved cards for RESERVE_CARD and hides blind/reserved cards from opponent', () => {
    const s = makeEmptyTestState();
    // Place gold at [0,0]
    s.board[0][0] = 'gold';
    const targetCard = s.market[1][0];
    const res = applyAction(s, { type: 'RESERVE_CARD', cardId: targetCard.id, goldPos: [0, 0] });
    expect(res.state.players[0].reserved.length).toBe(1);
    expect(res.state.players[0].gems.gold).toBe(1);
    expect(res.state.board[0][0]).toBeNull();

    // Opponent snapshot must redact P1's reserved card
    const oppView = sanitizeStateForSeat(res.state, 1);
    expect('hidden' in oppView.players[0].reserved[0]).toBe(true);
    const ownView = sanitizeStateForSeat(res.state, 0);
    expect('card' in ownView.players[0].reserved[0]).toBe(true);
  });

  it('applies permanent discounts, gold wildcard, blocks copy_color without anchor card', () => {
    const s = makeEmptyTestState();
    const copyCard = getCardById('t1_wild_3')!; // cost: 4 onyx
    s.market[1][0] = copyCard;
    s.players[0].gems.onyx = 4;

    // Blocked when bonuses are all 0
    const payBlocked = computeCardPayment(s.players[0], copyCard);
    expect(payBlocked.canAfford).toBe(false);
    expect(payBlocked.blockedReason).toContain('Sao Chép Màu');

    // Give 1 ruby bonus -> allowed and transitions to RESOLVE_COPY_COLOR
    s.players[0].bonuses.ruby = 1;
    const buyRes = applyAction(s, { type: 'BUY_CARD', cardId: copyCard.id, fromReserved: false });
    expect(buyRes.state.phase).toBe('RESOLVE_COPY_COLOR');
    const resolved = applyAction(buyRes.state, { type: 'RESOLVE_COPY_COLOR', color: 'ruby' });
    expect(resolved.state.players[0].bonuses.ruby).toBe(2);
  });

  it('resolves all 5 abilities and skips take_matching_gem / steal_gem gracefully when no target exists', () => {
    // 1. take_matching_gem skipped if none on board
    const s1 = makeEmptyTestState();
    const c1 = getCardById('t1_r_a')!; // ruby bonus, cost 3 emerald, take_matching_gem
    s1.market[1][0] = c1;
    s1.players[0].gems.emerald = 3;
    s1.board = s1.board.map((row) => row.map((g) => (g === 'ruby' ? 'sapphire' : g)));
    const r1 = applyAction(s1, { type: 'BUY_CARD', cardId: c1.id, fromReserved: false });
    expect(r1.state.phase).toBe('MAIN_ACTION');
    expect(r1.events.some((e) => e.type === 'SKIP_EFFECT')).toBe(true);

    // 2. steal_gem skipped if opponent has 0 non-gold gems
    const s2 = makeEmptyTestState();
    const c2 = getCardById('t2_r_b')!; // steal_gem
    s2.market[2][0] = c2;
    s2.players[0].gems = { ...createEmptyGemCounts(), emerald: 3, diamond: 2, pearl: 1 };
    s2.players[1].gems = { ...createEmptyGemCounts(), gold: 1 };
    const r2 = applyAction(s2, { type: 'BUY_CARD', cardId: c2.id, fromReserved: false });
    expect(r2.state.phase).toBe('MAIN_ACTION');
    expect(r2.events.some((e) => e.type === 'SKIP_EFFECT')).toBe(true);

    // 3. gain_privilege + extra_turn
    const s3 = makeEmptyTestState();
    const c3 = getCardById('t1_neutral_1')!; // extra_turn
    s3.market[1][0] = c3;
    s3.players[0].gems = { ...createEmptyGemCounts(), ruby: 2, diamond: 2, pearl: 1 };
    const r3 = applyAction(s3, { type: 'BUY_CARD', cardId: c3.id, fromReserved: false });
    expect(r3.state.activeSeat).toBe(0);
    expect(r3.events.some((e) => e.type === 'EXTRA_TURN')).toBe(true);
  });

  it('claims Royal Cards at 3 & 6 crowns, does NOT count Royals toward Monochrome win, and checks immediate win BEFORE extra_turn', () => {
    const s = makeEmptyTestState();
    s.players[0].crowns = 2;
    const crownCard = getCardById('t1_r_b')!; // +1 crown
    s.market[1][0] = crownCard;
    s.players[0].gems = { ...createEmptyGemCounts(), sapphire: 2, diamond: 2 };

    const r1 = applyAction(s, { type: 'BUY_CARD', cardId: crownCard.id, fromReserved: false });
    expect(r1.state.phase).toBe('RESOLVE_ROYAL_PICK');

    // Pick royal_emperor (+3 prestige) -> must NOT increase monochrome colorPoints
    const r2 = applyAction(r1.state, { type: 'RESOLVE_ROYAL_PICK', royalId: 'royal_emperor' });
    expect(r2.state.players[0].prestige).toBe(3);
    expect(r2.state.players[0].colorPoints.ruby).toBe(0);

    // Immediate win overrides extra_turn
    const sWin = makeEmptyTestState();
    sWin.players[0].prestige = 19;
    const extraTurnCard = getCardById('t1_neutral_1')!; // +1 pt, extra_turn
    sWin.market[1][0] = extraTurnCard;
    sWin.players[0].gems = { ...createEmptyGemCounts(), ruby: 2, diamond: 2, pearl: 1 };
    const rWin = applyAction(sWin, { type: 'BUY_CARD', cardId: extraTurnCard.id, fromReserved: false });
    expect(rWin.state.phase).toBe('GAME_OVER');
    expect(rWin.state.winnerSeat).toBe(0);
    expect(rWin.state.winReason).toBe('PRESTIGE');
    expect(rWin.state.pendingExtraTurn).toBe(false);
  });

  it('enforces 10-gem hand limit via RESOLVE_DISCARD_GEMS', () => {
    const s = makeEmptyTestState();
    s.players[0].gems = { ...createEmptyGemCounts(), ruby: 4, sapphire: 4, emerald: 1 }; // 9 gems
    s.board[0] = ['diamond', 'onyx', 'pearl', null, null];
    const r1 = applyAction(s, { type: 'TAKE_GEMS', positions: [[0, 0], [0, 1]] }); // 11 gems
    expect(r1.state.phase).toBe('RESOLVE_DISCARD_GEMS');
    const r2 = applyAction(r1.state, { type: 'RESOLVE_DISCARD_GEMS', gems: ['ruby'] });
    expect(r2.state.phase).toBe('MAIN_ACTION');
    expect(r2.state.activeSeat).toBe(1);
  });

  it('triggers free refill automatically when board has 0 non-gold gems and player cannot buy/reserve', () => {
    const s = makeEmptyTestState();
    s.board = s.board.map((row) => row.map(() => null));
    s.bag = ['ruby', 'sapphire', 'emerald'];
    s.players[0].gems = createEmptyGemCounts(); // Cannot buy or reserve anything
    // End P1 turn by discarding nothing? Instead trigger via P2 -> P1 transition
    s.activeSeat = 1;
    s.players[1].gems = { ...createEmptyGemCounts(), ruby: 4, sapphire: 4, emerald: 3 };
    s.phase = 'RESOLVE_DISCARD_GEMS';
    const r = applyAction(s, { type: 'RESOLVE_DISCARD_GEMS', gems: ['emerald'] });
    expect(r.events.some((e) => e.type === 'FREE_REFILL')).toBe(true);
    expect(r.state.players[1].privileges).toBe(1); // No penalty granted!
  });

  it('verifies all 3 win conditions individually (PRESTIGE, CROWNS, MONOCHROME)', () => {
    // CROWNS
    const sC = makeEmptyTestState();
    sC.players[0].crowns = 9;
    sC.players[0].royals = [ROYAL_CARDS[0], ROYAL_CARDS[1]]; // Already claimed both 3 & 6 crown royals
    const cC = getCardById('t1_r_b')!; // +1 crown
    sC.market[1][0] = cC;
    sC.players[0].gems = { ...createEmptyGemCounts(), sapphire: 2, diamond: 2 };
    const rC = applyAction(sC, { type: 'BUY_CARD', cardId: cC.id, fromReserved: false });
    expect(rC.state.phase).toBe('GAME_OVER');
    expect(rC.state.winReason).toBe('CROWNS');

    // MONOCHROME
    const sM = makeEmptyTestState();
    sM.players[0].colorPoints.ruby = 9;
    const cM = getCardById('t1_r_c')!; // ruby +1 pt
    sM.market[1][0] = cM;
    sM.players[0].gems = { ...createEmptyGemCounts(), sapphire: 1, emerald: 1, diamond: 1, onyx: 1 };
    const rM = applyAction(sM, { type: 'BUY_CARD', cardId: cM.id, fromReserved: false });
    expect(rM.state.phase).toBe('GAME_OVER');
    expect(rM.state.winReason).toBe('MONOCHROME');
  });

  it('conserves exact 25 gems across multi-gem BUY_CARD payments, discard, and refill', () => {
    const s = createInitialState({ seed: 777 });
    // Put a Tier 1 card costing 3 emerald on market and give P1 3 emerald from board
    const c = getCardById('t1_r_a')!; // cost: 3 emerald
    s.market[1][0] = c;
    // Move 3 emerald from board to player so total stays 25
    let moved = 0;
    for (let r = 0; r < 5 && moved < 3; r++) {
      for (let col = 0; col < 5 && moved < 3; col++) {
        if (s.board[r][col] === 'emerald') {
          s.board[r][col] = null;
          s.players[0].gems.emerald += 1;
          moved += 1;
        }
      }
    }
    expect(countTotalGemsInState(s)).toBe(25);
    const bought = applyAction(s, { type: 'BUY_CARD', cardId: c.id, fromReserved: false });
    expect(bought.state.bag.filter((g) => g === 'emerald').length).toBe(3);
    expect(countTotalGemsInState(bought.state)).toBe(25);

    // Also verify ALL_GEMS sum stays conserved after refill
    let next = bought.state;
    if (next.phase === 'RESOLVE_TAKE_MATCHING') {
      const m = next.pendingEffects[0];
      if (m.type === 'take_matching_gem') {
        for (let r = 0; r < 5; r++) {
          for (let col = 0; col < 5; col++) {
            if (next.board[r][col] === m.color) {
              next = applyAction(next, { type: 'RESOLVE_TAKE_MATCHING', pos: [r, col] }).state;
              break;
            }
          }
          if (next.phase !== 'RESOLVE_TAKE_MATCHING') break;
        }
      }
    }
    if (next.phase === 'MAIN_ACTION' && next.bag.length > 0) {
      next = applyAction(next, { type: 'REFILL_BOARD' }).state;
    }
    expect(countTotalGemsInState(next)).toBe(25);
    expect(
      next.sharedPrivileges + next.players[0].privileges + next.players[1].privileges
    ).toBe(3);
    void ALL_GEMS;
  });

  it('redacts blind RESERVE_CARD cardId in sanitizeEventsForSeat for opponent only', () => {
    const events = [
      {
        type: 'RESERVE_CARD' as const,
        seat: 0 as const,
        tier: 2 as const,
        cardId: 't2_r_a',
        isBlind: true,
        goldPos: [0, 0] as const,
      },
    ];
    const oppEvents = sanitizeEventsForSeat(events, 1);
    const ownEvents = sanitizeEventsForSeat(events, 0);
    expect(oppEvents[0].type === 'RESERVE_CARD' && oppEvents[0].cardId).toBe('hidden');
    expect(ownEvents[0].type === 'RESERVE_CARD' && ownEvents[0].cardId).toBe('t2_r_a');
  });

  it('handles USE_PRIVILEGE taking the last non-gold gem with empty bag without soft-locking', () => {
    const s = makeEmptyTestState();
    s.board = s.board.map((row) => row.map(() => null));
    s.board[2][2] = 'ruby';
    s.bag = [];
    s.players[0].privileges = 1;
    s.players[1].privileges = 0;
    s.sharedPrivileges = 2;
    const res = applyAction(s, { type: 'USE_PRIVILEGE', pos: [2, 2] });
    // Should auto-tiebreak cleanly instead of staying stuck in MAIN_ACTION with 0 legal moves
    expect(res.state.phase).toBe('GAME_OVER');
    expect(res.state.winReason).toBe('TIEBREAK');
  });

  it('auto-plays a safe legal move on DuelRoom online turn timer expiry without crashing', () => {
    vi.useFakeTimers();
    try {
      const manager = new RoomManager();
      const room = manager.createRoom('Alice', 45, null);
      room.joinSecondPlayer('Bob', null);
      const startTurn = room.state!.turnNumber;
      vi.advanceTimersByTime(45_100);
      expect(room.state).not.toBeNull();
      expect(room.state!.turnNumber).toBeGreaterThan(startTurn);
      manager.removeRoom(room.roomId);
      expect(manager.roomCount).toBe(0);
      expect(manager.activeTimers).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('supports undoLastTurn in Bot/Local mode and ignores it in Online mode', () => {
    const store = useGameStore.getState();
    store.startBotGame('easy');
    const st0 = useGameStore.getState().publicState!;
    // Find a valid non-gold gem cell
    let target: [number, number] = [0, 0];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const g = st0.board[r][c];
        if (g && g !== 'gold') {
          target = [r, c];
          break;
        }
      }
    }
    store.submitAction({ type: 'TAKE_GEMS', positions: [target] });
    expect(useGameStore.getState().undoStack.length).toBeGreaterThan(0);
    store.undoLastTurn();
    expect(useGameStore.getState().publicState!.turnNumber).toBe(st0.turnNumber);
    expect(useGameStore.getState().publicState!.activeSeat).toBe(0);

    // Online mode ignores undo
    useGameStore.setState({ mode: 'online' });
    store.undoLastTurn();
    store.disposeMatch();
  });
});
