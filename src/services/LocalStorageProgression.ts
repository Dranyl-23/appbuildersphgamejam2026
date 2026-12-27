import type { PlayerProfileState, ProgressionRepository } from './types';
import { SLEIGHS, type SleighId } from '../data/sleighs';
import { SKILL_TREE_NODES, type SkillId } from '../data/skills';

const STORAGE_KEY = 'sdn3d_profile_v1';
const SCHEMA_VERSION = 1;

export function createDefaultProfile(): PlayerProfileState {
  return {
    schemaVersion: SCHEMA_VERSION,
    callsign: 'SantaPH',
    xp: 0,
    level: 1,
    coins: 90, // Enough to test lighting the first Christmas Skill Tree ornament after 1 run or right away!
    equippedSleigh: 'classic',
    unlockedSleighs: ['classic'],
    unlockedSkills: [],
    levelRecords: {},
    quality: 'medium',
    reducedShake: false,
    muted: false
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
        quality,
        reducedShake: Boolean(parsed.reducedShake),
        muted: Boolean(parsed.muted)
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
