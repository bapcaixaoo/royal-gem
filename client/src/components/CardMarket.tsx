import { useShallow } from 'zustand/react/shallow';
import {
  NON_GOLD_GEMS,
  computeCardPayment,
  findGemsOfType,
  type CardDef,
  type CardTier,
} from '@royal-gem/shared';
import { ABILITY_META, CARD_THEME, GEM_META } from '../constants';
import { useGameStore } from '../store/gameStore';
import { GameIcon } from './GameIcon';

function tierBackSrc(tier: CardTier): string {
  return `/assets/cards/back_t${tier}.webp`;
}

export function CardMarket() {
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

  function renderCardArtwork(card: CardDef) {
    if (card.bonus === 'copy_color') {
      return (
        <div className="card-art-bg copy" aria-hidden="true">
          <img src="/assets/gems/ruby.webp" alt="" className="copy-gem g1" draggable={false} />
          <img src="/assets/gems/sapphire.webp" alt="" className="copy-gem g2" draggable={false} />
          <img src="/assets/gems/emerald.webp" alt="" className="copy-gem g3" draggable={false} />
        </div>
      );
    }
    if (card.bonus === 'none') {
      return (
        <div className="card-art-bg neutral" aria-hidden="true">
          <img src="/assets/gems/gold_coin.webp" alt="" className="card-art-gem" draggable={false} />
          <img src="/assets/ui/award.webp" alt="" className="card-art-watermark" draggable={false} />
        </div>
      );
    }
    const meta = GEM_META[card.bonus];
    return (
      <div className="card-art-bg" aria-hidden="true">
        {meta.chipImg && (
          <img src={meta.chipImg} alt="" className="card-art-chip" draggable={false} />
        )}
        <img src={meta.img} alt="" className="card-art-gem" draggable={false} />
        <img
          src={`/assets/ui/${meta.shapeIcon}.webp`}
          alt=""
          className="card-art-watermark"
          draggable={false}
        />
      </div>
    );
  }

  function renderCard(card: CardDef) {
    const payment = computeCardPayment(me, card);
    const affordable = payment.canAfford && isMyTurn;
    const isWish = wishlistCardId === card.id;
    const isNewlyRevealed = publicState!.newlyRevealedCardIds.includes(card.id);
    const theme = CARD_THEME[card.bonus];
    const isRegular = card.bonus !== 'copy_color' && card.bonus !== 'none';

    return (
      <button
        key={card.id}
        className={[
          'market-card',
          `card-theme-${card.bonus}`,
          `card-tier-${card.tier}`,
          affordable ? 'affordable' : '',
          isWish ? 'wishlist' : '',
          showHint && affordable ? 'hint-glow' : '',
          isNewlyRevealed ? 'card-reveal-in' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        style={{
          background: theme.bgGradient,
          borderColor: affordable ? '#22C55E' : isWish ? '#FACC15' : theme.border,
          boxShadow: affordable
            ? `0 0 0 1.5px #22C55E, 0 0 11px rgba(34, 197, 94, 0.48), inset 0 1px 0 rgba(255,255,255,0.18)`
            : isWish
            ? `0 0 0 1px #FACC15, 0 0 10px rgba(250, 204, 21, 0.36)`
            : `inset 0 1px 0 rgba(255,255,255,0.14), 0 2px 6px rgba(0,0,0,0.34)`,
        }}
        onClick={() => setInspectedCard({ card, fromReserved: false })}
        aria-label={`Thẻ cấp ${card.tier} ${theme.label} ${card.points} điểm`}
      >
        <span
          className="card-top-stripe"
          style={{
            background:
              card.bonus === 'copy_color'
                ? 'linear-gradient(90deg, #EF4444, #3B82F6, #10B981, #FACC15, #C084FC)'
                : theme.accent,
          }}
          aria-hidden="true"
        />

        {renderCardArtwork(card)}

        {affordable && <span className="afford-dot" aria-label="Đủ tiền mua" />}

        <div className="card-top">
          <span className="card-points" style={{ opacity: card.points > 0 ? 1 : 0.45 }}>
            {card.points > 0 ? card.points : '0'}
          </span>

          <div className="card-top-right">
            {card.crowns > 0 && (
              <span className="card-crown-badge">
                <GameIcon name="crown_a" size={10} />
                {card.crowns > 1 ? card.crowns : ''}
              </span>
            )}
            {card.bonus !== 'none' && (
              <span
                className="card-bonus-crest"
                style={{
                  background: theme.badgeBg,
                  borderColor: theme.accent,
                  boxShadow: `0 0 6px ${theme.glow}`,
                }}
              >
                {card.bonus === 'copy_color' ? (
                  <GameIcon name="cards_shuffle" size={10} />
                ) : card.bonusAmount > 1 ? (
                  <span className="card-bonus-multi">+{card.bonusAmount}</span>
                ) : isRegular ? (
                  <GameIcon name={GEM_META[card.bonus].shapeIcon} size={9} white />
                ) : null}
              </span>
            )}
          </div>
        </div>

        <div className="card-bottom">
          <div className="card-costs">
            {NON_GOLD_GEMS.map((g) => {
              const amt = card.cost[g];
              if (amt <= 0) return null;
              return (
                <span
                  key={g}
                  className="cost-dot"
                  style={{
                    background: GEM_META[g].bg,
                    borderColor: GEM_META[g].color,
                  }}
                >
                  {amt}
                </span>
              );
            })}
          </div>
          {card.abilities.length > 0 && (
            <span className="card-ability-row">
              {card.abilities.map((ab) => (
                <span key={ab} className="card-ability-badge">
                  <GameIcon name={ABILITY_META[ab].icon} size={9} />
                </span>
              ))}
            </span>
          )}
        </div>

        {isWish && (
          <span className="wish-pin" aria-label="Mục tiêu mong muốn">
            <GameIcon name="star" size={8} dark />
          </span>
        )}
      </button>
    );
  }

  return (
    <section className="market-pane" aria-label="Chợ thẻ phát triển">
      {([3, 2, 1] as CardTier[]).map((tier) => (
        <div key={tier} className={`tier-row tier-${tier}`}>
          <button
            className={`deck-card deck-tier-${tier}`}
            disabled={!canReserve || publicState.deckCounts[tier] === 0}
            onClick={() => beginReserveCard({ deckTier: tier })}
            aria-label={`Rút úp giữ bài Cấp ${tier}`}
          >
            <img src={tierBackSrc(tier)} alt={`Mặt lưng Cấp ${tier}`} draggable={false} />
            <span className="deck-badge">C{tier}</span>
            <span className="deck-count">{publicState.deckCounts[tier]}</span>
          </button>

          <div className={tier === 1 ? 'tier-cards-scroll' : `tier-cards-grid cols-${tier === 3 ? 3 : 4}`}>
            {publicState.market[tier].map(renderCard)}
          </div>
        </div>
      ))}
    </section>
  );
}
