import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { sanitizeStateForSeat, validateGemLine, type GemType } from '@royal-gem/shared';
import { useGameStore } from '../client/src/store/gameStore';

function setupControlledBoard(board: (GemType | null)[][]): void {
  const store = useGameStore.getState();
  store.startLocalGame();
  const base = useGameStore.getState().localState!;
  const patched = {
    ...base,
    board: board.map((r) => r.slice()),
    players: [
      { ...base.players[0], privileges: 1 },
      { ...base.players[1] },
    ] as typeof base.players,
  };
  useGameStore.setState({
    localState: patched,
    publicState: sanitizeStateForSeat(patched, 0),
    selectedPositions: [],
    privilegeMode: false,
    reserveTarget: null,
    toastError: null,
  });
}

describe('5x5 Gem Board Selection Regression Tests', () => {
  beforeEach(() => {
    useGameStore.getState().resetStore();
  });

  it('selects 1, 2, 3 contiguous non-gold gems and submits TAKE_GEMS cleanly', () => {
    setupControlledBoard([
      ['ruby', 'sapphire', 'emerald', 'diamond', 'onyx'],
      ['emerald', 'ruby', 'sapphire', 'onyx', 'diamond'],
      ['gold', 'pearl', 'ruby', 'emerald', 'sapphire'],
      ['onyx', 'diamond', 'pearl', 'ruby', 'gold'],
      ['sapphire', 'emerald', 'diamond', 'onyx', 'ruby'],
    ]);

    const store = useGameStore.getState();
    store.toggleSelectGem([0, 0]);
    expect(useGameStore.getState().selectedPositions).toEqual([[0, 0]]);

    store.toggleSelectGem([0, 1]);
    expect(useGameStore.getState().selectedPositions).toEqual([[0, 0], [0, 1]]);

    store.toggleSelectGem([0, 2]);
    expect(useGameStore.getState().selectedPositions).toEqual([[0, 0], [0, 1], [0, 2]]);

    store.submitAction({
      type: 'TAKE_GEMS',
      positions: useGameStore.getState().selectedPositions,
    });
    expect(useGameStore.getState().selectedPositions).toEqual([]);
    expect(useGameStore.getState().localState?.board[0][0]).toBeNull();
    expect(useGameStore.getState().localState?.board[0][1]).toBeNull();
    expect(useGameStore.getState().localState?.board[0][2]).toBeNull();
  });

  it('starts a fresh selection when tapping an off-line gem or a 4th gem (never locks the board)', () => {
    setupControlledBoard([
      ['ruby', 'sapphire', 'emerald', 'diamond', 'onyx'],
      ['emerald', 'ruby', 'sapphire', 'onyx', 'diamond'],
      ['gold', 'pearl', 'ruby', 'emerald', 'sapphire'],
      ['onyx', 'diamond', 'pearl', 'ruby', 'gold'],
      ['sapphire', 'emerald', 'diamond', 'onyx', 'ruby'],
    ]);

    const store = useGameStore.getState();
    // 1 gem selected, tap non-adjacent gem -> switches cleanly to [4, 4]
    store.toggleSelectGem([0, 0]);
    store.toggleSelectGem([4, 4]);
    expect(useGameStore.getState().selectedPositions).toEqual([[4, 4]]);

    // Build 3-gem line, tap a 4th gem -> resets to [[1, 0]] instead of locking
    store.clearSelection();
    store.toggleSelectGem([0, 0]);
    store.toggleSelectGem([0, 1]);
    store.toggleSelectGem([0, 2]);
    expect(useGameStore.getState().selectedPositions.length).toBe(3);

    store.toggleSelectGem([1, 0]);
    expect(useGameStore.getState().selectedPositions).toEqual([[1, 0]]);
  });

  it('never adds gold gems to selectedPositions during normal MAIN_ACTION', () => {
    setupControlledBoard([
      ['gold', 'sapphire', 'emerald', 'diamond', 'onyx'],
      ['emerald', 'ruby', 'sapphire', 'onyx', 'diamond'],
      ['ruby', 'pearl', 'ruby', 'emerald', 'sapphire'],
      ['onyx', 'diamond', 'pearl', 'ruby', 'gold'],
      ['sapphire', 'emerald', 'diamond', 'onyx', 'ruby'],
    ]);

    const store = useGameStore.getState();
    store.toggleSelectGem([0, 0]);
    expect(useGameStore.getState().selectedPositions).toEqual([]);
    expect(useGameStore.getState().toastError).toBeTruthy();

    // Selecting a valid gem right after still works
    store.toggleSelectGem([0, 1]);
    expect(useGameStore.getState().selectedPositions).toEqual([[0, 1]]);
  });

  it('keeps selectedPositions contiguous when deselecting the middle gem of a 3-gem line', () => {
    setupControlledBoard([
      ['ruby', 'sapphire', 'emerald', 'diamond', 'onyx'],
      ['emerald', 'ruby', 'sapphire', 'onyx', 'diamond'],
      ['gold', 'pearl', 'ruby', 'emerald', 'sapphire'],
      ['onyx', 'diamond', 'pearl', 'ruby', 'gold'],
      ['sapphire', 'emerald', 'diamond', 'onyx', 'ruby'],
    ]);

    const store = useGameStore.getState();
    store.toggleSelectGem([0, 0]);
    store.toggleSelectGem([0, 1]);
    store.toggleSelectGem([0, 2]);
    store.toggleSelectGem([0, 1]);

    const remaining = useGameStore.getState().selectedPositions;
    const pub = useGameStore.getState().publicState!;
    expect(remaining.length).toBe(1);
    expect(validateGemLine(pub.board, remaining).valid).toBe(true);
  });

  it('extendSelectGem extends valid lines and ignores off-line or gold cells without wiping selection', () => {
    setupControlledBoard([
      ['ruby', 'sapphire', 'emerald', 'gold', 'onyx'],
      ['emerald', 'ruby', 'sapphire', 'onyx', 'diamond'],
      ['gold', 'pearl', 'ruby', 'emerald', 'sapphire'],
      ['onyx', 'diamond', 'pearl', 'ruby', 'gold'],
      ['sapphire', 'emerald', 'diamond', 'onyx', 'ruby'],
    ]);

    const store = useGameStore.getState();
    store.toggleSelectGem([0, 0]);
    store.extendSelectGem([4, 4]); // off-line -> ignored
    expect(useGameStore.getState().selectedPositions).toEqual([[0, 0]]);
    store.extendSelectGem([0, 3]); // gold -> ignored
    expect(useGameStore.getState().selectedPositions).toEqual([[0, 0]]);
    store.extendSelectGem([0, 1]); // valid adjacent
    store.extendSelectGem([0, 2]); // valid adjacent
    store.extendSelectGem([0, 3]); // gold & len=3 -> ignored
    expect(useGameStore.getState().selectedPositions).toEqual([[0, 0], [0, 1], [0, 2]]);
  });

  it('blocks privilegeMode when board has no non-gold gems and rejects wrong RESOLVE_TAKE_MATCHING color cleanly', () => {
    // Only gold left on board
    setupControlledBoard([
      ['gold', null, null, null, null],
      [null, null, null, null, null],
      [null, null, null, null, null],
      [null, null, null, null, null],
      [null, null, null, null, null],
    ]);

    useGameStore.getState().togglePrivilegeMode();
    expect(useGameStore.getState().privilegeMode).toBe(false);
    expect(useGameStore.getState().toastError).toBeTruthy();

    // RESOLVE_TAKE_MATCHING wrong color -> stays in phase without crashing; right color -> resolves
    setupControlledBoard([
      ['ruby', 'sapphire', null, null, null],
      [null, null, null, null, null],
      [null, null, null, null, null],
      [null, null, null, null, null],
      [null, null, null, null, null],
    ]);
    const st = useGameStore.getState().localState!;
    const matchState = {
      ...st,
      phase: 'RESOLVE_TAKE_MATCHING' as const,
      pendingEffects: [{ type: 'take_matching_gem' as const, color: 'ruby' as const }],
    };
    useGameStore.setState({
      localState: matchState,
      publicState: sanitizeStateForSeat(matchState, 0),
    });

    useGameStore.getState().toggleSelectGem([0, 1]); // sapphire (wrong)
    expect(useGameStore.getState().localState?.phase).toBe('RESOLVE_TAKE_MATCHING');
    expect(useGameStore.getState().toastError).toBeTruthy();

    useGameStore.getState().toggleSelectGem([0, 0]); // ruby (correct)
    expect(useGameStore.getState().localState?.board[0][0]).toBeNull();
    expect(useGameStore.getState().localState?.phase).toBe('MAIN_ACTION');
  });

  it('ensures CSS prevents click interception on floating pill and sets touch-action: none on .gem-cell', () => {
    const css = fs.readFileSync(
      path.join(process.cwd(), 'client/src/styles/theme.css'),
      'utf8'
    );
    const pillBlock = css.match(/\.board-float-pill\s*\{[^}]*\}/)?.[0] ?? '';
    expect(pillBlock).toContain('pointer-events: none');

    const cancelBlock = css.match(/\.btn-pill-cancel\s*\{[^}]*\}/)?.[0] ?? '';
    expect(cancelBlock).toContain('pointer-events: auto');

    const cellBlock = css.match(/\.gem-cell\s*\{[^}]*\}/)?.[0] ?? '';
    expect(cellBlock).toContain('touch-action: none');

    const tokenBlock = css.match(/\.gem-token-inner\s*\{[^}]*\}/)?.[0] ?? '';
    expect(tokenBlock).toContain('pointer-events: none');
  });
});
