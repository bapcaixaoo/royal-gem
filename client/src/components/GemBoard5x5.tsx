import { useEffect, useMemo, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  NON_GOLD_GEMS,
  SPIRAL_ORDER,
  computeCardPayment,
  getValidNextGemCells,
  posKey,
  samePos,
  totalGemCount,
  validateGemLine,
  willTriggerPrivilegePenalty,
  type CardTier,
  type GemType,
  type GridPos,
} from '@royal-gem/shared';
import { BOARD_CELL_THEME, GEM_META } from '../constants';
import { useGameStore } from '../store/gameStore';
import { GameIcon } from './GameIcon';
import { GemToken } from './GemToken';

export function GemBoard5x5() {
  const {
    publicState,
    mySeat,
    mode,
    selectedPositions,
    privilegeMode,
    reserveTarget,
    inspectedCard,
    wishlistCardId,
    moveLog,
    toggleSelectGem,
    clearSelection,
    cancelReserve,
    submitAction,
    setShowLogPanel,
  } = useGameStore(
    useShallow((s) => ({
      publicState: s.publicState,
      mySeat: s.mySeat,
      mode: s.mode,
      selectedPositions: s.selectedPositions,
      privilegeMode: s.privilegeMode,
      reserveTarget: s.reserveTarget,
      inspectedCard: s.inspectedCard,
      wishlistCardId: s.wishlistCardId,
      moveLog: s.moveLog,
      toggleSelectGem: s.toggleSelectGem,
      clearSelection: s.clearSelection,
      cancelReserve: s.cancelReserve,
      submitAction: s.submitAction,
      setShowLogPanel: s.setShowLogPanel,
    }))
  );

  const draggingRef = useRef(false);
  const visitedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const endDrag = () => {
      draggingRef.current = false;
      visitedRef.current.clear();
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    window.addEventListener('blur', endDrag);
    return () => {
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
      window.removeEventListener('blur', endDrag);
    };
  }, []);

  const viewerSeat = mode === 'local' ? publicState?.activeSeat ?? 0 : mySeat;

  // Smart Gem Radar: highlight missing gem colors for inspected OR pinned wishlist card
  const radarCardId = inspectedCard?.card.id ?? wishlistCardId;
  const radarColors = useMemo(() => {
    const set = new Set<GemType>();
    if (!publicState || !radarCardId) return set;
    const me = publicState.players[viewerSeat];
    let card = inspectedCard?.card ?? null;
    if (!card) {
      for (const tier of [1, 2, 3] as CardTier[]) {
        const found = publicState.market[tier].find((c) => c.id === radarCardId);
        if (found) {
          card = found;
          break;
        }
      }
    }
    if (!card) {
      const res = me.reserved.find((r) => !('hidden' in r) && r.card.id === radarCardId);
      if (res && !('hidden' in res)) card = res.card;
    }
    if (!card) return set;
    const pay = computeCardPayment(me, card);
    for (const g of NON_GOLD_GEMS) {
      if (pay.missing[g] > 0) set.add(g);
    }
    return set;
  }, [publicState, radarCardId, inspectedCard, viewerSeat]);

  const spiralIndexMap = useMemo(() => {
    const m = new Map<string, number>();
    SPIRAL_ORDER.forEach((p, idx) => m.set(posKey(p), idx));
    return m;
  }, []);

  if (!publicState) return null;

  const me = publicState.players[viewerSeat];
  const isMyTurn = publicState.activeSeat === viewerSeat;
  const isTakeMatching = publicState.phase === 'RESOLVE_TAKE_MATCHING';
  const canInteractBoard =
    isMyTurn && (publicState.phase === 'MAIN_ACTION' || isTakeMatching);
  const matchColor =
    isTakeMatching && publicState.pendingEffects[0]?.type === 'take_matching_gem'
      ? publicState.pendingEffects[0].color
      : null;

  const validNext =
    isMyTurn && publicState.phase === 'MAIN_ACTION' && !privilegeMode && !reserveTarget
      ? getValidNextGemCells(publicState.board, selectedPositions)
      : [];
  const lineCheck =
    selectedPositions.length > 0 ? validateGemLine(publicState.board, selectedPositions) : { valid: false };
  const willPenalize =
    selectedPositions.length > 0 && lineCheck.valid
      ? willTriggerPrivilegePenalty(publicState.board, selectedPositions)
      : false;

  const excessAfterTake =
    selectedPositions.length > 0 && lineCheck.valid
      ? Math.max(0, totalGemCount(me.gems) + selectedPositions.length - 10)
      : 0;

  const refillSet = new Set(publicState.lastRefillPositions.map(posKey));
  const lastActionSet = new Set(publicState.lastActionCells.map(posKey));

  function handlePointerDown(pos: GridPos, e: React.PointerEvent) {
    if (!canInteractBoard) return;
    if (!e.isPrimary) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (privilegeMode || reserveTarget || isTakeMatching) {
      toggleSelectGem(pos);
      return;
    }
    draggingRef.current = true;
    visitedRef.current = new Set([posKey(pos)]);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
    } catch {
      // Safe fallback for iOS Safari / WebKit
    }
    toggleSelectGem(pos);
  }

  function handlePointerMove(e: React.PointerEvent) {
    if (!draggingRef.current) return;
    const st = useGameStore.getState();
    const pub = st.publicState;
    if (!pub || pub.phase !== 'MAIN_ACTION' || st.privilegeMode || st.reserveTarget) return;
    const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    const cell = el?.closest('[data-r][data-c]') as HTMLElement | null;
    if (!cell) return;
    const r = Number(cell.dataset.r);
    const c = Number(cell.dataset.c);
    const key = `${r},${c}`;
    if (visitedRef.current.has(key)) return;
    visitedRef.current.add(key);
    st.extendSelectGem([r, c]);
  }

  function handlePointerUp() {
    draggingRef.current = false;
    visitedRef.current.clear();
  }

  return (
    <section className="board-pane" aria-label="Bảng ngọc 5x5">
      {/* Floating contextual status banner (non-shifting on mobile) */}
      {reserveTarget && (
        <div className="board-float-pill info">
          <GameIcon name="gold" size={14} />
          <span>Chạm 1 viên Vàng để giữ bài</span>
          <button className="btn-pill-cancel" onClick={cancelReserve}>Hủy</button>
        </div>
      )}

      {privilegeMode && !reserveTarget && (
        <div className="board-float-pill info">
          <GameIcon name="book_open" size={13} />
          <span>Chạm 1 viên (trừ Vàng) dùng Cuộn</span>
          <button className="btn-pill-cancel" onClick={clearSelection}>Hủy</button>
        </div>
      )}

      {isTakeMatching && matchColor && (
        <div className="board-float-pill info">
          <GameIcon name={matchColor} size={14} />
          <span>Lấy thêm 1 viên {GEM_META[matchColor].label}</span>
        </div>
      )}

      {!reserveTarget && !privilegeMode && !isTakeMatching && selectedPositions.length > 0 && (willPenalize || excessAfterTake > 0 || !lineCheck.valid) && (
        <div className={`board-float-pill ${!lineCheck.valid ? 'danger' : 'warn'}`}>
          <GameIcon name={excessAfterTake > 0 ? 'pouch' : 'warning'} size={13} />
          <span>
            {!lineCheck.valid
              ? lineCheck.reason
              : willPenalize
              ? 'Phạt tặng 1 Cuộn cho đối thủ!'
              : `Vượt 10 ngọc (phải trả ${excessAfterTake} viên)`}
          </span>
        </div>
      )}

      <div
        className="gem-board-wrap"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {publicState.board.map((row, r) =>
          row.map((gem, c) => {
            const pos: GridPos = [r, c];
            const key = posKey(pos);
            const selIdx = selectedPositions.findIndex((p) => samePos(p, pos));
            const isSelected = selIdx !== -1;
            const isValidNext = selectedPositions.length > 0 && validNext.some((v) => samePos(v, pos));
            const isGoldTarget = Boolean(reserveTarget && gem === 'gold');
            const isPrivTarget = Boolean(privilegeMode && gem && gem !== 'gold');
            const isMatchTarget = Boolean(isTakeMatching && gem === matchColor);
            const isLastAction = lastActionSet.has(key);
            const isCenter = r === 2 && c === 2;
            const shouldDim =
              gem !== null &&
              ((reserveTarget && gem !== 'gold') ||
                (privilegeMode && gem === 'gold') ||
                (isTakeMatching && gem !== matchColor) ||
                (!reserveTarget &&
                  !privilegeMode &&
                  !isTakeMatching &&
                  selectedPositions.length > 0 &&
                  !isSelected &&
                  !isValidNext));

            const isRefill = refillSet.has(key);
            const spiralOrderIdx = spiralIndexMap.get(key) ?? 0;
            const cellTheme = gem ? BOARD_CELL_THEME[gem] : null;

            return (
              <button
                key={key}
                data-r={r}
                data-c={c}
                disabled={!canInteractBoard || gem === null}
                onPointerDown={(e) => handlePointerDown(pos, e)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggleSelectGem(pos);
                  }
                }}
                style={{
                  ...(cellTheme && !isSelected
                    ? {
                        background: cellTheme.bg,
                        borderColor: cellTheme.border,
                        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.16), 0 0 8px ${cellTheme.glow}`,
                      }
                    : undefined),
                  ...(isRefill ? { animationDelay: `${spiralOrderIdx * 24}ms` } : undefined),
                }}
                className={[
                  'gem-cell',
                  gem ? `gem-cell-${gem}` : 'empty',
                  isCenter && !gem ? 'center-spiral' : '',
                  isSelected ? 'selected' : '',
                  isSelected && willPenalize ? 'penalty-warning' : '',
                  isValidNext || isMatchTarget ? 'valid-next' : '',
                  isGoldTarget ? 'gold-target' : '',
                  isPrivTarget ? 'priv-target' : '',
                  isLastAction && !isSelected ? 'last-action-cell' : '',
                  shouldDim ? 'dimmed' : '',
                  isRefill ? 'refill-pop' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-label={gem ? `${GEM_META[gem].label} (${r},${c})` : 'Ô trống'}
              >
                {gem ? (
                  <GemToken gem={gem} showWishlistDot={radarColors.has(gem)} />
                ) : isCenter ? (
                  <span className="spiral-center-mark" aria-hidden="true">
                    <GameIcon name="arrow_clockwise" size={14} />
                  </span>
                ) : null}
                {isSelected && (
                  <span className={`gem-order-num ${willPenalize ? 'penalty' : ''}`}>
                    {selIdx + 1}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Inline confirm action strip shown on Desktop >= 1024px (mobile uses bottom Thumb Dock CTA) */}
      {selectedPositions.length > 0 && !privilegeMode && !reserveTarget && (
        <div className={`desktop-board-confirm ${willPenalize || excessAfterTake > 0 ? 'warn' : ''}`}>
          <span>
            {willPenalize
              ? 'Cảnh báo: Sẽ tặng Cuộn cho đối thủ!'
              : !lineCheck.valid
              ? lineCheck.reason
              : `Đã chọn ${selectedPositions.length} viên`}
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="btn btn-sm" style={{ flex: '0 0 auto' }} onClick={clearSelection}>
              Bỏ
            </button>
            <button
              className="btn btn-sm btn-buy"
              style={{ flex: '0 0 auto' }}
              disabled={!lineCheck.valid}
              onClick={() => submitAction({ type: 'TAKE_GEMS', positions: selectedPositions })}
            >
              Xác nhận lấy ({selectedPositions.length})
            </button>
          </div>
        </div>
      )}

      {/* Compact Move Log visible on Desktop right column only */}
      {moveLog.length > 0 && (
        <button className="desktop-log-ticker" onClick={() => setShowLogPanel(true)}>
          {moveLog.slice(0, 3).map((entry, idx) => (
            <span key={entry.id} style={{ opacity: idx === 0 ? 1 : 0.68 }}>
              · {entry.text}
            </span>
          ))}
        </button>
      )}
    </section>
  );
}
