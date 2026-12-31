import { create } from 'zustand';
import {
  TACTICAL_PUZZLES,
  applyAction,
  chooseAiAction,
  cloneState,
  countNonGoldGems,
  createInitialState,
  findGemsOfType,
  getPuzzleById,
  pickSafeFallbackAction,
  sanitizeStateForSeat,
  validateGemLine,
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
export type GameMode = 'bot' | 'local' | 'online' | 'puzzle';

export interface MoveLogEntry {
  id: number;
  text: string;
}

export interface HeadToHeadRecord {
  w: number;
  l: number;
}

export interface PlayerStats {
  wins: number;
  losses: number;
  streak: number;
  bestStreak: number;
  headToHead: {
    botEasy: HeadToHeadRecord;
    botMedium: HeadToHeadRecord;
    botHard: HeadToHeadRecord;
    online: HeadToHeadRecord;
  };
  medals: string[];
}

const STATS_KEY_V2 = 'rgd_stats_v2';
const STATS_KEY_V1 = 'rgd_stats_v1';
const PUZZLES_SOLVED_KEY = 'rgd_puzzles_solved_v1';
const INTRO_KEY = 'rgd_intro_seen_v1';

function createDefaultStats(): PlayerStats {
  return {
    wins: 0,
    losses: 0,
    streak: 0,
    bestStreak: 0,
    headToHead: {
      botEasy: { w: 0, l: 0 },
      botMedium: { w: 0, l: 0 },
      botHard: { w: 0, l: 0 },
      online: { w: 0, l: 0 },
    },
    medals: [],
  };
}

function loadStats(): PlayerStats {
  if (typeof window === 'undefined') return createDefaultStats();
  try {
    const rawV2 = window.localStorage.getItem(STATS_KEY_V2);
    if (rawV2) {
      const p = JSON.parse(rawV2) as Partial<PlayerStats>;
      const def = createDefaultStats();
      return {
        wins: Number(p.wins) || 0,
        losses: Number(p.losses) || 0,
        streak: Number(p.streak) || 0,
        bestStreak: Number(p.bestStreak) || 0,
        headToHead: {
          botEasy: p.headToHead?.botEasy ?? def.headToHead.botEasy,
          botMedium: p.headToHead?.botMedium ?? def.headToHead.botMedium,
          botHard: p.headToHead?.botHard ?? def.headToHead.botHard,
          online: p.headToHead?.online ?? def.headToHead.online,
        },
        medals: Array.isArray(p.medals) ? p.medals : [],
      };
    }
    const rawV1 = window.localStorage.getItem(STATS_KEY_V1);
    if (rawV1) {
      const p = JSON.parse(rawV1) as Partial<PlayerStats>;
      const def = createDefaultStats();
      return {
        ...def,
        wins: Number(p.wins) || 0,
        losses: Number(p.losses) || 0,
        streak: Number(p.streak) || 0,
        bestStreak: Number(p.bestStreak) || 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return createDefaultStats();
}

function saveStats(stats: PlayerStats): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STATS_KEY_V2, JSON.stringify(stats));
  } catch {
    // ignore
  }
}

function loadSolvedPuzzles(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PUZZLES_SOLVED_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveSolvedPuzzles(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PUZZLES_SOLVED_KEY, JSON.stringify(ids));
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
  const actor = 'seat' in ev ? state?.players[ev.seat]?.name ?? `P${ev.seat + 1}` : '';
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
      return `${actor} mua thẻ C${ev.tier} (+${ev.points}Đ${ev.crowns > 0 ? ' ' + ev.crowns + 'VM' : ''})`;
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
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let wsClient: WsClient | null = null;
let logSeq = 1;

function clearAiTimer(): void {
  if (aiTimer) {
    clearTimeout(aiTimer);
    aiTimer = null;
  }
}

function triggerEventFeedback(
  events: GameEvent[],
  state: PublicGameState | null,
  mySeat: SeatIndex | null
): void {
  for (const ev of events) {
    const isMe = mySeat === null || ('seat' in ev && ev.seat === mySeat);
    const destTarget = isMe ? 'my-gems' : 'opp-gems';

    if (ev.type === 'TAKE_GEMS') {
      audioManager.play('gem_take', { volume: 0.62 });
      audioManager.vibrate(15);
      vfxEngine.spawnGemFlightFromBoard(ev.positions, ev.gems, destTarget);
      const lastPos = ev.positions[ev.positions.length - 1];
      if (lastPos) {
        vfxEngine.spawnSpriteAtCell('gem_pickup', lastPos, 1.75);
      } else {
        vfxEngine.spawnSprite('gem_pickup', undefined, undefined, 1.75);
      }
    } else if (ev.type === 'USE_PRIVILEGE') {
      audioManager.play('privilege_use');
      vfxEngine.spawnGemFlightFromBoard([ev.pos], [ev.gem], destTarget);
      vfxEngine.spawnSpriteAtCell('privilege_use', ev.pos, 1.8);
    } else if (ev.type === 'TAKE_MATCHING') {
      audioManager.play('gem_take', { volume: 0.55, playbackRate: 1.15 });
      vfxEngine.spawnGemFlightFromBoard([ev.pos], [ev.color], destTarget);
      vfxEngine.spawnSpriteAtCell('gem_pickup', ev.pos, 1.8);
    } else if (ev.type === 'REFILL_BOARD' || ev.type === 'FREE_REFILL') {
      audioManager.playSpiralClacks(ev.filledPositions.length);
      vfxEngine.spawnSprite('board_refill', undefined, undefined, 2.05);
    } else if (ev.type === 'RESERVE_CARD') {
      audioManager.play('card_reserve');
      vfxEngine.spawnGemFlightFromBoard([ev.goldPos], ['gold'], destTarget);
      vfxEngine.spawnSpriteAtCell('card_reveal', ev.goldPos, 1.75);
    } else if (ev.type === 'BUY_CARD') {
      audioManager.play('card_buy', { volume: 0.78 });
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
      vfxEngine.spawnSprite(spriteId, undefined, undefined, ev.tier >= 2 ? 2.3 : 1.9);
      if (ev.tier >= 2) {
        vfxEngine.spawnBurst(
          typeof window !== 'undefined' ? window.innerWidth * 0.5 : 180,
          typeof window !== 'undefined' ? window.innerHeight * 0.36 : 260,
          ev.bonus === 'copy_color' ? '#E879F9' : '#FACC15',
          ev.tier === 3 ? 22 : 14
        );
      }
    } else if (ev.type === 'ROYAL_CLAIM') {
      audioManager.play('royal_claim', { volume: 0.85 });
      audioManager.vibrate([25, 40, 25]);
      vfxEngine.spawnSprite('royal_claim', undefined, undefined, 2.35);
      vfxEngine.spawnBurst(
        typeof window !== 'undefined' ? window.innerWidth * 0.5 : 180,
        typeof window !== 'undefined' ? window.innerHeight * 0.35 : 260,
        '#FACC15',
        20
      );
    } else if (ev.type === 'GRANT_PRIVILEGE') {
      audioManager.play('privilege_gain', { volume: 0.65 });
      if (ev.stolenFrom !== null) {
        vfxEngine.spawnBurst(
          typeof window !== 'undefined' ? window.innerWidth * 0.5 : 180,
          typeof window !== 'undefined' ? window.innerHeight * 0.25 : 180,
          '#38BDF8',
          14
        );
      }
    } else if (ev.type === 'STEAL_GEM') {
      audioManager.play('steal_gem', { volume: 0.72 });
      const fromTarget = isMe ? 'opp-gems' : 'my-gems';
      vfxEngine.spawnTargetFlight(ev.gem, fromTarget, destTarget);
      vfxEngine.spawnBurst(
        typeof window !== 'undefined' ? window.innerWidth * 0.5 : 180,
        typeof window !== 'undefined' ? window.innerHeight * 0.22 : 160,
        '#F59E0B',
        12
      );
    } else if (ev.type === 'EXTRA_TURN') {
      audioManager.play('extra_turn', { volume: 0.78 });
      vfxEngine.spawnSprite('victory_stars', undefined, undefined, 1.8);
      vfxEngine.spawnBurst(
        typeof window !== 'undefined' ? window.innerWidth * 0.5 : 180,
        typeof window !== 'undefined' ? window.innerHeight * 0.45 : 320,
        '#2DD4BF',
        16
      );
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
  undoStack: GameState[];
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
  showRoyalDrawer: boolean;
  showEmotePicker: boolean;
  showLogPanel: boolean;
  showCollectionDrawer: boolean;
  showPuzzleList: boolean;
  showMedalsModal: boolean;
  stats: PlayerStats;
  newlyUnlockedMedals: string[];

  activePuzzleId: string | null;
  puzzleTurnsUsed: number;
  puzzleOppStep: number;
  puzzleFailed: boolean;
  puzzleShowHint: boolean;
  puzzleSolvedIds: string[];

  sfxMuted: boolean;
  bgmMuted: boolean;

  setPlayerName: (name: string) => void;
  setDifficulty: (diff: AiDifficulty) => void;
  setHintEnabled: (val: boolean) => void;
  setTimerSeconds: (sec: TurnTimerSeconds) => void;
  setShowIntro: (show: boolean) => void;
  setShowOpponentDrawer: (show: boolean) => void;
  setShowRoyalDrawer: (show: boolean) => void;
  setShowEmotePicker: (show: boolean) => void;
  setShowLogPanel: (show: boolean) => void;
  setShowCollectionDrawer: (show: boolean) => void;
  setShowPuzzleList: (show: boolean) => void;
  setShowMedalsModal: (show: boolean) => void;
  setPuzzleShowHint: (show: boolean) => void;
  setInspectedCard: (item: { card: CardDef; fromReserved: boolean } | null) => void;
  toggleWishlist: (cardId: string) => void;
  pinWishlistAndShowBoard: (cardId: string) => void;
  toggleSfxMute: () => void;
  toggleBgmMute: () => void;
  clearError: () => void;
  dismissPrivacyCurtain: () => void;

  startBotGame: (difficulty?: AiDifficulty) => void;
  startLocalGame: () => void;
  startPuzzle: (puzzleId: string) => void;
  restartPuzzle: () => void;
  nextPuzzle: () => void;
  undoLastTurn: () => void;
  createOnlineRoom: (timerSeconds?: TurnTimerSeconds) => Promise<void>;
  joinOnlineRoom: (roomId: string) => Promise<void>;
  resumeOnlineIfPossible: (urlRoomId?: string) => void;
  rematch: () => void;
  resignOnline: () => void;
  backToLobby: () => void;

  toggleSelectGem: (pos: GridPos) => void;
  extendSelectGem: (pos: GridPos) => void;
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
  function unlockMedals(candidateIds: string[]): void {
    const prev = get().stats;
    const newly: string[] = [];
    const nextMedals = prev.medals.slice();
    for (const id of candidateIds) {
      if (!nextMedals.includes(id)) {
        nextMedals.push(id);
        newly.push(id);
      }
    }
    if (newly.length > 0) {
      const next = { ...prev, medals: nextMedals };
      saveStats(next);
      set({ stats: next, newlyUnlockedMedals: [...get().newlyUnlockedMedals, ...newly] });
    }
  }

  function recordGameOverStats(
    state: PublicGameState,
    mySeat: SeatIndex,
    mode: GameMode
  ): void {
    if (state.phase !== 'GAME_OVER' || state.isDraw || mode === 'local' || mode === 'puzzle') return;
    const prev = get().stats;
    const won = state.winnerSeat === mySeat;
    const h2hKey =
      mode === 'online'
        ? 'online'
        : get().difficulty === 'easy'
        ? 'botEasy'
        : get().difficulty === 'medium'
        ? 'botMedium'
        : 'botHard';

    const nextH2h = {
      ...prev.headToHead,
      [h2hKey]: {
        w: prev.headToHead[h2hKey].w + (won ? 1 : 0),
        l: prev.headToHead[h2hKey].l + (won ? 0 : 1),
      },
    };
    const nextStreak = won ? prev.streak + 1 : 0;
    const next: PlayerStats = {
      wins: prev.wins + (won ? 1 : 0),
      losses: prev.losses + (won ? 0 : 1),
      streak: nextStreak,
      bestStreak: Math.max(prev.bestStreak, nextStreak),
      headToHead: nextH2h,
      medals: prev.medals.slice(),
    };
    saveStats(next);
    set({ stats: next, newlyUnlockedMedals: [] });

    if (won) {
      const toUnlock: string[] = ['first_win'];
      if (state.winReasons.includes('PRESTIGE')) toUnlock.push('prestige_master');
      if (state.winReasons.includes('CROWNS')) toUnlock.push('crown_king');
      if (state.winReasons.includes('MONOCHROME')) toUnlock.push('mono_pure');
      if (nextStreak >= 3) toUnlock.push('streak_3');
      if (mode === 'bot' && get().difficulty === 'hard') toUnlock.push('hard_slayer');
      unlockMedals(toUnlock);
    }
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
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastTimer = null;
      if (get().toastError === msg) set({ toastError: null });
    }, 2800);
  }

  function scheduleBotIfNeeded(): void {
    clearAiTimer();
    const st = get();
    if (!st.localState || st.localState.phase === 'GAME_OVER') return;

    if (st.mode === 'puzzle') {
      if (st.localState.activeSeat !== 1 || st.puzzleFailed) return;
      const puzzle = st.activePuzzleId ? getPuzzleById(st.activePuzzleId) : null;
      if (!puzzle) return;
      const oppAction = puzzle.opponentScript?.[st.puzzleOppStep];
      if (!oppAction) {
        set({ puzzleFailed: true });
        return;
      }
      aiTimer = setTimeout(() => {
        const cur = get();
        if (cur.mode !== 'puzzle' || !cur.localState || cur.localState.activeSeat !== 1) return;
        set({ puzzleOppStep: cur.puzzleOppStep + 1 });
        applyLocalAction(oppAction);
      }, 520);
      return;
    }

    if (st.mode !== 'bot') return;
    if (st.localState.activeSeat === st.mySeat) return;

    aiTimer = setTimeout(() => {
      const cur = get();
      if (cur.mode !== 'bot' || !cur.localState || cur.localState.phase === 'GAME_OVER') return;
      if (cur.localState.activeSeat === cur.mySeat) return;
      try {
        const action = chooseAiAction(cur.localState, cur.difficulty);
        applyLocalAction(action);
      } catch {
        try {
          const fallback = pickSafeFallbackAction(cur.localState);
          applyLocalAction(fallback);
        } catch {
          // ignore if state changed
        }
      }
    }, 520);
  }

  function applyLocalAction(action: GameAction): void {
    const cur = get();
    if (!cur.localState) return;
    try {
      const prevState = cur.localState;
      const prevSeat = prevState.activeSeat;
      const isHumanTurn =
        cur.mode === 'local' ||
        cur.mode === 'puzzle' ||
        (cur.mode === 'bot' && prevSeat === cur.mySeat);

      // Push snapshot to undoStack right before human's MAIN_ACTION (max 6)
      let nextUndoStack = cur.undoStack;
      if (isHumanTurn && prevState.phase === 'MAIN_ACTION' && prevSeat === (cur.mode === 'local' ? prevSeat : cur.mySeat)) {
        nextUndoStack = [...cur.undoStack.slice(-5), cloneState(prevState)];
      }

      const res = applyAction(prevState, action);
      const viewerSeat: SeatIndex =
        cur.mode === 'bot' || cur.mode === 'puzzle' ? cur.mySeat : res.state.activeSeat;
      const pub = sanitizeStateForSeat(res.state, viewerSeat);
      const seatChanged =
        cur.mode === 'local' &&
        res.state.phase !== 'GAME_OVER' &&
        res.state.activeSeat !== prevSeat;

      // Puzzle turn tracking & win/fail detection
      let nextPuzzleTurns = cur.puzzleTurnsUsed;
      let nextPuzzleFailed = cur.puzzleFailed;
      let nextSolvedIds = cur.puzzleSolvedIds;

      if (cur.mode === 'puzzle' && cur.activePuzzleId) {
        const puzzle = getPuzzleById(cur.activePuzzleId);
        if (puzzle) {
          if (res.state.phase === 'GAME_OVER') {
            if (res.state.winnerSeat === 0) {
              if (!nextSolvedIds.includes(puzzle.id)) {
                nextSolvedIds = [...nextSolvedIds, puzzle.id];
                saveSolvedPuzzles(nextSolvedIds);
              }
              if (nextSolvedIds.length >= TACTICAL_PUZZLES.length) {
                unlockMedals(['puzzle_master']);
              }
            } else {
              nextPuzzleFailed = true;
            }
          } else if (prevSeat === 0 && res.state.activeSeat === 1) {
            nextPuzzleTurns += 1;
            if (nextPuzzleTurns >= puzzle.maxPlayerTurns) {
              nextPuzzleFailed = true;
            }
          }
        }
      }

      set({
        localState: res.state,
        publicState: pub,
        undoStack: nextUndoStack,
        selectedPositions: [],
        privilegeMode: false,
        reserveTarget: null,
        inspectedCard: null,
        showPrivacyCurtain: seatChanged,
        lastActiveSeat: res.state.activeSeat,
        puzzleTurnsUsed: nextPuzzleTurns,
        puzzleFailed: nextPuzzleFailed,
        puzzleSolvedIds: nextSolvedIds,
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
            undoStack: [],
            selectedPositions: [],
            privilegeMode: false,
            reserveTarget: null,
            inspectedCard: null,
            newlyUnlockedMedals: [],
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
    undoStack: [],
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
    showRoyalDrawer: false,
    showEmotePicker: false,
    showLogPanel: false,
    showCollectionDrawer: false,
    showPuzzleList: false,
    showMedalsModal: false,
    stats: loadStats(),
    newlyUnlockedMedals: [],

    activePuzzleId: null,
    puzzleTurnsUsed: 0,
    puzzleOppStep: 0,
    puzzleFailed: false,
    puzzleShowHint: false,
    puzzleSolvedIds: loadSolvedPuzzles(),

    sfxMuted: audioManager.sfxMuted,
    bgmMuted: audioManager.bgmMuted,

    setPlayerName: (name) => set({ playerName: name.slice(0, 20) }),
    setDifficulty: (difficulty) => set({ difficulty }),
    setHintEnabled: (hintEnabled) => set({ hintEnabled }),
    setTimerSeconds: (timerSeconds) => set({ timerSeconds }),
    setShowIntro: (showIntro) => {
      if (!showIntro) markIntroSeen();
      set({ showIntro });
    },
    setShowOpponentDrawer: (showOpponentDrawer) => set({ showOpponentDrawer }),
    setShowRoyalDrawer: (showRoyalDrawer) => set({ showRoyalDrawer }),
    setShowEmotePicker: (showEmotePicker) => set({ showEmotePicker }),
    setShowLogPanel: (showLogPanel) => set({ showLogPanel }),
    setShowCollectionDrawer: (showCollectionDrawer) => set({ showCollectionDrawer }),
    setShowPuzzleList: (showPuzzleList) => set({ showPuzzleList }),
    setShowMedalsModal: (showMedalsModal) => set({ showMedalsModal }),
    setPuzzleShowHint: (puzzleShowHint) => set({ puzzleShowHint }),
    setInspectedCard: (inspectedCard) => set({ inspectedCard }),
    toggleWishlist: (cardId) =>
      set((s) => ({ wishlistCardId: s.wishlistCardId === cardId ? null : cardId })),
    pinWishlistAndShowBoard: (cardId) =>
      set({ wishlistCardId: cardId, inspectedCard: null }),
    toggleSfxMute: () => set({ sfxMuted: audioManager.toggleSfxMute() }),
    toggleBgmMute: () => set({ bgmMuted: audioManager.toggleBgmMute() }),
    clearError: () => set({ toastError: null }),
    dismissPrivacyCurtain: () => set({ showPrivacyCurtain: false }),

    startBotGame: (diff) => {
      clearAiTimer();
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
        undoStack: [],
        selectedPositions: [],
        privilegeMode: false,
        reserveTarget: null,
        inspectedCard: null,
        wishlistCardId: null,
        moveLog: [{ id: logSeq++, text: `Bắt đầu ván đấu với ${botLabel}.` }],
        showPrivacyCurtain: false,
        showPuzzleList: false,
        activePuzzleId: null,
        puzzleFailed: false,
        newlyUnlockedMedals: [],
      });
    },

    startLocalGame: () => {
      clearAiTimer();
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
        undoStack: [],
        selectedPositions: [],
        privilegeMode: false,
        reserveTarget: null,
        inspectedCard: null,
        wishlistCardId: null,
        moveLog: [{ id: logSeq++, text: 'Bắt đầu ván Pass & Play (P1 đi trước).' }],
        showPrivacyCurtain: false,
        showPuzzleList: false,
        activePuzzleId: null,
        puzzleFailed: false,
        newlyUnlockedMedals: [],
      });
    },

    startPuzzle: (puzzleId) => {
      clearAiTimer();
      const puzzle = getPuzzleById(puzzleId);
      if (!puzzle) return;
      const cloned = cloneState(puzzle.initialState);
      audioManager.play('ui_confirm');
      set({
        screen: 'game',
        mode: 'puzzle',
        mySeat: 0,
        roomId: null,
        waitingForOpponent: false,
        opponentConnected: true,
        activePuzzleId: puzzle.id,
        puzzleTurnsUsed: 0,
        puzzleOppStep: 0,
        puzzleFailed: false,
        puzzleShowHint: false,
        showPuzzleList: false,
        localState: cloned,
        publicState: sanitizeStateForSeat(cloned, 0),
        undoStack: [],
        selectedPositions: [],
        privilegeMode: false,
        reserveTarget: null,
        inspectedCard: null,
        wishlistCardId: null,
        moveLog: [{ id: logSeq++, text: `Màn ${puzzle.number}: ${puzzle.title}` }],
        showPrivacyCurtain: false,
        newlyUnlockedMedals: [],
      });
    },

    restartPuzzle: () => {
      const id = get().activePuzzleId;
      if (id) get().startPuzzle(id);
    },

    nextPuzzle: () => {
      const curId = get().activePuzzleId;
      const idx = TACTICAL_PUZZLES.findIndex((p) => p.id === curId);
      const next = TACTICAL_PUZZLES[idx + 1];
      if (next) {
        get().startPuzzle(next.id);
      } else {
        set({ showPuzzleList: true });
        get().backToLobby();
      }
    },

    undoLastTurn: () => {
      const cur = get();
      if (cur.mode === 'online' || cur.undoStack.length === 0) return;
      clearAiTimer();
      const nextStack = cur.undoStack.slice(0, -1);
      const restored = cloneState(cur.undoStack[cur.undoStack.length - 1]);
      const viewerSeat: SeatIndex =
        cur.mode === 'bot' || cur.mode === 'puzzle' ? cur.mySeat : restored.activeSeat;
      audioManager.play('ui_click', { volume: 0.5, playbackRate: 0.85 });
      set({
        localState: restored,
        publicState: sanitizeStateForSeat(restored, viewerSeat),
        undoStack: nextStack,
        selectedPositions: [],
        privilegeMode: false,
        reserveTarget: null,
        inspectedCard: null,
        puzzleFailed: false,
        puzzleTurnsUsed: cur.mode === 'puzzle' ? Math.max(0, cur.puzzleTurnsUsed - 1) : 0,
        moveLog: [{ id: logSeq++, text: 'Đã hoàn tác 1 bước.' }, ...cur.moveLog].slice(0, 6),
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
      if (cur.mode === 'puzzle') {
        cur.restartPuzzle();
        return;
      }
      if (cur.mode === 'online') {
        wsClient?.send({ type: 'REMATCH' });
        return;
      }
      if (cur.mode === 'bot') {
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
          undoStack: [],
          selectedPositions: [],
          privilegeMode: false,
          reserveTarget: null,
          inspectedCard: null,
          wishlistCardId: null,
          newlyUnlockedMedals: [],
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

      const viewerSeat = cur.mode === 'local' ? pub.activeSeat : cur.mySeat;
      if (pub.activeSeat !== viewerSeat) return;

      const gem = pub.board[pos[0]]?.[pos[1]];

      if (pub.phase === 'RESOLVE_TAKE_MATCHING') {
        const effect = pub.pendingEffects[0];
        if (effect?.type !== 'take_matching_gem') return;
        if (gem !== effect.color) {
          showErrorToast(`Vui lòng chọn viên ${GEM_META[effect.color].label} đang phát sáng.`);
          return;
        }
        cur.submitAction({ type: 'RESOLVE_TAKE_MATCHING', pos });
        return;
      }

      if (cur.reserveTarget) {
        if (gem !== 'gold') {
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

      if (cur.privilegeMode) {
        if (!gem || gem === 'gold') {
          showErrorToast('Cuộn Đặc Quyền không thể lấy ngọc Vàng.');
          return;
        }
        cur.submitAction({ type: 'USE_PRIVILEGE', pos });
        return;
      }

      if (pub.phase !== 'MAIN_ACTION') return;
      if (!gem) return;

      if (gem === 'gold') {
        showErrorToast('Ngọc Vàng chỉ nhận khi Giữ bài (chạm thẻ bài -> Giữ +1 Vàng).');
        return;
      }

      const exists = cur.selectedPositions.findIndex((p) => p[0] === pos[0] && p[1] === pos[1]);
      if (exists !== -1) {
        let next = cur.selectedPositions.filter((_, i) => i !== exists);
        if (next.length >= 2 && !validateGemLine(pub.board, next).valid) {
          next = cur.selectedPositions.slice(0, exists);
        }
        set({ selectedPositions: next });
        audioManager.play('gem_select_1', { volume: 0.4 });
        return;
      }

      const canExtend =
        cur.selectedPositions.length > 0 &&
        cur.selectedPositions.length < 3 &&
        validateGemLine(pub.board, [...cur.selectedPositions, pos]).valid;
      const next = canExtend ? [...cur.selectedPositions, pos] : [pos];

      set({ selectedPositions: next });
      audioManager.play(next.length % 2 === 1 ? 'gem_select_1' : 'gem_select_2', {
        volume: 0.5,
        playbackRate: 0.92 + next.length * 0.08,
      });
      audioManager.vibrate(10);
    },

    extendSelectGem: (pos) => {
      const cur = get();
      const pub = cur.publicState;
      if (!pub || pub.phase !== 'MAIN_ACTION') return;
      const viewerSeat = cur.mode === 'local' ? pub.activeSeat : cur.mySeat;
      if (pub.activeSeat !== viewerSeat) return;
      if (cur.privilegeMode || cur.reserveTarget) return;

      const gem = pub.board[pos[0]]?.[pos[1]];
      if (!gem || gem === 'gold') return;
      if (cur.selectedPositions.some((p) => p[0] === pos[0] && p[1] === pos[1])) return;
      if (cur.selectedPositions.length >= 3) return;
      if (!validateGemLine(pub.board, [...cur.selectedPositions, pos]).valid) return;

      const next = [...cur.selectedPositions, pos];
      set({ selectedPositions: next });
      audioManager.play(next.length % 2 === 1 ? 'gem_select_1' : 'gem_select_2', {
        volume: 0.5,
        playbackRate: 0.92 + next.length * 0.08,
      });
      audioManager.vibrate(10);
    },

    setSelectedPositions: (positions) => set({ selectedPositions: positions }),
    clearSelection: () => set({ selectedPositions: [], privilegeMode: false, reserveTarget: null }),
    togglePrivilegeMode: () => {
      const cur = get();
      const pub = cur.publicState;
      if (!cur.privilegeMode) {
        const viewerSeat = cur.mode === 'local' ? pub?.activeSeat ?? 0 : cur.mySeat;
        const me = pub?.players[viewerSeat];
        if (!pub || pub.phase !== 'MAIN_ACTION' || !me || me.privileges < 1) {
          showErrorToast('Hiện không thể dùng Cuộn Đặc Quyền.');
          return;
        }
        if (countNonGoldGems(pub.board) === 0) {
          showErrorToast('Bảng không còn ngọc thường để dùng Cuộn.');
          return;
        }
      }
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
      if (toastTimer) {
        clearTimeout(toastTimer);
        toastTimer = null;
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
        undoStack: [],
        selectedPositions: [],
        privilegeMode: false,
        reserveTarget: null,
        inspectedCard: null,
        wishlistCardId: null,
        moveLog: [],
        activeEmote: null,
        showPrivacyCurtain: false,
        showOpponentDrawer: false,
        showRoyalDrawer: false,
        showEmotePicker: false,
        showLogPanel: false,
        showCollectionDrawer: false,
        waitingForOpponent: false,
        turnDeadlineMs: null,
        activePuzzleId: null,
        puzzleTurnsUsed: 0,
        puzzleOppStep: 0,
        puzzleFailed: false,
        puzzleShowHint: false,
        newlyUnlockedMedals: [],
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
