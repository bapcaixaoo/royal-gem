import { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from './store/gameStore';
import { audioManager } from './audio/AudioManager';
import { VfxCanvas } from './vfx/VfxCanvas';
import { HomeLobby } from './components/HomeLobby';
import { IntroModal } from './components/IntroModal';
import { TopBar } from './components/TopBar';
import { RoyalStrip } from './components/RoyalStrip';
import { CardMarket } from './components/CardMarket';
import { GemBoard5x5 } from './components/GemBoard5x5';
import { PlayerDock } from './components/PlayerDock';
import { CardBottomSheet } from './components/CardBottomSheet';
import { PhaseModal } from './components/PhaseModal';
import { VictoryOverlay } from './components/VictoryOverlay';
import { GameIcon } from './components/GameIcon';

export function App() {
  const {
    screen,
    showIntro,
    waitingForOpponent,
    roomId,
    toastError,
    connStatus,
    publicState,
    setShowIntro,
    resumeOnlineIfPossible,
    joinOnlineRoom,
    backToLobby,
  } = useGameStore(
    useShallow((s) => ({
      screen: s.screen,
      showIntro: s.showIntro,
      waitingForOpponent: s.waitingForOpponent,
      roomId: s.roomId,
      toastError: s.toastError,
      connStatus: s.connStatus,
      publicState: s.publicState,
      setShowIntro: s.setShowIntro,
      resumeOnlineIfPossible: s.resumeOnlineIfPossible,
      joinOnlineRoom: s.joinOnlineRoom,
      backToLobby: s.backToLobby,
    }))
  );

  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const unbind = audioManager.bindUnlockListeners();
    const match = window.location.pathname.match(/^\/r\/([A-Za-z0-9]{4})$/);
    if (match) {
      resumeOnlineIfPossible(match[1].toUpperCase());
    }
    return () => {
      unbind();
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, [resumeOnlineIfPossible]);

  const urlJoinMatch =
    typeof window !== 'undefined'
      ? window.location.pathname.match(/^\/r\/([A-Za-z0-9]{4})$/)
      : null;

  function copyInviteLink() {
    if (!roomId) return;
    const url = `${window.location.origin}/r/${roomId}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="app-shell">
      <VfxCanvas />

      {screen === 'lobby' ? (
        <>
          <HomeLobby />
          {urlJoinMatch && (
            <div className="backdrop center">
              <div className="modal-card" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 16, fontWeight: 800 }}>
                  Lời mời vào phòng #{urlJoinMatch[1].toUpperCase()}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    className="btn btn-buy"
                    onClick={() => joinOnlineRoom(urlJoinMatch[1].toUpperCase())}
                  >
                    Tham Gia Ngay
                  </button>
                  <button className="btn" onClick={backToLobby}>
                    Hủy
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      ) : waitingForOpponent ? (
        <div className="lobby-wrap" style={{ textAlign: 'center', alignItems: 'center' }}>
          <div className="hero-emblem-wrap">
            <img
              src="/assets/cards/back_royal.webp"
              alt=""
              className="hero-fan-card left"
              draggable={false}
            />
            <img
              src="/assets/cards/back_t2.webp"
              alt=""
              className="hero-fan-card right"
              draggable={false}
            />
            <div className="hero-center-crest">
              <GameIcon name="crown_b" size={38} />
            </div>
          </div>
          <div className="hero-gem-arc">
            <GameIcon name="ruby" size={24} />
            <GameIcon name="sapphire" size={24} />
            <GameIcon name="pearl" size={26} />
            <GameIcon name="emerald" size={24} />
            <GameIcon name="gold" size={24} />
          </div>
          <h2 style={{ margin: 0, fontSize: 22 }}>Phòng #{roomId}</h2>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13.5 }}>
            Đang chờ đối thủ vào phòng... Chia sẻ mã hoặc đường dẫn mời bên dưới:
          </p>
          <button className="btn btn-primary" style={{ width: '100%' }} onClick={copyInviteLink}>
            <GameIcon name="share2" size={18} dark />
            {copied ? 'Đã sao chép link mời!' : 'Sao chép link mời 1 chạm'}
          </button>
          <button className="btn" style={{ width: '100%' }} onClick={backToLobby}>
            <GameIcon name="home" size={16} /> Hủy &amp; Về Sảnh
          </button>
        </div>
      ) : publicState ? (
        <>
          <TopBar />
          <RoyalStrip />

          <main className="playfield">
            <CardMarket />
            <GemBoard5x5 />
          </main>

          <PlayerDock />
          <CardBottomSheet />
          <PhaseModal />
          <VictoryOverlay />
        </>
      ) : null}

      {connStatus === 'waking' && (
        <div
          style={{
            position: 'fixed',
            bottom: 16,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 70,
            padding: '8px 14px',
            borderRadius: 12,
            background: 'var(--surface-elevated)',
            border: '1px solid var(--cta)',
            fontSize: 12.5,
            fontWeight: 700,
          }}
        >
          Đang đánh thức máy chủ...
        </div>
      )}

      {toastError && screen === 'game' && (
        <div
          style={{
            position: 'fixed',
            top: 52,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 75,
            padding: '7px 13px',
            borderRadius: 10,
            background: 'rgba(239, 68, 68, 0.94)',
            color: '#fff',
            fontSize: 12,
            fontWeight: 700,
            maxWidth: '90vw',
            textAlign: 'center',
          }}
        >
          {toastError}
        </div>
      )}

      {showIntro && <IntroModal onClose={() => setShowIntro(false)} />}
    </div>
  );
}
