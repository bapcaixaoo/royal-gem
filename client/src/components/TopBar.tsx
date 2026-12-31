import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { getPlayerThreats, otherSeat, totalGemCount } from '@royal-gem/shared';
import { useGameStore } from '../store/gameStore';
import { GameIcon } from './GameIcon';

export function TopBar() {
  const {
    publicState,
    mySeat,
    mode,
    roomId,
    turnDeadlineMs,
    sfxMuted,
    opponentConnected,
    toggleSfxMute,
    setShowIntro,
    setShowOpponentDrawer,
    setShowEmotePicker,
    backToLobby,
  } = useGameStore(
    useShallow((s) => ({
      publicState: s.publicState,
      mySeat: s.mySeat,
      mode: s.mode,
      roomId: s.roomId,
      turnDeadlineMs: s.turnDeadlineMs,
      sfxMuted: s.sfxMuted,
      opponentConnected: s.opponentConnected,
      toggleSfxMute: s.toggleSfxMute,
      setShowIntro: s.setShowIntro,
      setShowOpponentDrawer: s.setShowOpponentDrawer,
      setShowEmotePicker: s.setShowEmotePicker,
      backToLobby: s.backToLobby,
    }))
  );

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!turnDeadlineMs) return;
    const t = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(t);
  }, [turnDeadlineMs]);

  if (!publicState) return null;

  const viewerSeat = mode === 'local' ? publicState.activeSeat : mySeat;
  const oppSeat = otherSeat(viewerSeat);
  const opp = publicState.players[oppSeat];
  const oppThreats = getPlayerThreats(opp);
  const oppGems = totalGemCount(opp.gems);
  const secLeft = turnDeadlineMs ? Math.max(0, Math.ceil((turnDeadlineMs - nowMs) / 1000)) : null;

  return (
    <>
      <header className="top-bar">
        <button className="opp-summary" onClick={() => setShowOpponentDrawer(true)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 800 }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 112 }}>
                {opp.name}
              </span>
              {mode === 'online' && !opponentConnected && (
                <span style={{ color: 'var(--warn)', fontSize: 10 }}>(Mất kết nối)</span>
              )}
              {roomId && (
                <span style={{ fontSize: 10, color: 'var(--cta)', fontWeight: 800 }}>#{roomId}</span>
              )}
            </div>
            <div className="opp-stats-row">
              <span className={`stat-pill ${oppThreats.prestige ? 'threat-pulse' : ''}`}>
                <GameIcon name="star" size={12} /> {opp.prestige}/20
              </span>
              <span className={`stat-pill ${oppThreats.crowns ? 'threat-pulse' : ''}`}>
                <GameIcon name="crown_a" size={12} /> {opp.crowns}/10
              </span>
              <span className={`stat-pill ${oppThreats.monochrome ? 'threat-pulse' : ''}`}>
                <GameIcon name="award" size={12} /> {oppThreats.maxMonochrome}/10
              </span>
              <span className="stat-pill">
                <GameIcon name="book_open" size={12} /> {opp.privileges}
              </span>
              <span className="stat-pill">
                <GameIcon name="pouch" size={12} /> {oppGems}
              </span>
            </div>
          </div>
        </button>

        <div className="top-actions">
          {secLeft !== null && (
            <span className={`timer-badge ${secLeft <= 10 ? 'urgent' : ''}`}>{secLeft}s</span>
          )}
          <button className="icon-btn" onClick={toggleSfxMute} aria-label="Âm thanh">
            <GameIcon name={sfxMuted ? 'audio_off' : 'audio_on'} size={17} />
          </button>
          <button className="icon-btn" onClick={() => setShowIntro(true)} aria-label="Sổ luật">
            <GameIcon name="book_open" size={17} />
          </button>
          <button className="icon-btn" onClick={() => setShowEmotePicker(true)} aria-label="Biểu cảm">
            <GameIcon name="emote_face_happy" size={18} />
          </button>
          <button className="icon-btn" onClick={backToLobby} aria-label="Về sảnh">
            <GameIcon name="home" size={17} />
          </button>
        </div>
      </header>

      {oppThreats.hasAny && (
        <div className="threat-banner">
          <GameIcon name="warning" size={14} />
          <span>
            {oppThreats.prestige
              ? `Đối thủ sắp thắng Điểm Uy Tín (${opp.prestige}/20)!`
              : oppThreats.crowns
              ? `Đối thủ sắp thắng Vương Miện (${opp.crowns}/10)!`
              : `Đối thủ sắp thắng Độc Tôn 1 Màu (${oppThreats.maxMonochrome}/10)!`}
          </span>
        </div>
      )}
    </>
  );
}
