import { useShallow } from 'zustand/react/shallow';
import {
  ALL_GEMS,
  countNonGoldGems,
  getPlayerThreats,
  hasEmptyCell,
  totalGemCount,
  validateGemLine,
  willTriggerPrivilegePenalty,
} from '@royal-gem/shared';
import { CARD_THEME, GEM_META, REGULAR_GEM_LIST } from '../constants';
import { useGameStore } from '../store/gameStore';
import { GameIcon } from './GameIcon';

export function PlayerDock() {
  const {
    publicState,
    mySeat,
    mode,
    privilegeMode,
    reserveTarget,
    selectedPositions,
    undoCount,
    togglePrivilegeMode,
    clearSelection,
    undoLastTurn,
    submitAction,
    setInspectedCard,
    setShowCollectionDrawer,
  } = useGameStore(
    useShallow((s) => ({
      publicState: s.publicState,
      mySeat: s.mySeat,
      mode: s.mode,
      privilegeMode: s.privilegeMode,
      reserveTarget: s.reserveTarget,
      selectedPositions: s.selectedPositions,
      undoCount: s.undoStack.length,
      togglePrivilegeMode: s.togglePrivilegeMode,
      clearSelection: s.clearSelection,
      undoLastTurn: s.undoLastTurn,
      submitAction: s.submitAction,
      setInspectedCard: s.setInspectedCard,
      setShowCollectionDrawer: s.setShowCollectionDrawer,
    }))
  );

  if (!publicState) return null;

  const viewerSeat = mode === 'local' ? publicState.activeSeat : mySeat;
  const me = publicState.players[viewerSeat];
  const threats = getPlayerThreats(me);
  const gemTotal = totalGemCount(me.gems);
  const isMyTurn = publicState.activeSeat === viewerSeat && publicState.phase === 'MAIN_ACTION';
  const canRefill = isMyTurn && publicState.bagCount > 0 && hasEmptyCell(publicState.board);
  const canUsePriv = isMyTurn && me.privileges > 0 && countNonGoldGems(publicState.board) > 0;

  const hasSelection = selectedPositions.length > 0 && !privilegeMode && !reserveTarget;
  const lineCheck = hasSelection
    ? validateGemLine(publicState.board, selectedPositions)
    : { valid: false };
  const willPenalize =
    hasSelection && lineCheck.valid
      ? willTriggerPrivilegePenalty(publicState.board, selectedPositions)
      : false;

  return (
    <footer className="player-dock">
      {/* Ultra-slim 3 Win-Path Progress Strip */}
      <div className="dock-progress-row">
        <div className={`win-meter ${threats.prestige ? 'threat' : ''}`}>
          <div className="win-meter-top">
            <span className="meter-lbl">
              <GameIcon name="star" size={9} /> Đ
            </span>
            <span>{me.prestige}/20</span>
          </div>
          <div className="win-meter-bar">
            <div
              className="win-meter-fill"
              style={{
                width: `${Math.min(100, (me.prestige / 20) * 100)}%`,
                background: '#38BDF8',
              }}
            />
          </div>
        </div>

        <div className={`win-meter ${threats.crowns ? 'threat' : ''}`}>
          <div className="win-meter-top">
            <span className="meter-lbl">
              <GameIcon name="crown_a" size={9} /> VM
            </span>
            <span>{me.crowns}/10</span>
          </div>
          <div className="win-meter-bar">
            <div
              className="win-meter-fill"
              style={{
                width: `${Math.min(100, (me.crowns / 10) * 100)}%`,
                background: '#FACC15',
              }}
            />
          </div>
        </div>

        <div className={`win-meter ${threats.monochrome ? 'threat' : ''}`}>
          <div className="win-meter-top">
            <span className="meter-lbl">
              <GameIcon name="award" size={9} /> ĐT
            </span>
            <span>{threats.maxMonochrome}/10</span>
          </div>
          <div className="win-meter-bar">
            <div
              className="win-meter-fill"
              style={{
                width: `${Math.min(100, (threats.maxMonochrome / 10) * 100)}%`,
                background: '#22C55E',
              }}
            />
          </div>
        </div>
      </div>

      {/* Row 1: Color-coded Bonuses | Hand Gems (/10) | Reserved Cards (0..3) */}
      <div className="dock-inv-row">
        <button
          className="bonus-strip-btn"
          onClick={() => setShowCollectionDrawer(true)}
          aria-label="Xem bộ sưu tập bài đã mua"
        >
          {REGULAR_GEM_LIST.map((g) => (
            <span
              key={`b_${g}`}
              className="bonus-pill"
              style={{
                background: me.bonuses[g] > 0 ? GEM_META[g].softBg : 'rgba(255,255,255,0.03)',
                borderColor: me.bonuses[g] > 0 ? GEM_META[g].color : 'rgba(255,255,255,0.12)',
              }}
            >
              <GameIcon name={GEM_META[g].shapeIcon} size={8} white />
              {me.bonuses[g]}
            </span>
          ))}
        </button>

        <div className="gem-strip" data-dock-target="my-gems">
          {ALL_GEMS.map((g) => {
            const count = me.gems[g];
            if (count === 0) return null;
            return (
              <span
                key={g}
                className="inv-pill"
                style={{
                  background: GEM_META[g].softBg,
                  borderColor: GEM_META[g].color,
                }}
              >
                <GameIcon name={g} size={11} />
                {count}
              </span>
            );
          })}
          <span
            className={`inv-cap-pill ${gemTotal > 9 ? 'warn' : ''}`}
            title="Số ngọc đang cầm trên tay"
          >
            <GameIcon name="pouch" size={10} />
            {gemTotal}/10
          </span>
        </div>

        {me.reserved.length > 0 && (
          <div className="reserved-strip">
            {me.reserved.map((res) => {
              if ('hidden' in res) return null;
              const rTheme = CARD_THEME[res.card.bonus];
              return (
                <button
                  key={res.card.id}
                  className="reserved-mini-btn"
                  style={{
                    background: rTheme.bgGradient,
                    borderColor: rTheme.border,
                  }}
                  onClick={() => setInspectedCard({ card: res.card, fromReserved: true })}
                  aria-label={`Xem bài giữ cấp ${res.card.tier}`}
                >
                  <GameIcon name="lock_closed" size={9} />
                  <span>C{res.card.tier}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Row 2: Thumb Action Zone */}
      <div className="dock-btn-row">
        <button
          className={`dock-btn ${privilegeMode ? 'active-cta' : ''}`}
          disabled={!canUsePriv}
          onClick={togglePrivilegeMode}
        >
          <GameIcon name="book_open" size={13} dark={privilegeMode} />
          <span>Cuộn ({me.privileges})</span>
        </button>

        <button
          className="dock-btn"
          disabled={!canRefill}
          onClick={() => submitAction({ type: 'REFILL_BOARD' })}
        >
          <GameIcon name="cards_shuffle" size={13} />
          <span>Nạp lại</span>
        </button>

        {mode !== 'online' && !hasSelection && !privilegeMode && !reserveTarget && (
          <button
            className="dock-btn dock-btn-icon"
            disabled={undoCount === 0}
            onClick={undoLastTurn}
            aria-label="Hoàn tác 1 lượt"
          >
            <GameIcon name="return" size={14} />
          </button>
        )}

        {hasSelection ? (
          <div className="dock-confirm-group">
            <button className="dock-btn dock-btn-clear" onClick={clearSelection}>
              Bỏ
            </button>
            <button
              className={`dock-btn dock-btn-confirm ${willPenalize ? 'penalty' : ''}`}
              disabled={!lineCheck.valid}
              onClick={() => submitAction({ type: 'TAKE_GEMS', positions: selectedPositions })}
            >
              <GameIcon name={willPenalize ? 'warning' : 'checkmark'} size={13} dark />
              <span>Lấy ({selectedPositions.length})</span>
            </button>
          </div>
        ) : privilegeMode || reserveTarget ? (
          <button className="dock-btn dock-btn-danger" onClick={clearSelection}>
            <GameIcon name="cross" size={12} />
            <span>Hủy chọn</span>
          </button>
        ) : (
          <div className={`turn-status-pill ${isMyTurn ? 'my-turn' : ''}`}>
            {isMyTurn ? (mode === 'local' ? `Lượt ${me.name}` : 'Lượt bạn') : 'Chờ đối thủ'}
          </div>
        )}
      </div>
    </footer>
  );
}
