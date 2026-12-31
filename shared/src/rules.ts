import {
  cloneBoard,
  countNonGoldGems,
  createEmptyBoard,
  createInitialBag,
  enumerateAllGemLines,
  fillBoardSpiral,
  findGemsOfType,
  hasEmptyCell,
  isInBounds,
  shuffleWithState,
  validateGemLine,
  willTriggerPrivilegePenalty,
} from './board.js';
import { CARDS_BY_TIER, ROYAL_CARDS } from './cards.js';
import {
  ALL_GEMS,
  NON_GOLD_GEMS,
  REGULAR_GEMS,
  RuleError,
  type ActionResult,
  type CardDef,
  type CardPayment,
  type CardTier,
  type GameAction,
  type GameEvent,
  type GameState,
  type GemCounts,
  type GemType,
  type GridPos,
  type NonGoldGem,
  type PlayerMatchStats,
  type PlayerState,
  type PublicGameState,
  type PublicPlayerState,
  type RegularGem,
  type SeatIndex,
  type ThreatSummary,
  type WinReason,
} from './types.js';

export const MAX_HAND_GEMS = 10;
export const MAX_RESERVED = 3;
export const TOTAL_PRIVILEGES = 3;
export const WIN_PRESTIGE = 20;
export const WIN_CROWNS = 10;
export const WIN_MONOCHROME = 10;
export const MARKET_SIZE: Readonly<Record<CardTier, number>> = { 1: 5, 2: 4, 3: 3 };

export function createEmptyMatchStats(): PlayerMatchStats {
  return {
    cardsBought: 0,
    privilegesUsed: 0,
    gemsTaken: 0,
    steals: 0,
    extraTurns: 0,
    royalsClaimed: 0,
    refills: 0,
  };
}

export function createEmptyGemCounts(): GemCounts {
  return {
    ruby: 0,
    sapphire: 0,
    emerald: 0,
    diamond: 0,
    onyx: 0,
    pearl: 0,
    gold: 0,
  };
}

export function totalGemCount(gems: GemCounts): number {
  let sum = 0;
  for (const g of ALL_GEMS) {
    sum += gems[g];
  }
  return sum;
}

export function otherSeat(seat: SeatIndex): SeatIndex {
  return seat === 0 ? 1 : 0;
}

export function getOwnedRegularColors(player: PlayerState): RegularGem[] {
  return REGULAR_GEMS.filter((c) => player.bonuses[c] > 0);
}

export function getMaxMonochrome(player: { colorPoints: Record<RegularGem, number> }): {
  value: number;
  color: RegularGem | null;
} {
  let best = 0;
  let bestColor: RegularGem | null = null;
  for (const c of REGULAR_GEMS) {
    const val = player.colorPoints[c];
    if (val > best) {
      best = val;
      bestColor = c;
    }
  }
  return { value: best, color: bestColor };
}

export function getPlayerThreats(player: {
  prestige: number;
  crowns: number;
  colorPoints: Record<RegularGem, number>;
}): ThreatSummary {
  const { value: maxMonochrome, color: monochromeColor } = getMaxMonochrome(player);
  const prestige = player.prestige >= 16;
  const crowns = player.crowns >= 8;
  const monochrome = maxMonochrome >= 8;
  return {
    prestige,
    crowns,
    monochrome,
    monochromeColor,
    maxMonochrome,
    hasAny: prestige || crowns || monochrome,
  };
}

export function cloneState(state: GameState): GameState {
  return {
    ...state,
    board: cloneBoard(state.board),
    bag: state.bag.slice(),
    decks: {
      1: state.decks[1].slice(),
      2: state.decks[2].slice(),
      3: state.decks[3].slice(),
    },
    market: {
      1: state.market[1].slice(),
      2: state.market[2].slice(),
      3: state.market[3].slice(),
    },
    royals: state.royals.slice(),
    players: [
      {
        ...state.players[0],
        gems: { ...state.players[0].gems },
        bonuses: { ...state.players[0].bonuses },
        colorPoints: { ...state.players[0].colorPoints },
        cards: state.players[0].cards.slice(),
        reserved: state.players[0].reserved.slice(),
        royals: state.players[0].royals.slice(),
      },
      {
        ...state.players[1],
        gems: { ...state.players[1].gems },
        bonuses: { ...state.players[1].bonuses },
        colorPoints: { ...state.players[1].colorPoints },
        cards: state.players[1].cards.slice(),
        reserved: state.players[1].reserved.slice(),
        royals: state.players[1].royals.slice(),
      },
    ],
    pendingEffects: state.pendingEffects.map((e) => ({ ...e })),
    winReasons: state.winReasons.slice(),
    lastRefillPositions: state.lastRefillPositions.slice(),
    lastActionCells: state.lastActionCells.slice(),
    newlyRevealedCardIds: state.newlyRevealedCardIds.slice(),
    matchStats: [{ ...state.matchStats[0] }, { ...state.matchStats[1] }],
    threatNotified: [state.threatNotified[0].slice(), state.threatNotified[1].slice()],
  };
}

function createPlayer(seat: SeatIndex, name: string, privileges: number): PlayerState {
  return {
    seat,
    name,
    gems: createEmptyGemCounts(),
    bonuses: { ruby: 0, sapphire: 0, emerald: 0, diamond: 0, onyx: 0 },
    colorPoints: { ruby: 0, sapphire: 0, emerald: 0, diamond: 0, onyx: 0 },
    cards: [],
    reserved: [],
    royals: [],
    privileges,
    prestige: 0,
    crowns: 0,
  };
}

export function createInitialState(options?: {
  seed?: number;
  playerNames?: [string, string];
}): GameState {
  const seed = (options?.seed ?? Date.now()) >>> 0;
  let rngState = seed || 1;

  const s1 = shuffleWithState(CARDS_BY_TIER[1], rngState);
  rngState = s1.nextState;
  const s2 = shuffleWithState(CARDS_BY_TIER[2], rngState);
  rngState = s2.nextState;
  const s3 = shuffleWithState(CARDS_BY_TIER[3], rngState);
  rngState = s3.nextState;

  const initialFill = fillBoardSpiral(createEmptyBoard(), createInitialBag(), rngState);
  rngState = initialFill.nextState;

  const names: [string, string] = options?.playerNames ?? ['Người chơi 1', 'Người chơi 2'];

  return {
    seed,
    rngState,
    turnNumber: 1,
    activeSeat: 0,
    phase: 'MAIN_ACTION',
    board: initialFill.board,
    bag: initialFill.bag,
    decks: {
      1: s1.result.slice(MARKET_SIZE[1]),
      2: s2.result.slice(MARKET_SIZE[2]),
      3: s3.result.slice(MARKET_SIZE[3]),
    },
    market: {
      1: s1.result.slice(0, MARKET_SIZE[1]),
      2: s2.result.slice(0, MARKET_SIZE[2]),
      3: s3.result.slice(0, MARKET_SIZE[3]),
    },
    royals: ROYAL_CARDS.slice(),
    sharedPrivileges: 2,
    players: [createPlayer(0, names[0], 0), createPlayer(1, names[1], 1)],
    pendingEffects: [],
    pendingRoyalPicks: 0,
    pendingExtraTurn: false,
    winnerSeat: null,
    winReason: null,
    winReasons: [],
    isDraw: false,
    lastRefillPositions: [],
    lastActionCells: [],
    newlyRevealedCardIds: [],
    matchStats: [createEmptyMatchStats(), createEmptyMatchStats()],
    freeRefillCount: 0,
    moveCount: 0,
    threatNotified: [[], []],
  };
}

export function computeCardPayment(
  player: Pick<PlayerState, 'gems' | 'bonuses'>,
  card: CardDef
): CardPayment {
  const pay = createEmptyGemCounts();
  const missing = createEmptyGemCounts();
  let goldNeeded = 0;

  // copy_color cards require at least 1 existing regular color card as anchor
  if (card.abilities.includes('copy_color') || card.bonus === 'copy_color') {
    const hasAnchor = REGULAR_GEMS.some((c) => player.bonuses[c] > 0);
    if (!hasAnchor) {
      for (const g of NON_GOLD_GEMS) {
        const discount = g === 'pearl' ? 0 : player.bonuses[g];
        const net = Math.max(0, card.cost[g] - discount);
        const used = Math.min(player.gems[g], net);
        pay[g] = used;
        const short = net - used;
        if (short > 0) missing[g] = short;
      }
      const totalMissing = NON_GOLD_GEMS.reduce((s, g) => s + missing[g], 0);
      return {
        canAfford: false,
        blockedReason: 'Cần sở hữu ít nhất 1 thẻ màu gốc trước khi mua thẻ Sao Chép Màu.',
        pay,
        missing,
        goldUsed: 0,
        totalMissing,
      };
    }
  }

  for (const g of NON_GOLD_GEMS) {
    const discount = g === 'pearl' ? 0 : player.bonuses[g];
    const net = Math.max(0, card.cost[g] - discount);
    const used = Math.min(player.gems[g], net);
    pay[g] = used;
    const short = net - used;
    if (short > 0) {
      missing[g] = short;
      goldNeeded += short;
    }
  }

  const goldUsed = Math.min(player.gems.gold, goldNeeded);
  pay.gold = goldUsed;
  const canAfford = player.gems.gold >= goldNeeded;
  const totalMissing = Math.max(0, goldNeeded - player.gems.gold);

  return {
    canAfford,
    blockedReason: canAfford ? null : `Thiếu ${totalMissing} ngọc để mua thẻ này.`,
    pay,
    missing,
    goldUsed,
    totalMissing,
  };
}

export function grantPrivilege(state: GameState, recipientSeat: SeatIndex, events: GameEvent[]): void {
  const recipient = state.players[recipientSeat];
  const oppSeat = otherSeat(recipientSeat);
  const opponent = state.players[oppSeat];

  if (state.sharedPrivileges > 0) {
    state.sharedPrivileges -= 1;
    recipient.privileges += 1;
    events.push({ type: 'GRANT_PRIVILEGE', recipient: recipientSeat, stolenFrom: null });
  } else if (opponent.privileges > 0) {
    opponent.privileges -= 1;
    recipient.privileges += 1;
    events.push({ type: 'GRANT_PRIVILEGE', recipient: recipientSeat, stolenFrom: oppSeat });
  }
  // If recipient already has all 3 privileges, no-op.
}

function getTargetRoyalCount(crowns: number): number {
  if (crowns >= 6) return 2;
  if (crowns >= 3) return 1;
  return 0;
}

function checkWinConditions(player: PlayerState): WinReason[] {
  const reasons: WinReason[] = [];
  if (player.prestige >= WIN_PRESTIGE) reasons.push('PRESTIGE');
  if (player.crowns >= WIN_CROWNS) reasons.push('CROWNS');
  if (getMaxMonochrome(player).value >= WIN_MONOCHROME) reasons.push('MONOCHROME');
  return reasons;
}

function emitThreatAlerts(state: GameState, seat: SeatIndex, events: GameEvent[]): void {
  const player = state.players[seat];
  const threats = getPlayerThreats(player);
  const seen = state.threatNotified[seat];
  if (threats.prestige && !seen.includes('PRESTIGE')) {
    seen.push('PRESTIGE');
    events.push({ type: 'THREAT_ALERT', seat, kind: 'PRESTIGE', value: player.prestige });
  }
  if (threats.crowns && !seen.includes('CROWNS')) {
    seen.push('CROWNS');
    events.push({ type: 'THREAT_ALERT', seat, kind: 'CROWNS', value: player.crowns });
  }
  if (threats.monochrome && threats.monochromeColor && !seen.includes('MONOCHROME')) {
    seen.push('MONOCHROME');
    events.push({
      type: 'THREAT_ALERT',
      seat,
      kind: 'MONOCHROME',
      value: threats.maxMonochrome,
      color: threats.monochromeColor,
    });
  }
}

function resolveTieBreak(state: GameState, events: GameEvent[]): void {
  const p0 = state.players[0];
  const p1 = state.players[1];
  let winner: SeatIndex | null = null;
  let isDraw = false;

  if (p0.prestige !== p1.prestige) {
    winner = p0.prestige > p1.prestige ? 0 : 1;
  } else if (p0.crowns !== p1.crowns) {
    winner = p0.crowns > p1.crowns ? 0 : 1;
  } else if (p0.cards.length !== p1.cards.length) {
    winner = p0.cards.length < p1.cards.length ? 0 : 1;
  } else {
    isDraw = true;
  }

  state.phase = 'GAME_OVER';
  state.winnerSeat = winner;
  state.winReason = 'TIEBREAK';
  state.winReasons = ['TIEBREAK'];
  state.isDraw = isDraw;
  events.push({
    type: 'GAME_OVER',
    winnerSeat: winner,
    winReason: 'TIEBREAK',
    winReasons: ['TIEBREAK'],
    isDraw,
  });
}

function canPlayerBuyAnyCard(state: GameState, seat: SeatIndex): boolean {
  const player = state.players[seat];
  for (const tier of [1, 2, 3] as CardTier[]) {
    for (const card of state.market[tier]) {
      if (computeCardPayment(player, card).canAfford) return true;
    }
  }
  for (const res of player.reserved) {
    if (computeCardPayment(player, res.card).canAfford) return true;
  }
  return false;
}

function canPlayerReserveAnyCard(state: GameState, seat: SeatIndex): boolean {
  const player = state.players[seat];
  if (player.reserved.length >= MAX_RESERVED) return false;
  if (findGemsOfType(state.board, 'gold').length === 0) return false;
  for (const tier of [1, 2, 3] as CardTier[]) {
    if (state.market[tier].length > 0 || state.decks[tier].length > 0) return true;
  }
  return false;
}

function hasAnyMainAction(state: GameState, seat: SeatIndex): boolean {
  if (countNonGoldGems(state.board) > 0) return true;
  if (canPlayerBuyAnyCard(state, seat)) return true;
  if (canPlayerReserveAnyCard(state, seat)) return true;
  return false;
}

function runStartOfTurnLockCheck(state: GameState, events: GameEvent[]): void {
  if (state.phase === 'GAME_OVER') return;

  const seat = state.activeSeat;
  const opp = otherSeat(seat);

  // If no cards exist anywhere on market/decks/reserved, tiebreak immediately
  const totalRemainingCards =
    state.market[1].length +
    state.market[2].length +
    state.market[3].length +
    state.decks[1].length +
    state.decks[2].length +
    state.decks[3].length +
    state.players[0].reserved.length +
    state.players[1].reserved.length;
  if (totalRemainingCards === 0) {
    resolveTieBreak(state, events);
    return;
  }

  if (countNonGoldGems(state.board) === 0 && !canPlayerBuyAnyCard(state, seat) && !canPlayerReserveAnyCard(state, seat)) {
    if (state.bag.length > 0 && hasEmptyCell(state.board)) {
      // Automatic FREE refill (no privilege granted to opponent)
      const refill = fillBoardSpiral(state.board, state.bag, state.rngState);
      state.board = refill.board;
      state.bag = refill.bag;
      state.rngState = refill.nextState;
      state.lastRefillPositions = refill.filledPositions;
      state.freeRefillCount += 1;
      events.push({ type: 'FREE_REFILL', seat, filledPositions: refill.filledPositions });
      if (!hasAnyMainAction(state, seat)) {
        if (hasAnyMainAction(state, opp)) {
          state.activeSeat = opp;
          state.turnNumber += 1;
        } else {
          resolveTieBreak(state, events);
          return;
        }
      }
    } else if (!hasAnyMainAction(state, opp)) {
      // Global deadlock: both players cannot act and bag cannot refill
      resolveTieBreak(state, events);
      return;
    } else {
      // Active player has no legal move; pass turn to opponent
      state.activeSeat = opp;
      state.turnNumber += 1;
    }
  }
}

function finishTurn(state: GameState, events: GameEvent[]): void {
  if (state.pendingExtraTurn) {
    state.pendingExtraTurn = false;
    state.phase = 'MAIN_ACTION';
    state.turnNumber += 1;
    state.matchStats[state.activeSeat].extraTurns += 1;
    events.push({ type: 'EXTRA_TURN', seat: state.activeSeat });
    runStartOfTurnLockCheck(state, events);
    return;
  }
  state.activeSeat = otherSeat(state.activeSeat);
  state.phase = 'MAIN_ACTION';
  state.turnNumber += 1;
  runStartOfTurnLockCheck(state, events);
}

function advanceResolution(state: GameState, events: GameEvent[]): void {
  const seat = state.activeSeat;
  const player = state.players[seat];
  const opp = state.players[otherSeat(seat)];

  // 1. Resolve queued card/royal effects
  while (state.pendingEffects.length > 0) {
    const next = state.pendingEffects[0];
    if (next.type === 'copy_color') {
      const owned = getOwnedRegularColors(player);
      if (owned.length === 0) {
        state.pendingEffects.shift();
        continue;
      }
      state.phase = 'RESOLVE_COPY_COLOR';
      return;
    }
    if (next.type === 'take_matching_gem') {
      const matches = findGemsOfType(state.board, next.color);
      if (matches.length === 0) {
        state.pendingEffects.shift();
        events.push({ type: 'SKIP_EFFECT', seat, effect: 'take_matching_gem' });
        continue;
      }
      state.phase = 'RESOLVE_TAKE_MATCHING';
      return;
    }
    if (next.type === 'steal_gem') {
      const stealable = NON_GOLD_GEMS.filter((g) => opp.gems[g] > 0);
      if (stealable.length === 0) {
        state.pendingEffects.shift();
        events.push({ type: 'SKIP_EFFECT', seat, effect: 'steal_gem' });
        continue;
      }
      state.phase = 'RESOLVE_STEAL_GEM';
      return;
    }
  }

  // 2. Check Royal Card milestones (3 and 6 crowns)
  const targetRoyals = getTargetRoyalCount(player.crowns);
  const availablePicks = Math.min(Math.max(0, targetRoyals - player.royals.length), state.royals.length);
  if (state.pendingRoyalPicks === 0 && availablePicks > 0) {
    state.pendingRoyalPicks = availablePicks;
  }
  if (state.pendingRoyalPicks > 0 && state.royals.length > 0) {
    state.phase = 'RESOLVE_ROYAL_PICK';
    return;
  }
  state.pendingRoyalPicks = 0;

  // 3. Emit Threat Alerts if newly crossing thresholds
  emitThreatAlerts(state, seat, events);

  // 4. Check immediate WIN conditions (priority BEFORE discard & BEFORE extra_turn)
  const winReasons = checkWinConditions(player);
  if (winReasons.length > 0) {
    state.phase = 'GAME_OVER';
    state.winnerSeat = seat;
    state.winReason = winReasons[0];
    state.winReasons = winReasons;
    state.isDraw = false;
    state.pendingExtraTurn = false;
    events.push({
      type: 'GAME_OVER',
      winnerSeat: seat,
      winReason: winReasons[0],
      winReasons,
      isDraw: false,
    });
    return;
  }

  // 5. Enforce 10-gem hand cap
  if (totalGemCount(player.gems) > MAX_HAND_GEMS) {
    state.phase = 'RESOLVE_DISCARD_GEMS';
    return;
  }

  // 6. Finish turn (or take extra turn)
  finishTurn(state, events);
}

function replenishMarketSlot(state: GameState, tier: CardTier, index: number): void {
  const deck = state.decks[tier];
  if (deck.length > 0) {
    const nextCard = deck.shift()!;
    state.market[tier][index] = nextCard;
    state.newlyRevealedCardIds.push(nextCard.id);
  } else {
    state.market[tier].splice(index, 1);
  }
}

export function applyAction(inputState: GameState, action: GameAction): ActionResult {
  if (inputState.phase === 'GAME_OVER') {
    throw new RuleError('GAME_OVER', 'Trận đấu đã kết thúc.');
  }

  const state = cloneState(inputState);
  const events: GameEvent[] = [];
  const seat = state.activeSeat;
  const player = state.players[seat];
  const oppSeat = otherSeat(seat);
  const opp = state.players[oppSeat];
  state.lastRefillPositions = [];
  state.lastActionCells = [];
  state.newlyRevealedCardIds = [];
  state.moveCount += 1;

  switch (action.type) {
    case 'USE_PRIVILEGE': {
      if (state.phase !== 'MAIN_ACTION') {
        throw new RuleError('WRONG_PHASE', 'Chỉ được dùng Cuộn Đặc Quyền trước hành động chính.');
      }
      if (player.privileges < 1) {
        throw new RuleError('NO_PRIVILEGE', 'Bạn không có Cuộn Đặc Quyền.');
      }
      if (!isInBounds(action.pos)) {
        throw new RuleError('INVALID_POS', 'Ô ngọc không hợp lệ.');
      }
      const gem = state.board[action.pos[0]][action.pos[1]];
      if (gem === null || gem === 'gold') {
        throw new RuleError('INVALID_GEM', 'Chỉ có thể dùng Cuộn lấy ngọc thường hoặc Ngọc Trai (không phải Vàng).');
      }
      player.privileges -= 1;
      state.sharedPrivileges += 1;
      state.board[action.pos[0]][action.pos[1]] = null;
      player.gems[gem] += 1;
      state.lastActionCells = [action.pos];
      state.matchStats[seat].privilegesUsed += 1;
      state.matchStats[seat].gemsTaken += 1;
      events.push({ type: 'USE_PRIVILEGE', seat, pos: action.pos, gem });
      if (
        countNonGoldGems(state.board) === 0 &&
        !canPlayerBuyAnyCard(state, seat) &&
        !canPlayerReserveAnyCard(state, seat) &&
        state.bag.length === 0
      ) {
        runStartOfTurnLockCheck(state, events);
      }
      return { state, events };
    }

    case 'REFILL_BOARD': {
      if (state.phase !== 'MAIN_ACTION') {
        throw new RuleError('WRONG_PHASE', 'Chỉ được nạp lại bảng trước hành động chính.');
      }
      if (state.bag.length === 0) {
        throw new RuleError('EMPTY_BAG', 'Túi ngọc đã cạn.');
      }
      if (!hasEmptyCell(state.board)) {
        throw new RuleError('BOARD_FULL', 'Bảng ngọc đang đầy.');
      }
      const refill = fillBoardSpiral(state.board, state.bag, state.rngState);
      state.board = refill.board;
      state.bag = refill.bag;
      state.rngState = refill.nextState;
      state.lastRefillPositions = refill.filledPositions;
      state.matchStats[seat].refills += 1;
      events.push({ type: 'REFILL_BOARD', seat, filledPositions: refill.filledPositions, penalty: true });
      grantPrivilege(state, oppSeat, events);
      return { state, events };
    }

    case 'TAKE_GEMS': {
      if (state.phase !== 'MAIN_ACTION') {
        throw new RuleError('WRONG_PHASE', 'Không thể lấy ngọc ở pha hiện tại.');
      }
      const check = validateGemLine(state.board, action.positions);
      if (!check.valid) {
        throw new RuleError('INVALID_LINE', check.reason ?? 'Chọn ngọc không hợp lệ.');
      }
      const penalty = willTriggerPrivilegePenalty(state.board, action.positions);
      const taken: GemType[] = [];
      for (const [r, c] of action.positions) {
        const g = state.board[r][c]!;
        state.board[r][c] = null;
        player.gems[g] += 1;
        taken.push(g);
      }
      state.lastActionCells = action.positions.slice();
      state.matchStats[seat].gemsTaken += taken.length;
      events.push({ type: 'TAKE_GEMS', seat, positions: action.positions, gems: taken, penalty });
      if (penalty) {
        grantPrivilege(state, oppSeat, events);
      }
      advanceResolution(state, events);
      return { state, events };
    }

    case 'RESERVE_CARD': {
      if (state.phase !== 'MAIN_ACTION') {
        throw new RuleError('WRONG_PHASE', 'Không thể giữ bài ở pha hiện tại.');
      }
      if (player.reserved.length >= MAX_RESERVED) {
        throw new RuleError('MAX_RESERVED', 'Bạn chỉ được giữ tối đa 3 thẻ bài.');
      }
      if (!isInBounds(action.goldPos) || state.board[action.goldPos[0]][action.goldPos[1]] !== 'gold') {
        throw new RuleError('NO_GOLD', 'Cần chọn đúng 1 viên Vàng trên bảng để giữ bài.');
      }

      let reservedCard: CardDef | null = null;
      let isBlind = false;
      if (action.cardId) {
        for (const tier of [1, 2, 3] as CardTier[]) {
          const idx = state.market[tier].findIndex((c) => c.id === action.cardId);
          if (idx !== -1) {
            reservedCard = state.market[tier][idx];
            replenishMarketSlot(state, tier, idx);
            break;
          }
        }
        if (!reservedCard) {
          throw new RuleError('CARD_NOT_FOUND', 'Không tìm thấy thẻ trên bàn.');
        }
      } else if (action.deckTier) {
        const deck = state.decks[action.deckTier];
        if (deck.length === 0) {
          throw new RuleError('EMPTY_DECK', 'Chồng bài cấp này đã hết.');
        }
        reservedCard = deck.shift()!;
        isBlind = true;
      } else {
        throw new RuleError('INVALID_RESERVE', 'Thiếu thẻ cần giữ.');
      }

      state.board[action.goldPos[0]][action.goldPos[1]] = null;
      player.gems.gold += 1;
      player.reserved.push({ card: reservedCard, isBlind });
      state.lastActionCells = [action.goldPos];
      events.push({
        type: 'RESERVE_CARD',
        seat,
        tier: reservedCard.tier,
        cardId: reservedCard.id,
        isBlind,
        goldPos: action.goldPos,
      });
      advanceResolution(state, events);
      return { state, events };
    }

    case 'BUY_CARD': {
      if (state.phase !== 'MAIN_ACTION') {
        throw new RuleError('WRONG_PHASE', 'Không thể mua bài ở pha hiện tại.');
      }
      let card: CardDef | null = null;
      let marketTier: CardTier | null = null;
      let marketIdx = -1;
      let reservedIdx = -1;

      if (action.fromReserved) {
        reservedIdx = player.reserved.findIndex((r) => r.card.id === action.cardId);
        if (reservedIdx === -1) {
          throw new RuleError('CARD_NOT_FOUND', 'Không tìm thấy thẻ trong khu giữ bài.');
        }
        card = player.reserved[reservedIdx].card;
      } else {
        for (const tier of [1, 2, 3] as CardTier[]) {
          const idx = state.market[tier].findIndex((c) => c.id === action.cardId);
          if (idx !== -1) {
            card = state.market[tier][idx];
            marketTier = tier;
            marketIdx = idx;
            break;
          }
        }
        if (!card) {
          throw new RuleError('CARD_NOT_FOUND', 'Không tìm thấy thẻ trên bàn.');
        }
      }

      const payment = computeCardPayment(player, card);
      if (!payment.canAfford) {
        throw new RuleError('CANNOT_AFFORD', payment.blockedReason ?? 'Không đủ ngọc để mua thẻ.');
      }

      // Pay gems back to bag (conserve exact gem count!)
      for (const g of ALL_GEMS) {
        const amt = payment.pay[g];
        if (amt > 0) {
          player.gems[g] -= amt;
          for (let i = 0; i < amt; i++) {
            state.bag.push(g);
          }
        }
      }

      // Remove from source
      if (action.fromReserved) {
        player.reserved.splice(reservedIdx, 1);
      } else if (marketTier !== null) {
        replenishMarketSlot(state, marketTier, marketIdx);
      }

      // Apply base stats
      player.prestige += card.points;
      player.crowns += card.crowns;
      if (card.bonus !== 'copy_color' && card.bonus !== 'none') {
        player.bonuses[card.bonus] += card.bonusAmount;
        player.colorPoints[card.bonus] += card.points;
      }
      player.cards.push({
        card,
        assignedColor: card.bonus !== 'copy_color' && card.bonus !== 'none' ? card.bonus : null,
      });
      state.matchStats[seat].cardsBought += 1;

      events.push({
        type: 'BUY_CARD',
        seat,
        cardId: card.id,
        tier: card.tier,
        bonus: card.bonus,
        points: card.points,
        crowns: card.crowns,
        goldUsed: payment.goldUsed,
      });

      // Queue abilities
      for (const ab of card.abilities) {
        if (ab === 'extra_turn') {
          state.pendingExtraTurn = true;
        } else if (ab === 'gain_privilege') {
          grantPrivilege(state, seat, events);
        } else if (ab === 'copy_color') {
          state.pendingEffects.push({
            type: 'copy_color',
            cardId: card.id,
            cardPoints: card.points,
            bonusAmount: (card.bonusAmount || 1) as 1 | 2,
          });
        } else if (ab === 'take_matching_gem' && card.bonus !== 'copy_color' && card.bonus !== 'none') {
          state.pendingEffects.push({ type: 'take_matching_gem', color: card.bonus });
        } else if (ab === 'steal_gem') {
          state.pendingEffects.push({ type: 'steal_gem' });
        }
      }

      advanceResolution(state, events);
      return { state, events };
    }

    case 'RESOLVE_COPY_COLOR': {
      if (state.phase !== 'RESOLVE_COPY_COLOR' || state.pendingEffects[0]?.type !== 'copy_color') {
        throw new RuleError('WRONG_PHASE', 'Không có hiệu ứng Sao Chép Màu cần giải quyết.');
      }
      const effect = state.pendingEffects[0];
      if (player.bonuses[action.color] < 1) {
        throw new RuleError('INVALID_COLOR', 'Chỉ được sao chép màu mà bạn đã có thẻ gốc.');
      }
      state.pendingEffects.shift();
      player.bonuses[action.color] += effect.bonusAmount;
      player.colorPoints[action.color] += effect.cardPoints;
      const purchased = player.cards.find((c) => c.card.id === effect.cardId);
      if (purchased) {
        purchased.assignedColor = action.color;
      }
      events.push({ type: 'COPY_COLOR', seat, color: action.color });
      advanceResolution(state, events);
      return { state, events };
    }

    case 'RESOLVE_TAKE_MATCHING': {
      if (state.phase !== 'RESOLVE_TAKE_MATCHING' || state.pendingEffects[0]?.type !== 'take_matching_gem') {
        throw new RuleError('WRONG_PHASE', 'Không có hiệu ứng lấy thêm ngọc cùng màu.');
      }
      const effect = state.pendingEffects[0];
      if (!isInBounds(action.pos) || state.board[action.pos[0]][action.pos[1]] !== effect.color) {
        throw new RuleError('INVALID_GEM', 'Vui lòng chọn đúng viên ngọc cùng màu với thẻ vừa mua.');
      }
      state.pendingEffects.shift();
      state.board[action.pos[0]][action.pos[1]] = null;
      player.gems[effect.color] += 1;
      state.lastActionCells = [action.pos];
      state.matchStats[seat].gemsTaken += 1;
      events.push({ type: 'TAKE_MATCHING', seat, pos: action.pos, color: effect.color });
      advanceResolution(state, events);
      return { state, events };
    }

    case 'RESOLVE_STEAL_GEM': {
      if (state.phase !== 'RESOLVE_STEAL_GEM' || state.pendingEffects[0]?.type !== 'steal_gem') {
        throw new RuleError('WRONG_PHASE', 'Không có hiệu ứng cướp ngọc.');
      }
      if (opp.gems[action.gem] < 1) {
        throw new RuleError('INVALID_GEM', 'Đối thủ không có loại ngọc này.');
      }
      state.pendingEffects.shift();
      opp.gems[action.gem] -= 1;
      player.gems[action.gem] += 1;
      state.matchStats[seat].steals += 1;
      events.push({ type: 'STEAL_GEM', seat, from: oppSeat, gem: action.gem });
      advanceResolution(state, events);
      return { state, events };
    }

    case 'RESOLVE_ROYAL_PICK': {
      if (state.phase !== 'RESOLVE_ROYAL_PICK') {
        throw new RuleError('WRONG_PHASE', 'Chưa đến lúc chọn Thẻ Hoàng Gia.');
      }
      const rIdx = state.royals.findIndex((r) => r.id === action.royalId);
      if (rIdx === -1) {
        throw new RuleError('ROYAL_NOT_FOUND', 'Thẻ Hoàng Gia không còn khả dụng.');
      }
      const royal = state.royals.splice(rIdx, 1)[0];
      player.royals.push(royal);
      player.prestige += royal.points;
      player.crowns += royal.crowns;
      state.pendingRoyalPicks = Math.max(0, state.pendingRoyalPicks - 1);
      state.matchStats[seat].royalsClaimed += 1;
      events.push({ type: 'ROYAL_CLAIM', seat, royalId: royal.id, name: royal.name, points: royal.points });

      if (royal.ability === 'extra_turn') {
        state.pendingExtraTurn = true;
      } else if (royal.ability === 'gain_privilege') {
        grantPrivilege(state, seat, events);
      } else if (royal.ability === 'steal_gem') {
        state.pendingEffects.push({ type: 'steal_gem' });
      }
      advanceResolution(state, events);
      return { state, events };
    }

    case 'RESOLVE_DISCARD_GEMS': {
      if (state.phase !== 'RESOLVE_DISCARD_GEMS') {
        throw new RuleError('WRONG_PHASE', 'Bạn không cần trả bớt ngọc lúc này.');
      }
      const currentTotal = totalGemCount(player.gems);
      const required = currentTotal - MAX_HAND_GEMS;
      if (action.gems.length !== required) {
        throw new RuleError('INVALID_DISCARD', `Cần trả đúng ${required} viên ngọc để còn 10 viên.`);
      }
      const tempCounts = { ...player.gems };
      for (const g of action.gems) {
        if (tempCounts[g] < 1) {
          throw new RuleError('INVALID_DISCARD', 'Số ngọc trả vượt quá số ngọc đang giữ.');
        }
        tempCounts[g] -= 1;
      }
      for (const g of action.gems) {
        player.gems[g] -= 1;
        state.bag.push(g);
      }
      events.push({ type: 'DISCARD_GEMS', seat, gems: action.gems });
      finishTurn(state, events);
      return { state, events };
    }
  }
}

export function getLegalActions(state: GameState): GameAction[] {
  if (state.phase === 'GAME_OVER') return [];
  const seat = state.activeSeat;
  const player = state.players[seat];
  const opp = state.players[otherSeat(seat)];
  const actions: GameAction[] = [];

  if (state.phase === 'RESOLVE_COPY_COLOR') {
    for (const c of getOwnedRegularColors(player)) {
      actions.push({ type: 'RESOLVE_COPY_COLOR', color: c });
    }
    return actions;
  }

  if (state.phase === 'RESOLVE_TAKE_MATCHING') {
    const eff = state.pendingEffects[0];
    if (eff?.type === 'take_matching_gem') {
      for (const pos of findGemsOfType(state.board, eff.color)) {
        actions.push({ type: 'RESOLVE_TAKE_MATCHING', pos });
      }
    }
    return actions;
  }

  if (state.phase === 'RESOLVE_STEAL_GEM') {
    for (const g of NON_GOLD_GEMS) {
      if (opp.gems[g] > 0) actions.push({ type: 'RESOLVE_STEAL_GEM', gem: g });
    }
    return actions;
  }

  if (state.phase === 'RESOLVE_ROYAL_PICK') {
    for (const r of state.royals) {
      actions.push({ type: 'RESOLVE_ROYAL_PICK', royalId: r.id });
    }
    return actions;
  }

  if (state.phase === 'RESOLVE_DISCARD_GEMS') {
    const excess = totalGemCount(player.gems) - MAX_HAND_GEMS;
    if (excess <= 0) return [];
    // Enumerate unique discard multisets (capped safely)
    const results: GemType[][] = [];
    const current: GemType[] = [];
    const avail = { ...player.gems };
    function dfs(startIdx: number, remaining: number): void {
      if (results.length >= 64) return;
      if (remaining === 0) {
        results.push(current.slice());
        return;
      }
      for (let i = startIdx; i < ALL_GEMS.length; i++) {
        const g = ALL_GEMS[i];
        if (avail[g] > 0) {
          avail[g] -= 1;
          current.push(g);
          dfs(i, remaining - 1);
          current.pop();
          avail[g] += 1;
        }
      }
    }
    dfs(0, excess);
    return results.map((gems) => ({ type: 'RESOLVE_DISCARD_GEMS', gems }));
  }

  // MAIN_ACTION
  if (player.privileges >= 1) {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const g = state.board[r][c];
        if (g !== null && g !== 'gold') {
          actions.push({ type: 'USE_PRIVILEGE', pos: [r, c] });
        }
      }
    }
  }

  if (state.bag.length > 0 && hasEmptyCell(state.board)) {
    actions.push({ type: 'REFILL_BOARD' });
  }

  // Buy market cards
  for (const tier of [1, 2, 3] as CardTier[]) {
    for (const card of state.market[tier]) {
      if (computeCardPayment(player, card).canAfford) {
        actions.push({ type: 'BUY_CARD', cardId: card.id, fromReserved: false });
      }
    }
  }

  // Buy reserved cards
  for (const res of player.reserved) {
    if (computeCardPayment(player, res.card).canAfford) {
      actions.push({ type: 'BUY_CARD', cardId: res.card.id, fromReserved: true });
    }
  }

  // Reserve cards (pick first gold pos for canonical enumeration)
  const golds = findGemsOfType(state.board, 'gold');
  if (golds.length > 0 && player.reserved.length < MAX_RESERVED) {
    const goldPos = golds[0];
    for (const tier of [1, 2, 3] as CardTier[]) {
      for (const card of state.market[tier]) {
        actions.push({ type: 'RESERVE_CARD', cardId: card.id, goldPos });
      }
      if (state.decks[tier].length > 0) {
        actions.push({ type: 'RESERVE_CARD', deckTier: tier, goldPos });
      }
    }
  }

  // Take gems lines
  for (const line of enumerateAllGemLines(state.board)) {
    actions.push({ type: 'TAKE_GEMS', positions: line });
  }

  return actions;
}

export function sanitizeStateForSeat(state: GameState, viewerSeat: SeatIndex | null): PublicGameState {
  function toPublicPlayer(p: PlayerState): PublicPlayerState {
    const isOwner = viewerSeat === p.seat;
    return {
      seat: p.seat,
      name: p.name,
      gems: { ...p.gems },
      bonuses: { ...p.bonuses },
      colorPoints: { ...p.colorPoints },
      cards: p.cards.slice(),
      reserved: isOwner
        ? p.reserved.slice()
        : p.reserved.map((r, i) => ({
            hidden: true as const,
            tier: r.card.tier,
            id: `hidden_${p.seat}_${i}_${r.card.tier}`,
          })),
      royals: p.royals.slice(),
      privileges: p.privileges,
      prestige: p.prestige,
      crowns: p.crowns,
    };
  }

  return {
    turnNumber: state.turnNumber,
    activeSeat: state.activeSeat,
    phase: state.phase,
    board: cloneBoard(state.board),
    bagCount: state.bag.length,
    deckCounts: {
      1: state.decks[1].length,
      2: state.decks[2].length,
      3: state.decks[3].length,
    },
    market: {
      1: state.market[1].slice(),
      2: state.market[2].slice(),
      3: state.market[3].slice(),
    },
    royals: state.royals.slice(),
    sharedPrivileges: state.sharedPrivileges,
    players: [toPublicPlayer(state.players[0]), toPublicPlayer(state.players[1])],
    pendingEffects: state.pendingEffects.map((e) => ({ ...e })),
    pendingRoyalPicks: state.pendingRoyalPicks,
    pendingExtraTurn: state.pendingExtraTurn,
    winnerSeat: state.winnerSeat,
    winReason: state.winReason,
    winReasons: state.winReasons.slice(),
    isDraw: state.isDraw,
    lastRefillPositions: state.lastRefillPositions.slice(),
    lastActionCells: state.lastActionCells.slice(),
    newlyRevealedCardIds: state.newlyRevealedCardIds.slice(),
    matchStats: [{ ...state.matchStats[0] }, { ...state.matchStats[1] }],
  };
}

export function sanitizeEventsForSeat(
  events: ReadonlyArray<GameEvent>,
  viewerSeat: SeatIndex | null
): GameEvent[] {
  return events.map((ev) => {
    if (ev.type === 'RESERVE_CARD' && ev.isBlind && viewerSeat !== null && ev.seat !== viewerSeat) {
      return { ...ev, cardId: 'hidden' };
    }
    return ev;
  });
}
