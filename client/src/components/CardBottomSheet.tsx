import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  NON_GOLD_GEMS,
  computeCardPayment,
  enumerateAllGemLines,
  findGemsOfType,
} from '@royal-gem/shared';
import { ABILITY_META, CARD_THEME, GEM_META } from '../constants';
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
  const theme = CARD_THEME[card.bonus];
  const isRegular = card.bonus !== 'copy_color' && card.bonus !== 'none';

  return (
    <div className="backdrop" onClick={() => setInspectedCard(null)}>
      <div className="bottom-sheet" onClick={(e) => e.stopPropagation()}>
        {/* Zoomed Illustrated Jewel Card Showcase */}
        <div
          className={`sheet-card-showcase card-tier-${card.tier}`}
          style={{
            background: theme.bgGradient,
            borderColor: canBuy ? '#22C55E' : theme.border,
            boxShadow: canBuy
              ? `0 0 18px rgba(34, 197, 94, 0.35), inset 0 1px 0 rgba(255,255,255,0.2)`
              : `0 6px 18px ${theme.glow}, inset 0 1px 0 rgba(255,255,255,0.16)`,
          }}
        >
          <span
            className="card-top-stripe"
            style={{
              height: 4,
              background:
                card.bonus === 'copy_color'
                  ? 'linear-gradient(90deg, #EF4444, #3B82F6, #10B981, #FACC15, #C084FC)'
                  : theme.accent,
            }}
            aria-hidden="true"
          />

          <div className="sheet-card-art" aria-hidden="true">
            {card.bonus === 'copy_color' ? (
              <div className="sheet-copy-cluster">
                <img src="/assets/gems/ruby.webp" alt="" draggable={false} />
                <img src="/assets/gems/sapphire.webp" alt="" draggable={false} />
                <img src="/assets/gems/emerald.webp" alt="" draggable={false} />
              </div>
            ) : card.bonus === 'none' ? (
              <div className="sheet-single-art">
                <img src="/assets/gems/gold_coin.webp" alt="" className="sheet-gem-lg" draggable={false} />
                <img src="/assets/ui/award.webp" alt="" className="sheet-wm-lg" draggable={false} />
              </div>
            ) : (
              <div className="sheet-single-art">
                {GEM_META[card.bonus].chipImg && (
                  <img
                    src={GEM_META[card.bonus].chipImg}
                    alt=""
                    className="sheet-chip-lg"
                    draggable={false}
                  />
                )}
                <img
                  src={GEM_META[card.bonus].img}
                  alt=""
                  className="sheet-gem-lg"
                  draggable={false}
                />
                <img
                  src={`/assets/ui/${GEM_META[card.bonus].shapeIcon}.webp`}
                  alt=""
                  className="sheet-wm-lg"
                  draggable={false}
                />
              </div>
            )}
          </div>

          <div className="sheet-card-content">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="sheet-tier-pill">
                    Cấp {card.tier} {fromReserved ? '· Đang giữ' : ''}
                  </span>
                  <span className="sheet-color-pill" style={{ borderColor: theme.accent }}>
                    {isRegular && (
                      <GameIcon name={GEM_META[card.bonus].shapeIcon} size={10} white />
                    )}
                    {theme.label}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 28, fontWeight: 900, lineHeight: 1, color: '#fff' }}>
                    {card.points} <span style={{ fontSize: 13, fontWeight: 700, opacity: 0.85 }}>Điểm</span>
                  </span>
                  {card.crowns > 0 && (
                    <span className="sheet-crown-pill">
                      <GameIcon name="crown_a" size={16} /> +{card.crowns} VM
                    </span>
                  )}
                </div>
              </div>

              <button
                className="icon-btn-sm"
                style={{ background: 'rgba(11,16,27,0.72)' }}
                onClick={() => setInspectedCard(null)}
                aria-label="Đóng"
              >
                <GameIcon name="cross" size={15} />
              </button>
            </div>

            <div className="sheet-bonus-line">
              {card.bonus === 'copy_color' ? (
                <>
                  <GameIcon name="cards_shuffle" size={16} />
                  <span>Giảm giá +1 theo màu gốc bạn chọn</span>
                </>
              ) : card.bonus === 'none' ? (
                <span style={{ color: '#fde68a' }}>Thẻ trung lập (không có màu bonus)</span>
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
              <div key={ab} className="sheet-ability-line">
                <GameIcon name={ABILITY_META[ab].icon} size={14} />
                <span>
                  <strong>{ABILITY_META[ab].label}:</strong> {ABILITY_META[ab].desc}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Detailed Color-Coded Cost Breakdown */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
            Chi phí thanh toán{' '}
            {payment.goldUsed > 0 ? `(dùng ${payment.goldUsed} Vàng bù thiếu)` : ''}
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
                  className="sheet-cost-pill"
                  style={{
                    background: GEM_META[g].softBg,
                    borderColor: miss > 0 ? 'var(--danger)' : GEM_META[g].color,
                  }}
                >
                  <GameIcon name={g} size={16} />
                  <GameIcon name={GEM_META[g].shapeIcon} size={10} white />
                  <span>
                    {net}
                    {discount > 0 ? ` (-${discount})` : ''}
                  </span>
                  {miss > 0 && <span style={{ color: '#fca5a5' }}>thiếu {miss}</span>}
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
                  : 'Gom dần qua nhiều lượt hoặc Giữ bài (+1 Vàng).'}
              </span>
              <button
                className="btn btn-sm btn-primary"
                style={{ flex: '0 0 auto' }}
                onClick={() => pinWishlistAndShowBoard(card.id)}
              >
                Đánh Dấu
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
            <GameIcon name="checkmark" size={16} dark /> Mua Ngay
          </button>
          {!fromReserved && (
            <button
              className="btn btn-gold"
              disabled={!canReserve}
              onClick={() => beginReserveCard({ cardId: card.id })}
            >
              <GameIcon name="lock_closed" size={15} dark /> Giữ +1 Vàng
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
