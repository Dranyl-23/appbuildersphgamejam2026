export type GiftKind = 'red_star' | 'green_ribbon' | 'blue_snowflake' | 'golden_parol';

export interface GiftDefinition {
  id: GiftKind;
  name: string;
  shortLabel: string;
  symbol: string;
  hex: string;
  ribbonHex: string;
  rgb: [number, number, number];
  ribbonRgb: [number, number, number];
  isWildcard: boolean;
  scoreMultiplier: number;
}

export const REGULAR_GIFT_KINDS: readonly Exclude<GiftKind, 'golden_parol'>[] = [
  'red_star',
  'green_ribbon',
  'blue_snowflake'
] as const;

export const GIFTS: Record<GiftKind, GiftDefinition> = {
  red_star: {
    id: 'red_star',
    name: 'Toy Box',
    shortLabel: 'STAR',
    symbol: '★',
    hex: '#ff3b4e',
    ribbonHex: '#ffd97d',
    rgb: [1.0, 0.23, 0.31],
    ribbonRgb: [1.0, 0.85, 0.49],
    isWildcard: false,
    scoreMultiplier: 1
  },
  green_ribbon: {
    id: 'green_ribbon',
    name: 'Candy Plush',
    shortLabel: 'RIBBON',
    symbol: '◆',
    hex: '#22d97b',
    ribbonHex: '#ff5268',
    rgb: [0.13, 0.85, 0.48],
    ribbonRgb: [1.0, 0.32, 0.41],
    isWildcard: false,
    scoreMultiplier: 1
  },
  blue_snowflake: {
    id: 'blue_snowflake',
    name: 'Frost Tome',
    shortLabel: 'FROST',
    symbol: '❄',
    hex: '#38c8ff',
    ribbonHex: '#ffffff',
    rgb: [0.22, 0.78, 1.0],
    ribbonRgb: [0.95, 0.98, 1.0],
    isWildcard: false,
    scoreMultiplier: 1
  },
  golden_parol: {
    id: 'golden_parol',
    name: 'Golden Parol',
    shortLabel: 'PAROL 2X',
    symbol: '✦',
    hex: '#ffbe3b',
    ribbonHex: '#fff5cc',
    rgb: [1.0, 0.75, 0.23],
    ribbonRgb: [1.0, 0.96, 0.8],
    isWildcard: true,
    scoreMultiplier: 2
  }
};

export function giftMatchesRequest(dropped: GiftKind, requested: GiftKind): boolean {
  return dropped === requested || dropped === 'golden_parol' || requested === 'golden_parol';
}
