import { GAME_CONFIG } from '../app/GameConfig';
import { getMissionById, type MissionId } from '../data/missions';
import { canUnlockSkill, getSkillById, type SkillId } from '../data/skills';
import { getSleighById, type SleighDefinition, type SleighId } from '../data/sleighs';
import type { QualityLevel } from '../core/GameState';
import type { PlayerProfileState, ProgressionRepository } from '../services/types';
import { sanitizeCallsign } from '../services/LaravelApiClient';

export interface GameplayModifiers {
  sleigh: SleighDefinition;
  maxHearts: number;
  inventoryCapacity: number;
  haloLockBonus: number;
  pickupRadiusMult: number;
  boostDurationMult: number;
  boostRechargeMult: number;
  shieldCooldownMult: number;
  shieldRadiusMult: number;
  windDeflectMult: number;
  parolSpawnBonus: number;
  parolScoreBonus: number;
  auroraSurgeEnabled: boolean;
}

export function xpRequiredForLevel(level: number): number {
  return Math.floor(150 * Math.pow(level, 1.32));
}

export function computeLevelFromXp(totalXp: number): { level: number; currentXp: number; nextLevelXp: number } {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXp));
  while (remaining >= xpRequiredForLevel(level)) {
    remaining -= xpRequiredForLevel(level);
    level++;
  }
  return {
    level,
    currentXp: remaining,
    nextLevelXp: xpRequiredForLevel(level)
  };
}

export class ProgressionStore {
  private state: PlayerProfileState;
  private listeners = new Set<() => void>();

  constructor(private readonly repo: ProgressionRepository) {
    this.state = repo.load();
    const lv = computeLevelFromXp(this.state.xp);
    this.state.level = lv.level;
  }

  get profile(): Readonly<PlayerProfileState> {
    return this.state;
  }

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private commit(): void {
    this.repo.save(this.state);
    for (const fn of this.listeners) fn();
  }

  getTotalStars(): number {
    let stars = 0;
    for (const [id, rec] of Object.entries(this.state.levelRecords)) {
      if (id !== 'endless' && rec) {
        stars += rec.bestStars;
      }
    }
    return stars;
  }

  isMissionUnlocked(missionId: MissionId): boolean {
    const mission = getMissionById(missionId);
    if (!mission.unlockRequirement) return true;
    const reqRec = this.state.levelRecords[mission.unlockRequirement];
    return Boolean(reqRec && reqRec.completions > 0);
  }

  hasSkill(skillId: SkillId): boolean {
    return this.state.unlockedSkills.includes(skillId);
  }

  unlockSkill(skillId: SkillId): boolean {
    if (!canUnlockSkill(skillId, this.state.unlockedSkills, this.state.coins)) {
      return false;
    }
    const node = getSkillById(skillId);
    this.state.coins -= node.costCoins;
    this.state.unlockedSkills = [...this.state.unlockedSkills, skillId];
    this.commit();
    return true;
  }

  canUnlockSleigh(sleighId: SleighId): boolean {
    if (this.state.unlockedSleighs.includes(sleighId)) return false;
    const sleigh = getSleighById(sleighId);
    if (sleigh.unlockStars && this.getTotalStars() >= sleigh.unlockStars) return true;
    return this.state.coins >= sleigh.costCoins;
  }

  unlockOrEquipSleigh(sleighId: SleighId): boolean {
    if (this.state.unlockedSleighs.includes(sleighId)) {
      this.state.equippedSleigh = sleighId;
      this.commit();
      return true;
    }
    const sleigh = getSleighById(sleighId);
    const freeByStars = Boolean(sleigh.unlockStars && this.getTotalStars() >= sleigh.unlockStars);
    if (!freeByStars) {
      if (this.state.coins < sleigh.costCoins) return false;
      this.state.coins -= sleigh.costCoins;
    }
    this.state.unlockedSleighs = [...this.state.unlockedSleighs, sleighId];
    this.state.equippedSleigh = sleighId;
    this.commit();
    return true;
  }

  setCallsign(name: string): void {
    this.state.callsign = sanitizeCallsign(name);
    this.commit();
  }

  setQuality(quality: QualityLevel): void {
    this.state.quality = quality;
    this.commit();
  }

  setReducedShake(reduced: boolean): void {
    this.state.reducedShake = reduced;
    this.commit();
  }

  setMuted(muted: boolean): void {
    this.state.muted = muted;
    this.commit();
  }

  recordRunResult(params: {
    missionId: MissionId;
    victory: boolean;
    score: number;
    deliveries: number;
    krampusBanishes: number;
  }): {
    starsEarned: number;
    coinsEarned: number;
    xpEarned: number;
    leveledUp: boolean;
    newLevel: number;
    isNewBest: boolean;
  } {
    const mission = getMissionById(params.missionId);
    let starsEarned = 0;
    if (params.victory || mission.isEndless) {
      const [s1, s2, s3] = mission.starThresholds;
      if (params.score >= s3) starsEarned = 3;
      else if (params.score >= s2) starsEarned = 2;
      else if (params.score >= s1 || (!mission.isEndless && params.victory)) starsEarned = 1;
    }

    const prevRecord = this.state.levelRecords[params.missionId];
    const isNewBest = !prevRecord || params.score > prevRecord.bestScore;
    const isFirstClear = !mission.isEndless && params.victory && (!prevRecord || prevRecord.completions === 0);

    const deliveryCoins = Math.floor(params.score / 55) + params.deliveries * 6 + params.krampusBanishes * 45;
    const clearBonus = params.victory ? mission.baseCoins : Math.floor(mission.baseCoins * 0.35);
    const firstClearBonus = isFirstClear ? 75 : 0;
    const coinsEarned = Math.max(20, clearBonus + deliveryCoins + firstClearBonus);

    const xpEarned = Math.max(
      25,
      Math.floor((params.victory ? mission.baseXp : mission.baseXp * 0.45) + params.score / 32 + params.krampusBanishes * 60)
    );

    const prevLevel = this.state.level;
    this.state.xp += xpEarned;
    this.state.coins += coinsEarned;
    const levelInfo = computeLevelFromXp(this.state.xp);
    this.state.level = levelInfo.level;

    this.state.levelRecords[params.missionId] = {
      bestScore: Math.max(prevRecord?.bestScore ?? 0, params.score),
      bestStars: Math.max(prevRecord?.bestStars ?? 0, starsEarned),
      completions: (prevRecord?.completions ?? 0) + (params.victory || mission.isEndless ? 1 : 0)
    };

    this.commit();

    return {
      starsEarned,
      coinsEarned,
      xpEarned,
      leveledUp: levelInfo.level > prevLevel,
      newLevel: levelInfo.level,
      isNewBest
    };
  }

  getModifiers(): GameplayModifiers {
    const sleigh = getSleighById(this.state.equippedSleigh);
    const has = (id: SkillId) => this.state.unlockedSkills.includes(id);

    const windReduction = (1 - sleigh.stats.windResist) * (has('precision_ballistics') ? 0.6 : 1.0);

    return {
      sleigh,
      maxHearts: GAME_CONFIG.flight.baseMaxHearts + (has('reinforced_runners') ? 1 : 0),
      inventoryCapacity: has('gift_magnet')
        ? GAME_CONFIG.inventory.upgradedCapacity
        : GAME_CONFIG.inventory.baseCapacity,
      haloLockBonus: has('rudolph_radar') ? 1.28 : 1.0,
      pickupRadiusMult: has('gift_magnet') ? 1.6 : 1.0,
      boostDurationMult: sleigh.stats.boostDurationMult * (has('afterburner') ? 1.35 : 1.0),
      boostRechargeMult: has('afterburner') ? 1.3 : 1.0,
      shieldCooldownMult: sleigh.stats.shieldCooldownMult * (has('snow_shield_pulse') ? 0.75 : 1.0),
      shieldRadiusMult: has('snow_shield_pulse') ? 1.4 : 1.0,
      windDeflectMult: windReduction,
      parolSpawnBonus: has('parol_blessing') ? 1.6 : 1.0,
      parolScoreBonus: sleigh.stats.parolScoreBonus,
      auroraSurgeEnabled: has('aurora_surge')
    };
  }
}
