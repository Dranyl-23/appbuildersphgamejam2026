import { describe, expect, it } from 'vitest';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

import { GAME_CONFIG, getComboMultiplier } from '../src/app/GameConfig';
import { buildFallbackDailyManifest } from '../src/data/bounties';
import { giftMatchesRequest } from '../src/data/gifts';
import { CHIMNEY_TARGET_Y, computeGiftLaunchVelocity, simulateBallisticArc, stepBallisticState } from '../src/gameplay/Ballistics';
import { computeLevelFromXp, ProgressionStore } from '../src/progression/ProgressionStore';
import { computeMaxPlausibleScore, sanitizeCallsign } from '../src/services/LaravelApiClient';
import { createDefaultProfile } from '../src/services/LocalStorageProgression';
import type { PlayerProfileState, ProgressionRepository } from '../src/services/types';

class MemoryProgressionRepo implements ProgressionRepository {
  private data: PlayerProfileState = createDefaultProfile();
  load(): PlayerProfileState {
    return structuredClone(this.data);
  }
  save(state: PlayerProfileState): void {
    this.data = structuredClone(state);
  }
  reset(): PlayerProfileState {
    this.data = createDefaultProfile();
    return this.load();
  }
}

describe('Ballistics determinism & wind deflection', () => {
  it('preview landing point matches live projectile Euler stepping under crosswind', () => {
    const start = new Vector3(0, 16.5, 10);
    const sleighVel = new Vector3(4, 0, 30);
    const launchVel = computeGiftLaunchVelocity(sleighVel);
    const windX = 8.5;
    const windMult = 0.85;

    const preview = simulateBallisticArc(start, launchVel, windX, windMult, CHIMNEY_TARGET_Y, 0.04, 60);

    // Step an actual projectile with identical stepDt until it crosses CHIMNEY_TARGET_Y
    const pos = start.clone();
    const vel = launchVel.clone();
    for (let i = 0; i < 60; i++) {
      const prev = pos.clone();
      stepBallisticState(pos, vel, windX, windMult, 0.04);
      if (pos.y <= CHIMNEY_TARGET_Y && vel.y < 0) {
        const frac = (prev.y - CHIMNEY_TARGET_Y) / (prev.y - pos.y);
        const landing = Vector3.Lerp(prev, pos, frac);
        expect(Math.abs(landing.x - preview.landingPoint.x)).toBeLessThan(0.01);
        expect(Math.abs(landing.z - preview.landingPoint.z)).toBeLessThan(0.01);
        expect(landing.x).toBeGreaterThan(start.x); // positive crosswind pushed it right
        return;
      }
    }
    throw new Error('Projectile never crossed chimney target height');
  });
});

describe('Gift matching & Golden Parol wildcard rules', () => {
  it('matches identical regular gifts and rejects mismatched regular gifts', () => {
    expect(giftMatchesRequest('red_star', 'red_star')).toBe(true);
    expect(giftMatchesRequest('red_star', 'blue_snowflake')).toBe(false);
  });

  it('allows Golden Parol wildcard to match any chimney and any gift on a Parol house', () => {
    expect(giftMatchesRequest('golden_parol', 'green_ribbon')).toBe(true);
    expect(giftMatchesRequest('blue_snowflake', 'golden_parol')).toBe(true);
  });

  it('scales combo multipliers monotonically', () => {
    expect(getComboMultiplier(0)).toBe(1.0);
    expect(getComboMultiplier(2)).toBe(1.5);
    expect(getComboMultiplier(4)).toBe(2.0);
    expect(getComboMultiplier(7)).toBe(3.0);
    expect(getComboMultiplier(12)).toBe(4.0);
    expect(getComboMultiplier(16)).toBe(5.0);
  });
});

describe('ProgressionStore, Christmas Skill Tree & Parol Star Sleigh', () => {
  it('unlocks root skill ornament, enforces prerequisites, and applies gameplay modifiers', () => {
    const store = new ProgressionStore(new MemoryProgressionRepo());
    // Cannot unlock child before root
    expect(store.unlockSkill('gift_magnet')).toBe(false);
    // Starting profile has 90 coins, enough for rudolph_radar (80)
    expect(store.unlockSkill('rudolph_radar')).toBe(true);
    expect(store.profile.coins).toBe(10);
    expect(store.getModifiers().haloLockBonus).toBeGreaterThan(1.0);
  });

  it('awards stars, coins, XP, unlocks Level 2 after Level 1 clear, and unlocks Parol Sleigh at 6 stars', () => {
    const store = new ProgressionStore(new MemoryProgressionRepo());
    expect(store.isMissionUnlocked('ch1_lv2')).toBe(false);

    const r1 = store.recordRunResult({
      missionId: 'ch1_lv1',
      victory: true,
      score: 13000,
      deliveries: 10,
      krampusBanishes: 1
    });
    expect(r1.starsEarned).toBe(3);
    expect(store.isMissionUnlocked('ch1_lv2')).toBe(true);

    const r2 = store.recordRunResult({
      missionId: 'ch1_lv2',
      victory: true,
      score: 19000,
      deliveries: 13,
      krampusBanishes: 1
    });
    expect(r2.starsEarned).toBe(3);
    expect(store.getTotalStars()).toBe(6);

    // 6 stars unlocks Parol Star Sleigh for free!
    const coinsBefore = store.profile.coins;
    expect(store.unlockOrEquipSleigh('parol_star')).toBe(true);
    expect(store.profile.coins).toBe(coinsBefore);
    expect(store.profile.equippedSleigh).toBe('parol_star');
    expect(store.getModifiers().parolScoreBonus).toBeGreaterThan(0);
  });

  it('computes Santa levels cleanly from XP', () => {
    expect(computeLevelFromXp(0).level).toBe(1);
    expect(computeLevelFromXp(1000).level).toBeGreaterThan(2);
  });
});

describe('Laravel API client helpers', () => {
  it('sanitizes callsigns safely', () => {
    expect(sanitizeCallsign('  Santa_PH!@#  ')).toBe('Santa_PH');
    expect(sanitizeCallsign('!')).toBe('SantaPH');
  });

  it('computes plausible score bounds matching Laravel server validation', () => {
    const cap = computeMaxPlausibleScore({
      callsign: 'SantaPH',
      mode: 'endless',
      score: 8000,
      durationSec: 90,
      deliveries: 12,
      perfects: 8,
      maxCombo: 6,
      krampusBanishes: 1,
      sleighId: 'classic',
      clientVersion: '1.0.0-jam2026'
    });
    expect(cap).toBeGreaterThanOrEqual(8000);
    expect(GAME_CONFIG.clientVersion.length).toBeGreaterThan(0);
  });
});

describe('Daily Challenge manifest, Tonight Bounties & Cloud hydration', () => {
  it('generates deterministic UTC Daily Challenge manifest for the same date', () => {
    const a = buildFallbackDailyManifest(new Date('2026-12-28T03:00:00Z'));
    const b = buildFallbackDailyManifest(new Date('2026-12-28T21:55:00Z'));
    expect(a.period_key).toBe('2026-12-28');
    expect(a.daily_challenge.seed).toBe(b.daily_challenge.seed);
    expect(a.daily_challenge.title).toBe(b.daily_challenge.title);
    expect(a.bounties.length).toBe(3);
  });

  it('tracks bounty progress across runs and prevents duplicate claims', () => {
    const store = new ProgressionStore(new MemoryProgressionRepo());
    const manifest = buildFallbackDailyManifest();
    const courierBounty = manifest.bounties.find((b) => b.id === 'deliver_8')!;

    expect(store.claimBounty(courierBounty)).toBe(false);

    store.recordRunResult({
      missionId: 'ch1_lv1',
      victory: true,
      score: 4200,
      deliveries: 9,
      perfects: 5,
      parolDeliveries: 2,
      krampusBanishes: 0
    });

    const coinsBefore = store.profile.coins;
    expect(store.claimBounty(courierBounty)).toBe(true);
    expect(store.profile.coins).toBe(coinsBefore + courierBounty.coins);
    // Duplicate claim rejected!
    expect(store.claimBounty(courierBounty)).toBe(false);
  });

  it('hydrates cloud snapshot cleanly from Laravel Sanctum payload', () => {
    const store = new ProgressionStore(new MemoryProgressionRepo());
    store.applyCloudSnapshot(
      {
        callsign: 'CloudSanta',
        xp: 750,
        level: 3,
        coins: 540,
        equipped_sleigh: 'aurora',
        unlocked_sleighs: ['classic', 'aurora'],
        unlocked_skills: ['rudolph_radar', 'afterburner'],
        level_records: { ch1_lv1: { bestScore: 6200, bestStars: 3, completions: 2 } }
      },
      ['deliver_8']
    );

    expect(store.profile.callsign).toBe('CloudSanta');
    expect(store.profile.coins).toBe(540);
    expect(store.profile.equippedSleigh).toBe('aurora');
    expect(store.isBountyClaimed('deliver_8')).toBe(true);
  });
});
