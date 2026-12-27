import type { MissionId } from '../data/missions';
import type { SkillId } from '../data/skills';
import type { SleighId } from '../data/sleighs';
import type { QualityLevel } from '../core/GameState';

export interface LevelRecord {
  bestScore: number;
  bestStars: number;
  completions: number;
}

export interface DailyProgressState {
  periodKey: string; // YYYY-MM-DD UTC
  deliveries: number;
  perfects: number;
  parolDeliveries: number;
  claimedBounties: string[];
}

export interface PlayerProfileState {
  schemaVersion: number;
  callsign: string;
  xp: number;
  level: number;
  coins: number;
  equippedSleigh: SleighId;
  unlockedSleighs: SleighId[];
  unlockedSkills: SkillId[];
  levelRecords: Partial<Record<MissionId, LevelRecord>>;
  dailyProgress: DailyProgressState;
  quality: QualityLevel;
  reducedShake: boolean;
  muted: boolean;
  musicVolume: number; // 0..100
  sfxVolume: number; // 0..100
  invertY: boolean;
  steerSensitivity: number; // 0.7..1.4
  showControlsHint: boolean;
}

export interface LeaderboardEntry {
  id: string;
  callsign: string;
  score: number;
  deliveries: number;
  perfects: number;
  maxCombo: number;
  krampusBanishes: number;
  sleighId: SleighId;
  createdAt: string;
  source: 'laravel' | 'local';
}

export interface LeaderboardSubmission {
  callsign: string;
  mode: MissionId;
  score: number;
  durationSec: number;
  deliveries: number;
  perfects: number;
  maxCombo: number;
  krampusBanishes: number;
  sleighId: SleighId;
  clientVersion: string;
}

export interface LeaderboardResult {
  entries: LeaderboardEntry[];
  mode: 'laravel' | 'local';
  note?: string;
}

export interface CommunityStats {
  totalRuns: number;
  totalDeliveries: number;
  totalKrampusBanishes: number;
  topEndlessScore: number;
}

export interface LeaderboardProvider {
  readonly isRemoteConfigured: boolean;
  fetchTop(limit?: number, mode?: MissionId | 'all'): Promise<LeaderboardResult>;
  fetchStats(): Promise<CommunityStats | null>;
  submitRun(
    submission: LeaderboardSubmission
  ): Promise<{ accepted: boolean; mode: 'laravel' | 'local'; rank?: number; message?: string }>;
}

export interface ProgressionRepository {
  load(): PlayerProfileState;
  save(state: PlayerProfileState): void;
  reset(): PlayerProfileState;
}
