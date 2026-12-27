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
  krampusEnabled: boolean;
  krampusFirstAtSec: number;
  krampusIntervalSec: number;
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
    subtitle: 'Chapter 1 • Snowflake Village',
    description:
      'Glide under the Aurora, swoop through Gift Gates, align the Gold Halo over glowing chimneys, and catch Golden Parol houses!',
    isEndless: false,
    durationSec: 90,
    targetDeliveries: 6,
    baseSpeed: 28,
    weather: 'clear_aurora',
    maxWindStrength: 3.0,
    skyMineDensity: 0.15,
    krampusEnabled: false,
    krampusFirstAtSec: 999,
    krampusIntervalSec: 999,
    starThresholds: [1800, 3600, 5600],
    baseCoins: 110,
    baseXp: 120
  },
  {
    id: 'ch1_lv2',
    chapter: 1,
    index: 2,
    title: 'Blizzard Crosswinds',
    subtitle: 'Chapter 1 • Snowflake Village',
    description:
      'Freezing crosswinds bend your ballistic gift arc while floating Skull Sky-Mines guard the rooftops. Lead your drops!',
    isEndless: false,
    unlockRequirement: 'ch1_lv1',
    durationSec: 105,
    targetDeliveries: 9,
    baseSpeed: 31,
    weather: 'blizzard',
    maxWindStrength: 9.5,
    skyMineDensity: 0.55,
    krampusEnabled: false,
    krampusFirstAtSec: 999,
    krampusIntervalSec: 999,
    starThresholds: [3000, 5400, 8200],
    baseCoins: 170,
    baseXp: 190
  },
  {
    id: 'ch1_lv3',
    chapter: 1,
    index: 3,
    title: "Krampus's Hunt",
    subtitle: 'Chapter 1 Finale • Boss Chase',
    description:
      'Crimson fog descends as Krampus hunts the sleigh! Deliver 10 gifts and fire Snow Shield Pulse (E) when he lunges to banish him!',
    isEndless: false,
    unlockRequirement: 'ch1_lv2',
    durationSec: 120,
    targetDeliveries: 10,
    baseSpeed: 33,
    weather: 'krampus_storm',
    maxWindStrength: 8.5,
    skyMineDensity: 0.68,
    krampusEnabled: true,
    krampusFirstAtSec: 18,
    krampusIntervalSec: 36,
    starThresholds: [4500, 7800, 11500],
    baseCoins: 260,
    baseXp: 300
  },
  {
    id: 'endless',
    chapter: 0,
    index: 99,
    title: 'Endless Nightmare',
    subtitle: 'Global Leaderboard Mode',
    description:
      'One infinite chaotic night! Escalating blizzards, sky-mines, Golden Parol streaks, and recurring Krampus hunts. Claim #1 in App Builders PH!',
    isEndless: true,
    durationSec: 0,
    targetDeliveries: 0,
    baseSpeed: 30,
    weather: 'clear_aurora',
    maxWindStrength: 10.5,
    skyMineDensity: 0.5,
    krampusEnabled: true,
    krampusFirstAtSec: 28,
    krampusIntervalSec: 42,
    starThresholds: [3000, 7500, 14000],
    baseCoins: 120,
    baseXp: 160
  },
  {
    id: 'daily',
    chapter: 0,
    index: 98,
    title: 'Daily Challenge',
    subtitle: 'UTC Seeded Daily Rotation',
    description:
      'Same weather, wind, and Krampus modifiers for every builder today! Earn bonus Workshop Coins and post on the Daily Leaderboard.',
    isEndless: false,
    durationSec: 105,
    targetDeliveries: 9,
    baseSpeed: 33,
    weather: 'blizzard',
    maxWindStrength: 9.2,
    skyMineDensity: 0.52,
    krampusEnabled: true,
    krampusFirstAtSec: 20,
    krampusIntervalSec: 38,
    starThresholds: [3800, 6800, 10500],
    baseCoins: 200,
    baseXp: 240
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
