import type { WeatherMode } from './missions';

export type BountyMetric = 'deliveries' | 'perfects' | 'parol_deliveries';

export interface BountyDefinition {
  id: string;
  title: string;
  description: string;
  metric: BountyMetric;
  target: number;
  coins: number;
  xp: number;
}

export interface DailyChallengeConfig {
  id: 'daily';
  seed: number;
  title: string;
  modifier: string;
  weather: WeatherMode;
  base_speed: number;
  max_wind: number;
  sky_mine_density: number;
  krampus_enabled: boolean;
  target_deliveries: number;
  duration_sec: number;
}

export interface DailyManifest {
  content_version: string;
  period_key: string; // YYYY-MM-DD UTC
  expires_at_utc: string;
  daily_challenge: DailyChallengeConfig;
  bounties: BountyDefinition[];
}

export function getUtcPeriodKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

/**
 * Deterministic local fallback matching backend `GameCatalogService::getDailyManifest()`,
 * so Daily Challenge and Tonight's Bounties work seamlessly even offline!
 */
export function buildFallbackDailyManifest(date = new Date()): DailyManifest {
  const periodKey = getUtcPeriodKey(date);
  const nextUtcMidnight = new Date(`${periodKey}T00:00:00.000Z`);
  nextUtcMidnight.setUTCDate(nextUtcMidnight.getUTCDate() + 1);
  const seed = deterministicHash(`sdn3d-daily-${periodKey}`);

  const themes: Omit<DailyChallengeConfig, 'id' | 'seed'>[] = [
    {
      title: 'Parol Blizzard Blitz',
      modifier: 'Strong crosswinds, extra Golden Parol houses (+50% spawn), and Krampus hunt!',
      weather: 'blizzard',
      base_speed: 33,
      max_wind: 9.2,
      sky_mine_density: 0.52,
      krampus_enabled: true,
      target_deliveries: 9,
      duration_sec: 105
    },
    {
      title: 'Krampus Crimson Rush',
      modifier: 'Supernatural red fog, faster sleigh cruise, and double Krampus encounters!',
      weather: 'krampus_storm',
      base_speed: 34,
      max_wind: 7.4,
      sky_mine_density: 0.62,
      krampus_enabled: true,
      target_deliveries: 10,
      duration_sec: 110
    },
    {
      title: 'Aurora Speedrun',
      modifier: 'Crystal-clear Northern Lights, blazing sleigh speed, tight 85s delivery clock!',
      weather: 'clear_aurora',
      base_speed: 36,
      max_wind: 5.5,
      sky_mine_density: 0.44,
      krampus_enabled: false,
      target_deliveries: 9,
      duration_sec: 85
    }
  ];

  const chosen = themes[seed % themes.length];

  return {
    content_version: '2026.12.jam-v1',
    period_key: periodKey,
    expires_at_utc: nextUtcMidnight.toISOString(),
    daily_challenge: {
      id: 'daily',
      seed,
      ...chosen
    },
    bounties: [
      {
        id: 'deliver_8',
        title: 'Gift Courier',
        description: 'Deliver 8 gifts across any runs tonight.',
        metric: 'deliveries',
        target: 8,
        coins: 90,
        xp: 100
      },
      {
        id: 'perfect_4',
        title: 'Chimney Sharpshooter',
        description: 'Land 4 Perfect bullseye chimney drops.',
        metric: 'perfects',
        target: 4,
        coins: 110,
        xp: 120
      },
      {
        id: 'parol_2',
        title: 'Noche Buena Spirit',
        description: 'Score 2 Golden Parol 2x deliveries.',
        metric: 'parol_deliveries',
        target: 2,
        coins: 130,
        xp: 140
      }
    ]
  };
}
