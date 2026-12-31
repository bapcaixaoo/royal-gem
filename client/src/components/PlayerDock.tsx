import { useShallow } from 'zustand/react/shallow';
import {
  ALL_GEMS,
  getPlayerThreats,
  hasEmptyCell,
  totalGemCount,
} from '@royal-gem/shared';
import { GEM_META, REGULAR_GEM_LIST } from '../constants';
import { useGameStore } from '../store/gameStore';
import { GameIcon } from './GameIcon';

export function PlayerDock() {
  const {
    publicState,
    mySeat,
    mode,
    privilegeMode,
    undoCount,
    togglePrivilegeMode,
    undoLastTurn,
    submitAction,
    setInspectedCard,
  } = useGameStore(
    useShallow((s) => ({
      publicState: s.publicState,
      mySeat: s.mySeat,
      mode: s.mode,
      privilegeMode: s.privilegeMode,
      undoCount: s.undoStack.length,
      togglePrivilegeMode: s.togglePrivilegeMode,
      undoLastTurn: s.undoLastTurn,
      submitAction: s.submitAction,
      setInspectedCard: s.setInspectedCard,
    }))
  );

  if (!publicState) return null;

  const viewerSeat = mode === 'local' ? publicState.activeSeat : mySeat;
  const me = publicState.players[viewerSeat];
  const threats = getPlayerThreats(me);
  const gemTotal = totalGemCount(me.gems);
  const isMyTurn = publicState.activeSeat === viewerSeat && publicState.phase === 'MAIN_ACTION';
  const canRefill = isMyTurn && publicState.bagCount > 0 && hasEmptyCell(publicState.board);
  const canUsePriv = isMyTurn && me.privileges > 0;

  return (
    <footer className="player-dock">
      {/* 3 Win-Path Progress Bars */}
      <div className="dock-progress-row">
        <div className={`win-meter ${threats.prestige ? 'threat' : ''}`}>
          <div className="win-meter-top">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <GameIcon name="star" size={11} /> Điểm
            </span>
            <span>{me.prestige}/20</span>
          </div>
          <div className="win-meter-bar">
            <div
              className="win-meter-fill"
              style={{
                width: `${Math.min(100, (me.prestige / 20) * 100)}%`,
                background: 'var(--cta)',
              }}
            />
          </div>
        </div>

        <div className={`win-meter ${threats.crowns ? 'threat' : ''}`}>
          <div className="win-meter-top">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <GameIcon name="crown_a" size={11} /> VM
            </span>
            <span>{me.crowns}/10</span>
          </div>
          <div className="win-meter-bar">
            <div
              className="win-meter-fill"
              style={{
                width: `${Math.min(100, (me.crowns / 10) * 100)}%`,
                background: 'var(--gold)',
              }}
            />
          </div>
        </div>

        <div className={`win-meter ${threats.monochrome ? 'threat' : ''}`}>
          <div className="win-meter-top">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <GameIcon name="award" size={11} /> Độc Tôn
            </span>
            <span>{threats.maxMonochrome}/10</span>
          </div>
          <div className="win-meter-bar">
            <div
              className="win-meter-fill"
              style={{
                width: `${Math.min(100, (threats.maxMonochrome / 10) * 100)}%`,
                background: 'var(--affordable)',
              }}
            />
          </div>
        </div>
      </div>

      {/* Bonuses & Gems Inventory */}
      <div className="dock-inv-row">
        <div className="gem-strip">
          {REGULAR_GEM_LIST.map((g) => (
            <span
              key={`b_${g}`}
              className="inv-pill"
              style={{ borderColor: me.bonuses[g] > 0 ? GEM_META[g].color : undefined }}
              title={`Giảm giá ${GEM_META[g].label}: ${me.bonuses[g]}`}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: GEM_META[g].color,
                }}
              />
              {me.bonuses[g]}
            </span>
          ))}
        </div>
        <span
          className="stat-pill"
          style={{
            borderColor: gemTotal > 9 ? 'var(--warn)' : undefined,
            fontWeight: 800,
          }}
        >
          <GameIcon name="pouch" size={12} /> {gemTotal}/10
        </span>
      </div>

      <div className="dock-inv-row">
        <div className="gem-strip" data-dock-target="my-gems">
          {ALL_GEMS.map((g) => {
            const count = me.gems[g];
            if (count === 0) return null;
            return (
              <span key={g} className="inv-pill" style={{ borderColor: GEM_META[g].color }}>
                <GameIcon name={g} size={13} />
                {count}
              </span>
            );
          })}
          {gemTotal === 0 && (
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Chưa có ngọc trên tay</span>
          )}
        </div>

        {/* Reserved Cards quick pills */}
        {me.reserved.length > 0 && (
          <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
            {me.reserved.map((res) => {
              if ('hidden' in res) return null;
              return (
                <button
                  key={res.card.id}
                  className="stat-pill"
                  style={{ borderColor: 'var(--gold)', background: 'rgba(250,204,21,0.12)' }}
                  onClick={() => setInspectedCard({ card: res.card, fromReserved: true })}
                >
                  <GameIcon name="lock_closed" size={11} /> C{res.card.tier}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Turn Indicator & Quick Actions */}
      <div className="dock-btn-row">
        <button
          className={`btn btn-sm ${privilegeMode ? 'btn-primary' : ''}`}
          disabled={!canUsePriv}
          onClick={togglePrivilegeMode}
        >
          <GameIcon name="book_open" size={15} />
          Cuộn ({me.privileges})
        </button>
        <button
          className="btn btn-sm"
          disabled={!canRefill}
          onClick={() => submitAction({ type: 'REFILL_BOARD' })}
        >
          <GameIcon name="cards_shuffle" size={15} />
          Refill
        </button>
        {mode !== 'online' && (
          <button
            className="btn btn-sm"
            disabled={undoCount === 0}
            onClick={undoLastTurn}
            title="Hoàn tác 1 lượt"
          >
            <GameIcon name="return" size={14} />
            Hoàn tác
          </button>
        )}
        <div
          style={{
            flex: 1,
            textAlign: 'center',
            fontSize: 11,
            fontWeight: 800,
            color: isMyTurn ? 'var(--affordable)' : 'var(--text-muted)',
            whiteSpace: 'nowrap',
          }}
        >
          {isMyTurn ? (mode === 'local' ? `Lượt ${me.name}` : 'Lượt bạn') : 'Chờ...'}
        </div>
      </div>
    </footer>
  );
}
