import { useShallow } from 'zustand/react/shallow';
import { TACTICAL_PUZZLES, getMaxMonochrome, getPuzzleById } from '@royal-gem/shared';
import { MEDAL_META, WIN_REASON_LABEL } from '../constants';
import { useGameStore } from '../store/gameStore';
import { GameIcon } from './GameIcon';

export function VictoryOverlay() {
  const {
    publicState,
    mySeat,
    mode,
    difficulty,
    stats,
    newlyUnlockedMedals,
    activePuzzleId,
    rematch,
    nextPuzzle,
    setShowPuzzleList,
    backToLobby,
  } = useGameStore(
    useShallow((s) => ({
      publicState: s.publicState,
      mySeat: s.mySeat,
      mode: s.mode,
      difficulty: s.difficulty,
      stats: s.stats,
      newlyUnlockedMedals: s.newlyUnlockedMedals,
      activePuzzleId: s.activePuzzleId,
      rematch: s.rematch,
      nextPuzzle: s.nextPuzzle,
      setShowPuzzleList: s.setShowPuzzleList,
      backToLobby: s.backToLobby,
    }))
  );

  if (!publicState || publicState.phase !== 'GAME_OVER') return null;

  const winner = publicState.winnerSeat !== null ? publicState.players[publicState.winnerSeat] : null;
  const didIWin = !publicState.isDraw && (mode === 'local' || publicState.winnerSeat === mySeat);

  // Puzzle Mode Victory / Failure Summary
  if (mode === 'puzzle') {
    const puzzle = activePuzzleId ? getPuzzleById(activePuzzleId) : null;
    const puzzleIdx = TACTICAL_PUZZLES.findIndex((p) => p.id === activePuzzleId);
    const hasNext = puzzleIdx !== -1 && puzzleIdx < TACTICAL_PUZZLES.length - 1;
    return (
      <div className="backdrop center" role="dialog" aria-modal="true">
        <div className="modal-card" style={{ textAlign: 'center', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <GameIcon name={didIWin ? 'trophy' : 'warning'} size={46} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: 22, color: didIWin ? 'var(--gold)' : 'var(--warn)' }}>
              {didIWin ? 'GIẢI ĐỐ THÀNH CÔNG!' : 'CHƯA ĐÚNG LỜI GIẢI!'}
            </h2>
            {puzzle && (
              <div style={{ fontSize: 13, color: 'var(--affordable)', fontWeight: 700, marginTop: 4 }}>
                Màn {puzzle.number}: {puzzle.title}
              </div>
            )}
            {puzzle && didIWin && (
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                Bạn đã nắm vững: <strong>{puzzle.concept}</strong>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            {didIWin && hasNext ? (
              <button className="btn btn-buy" onClick={nextPuzzle}>
                <GameIcon name="arrow_right" size={16} /> Màn Tiếp Theo
              </button>
            ) : (
              <button className="btn btn-buy" onClick={rematch}>
                <GameIcon name="arrow_clockwise" size={16} /> Chơi Lại
              </button>
            )}
            <button
              className="btn"
              onClick={() => {
                setShowPuzzleList(true);
                backToLobby();
              }}
            >
              Danh Sách Màn
            </button>
          </div>
        </div>
      </div>
    );
  }

  const h2hKey =
    mode === 'online'
      ? 'online'
      : difficulty === 'easy'
      ? 'botEasy'
      : difficulty === 'medium'
      ? 'botMedium'
      : 'botHard';
  const h2h = stats.headToHead[h2hKey];
  const h2hLabel =
    mode === 'online'
      ? 'Online 1v1'
      : difficulty === 'easy'
      ? 'Bot Dễ'
      : difficulty === 'medium'
      ? 'Bot Vừa'
      : 'Bot Khó';

  return (
    <div className="backdrop center" role="dialog" aria-modal="true">
      <div className="modal-card" style={{ textAlign: 'center', gap: 12 }}>
        <div className="hero-emblem-wrap compact">
          <img
            src="/assets/cards/back_royal.webp"
            alt=""
            className="hero-fan-card left"
            draggable={false}
          />
          <img
            src="/assets/cards/back_t3.webp"
            alt=""
            className="hero-fan-card right"
            draggable={false}
          />
          <div className="hero-center-crest compact">
            <GameIcon name={publicState.isDraw ? 'award' : didIWin ? 'trophy' : 'shield'} size={34} />
          </div>
        </div>
        <div className="hero-gem-arc">
          <GameIcon name="ruby" size={18} />
          <GameIcon name="gold" size={20} />
          <GameIcon name="pearl" size={20} />
          <GameIcon name="sapphire" size={18} />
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
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 5, marginTop: 5 }}>
            {publicState.winReasons.map((reason) => (
              <span
                key={reason}
                className="stat-pill"
                style={{ borderColor: 'var(--affordable)', color: 'var(--affordable)', fontWeight: 700 }}
              >
                {WIN_REASON_LABEL[reason]}
              </span>
            ))}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
            Tổng cộng {publicState.turnNumber} lượt đấu
          </div>
        </div>

        {/* Esports Side-by-Side Stats Table */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {publicState.players.map((p) => {
            const mono = getMaxMonochrome(p).value;
            const isWin = publicState.winnerSeat === p.seat;
            const mStats = publicState.matchStats[p.seat];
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
                  gap: 4,
                  fontSize: 12,
                }}
              >
                <div style={{ fontWeight: 800, fontSize: 13, color: isWin ? 'var(--gold)' : 'var(--text)' }}>
                  {p.name}
                </div>
                <div>Điểm: <strong>{p.prestige}</strong></div>
                <div>Vương Miện: <strong>{p.crowns}</strong></div>
                <div>Độc Tôn: <strong>{mono}</strong></div>
                <div style={{ height: 1, background: 'var(--border)', margin: '2px 0' }} />
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  Thẻ mua: <strong>{mStats.cardsBought}</strong> · HG: <strong>{mStats.royalsClaimed}</strong>
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  Cuộn dùng: <strong>{mStats.privilegesUsed}</strong> · Cướp: <strong>{mStats.steals}</strong>
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  Thêm lượt: <strong>{mStats.extraTurns}</strong>
                </div>
              </div>
            );
          })}
        </div>

        {/* Newly Unlocked Medals */}
        {newlyUnlockedMedals.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--gold)' }}>
              Mở Khóa Huy Chương Mới!
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 5 }}>
              {newlyUnlockedMedals.map((id) => {
                const m = MEDAL_META.find((x) => x.id === id);
                if (!m) return null;
                return (
                  <span
                    key={id}
                    className="stat-pill"
                    style={{ borderColor: 'var(--gold)', background: 'rgba(250, 204, 21, 0.14)' }}
                  >
                    <GameIcon name={m.icon} size={13} /> {m.label}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {mode !== 'local' && (
          <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 8, fontSize: 11.5, color: 'var(--text-muted)' }}>
            <span>Đối đầu {h2hLabel}: <strong>{h2h.w}T - {h2h.l}B</strong></span>
            <span>Chuỗi: <strong>{stats.streak}</strong> (Kỷ lục: {stats.bestStreak})</span>
          </div>
        )}

        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-buy" onClick={rematch}>
            <GameIcon name="return" size={16} dark /> Tái Đấu Đổi Lượt
          </button>
          <button className="btn" onClick={backToLobby}>
            <GameIcon name="home" size={16} /> Về Sảnh
          </button>
        </div>
      </div>
    </div>
  );
}
