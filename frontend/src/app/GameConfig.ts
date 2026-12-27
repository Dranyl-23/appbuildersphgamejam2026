export const GAME_CONFIG = {
  clientVersion: '1.0.0-jam2026',
  gravity: -28, // m/s^2 for snappy arcade gift arc
  flight: {
    minX: -26,
    maxX: 26,
    minY: 11.5,
    maxY: 22.5,
    defaultY: 16.5,
    steerSpeed: 24,
    verticalSpeed: 12,
    boostSpeedMult: 1.48,
    brakeSpeedMult: 0.68,
    baseBoostDuration: 2.8,
    baseBoostRechargeRate: 0.34,
    baseShieldCooldown: 11.0,
    baseShieldDuration: 3.0,
    baseMaxHearts: 3
  },
  delivery: {
    perfectRadius: 2.9,
    goodRadius: 5.2,
    nearMissRadius: 7.4,
    scores: {
      perfect: 500,
      good: 300,
      nearMiss: 100,
      wrongHouse: -150,
      krampusBanish: 1500
    },
    comboSteps: [
      { minCombo: 0, mult: 1.0 },
      { minCombo: 2, mult: 1.5 },
      { minCombo: 4, mult: 2.0 },
      { minCombo: 7, mult: 3.0 },
      { minCombo: 11, mult: 4.0 }
    ]
  },
  inventory: {
    baseCapacity: 6,
    upgradedCapacity: 8
  }
} as const;

export function getComboMultiplier(combo: number): number {
  let mult = 1.0;
  for (const step of GAME_CONFIG.delivery.comboSteps) {
    if (combo >= step.minCombo) {
      mult = step.mult;
    }
  }
  return mult;
}
