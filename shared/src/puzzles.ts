import { createEmptyBoard, createInitialBag } from './board.js';
import { getCardById, getRoyalById } from './cards.js';
import {
  applyAction,
  cloneState,
  createEmptyGemCounts,
  createEmptyMatchStats,
} from './rules.js';
import {
  ALL_GEMS,
  type CardDef,
  type CardTier,
  type GameAction,
  type GameState,
  type GemCounts,
  type GemType,
  type PuzzleDef,
  type RoyalDef,
} from './types.js';

function makeGems(partial: Partial<GemCounts>): GemCounts {
  return { ...createEmptyGemCounts(), ...partial };
}

function fillRemainingBag(
  board: (GemType | null)[][],
  p0Gems: GemCounts,
  p1Gems: GemCounts
): GemType[] {
  const pool = createInitialBag();
  const remove = (g: GemType) => {
    const idx = pool.indexOf(g);
    if (idx !== -1) pool.splice(idx, 1);
  };
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const g = board[r][c];
      if (g) remove(g);
    }
  }
  for (const g of ALL_GEMS) {
    for (let i = 0; i < p0Gems[g]; i++) remove(g);
    for (let i = 0; i < p1Gems[g]; i++) remove(g);
  }
  return pool;
}

function buildPuzzleState(opts: {
  seed: number;
  board: (GemType | null)[][];
  p0Gems: GemCounts;
  p1Gems: GemCounts;
  p0Priv: number;
  p1Priv: number;
  market: Record<CardTier, CardDef[]>;
  royals: RoyalDef[];
  p0Prestige?: number;
  p0Crowns?: number;
  p0Bonuses?: Partial<Record<'ruby' | 'sapphire' | 'emerald' | 'diamond' | 'onyx', number>>;
  p0ColorPoints?: Partial<Record<'ruby' | 'sapphire' | 'emerald' | 'diamond' | 'onyx', number>>;
  p0Royals?: RoyalDef[];
  p1Prestige?: number;
  p1Crowns?: number;
  p1Royals?: RoyalDef[];
}): GameState {
  const bag = fillRemainingBag(opts.board, opts.p0Gems, opts.p1Gems);
  const sharedPrivileges = Math.max(0, 3 - opts.p0Priv - opts.p1Priv);

  return {
    seed: opts.seed,
    rngState: opts.seed || 1,
    turnNumber: 1,
    activeSeat: 0,
    phase: 'MAIN_ACTION',
    board: opts.board.map((row) => row.slice()),
    bag,
    decks: { 1: [], 2: [], 3: [] },
    market: {
      1: opts.market[1].slice(),
      2: opts.market[2].slice(),
      3: opts.market[3].slice(),
    },
    royals: opts.royals.slice(),
    sharedPrivileges,
    players: [
      {
        seat: 0,
        name: 'Bạn',
        gems: { ...opts.p0Gems },
        bonuses: {
          ruby: opts.p0Bonuses?.ruby ?? 0,
          sapphire: opts.p0Bonuses?.sapphire ?? 0,
          emerald: opts.p0Bonuses?.emerald ?? 0,
          diamond: opts.p0Bonuses?.diamond ?? 0,
          onyx: opts.p0Bonuses?.onyx ?? 0,
        },
        colorPoints: {
          ruby: opts.p0ColorPoints?.ruby ?? 0,
          sapphire: opts.p0ColorPoints?.sapphire ?? 0,
          emerald: opts.p0ColorPoints?.emerald ?? 0,
          diamond: opts.p0ColorPoints?.diamond ?? 0,
          onyx: opts.p0ColorPoints?.onyx ?? 0,
        },
        cards: [],
        reserved: [],
        royals: opts.p0Royals ? opts.p0Royals.slice() : [],
        privileges: opts.p0Priv,
        prestige: opts.p0Prestige ?? 0,
        crowns: opts.p0Crowns ?? 0,
      },
      {
        seat: 1,
        name: 'Đối Thủ',
        gems: { ...opts.p1Gems },
        bonuses: { ruby: 0, sapphire: 0, emerald: 0, diamond: 0, onyx: 0 },
        colorPoints: { ruby: 0, sapphire: 0, emerald: 0, diamond: 0, onyx: 0 },
        cards: [],
        reserved: [],
        royals: opts.p1Royals ? opts.p1Royals.slice() : [],
        privileges: opts.p1Priv,
        prestige: opts.p1Prestige ?? 0,
        crowns: opts.p1Crowns ?? 0,
      },
    ],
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

function createPuzzle1(): PuzzleDef {
  const board = createEmptyBoard();
  board[2][2] = 'pearl';
  board[0][0] = 'ruby';
  board[0][1] = 'sapphire';
  const cTarget = getCardById('t1_neutral_2')!; // cost: S3 E1 P1, +2 pts, extra_turn

  return {
    id: 'p1_privilege_snipe',
    number: 1,
    title: 'Mảnh Ghép Cuộn Đặc Quyền',
    subtitle: 'Dùng Cuộn trước hành động chính để mua dứt điểm',
    difficulty: 'Cơ bản',
    concept: 'Cuộn Đặc Quyền + Mua Bài',
    maxPlayerTurns: 1,
    goalText: 'Thắng bằng 20 Điểm Uy Tín ngay trong lượt này.',
    hintText: 'Dùng Cuộn lấy Ngọc Trai ở tâm (2,2), rồi mua thẻ +2 Điểm.',
    initialState: buildPuzzleState({
      seed: 101,
      board,
      p0Gems: makeGems({ sapphire: 3, emerald: 1 }),
      p1Gems: makeGems({ onyx: 2 }),
      p0Priv: 1,
      p1Priv: 1,
      market: { 1: [cTarget], 2: [], 3: [] },
      royals: [getRoyalById('royal_emperor')!],
      p0Prestige: 18,
    }),
    solution: [
      { type: 'USE_PRIVILEGE', pos: [2, 2] },
      { type: 'BUY_CARD', cardId: 't1_neutral_2', fromReserved: false },
    ],
  };
}

function createPuzzle2(): PuzzleDef {
  const board = createEmptyBoard();
  board[1][1] = 'ruby';
  board[1][2] = 'diamond';
  const c1 = getCardById('t1_r_b')!; // cost: S2 D2, +1 crown
  const c3 = getCardById('t3_r_b')!; // cost: O5 R3 P1, +4 pts

  return {
    id: 'p2_queen_extra_turn',
    number: 2,
    title: 'Nữ Hoàng Mở Lượt Vàng',
    subtitle: 'Chọn đúng Thẻ Hoàng Gia để nối chuỗi chiến thắng',
    difficulty: 'Trung cấp',
    concept: 'Mốc 6 Vương Miện + Nữ Hoàng',
    maxPlayerTurns: 1,
    goalText: 'Đạt 20+ Điểm Uy Tín bằng chuỗi lượt nối tiếp.',
    hintText: 'Mua thẻ +1 VM để chạm mốc 6 VM, chọn Nữ Hoàng Ngọc Bích (Thêm Lượt) thay vì Hoàng Đế, rồi mua thẻ Cấp 3.',
    initialState: buildPuzzleState({
      seed: 102,
      board,
      p0Gems: makeGems({ sapphire: 2, diamond: 2, onyx: 3, pearl: 1 }),
      p1Gems: makeGems({ gold: 1 }),
      p0Priv: 0,
      p1Priv: 1,
      market: { 1: [c1], 2: [], 3: [c3] },
      royals: [getRoyalById('royal_queen')!, getRoyalById('royal_emperor')!],
      p0Prestige: 15,
      p0Crowns: 5,
      p0Bonuses: { ruby: 3, onyx: 2 },
      p0Royals: [getRoyalById('royal_duke')!],
      p1Prestige: 19,
    }),
    solution: [
      { type: 'BUY_CARD', cardId: 't1_r_b', fromReserved: false },
      { type: 'RESOLVE_ROYAL_PICK', royalId: 'royal_queen' },
      { type: 'BUY_CARD', cardId: 't3_r_b', fromReserved: false },
    ],
  };
}

function createPuzzle3(): PuzzleDef {
  const board = createEmptyBoard();
  board[2][2] = 'emerald';
  const cWild = getCardById('t3_wild_2')!; // cost: E3 D3 O2 P1, +3 pts, copy_color

  return {
    id: 'p3_copy_monochrome',
    number: 3,
    title: 'Sao Chép Độc Tôn',
    subtitle: 'Gắn đúng màu cho thẻ Sao Chép để chạm 10 điểm 1 màu',
    difficulty: 'Trung cấp',
    concept: 'Sao Chép Màu + Độc Tôn 1 Màu',
    maxPlayerTurns: 1,
    goalText: 'Thắng bằng Độc Tôn 1 Màu (10/10) ngay trong lượt này.',
    hintText: 'Mua thẻ Cấp 3 Sao Chép Màu và gắn nó vào màu Hồng Ngọc (đang có 7 điểm).',
    initialState: buildPuzzleState({
      seed: 103,
      board,
      p0Gems: makeGems({ emerald: 3, diamond: 3, onyx: 2, pearl: 1 }),
      p1Gems: makeGems({ sapphire: 2 }),
      p0Priv: 0,
      p1Priv: 1,
      market: { 1: [getCardById('t1_o_a')!], 2: [], 3: [cWild] },
      royals: [getRoyalById('royal_emperor')!],
      p0Prestige: 12,
      p0Bonuses: { ruby: 2, sapphire: 2 },
      p0ColorPoints: { ruby: 7, sapphire: 5 },
    }),
    solution: [
      { type: 'BUY_CARD', cardId: 't3_wild_2', fromReserved: false },
      { type: 'RESOLVE_COPY_COLOR', color: 'ruby' },
    ],
  };
}

function createPuzzle4(): PuzzleDef {
  const board = createEmptyBoard();
  board[0][0] = 'diamond';
  const c1 = getCardById('t1_neutral_1')!; // cost: R2 D2 P1, +1 pt, +1 crown, extra_turn
  const c3 = getCardById('t3_neutral_1')!; // cost: S5 E3 D2 P1, +6 pts

  return {
    id: 'p4_steal_pearl_finish',
    number: 4,
    title: 'Cướp Ngọc Phá Thế',
    subtitle: 'Lấy mảnh Ngọc Trai duy nhất từ tay đối thủ',
    difficulty: 'Trung cấp',
    concept: 'Thủ Tướng Cướp Ngọc + Combo',
    maxPlayerTurns: 1,
    goalText: 'Dùng hiệu ứng Cướp Ngọc để mua thẻ 6 Điểm và thắng ngay.',
    hintText: 'Mua thẻ +1 VM (Thêm Lượt), chọn Thủ Tướng Lam Ngọc để cướp Ngọc Trai của đối thủ, rồi mua thẻ Cấp 3 trung lập.',
    initialState: buildPuzzleState({
      seed: 104,
      board,
      p0Gems: makeGems({ ruby: 2, diamond: 2, pearl: 1, sapphire: 2 }),
      p1Gems: makeGems({ pearl: 1, ruby: 1 }),
      p0Priv: 0,
      p1Priv: 1,
      market: { 1: [c1], 2: [], 3: [c3] },
      royals: [getRoyalById('royal_chancellor')!, getRoyalById('royal_emperor')!],
      p0Prestige: 13,
      p0Crowns: 5,
      p0Bonuses: { sapphire: 3, emerald: 3, diamond: 2 },
      p0Royals: [getRoyalById('royal_duke')!],
    }),
    solution: [
      { type: 'BUY_CARD', cardId: 't1_neutral_1', fromReserved: false },
      { type: 'RESOLVE_ROYAL_PICK', royalId: 'royal_chancellor' },
      { type: 'RESOLVE_STEAL_GEM', gem: 'pearl' },
      { type: 'BUY_CARD', cardId: 't3_neutral_1', fromReserved: false },
    ],
  };
}

function createPuzzle5(): PuzzleDef {
  const board = createEmptyBoard();
  board[2][2] = 'ruby';
  board[0][1] = 'emerald';
  const c2 = getCardById('t2_r_c')!; // ruby +1 pt, +2 crowns, take_matching_gem, cost: D4 O2 P1
  const c1 = getCardById('t1_r_e')!; // ruby +1 pt, cost: E2 R1

  return {
    id: 'p5_matching_gem_chain',
    number: 5,
    title: 'Chuỗi Lấy Cùng Màu',
    subtitle: 'Tận dụng ngọc vừa lấy từ hiệu ứng thẻ để dứt điểm',
    difficulty: 'Cao thủ',
    concept: 'Lấy Cùng Màu + Nữ Hoàng + Độc Tôn',
    maxPlayerTurns: 1,
    goalText: 'Thắng bằng Độc Tôn Hồng Ngọc (10/10) trong 1 lượt nối chuỗi.',
    hintText: 'Mua thẻ Cấp 2 Hồng Ngọc (+2 VM), lấy Hồng Ngọc ở (2,2), chọn Nữ Hoàng để đi thêm lượt, rồi mua thẻ Cấp 1 Hồng Ngọc.',
    initialState: buildPuzzleState({
      seed: 105,
      board,
      p0Gems: makeGems({ diamond: 4, onyx: 2, pearl: 1, emerald: 2 }),
      p1Gems: makeGems({ sapphire: 1 }),
      p0Priv: 0,
      p1Priv: 1,
      market: { 1: [c1], 2: [c2], 3: [] },
      royals: [getRoyalById('royal_queen')!, getRoyalById('royal_emperor')!],
      p0Prestige: 12,
      p0Crowns: 4,
      p0ColorPoints: { ruby: 8 },
      p0Royals: [getRoyalById('royal_duke')!],
    }),
    solution: [
      { type: 'BUY_CARD', cardId: 't2_r_c', fromReserved: false },
      { type: 'RESOLVE_TAKE_MATCHING', pos: [2, 2] },
      { type: 'RESOLVE_ROYAL_PICK', royalId: 'royal_queen' },
      { type: 'BUY_CARD', cardId: 't1_r_e', fromReserved: false },
    ],
  };
}

function createPuzzle6(): PuzzleDef {
  const board = createEmptyBoard();
  board[0][0] = 'sapphire';
  board[0][1] = 'pearl';
  board[0][2] = 'pearl';
  board[0][3] = 'ruby';
  board[0][4] = 'onyx';
  board[4][4] = 'ruby';
  const cCrown = getCardById('t3_s_a')!; // cost: E3 D3 O2 P1, +2 pts, +3 crowns
  const cOpp = getCardById('t1_neutral_2')!; // cost: S3 E1 P1, +2 pts

  return {
    id: 'p6_avoid_privilege_trap',
    number: 6,
    title: 'Né Bẫy Cuộn, Chốt Vương Miện',
    subtitle: 'Đừng tham lấy 3 viên nếu nó giúp đối thủ thắng ngay',
    difficulty: 'Cao thủ',
    concept: 'Quản Lý Rủi Ro Phạt Cuộn',
    maxPlayerTurns: 2,
    goalText: 'Thắng bằng 10 Vương Miện trong 2 lượt mà không dâng chiến thắng cho đối thủ.',
    hintText: 'Lượt 1 chỉ lấy 2 viên (0,0)+(0,1) để KHÔNG lấy 2 Ngọc Trai (sẽ tặng Cuộn cho đối thủ thắng). Lượt 2 mua thẻ Cấp 3 +3 VM.',
    initialState: buildPuzzleState({
      seed: 106,
      board,
      p0Gems: makeGems({ emerald: 3, diamond: 3, onyx: 2 }),
      p1Gems: makeGems({ sapphire: 3, emerald: 1 }),
      p0Priv: 0,
      p1Priv: 0,
      market: { 1: [cOpp], 2: [], 3: [cCrown] },
      royals: [getRoyalById('royal_emperor')!],
      p0Prestige: 10,
      p0Crowns: 7,
      p0Royals: [getRoyalById('royal_queen')!, getRoyalById('royal_duke')!],
      p1Prestige: 18,
    }),
    solution: [
      { type: 'TAKE_GEMS', positions: [[0, 0], [0, 1]] },
      { type: 'BUY_CARD', cardId: 't3_s_a', fromReserved: false },
    ],
    opponentScript: [
      { type: 'TAKE_GEMS', positions: [[4, 4]] },
    ],
  };
}

function createPuzzle7(): PuzzleDef {
  const board = createEmptyBoard();
  board[2][2] = 'pearl';
  board[0][0] = 'onyx';
  const cWild = getCardById('t3_wild_1')!; // cost: R4 S4 P1, +3 pts, copy_color + extra_turn
  const cFinish = getCardById('t1_s_e')!; // cost: S1 D2, +1 pt, sapphire +1

  return {
    id: 'p7_grandmaster_chain',
    number: 7,
    title: 'Thế Cờ Đại Cao Thủ',
    subtitle: 'Kết hợp 4 bước: Cuộn + Sao Chép + Thêm Lượt + Độc Tôn',
    difficulty: 'Cao thủ',
    concept: 'Combo Tối Thượng 4 Bước',
    maxPlayerTurns: 1,
    goalText: 'Dùng 1 Cuộn mở đường cho chuỗi thắng Độc Tôn Lam Ngọc (10/10).',
    hintText: 'Dùng Cuộn lấy Ngọc Trai (2,2) -> mua thẻ Cấp 3 Sao Chép/Thêm Lượt -> chọn Lam Ngọc -> lượt thêm mua thẻ Lam Ngọc +1 Điểm (đã giảm giá!).',
    initialState: buildPuzzleState({
      seed: 107,
      board,
      p0Gems: makeGems({ ruby: 4, sapphire: 1 }),
      p1Gems: makeGems({ emerald: 2 }),
      p0Priv: 1,
      p1Priv: 1,
      market: { 1: [cFinish], 2: [], 3: [cWild] },
      royals: [getRoyalById('royal_emperor')!],
      p0Prestige: 15,
      p0Bonuses: { sapphire: 3, diamond: 2 },
      p0ColorPoints: { sapphire: 6 },
    }),
    solution: [
      { type: 'USE_PRIVILEGE', pos: [2, 2] },
      { type: 'BUY_CARD', cardId: 't3_wild_1', fromReserved: false },
      { type: 'RESOLVE_COPY_COLOR', color: 'sapphire' },
      { type: 'BUY_CARD', cardId: 't1_s_e', fromReserved: false },
    ],
  };
}

export const TACTICAL_PUZZLES: ReadonlyArray<PuzzleDef> = [
  createPuzzle1(),
  createPuzzle2(),
  createPuzzle3(),
  createPuzzle4(),
  createPuzzle5(),
  createPuzzle6(),
  createPuzzle7(),
];

export function getPuzzleById(id: string): PuzzleDef | undefined {
  return TACTICAL_PUZZLES.find((p) => p.id === id);
}

export function verifyPuzzleSolution(puzzle: PuzzleDef): {
  state: GameState;
  solved: boolean;
  playerTurns: number;
} {
  let state = cloneState(puzzle.initialState);
  let solIdx = 0;
  let oppIdx = 0;
  let playerTurns = 0;
  let prevSeat = state.activeSeat;

  for (let step = 0; step < 30 && state.phase !== 'GAME_OVER'; step++) {
    if (state.activeSeat === 0) {
      if (solIdx >= puzzle.solution.length) break;
      const res = applyAction(state, puzzle.solution[solIdx++]);
      state = res.state;
      if (prevSeat === 0 && state.activeSeat === 1) {
        playerTurns += 1;
      }
      prevSeat = state.activeSeat;
    } else {
      const oppAction = puzzle.opponentScript?.[oppIdx++];
      if (!oppAction) break;
      const res = applyAction(state, oppAction);
      state = res.state;
      prevSeat = state.activeSeat;
    }
  }

  if (state.phase === 'GAME_OVER' && state.winnerSeat === 0) {
    playerTurns = Math.max(1, playerTurns + 1);
  }

  const solved =
    state.phase === 'GAME_OVER' &&
    state.winnerSeat === 0 &&
    playerTurns <= puzzle.maxPlayerTurns;

  return { state, solved, playerTurns };
}
