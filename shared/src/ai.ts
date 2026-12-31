import {
  applyAction,
  computeCardPayment,
  getLegalActions,
  getMaxMonochrome,
  otherSeat,
  totalGemCount,
} from './rules.js';
import { willTriggerPrivilegePenalty } from './board.js';
import {
  REGULAR_GEMS,
  type AiDifficulty,
  type CardTier,
  type GameAction,
  type GameState,
  type GemType,
  type NonGoldGem,
  type SeatIndex,
} from './types.js';

export interface StrategyBias {
  prestigeWeight: number;
  crownWeight: number;
  monoWeight: number;
}

function getDefaultBias(seed: number, seat: SeatIndex): StrategyBias {
  // Deterministic strategy diversity so AI explores all 3 win paths naturally
  const h = ((seed * 2654435761) ^ (seat * 1597334677)) >>> 0;
  const bucket = h % 3;
  if (bucket === 0) {
    return { prestigeWeight: 1.1, crownWeight: 1.0, monoWeight: 1.15 };
  }
  if (bucket === 1) {
    return { prestigeWeight: 0.78, crownWeight: 1.85, monoWeight: 1.0 };
  }
  return { prestigeWeight: 0.78, crownWeight: 0.9, monoWeight: 2.35 };
}

function scorePlayer(
  state: GameState,
  seat: SeatIndex,
  bias: StrategyBias,
  includeDefense: boolean
): number {
  const p = state.players[seat];
  const opp = state.players[otherSeat(seat)];

  let score = 0;

  // Immediate win bonus
  if (state.phase === 'GAME_OVER') {
    if (state.winnerSeat === seat) return 100000;
    if (state.winnerSeat === otherSeat(seat)) return -100000;
    return 0;
  }

  const { value: maxMono, color: monoColor } = getMaxMonochrome(p);

  // Dynamic path commitment bonuses
  const crownCommit = p.crowns >= 4 ? 1.45 : p.crowns >= 2 ? 1.18 : 1.0;
  const monoCommit = maxMono >= 4 ? 1.8 : maxMono >= 2 ? 1.35 : 1.05;

  // 1. Prestige path (goal: 20)
  const presRatio = Math.min(1, p.prestige / 20);
  score += Math.pow(presRatio, 1.5) * 125 * bias.prestigeWeight + p.prestige * 6.5 * bias.prestigeWeight;

  // 2. Crowns path (goal: 10) + royal milestones (3 & 6)
  const crownRatio = Math.min(1, p.crowns / 10);
  score +=
    Math.pow(crownRatio, 1.55) * 185 * bias.crownWeight * crownCommit +
    p.crowns * 15 * bias.crownWeight * crownCommit;
  if (p.crowns >= 3) score += 20;
  if (p.crowns >= 6) score += 28;

  // 3. Monochrome path (goal: 10 in one color)
  const monoRatio = Math.min(1, maxMono / 10);
  score +=
    Math.pow(monoRatio, 1.55) * 260 * bias.monoWeight * monoCommit +
    maxMono * 16 * bias.monoWeight * monoCommit;

  // Encourage building discounts early, heavily rewarding our leading mono color
  const totalBonuses = REGULAR_GEMS.reduce((s, c) => s + p.bonuses[c], 0);
  score += totalBonuses * 9.5;
  if (monoColor) {
    score += p.bonuses[monoColor] * (bias.monoWeight >= 1.5 ? 7.0 : 4.5) * monoCommit;
  }

  // Gems & economy
  const gemsTotal = totalGemCount(p.gems);
  score += gemsTotal * 2.6;
  score += p.gems.pearl * 4.2; // pearl is precious for Tier 2/3 & copy_color
  score += p.gems.gold * 5.6;
  if (gemsTotal > 9) {
    score -= (gemsTotal - 9) * 6.0;
  }

  // Privileges
  score += p.privileges * 10.5;

  // Reserved card potential (closer to affording = higher score)
  for (const res of p.reserved) {
    const pay = computeCardPayment(p, res.card);
    if (pay.canAfford) {
      score += 12 + res.card.points * 2.5 + res.card.crowns * 4.0;
    } else {
      score += Math.max(0, 7 - pay.totalMissing * 1.4);
    }
  }

  // Extra-turn momentum bonus
  if (state.pendingExtraTurn && state.activeSeat === seat) {
    score += 22;
  }

  // Affordability synergy across market cards
  let affordableCount = 0;
  for (const tier of [1, 2, 3] as CardTier[]) {
    for (const card of state.market[tier]) {
      const pay = computeCardPayment(p, card);
      if (pay.canAfford) {
        affordableCount += 1;
      } else if (pay.totalMissing <= 2) {
        const isMonoMatch =
          monoColor && (card.bonus === monoColor || card.bonus === 'copy_color');
        const monoSynergy =
          bias.monoWeight >= 1.5
            ? isMonoMatch
              ? 2.6
              : 0.8
            : isMonoMatch
            ? 1.5
            : 1.0;
        score +=
          (3 - pay.totalMissing) *
          (1.2 + card.points * 0.4 * monoSynergy + card.crowns * 0.9 * crownCommit);
      }
    }
  }
  score += Math.min(3, affordableCount) * 3.0;

  // Defense: penalize opponent progress when they enter danger zones
  if (includeDefense) {
    const oppMono = getMaxMonochrome(opp).value;
    if (opp.prestige >= 15) score -= (opp.prestige - 13) * 20;
    if (opp.crowns >= 7) score -= (opp.crowns - 6) * 24;
    if (oppMono >= 7) score -= (oppMono - 6) * 24;
  }

  return score;
}

export function evaluateState(
  state: GameState,
  seat: SeatIndex,
  bias?: StrategyBias,
  includeDefense = true
): number {
  const b = bias ?? getDefaultBias(state.seed, seat);
  const myScore = scorePlayer(state, seat, b, includeDefense);
  if (!includeDefense) return myScore;
  const oppScore = scorePlayer(state, otherSeat(seat), getDefaultBias(state.seed, otherSeat(seat)), false);
  return myScore - oppScore * 0.7;
}

export function chooseAiAction(
  state: GameState,
  difficulty: AiDifficulty,
  rng: () => number = Math.random
): GameAction {
  const legal = getLegalActions(state);
  if (legal.length === 0) {
    throw new Error('No legal actions available for AI.');
  }
  if (legal.length === 1) return legal[0];

  const mySeat = state.activeSeat;
  const bias = getDefaultBias(state.seed, mySeat);
  const includeDefense = difficulty !== 'easy';

  // Filter out overly noisy actions for fast mobile performance
  let candidates = legal;
  if (state.phase === 'MAIN_ACTION') {
    const buys = legal.filter((a) => a.type === 'BUY_CARD');
    const takes = legal.filter((a) => a.type === 'TAKE_GEMS');
    const reserves = legal.filter((a) => a.type === 'RESERVE_CARD');
    const privs = legal.filter((a) => a.type === 'USE_PRIVILEGE');
    const refills = legal.filter((a) => a.type === 'REFILL_BOARD');

    if (difficulty === 'easy') {
      // Easy skips proactive privileges and ignores strategic reserve blocking
      candidates = [...buys, ...takes.slice(0, 22), ...refills];
      if (candidates.length === 0) candidates = legal;
    } else {
      const usefulPrivs = privs.slice(0, 8);
      const sortedTakes = takes.slice().sort((a, b) => {
        const la = a.type === 'TAKE_GEMS' ? a.positions.length : 0;
        const lb = b.type === 'TAKE_GEMS' ? b.positions.length : 0;
        return lb - la;
      });
      candidates = [
        ...buys,
        ...reserves.filter((a) => a.cardId !== undefined),
        ...sortedTakes.slice(0, 32),
        ...usefulPrivs,
        ...refills,
      ];
      if (candidates.length === 0) candidates = legal;
    }
  }

  // Score every candidate 1-ply
  const scored: { action: GameAction; score: number; nextState: GameState }[] = [];
  for (const action of candidates) {
    try {
      const res = applyAction(state, action);
      let s = evaluateState(res.state, mySeat, bias, includeDefense);

      // Immediate win always highest priority
      if (res.state.phase === 'GAME_OVER' && res.state.winnerSeat === mySeat) {
        s += 500000;
      }

      // Bonus for buying cards directly so AI steadily advances game
      if (action.type === 'BUY_CARD') {
        s += difficulty === 'easy' ? 6 : 16;
        if (bias.monoWeight >= 1.5) {
          const me = state.players[mySeat];
          const { color: leadColor } = getMaxMonochrome(me);
          const boughtCard = res.state.players[mySeat].cards[res.state.players[mySeat].cards.length - 1]?.card;
          if (
            boughtCard &&
            boughtCard.points >= 1 &&
            ((leadColor && boughtCard.bonus === leadColor) || boughtCard.bonus === 'copy_color')
          ) {
            s += 14;
          }
        }
      }

      // Mild bonus for taking more gems
      if (action.type === 'TAKE_GEMS') {
        s += action.positions.length * 2.2;
      }

      // Apply difficulty noise (Hard = 0 noise)
      if (difficulty === 'easy') {
        s *= 0.65 + rng() * 0.7;
        s += (rng() - 0.5) * 52;
      } else if (difficulty === 'medium') {
        s *= 0.93 + rng() * 0.14;
        s += (rng() - 0.5) * 8;
      }

      scored.push({ action, score: s, nextState: res.state });
    } catch {
      // Skip invalid candidate gracefully
    }
  }

  if (scored.length === 0) return legal[0];
  scored.sort((a, b) => b.score - a.score);

  // Hard difficulty: lightweight 2-ply lookahead on Top-6 candidates (strict <= 10ms cap)
  if (difficulty === 'hard' && state.phase === 'MAIN_ACTION') {
    const startMs = Date.now();
    const topK = scored.slice(0, 6);
    let best = topK[0];
    let bestVal = -Infinity;

    for (const item of topK) {
      if (Date.now() - startMs > 10) break;
      if (item.nextState.phase === 'GAME_OVER' && item.nextState.winnerSeat === mySeat) {
        return item.action;
      }

      let val = item.score;
      // Check follow-up on USE_PRIVILEGE / extra_turn / resolve phase (catches 1-turn privilege->buy wins!)
      if (item.nextState.activeSeat === mySeat) {
        const followUps = getLegalActions(item.nextState)
          .filter((a) => a.type === 'BUY_CARD' || a.type !== 'TAKE_GEMS')
          .slice(0, 12);
        let bestFollow = item.score;
        for (const f of followUps) {
          try {
            const fRes = applyAction(item.nextState, f);
            if (fRes.state.phase === 'GAME_OVER' && fRes.state.winnerSeat === mySeat) {
              return item.action;
            }
            const fVal = evaluateState(fRes.state, mySeat, bias, true) + (f.type === 'BUY_CARD' ? 14 : 0);
            if (fVal > bestFollow) bestFollow = fVal;
          } catch {
            // ignore
          }
        }
        val = Math.max(val, bestFollow);
      } else {
        // Quick opponent reply check: penalize letting opponent win immediately!
        const oppBuys = getLegalActions(item.nextState).filter((a) => a.type === 'BUY_CARD');
        for (const ob of oppBuys) {
          try {
            const oRes = applyAction(item.nextState, ob);
            if (oRes.state.phase === 'GAME_OVER' && oRes.state.winnerSeat !== mySeat) {
              val -= 65000;
              break;
            }
          } catch {
            // ignore
          }
        }
      }

      if (val > bestVal) {
        bestVal = val;
        best = item;
      }
    }
    return best.action;
  }

  return scored[0].action;
}

/**
 * Fast, deterministic legal fallback when a player's online turn timer expires.
 */
export function pickSafeFallbackAction(state: GameState): GameAction {
  const legal = getLegalActions(state);
  if (legal.length === 0) {
    throw new Error('No legal fallback action available.');
  }

  if (state.phase === 'MAIN_ACTION') {
    // 1. Prefer buying an affordable card
    const buy = legal.find((a) => a.type === 'BUY_CARD');
    if (buy) return buy;

    const myGems = totalGemCount(state.players[state.activeSeat].gems);
    // 2. Prefer non-penalty TAKE_GEMS (length 1-2) that keeps total gems <= 10
    const safeTakeCap = legal.find(
      (a) =>
        a.type === 'TAKE_GEMS' &&
        a.positions.length <= 2 &&
        myGems + a.positions.length <= 10 &&
        !willTriggerPrivilegePenalty(state.board, a.positions)
    );
    if (safeTakeCap) return safeTakeCap;

    // 3. Any non-penalty TAKE_GEMS
    const safeTake = legal.find(
      (a) => a.type === 'TAKE_GEMS' && !willTriggerPrivilegePenalty(state.board, a.positions)
    );
    if (safeTake) return safeTake;

    // 4. Any TAKE_GEMS
    const anyTake = legal.find((a) => a.type === 'TAKE_GEMS');
    if (anyTake) return anyTake;
  }

  if (state.phase === 'RESOLVE_DISCARD_GEMS') {
    const p = state.players[state.activeSeat];
    const excess = totalGemCount(p.gems) - 10;
    const discard: GemType[] = [];
    const avail = { ...p.gems };
    // Discard non-gold/non-pearl first
    const order: GemType[] = ['ruby', 'sapphire', 'emerald', 'diamond', 'onyx', 'pearl', 'gold'];
    while (discard.length < excess) {
      let picked = false;
      for (const g of order) {
        if (avail[g] > 0) {
          avail[g] -= 1;
          discard.push(g);
          picked = true;
          break;
        }
      }
      if (!picked) break;
    }
    return { type: 'RESOLVE_DISCARD_GEMS', gems: discard };
  }

  if (state.phase === 'RESOLVE_STEAL_GEM') {
    const opp = state.players[otherSeat(state.activeSeat)];
    const order: NonGoldGem[] = ['pearl', 'ruby', 'sapphire', 'emerald', 'diamond', 'onyx'];
    for (const g of order) {
      if (opp.gems[g] > 0) return { type: 'RESOLVE_STEAL_GEM', gem: g };
    }
  }

  return legal[0];
}
