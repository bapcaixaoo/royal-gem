import { create } from 'zustand';
import {
  applyAction,
  chooseAiAction,
  createInitialState,
  findGemsOfType,
  sanitizeStateForSeat,
  type AiDifficulty,
  type CardDef,
  type CardTier,
  type EmoteId,
  type GameAction,
  type GameEvent,
  type GameState,
  type GridPos,
  type PublicGameState,
  type SeatIndex,
  type TurnTimerSeconds,
} from '@royal-gem/shared';
import { GEM_META } from '../constants';
import { audioManager } from '../audio/AudioManager';
import { vfxEngine } from '../vfx/Vfx2DEngine';
import { WsClient, loadSavedSession, saveSession } from '../net/wsClient';

export type AppScreen = 'lobby' | 'game';
export type GameMode = 'bot' | 'local' | 'online';

export interface MoveLogEntry {
  id: number;
  text: string;
}

export interface PlayerStats {
  wins: number;
  losses: number;
  streak: number;
  bestStreak: number;
}

const STATS_KEY = 'rgd_stats_v1';
const INTRO_KEY = 'rgd_intro_seen_v1';

function loadStats(): PlayerStats {
  if (typeof window === 'undefined') return { wins: 0, losses: 0, streak: 0, bestStreak: 0 };
  try {
    const raw = window.localStorage.getItem(STATS_KEY);
    if (!raw) return { wins: 0, losses: 0, streak: 0, bestStreak: 0 };
    const p = JSON.parse(raw) as Partial<PlayerStats>;
    return {
      wins: Number(p.wins) || 0,
      losses: Number(p.losses) || 0,
      streak: Number(p.streak) || 0,
      bestStreak: Number(p.bestStreak) || 0,
    };
  } catch {
    return { wins: 0, losses: 0, streak: 0, bestStreak: 0 };
  }
}

function saveStats(stats: PlayerStats): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore
  }
}

export function hasSeenIntro(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(INTRO_KEY) === '1';
  } catch {
    return true;
  }
}

export function markIntroSeen(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(INTRO_KEY, '1');
  } catch {
    // ignore
  }
}

function formatEventLog(ev: GameEvent, state: PublicGameState | null): string | null {
  const actor =
    'seat' in ev ? state?.players[ev.seat]?.name ?? `P${ev.seat + 1}` : '';
  switch (ev.type) {
    case 'TAKE_GEMS': {
      const names = ev.gems.map((g) => GEM_META[g].short).join('+');
      return `${actor} lấy ${names}${ev.penalty ? ' (tặng Cuộn)' : ''}`;
    }
    case 'USE_PRIVILEGE':
      return `${actor} dùng Cuộn lấy ${GEM_META[ev.gem].short}`;
    case 'REFILL_BOARD':
      return `${actor} Refill bảng (tặng Cuộn)`;
    case 'FREE_REFILL':
      return `Tự động Refill miễn phí cho ${actor}`;
    case 'RESERVE_CARD':
      return `${actor} giữ 1 thẻ C${ev.tier} (+1 Vàng)`;
    case 'BUY_CARD':
      return `${actor} mua thẻ C${ev.tier} (+${ev.points}Đ ${ev.crowns > 0 ? ev.crowns + 'VM' : ''})`;
    case 'ROYAL_CLAIM':
      return `${actor} nhận ${ev.name}`;
    case 'STEAL_GEM':
      return `${actor} cướp ${GEM_META[ev.gem].label}`;
    case 'EXTRA_TURN':
      return `${actor} được đi thêm lượt!`;
    case 'THREAT_ALERT':
      return ev.kind === 'PRESTIGE'
        ? `Cảnh báo: ${actor} đạt ${ev.value}/20 Điểm!`
        : ev.kind === 'CROWNS'
        ? `Cảnh báo: ${actor} đạt ${ev.value}/10 Vương Miện!`
        : `Cảnh báo: ${actor} đạt ${ev.value}/10 Độc Tôn!`;
    default:
      return null;
  }
}

let aiTimer: ReturnType<typeof setTimeout> | null = null;
let emoteTimer: ReturnType<typeof setTimeout> | null = null;
let wsClient: WsClient | null = null;
let logSeq = 1;

function clearAiTimer(): void {
  if (aiTimer) {
    clearTimeout(aiTimer);
    aiTimer = null;
  }
}

function triggerEventFeedback(events: GameEvent[], state: PublicGameState | null, mySeat: SeatIndex | null): void {
  for (const ev of events) {
    if (ev.type === 'TAKE_GEMS') {
      audioManager.play('gem_take', { volume: 0.6 });
      audioManager.vibrate(15);
      vfxEngine.spawnSprite('gem_pickup', undefined, undefined, 1.8);
    } else if (ev.type === 'USE_PRIVILEGE') {
      audioManager.play('privilege_use');
      vfxEngine.spawnSprite('privilege_use', undefined, undefined, 1.8);
    } else if (ev.type === 'REFILL_BOARD' || ev.type === 'FREE_REFILL') {
      audioManager.playSpiralClacks(ev.filledPositions.length);
      vfxEngine.spawnSprite('board_refill', undefined, undefined, 2.0);
    } else if (ev.type === 'RESERVE_CARD') {
      audioManager.play('card_reserve');
      vfxEngine.spawnSprite('card_reveal', undefined, undefined, 1.7);
    } else if (ev.type === 'BUY_CARD') {
      audioManager.play('card_buy', { volume: 0.75 });
      audioManager.vibrate([18, 30, 18]);
      const spriteId =
        ev.bonus === 'ruby'
          ? 'buy_ruby'
          : ev.bonus === 'sapphire'
          ? 'buy_sapphire'
          : ev.bonus === 'emerald'
          ? 'buy_emerald'
          : ev.bonus === 'diamond'
          ? 'buy_diamond'
          : ev.bonus === 'onyx'
          ? 'buy_onyx'
          : 'card_reveal';
      vfxEngine.spawnSprite(spriteId, undefined, undefined, 2.1);
    } else if (ev.type === 'ROYAL_CLAIM') {
      audioManager.play('royal_claim', { volume: 0.8 });
      audioManager.vibrate([25, 40, 25]);
      vfxEngine.spawnSprite('royal_claim', undefined, undefined, 2.2);
    } else if (ev.type === 'GRANT_PRIVILEGE') {
      audioManager.play('privilege_gain', { volume: 0.65 });
    } else if (ev.type === 'STEAL_GEM') {
      audioManager.play('steal_gem', { volume: 0.7 });
    } else if (ev.type === 'EXTRA_TURN') {
      audioManager.play('extra_turn', { volume: 0.7 });
    } else if (ev.type === 'GAME_OVER') {
      const won = !ev.isDraw && (mySeat === null || ev.winnerSeat === mySeat);
      audioManager.play(won ? 'match_win' : 'match_lose', { volume: 0.75 });
      audioManager.vibrate(won ? [40, 40, 80] : 50);
      if (won) vfxEngine.spawnVictoryShow();
    }
  }
  void state;
}

interface GameStoreState {
  screen: AppScreen;
  mode: GameMode;
  difficulty: AiDifficulty;
  hintEnabled: boolean;
  playerName: string;
  mySeat: SeatIndex;
  roomId: string | null;
  waitingForOpponent: boolean;
  opponentConnected: boolean;
  connStatus: 'idle' | 'waking' | 'connecting' | 'open' | 'closed';
  turnDeadlineMs: number | null;
  timerSeconds: TurnTimerSeconds;

  localState: GameState | null;
  publicState: PublicGameState | null;
  selectedPositions: GridPos[];
  privilegeMode: boolean;
  reserveTarget: { cardId?: string; deckTier?: CardTier } | null;
  inspectedCard: { card: CardDef; fromReserved: boolean } | null;
  wishlistCardId: string | null;
  moveLog: MoveLogEntry[];
  toastError: string | null;
  activeEmote: { seat: SeatIndex; emoteId: EmoteId; senderName: string } | null;
  showPrivacyCurtain: boolean;
  lastActiveSeat: SeatIndex;
  showIntro: boolean;
  showOpponentDrawer: boolean;
  showEmotePicker: boolean;
  showLogPanel: boolean;
  mobileTab: 'board' | 'market';
  stats: PlayerStats;
  sfxMuted: boolean;
  bgmMuted: boolean;

  setPlayerName: (name: string) => void;
  setDifficulty: (diff: AiDifficulty) => void;
  setHintEnabled: (val: boolean) => void;
  setTimerSeconds: (sec: TurnTimerSeconds) => void;
  setMobileTab: (tab: 'board' | 'market') => void;
  setShowIntro: (show: boolean) => void;
  setShowOpponentDrawer: (show: boolean) => void;
  setShowEmotePicker: (show: boolean) => void;
  setShowLogPanel: (show: boolean) => void;
  setInspectedCard: (item: { card: CardDef; fromReserved: boolean } | null) => void;
  toggleWishlist: (cardId: string) => void;
  toggleSfxMute: () => void;
  toggleBgmMute: () => void;
  clearError: () => void;
  dismissPrivacyCurtain: () => void;

  startBotGame: (difficulty?: AiDifficulty) => void;
  startLocalGame: () => void;
  createOnlineRoom: (timerSeconds?: TurnTimerSeconds) => Promise<void>;
  joinOnlineRoom: (roomId: string) => Promise<void>;
  resumeOnlineIfPossible: (urlRoomId?: string) => void;
  rematch: () => void;
  resignOnline: () => void;
  backToLobby: () => void;

  toggleSelectGem: (pos: GridPos) => void;
  setSelectedPositions: (positions: GridPos[]) => void;
  clearSelection: () => void;
  togglePrivilegeMode: () => void;
  beginReserveCard: (target: { cardId?: string; deckTier?: CardTier }) => void;
  cancelReserve: () => void;
  submitAction: (action: GameAction) => void;
  sendEmote: (emoteId: EmoteId) => void;
  disposeMatch: () => void;
  resetStore: () => void;
}

export const useGameStore = create<GameStoreState>((set, get) => {
  function recordGameOverStats(state: PublicGameState, mySeat: SeatIndex, mode: GameMode): void {
    if (state.phase !== 'GAME_OVER' || state.isDraw || mode === 'local') return;
    const prev = get().stats;
    const won = state.winnerSeat === mySeat;
    const next: PlayerStats = won
      ? {
          wins: prev.wins + 1,
          losses: prev.losses,
          streak: prev.streak + 1,
          bestStreak: Math.max(prev.bestStreak, prev.streak + 1),
        }
      : {
          wins: prev.wins,
          losses: prev.losses + 1,
          streak: 0,
          bestStreak: prev.bestStreak,
        };
    saveStats(next);
    set({ stats: next });
  }

  function appendLogs(events: GameEvent[], state: PublicGameState | null): void {
    const entries: MoveLogEntry[] = [];
    for (const ev of events) {
      const text = formatEventLog(ev, state);
      if (text) entries.push({ id: logSeq++, text });
    }
    if (entries.length === 0) return;
    set((s) => ({
      moveLog: [...entries.reverse(), ...s.moveLog].slice(0, 6),
    }));
  }

  function showErrorToast(msg: string): void {
    audioManager.play('ui_error', { volume: 0.55 });
    set({ toastError: msg });
    setTimeout(() => {
      if (get().toastError === msg) set({ toastError: null });
    }, 2800);
  }

  function scheduleBotIfNeeded(): void {
    clearAiTimer();
    const st = get();
    if (st.mode !== 'bot' || !st.localState) return;
    if (st.localState.phase === 'GAME_OVER') return;
    if (st.localState.activeSeat === st.mySeat) return;

    aiTimer = setTimeout(() => {
      const cur = get();
      if (cur.mode !== 'bot' || !cur.localState || cur.localState.phase === 'GAME_OVER') return;
      if (cur.localState.activeSeat === cur.mySeat) return;
      try {
        const action = chooseAiAction(cur.localState, cur.difficulty);
        applyLocalAction(action);
      } catch {
        // ignore if state changed
      }
    }, 520);
  }

  function applyLocalAction(action: GameAction): void {
    const cur = get();
    if (!cur.localState) return;
    try {
      const prevSeat = cur.localState.activeSeat;
      const res = applyAction(cur.localState, action);
      const viewerSeat: SeatIndex = cur.mode === 'bot' ? cur.mySeat : res.state.activeSeat;
      const pub = sanitizeStateForSeat(res.state, viewerSeat);
      const seatChanged = cur.mode === 'local' && res.state.phase !== 'GAME_OVER' && res.state.activeSeat !== prevSeat;

      set({
        localState: res.state,
        publicState: pub,
        selectedPositions: [],
        privilegeMode: false,
        reserveTarget: null,
        inspectedCard: null,
        showPrivacyCurtain: seatChanged,
        lastActiveSeat: res.state.activeSeat,
      });

      appendLogs(res.events, pub);
      triggerEventFeedback(res.events, pub, cur.mode === 'local' ? null : cur.mySeat);

      if (res.state.phase === 'GAME_OVER') {
        recordGameOverStats(pub, cur.mySeat, cur.mode);
      } else {
        scheduleBotIfNeeded();
      }
    } catch (err) {
      showErrorToast(err instanceof Error ? err.message : 'Nước đi không hợp lệ.');
    }
  }

  function ensureWs(): WsClient {
    if (wsClient) return wsClient;
    wsClient = new WsClient(
      (msg) => {
        const cur = get();
        if (msg.type === 'ROOM_JOINED') {
          set({
            screen: 'game',
            mode: 'online',
            roomId: msg.roomId,
            mySeat: msg.seat,
            timerSeconds: msg.timerSeconds,
            waitingForOpponent: msg.waitingForOpponent,
            opponentConnected: !msg.waitingForOpponent,
            turnDeadlineMs: msg.turnDeadlineMs,
            publicState: msg.state,
            selectedPositions: [],
            privilegeMode: false,
            reserveTarget: null,
            inspectedCard: null,
          });
          if (typeof window !== 'undefined') {
            window.history.replaceState({}, '', `/r/${msg.roomId}`);
          }
        } else if (msg.type === 'STATE_SYNC') {
          const prevPhase = cur.publicState?.phase;
          set({
            publicState: msg.state,
            waitingForOpponent: msg.waitingForOpponent,
            turnDeadlineMs: msg.turnDeadlineMs,
            selectedPositions: [],
            privilegeMode: false,
            reserveTarget: null,
          });
          appendLogs(msg.events, msg.state);
          triggerEventFeedback(msg.events, msg.state, cur.mySeat);
          if (prevPhase !== 'GAME_OVER' && msg.state.phase === 'GAME_OVER') {
            recordGameOverStats(msg.state, cur.mySeat, 'online');
          }
        } else if (msg.type === 'OPPONENT_STATUS') {
          set({ opponentConnected: msg.connected });
        } else if (msg.type === 'EMOTE_EVENT') {
          const senderName = cur.publicState?.players[msg.seat]?.name ?? `P${msg.seat + 1}`;
          audioManager.play('emote_ping', { volume: 0.55 });
          set({ activeEmote: { seat: msg.seat, emoteId: msg.emoteId, senderName } });
          if (emoteTimer) clearTimeout(emoteTimer);
          emoteTimer = setTimeout(() => set({ activeEmote: null }), 2600);
        } else if (msg.type === 'ERROR') {
          if (msg.code === 'ROOM_NOT_FOUND' || msg.code === 'INVALID_TOKEN') {
            saveSession(null);
          }
          showErrorToast(msg.message);
        }
      },
      (status) => set({ connStatus: status })
    );
    return wsClient;
  }

  return {
    screen: 'lobby',
    mode: 'bot',
    difficulty: 'medium',
    hintEnabled: true,
    playerName: 'Kỳ Thủ',
    mySeat: 0,
    roomId: null,
    waitingForOpponent: false,
    opponentConnected: true,
    connStatus: 'idle',
    turnDeadlineMs: null,
    timerSeconds: 45,

    localState: null,
    publicState: null,
    selectedPositions: [],
    privilegeMode: false,
    reserveTarget: null,
    inspectedCard: null,
    wishlistCardId: null,
    moveLog: [],
    toastError: null,
    activeEmote: null,
    showPrivacyCurtain: false,
    lastActiveSeat: 0,
    showIntro: !hasSeenIntro(),
    showOpponentDrawer: false,
    showEmotePicker: false,
    showLogPanel: false,
    mobileTab: 'board',
    stats: loadStats(),
    sfxMuted: audioManager.sfxMuted,
    bgmMuted: audioManager.bgmMuted,

    setPlayerName: (name) => set({ playerName: name.slice(0, 20) }),
    setDifficulty: (difficulty) => set({ difficulty }),
    setHintEnabled: (hintEnabled) => set({ hintEnabled }),
    setTimerSeconds: (timerSeconds) => set({ timerSeconds }),
    setMobileTab: (mobileTab) => set({ mobileTab }),
    setShowIntro: (showIntro) => {
      if (!showIntro) markIntroSeen();
      set({ showIntro });
    },
    setShowOpponentDrawer: (showOpponentDrawer) => set({ showOpponentDrawer }),
    setShowEmotePicker: (showEmotePicker) => set({ showEmotePicker }),
    setShowLogPanel: (showLogPanel) => set({ showLogPanel }),
    setInspectedCard: (inspectedCard) => set({ inspectedCard }),
    toggleWishlist: (cardId) =>
      set((s) => ({ wishlistCardId: s.wishlistCardId === cardId ? null : cardId })),
    toggleSfxMute: () => set({ sfxMuted: audioManager.toggleSfxMute() }),
    toggleBgmMute: () => set({ bgmMuted: audioManager.toggleBgmMute() }),
    clearError: () => set({ toastError: null }),
    dismissPrivacyCurtain: () => set({ showPrivacyCurtain: false }),

    startBotGame: (diff) => {
      const difficulty = diff ?? get().difficulty;
      const myName = get().playerName.trim() || 'Bạn';
      const botLabel =
        difficulty === 'easy' ? 'Bot Dễ' : difficulty === 'medium' ? 'Bot Vừa' : 'Bot Khó';
      const initial = createInitialState({
        seed: Math.floor(Math.random() * 1_000_000_000),
        playerNames: [myName, botLabel],
      });
      audioManager.play('ui_confirm');
      set({
        screen: 'game',
        mode: 'bot',
        difficulty,
        mySeat: 0,
        roomId: null,
        waitingForOpponent: false,
        opponentConnected: true,
        localState: initial,
        publicState: sanitizeStateForSeat(initial, 0),
        selectedPositions: [],
        privilegeMode: false,
        reserveTarget: null,
        inspectedCard: null,
        wishlistCardId: null,
        moveLog: [{ id: logSeq++, text: `Bắt đầu ván đấu với ${botLabel}.` }],
        showPrivacyCurtain: false,
        mobileTab: 'board',
      });
    },

    startLocalGame: () => {
      const initial = createInitialState({
        seed: Math.floor(Math.random() * 1_000_000_000),
        playerNames: ['Người chơi 1', 'Người chơi 2'],
      });
      audioManager.play('ui_confirm');
      set({
        screen: 'game',
        mode: 'local',
        mySeat: 0,
        roomId: null,
        waitingForOpponent: false,
        opponentConnected: true,
        localState: initial,
        publicState: sanitizeStateForSeat(initial, 0),
        selectedPositions: [],
        privilegeMode: false,
        reserveTarget: null,
        inspectedCard: null,
        wishlistCardId: null,
        moveLog: [{ id: logSeq++, text: 'Bắt đầu ván Pass & Play (P1 đi trước).' }],
        showPrivacyCurtain: false,
        mobileTab: 'board',
      });
    },

    createOnlineRoom: async (sec) => {
      const timerSeconds = sec ?? get().timerSeconds;
      const client = ensureWs();
      const awake = await client.wakeServer();
      if (!awake) {
        showErrorToast('Không thể kết nối máy chủ. Vui lòng thử lại.');
        return;
      }
      client.connect({
        type: 'CREATE_ROOM',
        playerName: get().playerName.trim() || 'Người chơi 1',
        timerSeconds,
      });
    },

    joinOnlineRoom: async (roomId) => {
      const code = roomId.trim().toUpperCase();
      if (code.length < 4) {
        showErrorToast('Mã phòng gồm 4 ký tự.');
        return;
      }
      const client = ensureWs();
      const awake = await client.wakeServer();
      if (!awake) {
        showErrorToast('Không thể kết nối máy chủ. Vui lòng thử lại.');
        return;
      }
      client.connect({
        type: 'JOIN_ROOM',
        roomId: code,
        playerName: get().playerName.trim() || 'Người chơi 2',
      });
    },

    resumeOnlineIfPossible: (urlRoomId) => {
      const saved = loadSavedSession();
      if (saved && (!urlRoomId || saved.roomId === urlRoomId.toUpperCase())) {
        const client = ensureWs();
        client.connect(undefined, saved);
      }
    },

    rematch: () => {
      const cur = get();
      if (cur.mode === 'online') {
        wsClient?.send({ type: 'REMATCH' });
        return;
      }
      if (cur.mode === 'bot') {
        // Swap who goes first on rematch!
        const nextMySeat: SeatIndex = cur.mySeat === 0 ? 1 : 0;
        const myName = cur.playerName.trim() || 'Bạn';
        const botLabel =
          cur.difficulty === 'easy' ? 'Bot Dễ' : cur.difficulty === 'medium' ? 'Bot Vừa' : 'Bot Khó';
        const names: [string, string] = nextMySeat === 0 ? [myName, botLabel] : [botLabel, myName];
        const initial = createInitialState({
          seed: Math.floor(Math.random() * 1_000_000_000),
          playerNames: names,
        });
        set({
          mySeat: nextMySeat,
          localState: initial,
          publicState: sanitizeStateForSeat(initial, nextMySeat),
          selectedPositions: [],
          privilegeMode: false,
          reserveTarget: null,
          inspectedCard: null,
          wishlistCardId: null,
          moveLog: [{ id: logSeq++, text: `Tái đấu! ${names[0]} đi trước.` }],
        });
        scheduleBotIfNeeded();
      } else {
        cur.startLocalGame();
      }
    },

    resignOnline: () => {
      if (get().mode === 'online') {
        wsClient?.send({ type: 'RESIGN' });
      }
    },

    backToLobby: () => {
      get().disposeMatch();
      if (typeof window !== 'undefined' && window.location.pathname !== '/') {
        window.history.replaceState({}, '', '/');
      }
      set({ screen: 'lobby', roomId: null });
    },

    toggleSelectGem: (pos) => {
      const cur = get();
      const pub = cur.publicState;
      if (!pub) return;

      // If in TAKE_MATCHING phase, clicking directly resolves
      if (pub.phase === 'RESOLVE_TAKE_MATCHING') {
        cur.submitAction({ type: 'RESOLVE_TAKE_MATCHING', pos });
        return;
      }

      // If in RESERVE gold picking mode
      if (cur.reserveTarget) {
        if (pub.board[pos[0]][pos[1]] !== 'gold') {
          showErrorToast('Hãy chọn 1 viên Vàng trên bảng để giữ bài.');
          return;
        }
        cur.submitAction({
          type: 'RESERVE_CARD',
          cardId: cur.reserveTarget.cardId,
          deckTier: cur.reserveTarget.deckTier,
          goldPos: pos,
        });
        return;
      }

      // If in privilege mode, clicking directly uses privilege on that gem
      if (cur.privilegeMode) {
        cur.submitAction({ type: 'USE_PRIVILEGE', pos });
        return;
      }

      const exists = cur.selectedPositions.findIndex((p) => p[0] === pos[0] && p[1] === pos[1]);
      if (exists !== -1) {
        const next = cur.selectedPositions.filter((_, i) => i !== exists);
        audioManager.play('gem_select_1', { volume: 0.4 });
        set({ selectedPositions: next });
        return;
      }
      if (cur.selectedPositions.length >= 3) return;
      const next = [...cur.selectedPositions, pos];
      audioManager.play(next.length % 2 === 1 ? 'gem_select_1' : 'gem_select_2', {
        volume: 0.5,
        playbackRate: 0.92 + next.length * 0.08,
      });
      audioManager.vibrate(10);
      set({ selectedPositions: next });
    },

    setSelectedPositions: (positions) => set({ selectedPositions: positions }),
    clearSelection: () => set({ selectedPositions: [], privilegeMode: false, reserveTarget: null }),
    togglePrivilegeMode: () => {
      audioManager.play('ui_click', { volume: 0.45 });
      set((s) => ({
        privilegeMode: !s.privilegeMode,
        selectedPositions: [],
        reserveTarget: null,
      }));
    },

    beginReserveCard: (target) => {
      const pub = get().publicState;
      if (!pub) return;
      const golds = findGemsOfType(pub.board, 'gold');
      if (golds.length === 0) {
        showErrorToast('Bảng không còn viên Vàng nào để giữ bài.');
        return;
      }
      if (golds.length === 1) {
        // Auto-pick the single gold gem for snappy 1-tap mobile UX
        get().submitAction({
          type: 'RESERVE_CARD',
          cardId: target.cardId,
          deckTier: target.deckTier,
          goldPos: golds[0],
        });
        return;
      }
      set({
        reserveTarget: target,
        inspectedCard: null,
        selectedPositions: [],
        privilegeMode: false,
        mobileTab: 'board',
      });
    },

    cancelReserve: () => set({ reserveTarget: null }),

    submitAction: (action) => {
      const cur = get();
      if (cur.mode === 'online') {
        const ok = wsClient?.send({ type: 'ACTION', action });
        if (!ok) showErrorToast('Mất kết nối máy chủ, đang kết nối lại...');
        return;
      }
      applyLocalAction(action);
    },

    sendEmote: (emoteId) => {
      const cur = get();
      set({ showEmotePicker: false });
      if (cur.mode === 'online') {
        wsClient?.send({ type: 'EMOTE', emoteId });
        return;
      }
      const senderName = cur.publicState?.players[cur.mySeat]?.name ?? 'Bạn';
      audioManager.play('emote_ping', { volume: 0.55 });
      set({ activeEmote: { seat: cur.mySeat, emoteId, senderName } });
      if (emoteTimer) clearTimeout(emoteTimer);
      emoteTimer = setTimeout(() => set({ activeEmote: null }), 2400);
    },

    disposeMatch: () => {
      clearAiTimer();
      if (emoteTimer) {
        clearTimeout(emoteTimer);
        emoteTimer = null;
      }
      if (wsClient) {
        wsClient.disconnect(true);
        wsClient = null;
      }
      audioManager.disposeMatch();
      vfxEngine.disposeMatch();
      set({
        localState: null,
        publicState: null,
        selectedPositions: [],
        privilegeMode: false,
        reserveTarget: null,
        inspectedCard: null,
        wishlistCardId: null,
        moveLog: [],
        activeEmote: null,
        showPrivacyCurtain: false,
        showOpponentDrawer: false,
        showEmotePicker: false,
        showLogPanel: false,
        waitingForOpponent: false,
        turnDeadlineMs: null,
      });
    },

    resetStore: () => {
      get().disposeMatch();
      set({
        screen: 'lobby',
        roomId: null,
        toastError: null,
        connStatus: 'idle',
      });
    },
  };
});
