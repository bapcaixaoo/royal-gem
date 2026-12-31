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
  type PurchasedCard,
} from '@royal-gem/shared';
import { ABILITY_META, BOARD_CELL_THEME, CARD_THEME, EMOTE_LIST, GEM_META, ROYAL_THEME } from '../constants';
import { useGameStore } from '../store/gameStore';
import { GameIcon } from './GameIcon';

function renderPurchasedMiniCard(pc: PurchasedCard, idx: number) {
  const effectiveColor = pc.card.bonus === 'copy_color' && pc.assignedColor
    ? pc.assignedColor
    : pc.card.bonus;
  const theme = CARD_THEME[effectiveColor];
  return (
    <div
      key={`${pc.card.id}_${idx}`}
      className="mini-owned-card"
      style={{
        background: theme.bgGradient,
        borderColor: theme.border,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
        <span style={{ fontWeight: 900, fontSize: 12, color: '#fff' }}>{pc.card.points}</span>
        {effectiveColor !== 'none' && effectiveColor !== 'copy_color' ? (
          <GameIcon name={effectiveColor} size={13} />
        ) : pc.card.bonus === 'copy_color' ? (
          <GameIcon name="cards_shuffle" size={11} />
        ) : (
          <GameIcon name="award" size={11} />
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', fontSize: 9 }}>
        <span style={{ opacity: 0.8 }}>C{pc.card.tier}</span>
        {pc.card.crowns > 0 && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 1, color: 'var(--gold)', fontWeight: 800 }}>
            <GameIcon name="crown_a" size={9} />
            {pc.card.crowns}
          </span>
        )}
        {pc.card.bonus === 'copy_color' && pc.assignedColor && (
          <span style={{ color: GEM_META[pc.assignedColor].color, fontWeight: 800 }}>
            {GEM_META[pc.assignedColor].short}
          </span>
        )}
      </div>
    </div>
  );
}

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
    showCollectionDrawer,
    showLogPanel,
    showEmotePicker,
    moveLog,
    activeEmote,
    submitAction,
    dismissPrivacyCurtain,
    setShowOpponentDrawer,
    setShowRoyalDrawer,
    setShowCollectionDrawer,
    setShowLogPanel,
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
      showCollectionDrawer: s.showCollectionDrawer,
      showLogPanel: s.showLogPanel,
      showEmotePicker: s.showEmotePicker,
      moveLog: s.moveLog,
      activeEmote: s.activeEmote,
      submitAction: s.submitAction,
      dismissPrivacyCurtain: s.dismissPrivacyCurtain,
      setShowOpponentDrawer: s.setShowOpponentDrawer,
      setShowRoyalDrawer: s.setShowRoyalDrawer,
      setShowCollectionDrawer: s.setShowCollectionDrawer,
      setShowLogPanel: s.setShowLogPanel,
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

  // Move Log Drawer
  if (showLogPanel) {
    return (
      <>
        {emoteToast}
        <div className="backdrop" onClick={() => setShowLogPanel(false)}>
          <div className="bottom-sheet" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 15, fontWeight: 800 }}>
                <GameIcon name="book_open" size={18} /> Nhật Ký Trận Đấu
              </span>
              <button className="icon-btn-sm" onClick={() => setShowLogPanel(false)} aria-label="Đóng">
                <GameIcon name="cross" size={15} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {moveLog.length === 0 ? (
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Chưa có nước đi nào.</div>
              ) : (
                moveLog.map((entry, idx) => (
                  <div
                    key={entry.id}
                    style={{
                      padding: '7px 10px',
                      borderRadius: 9,
                      background: 'var(--surface-card)',
                      border: '1px solid var(--border)',
                      fontSize: 12.5,
                      opacity: idx === 0 ? 1 : 0.82,
                    }}
                  >
                    {entry.text}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </>
    );
  }

  // Self Collection Drawer
  if (showCollectionDrawer) {
    return (
      <>
        {emoteToast}
        <div className="backdrop" onClick={() => setShowCollectionDrawer(false)}>
          <div className="bottom-sheet" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 15, fontWeight: 800 }}>
                <GameIcon name="cards_fan" size={18} /> Thẻ Đã Mua Của Bạn ({me.cards.length})
              </span>
              <button className="icon-btn-sm" onClick={() => setShowCollectionDrawer(false)} aria-label="Đóng">
                <GameIcon name="cross" size={15} />
              </button>
            </div>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              {REGULAR_GEMS.map((c) => (
                <span
                  key={c}
                  className="stat-pill"
                  style={{
                    background: GEM_META[c].softBg,
                    borderColor: GEM_META[c].color,
                  }}
                >
                  <GameIcon name={c} size={13} /> +{me.bonuses[c]} ({me.colorPoints[c]}Đ)
                </span>
              ))}
            </div>
            {me.cards.length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Bạn chưa mua thẻ nào.</div>
            ) : (
              <div className="owned-cards-grid">
                {me.cards.map((pc, idx) => renderPurchasedMiniCard(pc, idx))}
              </div>
            )}
            {me.royals.length > 0 && (
              <>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)' }}>
                  Thẻ Hoàng Gia đã nhận ({me.royals.length}/2)
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {me.royals.map((r) => {
                    const rt = ROYAL_THEME[r.id];
                    return (
                      <div
                        key={r.id}
                        className="royal-banner-card"
                        style={{
                          background: rt?.bgGradient,
                          borderColor: rt?.border ?? 'var(--gold)',
                        }}
                      >
                        <GameIcon name={rt?.portraitIcon ?? r.icon} size={22} />
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 13, fontWeight: 800 }}>{r.name}</div>
                          <div style={{ fontSize: 11, color: '#fde68a' }}>+{r.points} Điểm</div>
                        </div>
                        {rt && <GameIcon name={rt.gem} size={18} />}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </>
    );
  }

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
              <button className="icon-btn-sm" onClick={() => setShowOpponentDrawer(false)} aria-label="Đóng">
                <GameIcon name="cross" size={15} />
              </button>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <span className="stat-pill"><GameIcon name="star" size={13} /> {opp.prestige}/20 Điểm</span>
              <span className="stat-pill"><GameIcon name="crown_a" size={13} /> {opp.crowns}/10 VM</span>
              <span className="stat-pill"><GameIcon name="book_open" size={13} /> {opp.privileges} Cuộn</span>
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>Bonus vĩnh viễn &amp; Điểm từng màu</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {REGULAR_GEMS.map((c) => (
                <span
                  key={c}
                  className="stat-pill"
                  style={{
                    background: GEM_META[c].softBg,
                    borderColor: GEM_META[c].color,
                  }}
                >
                  <GameIcon name={c} size={14} /> +{opp.bonuses[c]} ({opp.colorPoints[c]}Đ)
                </span>
              ))}
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>Ngọc đang giữ ({totalGemCount(opp.gems)})</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {ALL_GEMS.map((g) =>
                opp.gems[g] > 0 ? (
                  <span
                    key={g}
                    className="stat-pill"
                    style={{
                      background: GEM_META[g].softBg,
                      borderColor: GEM_META[g].color,
                    }}
                  >
                    <GameIcon name={g} size={14} /> {opp.gems[g]}
                  </span>
                ) : null
              )}
            </div>
            {opp.cards.length > 0 && (
              <>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
                  Thẻ đã mua ({opp.cards.length})
                </div>
                <div className="owned-cards-grid">
                  {opp.cards.map((pc, idx) => renderPurchasedMiniCard(pc, idx))}
                </div>
              </>
            )}
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
              Thẻ đang giữ úp ({opp.reserved.length}/3)
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {opp.reserved.map((r, i) => (
                <span key={i} className="stat-pill" style={{ borderColor: 'var(--gold)' }}>
                  <GameIcon name="lock_closed" size={12} /> Cấp {'hidden' in r ? r.tier : r.card.tier}
                </span>
              ))}
            </div>
          </div>
        </div>
      </>
    );
  }

  // Royal Cards Drawer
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
              <button className="icon-btn-sm" onClick={() => setShowRoyalDrawer(false)} aria-label="Đóng">
                <GameIcon name="cross" size={15} />
              </button>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Nhận ngay 1 Thẻ Hoàng Gia khi đạt mốc 3 hoặc 6 Vương Miện. Hoàng Gia không cộng vào điểm Độc Tôn 1 màu.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {publicState.royals.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Tất cả Thẻ Hoàng Gia đã được nhận.</div>
              ) : (
                publicState.royals.map((r) => {
                  const rt = ROYAL_THEME[r.id];
                  return (
                    <div
                      key={r.id}
                      className="royal-banner-card"
                      style={{
                        background: rt?.bgGradient ?? 'var(--surface-card)',
                        borderColor: rt?.border ?? 'var(--gold)',
                        boxShadow: rt ? `inset 0 0 0 1px ${rt.accent}55` : undefined,
                      }}
                    >
                      <img
                        src="/assets/cards/back_royal.webp"
                        alt=""
                        className="royal-bg-tex"
                        draggable={false}
                      />
                      <div className="royal-portrait-box" style={{ borderColor: rt?.accent ?? 'var(--gold)' }}>
                        <GameIcon name={rt?.portraitIcon ?? r.icon} size={24} />
                      </div>
                      <div style={{ flex: 1, position: 'relative', zIndex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ fontWeight: 800, fontSize: 13.5 }}>{r.name}</span>
                          <span style={{ fontWeight: 900, color: 'var(--gold)', fontSize: 13 }}>+{r.points} Đ</span>
                        </div>
                        <div style={{ fontSize: 11.5, color: '#a7f3d0', marginTop: 2 }}>
                          {r.ability
                            ? `${ABILITY_META[r.ability].label}: ${ABILITY_META[r.ability].desc}`
                            : 'Không có hiệu ứng phụ — cộng thẳng 3 Điểm Uy Tín.'}
                        </div>
                      </div>
                      {rt && (
                        <div style={{ position: 'relative', zIndex: 1 }}>
                          <GameIcon name={rt.gem} size={20} />
                        </div>
                      )}
                    </div>
                  );
                })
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
              <GameIcon name="arrow_clockwise" size={16} dark /> Thử Lại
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

  // Pass & Play Privacy Curtain
  if (mode === 'local' && showPrivacyCurtain) {
    return (
      <div className="backdrop center">
        <div className="modal-card" style={{ textAlign: 'center', alignItems: 'center' }}>
          <GameIcon name="dice_shield" size={44} />
          <h2 style={{ margin: 0, fontSize: 20 }}>
            Chuyển Lượt: {publicState.players[publicState.activeSeat].name}
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, width: '100%' }}>
            {publicState.players.map((p) => (
              <div
                key={p.seat}
                style={{
                  background: 'var(--surface-card)',
                  border: `1px solid ${p.seat === publicState.activeSeat ? '#22C55E' : 'var(--border)'}`,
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
                style={{
                  background: BOARD_CELL_THEME[c].bg,
                  borderColor: GEM_META[c].color,
                  justifyContent: 'flex-start',
                }}
                onClick={() => submitAction({ type: 'RESOLVE_COPY_COLOR', color: c })}
              >
                <GameIcon name={c} size={20} />
                <GameIcon name={GEM_META[c].shapeIcon} size={13} white />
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
                style={{
                  background: BOARD_CELL_THEME[g].bg,
                  borderColor: GEM_META[g].color,
                }}
                onClick={() => submitAction({ type: 'RESOLVE_STEAL_GEM', gem: g })}
              >
                <GameIcon name={g} size={20} />
                <GameIcon name={GEM_META[g].shapeIcon} size={12} white />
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
            {publicState.royals.map((r) => {
              const rt = ROYAL_THEME[r.id];
              return (
                <button
                  key={r.id}
                  className="royal-banner-card royal-pick-btn"
                  style={{
                    background: rt?.bgGradient ?? 'var(--surface-card)',
                    borderColor: rt?.border ?? 'var(--gold)',
                    boxShadow: rt ? `inset 0 0 0 1px ${rt.accent}66` : undefined,
                  }}
                  onClick={() => submitAction({ type: 'RESOLVE_ROYAL_PICK', royalId: r.id })}
                >
                  <img
                    src="/assets/cards/back_royal.webp"
                    alt=""
                    className="royal-bg-tex"
                    draggable={false}
                  />
                  <div className="royal-portrait-box" style={{ borderColor: rt?.accent ?? 'var(--gold)' }}>
                    <GameIcon name={rt?.portraitIcon ?? r.icon} size={24} />
                  </div>
                  <div style={{ flex: 1, textAlign: 'left', position: 'relative', zIndex: 1 }}>
                    <div style={{ fontWeight: 800, fontSize: 13.5 }}>{r.name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--gold)' }}>
                      +{r.points} Điểm {r.ability ? `· ${ABILITY_META[r.ability].label}` : ''}
                    </div>
                  </div>
                  {rt && (
                    <div style={{ position: 'relative', zIndex: 1 }}>
                      <GameIcon name={rt.gem} size={20} />
                    </div>
                  )}
                </button>
              );
            })}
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
                  style={{
                    background: BOARD_CELL_THEME[g].bg,
                    borderColor: GEM_META[g].color,
                  }}
                >
                  <GameIcon name={g} size={16} />
                  <GameIcon name={GEM_META[g].shapeIcon} size={10} white />
                  {avail[g]}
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
              <GameIcon name="checkmark" size={15} dark /> Xác Nhận Trả
            </button>
          </div>
        </div>
      </div>
    );
  }

  return emoteToast;
}
