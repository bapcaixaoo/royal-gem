import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { AiDifficulty, TurnTimerSeconds } from '@royal-gem/shared';
import { useGameStore } from '../store/gameStore';
import { GameIcon } from './GameIcon';

export function HomeLobby() {
  const {
    playerName,
    difficulty,
    hintEnabled,
    timerSeconds,
    stats,
    connStatus,
    toastError,
    setPlayerName,
    setDifficulty,
    setHintEnabled,
    setTimerSeconds,
    setShowIntro,
    startBotGame,
    startLocalGame,
    createOnlineRoom,
    joinOnlineRoom,
  } = useGameStore(
    useShallow((s) => ({
      playerName: s.playerName,
      difficulty: s.difficulty,
      hintEnabled: s.hintEnabled,
      timerSeconds: s.timerSeconds,
      stats: s.stats,
      connStatus: s.connStatus,
      toastError: s.toastError,
      setPlayerName: s.setPlayerName,
      setDifficulty: s.setDifficulty,
      setHintEnabled: s.setHintEnabled,
      setTimerSeconds: s.setTimerSeconds,
      setShowIntro: s.setShowIntro,
      startBotGame: s.startBotGame,
      startLocalGame: s.startLocalGame,
      createOnlineRoom: s.createOnlineRoom,
      joinOnlineRoom: s.joinOnlineRoom,
    }))
  );

  const [joinCode, setJoinCode] = useState('');
  const busy = connStatus === 'waking' || connStatus === 'connecting';

  return (
    <div className="lobby-wrap">
      <div className="lobby-hero">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <GameIcon name="crown_b" size={38} />
          <GameIcon name="ruby" size={28} />
          <GameIcon name="sapphire" size={28} />
          <GameIcon name="pearl" size={28} />
        </div>
        <h1 className="lobby-title">HỘI NGỌC SONG ĐẤU</h1>
        <div style={{ fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 600 }}>
          Royal Gem Duel · 1v1 Mobile Board Game · 3 Cách Thắng
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
          <span className="stat-pill">
            <GameIcon name="trophy" size={14} /> Thắng: {stats.wins}
          </span>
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
            Gợi ý 3 lượt đầu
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
          <GameIcon name="singleplayer" size={18} /> Vào Trận Với Bot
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
              {sec === 0 ? 'Không đếm giờ' : `${sec}s / lượt`}
            </button>
          ))}
        </div>
        <button className="btn btn-primary" disabled={busy} onClick={() => createOnlineRoom(timerSeconds)}>
          <GameIcon name="flag" size={17} />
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
    </div>
  );
}
