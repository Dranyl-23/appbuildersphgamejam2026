import { getUtcPeriodKey } from '../data/bounties';
import { SLEIGHS, type SleighId } from '../data/sleighs';
import { SKILL_TREE_NODES, type SkillId } from '../data/skills';
import type { DailyProgressState, PlayerProfileState, ProgressionRepository } from './types';

const STORAGE_KEY = 'sdn3d_profile_v1';
const SCHEMA_VERSION = 2;

export function createEmptyDailyProgress(periodKey = getUtcPeriodKey()): DailyProgressState {
  return {
    periodKey,
    deliveries: 0,
    perfects: 0,
    parolDeliveries: 0,
    claimedBounties: []
  };
}

export function createDefaultProfile(): PlayerProfileState {
  return {
    schemaVersion: SCHEMA_VERSION,
    callsign: 'SantaPH',
    xp: 0,
    level: 1,
    coins: 90,
    equippedSleigh: 'classic',
    unlockedSleighs: ['classic'],
    unlockedSkills: [],
    levelRecords: {},
    dailyProgress: createEmptyDailyProgress(),
    quality: 'medium',
    reducedShake: false,
    muted: false,
    musicVolume: 75,
    sfxVolume: 85,
    invertY: false,
    steerSensitivity: 1.0,
    showControlsHint: true
  };
}

export class LocalStorageProgression implements ProgressionRepository {
  load(): PlayerProfileState {
    const fallback = createDefaultProfile();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as Partial<PlayerProfileState>;
      if (!parsed || typeof parsed !== 'object') return fallback;

      const validSleighIds = new Set(SLEIGHS.map((s) => s.id));
      const validSkillIds = new Set(SKILL_TREE_NODES.map((n) => n.id));

      const unlockedSleighs: SleighId[] = Array.isArray(parsed.unlockedSleighs)
        ? parsed.unlockedSleighs.filter((id): id is SleighId => validSleighIds.has(id as SleighId))
        : ['classic'];
      if (!unlockedSleighs.includes('classic')) unlockedSleighs.unshift('classic');

      const equippedSleigh: SleighId =
        parsed.equippedSleigh && unlockedSleighs.includes(parsed.equippedSleigh)
          ? parsed.equippedSleigh
          : 'classic';

      const unlockedSkills = Array.isArray(parsed.unlockedSkills)
        ? (parsed.unlockedSkills.filter((id): id is SkillId => validSkillIds.has(id as SkillId)) as SkillId[])
        : [];

      const quality =
        parsed.quality === 'low' || parsed.quality === 'medium' || parsed.quality === 'high'
          ? parsed.quality
          : 'medium';

      const todayKey = getUtcPeriodKey();
      const rawDaily = parsed.dailyProgress;
      const dailyProgress: DailyProgressState =
        rawDaily && rawDaily.periodKey === todayKey
          ? {
              periodKey: todayKey,
              deliveries: Math.max(0, Math.floor(Number(rawDaily.deliveries) || 0)),
              perfects: Math.max(0, Math.floor(Number(rawDaily.perfects) || 0)),
              parolDeliveries: Math.max(0, Math.floor(Number(rawDaily.parolDeliveries) || 0)),
              claimedBounties: Array.isArray(rawDaily.claimedBounties)
                ? rawDaily.claimedBounties.filter((b): b is string => typeof b === 'string')
                : []
            }
          : createEmptyDailyProgress(todayKey);

      return {
        schemaVersion: SCHEMA_VERSION,
        callsign:
          typeof parsed.callsign === 'string' && parsed.callsign.trim().length >= 2
            ? parsed.callsign.trim().slice(0, 20)
            : fallback.callsign,
        xp: typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) && parsed.xp >= 0 ? Math.floor(parsed.xp) : 0,
        level:
          typeof parsed.level === 'number' && Number.isFinite(parsed.level) && parsed.level >= 1
            ? Math.floor(parsed.level)
            : 1,
        coins:
          typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) && parsed.coins >= 0
            ? Math.floor(parsed.coins)
            : fallback.coins,
        equippedSleigh,
        unlockedSleighs,
        unlockedSkills,
        levelRecords:
          parsed.levelRecords && typeof parsed.levelRecords === 'object' ? parsed.levelRecords : {},
        dailyProgress,
        quality,
        reducedShake: Boolean(parsed.reducedShake),
        muted: Boolean(parsed.muted),
        musicVolume:
          typeof parsed.musicVolume === 'number' && Number.isFinite(parsed.musicVolume)
            ? Math.max(0, Math.min(100, Math.round(parsed.musicVolume)))
            : fallback.musicVolume,
        sfxVolume:
          typeof parsed.sfxVolume === 'number' && Number.isFinite(parsed.sfxVolume)
            ? Math.max(0, Math.min(100, Math.round(parsed.sfxVolume)))
            : fallback.sfxVolume,
        invertY: Boolean(parsed.invertY),
        steerSensitivity:
          typeof parsed.steerSensitivity === 'number' && Number.isFinite(parsed.steerSensitivity)
            ? Math.max(0.7, Math.min(1.4, Math.round(parsed.steerSensitivity * 100) / 100))
            : fallback.steerSensitivity,
        showControlsHint: parsed.showControlsHint !== undefined ? Boolean(parsed.showControlsHint) : true
      };
    } catch {
      return fallback;
    }
  }

  save(state: PlayerProfileState): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota or private browsing errors gracefully
    }
  }

  reset(): PlayerProfileState {
    const fresh = createDefaultProfile();
    this.save(fresh);
    return fresh;
  }
}
