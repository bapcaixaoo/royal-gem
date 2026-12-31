import { useMemo, useRef } from 'react';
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
import { GEM_META } from '../constants';
import { useGameStore } from '../store/gameStore';
import { GameIcon } from './GameIcon';
import { GemToken } from './GemToken';

export function GemBoard5x5({ className = '' }: { className?: string }) {
  const {
    publicState,
    mySeat,
    mode,
    hintEnabled,
    selectedPositions,
    privilegeMode,
    reserveTarget,
    inspectedCard,
    wishlistCardId,
    toggleSelectGem,
    clearSelection,
    cancelReserve,
    submitAction,
  } = useGameStore(
    useShallow((s) => ({
      publicState: s.publicState,
      mySeat: s.mySeat,
      mode: s.mode,
      hintEnabled: s.hintEnabled,
      selectedPositions: s.selectedPositions,
      privilegeMode: s.privilegeMode,
      reserveTarget: s.reserveTarget,
      inspectedCard: s.inspectedCard,
      wishlistCardId: s.wishlistCardId,
      toggleSelectGem: s.toggleSelectGem,
      clearSelection: s.clearSelection,
      cancelReserve: s.cancelReserve,
      submitAction: s.submitAction,
    }))
  );

  const draggingRef = useRef(false);
  const visitedRef = useRef<Set<string>>(new Set());

  const viewerSeat = mode === 'local' ? publicState?.activeSeat ?? 0 : mySeat;

  // Smart Gem Radar: highlight missing gem colors for the currently inspected OR pinned card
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

  const showBeginnerTip =
    mode === 'bot' &&
    hintEnabled &&
    isMyTurn &&
    publicState.phase === 'MAIN_ACTION' &&
    publicState.turnNumber <= 4 &&
    selectedPositions.length === 0 &&
    !privilegeMode &&
    !reserveTarget;

  function handlePointerDown(pos: GridPos, e: React.PointerEvent) {
    if (!isMyTurn) return;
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
    if (!draggingRef.current || !isMyTurn || privilegeMode || reserveTarget || isTakeMatching) return;
    const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    const cell = el?.closest('[data-r][data-c]') as HTMLElement | null;
    if (!cell) return;
    const r = Number(cell.dataset.r);
    const c = Number(cell.dataset.c);
    const key = `${r},${c}`;
    if (visitedRef.current.has(key)) return;
    visitedRef.current.add(key);
    const pos: GridPos = [r, c];
    const nextCheck = validateGemLine(publicState!.board, [...selectedPositions, pos]);
    if (nextCheck.valid) {
      toggleSelectGem(pos);
    }
  }

  function handlePointerUp() {
    draggingRef.current = false;
    visitedRef.current.clear();
  }

  return (
    <div className={`board-pane ${className}`.trim()}>
      {/* Smart Beginner Tip (Turns 1-2 only, auto-hides) */}
      {showBeginnerTip && (
        <div className="beginner-tip">
          <GameIcon name="emote_idea" size={14} />
          <span>
            {publicState.turnNumber <= 2
              ? 'Mẹo: Chạm hoặc vuốt chọn 2-3 viên thẳng hàng liền kề (tránh 3 cùng màu).'
              : 'Mẹo: Chạm 1 thẻ bài để xem Radar viên ngọc đang thiếu ngay trên bảng!'}
          </span>
        </div>
      )}

      {/* Contextual hint/confirm strip above board */}
      {reserveTarget && (
        <div className="context-bar info">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <GameIcon name="gold" size={16} /> Chạm 1 viên Vàng để giữ bài!
          </span>
          <button className="btn btn-sm" style={{ flex: '0 0 auto' }} onClick={cancelReserve}>
            Hủy
          </button>
        </div>
      )}

      {privilegeMode && !reserveTarget && (
        <div className="context-bar info">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <GameIcon name="book_open" size={15} /> Chạm 1 viên ngọc (trừ Vàng) để dùng Cuộn
          </span>
          <button className="btn btn-sm" style={{ flex: '0 0 auto' }} onClick={clearSelection}>
            Hủy
          </button>
        </div>
      )}

      {isTakeMatching && matchColor && (
        <div className="context-bar info">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <GameIcon name={matchColor} size={15} /> Lấy thêm 1 viên {GEM_META[matchColor].label}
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

            return (
              <button
                key={key}
                data-r={r}
                data-c={c}
                disabled={!isMyTurn || gem === null}
                onPointerDown={(e) => handlePointerDown(pos, e)}
                style={isRefill ? { animationDelay: `${spiralOrderIdx * 24}ms` } : undefined}
                className={[
                  'gem-cell',
                  gem === null ? 'empty' : '',
                  isSelected ? 'selected' : '',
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
                {gem && (
                  <GemToken
                    gem={gem}
                    size={42}
                    showWishlistDot={radarColors.has(gem)}
                  />
                )}
                {isSelected && <span className="gem-order-num">{selIdx + 1}</span>}
              </button>
            );
          })
        )}
      </div>

      {/* Selection confirm / penalty & over-cap warning bar */}
      {selectedPositions.length > 0 && !privilegeMode && !reserveTarget && (
        <div className={`context-bar ${willPenalize || excessAfterTake > 0 ? 'warn' : ''}`}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
            {willPenalize && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11 }}>
                <GameIcon name="warning" size={14} /> Sẽ tặng Cuộn cho đối thủ!
              </span>
            )}
            {excessAfterTake > 0 && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11 }}>
                <GameIcon name="pouch" size={13} /> Vượt 10 ngọc (phải trả {excessAfterTake} viên)
              </span>
            )}
            {!willPenalize && excessAfterTake === 0 && !lineCheck.valid && (
              <span style={{ color: 'var(--danger)', fontSize: 11 }}>{lineCheck.reason}</span>
            )}
            {!willPenalize && excessAfterTake === 0 && lineCheck.valid && (
              <span>Đã chọn {selectedPositions.length} viên</span>
            )}
          </div>
          <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
            <button className="btn btn-sm" style={{ flex: '0 0 auto' }} onClick={clearSelection}>
              Bỏ
            </button>
            <button
              className="btn btn-sm btn-buy"
              style={{ flex: '0 0 auto' }}
              disabled={!lineCheck.valid}
              onClick={() => submitAction({ type: 'TAKE_GEMS', positions: selectedPositions })}
            >
              Lấy ({selectedPositions.length})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
