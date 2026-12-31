import type { CardAbility, CardDef, CardTier, GemCost, RegularGem, RoyalDef } from './types.js';

const COLOR_RING: ReadonlyArray<RegularGem> = ['ruby', 'sapphire', 'emerald', 'diamond', 'onyx'];
const COLOR_SHORT: Readonly<Record<RegularGem, string>> = {
  ruby: 'r',
  sapphire: 's',
  emerald: 'e',
  diamond: 'd',
  onyx: 'o',
};

function makeCost(partial: Partial<Record<keyof GemCost, number>>): GemCost {
  return {
    ruby: partial.ruby ?? 0,
    sapphire: partial.sapphire ?? 0,
    emerald: partial.emerald ?? 0,
    diamond: partial.diamond ?? 0,
    onyx: partial.onyx ?? 0,
    pearl: partial.pearl ?? 0,
  };
}

function buildSymmetricTier1(): CardDef[] {
  const cards: CardDef[] = [];
  for (let i = 0; i < 5; i++) {
    const c0 = COLOR_RING[i];
    const c1 = COLOR_RING[(i + 1) % 5];
    const c2 = COLOR_RING[(i + 2) % 5];
    const c3 = COLOR_RING[(i + 3) % 5];
    const c4 = COLOR_RING[(i + 4) % 5];
    const s = COLOR_SHORT[c0];

    cards.push(
      {
        id: `t1_${s}_a`,
        tier: 1,
        bonus: c0,
        bonusAmount: 1,
        points: 0,
        crowns: 0,
        abilities: ['take_matching_gem'],
        cost: makeCost({ [c2]: 3 }),
      },
      {
        id: `t1_${s}_b`,
        tier: 1,
        bonus: c0,
        bonusAmount: 1,
        points: 0,
        crowns: 1,
        abilities: [],
        cost: makeCost({ [c1]: 2, [c3]: 2 }),
      },
      {
        id: `t1_${s}_c`,
        tier: 1,
        bonus: c0,
        bonusAmount: 1,
        points: 1,
        crowns: 0,
        abilities: [],
        cost: makeCost({ [c1]: 1, [c2]: 1, [c3]: 1, [c4]: 1 }),
      },
      {
        id: `t1_${s}_d`,
        tier: 1,
        bonus: c0,
        bonusAmount: 1,
        points: 1,
        crowns: 0,
        abilities: ['gain_privilege'],
        cost: makeCost({ [c4]: 2, [c1]: 1, pearl: 1 }),
      },
      {
        id: `t1_${s}_e`,
        tier: 1,
        bonus: c0,
        bonusAmount: 1,
        points: 1,
        crowns: 0,
        abilities: [],
        cost: makeCost({ [c2]: 2, [c0]: 1 }),
      }
    );
  }
  return cards;
}

const SPECIAL_TIER1: CardDef[] = [
  {
    id: 't1_wild_1',
    tier: 1,
    bonus: 'copy_color',
    bonusAmount: 1,
    points: 0,
    crowns: 1,
    abilities: ['copy_color'],
    cost: makeCost({ ruby: 2, sapphire: 2, pearl: 1 }),
  },
  {
    id: 't1_wild_2',
    tier: 1,
    bonus: 'copy_color',
    bonusAmount: 1,
    points: 1,
    crowns: 0,
    abilities: ['copy_color'],
    cost: makeCost({ emerald: 2, diamond: 2, pearl: 1 }),
  },
  {
    id: 't1_wild_3',
    tier: 1,
    bonus: 'copy_color',
    bonusAmount: 1,
    points: 0,
    crowns: 0,
    abilities: ['copy_color'],
    cost: makeCost({ onyx: 4 }),
  },
  {
    id: 't1_neutral_1',
    tier: 1,
    bonus: 'none',
    bonusAmount: 0,
    points: 1,
    crowns: 1,
    abilities: ['extra_turn'],
    cost: makeCost({ ruby: 2, diamond: 2, pearl: 1 }),
  },
  {
    id: 't1_neutral_2',
    tier: 1,
    bonus: 'none',
    bonusAmount: 0,
    points: 2,
    crowns: 0,
    abilities: ['extra_turn'],
    cost: makeCost({ sapphire: 3, emerald: 1, pearl: 1 }),
  },
];

function buildSymmetricTier2(): CardDef[] {
  const cards: CardDef[] = [];
  for (let i = 0; i < 5; i++) {
    const c0 = COLOR_RING[i];
    const c1 = COLOR_RING[(i + 1) % 5];
    const c2 = COLOR_RING[(i + 2) % 5];
    const c3 = COLOR_RING[(i + 3) % 5];
    const c4 = COLOR_RING[(i + 4) % 5];
    const s = COLOR_SHORT[c0];

    cards.push(
      {
        id: `t2_${s}_a`,
        tier: 2,
        bonus: c0,
        bonusAmount: 2,
        points: 1,
        crowns: 0,
        abilities: [],
        cost: makeCost({ [c1]: 4, [c2]: 2 }),
      },
      {
        id: `t2_${s}_b`,
        tier: 2,
        bonus: c0,
        bonusAmount: 1,
        points: 2,
        crowns: 0,
        abilities: ['steal_gem'],
        cost: makeCost({ [c2]: 3, [c3]: 2, pearl: 1 }),
      },
      {
        id: `t2_${s}_c`,
        tier: 2,
        bonus: c0,
        bonusAmount: 1,
        points: 2,
        crowns: 1,
        abilities: ['take_matching_gem'],
        cost: makeCost({ [c3]: 4, [c4]: 2, pearl: 1 }),
      },
      {
        id: `t2_${s}_d`,
        tier: 2,
        bonus: c0,
        bonusAmount: 1,
        points: 2,
        crowns: 1,
        abilities: ['gain_privilege'],
        cost: makeCost({ [c4]: 3, [c0]: 3, [c1]: 1 }),
      }
    );
  }
  return cards;
}

const SPECIAL_TIER2: CardDef[] = [
  {
    id: 't2_wild_1',
    tier: 2,
    bonus: 'copy_color',
    bonusAmount: 1,
    points: 2,
    crowns: 0,
    abilities: ['copy_color'],
    cost: makeCost({ ruby: 3, emerald: 3, pearl: 1 }),
  },
  {
    id: 't2_wild_2',
    tier: 2,
    bonus: 'copy_color',
    bonusAmount: 1,
    points: 1,
    crowns: 1,
    abilities: ['copy_color'],
    cost: makeCost({ sapphire: 3, diamond: 2, pearl: 1 }),
  },
  {
    id: 't2_wild_3',
    tier: 2,
    bonus: 'copy_color',
    bonusAmount: 1,
    points: 2,
    crowns: 1,
    abilities: ['copy_color'],
    cost: makeCost({ emerald: 4, onyx: 2, pearl: 1 }),
  },
  {
    id: 't2_wild_4',
    tier: 2,
    bonus: 'copy_color',
    bonusAmount: 1,
    points: 1,
    crowns: 2,
    abilities: ['copy_color'],
    cost: makeCost({ ruby: 2, diamond: 2, onyx: 2, pearl: 1 }),
  },
];

function buildSymmetricTier3(): CardDef[] {
  const cards: CardDef[] = [];
  for (let i = 0; i < 5; i++) {
    const c0 = COLOR_RING[i];
    const c1 = COLOR_RING[(i + 1) % 5];
    const c2 = COLOR_RING[(i + 2) % 5];
    const c3 = COLOR_RING[(i + 3) % 5];
    const c4 = COLOR_RING[(i + 4) % 5];
    const s = COLOR_SHORT[c0];

    cards.push(
      {
        id: `t3_${s}_a`,
        tier: 3,
        bonus: c0,
        bonusAmount: 1,
        points: 3,
        crowns: 2,
        abilities: [],
        cost: makeCost({ [c1]: 3, [c2]: 3, [c3]: 2, pearl: 1 }),
      },
      {
        id: `t3_${s}_b`,
        tier: 3,
        bonus: c0,
        bonusAmount: 1,
        points: 4,
        crowns: 1,
        abilities: ['steal_gem'],
        cost: makeCost({ [c4]: 5, [c0]: 3, pearl: 1 }),
      }
    );
  }
  return cards;
}

const SPECIAL_TIER3: CardDef[] = [
  {
    id: 't3_wild_1',
    tier: 3,
    bonus: 'copy_color',
    bonusAmount: 1,
    points: 3,
    crowns: 0,
    abilities: ['copy_color', 'extra_turn'] as ReadonlyArray<CardAbility>,
    cost: makeCost({ ruby: 4, sapphire: 4, pearl: 1 }),
  },
  {
    id: 't3_wild_2',
    tier: 3,
    bonus: 'copy_color',
    bonusAmount: 1,
    points: 3,
    crowns: 2,
    abilities: ['copy_color'],
    cost: makeCost({ emerald: 3, diamond: 3, onyx: 2, pearl: 1 }),
  },
  {
    id: 't3_neutral_1',
    tier: 3,
    bonus: 'none',
    bonusAmount: 0,
    points: 6,
    crowns: 0,
    abilities: [],
    cost: makeCost({ sapphire: 5, emerald: 3, diamond: 2, pearl: 1 }),
  },
];

export const TIER1_CARDS: ReadonlyArray<CardDef> = [...buildSymmetricTier1(), ...SPECIAL_TIER1];
export const TIER2_CARDS: ReadonlyArray<CardDef> = [...buildSymmetricTier2(), ...SPECIAL_TIER2];
export const TIER3_CARDS: ReadonlyArray<CardDef> = [...buildSymmetricTier3(), ...SPECIAL_TIER3];

export const CARDS_BY_TIER: Readonly<Record<CardTier, ReadonlyArray<CardDef>>> = {
  1: TIER1_CARDS,
  2: TIER2_CARDS,
  3: TIER3_CARDS,
};

export const ALL_CARDS: ReadonlyArray<CardDef> = [...TIER1_CARDS, ...TIER2_CARDS, ...TIER3_CARDS];

export const ROYAL_CARDS: ReadonlyArray<RoyalDef> = [
  {
    id: 'royal_queen',
    name: 'Nữ Hoàng Ngọc Bích',
    points: 2,
    crowns: 0,
    ability: 'extra_turn',
    icon: 'crown_a',
    badgeIcon: 'arrow_rotate',
  },
  {
    id: 'royal_duke',
    name: 'Công Tước Hồng Ngọc',
    points: 2,
    crowns: 0,
    ability: 'gain_privilege',
    icon: 'crown_a',
    badgeIcon: 'token_add',
  },
  {
    id: 'royal_chancellor',
    name: 'Thủ Tướng Lam Ngọc',
    points: 2,
    crowns: 0,
    ability: 'steal_gem',
    icon: 'crown_a',
    badgeIcon: 'hand_token',
  },
  {
    id: 'royal_emperor',
    name: 'Hoàng Đế Kim Cương',
    points: 3,
    crowns: 0,
    ability: null,
    icon: 'crown_b',
    badgeIcon: 'award',
  },
];

const CARD_MAP = new Map<string, CardDef>(ALL_CARDS.map((c) => [c.id, c]));
const ROYAL_MAP = new Map<string, RoyalDef>(ROYAL_CARDS.map((r) => [r.id, r]));

export function getCardById(id: string): CardDef | undefined {
  return CARD_MAP.get(id);
}

export function getRoyalById(id: string): RoyalDef | undefined {
  return ROYAL_MAP.get(id);
}
