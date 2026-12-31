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

  const barThreatClass =
    !activePuzzle && oppThreats.hasAny
      ? 'threat-danger'
      : !activePuzzle && myThreats.hasAny
      ? 'threat-matchpoint'
      : '';

  return (
    <>
      <header className={`top-bar ${barThreatClass}`.trim()}>
        <button
          className="opp-summary"
          data-dock-target="opp-gems"
          onClick={() => setShowOpponentDrawer(true)}
          aria-label={`Xem bài của ${opp.name}`}
        >
          <div className="opp-col">
            <div className="opp-name-row">
              {(oppThreats.hasAny || myThreats.hasAny) && !activePuzzle && (
                <span
                  className={`radar-dot ${oppThreats.hasAny ? 'danger' : 'safe'}`}
                  aria-label="Cảnh báo"
                />
              )}
              <span className="opp-name">{opp.name}</span>
              {mode === 'online' && !opponentConnected && (
                <span className="opp-dc">(Offline)</span>
              )}
              {roomId && <span className="opp-room">#{roomId}</span>}
              {secLeft !== null && (
                <span className={`timer-badge ${secLeft <= 10 ? 'urgent' : ''}`}>{secLeft}s</span>
              )}
            </div>
            <div className="opp-stats-row">
              <span className={`stat-pill-mini ${oppThreats.prestige ? 'threat-pulse' : ''}`}>
                <GameIcon name="star" size={10} />
                {opp.prestige}/20
              </span>
              <span className={`stat-pill-mini ${oppThreats.crowns ? 'threat-pulse' : ''}`}>
                <GameIcon name="crown_a" size={10} />
                {opp.crowns}/10
              </span>
              <span className={`stat-pill-mini ${oppThreats.monochrome ? 'threat-pulse' : ''}`}>
                <GameIcon name="award" size={10} />
                {oppThreats.maxMonochrome}/10
              </span>
              <span className="stat-pill-mini">
                <GameIcon name="book_open" size={10} />
                {opp.privileges}
              </span>
              <span className="stat-pill-mini">
                <GameIcon name="pouch" size={10} />
                {oppGems}/10
              </span>
            </div>
          </div>
        </button>

        <div className="top-actions">
          <button className="icon-btn-sm" onClick={toggleSfxMute} aria-label="Âm thanh">
            <GameIcon name={sfxMuted ? 'audio_off' : 'audio_on'} size={15} />
          </button>
          <button className="icon-btn-sm" onClick={() => setShowIntro(true)} aria-label="Sổ luật">
            <GameIcon name="book_open" size={15} />
          </button>
          <button className="icon-btn-sm" onClick={() => setShowEmotePicker(true)} aria-label="Biểu cảm">
            <GameIcon name="emote_face_happy" size={16} />
          </button>
          <button className="icon-btn-sm" onClick={backToLobby} aria-label="Về sảnh">
            <GameIcon name="home" size={15} />
          </button>
        </div>
      </header>

      {/* Puzzle Objective Bar (compact single strip when in puzzle mode) */}
      {activePuzzle && (
        <div className="puzzle-bar">
          <div className="puzzle-bar-info">
            <div className="puzzle-bar-title">
              <GameIcon name="emote_idea" size={12} />
              <span>
                Màn {activePuzzle.number}: {activePuzzle.title}
              </span>
              <span className="stat-pill-mini">
                {Math.max(0, activePuzzle.maxPlayerTurns - puzzleTurnsUsed)}/{activePuzzle.maxPlayerTurns} lượt
              </span>
            </div>
            <div className="puzzle-bar-goal">
              {puzzleShowHint ? `Gợi ý: ${activePuzzle.hintText}` : activePuzzle.goalText}
            </div>
          </div>
          <div className="puzzle-bar-actions">
            <button
              className="btn-xs"
              onClick={() => setPuzzleShowHint(!puzzleShowHint)}
            >
              {puzzleShowHint ? 'Mục tiêu' : 'Gợi ý'}
            </button>
            <button className="btn-xs" onClick={restartPuzzle} aria-label="Chơi lại màn">
              <GameIcon name="arrow_clockwise" size={12} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
