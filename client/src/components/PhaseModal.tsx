import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  ALL_GEMS,
  NON_GOLD_GEMS,
  REGULAR_GEMS,
  getMaxMonochrome,
  getOwnedRegularColors,
  getPuzzleById,
  otherSeat,
  totalGemCount,
  type GemType,
} from '@royal-gem/shared';
import { ABILITY_META, EMOTE_LIST, GEM_META } from '../constants';
import { useGameStore } from '../store/gameStore';
import { GameIcon } from './GameIcon';

export function PhaseModal() {
  const {
    publicState,
    mySeat,
    mode,
    activePuzzleId,
    puzzleFailed,
    showPrivacyCurtain,
    showOpponentDrawer,
    showRoyalDrawer,
    showEmotePicker,
    activeEmote,
    submitAction,
    dismissPrivacyCurtain,
    setShowOpponentDrawer,
    setShowRoyalDrawer,
    setShowEmotePicker,
    setPuzzleShowHint,
    restartPuzzle,
    setShowPuzzleList,
    backToLobby,
    sendEmote,
  } = useGameStore(
    useShallow((s) => ({
      publicState: s.publicState,
      mySeat: s.mySeat,
      mode: s.mode,
      activePuzzleId: s.activePuzzleId,
      puzzleFailed: s.puzzleFailed,
      showPrivacyCurtain: s.showPrivacyCurtain,
      showOpponentDrawer: s.showOpponentDrawer,
      showRoyalDrawer: s.showRoyalDrawer,
      showEmotePicker: s.showEmotePicker,
      activeEmote: s.activeEmote,
      submitAction: s.submitAction,
      dismissPrivacyCurtain: s.dismissPrivacyCurtain,
      setShowOpponentDrawer: s.setShowOpponentDrawer,
      setShowRoyalDrawer: s.setShowRoyalDrawer,
      setShowEmotePicker: s.setShowEmotePicker,
      setPuzzleShowHint: s.setPuzzleShowHint,
      restartPuzzle: s.restartPuzzle,
      setShowPuzzleList: s.setShowPuzzleList,
      backToLobby: s.backToLobby,
      sendEmote: s.sendEmote,
    }))
  );

  const [discardPick, setDiscardPick] = useState<GemType[]>([]);

  if (!publicState) return null;

  const viewerSeat = mode === 'local' ? publicState.activeSeat : mySeat;
  const me = publicState.players[viewerSeat];
  const opp = publicState.players[otherSeat(viewerSeat)];
  const isMyTurn = publicState.activeSeat === viewerSeat;

  // Floating Emote Toast
  const emoteToast = activeEmote ? (
    <div className="emote-toast">
      <GameIcon name={activeEmote.emoteId} size={32} />
      <span style={{ fontSize: 12.5, fontWeight: 800 }}>{activeEmote.senderName}</span>
    </div>
  ) : null;

  // Emote Picker Modal
  if (showEmotePicker) {
    return (
      <>
        {emoteToast}
        <div className="backdrop center" onClick={() => setShowEmotePicker(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ fontWeight: 800, fontSize: 15 }}>Gửi Biểu Cảm 1v1</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {EMOTE_LIST.map((em) => (
                <button
                  key={em.id}
                  className="btn"
                  style={{ flexDirection: 'column', minHeight: 68, gap: 4 }}
                  onClick={() => sendEmote(em.id)}
                >
                  <GameIcon name={em.id} size={30} />
                  <span style={{ fontSize: 11 }}>{em.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </>
    );
  }

  // Opponent Inspector Drawer
  if (showOpponentDrawer) {
    return (
      <>
        {emoteToast}
        <div className="backdrop" onClick={() => setShowOpponentDrawer(false)}>
          <div className="bottom-sheet" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 16, fontWeight: 800 }}>{opp.name}</span>
              <button className="icon-btn" onClick={() => setShowOpponentDrawer(false)}>
                <GameIcon name="cross" size={16} />
              </button>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span className="stat-pill"><GameIcon name="star" size={13} /> {opp.prestige}/20 Điểm</span>
              <span className="stat-pill"><GameIcon name="crown_a" size={13} /> {opp.crowns}/10 VM</span>
              <span className="stat-pill"><GameIcon name="book_open" size={13} /> {opp.privileges} Cuộn</span>
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>Bonus vĩnh viễn & Điểm từng màu</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {REGULAR_GEMS.map((c) => (
                <span key={c} className="stat-pill" style={{ borderColor: GEM_META[c].color }}>
                  <GameIcon name={c} size={14} /> +{opp.bonuses[c]} ({opp.colorPoints[c]}Đ)
                </span>
              ))}
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>Ngọc đang giữ ({totalGemCount(opp.gems)})</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {ALL_GEMS.map((g) =>
                opp.gems[g] > 0 ? (
                  <span key={g} className="stat-pill" style={{ borderColor: GEM_META[g].color }}>
                    <GameIcon name={g} size={14} /> {opp.gems[g]}
                  </span>
                ) : null
              )}
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
              Thẻ đang giữ úp ({opp.reserved.length}/3)
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {opp.reserved.map((r, i) => (
                <span key={i} className="stat-pill">
                  <GameIcon name="lock_closed" size={12} /> Cấp {'hidden' in r ? r.tier : r.card.tier}
                </span>
              ))}
            </div>
          </div>
        </div>
      </>
    );
  }

  // Royal Cards Drawer (zero hover dependency)
  if (showRoyalDrawer) {
    return (
      <>
        {emoteToast}
        <div className="backdrop" onClick={() => setShowRoyalDrawer(false)}>
          <div className="bottom-sheet" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 16, fontWeight: 800, color: 'var(--gold)' }}>
                <GameIcon name="crown_b" size={20} /> Thẻ Hoàng Gia Còn Lại ({publicState.royals.length})
              </span>
              <button className="icon-btn" onClick={() => setShowRoyalDrawer(false)} aria-label="Đóng">
                <GameIcon name="cross" size={16} />
              </button>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Nhận ngay 1 Thẻ Hoàng Gia khi đạt mốc 3 hoặc 6 Vương Miện. Hoàng Gia không cộng vào điểm Độc Tôn 1 màu.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {publicState.royals.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Tất cả Thẻ Hoàng Gia đã được nhận.</div>
              ) : (
                publicState.royals.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      background: 'var(--surface-card)',
                      border: '1px solid rgba(250, 204, 21, 0.4)',
                      borderRadius: 12,
                      padding: 10,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 13.5 }}>
                        <GameIcon name={r.icon} size={18} /> {r.name}
                      </span>
                      <span style={{ fontWeight: 800, color: 'var(--gold)', fontSize: 12.5 }}>+{r.points} Điểm</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--affordable)' }}>
                      {r.ability
                        ? `${ABILITY_META[r.ability].label}: ${ABILITY_META[r.ability].desc}`
                        : 'Không có hiệu ứng phụ — cộng thẳng 3 Điểm Uy Tín.'}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </>
    );
  }

  // Puzzle Failed Modal
  if (mode === 'puzzle' && puzzleFailed && publicState.phase !== 'GAME_OVER') {
    const puzzle = activePuzzleId ? getPuzzleById(activePuzzleId) : null;
    return (
      <div className="backdrop center">
        <div className="modal-card" style={{ textAlign: 'center', alignItems: 'center' }}>
          <GameIcon name="warning" size={40} />
          <h2 style={{ margin: 0, fontSize: 20, color: 'var(--warn)' }}>Chưa Đúng Lời Giải!</h2>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
            {puzzle
              ? `Màn "${puzzle.title}" cần thắng trong ${puzzle.maxPlayerTurns} lượt.`
              : 'Thử lại một hướng đi khác nhé!'}
          </p>
          <div style={{ display: 'flex', gap: 8, width: '100%' }}>
            <button className="btn btn-buy" onClick={restartPuzzle}>
              <GameIcon name="arrow_clockwise" size={16} /> Thử Lại
            </button>
            <button
              className="btn"
              onClick={() => {
                setPuzzleShowHint(true);
                restartPuzzle();
              }}
            >
              <GameIcon name="emote_idea" size={16} /> Xem Gợi Ý
            </button>
          </div>
          <button
            className="btn btn-sm"
            style={{ width: '100%' }}
            onClick={() => {
              setShowPuzzleList(true);
              backToLobby();
            }}
          >
            Chọn Màn Khác
          </button>
        </div>
      </div>
    );
  }

  // Pass & Play Privacy Curtain (shows score summary without leaking hidden reserved cards)
  if (mode === 'local' && showPrivacyCurtain) {
    return (
      <div className="backdrop center">
        <div className="modal-card" style={{ textAlign: 'center', alignItems: 'center' }}>
          <GameIcon name="shield" size={44} />
          <h2 style={{ margin: 0, fontSize: 20 }}>
            Chuyển Lượt: {publicState.players[publicState.activeSeat].name}
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, width: '100%' }}>
            {publicState.players.map((p) => (
              <div
                key={p.seat}
                style={{
                  background: 'var(--surface-card)',
                  border: `1px solid ${p.seat === publicState.activeSeat ? 'var(--affordable)' : 'var(--border)'}`,
                  borderRadius: 10,
                  padding: 8,
                  fontSize: 12,
                }}
              >
                <div style={{ fontWeight: 800, marginBottom: 3 }}>{p.name}</div>
                <div>
                  {p.prestige}Đ · {p.crowns}VM · {getMaxMonochrome(p).value}ĐT
                </div>
              </div>
            ))}
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
            Chạm nút bên dưới khi người chơi mới đã cầm máy để tránh lộ bài giữ úp.
          </p>
          <button className="btn btn-buy" style={{ width: '100%' }} onClick={dismissPrivacyCurtain}>
            Sẵn Sàng - Bắt Đầu Lượt
          </button>
        </div>
      </div>
    );
  }

  // Active resolution phases
  if (!isMyTurn) return emoteToast;

  if (publicState.phase === 'RESOLVE_COPY_COLOR') {
    const owned = getOwnedRegularColors({ ...me } as never);
    return (
      <div className="backdrop center">
        <div className="modal-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 16 }}>
            <GameIcon name="cards_shuffle" size={22} /> Chọn Màu Sao Chép
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {owned.map((c) => (
              <button
                key={c}
                className="btn"
                style={{ borderColor: GEM_META[c].color, justifyContent: 'flex-start' }}
                onClick={() => submitAction({ type: 'RESOLVE_COPY_COLOR', color: c })}
              >
                <GameIcon name={c} size={20} />
                <span>{GEM_META[c].label} (đang có {me.colorPoints[c]}Đ Độc Tôn)</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (publicState.phase === 'RESOLVE_STEAL_GEM') {
    const stealable = NON_GOLD_GEMS.filter((g) => opp.gems[g] > 0);
    return (
      <div className="backdrop center">
        <div className="modal-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 16 }}>
            <GameIcon name="hand_token" size={22} /> Cướp 1 Ngọc Từ {opp.name}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
            {stealable.map((g) => (
              <button
                key={g}
                className="btn"
                style={{ borderColor: GEM_META[g].color }}
                onClick={() => submitAction({ type: 'RESOLVE_STEAL_GEM', gem: g })}
              >
                <GameIcon name={g} size={20} />
                <span>{GEM_META[g].label} ({opp.gems[g]})</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (publicState.phase === 'RESOLVE_ROYAL_PICK') {
    return (
      <div className="backdrop center">
        <div className="modal-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 16, color: 'var(--gold)' }}>
            <GameIcon name="crown_b" size={24} /> Chọn Thẻ Hoàng Gia ({publicState.pendingRoyalPicks})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {publicState.royals.map((r) => (
              <button
                key={r.id}
                className="btn"
                style={{
                  borderColor: 'var(--gold)',
                  justifyContent: 'space-between',
                  padding: '0 14px',
                }}
                onClick={() => submitAction({ type: 'RESOLVE_ROYAL_PICK', royalId: r.id })}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <GameIcon name={r.icon} size={20} />
                  <span>{r.name}</span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--gold)' }}>
                  +{r.points}Đ {r.ability ? `· ${ABILITY_META[r.ability].label}` : ''}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (publicState.phase === 'RESOLVE_DISCARD_GEMS') {
    const excess = totalGemCount(me.gems) - 10;
    const avail = { ...me.gems };
    for (const g of discardPick) avail[g] -= 1;

    return (
      <div className="backdrop center">
        <div className="modal-card">
          <div style={{ fontWeight: 800, fontSize: 16 }}>
            Trả Bớt {excess} Viên Ngọc (Giới hạn 10)
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            Đã chọn: {discardPick.length}/{excess}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 7 }}>
            {ALL_GEMS.map((g) =>
              me.gems[g] > 0 ? (
                <button
                  key={g}
                  className="btn btn-sm"
                  disabled={avail[g] <= 0 || discardPick.length >= excess}
                  onClick={() => setDiscardPick((p) => [...p, g])}
                  style={{ borderColor: GEM_META[g].color }}
                >
                  <GameIcon name={g} size={16} /> {avail[g]}
                </button>
              ) : null
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" onClick={() => setDiscardPick([])}>
              Chọn lại
            </button>
            <button
              className="btn btn-buy"
              disabled={discardPick.length !== excess}
              onClick={() => {
                submitAction({ type: 'RESOLVE_DISCARD_GEMS', gems: discardPick });
                setDiscardPick([]);
              }}
            >
              Xác Nhận Trả
            </button>
          </div>
        </div>
      </div>
    );
  }

  return emoteToast;
}
