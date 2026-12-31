import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '../store/gameStore';
import { GameIcon } from './GameIcon';

export function RoyalStrip() {
  const { publicState, showLogPanel, moveLog, setShowLogPanel } = useGameStore(
    useShallow((s) => ({
      publicState: s.publicState,
      showLogPanel: s.showLogPanel,
      moveLog: s.moveLog,
      setShowLogPanel: s.setShowLogPanel,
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
              <div key={r.id} className="royal-chip" title={r.name}>
                <GameIcon name={r.icon} size={14} />
                <span>+{r.points}</span>
                <GameIcon name={r.badgeIcon} size={12} />
              </div>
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
          <button
            className="stat-pill"
            onClick={() => setShowLogPanel(!showLogPanel)}
            style={{ borderColor: showLogPanel ? 'var(--cta)' : undefined }}
          >
            <GameIcon name="information" size={12} /> Log
          </button>
        </div>
      </div>

      {showLogPanel && (
        <div className="log-panel">
          {moveLog.length === 0 ? (
            <span>Chưa có nước đi nào.</span>
          ) : (
            moveLog.slice(0, 4).map((entry) => (
              <div key={entry.id}>· {entry.text}</div>
            ))
          )}
        </div>
      )}
    </>
  );
}
