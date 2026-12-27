export type MissionId = 'ch1_lv1' | 'ch1_lv2' | 'ch1_lv3' | 'endless' | 'daily';

export type WeatherMode = 'clear_aurora' | 'blizzard' | 'krampus_storm';

export interface MissionDefinition {
  id: MissionId;
  chapter: number;
  index: number;
  title: string;
  subtitle: string;
  description: string;
  isEndless: boolean;
  unlockRequirement?: MissionId;
  durationSec: number; // ignored for endless (runs until sleigh integrity hits 0)
  targetDeliveries: number;
  baseSpeed: number;
  weather: WeatherMode;
  maxWindStrength: number;
  skyMineDensity: number; // 0..1
  batIntensity: number; // 0..1 shadow bat swarm frequency
  lightningIntensity: number; // 0..1 blizzard lightning pillars
  frozenChimneyChance: number; // 0..1 cursed iced-over chimneys
  urgentChimneyChance: number; // 0..1 child waking up countdown houses
  krampusEnabled: boolean;
  krampusFirstAtSec: number;
  krampusIntervalSec: number;
  krampusMaxHp: number;
  starThresholds: [number, number, number]; // score for 1, 2, 3 stars
  baseCoins: number;
  baseXp: number;
}

export const MISSIONS: MissionDefinition[] = [
  {
    id: 'ch1_lv1',
    chapter: 1,
    index: 1,
    title: 'First Night Out',
    subtitle: 'Chapter 1 • Snowflake Village Blitz',
    description:
      'Action from second one! Blast Shadow Bats & Frozen Chimneys with your Star Blaster (Click/F), switch gifts manually (Q/Scroll), thread Aurora Rings, and fend off a Krampus ambush!',
    isEndless: false,
    durationSec: 95,
    targetDeliveries: 10,
    baseSpeed: 33,
    weather: 'clear_aurora',
    maxWindStrength: 5.5,
    skyMineDensity: 0.44,
    batIntensity: 0.52,
    lightningIntensity: 0.25,
    frozenChimneyChance: 0.24,
    urgentChimneyChance: 0.22,
    krampusEnabled: true,
    krampusFirstAtSec: 22,
    krampusIntervalSec: 44,
    krampusMaxHp: 110,
    starThresholds: [4500, 8200, 12500],
    baseCoins: 140,
    baseXp: 150
  },
  {
    id: 'ch1_lv2',
    chapter: 1,
    index: 2,
    title: 'Blizzard Crosswinds',
    subtitle: 'Chapter 1 • Thunder & Ice Gauntlet',
    description:
      'Howling crosswinds bend your drops while Blizzard Lightning strikes the lanes and Shadow Bat squads dive! Barrel Roll (Right-Click/Ctrl) to Graze & Parry Krampus fireballs!',
    isEndless: false,
    unlockRequirement: 'ch1_lv1',
    durationSec: 105,
    targetDeliveries: 13,
    baseSpeed: 36,
    weather: 'blizzard',
    maxWindStrength: 11.2,
    skyMineDensity: 0.68,
    batIntensity: 0.78,
    lightningIntensity: 0.72,
    frozenChimneyChance: 0.34,
    urgentChimneyChance: 0.28,
    krampusEnabled: true,
    krampusFirstAtSec: 16,
    krampusIntervalSec: 36,
    krampusMaxHp: 165,
    starThresholds: [7200, 12500, 18500],
    baseCoins: 210,
    baseXp: 230
  },
  {
    id: 'ch1_lv3',
    chapter: 1,
    index: 3,
    title: "Krampus's Hunt",
    subtitle: 'Chapter 1 Finale • Multi-Phase Boss',
    description:
      'Full 3-Phase Krampus Showdown! Dodge his sweeping Hellfire Beams, parry magma fireballs back into his face, shatter cursed chimneys, and banish him with Snow Shield (E)!',
    isEndless: false,
    unlockRequirement: 'ch1_lv2',
    durationSec: 120,
    targetDeliveries: 15,
    baseSpeed: 38,
    weather: 'krampus_storm',
    maxWindStrength: 10.5,
    skyMineDensity: 0.78,
    batIntensity: 0.92,
    lightningIntensity: 0.85,
    frozenChimneyChance: 0.38,
    urgentChimneyChance: 0.32,
    krampusEnabled: true,
    krampusFirstAtSec: 11,
    krampusIntervalSec: 30,
    krampusMaxHp: 220,
    starThresholds: [10500, 17500, 26000],
    baseCoins: 300,
    baseXp: 350
  },
  {
    id: 'endless',
    chapter: 0,
    index: 99,
    title: 'Endless Nightmare',
    subtitle: 'Global Leaderboard Action Mode',
    description:
      'Escalating combat waves! Thread Aurora Rings, ignite Fever Overdrive, snipe Polar Express cars, and battle stronger Krampus bosses every wave. Claim #1 in App Builders PH!',
    isEndless: true,
    durationSec: 0,
    targetDeliveries: 0,
    baseSpeed: 35,
    weather: 'clear_aurora',
    maxWindStrength: 11.5,
    skyMineDensity: 0.58,
    batIntensity: 0.68,
    lightningIntensity: 0.55,
    frozenChimneyChance: 0.28,
    urgentChimneyChance: 0.26,
    krampusEnabled: true,
    krampusFirstAtSec: 18,
    krampusIntervalSec: 34,
    krampusMaxHp: 170,
    starThresholds: [6500, 14000, 24000],
    baseCoins: 160,
    baseXp: 200
  },
  {
    id: 'daily',
    chapter: 0,
    index: 98,
    title: 'Daily Challenge',
    subtitle: 'UTC Seeded Daily Gauntlet',
    description:
      'Same intense storm, boss, and hazard modifiers for every builder today! Master Barrel Rolls, Parries, and Low-Pass drops to top the Daily Leaderboard.',
    isEndless: false,
    durationSec: 105,
    targetDeliveries: 12,
    baseSpeed: 36,
    weather: 'blizzard',
    maxWindStrength: 10.2,
    skyMineDensity: 0.64,
    batIntensity: 0.74,
    lightningIntensity: 0.65,
    frozenChimneyChance: 0.32,
    urgentChimneyChance: 0.28,
    krampusEnabled: true,
    krampusFirstAtSec: 15,
    krampusIntervalSec: 34,
    krampusMaxHp: 165,
    starThresholds: [7000, 12500, 19000],
    baseCoins: 240,
    baseXp: 280
  }
];

let dynamicDailyOverride: Partial<MissionDefinition> | null = null;

export function applyDailyChallengeOverride(override: Partial<MissionDefinition>): void {
  dynamicDailyOverride = override;
}

export function getMissionById(id: MissionId): MissionDefinition {
  const base = MISSIONS.find((m) => m.id === id) ?? MISSIONS[0];
  if (id === 'daily' && dynamicDailyOverride) {
    return { ...base, ...dynamicDailyOverride };
  }
  return base;
}
