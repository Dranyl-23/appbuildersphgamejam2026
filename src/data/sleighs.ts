export type SleighId = 'classic' | 'frostbite' | 'aurora' | 'shadow' | 'parol_star';

export interface SleighStats {
  speedMult: number;
  handlingMult: number;
  windResist: number; // 0..0.6 fraction of wind canceled
  boostDurationMult: number;
  shieldCooldownMult: number;
  parolScoreBonus: number; // extra multiplier on Parol deliveries
}

export interface SleighDefinition {
  id: SleighId;
  name: string;
  tagline: string;
  costCoins: number;
  unlockStars?: number; // alternative star unlock
  bodyRgb: [number, number, number];
  trimRgb: [number, number, number];
  glowRgb: [number, number, number];
  accentHex: string;
  hasParolCrest?: boolean;
  hasAuroraGears?: boolean;
  hasIceCrystals?: boolean;
  stats: SleighStats;
}

export const SLEIGHS: SleighDefinition[] = [
  {
    id: 'classic',
    name: 'Classic Crimson',
    tagline: 'Lacquered red hull & gilded runners. Reliable in every storm.',
    costCoins: 0,
    bodyRgb: [0.82, 0.11, 0.18],
    trimRgb: [0.96, 0.76, 0.24],
    glowRgb: [1.0, 0.78, 0.3],
    accentHex: '#ff3b4e',
    stats: {
      speedMult: 1.0,
      handlingMult: 1.0,
      windResist: 0.05,
      boostDurationMult: 1.0,
      shieldCooldownMult: 1.0,
      parolScoreBonus: 0
    }
  },
  {
    id: 'frostbite',
    name: 'Frostbite Runner',
    tagline: 'Glacier-forged keel that slices straight through blizzard gusts.',
    costCoins: 220,
    bodyRgb: [0.14, 0.48, 0.85],
    trimRgb: [0.72, 0.94, 1.0],
    glowRgb: [0.35, 0.88, 1.0],
    accentHex: '#38c8ff',
    hasIceCrystals: true,
    stats: {
      speedMult: 1.04,
      handlingMult: 1.08,
      windResist: 0.35,
      boostDurationMult: 1.05,
      shieldCooldownMult: 0.95,
      parolScoreBonus: 0
    }
  },
  {
    id: 'aurora',
    name: 'Aurora Clockwork',
    tagline: 'Northern-lights propulsion gears & radiant emerald trail.',
    costCoins: 450,
    bodyRgb: [0.09, 0.36, 0.44],
    trimRgb: [0.22, 0.96, 0.78],
    glowRgb: [0.22, 0.98, 0.82],
    accentHex: '#38f2d4',
    hasAuroraGears: true,
    stats: {
      speedMult: 1.1,
      handlingMult: 1.06,
      windResist: 0.2,
      boostDurationMult: 1.35,
      shieldCooldownMult: 0.92,
      parolScoreBonus: 0.1
    }
  },
  {
    id: 'shadow',
    name: 'Shadow Stalker',
    tagline: 'Obsidian dark-fantasy frame built to outmaneuver & banish Krampus.',
    costCoins: 680,
    bodyRgb: [0.16, 0.1, 0.28],
    trimRgb: [0.76, 0.3, 1.0],
    glowRgb: [0.82, 0.25, 1.0],
    accentHex: '#b84dff',
    stats: {
      speedMult: 1.08,
      handlingMult: 1.24,
      windResist: 0.22,
      boostDurationMult: 1.12,
      shieldCooldownMult: 0.72,
      parolScoreBonus: 0
    }
  },
  {
    id: 'parol_star',
    name: 'Parol Star Sleigh',
    tagline: 'Radiant Philippine Capiz-star sleigh! Doubles Noche Buena magic.',
    costCoins: 900,
    unlockStars: 6,
    bodyRgb: [0.88, 0.16, 0.24],
    trimRgb: [1.0, 0.82, 0.25],
    glowRgb: [1.0, 0.85, 0.32],
    accentHex: '#ffbe3b',
    hasParolCrest: true,
    stats: {
      speedMult: 1.12,
      handlingMult: 1.16,
      windResist: 0.28,
      boostDurationMult: 1.25,
      shieldCooldownMult: 0.82,
      parolScoreBonus: 0.5
    }
  }
];

export function getSleighById(id: SleighId): SleighDefinition {
  return SLEIGHS.find((s) => s.id === id) ?? SLEIGHS[0];
}
