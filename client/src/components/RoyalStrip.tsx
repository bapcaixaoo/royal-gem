import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '../store/gameStore';
import { GameIcon } from './GameIcon';

export function RoyalStrip() {
  const { publicState, showLogPanel, moveLog, setShowLogPanel, setShowRoyalDrawer } = useGameStore(
    useShallow((s) => ({
      publicState: s.publicState,
      showLogPanel: s.showLogPanel,
      moveLog: s.moveLog,
      setShowLogPanel: s.setShowLogPanel,
      setShowRoyalDrawer: s.setShowRoyalDrawer,
    }))
  );

  if (!publicState) return null;

  return (
    <>
      <div className="royal-strip">
        <div className="royal-list">
          {publicState.royals.length === 0 ? (
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Đã hết Hoàng Gia</span>
          ) : (
            publicState.royals.map((r) => (
              <button
                key={r.id}
                className="royal-chip"
                onClick={() => setShowRoyalDrawer(true)}
                aria-label={`Xem ${r.name}`}
              >
                <GameIcon name={r.icon} size={14} />
                <span>+{r.points}</span>
                <GameIcon name={r.badgeIcon} size={12} />
              </button>
            ))
          )}
        </div>

        <div className="pool-info">
          <span className="stat-pill" title="Cuộn Đặc Quyền còn lại">
            <GameIcon name="book_open" size={13} /> {publicState.sharedPrivileges}
          </span>
          <span className="stat-pill" title="Ngọc còn trong túi">
            <GameIcon name="pouch" size={13} /> {publicState.bagCount}
          </span>
        </div>
      </div>

      {/* Live 1-2 line Mini Move Ticker (tap to expand full log) */}
      {moveLog.length > 0 && (
        <button
          className="mini-ticker"
          onClick={() => setShowLogPanel(!showLogPanel)}
          aria-label="Mở nhật ký nước đi"
        >
          <span className="ticker-lines">
            {(showLogPanel ? moveLog.slice(0, 6) : moveLog.slice(0, 2)).map((entry, idx) => (
              <span key={entry.id} style={{ opacity: idx === 0 ? 1 : 0.72 }}>
                · {entry.text}
              </span>
            ))}
          </span>
          <GameIcon name={showLogPanel ? 'cross' : 'information'} size={12} />
        </button>
      )}
    </>
  );
}
