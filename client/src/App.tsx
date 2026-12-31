import { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { computeCardPayment, type CardTier } from '@royal-gem/shared';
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
    mobileTab,
    toastError,
    connStatus,
    publicState,
    mySeat,
    mode,
    selectedCount,
    setShowIntro,
    setMobileTab,
    resumeOnlineIfPossible,
    joinOnlineRoom,
    backToLobby,
  } = useGameStore(
    useShallow((s) => ({
      screen: s.screen,
      showIntro: s.showIntro,
      waitingForOpponent: s.waitingForOpponent,
      roomId: s.roomId,
      mobileTab: s.mobileTab,
      toastError: s.toastError,
      connStatus: s.connStatus,
      publicState: s.publicState,
      mySeat: s.mySeat,
      mode: s.mode,
      selectedCount: s.selectedPositions.length,
      setShowIntro: s.setShowIntro,
      setMobileTab: s.setMobileTab,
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

  let affordableCount = 0;
  if (publicState) {
    const viewerSeat = mode === 'local' ? publicState.activeSeat : mySeat;
    const me = publicState.players[viewerSeat];
    for (const tier of [1, 2, 3] as CardTier[]) {
      for (const card of publicState.market[tier]) {
        if (computeCardPayment(me, card).canAfford) affordableCount += 1;
      }
    }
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
          <GameIcon name="multiplayer" size={46} />
          <h2 style={{ margin: 0, fontSize: 22 }}>Phòng #{roomId}</h2>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13.5 }}>
            Đang chờ đối thủ vào phòng... Chia sẻ mã hoặc đường dẫn mời bên dưới:
          </p>
          <button className="btn btn-primary" style={{ width: '100%' }} onClick={copyInviteLink}>
            <GameIcon name="share2" size={18} />
            {copied ? 'Đã sao chép link mời!' : 'Sao chép link mời 1 chạm'}
          </button>
          <button className="btn" style={{ width: '100%' }} onClick={backToLobby}>
            <GameIcon name="home" size={16} /> Hủy & Về Sảnh
          </button>
        </div>
      ) : publicState ? (
        <>
          <TopBar />
          <RoyalStrip />

          <div className="mobile-tabs">
            <button
              className={`tab-btn ${mobileTab === 'board' ? 'active' : ''}`}
              onClick={() => setMobileTab('board')}
            >
              <GameIcon name="diamond" size={15} /> Bảng Ngọc {selectedCount > 0 ? `(${selectedCount})` : '5x5'}
            </button>
            <button
              className={`tab-btn ${mobileTab === 'market' ? 'active' : ''}`}
              onClick={() => setMobileTab('market')}
            >
              <GameIcon name="cards_stack" size={15} /> Thẻ Bài {affordableCount > 0 ? `(${affordableCount} mua)` : ''}
            </button>
          </div>

          <main className="playfield">
            <CardMarket className={mobileTab === 'board' ? 'tab-hidden' : ''} />
            <GemBoard5x5 className={mobileTab === 'market' ? 'tab-hidden' : ''} />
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
            top: 58,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 75,
            padding: '8px 14px',
            borderRadius: 10,
            background: 'rgba(239, 68, 68, 0.92)',
            color: '#fff',
            fontSize: 12.5,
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
