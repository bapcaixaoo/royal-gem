import { useShallow } from 'zustand/react/shallow';
import { ROYAL_THEME } from '../constants';
import { useGameStore } from '../store/gameStore';
import { GameIcon } from './GameIcon';

export function RoyalStrip() {
  const { publicState, moveLog, setShowLogPanel, setShowRoyalDrawer } = useGameStore(
    useShallow((s) => ({
      publicState: s.publicState,
      moveLog: s.moveLog,
      setShowLogPanel: s.setShowLogPanel,
      setShowRoyalDrawer: s.setShowRoyalDrawer,
    }))
  );

  if (!publicState) return null;

  return (
    <div className="royal-strip">
      <div className="royal-list">
        {publicState.royals.length === 0 ? (
          <span className="royal-empty">Đã hết Hoàng Gia</span>
        ) : (
          publicState.royals.map((r) => {
            const theme = ROYAL_THEME[r.id];
            return (
              <button
                key={r.id}
                className="royal-chip"
                style={
                  theme
                    ? {
                        background: theme.bgGradient,
                        borderColor: theme.border,
                        boxShadow: `inset 0 0 0 1px ${theme.accent}66`,
                      }
                    : undefined
                }
                onClick={() => setShowRoyalDrawer(true)}
                aria-label={`Xem ${r.name}`}
              >
                <span
                  className="royal-accent-dot"
                  style={{ background: theme?.accent ?? 'var(--gold)' }}
                  aria-hidden="true"
                />
                <GameIcon name={theme?.portraitIcon ?? r.icon} size={13} />
                <span className="royal-pts">+{r.points}</span>
                {r.ability && <GameIcon name={r.badgeIcon} size={10} />}
              </button>
            );
          })
        )}
      </div>

      <div className="pool-info">
        <span className="stat-pill-mini" title="Cuộn Đặc Quyền còn lại">
          <GameIcon name="book_open" size={11} />
          {publicState.sharedPrivileges}
        </span>
        <span className="stat-pill-mini" title="Ngọc còn trong túi">
          <GameIcon name="pouch" size={11} />
          {publicState.bagCount}
        </span>
        <button
          className="stat-pill-mini log-btn"
          onClick={() => setShowLogPanel(true)}
          aria-label="Mở nhật ký nước đi"
        >
          <GameIcon name="information" size={11} />
          <span className="log-btn-count">{moveLog.length}</span>
        </button>
      </div>
    </div>
  );
}
