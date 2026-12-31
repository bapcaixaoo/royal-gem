import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { TACTICAL_PUZZLES, type AiDifficulty, type TurnTimerSeconds } from '@royal-gem/shared';
import { MEDAL_META } from '../constants';
import { useGameStore } from '../store/gameStore';
import { GameIcon } from './GameIcon';

export function HomeLobby() {
  const {
    playerName,
    difficulty,
    hintEnabled,
    timerSeconds,
    stats,
    puzzleSolvedIds,
    showPuzzleList,
    showMedalsModal,
    connStatus,
    toastError,
    setPlayerName,
    setDifficulty,
    setHintEnabled,
    setTimerSeconds,
    setShowIntro,
    setShowPuzzleList,
    setShowMedalsModal,
    startBotGame,
    startLocalGame,
    startPuzzle,
    createOnlineRoom,
    joinOnlineRoom,
  } = useGameStore(
    useShallow((s) => ({
      playerName: s.playerName,
      difficulty: s.difficulty,
      hintEnabled: s.hintEnabled,
      timerSeconds: s.timerSeconds,
      stats: s.stats,
      puzzleSolvedIds: s.puzzleSolvedIds,
      showPuzzleList: s.showPuzzleList,
      showMedalsModal: s.showMedalsModal,
      connStatus: s.connStatus,
      toastError: s.toastError,
      setPlayerName: s.setPlayerName,
      setDifficulty: s.setDifficulty,
      setHintEnabled: s.setHintEnabled,
      setTimerSeconds: s.setTimerSeconds,
      setShowIntro: s.setShowIntro,
      setShowPuzzleList: s.setShowPuzzleList,
      setShowMedalsModal: s.setShowMedalsModal,
      startBotGame: s.startBotGame,
      startLocalGame: s.startLocalGame,
      startPuzzle: s.startPuzzle,
      createOnlineRoom: s.createOnlineRoom,
      joinOnlineRoom: s.joinOnlineRoom,
    }))
  );

  const [joinCode, setJoinCode] = useState('');
  const busy = connStatus === 'waking' || connStatus === 'connecting';

  return (
    <div className="lobby-wrap">
      <div className="lobby-hero">
        <div className="hero-emblem-wrap">
          <img
            src="/assets/cards/back_t1.webp"
            alt=""
            className="hero-fan-card far-left"
            draggable={false}
          />
          <img
            src="/assets/cards/back_t2.webp"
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
          <img
            src="/assets/cards/back_royal.webp"
            alt=""
            className="hero-fan-card far-right"
            draggable={false}
          />
          <div className="hero-center-crest">
            <GameIcon name="crown_b" size={38} />
          </div>
        </div>
        <div className="hero-gem-arc">
          <GameIcon name="ruby" size={22} />
          <GameIcon name="sapphire" size={22} />
          <GameIcon name="emerald" size={22} />
          <GameIcon name="diamond" size={22} />
          <GameIcon name="onyx" size={22} />
          <GameIcon name="pearl" size={24} />
          <GameIcon name="gold" size={24} />
        </div>
        <h1 className="lobby-title">HỘI NGỌC SONG ĐẤU</h1>
        <div style={{ fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 600 }}>
          Royal Gem Duel · 1v1 Mobile Board Game · 3 Cách Thắng
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 7, marginTop: 4 }}>
          <button
            className="stat-pill"
            onClick={() => setShowMedalsModal(true)}
            style={{ borderColor: 'var(--gold)' }}
          >
            <GameIcon name="trophy" size={14} /> Huy Chương: {stats.medals.length}/{MEDAL_META.length}
          </button>
          <span className="stat-pill">
            <GameIcon name="star" size={14} /> Chuỗi: {stats.streak}
          </span>
          <button className="stat-pill" onClick={() => setShowIntro(true)} style={{ borderColor: 'var(--cta)' }}>
            <GameIcon name="book_open" size={14} /> Sổ Luật
          </button>
        </div>
      </div>

      <div className="lobby-card">
        <label style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 700 }}>Tên hiển thị</label>
        <input
          className="input-box"
          value={playerName}
          maxLength={20}
          placeholder="Nhập tên của bạn..."
          onChange={(e) => setPlayerName(e.target.value)}
        />
      </div>

      {/* Prominent Tactical Puzzles Entry */}
      <div className="lobby-card" style={{ borderColor: 'rgba(250, 204, 21, 0.45)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 800, color: 'var(--gold)' }}>
            <GameIcon name="emote_idea" size={18} /> Thử Thách Giải Đố
          </div>
          <span className="stat-pill" style={{ borderColor: 'var(--gold)' }}>
            {puzzleSolvedIds.length}/{TACTICAL_PUZZLES.length} Hoàn thành
          </span>
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
          7 thế cờ thực chiến 1-2 lượt giúp bạn làm chủ mẹo Cuộn, Sao Chép, Hoàng Gia & bẫy ngọc.
        </div>
        <button className="btn btn-gold" onClick={() => setShowPuzzleList(true)}>
          <GameIcon name="award" size={17} dark /> Chọn Màn Giải Đố
        </button>
      </div>

      <div className="lobby-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 800 }}>
            <GameIcon name="user_robot" size={18} /> Đấu Bot AI
          </div>
          <button
            className="stat-pill"
            onClick={() => setHintEnabled(!hintEnabled)}
            style={{ borderColor: hintEnabled ? 'var(--affordable)' : 'var(--border)' }}
          >
            <GameIcon name={hintEnabled ? 'checkmark' : 'cross'} size={12} />
            Gợi ý đầu trận
          </button>
        </div>
        <div className="seg-row">
          {(['easy', 'medium', 'hard'] as AiDifficulty[]).map((d) => (
            <button
              key={d}
              className={`seg-btn ${difficulty === d ? 'active' : ''}`}
              onClick={() => setDifficulty(d)}
            >
              {d === 'easy' ? 'Dễ' : d === 'medium' ? 'Vừa' : 'Khó'}
            </button>
          ))}
        </div>
        <button className="btn btn-buy" onClick={() => startBotGame(difficulty)}>
          <GameIcon name="singleplayer" size={18} dark /> Vào Trận Với Bot
        </button>
      </div>

      <div className="lobby-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 800 }}>
          <GameIcon name="multiplayer" size={18} /> Online 1v1 (Phòng 4 ký tự)
        </div>
        <div className="seg-row">
          {([0, 45, 60] as TurnTimerSeconds[]).map((sec) => (
            <button
              key={sec}
              className={`seg-btn ${timerSeconds === sec ? 'active' : ''}`}
              onClick={() => setTimerSeconds(sec)}
            >
              {sec === 0 ? 'Tắt' : `${sec}s / lượt`}
            </button>
          ))}
        </div>
        <button className="btn btn-primary" disabled={busy} onClick={() => createOnlineRoom(timerSeconds)}>
          <GameIcon name="flag" size={17} dark />
          {connStatus === 'waking' ? 'Đang đánh thức máy chủ...' : 'Tạo Phòng Mới'}
        </button>
        <div style={{ display: 'flex', gap: 6 }}>
          <input
            className="input-box"
            style={{ flex: 1, textTransform: 'uppercase', letterSpacing: 2 }}
            value={joinCode}
            maxLength={4}
            placeholder="MÃ PHÒNG"
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
          />
          <button
            className="btn"
            style={{ flex: '0 0 110px' }}
            disabled={busy || joinCode.trim().length < 4}
            onClick={() => joinOnlineRoom(joinCode)}
          >
            Vào Phòng
          </button>
        </div>
      </div>

      <button className="btn" onClick={startLocalGame} style={{ flex: '0 0 auto' }}>
        <GameIcon name="cards_stack" size={18} /> Pass & Play (Chung 1 Máy)
      </button>

      {toastError && (
        <div className="context-bar warn" style={{ maxWidth: '100%' }}>
          <GameIcon name="warning" size={16} />
          <span>{toastError}</span>
        </div>
      )}

      {/* Puzzle Selector Modal */}
      {showPuzzleList && (
        <div className="backdrop center" onClick={() => setShowPuzzleList(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 16, color: 'var(--gold)' }}>
                <GameIcon name="emote_idea" size={20} /> Thử Thách Giải Đố ({puzzleSolvedIds.length}/{TACTICAL_PUZZLES.length})
              </div>
              <button className="icon-btn" onClick={() => setShowPuzzleList(false)} aria-label="Đóng">
                <GameIcon name="cross" size={16} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {TACTICAL_PUZZLES.map((p) => {
                const solved = puzzleSolvedIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    className="btn"
                    style={{
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      minHeight: 54,
                      textAlign: 'left',
                      borderColor: solved ? 'var(--affordable)' : 'var(--border)',
                    }}
                    onClick={() => startPuzzle(p.id)}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <span style={{ fontSize: 13, fontWeight: 800 }}>
                        {p.number}. {p.title}
                      </span>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {p.difficulty} · {p.concept}
                      </span>
                    </div>
                    <GameIcon name={solved ? 'checkmark' : 'arrow_right'} size={18} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Medals Modal */}
      {showMedalsModal && (
        <div className="backdrop center" onClick={() => setShowMedalsModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 16, color: 'var(--gold)' }}>
                <GameIcon name="trophy" size={20} /> Bộ Sưu Tập Huy Chương
              </div>
              <button className="icon-btn" onClick={() => setShowMedalsModal(false)} aria-label="Đóng">
                <GameIcon name="cross" size={16} />
              </button>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Thắng/Thua: <strong>{stats.wins}/{stats.losses}</strong> · Chuỗi cao nhất: <strong>{stats.bestStreak}</strong>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {MEDAL_META.map((m) => {
                const unlocked = stats.medals.includes(m.id);
                return (
                  <div
                    key={m.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: 9,
                      borderRadius: 10,
                      background: 'var(--surface-card)',
                      border: `1px solid ${unlocked ? 'var(--gold)' : 'var(--border)'}`,
                      opacity: unlocked ? 1 : 0.55,
                    }}
                  >
                    <GameIcon name={m.icon} size={22} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 800, color: unlocked ? 'var(--gold)' : 'var(--text)' }}>
                        {m.label}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{m.desc}</div>
                    </div>
                    {unlocked && <GameIcon name="checkmark" size={16} />}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
