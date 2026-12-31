import { useShallow } from 'zustand/react/shallow';
import {
  NON_GOLD_GEMS,
  computeCardPayment,
  findGemsOfType,
  type CardDef,
  type CardTier,
} from '@royal-gem/shared';
import { ABILITY_META, GEM_META } from '../constants';
import { useGameStore } from '../store/gameStore';
import { GameIcon } from './GameIcon';

function tierBackSrc(tier: CardTier): string {
  return `/assets/cards/back_t${tier}.webp`;
}

export function CardMarket({ className = '' }: { className?: string }) {
  const {
    publicState,
    mySeat,
    mode,
    hintEnabled,
    wishlistCardId,
    setInspectedCard,
    beginReserveCard,
  } = useGameStore(
    useShallow((s) => ({
      publicState: s.publicState,
      mySeat: s.mySeat,
      mode: s.mode,
      hintEnabled: s.hintEnabled,
      wishlistCardId: s.wishlistCardId,
      setInspectedCard: s.setInspectedCard,
      beginReserveCard: s.beginReserveCard,
    }))
  );

  if (!publicState) return null;

  const viewerSeat = mode === 'local' ? publicState.activeSeat : mySeat;
  const me = publicState.players[viewerSeat];
  const isMyTurn = publicState.activeSeat === viewerSeat && publicState.phase === 'MAIN_ACTION';
  const hasGold = findGemsOfType(publicState.board, 'gold').length > 0;
  const canReserve = isMyTurn && hasGold && me.reserved.length < 3;
  const showHint = mode === 'bot' && hintEnabled && publicState.turnNumber <= 6 && isMyTurn;

  function renderCard(card: CardDef) {
    const payment = computeCardPayment(me, card);
    const affordable = payment.canAfford && isMyTurn;
    const isWish = wishlistCardId === card.id;
    const isNewlyRevealed = publicState!.newlyRevealedCardIds.includes(card.id);
    const bonusColor =
      card.bonus === 'copy_color'
        ? '#E879F9'
        : card.bonus === 'none'
        ? '#94A3B8'
        : GEM_META[card.bonus].color;

    return (
      <button
        key={card.id}
        className={`market-card ${affordable ? 'affordable' : ''} ${isWish ? 'wishlist' : ''} ${
          showHint && affordable ? 'hint-glow' : ''
        } ${isNewlyRevealed ? 'card-reveal-in' : ''}`}
        onClick={() => setInspectedCard({ card, fromReserved: false })}
      >
        {affordable && <span className="afford-tag">Mua</span>}
        <div className="card-top">
          <span className="card-points" style={{ opacity: card.points > 0 ? 1 : 0.3 }}>
            {card.points > 0 ? card.points : '·'}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            {card.bonus !== 'none' && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 17,
                  height: 17,
                  borderRadius: '50%',
                  background: bonusColor,
                  border: '1px solid rgba(255,255,255,0.45)',
                  fontSize: 9,
                  fontWeight: 900,
                  color: '#0B101B',
                }}
              >
                {card.bonus === 'copy_color' ? '?' : card.bonusAmount > 1 ? `+${card.bonusAmount}` : ''}
                {card.bonus !== 'copy_color' && card.bonusAmount === 1 && (
                  <GameIcon name={GEM_META[card.bonus].shapeIcon} size={10} white />
                )}
              </span>
            )}
          </div>
        </div>

        <div className="card-mid">
          {card.crowns > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 1, fontSize: 10, color: 'var(--gold)', fontWeight: 800 }}>
              <GameIcon name="crown_a" size={11} />
              {card.crowns > 1 ? card.crowns : ''}
            </span>
          )}
          {card.abilities.map((ab) => (
            <GameIcon key={ab} name={ABILITY_META[ab].icon} size={12} />
          ))}
        </div>

        <div className="card-costs">
          {NON_GOLD_GEMS.map((g) => {
            const amt = card.cost[g];
            if (amt <= 0) return null;
            return (
              <span
                key={g}
                className="cost-dot"
                style={{ background: GEM_META[g].bg, borderColor: GEM_META[g].color }}
              >
                {amt}
              </span>
            );
          })}
        </div>

        {isWish && (
          <span className="wish-pin" aria-label="Mục tiêu mong muốn">
            <GameIcon name="star" size={9} />
          </span>
        )}
      </button>
    );
  }

  return (
    <div className={`market-pane ${className}`.trim()}>
      {([3, 2, 1] as CardTier[]).map((tier) => (
        <div key={tier} className="tier-row">
          <button
            className="deck-card"
            disabled={!canReserve || publicState.deckCounts[tier] === 0}
            onClick={() => beginReserveCard({ deckTier: tier })}
            title={`Rút úp giữ bài Cấp ${tier}`}
          >
            <img src={tierBackSrc(tier)} alt={`Cấp ${tier}`} draggable={false} />
            <span className="deck-badge">C{tier} · {publicState.deckCounts[tier]}</span>
          </button>
          <div className="h-scroll" style={{ flex: 1 }}>
            {publicState.market[tier].map(renderCard)}
          </div>
        </div>
      ))}
    </div>
  );
}
