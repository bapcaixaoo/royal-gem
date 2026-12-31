import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  NON_GOLD_GEMS,
  computeCardPayment,
  enumerateAllGemLines,
  findGemsOfType,
} from '@royal-gem/shared';
import { ABILITY_META, GEM_META } from '../constants';
import { useGameStore } from '../store/gameStore';
import { GameIcon } from './GameIcon';

export function CardBottomSheet() {
  const {
    publicState,
    inspectedCard,
    mySeat,
    mode,
    wishlistCardId,
    setInspectedCard,
    toggleWishlist,
    pinWishlistAndShowBoard,
    beginReserveCard,
    submitAction,
  } = useGameStore(
    useShallow((s) => ({
      publicState: s.publicState,
      inspectedCard: s.inspectedCard,
      mySeat: s.mySeat,
      mode: s.mode,
      wishlistCardId: s.wishlistCardId,
      setInspectedCard: s.setInspectedCard,
      toggleWishlist: s.toggleWishlist,
      pinWishlistAndShowBoard: s.pinWishlistAndShowBoard,
      beginReserveCard: s.beginReserveCard,
      submitAction: s.submitAction,
    }))
  );

  const viewerSeat = mode === 'local' ? publicState?.activeSeat ?? 0 : mySeat;

  // Smart Radar: check if all missing gems for this card can be grabbed in 1 valid straight line
  const canCollectInOneLine = useMemo(() => {
    if (!publicState || !inspectedCard) return false;
    const me = publicState.players[viewerSeat];
    const pay = computeCardPayment(me, inspectedCard.card);
    if (pay.canAfford || pay.totalMissing === 0 || pay.totalMissing > 3) return false;
    const lines = enumerateAllGemLines(publicState.board);
    for (const line of lines) {
      if (line.length < pay.totalMissing) continue;
      const avail: Record<string, number> = {};
      for (const [r, c] of line) {
        const g = publicState.board[r][c];
        if (g) avail[g] = (avail[g] ?? 0) + 1;
      }
      let ok = true;
      for (const g of NON_GOLD_GEMS) {
        if ((avail[g] ?? 0) < pay.missing[g]) {
          ok = false;
          break;
        }
      }
      if (ok) return true;
    }
    return false;
  }, [publicState, inspectedCard, viewerSeat]);

  if (!inspectedCard || !publicState) return null;

  const { card, fromReserved } = inspectedCard;
  const me = publicState.players[viewerSeat];
  const isMyTurn = publicState.activeSeat === viewerSeat && publicState.phase === 'MAIN_ACTION';
  const payment = computeCardPayment(me, card);
  const canBuy = isMyTurn && payment.canAfford;
  const hasGold = findGemsOfType(publicState.board, 'gold').length > 0;
  const canReserve = isMyTurn && !fromReserved && hasGold && me.reserved.length < 3;
  const isWish = wishlistCardId === card.id;

  return (
    <div className="backdrop" onClick={() => setInspectedCard(null)}>
      <div className="bottom-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                padding: '3px 8px',
                borderRadius: 8,
                background: 'var(--surface-elevated)',
                border: '1px solid var(--border)',
                fontSize: 12,
                fontWeight: 800,
              }}
            >
              Cấp {card.tier} {fromReserved ? '(Đang giữ)' : ''}
            </span>
            <span style={{ fontSize: 18, fontWeight: 900, color: '#fff' }}>
              {card.points} Điểm
            </span>
            {card.crowns > 0 && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: 'var(--gold)', fontWeight: 800 }}>
                <GameIcon name="crown_a" size={16} /> +{card.crowns}
              </span>
            )}
          </div>
          <button className="icon-btn" onClick={() => setInspectedCard(null)} aria-label="Đóng">
            <GameIcon name="cross" size={16} />
          </button>
        </div>

        {/* Bonus & Abilities */}
        <div
          style={{
            background: 'var(--surface-card)',
            border: '1px solid var(--border)',
            borderRadius: 12,
            padding: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700 }}>
            {card.bonus === 'copy_color' ? (
              <>
                <GameIcon name="cards_shuffle" size={16} />
                <span>Giảm giá +1 theo màu gốc bạn chọn</span>
              </>
            ) : card.bonus === 'none' ? (
              <span style={{ color: 'var(--text-muted)' }}>Thẻ trung lập (không có màu bonus)</span>
            ) : (
              <>
                <GameIcon name={card.bonus} size={18} />
                <span>
                  Giảm giá vĩnh viễn +{card.bonusAmount} {GEM_META[card.bonus].label}
                </span>
              </>
            )}
          </div>

          {card.abilities.map((ab) => (
            <div key={ab} style={{ display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: 12.5, color: 'var(--affordable)' }}>
              <GameIcon name={ABILITY_META[ab].icon} size={15} />
              <span>
                <strong>{ABILITY_META[ab].label}:</strong> {ABILITY_META[ab].desc}
              </span>
            </div>
          ))}
        </div>

        {/* Detailed Cost Breakdown */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
            Chi phí thanh toán {payment.goldUsed > 0 ? `(dùng ${payment.goldUsed} Vàng bù thiếu)` : ''}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {NON_GOLD_GEMS.map((g) => {
              const raw = card.cost[g];
              if (raw <= 0) return null;
              const discount = g === 'pearl' ? 0 : me.bonuses[g];
              const net = Math.max(0, raw - discount);
              const miss = payment.missing[g];
              return (
                <div
                  key={g}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '4px 8px',
                    borderRadius: 9,
                    background: 'var(--surface-card)',
                    border: `1px solid ${miss > 0 ? 'var(--danger)' : GEM_META[g].color}`,
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  <GameIcon name={g} size={16} />
                  <span>
                    {net}
                    {discount > 0 ? ` (-${discount})` : ''}
                  </span>
                  {miss > 0 && <span style={{ color: 'var(--danger)' }}>thiếu {miss}</span>}
                </div>
              );
            })}
          </div>
          {payment.blockedReason && (
            <div style={{ fontSize: 12, color: 'var(--warn)', fontWeight: 700 }}>
              {payment.blockedReason}
            </div>
          )}

          {/* Smart 1-Line Gem Radar */}
          {!payment.canAfford && payment.totalMissing > 0 && (
            <div
              className={`context-bar ${canCollectInOneLine ? 'info' : ''}`}
              style={{ maxWidth: '100%' }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5 }}>
                <GameIcon name={canCollectInOneLine ? 'emote_idea' : 'diamond'} size={14} />
                {canCollectInOneLine
                  ? 'Có thể bốc đủ trong 1 đường thẳng trên bảng!'
                  : 'Cần gom dần qua nhiều lượt hoặc Giữ bài (+1 Vàng).'}
              </span>
              <button
                className="btn btn-sm btn-primary"
                style={{ flex: '0 0 auto' }}
                onClick={() => pinWishlistAndShowBoard(card.id)}
              >
                Xem Bảng
              </button>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className="btn btn-buy"
            disabled={!canBuy}
            onClick={() => submitAction({ type: 'BUY_CARD', cardId: card.id, fromReserved })}
          >
            <GameIcon name="checkmark" size={16} /> Mua Ngay
          </button>
          {!fromReserved && (
            <button
              className="btn btn-gold"
              disabled={!canReserve}
              onClick={() => beginReserveCard({ cardId: card.id })}
            >
              <GameIcon name="lock_closed" size={15} /> Giữ +1 Vàng
            </button>
          )}
        </div>

        <button
          className="btn btn-sm"
          style={{ borderColor: isWish ? 'var(--gold)' : undefined }}
          onClick={() => toggleWishlist(card.id)}
        >
          <GameIcon name="star" size={14} />
          {isWish ? 'Bỏ đánh dấu mục tiêu' : 'Đánh dấu mục tiêu (hiện chấm trên bảng)'}
        </button>
      </div>
    </div>
  );
}
