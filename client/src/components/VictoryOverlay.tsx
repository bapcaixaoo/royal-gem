import { useShallow } from 'zustand/react/shallow';
import { getMaxMonochrome } from '@royal-gem/shared';
import { WIN_REASON_LABEL } from '../constants';
import { useGameStore } from '../store/gameStore';
import { GameIcon } from './GameIcon';

export function VictoryOverlay() {
  const { publicState, mySeat, mode, stats, rematch, backToLobby } = useGameStore(
    useShallow((s) => ({
      publicState: s.publicState,
      mySeat: s.mySeat,
      mode: s.mode,
      stats: s.stats,
      rematch: s.rematch,
      backToLobby: s.backToLobby,
    }))
  );

  if (!publicState || publicState.phase !== 'GAME_OVER') return null;

  const winner = publicState.winnerSeat !== null ? publicState.players[publicState.winnerSeat] : null;
  const didIWin = !publicState.isDraw && (mode === 'local' || publicState.winnerSeat === mySeat);

  return (
    <div className="backdrop center" role="dialog" aria-modal="true">
      <div className="modal-card" style={{ textAlign: 'center', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10 }}>
          <GameIcon name={publicState.isDraw ? 'award' : didIWin ? 'trophy' : 'shield'} size={44} />
        </div>

        <div>
          <h2 style={{ margin: 0, fontSize: 22, color: didIWin ? 'var(--gold)' : 'var(--text)' }}>
            {publicState.isDraw
              ? 'HÒA CĂNG THẲNG!'
              : mode === 'local'
              ? `${winner?.name} CHIẾN THẮNG!`
              : didIWin
              ? 'CHIẾN THẮNG!'
              : 'THẤT BẠI!'}
          </h2>
          {publicState.winReason && (
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--affordable)', marginTop: 4 }}>
              {WIN_REASON_LABEL[publicState.winReason]}
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {publicState.players.map((p) => {
            const mono = getMaxMonochrome(p).value;
            const isWin = publicState.winnerSeat === p.seat;
            return (
              <div
                key={p.seat}
                style={{
                  background: 'var(--surface-card)',
                  border: `1.5px solid ${isWin ? 'var(--gold)' : 'var(--border)'}`,
                  borderRadius: 12,
                  padding: 10,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 5,
                }}
              >
                <div style={{ fontWeight: 800, fontSize: 13, color: isWin ? 'var(--gold)' : 'var(--text)' }}>
                  {p.name}
                </div>
                <div style={{ fontSize: 12 }}>Điểm: <strong>{p.prestige}</strong></div>
                <div style={{ fontSize: 12 }}>Vương Miện: <strong>{p.crowns}</strong></div>
                <div style={{ fontSize: 12 }}>Độc Tôn: <strong>{mono}</strong></div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {p.cards.length} thẻ · {p.royals.length} Hoàng Gia
                </div>
              </div>
            );
          })}
        </div>

        {mode !== 'local' && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, fontSize: 12, color: 'var(--text-muted)' }}>
            <span>Thắng/Thua: {stats.wins}/{stats.losses}</span>
            <span>Chuỗi hiện tại: {stats.streak}</span>
            <span>Kỷ lục: {stats.bestStreak}</span>
          </div>
        )}

        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-buy" onClick={rematch}>
            <GameIcon name="return" size={16} /> Tái Đấu Đổi Lượt
          </button>
          <button className="btn" onClick={backToLobby}>
            <GameIcon name="home" size={16} /> Về Sảnh
          </button>
        </div>
      </div>
    </div>
  );
}
