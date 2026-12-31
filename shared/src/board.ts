import { REGULAR_GEMS, type GemType, type GridPos, type NonGoldGem } from './types.js';

export const BOARD_SIZE = 5;

export const SPIRAL_ORDER: ReadonlyArray<GridPos> = [
  [2, 2], [2, 3], [3, 3], [3, 2], [3, 1],
  [2, 1], [1, 1], [1, 2], [1, 3], [1, 4],
  [2, 4], [3, 4], [4, 4], [4, 3], [4, 2],
  [4, 1], [4, 0], [3, 0], [2, 0], [1, 0],
  [0, 0], [0, 1], [0, 2], [0, 3], [0, 4],
];

export function nextRandom(rngState: number): { value: number; nextState: number } {
  let t = (rngState + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState: t >>> 0 };
}

export function shuffleWithState<T>(items: ReadonlyArray<T>, rngState: number): { result: T[]; nextState: number } {
  const result = items.slice();
  let state = rngState >>> 0;
  for (let i = result.length - 1; i > 0; i--) {
    const { value, nextState } = nextRandom(state);
    state = nextState;
    const j = Math.floor(value * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return { result, nextState: state };
}

export function createInitialBag(): GemType[] {
  const bag: GemType[] = [];
  for (const gem of REGULAR_GEMS) {
    for (let i = 0; i < 4; i++) {
      bag.push(gem);
    }
  }
  bag.push('pearl', 'pearl');
  bag.push('gold', 'gold', 'gold');
  return bag;
}

export function createEmptyBoard(): (GemType | null)[][] {
  return Array.from({ length: BOARD_SIZE }, () => Array<GemType | null>(BOARD_SIZE).fill(null));
}

export function cloneBoard(board: (GemType | null)[][]): (GemType | null)[][] {
  return board.map((row) => row.slice());
}

export function fillBoardSpiral(
  board: (GemType | null)[][],
  bag: GemType[],
  rngState: number
): { board: (GemType | null)[][]; bag: GemType[]; filledPositions: GridPos[]; nextState: number } {
  const { result: shuffledBag, nextState } = shuffleWithState(bag, rngState);
  const nextBoard = cloneBoard(board);
  const filledPositions: GridPos[] = [];
  let bagIdx = 0;

  for (const [r, c] of SPIRAL_ORDER) {
    if (nextBoard[r][c] === null && bagIdx < shuffledBag.length) {
      nextBoard[r][c] = shuffledBag[bagIdx++];
      filledPositions.push([r, c]);
    }
  }

  return {
    board: nextBoard,
    bag: shuffledBag.slice(bagIdx),
    filledPositions,
    nextState,
  };
}

export function isInBounds(pos: GridPos): boolean {
  const [r, c] = pos;
  return r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE;
}

export function posKey(pos: GridPos): string {
  return `${pos[0]},${pos[1]}`;
}

export function samePos(a: GridPos, b: GridPos): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

export function hasEmptyCell(board: (GemType | null)[][]): boolean {
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c] === null) return true;
    }
  }
  return false;
}

export function findGemsOfType(board: (GemType | null)[][], gem: GemType): GridPos[] {
  const out: GridPos[] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c] === gem) out.push([r, c]);
    }
  }
  return out;
}

export function countNonGoldGems(board: (GemType | null)[][]): number {
  let count = 0;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const g = board[r][c];
      if (g !== null && g !== 'gold') count++;
    }
  }
  return count;
}

/**
 * Validates 1..3 distinct non-null, non-gold cells forming a strictly contiguous
 * horizontal, vertical, or diagonal line (no gaps allowed).
 */
export function validateGemLine(
  board: (GemType | null)[][],
  positions: ReadonlyArray<GridPos>
): { valid: boolean; reason?: string } {
  if (positions.length < 1 || positions.length > 3) {
    return { valid: false, reason: 'Chỉ được chọn từ 1 đến 3 viên ngọc.' };
  }

  const seen = new Set<string>();
  for (const pos of positions) {
    if (!isInBounds(pos)) {
      return { valid: false, reason: 'Tọa độ ngọc không hợp lệ.' };
    }
    const key = posKey(pos);
    if (seen.has(key)) {
      return { valid: false, reason: 'Không được chọn trùng ô ngọc.' };
    }
    seen.add(key);

    const gem = board[pos[0]][pos[1]];
    if (gem === null) {
      return { valid: false, reason: 'Ô này đang trống.' };
    }
    if (gem === 'gold') {
      return { valid: false, reason: 'Không thể lấy trực tiếp ngọc Vàng. Hãy Giữ bài để nhận Vàng.' };
    }
  }

  if (positions.length === 1) {
    return { valid: true };
  }

  // Sort positions canonically (by row, then col)
  const sorted = positions.slice().sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]));
  const dr = sorted[1][0] - sorted[0][0];
  const dc = sorted[1][1] - sorted[0][1];

  // Must be adjacent step: horizontal, vertical, or diagonal
  if (Math.abs(dr) > 1 || Math.abs(dc) > 1 || (dr === 0 && dc === 0)) {
    return { valid: false, reason: 'Các viên ngọc phải nằm liền kề nhau trên cùng 1 đường thẳng.' };
  }

  if (sorted.length === 3) {
    const dr2 = sorted[2][0] - sorted[1][0];
    const dc2 = sorted[2][1] - sorted[1][1];
    if (dr2 !== dr || dc2 !== dc) {
      return { valid: false, reason: 'Cả 3 viên ngọc phải thẳng hàng liên tiếp (ngang, dọc hoặc chéo).' };
    }
  }

  return { valid: true };
}

/**
 * Computes which cells can be validly added to the current selection (for UI highlight).
 */
export function getValidNextGemCells(
  board: (GemType | null)[][],
  selected: ReadonlyArray<GridPos>
): GridPos[] {
  if (selected.length >= 3) return [];
  const valid: GridPos[] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const candidate: GridPos = [r, c];
      if (selected.some((s) => samePos(s, candidate))) continue;
      const gem = board[r][c];
      if (gem === null || gem === 'gold') continue;
      if (selected.length === 0) {
        valid.push(candidate);
      } else {
        const res = validateGemLine(board, [...selected, candidate]);
        if (res.valid) valid.push(candidate);
      }
    }
  }
  return valid;
}

/**
 * Returns true if taking these gems grants the opponent 1 Privilege scroll:
 * - 3 gems of the exact same color, OR
 * - 2 pearl gems in the same take.
 */
export function willTriggerPrivilegePenalty(
  board: (GemType | null)[][],
  positions: ReadonlyArray<GridPos>
): boolean {
  if (positions.length < 2) return false;
  const gems: NonGoldGem[] = [];
  for (const [r, c] of positions) {
    const g = board[r][c];
    if (g !== null && g !== 'gold') {
      gems.push(g);
    }
  }
  const pearlCount = gems.filter((g) => g === 'pearl').length;
  if (pearlCount >= 2) return true;
  if (gems.length === 3 && gems[0] === gems[1] && gems[1] === gems[2]) return true;
  return false;
}

/**
 * Enumerates all legal 1-3 gem line selections on the board.
 */
export function enumerateAllGemLines(board: (GemType | null)[][]): GridPos[][] {
  const results: GridPos[][] = [];
  const dirs: ReadonlyArray<GridPos> = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const g = board[r][c];
      if (g === null || g === 'gold') continue;

      // Length 1
      results.push([[r, c]]);

      for (const [dr, dc] of dirs) {
        const r2 = r + dr;
        const c2 = c + dc;
        if (r2 < 0 || r2 >= BOARD_SIZE || c2 < 0 || c2 >= BOARD_SIZE) continue;
        const g2 = board[r2][c2];
        if (g2 === null || g2 === 'gold') continue;

        // Length 2
        results.push([[r, c], [r2, c2]]);

        const r3 = r2 + dr;
        const c3 = c2 + dc;
        if (r3 < 0 || r3 >= BOARD_SIZE || c3 < 0 || c3 >= BOARD_SIZE) continue;
        const g3 = board[r3][c3];
        if (g3 === null || g3 === 'gold') continue;

        // Length 3
        results.push([[r, c], [r2, c2], [r3, c3]]);
      }
    }
  }
  return results;
}
