export const GAME_CONFIG = {
  clientVersion: '2.0.0-jam2026',
  gravity: -31, // snappy arcade gift arc for responsive high-speed bombing
  flight: {
    minX: -28,
    maxX: 28,
    minY: 11.2,
    maxY: 24.5,
    defaultY: 16.2,
    lowPassThresholdY: 13.8,
    steerSpeed: 29,
    verticalSpeed: 16.5,
    boostSpeedMult: 1.52,
    brakeSpeedMult: 0.65,
    baseBoostDuration: 2.9,
    baseBoostRechargeRate: 0.36,
    baseShieldCooldown: 10.5,
    baseShieldDuration: 2.8,
    baseBarrelRollDuration: 0.42,
    baseBarrelRollCooldown: 1.15,
    baseBarrelRollImpulse: 35,
    baseMaxHearts: 3
  },
  combat: {
    fireCooldown: 0.16,
    feverFireCooldown: 0.1,
    grazeRadius: 5.8,
    grazeCooldown: 0.45,
    comboDecaySec: 8.5,
    feverDurationSec: 8.5,
    feverTriggerThreshold: 100
  },
  delivery: {
    perfectRadius: 2.35,
    goodRadius: 4.15,
    nearMissRadius: 5.75,
    scores: {
      perfect: 550,
      good: 320,
      nearMiss: 120,
      wrongHouse: -180,
      krampusBanish: 2000,
      batKill: 200,
      mineBlast: 150,
      iceShatter: 100,
      graze: 250,
      parryReflect: 500,
      auroraRing: 220,
      urgentBonus: 400,
      polarExpress: 1200
    },
    comboSteps: [
      { minCombo: 0, mult: 1.0 },
      { minCombo: 2, mult: 1.5 },
      { minCombo: 4, mult: 2.0 },
      { minCombo: 7, mult: 3.0 },
      { minCombo: 11, mult: 4.0 },
      { minCombo: 16, mult: 5.0 }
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
