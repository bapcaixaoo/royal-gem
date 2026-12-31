import {
  applyAction,
  computeCardPayment,
  getLegalActions,
  getMaxMonochrome,
  otherSeat,
  totalGemCount,
} from './rules.js';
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
  // Slight deterministic variance per match/seat so self-play explores all 3 win paths naturally
  const h = ((seed * 2654435761) ^ (seat * 1597334677)) >>> 0;
  const bucket = h % 3;
  if (bucket === 0) {
    return { prestigeWeight: 1.25, crownWeight: 0.9, monoWeight: 1.0 };
  }
  if (bucket === 1) {
    return { prestigeWeight: 0.9, crownWeight: 1.45, monoWeight: 0.95 };
  }
  return { prestigeWeight: 0.95, crownWeight: 0.9, monoWeight: 1.5 };
}

function scorePlayer(state: GameState, seat: SeatIndex, bias: StrategyBias): number {
  const p = state.players[seat];
  const opp = state.players[otherSeat(seat)];

  let score = 0;

  // Immediate win bonus
  if (state.phase === 'GAME_OVER') {
    if (state.winnerSeat === seat) return 100000;
    if (state.winnerSeat === otherSeat(seat)) return -100000;
    return 0;
  }

  // 1. Prestige path (goal: 20)
  const presRatio = Math.min(1, p.prestige / 20);
  score += Math.pow(presRatio, 1.5) * 140 * bias.prestigeWeight + p.prestige * 7.5 * bias.prestigeWeight;

  // 2. Crowns path (goal: 10) + royal milestones (3 & 6)
  const crownRatio = Math.min(1, p.crowns / 10);
  score += Math.pow(crownRatio, 1.6) * 150 * bias.crownWeight + p.crowns * 12 * bias.crownWeight;
  if (p.crowns >= 3) score += 16;
  if (p.crowns >= 6) score += 20;

  // 3. Monochrome path (goal: 10 in one color)
  const { value: maxMono, color: monoColor } = getMaxMonochrome(p);
  const monoRatio = Math.min(1, maxMono / 10);
  score += Math.pow(monoRatio, 1.8) * 165 * bias.monoWeight + maxMono * 9 * bias.monoWeight;

  // Encourage building discounts early, slightly boosting our leading mono color
  const totalBonuses = REGULAR_GEMS.reduce((s, c) => s + p.bonuses[c], 0);
  score += totalBonuses * 9.5;
  if (monoColor) {
    score += p.bonuses[monoColor] * 3.5;
  }

  // Gems & economy
  const gemsTotal = totalGemCount(p.gems);
  score += gemsTotal * 2.8;
  score += p.gems.pearl * 3.8; // pearl is precious for Tier 2/3 & copy_color
  score += p.gems.gold * 5.2;
  if (gemsTotal > 9) {
    score -= (gemsTotal - 9) * 5.5;
  }

  // Privileges
  score += p.privileges * 10;

  // Reserved card potential (closer to affording = higher score)
  for (const res of p.reserved) {
    const pay = computeCardPayment(p, res.card);
    if (pay.canAfford) {
      score += 11 + res.card.points * 2.5 + res.card.crowns * 3;
    } else {
      score += Math.max(0, 7 - pay.totalMissing * 1.4);
    }
  }

  // Small extra-turn momentum bonus
  if (state.pendingExtraTurn && state.activeSeat === seat) {
    score += 18;
  }

  // Affordability synergy across market cards
  let affordableCount = 0;
  for (const tier of [1, 2, 3] as CardTier[]) {
    for (const card of state.market[tier]) {
      const pay = computeCardPayment(p, card);
      if (pay.canAfford) {
        affordableCount += 1;
      } else if (pay.totalMissing <= 2) {
        score += (3 - pay.totalMissing) * (1.2 + card.points * 0.45 + card.crowns * 0.6);
      }
    }
  }
  score += Math.min(3, affordableCount) * 3.2;

  // Mild defense: penalize opponent progress when they enter danger zones
  const oppMono = getMaxMonochrome(opp).value;
  if (opp.prestige >= 15) score -= (opp.prestige - 13) * 18;
  if (opp.crowns >= 7) score -= (opp.crowns - 6) * 22;
  if (oppMono >= 7) score -= (oppMono - 6) * 22;

  return score;
}

export function evaluateState(state: GameState, seat: SeatIndex, bias?: StrategyBias): number {
  const b = bias ?? getDefaultBias(state.seed, seat);
  const myScore = scorePlayer(state, seat, b);
  const oppScore = scorePlayer(state, otherSeat(seat), getDefaultBias(state.seed, otherSeat(seat)));
  return myScore - oppScore * 0.72;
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

  // Filter out overly noisy actions for fast mobile performance
  let candidates = legal;
  if (state.phase === 'MAIN_ACTION') {
    const buys = legal.filter((a) => a.type === 'BUY_CARD');
    const takes = legal.filter((a) => a.type === 'TAKE_GEMS');
    const reserves = legal.filter((a) => a.type === 'RESERVE_CARD');
    const privs = legal.filter((a) => a.type === 'USE_PRIVILEGE');
    const refills = legal.filter((a) => a.type === 'REFILL_BOARD');

    if (difficulty === 'easy') {
      // Easy rarely uses privileges proactively or blind reserves
      const filteredReserves = reserves.filter((a) => a.cardId !== undefined).slice(0, 4);
      candidates = [...buys, ...takes.slice(0, 24), ...filteredReserves, ...refills];
      if (candidates.length === 0) candidates = legal;
    } else {
      // Keep best privilege uses (aimed at pearls or needed colors) + buys + takes + reserves
      const usefulPrivs = privs.slice(0, 8);
      // Prioritize longer gem takes first
      const sortedTakes = takes.slice().sort((a, b) => {
        const la = a.type === 'TAKE_GEMS' ? a.positions.length : 0;
        const lb = b.type === 'TAKE_GEMS' ? b.positions.length : 0;
        return lb - la;
      });
      candidates = [
        ...buys,
        ...reserves.filter((a) => a.cardId !== undefined),
        ...sortedTakes.slice(0, 36),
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
      let s = evaluateState(res.state, mySeat, bias);

      // Bonus for immediate wins
      if (res.state.phase === 'GAME_OVER' && res.state.winnerSeat === mySeat) {
        s += 500000;
      }

      // Bonus for buying cards directly so AI steadily advances game
      if (action.type === 'BUY_CARD') {
        s += 14;
      }

      // Mild bonus for taking 3 gems without giving penalty
      if (action.type === 'TAKE_GEMS') {
        s += action.positions.length * 2.2;
      }

      // Apply difficulty noise
      if (difficulty === 'easy') {
        s *= 0.8 + rng() * 0.45;
        s += (rng() - 0.5) * 32;
      } else if (difficulty === 'medium') {
        s *= 0.94 + rng() * 0.12;
        s += (rng() - 0.5) * 6;
      }

      scored.push({ action, score: s, nextState: res.state });
    } catch {
      // Skip invalid candidate gracefully
    }
  }

  if (scored.length === 0) return legal[0];
  scored.sort((a, b) => b.score - a.score);

  // Hard difficulty: lightweight 2-ply lookahead on Top-6 candidates (< 10ms)
  if (difficulty === 'hard' && state.phase === 'MAIN_ACTION') {
    const startMs = Date.now();
    const topK = scored.slice(0, 6);
    let best = topK[0];
    let bestVal = -Infinity;

    for (const item of topK) {
      if (Date.now() - startMs > 12) break;
      if (item.nextState.phase === 'GAME_OVER' && item.nextState.winnerSeat === mySeat) {
        return item.action;
      }

      let val = item.score;
      // If we stay active (USE_PRIVILEGE / extra_turn / resolve phase), evaluate our immediate follow-up
      if (item.nextState.activeSeat === mySeat) {
        const followUps = getLegalActions(item.nextState).slice(0, 12);
        let bestFollow = item.score;
        for (const f of followUps) {
          try {
            const fRes = applyAction(item.nextState, f);
            const fVal = evaluateState(fRes.state, mySeat, bias) + (f.type === 'BUY_CARD' ? 12 : 0);
            if (fVal > bestFollow) bestFollow = fVal;
          } catch {
            // ignore
          }
        }
        val = Math.max(val, bestFollow);
      } else {
        // Quick opponent reply check (only check if opponent can immediately win!)
        const oppBuys = getLegalActions(item.nextState).filter((a) => a.type === 'BUY_CARD');
        for (const ob of oppBuys) {
          try {
            const oRes = applyAction(item.nextState, ob);
            if (oRes.state.phase === 'GAME_OVER' && oRes.state.winnerSeat !== mySeat) {
              val -= 60000;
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
    // Prefer buying an affordable card, otherwise taking 1-2 gems without penalty
    const buy = legal.find((a) => a.type === 'BUY_CARD');
    if (buy) return buy;
    const take = legal.find((a) => a.type === 'TAKE_GEMS' && a.positions.length === 1);
    if (take) return take;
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
