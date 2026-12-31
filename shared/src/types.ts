export const REGULAR_GEMS = ['ruby', 'sapphire', 'emerald', 'diamond', 'onyx'] as const;
export type RegularGem = (typeof REGULAR_GEMS)[number];

export const ALL_GEMS = ['ruby', 'sapphire', 'emerald', 'diamond', 'onyx', 'pearl', 'gold'] as const;
export type GemType = (typeof ALL_GEMS)[number];

export const NON_GOLD_GEMS = ['ruby', 'sapphire', 'emerald', 'diamond', 'onyx', 'pearl'] as const;
export type NonGoldGem = (typeof NON_GOLD_GEMS)[number];

export type CardTier = 1 | 2 | 3;

export type CardBonusType = RegularGem | 'copy_color' | 'none';

export type CardAbility =
  | 'extra_turn'
  | 'copy_color'
  | 'take_matching_gem'
  | 'gain_privilege'
  | 'steal_gem';

export type WinReason = 'PRESTIGE' | 'CROWNS' | 'MONOCHROME' | 'TIEBREAK' | 'RESIGN';

export type TurnPhase =
  | 'MAIN_ACTION'
  | 'RESOLVE_COPY_COLOR'
  | 'RESOLVE_TAKE_MATCHING'
  | 'RESOLVE_STEAL_GEM'
  | 'RESOLVE_ROYAL_PICK'
  | 'RESOLVE_DISCARD_GEMS'
  | 'GAME_OVER';

export type AiDifficulty = 'easy' | 'medium' | 'hard';

export type SeatIndex = 0 | 1;

export type GridPos = readonly [number, number];

export type GemCost = Readonly<Record<NonGoldGem, number>>;

export type GemCounts = Record<GemType, number>;

export type BonusCounts = Record<RegularGem, number>;

export type ColorPoints = Record<RegularGem, number>;

export interface CardDef {
  id: string;
  tier: CardTier;
  bonus: CardBonusType;
  bonusAmount: 0 | 1 | 2;
  points: number;
  crowns: number;
  abilities: ReadonlyArray<CardAbility>;
  cost: GemCost;
}

export interface RoyalDef {
  id: string;
  name: string;
  points: number;
  crowns: number;
  ability: CardAbility | null;
  icon: string;
  badgeIcon: string;
}

export interface PurchasedCard {
  card: CardDef;
  assignedColor: RegularGem | null;
}

export interface ReservedCard {
  card: CardDef;
  isBlind: boolean;
}

export interface HiddenReservedCard {
  hidden: true;
  tier: CardTier;
  id: string;
}

export type PublicReservedCard = ReservedCard | HiddenReservedCard;

export interface PlayerState {
  seat: SeatIndex;
  name: string;
  gems: GemCounts;
  bonuses: BonusCounts;
  colorPoints: ColorPoints;
  cards: PurchasedCard[];
  reserved: ReservedCard[];
  royals: RoyalDef[];
  privileges: number;
  prestige: number;
  crowns: number;
}

export interface PublicPlayerState {
  seat: SeatIndex;
  name: string;
  gems: GemCounts;
  bonuses: BonusCounts;
  colorPoints: ColorPoints;
  cards: PurchasedCard[];
  reserved: PublicReservedCard[];
  royals: RoyalDef[];
  privileges: number;
  prestige: number;
  crowns: number;
}

export type PendingEffect =
  | { type: 'copy_color'; cardId: string; cardPoints: number; bonusAmount: 1 | 2 }
  | { type: 'take_matching_gem'; color: RegularGem }
  | { type: 'steal_gem' };

export interface PlayerMatchStats {
  cardsBought: number;
  privilegesUsed: number;
  gemsTaken: number;
  steals: number;
  extraTurns: number;
  royalsClaimed: number;
  refills: number;
}

export interface PuzzleDef {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  difficulty: 'Cơ bản' | 'Trung cấp' | 'Cao thủ';
  concept: string;
  maxPlayerTurns: number;
  goalText: string;
  hintText: string;
  initialState: GameState;
  solution: GameAction[];
  opponentScript?: GameAction[];
}

export interface GameState {
  seed: number;
  rngState: number;
  turnNumber: number;
  activeSeat: SeatIndex;
  phase: TurnPhase;
  board: (GemType | null)[][];
  bag: GemType[];
  decks: Record<CardTier, CardDef[]>;
  market: Record<CardTier, CardDef[]>;
  royals: RoyalDef[];
  sharedPrivileges: number;
  players: [PlayerState, PlayerState];
  pendingEffects: PendingEffect[];
  pendingRoyalPicks: number;
  pendingExtraTurn: boolean;
  winnerSeat: SeatIndex | null;
  winReason: WinReason | null;
  winReasons: WinReason[];
  isDraw: boolean;
  lastRefillPositions: GridPos[];
  lastActionCells: GridPos[];
  newlyRevealedCardIds: string[];
  matchStats: [PlayerMatchStats, PlayerMatchStats];
  freeRefillCount: number;
  moveCount: number;
  threatNotified: [string[], string[]];
}

export interface PublicGameState {
  turnNumber: number;
  activeSeat: SeatIndex;
  phase: TurnPhase;
  board: (GemType | null)[][];
  bagCount: number;
  deckCounts: Record<CardTier, number>;
  market: Record<CardTier, CardDef[]>;
  royals: RoyalDef[];
  sharedPrivileges: number;
  players: [PublicPlayerState, PublicPlayerState];
  pendingEffects: PendingEffect[];
  pendingRoyalPicks: number;
  pendingExtraTurn: boolean;
  winnerSeat: SeatIndex | null;
  winReason: WinReason | null;
  winReasons: WinReason[];
  isDraw: boolean;
  lastRefillPositions: GridPos[];
  lastActionCells: GridPos[];
  newlyRevealedCardIds: string[];
  matchStats: [PlayerMatchStats, PlayerMatchStats];
}

export type GameAction =
  | { type: 'USE_PRIVILEGE'; pos: GridPos }
  | { type: 'REFILL_BOARD' }
  | { type: 'TAKE_GEMS'; positions: GridPos[] }
  | { type: 'RESERVE_CARD'; cardId?: string; deckTier?: CardTier; goldPos: GridPos }
  | { type: 'BUY_CARD'; cardId: string; fromReserved: boolean }
  | { type: 'RESOLVE_COPY_COLOR'; color: RegularGem }
  | { type: 'RESOLVE_TAKE_MATCHING'; pos: GridPos }
  | { type: 'RESOLVE_STEAL_GEM'; gem: NonGoldGem }
  | { type: 'RESOLVE_ROYAL_PICK'; royalId: string }
  | { type: 'RESOLVE_DISCARD_GEMS'; gems: GemType[] };

export type GameEvent =
  | { type: 'TAKE_GEMS'; seat: SeatIndex; positions: GridPos[]; gems: GemType[]; penalty: boolean }
  | { type: 'USE_PRIVILEGE'; seat: SeatIndex; pos: GridPos; gem: GemType }
  | { type: 'REFILL_BOARD'; seat: SeatIndex; filledPositions: GridPos[]; penalty: boolean }
  | { type: 'FREE_REFILL'; seat: SeatIndex; filledPositions: GridPos[] }
  | { type: 'RESERVE_CARD'; seat: SeatIndex; tier: CardTier; cardId: string; isBlind: boolean; goldPos: GridPos }
  | { type: 'BUY_CARD'; seat: SeatIndex; cardId: string; tier: CardTier; bonus: CardBonusType; points: number; crowns: number; goldUsed: number }
  | { type: 'GRANT_PRIVILEGE'; recipient: SeatIndex; stolenFrom: SeatIndex | null }
  | { type: 'COPY_COLOR'; seat: SeatIndex; color: RegularGem }
  | { type: 'TAKE_MATCHING'; seat: SeatIndex; pos: GridPos; color: RegularGem }
  | { type: 'STEAL_GEM'; seat: SeatIndex; from: SeatIndex; gem: NonGoldGem }
  | { type: 'ROYAL_CLAIM'; seat: SeatIndex; royalId: string; name: string; points: number }
  | { type: 'DISCARD_GEMS'; seat: SeatIndex; gems: GemType[] }
  | { type: 'EXTRA_TURN'; seat: SeatIndex }
  | { type: 'THREAT_ALERT'; seat: SeatIndex; kind: 'PRESTIGE' | 'CROWNS' | 'MONOCHROME'; value: number; color?: RegularGem }
  | { type: 'SKIP_EFFECT'; seat: SeatIndex; effect: 'take_matching_gem' | 'steal_gem' }
  | { type: 'GAME_OVER'; winnerSeat: SeatIndex | null; winReason: WinReason; winReasons: WinReason[]; isDraw: boolean };

export interface ActionResult {
  state: GameState;
  events: GameEvent[];
}

export interface ThreatSummary {
  prestige: boolean;
  crowns: boolean;
  monochrome: boolean;
  monochromeColor: RegularGem | null;
  maxMonochrome: number;
  hasAny: boolean;
}

export interface CardPayment {
  canAfford: boolean;
  blockedReason: string | null;
  pay: GemCounts;
  missing: GemCounts;
  goldUsed: number;
  totalMissing: number;
}

export class RuleError extends Error {
  public readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'RuleError';
    this.code = code;
  }
}
