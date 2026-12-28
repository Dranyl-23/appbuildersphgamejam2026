import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { GAME_CONFIG, getComboMultiplier } from '../app/GameConfig';
import type { SoundEngine } from '../audio/SoundEngine';
import type { EventBus, HudSnapshot, RadarBlip, RunSummary } from '../core/EventBus';
import { getMissionById, type MissionDefinition, type MissionId, type WeatherMode } from '../data/missions';
import {
  getRogueliteUpgradeById,
  pickThreeDraftChoices,
  type RogueliteUpgradeId
} from '../data/rogueliteUpgrades';
import type { KrampusAI } from '../enemies/KrampusAI';
import type { SnowflakeVillage } from '../environment/SnowflakeVillage';
import type { CameraController } from '../player/CameraController';
import type { FlightController, FlightInputState } from '../player/FlightController';
import type { SleighRig } from '../player/SleighBuilder';
import type { GameplayModifiers, ProgressionStore } from '../progression/ProgressionStore';
import type { CombatSystem, CombatTargetDescriptor, RogueliteCombatMods } from './CombatSystem';
import type { DeliverySystem } from './DeliverySystem';
import type { GiftSystem } from './GiftSystem';
import type { HazardSystem } from './HazardSystem';
import type { SetpieceSystem } from './SetpieceSystem';

/**
 * Orchestrates 360-Degree Open-Arena Filipino Christmas Flight Action + Roguelite Draft Runs!
 */
export class RunManager {
  private active = false;
  private draftPaused = false;
  private mission: MissionDefinition = getMissionById('ch1_lv1');
  private mods!: GameplayModifiers;

  private score = 0;
  private combo = 0;
  private maxCombo = 0;
  private comboTimer = 0;
  private feverMeter = 0;
  private feverTimer = 0;
  private spiritLevel = 1;
  private spiritXp = 0;
  private spiritXpNext = 90;
  private rogueliteRanks: Partial<Record<RogueliteUpgradeId, number>> = {};

  private deliveries = 0;
  private perfects = 0;
  private parolDeliveries = 0;
  private krampusBanishes = 0;
  private hearts = 3;
  private elapsedSec = 0;
  private wave = 1;
  private windX = 0;
  private activeWeather: WeatherMode = 'clear_aurora';
  private hudEmitAccum = 0;
  private dropCooldown = 0;
  private boostSfxCooldown = 0;
  private grazeCooldown = 0;
  private hitStopTimer = 0;
  private slowMoTimer = 0;

  constructor(
    private readonly events: EventBus,
    private readonly progression: ProgressionStore,
    private readonly sound: SoundEngine,
    private readonly village: SnowflakeVillage,
    private readonly sleighRig: SleighRig,
    private readonly flight: FlightController,
    private readonly camera: CameraController,
    private readonly gifts: GiftSystem,
    private readonly delivery: DeliverySystem,
    private readonly hazards: HazardSystem,
    private readonly krampus: KrampusAI,
    private readonly combat: CombatSystem,
    private readonly setpieces: SetpieceSystem
  ) {}

  get isActive(): boolean {
    return this.active;
  }

  get isDraftOpen(): boolean {
    return this.draftPaused;
  }

  get currentMissionId(): MissionId {
    return this.mission.id;
  }

  get isFeverActive(): boolean {
    return this.feverTimer > 0;
  }

  private getRogueliteCombatMods(): RogueliteCombatMods {
    const r = this.rogueliteRanks;
    const spreadLv = r.lantaka_spread ?? 0;
    return {
      spreadLevel: spreadLv,
      fireRateMult: 1 + spreadLv * 0.22,
      chainLightningLevel: r.bibingka_lightning ?? 0,
      homingMissileLevel: r.aguinaldo_missiles ?? 0,
      parolDroneLevel: r.parol_drones ?? 0,
      joseMariAuraLevel: r.jose_mari_aura ?? 0,
      fireTrailLevel: r.kalesa_inferno ?? 0
    };
  }

  private getScoreMult(): number {
    return 1 + (this.rogueliteRanks.ninong_mode ?? 0) * 0.35;
  }

  private getAgilityMult(): number {
    return 1 + (this.rogueliteRanks.kalesa_inferno ?? 0) * 0.16;
  }

  startRun(missionId: MissionId): void {
    this.mission = getMissionById(missionId);
    this.mods = this.progression.getModifiers();
    this.active = true;
    this.draftPaused = false;

    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.feverMeter = 0;
    this.feverTimer = 0;
    this.spiritLevel = 1;
    this.spiritXp = 0;
    this.spiritXpNext = 90; // Fast first Roguelite Card Draft within ~14s of action!
    this.rogueliteRanks = {};

    this.deliveries = 0;
    this.perfects = 0;
    this.parolDeliveries = 0;
    this.krampusBanishes = 0;
    this.hearts = this.mods.maxHearts;
    this.elapsedSec = 0;
    this.wave = 1;
    this.windX = 0;
    this.activeWeather = this.mission.weather;
    this.hudEmitAccum = 0;
    this.dropCooldown = 0;
    this.grazeCooldown = 0;
    this.hitStopTimer = 0;
    this.slowMoTimer = 0;

    const parolChance = Math.min(0.38, 0.18 * this.mods.parolSpawnBonus);
    this.village.resetRoute(parolChance, this.mission.frozenChimneyChance, this.mission.urgentChimneyChance);
    this.flight.reset(this.mission.baseSpeed);
    this.gifts.reset(this.mods.inventoryCapacity, Math.min(0.32, 0.16 * this.mods.parolSpawnBonus));
    this.gifts.setVisible(true);
    this.delivery.reset();
    this.delivery.setVisible(true);
    this.hazards.reset(this.mission.skyMineDensity);
    this.hazards.setVisible(true);
    this.combat.reset(this.mission.batIntensity);
    this.combat.setVisible(true);
    this.setpieces.reset(this.mission.lightningIntensity);
    this.setpieces.setVisible(true);
    this.krampus.reset(
      this.mission.krampusEnabled,
      this.mission.krampusFirstAtSec,
      this.mission.krampusIntervalSec,
      this.mission.krampusMaxHp
    );

    this.sleighRig.setSkin(this.mods.sleigh);
    this.sleighRig.setParolDronesActive(0);
    this.sleighRig.setInventoryPreview(this.gifts.getInventory());
    this.camera.setMode('FLIGHT_FOLLOW', this.flight.position, this.flight.heading);
    this.sound.setMusicIntensity(this.mission.weather === 'krampus_storm' ? 'krampus' : 'action');

    this.events.emit('feedback:toast', {
      text: `${this.mission.title} · 360° Barrio Arena`,
      subtext: 'Steer freely 360° · Click/F: Blast · Space: Drop · Collect XP Stars for Upgrade Drafts!',
      tone: 'ice'
    });

    this.emitHud();
  }

  stopRun(): void {
    this.active = false;
    this.draftPaused = false;
    this.gifts.setVisible(false);
    this.hazards.setVisible(false);
    this.delivery.setVisible(false);
    this.delivery.reset();
    this.combat.setVisible(false);
    this.combat.reset(0);
    this.setpieces.setVisible(false);
    this.setpieces.reset(0);
    this.sleighRig.setParolDronesActive(0);
    this.krampus.reset(false, 999, 999);
    this.sound.setMusicIntensity('calm');
  }

  private gainSpiritXp(amount: number): void {
    if (!this.active || this.draftPaused) return;
    this.spiritXp += amount;
    if (this.spiritXp >= this.spiritXpNext) {
      this.spiritXp -= this.spiritXpNext;
      this.spiritLevel++;
      this.spiritXpNext = Math.round(90 + (this.spiritLevel - 1) * 65);
      const choices = pickThreeDraftChoices(this.rogueliteRanks);
      if (choices.length > 0) {
        this.draftPaused = true;
        this.sound.playFeverStart();
        this.events.emit('draft:offer', {
          spiritLevel: this.spiritLevel,
          choices,
          ranks: { ...this.rogueliteRanks }
        });
      }
    }
  }

  applyRogueliteUpgrade(id: RogueliteUpgradeId): void {
    const card = getRogueliteUpgradeById(id);
    const nextRank = Math.min(card.maxRank, (this.rogueliteRanks[id] ?? 0) + 1);
    this.rogueliteRanks[id] = nextRank;
    this.draftPaused = false;

    if (id === 'parol_drones') {
      this.sleighRig.setParolDronesActive(nextRank);
    } else if (id === 'ninong_mode') {
      this.gifts.addGift('golden_parol');
      this.gifts.addGift('golden_parol');
      this.sleighRig.setInventoryPreview(this.gifts.getInventory());
    } else if (id === 'simbang_supernova') {
      this.hearts = Math.min(this.mods.maxHearts + 1, this.hearts + 1);
      this.flight.restoreShieldCharge(1.0);
    }

    this.flight.triggerInvuln(1.2);
    this.sound.playGiftPickup(true);
    this.camera.addFovPunch(0.06);
    this.events.emit('feedback:toast', {
      text: `${card.name.toUpperCase()} LV.${nextRank}!`,
      subtext: card.flavor,
      tone: 'gold'
    });
    this.emitHud();
  }

  private addFever(amount: number): void {
    if (this.feverTimer > 0) {
      this.feverTimer = Math.min(GAME_CONFIG.combat.feverDurationSec, this.feverTimer + amount * 0.025);
      return;
    }
    this.feverMeter = Math.min(GAME_CONFIG.combat.feverTriggerThreshold, this.feverMeter + amount);
    if (this.feverMeter >= GAME_CONFIG.combat.feverTriggerThreshold) {
      this.igniteFeverOverdrive();
    }
  }

  private igniteFeverOverdrive(): void {
    this.feverMeter = 0;
    this.feverTimer = GAME_CONFIG.combat.feverDurationSec;
    this.flight.restoreBoost(0.65);
    this.camera.addFovPunch(0.085);
    this.camera.addShake(0.35, 0.2);
    this.sound.playFeverStart();
    this.events.emit('feedback:toast', {
      text: '✦ NOCHE BUENA FEVER OVERDRIVE! ✦',
      subtext: 'Super Star Blaster · Homing Gifts · 2x Score!',
      tone: 'gold'
    });
  }

  private refreshCombo(increment: boolean): void {
    if (increment) {
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
    }
    if (this.combo > 0) {
      this.comboTimer = GAME_CONFIG.combat.comboDecaySec;
    }
  }

  private registerGraze(label: string, bonusPoints: number = GAME_CONFIG.delivery.scores.graze): void {
    if (this.grazeCooldown > 0) return;
    this.grazeCooldown = GAME_CONFIG.combat.grazeCooldown;
    const pts = Math.round(bonusPoints * getComboMultiplier(this.combo) * this.getScoreMult() * (this.isFeverActive ? 2 : 1));
    this.score += pts;
    this.refreshCombo(true);
    this.addFever(16);
    this.gainSpiritXp(18);
    this.flight.restoreBoost(0.22);
    this.slowMoTimer = 0.14;
    this.camera.addFovPunch(0.045);
    this.sound.playGraze();
    this.events.emit('feedback:toast', {
      text: `${label} +${pts}`,
      subtext: '+Boost, Spirit XP & Fever!',
      tone: 'ice'
    });
  }

  triggerBarrelRoll(dirHint: number): void {
    if (!this.active || this.draftPaused) return;
    const dir = dirHint !== 0 ? dirHint : 1;
    if (!this.flight.tryBarrelRoll(dir)) return;
    this.sound.playBarrelRoll();
    this.camera.addFovPunch(0.05);
  }

  triggerDropGift(): void {
    if (!this.active || this.draftPaused || this.dropCooldown > 0) return;
    const gift = this.gifts.consumeSelectedGift();
    if (!gift) {
      this.events.emit('feedback:toast', {
        text: 'Gift Rack Empty!',
        subtext: 'Fly through a glowing Gift Balloon to restock!',
        tone: 'crimson'
      });
      this.sound.playWrongOrMiss();
      return;
    }
    this.dropCooldown = 0.22;
    this.delivery.dropGift(
      gift,
      this.flight.position,
      this.flight.velocity,
      this.flight.isLowAltitudeDare,
      this.isFeverActive || (this.rogueliteRanks.simbang_supernova ?? 0) > 0
    );
    this.sleighRig.triggerThrowAnim();
    this.sleighRig.setInventoryPreview(this.gifts.getInventory());
    this.sound.playDropGift();
  }

  triggerShieldPulse(): void {
    if (!this.active || this.draftPaused) return;
    if (!this.flight.tryActivateShield(this.mods)) return;

    const novaRank = this.rogueliteRanks.simbang_supernova ?? 0;
    this.sleighRig.triggerFrostNovaWave();
    this.sound.playShieldPulse();
    const pulseRadius = (30 + novaRank * 14) * this.mods.shieldRadiusMult;

    const clearedMines = this.hazards.clearMinesInRadius(this.flight.position, pulseRadius * 0.85);
    const clearedBats = this.combat.clearBatsInRadius(this.flight.position, pulseRadius * 0.95);
    const shatteredIce = novaRank > 0 ? this.village.shatterAllFrozenInRadius(this.flight.position, pulseRadius * 1.4) : 0;
    const clearedTotal = clearedMines + clearedBats + shatteredIce;
    if (clearedTotal > 0) {
      const bonus = Math.round((clearedMines * 150 + clearedBats * 200 + shatteredIce * 120) * this.getScoreMult());
      this.score += bonus;
      this.addFever(clearedTotal * 8);
      this.gainSpiritXp(clearedTotal * 12);
      this.events.emit('feedback:toast', {
        text: novaRank > 0 ? `PAROL SUPERNOVA CLEARED ${clearedTotal}!` : `Frost Nova Cleared ${clearedTotal}!`,
        subtext: `+${bonus}`,
        tone: 'ice'
      });
    }

    if (this.krampus.tryBanish(this.flight.position, pulseRadius)) {
      this.krampusBanishes++;
      const pts = Math.round(GAME_CONFIG.delivery.scores.krampusBanish * this.getScoreMult() * (this.isFeverActive ? 2 : 1));
      this.score += pts;
      this.refreshCombo(true);
      this.addFever(38);
      this.gainSpiritXp(75);
      this.hitStopTimer = 0.065;
      this.camera.addFovPunch(-0.1);
      this.camera.addShake(1.35, 0.42);
      this.combat.spawnExplosion(this.krampus.worldPosition, new Color3(1.0, 0.86, 0.28), 8.5);
      this.sound.playKrampusBanished();
      this.sound.setMusicIntensity('action');
      this.events.emit('feedback:toast', {
        text: 'KRAMPUS BANISHED!',
        subtext: `+${pts.toLocaleString()} Boss Finisher!`,
        tone: 'gold'
      });
    } else {
      const shock = this.krampus.applyShieldShockwave(this.flight.position, pulseRadius, (origin, kPos) => {
        this.combat.spawnReflectedMeteor(origin, kPos, 40);
      });
      if (shock.parriedCount > 0) {
        const parryPts = Math.round(shock.parriedCount * GAME_CONFIG.delivery.scores.parryReflect * this.getScoreMult());
        this.score += parryPts;
        this.addFever(22);
        this.gainSpiritXp(30);
        this.sound.playParryReflect();
        this.events.emit('feedback:toast', {
          text: `SHIELD PARRY x${shock.parriedCount}!`,
          subtext: `+${parryPts} Reflected at Krampus!`,
          tone: 'gold'
        });
      }
      if (shock.staggeredNow) {
        this.events.emit('feedback:toast', {
          text: 'KRAMPUS STAGGERED!',
          subtext: 'Fire Snow Shield [E] to Banish Finish!',
          tone: 'gold'
        });
      }
    }
  }

  selectGiftSlot(index: number): void {
    if (!this.active || this.draftPaused) return;
    this.gifts.selectSlotManual(index);
    this.emitHud();
  }

  cycleGiftSlot(): void {
    if (!this.active || this.draftPaused) return;
    this.gifts.cycleSlot();
    this.emitHud();
  }

  cycleGiftSlotPrev(): void {
    if (!this.active || this.draftPaused) return;
    this.gifts.cycleSlotPrev();
    this.emitHud();
  }

  private handleDamage(sourceLabel: string): void {
    if (this.flight.invulnTimer > 0) return;

    if (this.flight.isEvading) {
      this.registerGraze('BARREL ROLL EVADE!', 300);
      return;
    }

    if (this.flight.shieldActiveTimer > 0) {
      this.flight.shieldActiveTimer = 0;
      this.flight.triggerInvuln(1.2);
      this.sound.playShieldPulse();
      this.events.emit('feedback:toast', {
        text: 'Snow Shield Blocked Hit!',
        subtext: sourceLabel,
        tone: 'ice'
      });
      return;
    }

    this.hearts = Math.max(0, this.hearts - 1);
    this.combo = 0;
    this.comboTimer = 0;
    this.flight.triggerInvuln(1.65);
    this.camera.addShake(1.25, 0.34);
    this.sound.playHitDamage();

    this.events.emit('feedback:toast', {
      text: sourceLabel,
      subtext: this.hearts > 0 ? `${this.hearts} Heart${this.hearts > 1 ? 's' : ''} left!` : 'Sleigh Grounded!',
      tone: 'crimson'
    });

    if (this.hearts <= 0) {
      this.finishRun(false);
    }
  }

  private finishRun(victory: boolean): void {
    if (!this.active) return;
    this.active = false;
    this.draftPaused = false;
    this.gifts.setVisible(false);
    this.hazards.setVisible(false);
    this.delivery.setVisible(false);
    this.combat.setVisible(false);
    this.setpieces.setVisible(false);
    this.sleighRig.setParolDronesActive(0);
    this.sound.setMusicIntensity('calm');

    const reward = this.progression.recordRunResult({
      missionId: this.mission.id,
      victory,
      score: this.score,
      deliveries: this.deliveries,
      perfects: this.perfects,
      parolDeliveries: this.parolDeliveries,
      krampusBanishes: this.krampusBanishes
    });

    const summary: RunSummary = {
      missionId: this.mission.id,
      victory,
      score: this.score,
      deliveries: this.deliveries,
      perfects: this.perfects,
      parolDeliveries: this.parolDeliveries,
      maxCombo: this.maxCombo,
      krampusBanishes: this.krampusBanishes,
      durationSec: Math.max(1, Math.round(this.elapsedSec)),
      starsEarned: reward.starsEarned,
      coinsEarned: reward.coinsEarned,
      xpEarned: reward.xpEarned,
      leveledUp: reward.leveledUp,
      newLevel: reward.newLevel,
      isNewBest: reward.isNewBest
    };

    this.events.emit('progression:changed', undefined);
    this.events.emit('run:finished', summary);
  }

  update(rawDt: number, totalTime: number, input: FlightInputState): void {
    if (!this.active || this.draftPaused) return;

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
      this.camera.update(rawDt, totalTime, this.flight.position, this.flight.bankAngle, this.flight.boostActive, this.flight.heading);
      return;
    }

    let dt = rawDt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
      dt = rawDt * 0.56;
    }

    this.elapsedSec += dt;
    if (this.dropCooldown > 0) this.dropCooldown = Math.max(0, this.dropCooldown - dt);
    if (this.boostSfxCooldown > 0) this.boostSfxCooldown = Math.max(0, this.boostSfxCooldown - dt);
    if (this.grazeCooldown > 0) this.grazeCooldown = Math.max(0, this.grazeCooldown - dt);

    if (this.feverTimer > 0) {
      this.feverTimer = Math.max(0, this.feverTimer - dt);
    }

    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.comboTimer = 0;
      }
    }

    if (this.mission.isEndless) {
      const nextWave = 1 + Math.floor(this.elapsedSec / 30);
      if (nextWave > this.wave) {
        this.wave = nextWave;
        this.events.emit('feedback:toast', {
          text: `WAVE ${this.wave} — SIMBANG GABI SIEGE!`,
          subtext: 'Fiercer Bat Squads · Stronger Krampus Boss!',
          tone: 'crimson'
        });
      }
      const ramp = Math.min(1, this.elapsedSec / 150);
      this.flight.setBaseForwardSpeed(this.mission.baseSpeed + ramp * 11);
      this.hazards.setDensity(0.5 + ramp * 0.35);
      this.combat.setBatIntensity(0.62 + ramp * 0.36);
      this.setpieces.setLightningIntensity(0.42 + ramp * 0.52);
      this.krampus.scaleMaxHp(170 + (this.wave - 1) * 40);
      this.activeWeather = Math.floor(this.elapsedSec / 30) % 2 === 1 ? 'blizzard' : 'clear_aurora';
    }

    const windWave = Math.sin(this.elapsedSec * 0.32) * 0.65 + Math.sin(this.elapsedSec * 0.78) * 0.35;
    this.windX = windWave * this.mission.maxWindStrength * (this.activeWeather === 'blizzard' ? 1.15 : 0.72);

    const rogueliteMods = this.getRogueliteCombatMods();

    // Update True 360° Free-Roam Flight
    const wasBoosting = this.flight.boostActive;
    this.flight.update(dt, input, this.windX, this.mods, this.isFeverActive, this.getAgilityMult());
    if (this.flight.boostActive && !wasBoosting && this.boostSfxCooldown <= 0) {
      this.sound.playBoost();
      this.boostSfxCooldown = 0.7;
    }

    if (input.fireHeld) {
      if (this.combat.tryFireBlaster(this.flight.position, this.flight.velocity, this.flight.heading, this.isFeverActive, rogueliteMods)) {
        this.sound.playBlasterShot(this.isFeverActive);
      }
    }

    this.sleighRig.root.position.copyFrom(this.flight.position);
    this.sleighRig.updateAnimation(dt, totalTime, {
      heading: this.flight.heading,
      bankAngle: this.flight.bankAngle,
      barrelRollAngle: this.flight.barrelRollAngle,
      pitchAngle: this.flight.pitchAngle,
      boosting: this.flight.boostActive,
      shieldActive: this.flight.shieldActiveTimer > 0,
      feverActive: this.isFeverActive,
      krampusAlert: this.krampus.getIntensity() > 0.2,
      invulnFlash: this.flight.invulnTimer > 0
    });

    this.camera.update(
      dt,
      totalTime,
      this.flight.position,
      this.flight.bankAngle,
      this.flight.boostActive || this.isFeverActive,
      this.flight.heading
    );

    this.village.setWeatherVisuals(this.activeWeather, this.windX, this.krampus.getIntensity());
    this.village.update(dt, totalTime, this.flight.position, this.mods.haloLockBonus);

    this.gifts.update(dt, totalTime, this.flight.position, this.mods.pickupRadiusMult, (kind, added) => {
      this.sound.playGiftPickup(kind === 'golden_parol');
      this.sleighRig.setInventoryPreview(this.gifts.getInventory());
      if (kind === 'golden_parol') {
        this.flight.restoreShieldCharge(0.35);
        this.addFever(16);
        this.gainSpiritXp(18);
        this.events.emit('feedback:toast', {
          text: '✦ GOLDEN PAROL PICKED UP!',
          subtext: 'Wildcard 2x Gift + Shield & Spirit XP!',
          tone: 'gold'
        });
      } else if (added) {
        this.score += 30;
      }
    });

    this.setpieces.update(
      dt,
      totalTime,
      this.flight.position,
      this.flight.velocity,
      this.flight.heading,
      this.hearts < this.mods.maxHearts,
      {
        onRingPassed: (chain, pos) => {
          const ringPts = Math.round(
            (GAME_CONFIG.delivery.scores.auroraRing + (chain - 1) * 150) * this.getScoreMult() * (this.isFeverActive ? 2 : 1)
          );
          this.score += ringPts;
          this.refreshCombo(true);
          this.flight.restoreBoost(0.4);
          this.addFever(chain === 3 ? 28 : 14);
          this.gainSpiritXp(chain === 3 ? 34 : 18);
          this.combat.spawnExplosion(pos, new Color3(0.32, 0.96, 0.88), 5.0);
          this.camera.addFovPunch(0.05);
          this.sound.playAuroraRing(chain);
          this.events.emit('feedback:toast', {
            text: chain === 3 ? `AURORA SLALOM PERFECT! +${ringPts}` : `AURORA RING x${chain}! +${ringPts}`,
            subtext: '+Boost, Spirit XP & Combo!',
            tone: chain === 3 ? 'gold' : 'ice'
          });
        },
        onLightningStrike: () => {
          this.sound.playLightningStrike();
          this.camera.addShake(0.35, 0.14);
        },
        onLightningHitPlayer: () => this.handleDamage('Struck by Blizzard Lightning!'),
        onLightningGrazed: () => this.registerGraze('LIGHTNING GRAZE!', 320),
        onPowerUpCollected: (kind) => {
          if (kind === 'fever_star') {
            this.igniteFeverOverdrive();
          } else if (this.hearts < this.mods.maxHearts) {
            this.hearts++;
            this.sound.playGiftPickup(true);
            this.events.emit('feedback:toast', {
              text: 'SLEIGH REPAIRED! +1 HEART',
              subtext: `${this.hearts} / ${this.mods.maxHearts} Integrity`,
              tone: 'emerald'
            });
          } else {
            this.score += Math.round(650 * this.getScoreMult());
            this.addFever(25);
            this.gainSpiritXp(30);
            this.sound.playGiftPickup(true);
            this.events.emit('feedback:toast', {
              text: 'FULL INTEGRITY BONUS +650',
              subtext: '+Fever & Spirit XP!',
              tone: 'gold'
            });
          }
        },
        onTrainArrive: () => {
          this.events.emit('feedback:toast', {
            text: 'NOCHE BUENA JEEPNEY READY!',
            subtext: 'Drop ANY gift on the circling Philippine Jeepney (+1,200)!',
            tone: 'gold'
          });
        }
      }
    );

    const expressPos = this.setpieces.isExpressTargetAvailable() ? this.setpieces.trainTargetWorldPos : null;
    const haloBonus = this.mods.haloLockBonus * (1 + (this.rogueliteRanks.simbang_supernova ?? 0) * 0.14);

    this.delivery.updatePreview(
      this.flight.position,
      this.flight.velocity,
      this.windX,
      this.mods.windDeflectMult,
      haloBonus,
      this.village.getActiveHouses(),
      expressPos,
      totalTime
    );

    this.delivery.updateProjectiles(
      dt,
      this.windX,
      this.mods.windDeflectMult,
      this.village.getActiveHouses(),
      expressPos,
      this.combo,
      this.mods.parolScoreBonus,
      this.mods.auroraSurgeEnabled,
      this.isFeverActive,
      (outcome) => {
        if (outcome.grade === 'blocked_ice') {
          this.sound.playWrongOrMiss();
          this.events.emit('feedback:toast', {
            text: 'CHIMNEY FROZEN SOLID!',
            subtext: 'Blast the purple ice with Click / F before dropping!',
            tone: 'crimson'
          });
          return;
        }
        if (outcome.grade === 'perfect' || outcome.grade === 'good' || outcome.grade === 'near_miss') {
          this.deliveries++;
          if (outcome.grade === 'perfect') this.perfects++;
          if (outcome.isParolBonus) {
            this.parolDeliveries++;
            this.flight.restoreShieldCharge(0.25);
          }
          if (outcome.isExpressHit) {
            this.setpieces.markExpressDelivered();
            this.addFever(32);
            this.gainSpiritXp(42);
          } else {
            this.addFever(outcome.grade === 'perfect' ? 20 : 12);
            this.gainSpiritXp(outcome.grade === 'perfect' ? 32 : 22);
          }
          const finalPts = Math.round(outcome.pointsDelta * this.getScoreMult());
          this.combo = outcome.comboAfter;
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.comboTimer = GAME_CONFIG.combat.comboDecaySec;
          this.score += finalPts;
          if (outcome.house) this.village.markHouseDelivered(outcome.house);

          if (this.mods.auroraSurgeEnabled && getComboMultiplier(this.combo) >= 3.0) {
            this.flight.restoreShieldCharge(0.2);
          }

          this.sound.playDeliverySuccess(this.combo, outcome.grade === 'perfect', outcome.isParolBonus);
          if (outcome.isExpressHit || outcome.isParolBonus) {
            this.camera.addFovPunch(0.08);
            this.camera.addShake(0.42, 0.18);
          } else if (outcome.grade === 'perfect') {
            this.camera.addFovPunch(0.042);
          }

          const mult = getComboMultiplier(this.combo);
          const tags: string[] = [];
          if (outcome.isLowPassDare) tags.push('LOW-PASS 1.5x');
          if (outcome.isUrgentSave) tags.push('GISING NA! +400');
          if (this.isFeverActive) tags.push('FEVER 2x');
          if (mult > 1) tags.push(`${this.combo} Streak (${mult}x)`);

          const title = outcome.isExpressHit
            ? 'NOCHE BUENA JEEPNEY BULLSEYE!'
            : outcome.isParolBonus
              ? `SAN FERNANDO PAROL ${outcome.grade.toUpperCase()}!`
              : outcome.grade === 'perfect'
                ? 'PERFECT CHIMNEY DROP!'
                : outcome.grade === 'good'
                  ? 'GOOD DELIVERY!'
                  : 'NEAR MISS!';
          this.events.emit('feedback:toast', {
            text: `${title} +${finalPts.toLocaleString()}`,
            subtext: tags.length > 0 ? tags.join(' · ') : undefined,
            tone: outcome.isExpressHit || outcome.isParolBonus || outcome.grade === 'perfect' ? 'gold' : 'emerald'
          });
        } else if (outcome.grade === 'wrong') {
          this.combo = 0;
          this.comboTimer = 0;
          this.score = Math.max(0, this.score + outcome.pointsDelta);
          this.sound.playWrongOrMiss();
          this.events.emit('feedback:toast', {
            text: 'Wrong Gift Color!',
            subtext: `${outcome.pointsDelta} · Switch with Q / Scroll / 1–8!`,
            tone: 'crimson'
          });
        } else {
          this.combo = 0;
          this.comboTimer = 0;
          this.sound.playWrongOrMiss();
        }
      }
    );

    const combatTargets: CombatTargetDescriptor[] = this.hazards.getCombatTargets((pos) => {
      const pts = Math.round(GAME_CONFIG.delivery.scores.mineBlast * this.getScoreMult() * (this.isFeverActive ? 2 : 1));
      this.score += pts;
      this.refreshCombo(true);
      this.addFever(12);
      this.combat.spawnExplosion(pos, new Color3(1.0, 0.36, 0.16), 4.6);
      this.combat.spawnXpStar(pos, 20);
      this.sound.playBossHit();
      this.events.emit('feedback:toast', { text: `SKY-MINE BLASTED! +${pts}`, tone: 'gold' });
    });

    for (const h of this.village.getActiveHouses()) {
      if (h.delivered || !h.isFrozen) continue;
      combatTargets.push({
        id: `ice_${h.id}`,
        label: 'FROZEN CHIMNEY',
        position: h.chimneyWorldPos,
        radius: 3.3,
        kind: 'frozen_chimney',
        onHit: () => {
          this.village.shatterHouseIce(h);
          const pts = Math.round(GAME_CONFIG.delivery.scores.iceShatter * this.getScoreMult());
          this.score += pts;
          this.addFever(10);
          this.combat.spawnExplosion(h.chimneyWorldPos, new Color3(0.75, 0.4, 1.0), 4.5);
          this.combat.spawnXpStar(h.chimneyWorldPos, 18);
          this.sound.playIceShatter();
          this.events.emit('feedback:toast', {
            text: `CHIMNEY ICE SHATTERED! +${pts}`,
            subtext: 'Chimney clear — drop gift now!',
            tone: 'ice'
          });
        }
      });
    }

    if (this.krampus.isCombatTargetable()) {
      combatTargets.push({
        id: 'boss_krampus',
        label: this.krampus.phase === 'staggered' ? 'KRAMPUS [PRESS E!]' : 'KRAMPUS DEMON LORD',
        position: this.krampus.worldPosition,
        radius: 4.8,
        kind: 'krampus',
        onHit: (dmg) => {
          const res = this.krampus.damageBoss(dmg);
          this.score += Math.round(35 * this.getScoreMult());
          this.addFever(4);
          this.sound.playBossHit();
          if (res.staggeredNow) {
            this.camera.addShake(0.85, 0.28);
            this.events.emit('feedback:toast', {
              text: 'KRAMPUS HP BROKEN — STAGGERED!',
              subtext: 'Press Snow Shield [E] NOW to Banish Finish (+2,000)!',
              tone: 'gold'
            });
          }
        }
      });
    }

    this.combat.update(
      dt,
      totalTime,
      this.flight.position,
      this.flight.heading,
      this.flight.boostActive,
      this.sleighRig.getDroneWorldPositions(),
      rogueliteMods,
      combatTargets,
      {
        onBatKilled: () => {
          const pts = Math.round(
            GAME_CONFIG.delivery.scores.batKill * getComboMultiplier(this.combo) * this.getScoreMult() * (this.isFeverActive ? 2 : 1)
          );
          this.score += pts;
          this.refreshCombo(true);
          this.addFever(13);
          this.sound.playBossHit();
          this.events.emit('feedback:toast', { text: `SHADOW BAT DOWN! +${pts}`, tone: 'emerald' });
        },
        onBatHitPlayer: () => this.handleDamage('Ambushed by Shadow Bat!'),
        onBatGrazed: () => this.registerGraze('BAT GRAZE!'),
        onXpGemCollected: (val) => {
          this.sound.playGraze();
          this.gainSpiritXp(val);
        },
        onJoseAuraPulse: () => {
          this.sound.playAuroraRing(2);
        },
        onParryMeteorHitKrampus: () => {
          this.hitStopTimer = 0.04;
          this.camera.addShake(0.75, 0.24);
          this.events.emit('feedback:toast', {
            text: 'DIRECT PARRY METEOR HIT!',
            subtext: 'Massive Boss Stagger Damage!',
            tone: 'gold'
          });
        }
      }
    );

    this.hazards.update(
      dt,
      totalTime,
      this.flight.position,
      () => this.handleDamage('Hit a Skull Sky-Mine!'),
      () => this.registerGraze('MINE GRAZE!')
    );

    const evadingOrShielded = this.flight.isEvading || this.flight.shieldActiveTimer > 0;
    this.krampus.update(dt, totalTime, this.flight.position, this.flight.velocity, this.flight.heading, evadingOrShielded, {
      onForeshadow: () => {
        this.sound.playKrampusHorn();
        this.sound.setMusicIntensity('krampus');
        this.events.emit('feedback:toast', {
          text: '⚠ KRAMPUS DEMON LORD INCOMING!',
          subtext: 'Blast [Click/F] · Barrel Roll Fireballs to Parry · Finish with [E]!',
          tone: 'crimson'
        });
      },
      onChaseStart: () => this.sound.playKrampusHorn(),
      onHitPlayer: (label) => this.handleDamage(label),
      onParryFireball: (origin, krampusPos) => {
        this.combat.spawnReflectedMeteor(origin, krampusPos, 42);
        const pts = Math.round(GAME_CONFIG.delivery.scores.parryReflect * this.getScoreMult() * (this.isFeverActive ? 2 : 1));
        this.score += pts;
        this.refreshCombo(true);
        this.addFever(24);
        this.gainSpiritXp(28);
        this.slowMoTimer = 0.16;
        this.camera.addFovPunch(0.06);
        this.sound.playParryReflect();
        this.events.emit('feedback:toast', {
          text: `FIREBALL PARRIED! +${pts}`,
          subtext: 'Reflected right back at Krampus!',
          tone: 'gold'
        });
      },
      onGrazed: () => this.registerGraze('HELLFIRE GRAZE!'),
      onBeamWarning: (highBeam) => {
        this.sound.playKrampusHorn();
        this.events.emit('feedback:toast', {
          text: highBeam ? '⚠ HIGH HELLFIRE BEAM — DIVE LOW [S]!' : '⚠ LOW HELLFIRE BEAM — CLIMB HIGH [W]!',
          subtext: 'Or Barrel Roll through!',
          tone: 'crimson'
        });
      },
      onSummonBats: () => {
        this.combat.spawnBatSquadron(this.flight.position, this.flight.heading, 4);
        this.events.emit('feedback:toast', {
          text: 'PHASE 3 — KRAMPUS SUMMONS SHADOW BATS!',
          tone: 'crimson'
        });
      },
      onEscaped: () => {
        this.sound.setMusicIntensity('action');
        this.events.emit('feedback:toast', {
          text: 'Survived Krampus Assault!',
          subtext: '+450 Survival Bonus',
          tone: 'ice'
        });
        this.score += 450;
      }
    });

    if (!this.mission.isEndless) {
      if (this.deliveries >= this.mission.targetDeliveries) {
        const timeLeft = Math.max(0, Math.round(this.mission.durationSec - this.elapsedSec));
        this.score += timeLeft * 35;
        this.finishRun(true);
        return;
      }
      if (this.elapsedSec >= this.mission.durationSec) {
        this.finishRun(false);
        return;
      }
    }

    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.065) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private buildRadarBlips(): RadarBlip[] {
    const blips: RadarBlip[] = [];
    const range = 105;
    const h = this.flight.heading;
    const fwdX = Math.sin(h);
    const fwdZ = Math.cos(h);
    const rightX = Math.cos(h);
    const rightZ = -Math.sin(h);
    const sp = this.flight.position;

    const pushPoint = (pos: Vector3, kind: RadarBlip['kind']) => {
      const dx = pos.x - sp.x;
      const dz = pos.z - sp.z;
      const localRight = (dx * rightX + dz * rightZ) / range;
      const localFwd = (dx * fwdX + dz * fwdZ) / range;
      const mag = Math.hypot(localRight, localFwd);
      if (mag > 1.0) {
        blips.push({ rx: localRight / mag, ry: localFwd / mag, kind });
      } else {
        blips.push({ rx: localRight, ry: localFwd, kind });
      }
    };

    for (const house of this.village.getActiveHouses()) {
      if (house.delivered) continue;
      const kind: RadarBlip['kind'] = house.isFrozen
        ? 'house_frozen'
        : house.isParolBonus
          ? 'house_parol'
          : house.requestedGift === 'red_star'
            ? 'house_red'
            : house.requestedGift === 'green_ribbon'
              ? 'house_green'
              : 'house_blue';
      pushPoint(house.chimneyWorldPos, kind);
    }

    if (this.setpieces.isExpressTargetAvailable()) {
      pushPoint(this.setpieces.trainTargetWorldPos, 'jeepney');
    }
    for (const rPos of this.setpieces.getActiveRingPositions()) {
      pushPoint(rPos, 'ring');
    }
    for (const bPos of this.combat.getActiveBatPositions()) {
      pushPoint(bPos, 'bat');
    }
    if (this.krampus.isCombatTargetable()) {
      pushPoint(this.krampus.worldPosition, 'krampus');
    }
    return blips;
  }

  private emitHud(): void {
    const novaRank = this.rogueliteRanks.simbang_supernova ?? 0;
    const pulseRadius = (30 + novaRank * 14) * this.mods.shieldRadiusMult;
    const locked = this.delivery.lockedHouse;
    const totalUpgrades = Object.values(this.rogueliteRanks).reduce((a, b) => a + (b ?? 0), 0);

    const snapshot: HudSnapshot = {
      missionTitle: this.mission.title,
      isEndless: this.mission.isEndless,
      wave: this.wave,
      spiritLevel: this.spiritLevel,
      spiritXpRatio: Math.max(0, Math.min(1, this.spiritXp / Math.max(1, this.spiritXpNext))),
      activeUpgradesCount: totalUpgrades,
      score: this.score,
      combo: this.combo,
      comboMult: getComboMultiplier(this.combo),
      comboTimerRatio: this.combo > 0 ? Math.max(0, Math.min(1, this.comboTimer / GAME_CONFIG.combat.comboDecaySec)) : 0,
      deliveries: this.deliveries,
      targetDeliveries: this.mission.targetDeliveries,
      timeRemainingSec: this.mission.isEndless ? 0 : Math.max(0, this.mission.durationSec - this.elapsedSec),
      elapsedSec: this.elapsedSec,
      hearts: this.hearts,
      maxHearts: Math.max(this.mods.maxHearts, this.hearts),
      boostCharge: this.flight.boostCharge,
      boostActive: this.flight.boostActive,
      shieldCooldownRatio: this.flight.getShieldCooldownRatio(this.mods),
      shieldActive: this.flight.shieldActiveTimer > 0,
      barrelRollCooldownRatio: this.flight.getBarrelRollCooldownRatio(),
      barrelRollActive: this.flight.isBarrelRolling,
      feverCharge: this.isFeverActive
        ? Math.max(0, Math.min(1, this.feverTimer / GAME_CONFIG.combat.feverDurationSec))
        : Math.max(0, Math.min(1, this.feverMeter / GAME_CONFIG.combat.feverTriggerThreshold)),
      feverActive: this.isFeverActive,
      lowAltitudeDare: this.flight.isLowAltitudeDare,
      reticleLocked: this.combat.reticleLocked,
      reticleTargetLabel: this.combat.reticleTargetLabel,
      windX: this.windX,
      weatherLabel:
        this.krampus.getIntensity() > 0.2
          ? 'Krampus Fog'
          : this.activeWeather === 'blizzard'
            ? 'Blizzard'
            : 'Simbang Night',
      inventory: [...this.gifts.getInventory()],
      selectedSlot: this.gifts.getSelectedSlot(),
      lockedTargetKind: locked ? locked.requestedGift : null,
      lockedTargetIsParol: Boolean(locked?.isParolBonus),
      lockedTargetFrozen: Boolean(locked?.isFrozen),
      lockedTargetUrgent: Boolean(locked?.isUrgent),
      lockedTargetExpress: this.delivery.lockedExpress,
      krampusState: this.krampus.phase,
      krampusThreatRatio: this.krampus.getIntensity(),
      krampusHpRatio: this.krampus.hpRatio,
      krampusPhaseNum: this.krampus.bossPhaseNumber,
      krampusBeamWarning: this.krampus.isBeamWarning,
      canBanishKrampus: this.krampus.canBeBanished(this.flight.position, pulseRadius),
      radarBlips: this.buildRadarBlips()
    };
    this.events.emit('hud:update', snapshot);
  }
}
