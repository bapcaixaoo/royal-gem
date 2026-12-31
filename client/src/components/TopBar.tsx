import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { getPlayerThreats, getPuzzleById, otherSeat, totalGemCount } from '@royal-gem/shared';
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
    activePuzzleId,
    puzzleTurnsUsed,
    puzzleShowHint,
    toggleSfxMute,
    setShowIntro,
    setShowOpponentDrawer,
    setShowEmotePicker,
    setPuzzleShowHint,
    restartPuzzle,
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
      activePuzzleId: s.activePuzzleId,
      puzzleTurnsUsed: s.puzzleTurnsUsed,
      puzzleShowHint: s.puzzleShowHint,
      toggleSfxMute: s.toggleSfxMute,
      setShowIntro: s.setShowIntro,
      setShowOpponentDrawer: s.setShowOpponentDrawer,
      setShowEmotePicker: s.setShowEmotePicker,
      setPuzzleShowHint: s.setPuzzleShowHint,
      restartPuzzle: s.restartPuzzle,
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
  const me = publicState.players[viewerSeat];
  const oppSeat = otherSeat(viewerSeat);
  const opp = publicState.players[oppSeat];
  const oppThreats = getPlayerThreats(opp);
  const myThreats = getPlayerThreats(me);
  const oppGems = totalGemCount(opp.gems);
  const secLeft = turnDeadlineMs ? Math.max(0, Math.ceil((turnDeadlineMs - nowMs) / 1000)) : null;
  const activePuzzle = mode === 'puzzle' && activePuzzleId ? getPuzzleById(activePuzzleId) : null;

  return (
    <>
      <header className="top-bar">
        <button
          className="opp-summary"
          data-dock-target="opp-gems"
          onClick={() => setShowOpponentDrawer(true)}
        >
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

      {/* Puzzle Objective Bar */}
      {activePuzzle && (
        <div className="puzzle-bar">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 800, color: 'var(--gold)' }}>
              <GameIcon name="emote_idea" size={14} />
              <span>Màn {activePuzzle.number}: {activePuzzle.title}</span>
              <span className="stat-pill" style={{ fontSize: 10 }}>
                Lượt: {Math.max(0, activePuzzle.maxPlayerTurns - puzzleTurnsUsed)}/{activePuzzle.maxPlayerTurns}
              </span>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text)' }}>{activePuzzle.goalText}</div>
            {puzzleShowHint && (
              <div style={{ fontSize: 11, color: 'var(--affordable)', fontWeight: 700 }}>
                Gợi ý: {activePuzzle.hintText}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
            <button
              className="btn btn-sm"
              style={{ flex: '0 0 auto' }}
              onClick={() => setPuzzleShowHint(!puzzleShowHint)}
            >
              Gợi ý
            </button>
            <button
              className="btn btn-sm"
              style={{ flex: '0 0 auto' }}
              onClick={restartPuzzle}
              aria-label="Chơi lại màn"
            >
              <GameIcon name="arrow_clockwise" size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Dramatic Threat Radar Banner */}
      {!activePuzzle && oppThreats.hasAny ? (
        <div className="threat-banner">
          <GameIcon name="warning" size={14} />
          <span>
            {oppThreats.prestige
              ? `NGUY HIỂM: Đối thủ đạt ${opp.prestige}/20 Điểm!`
              : oppThreats.crowns
              ? `NGUY HIỂM: Đối thủ đạt ${opp.crowns}/10 Vương Miện!`
              : `NGUY HIỂM: Đối thủ đạt ${oppThreats.maxMonochrome}/10 Độc Tôn!`}
          </span>
        </div>
      ) : !activePuzzle && myThreats.hasAny ? (
        <div className="threat-banner match-point">
          <GameIcon name="star" size={14} />
          <span>
            {myThreats.prestige
              ? `CAO TRÀO: Bạn chỉ còn ${Math.max(0, 20 - me.prestige)} Điểm để thắng!`
              : myThreats.crowns
              ? `CAO TRÀO: Bạn chỉ còn ${Math.max(0, 10 - me.crowns)} Vương Miện để thắng!`
              : `CAO TRÀO: Bạn chỉ còn ${Math.max(0, 10 - myThreats.maxMonochrome)} điểm Độc Tôn!`}
          </span>
        </div>
      ) : null}
    </>
  );
}
