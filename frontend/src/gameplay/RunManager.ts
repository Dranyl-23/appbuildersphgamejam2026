import { Color3 } from '@babylonjs/core/Maths/math.color';
import { GAME_CONFIG, getComboMultiplier } from '../app/GameConfig';
import type { SoundEngine } from '../audio/SoundEngine';
import type { EventBus, HudSnapshot, RunSummary } from '../core/EventBus';
import { getMissionById, type MissionDefinition, type MissionId, type WeatherMode } from '../data/missions';
import type { KrampusAI } from '../enemies/KrampusAI';
import type { SnowflakeVillage } from '../environment/SnowflakeVillage';
import type { CameraController } from '../player/CameraController';
import type { FlightController, FlightInputState } from '../player/FlightController';
import type { SleighRig } from '../player/SleighBuilder';
import type { GameplayModifiers, ProgressionStore } from '../progression/ProgressionStore';
import type { CombatSystem, CombatTargetDescriptor } from './CombatSystem';
import type { DeliverySystem } from './DeliverySystem';
import type { GiftSystem } from './GiftSystem';
import type { HazardSystem } from './HazardSystem';
import type { SetpieceSystem } from './SetpieceSystem';

/**
 * Orchestrates high-intensity Star Fox-style Santa Flight Action runs:
 * - Active Peppermint Star Blaster combat against Shadow Bats, Sky-Mines, Frozen Chimneys & 3-Phase Krampus
 * - 360° Barrel Roll Evade + Fireball Parry Reflections + Near-Miss Graze with slow-mo spark
 * - Manual Gift Matching + Low-Altitude Daredevil drops + Combo Decay Urgency + Fever Overdrive Mode
 * - 3D Aurora Boost Ring slaloms, Blizzard Lightning Pillars, Power-Ups, and the Moving Polar Express Train!
 */
export class RunManager {
  private active = false;
  private mission: MissionDefinition = getMissionById('ch1_lv1');
  private mods!: GameplayModifiers;

  private score = 0;
  private combo = 0;
  private maxCombo = 0;
  private comboTimer = 0;
  private feverMeter = 0; // 0..100
  private feverTimer = 0;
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

  get currentMissionId(): MissionId {
    return this.mission.id;
  }

  get isFeverActive(): boolean {
    return this.feverTimer > 0;
  }

  startRun(missionId: MissionId): void {
    this.mission = getMissionById(missionId);
    this.mods = this.progression.getModifiers();
    this.active = true;

    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.feverMeter = 0;
    this.feverTimer = 0;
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

    const parolChance = Math.min(0.36, 0.16 * this.mods.parolSpawnBonus);
    this.village.resetRoute(parolChance, this.mission.frozenChimneyChance, this.mission.urgentChimneyChance);
    this.flight.reset(this.mission.baseSpeed);
    this.gifts.reset(this.mods.inventoryCapacity, Math.min(0.32, 0.14 * this.mods.parolSpawnBonus));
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
    this.sleighRig.setInventoryPreview(this.gifts.getInventory());
    this.camera.setMode('FLIGHT_FOLLOW', this.flight.position);
    this.sound.setMusicIntensity(this.mission.weather === 'krampus_storm' ? 'krampus' : 'action');

    this.events.emit('feedback:toast', {
      text: this.mission.title,
      subtext: 'Click/F: Blaster · Space: Drop · Q/Scroll: Match Gift · R-Click/Ctrl: Barrel Roll!',
      tone: 'ice'
    });

    this.emitHud();
  }

  stopRun(): void {
    this.active = false;
    this.gifts.setVisible(false);
    this.hazards.setVisible(false);
    this.delivery.setVisible(false);
    this.delivery.reset();
    this.combat.setVisible(false);
    this.combat.reset(0);
    this.setpieces.setVisible(false);
    this.setpieces.reset(0);
    this.krampus.reset(false, 999, 999);
    this.sound.setMusicIntensity('calm');
  }

  private addFever(amount: number): void {
    if (this.feverTimer > 0) {
      // Extend active fever slightly on skill plays!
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
      text: '✦ SANTA FEVER OVERDRIVE! ✦',
      subtext: 'Triple Star Blaster · Homing Gifts · 2x Score!',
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
    const pts = Math.round(bonusPoints * getComboMultiplier(this.combo) * (this.isFeverActive ? 2 : 1));
    this.score += pts;
    this.refreshCombo(true);
    this.addFever(16);
    this.flight.restoreBoost(0.2);
    this.slowMoTimer = 0.14;
    this.camera.addFovPunch(0.045);
    this.sound.playGraze();
    this.events.emit('feedback:toast', {
      text: `${label} +${pts}`,
      subtext: '+Boost & Fever Charge!',
      tone: 'ice'
    });
  }

  triggerBarrelRoll(dirHint: number): void {
    if (!this.active) return;
    const dir = dirHint !== 0 ? dirHint : this.flight.velocity.x < -1 ? -1 : 1;
    if (!this.flight.tryBarrelRoll(dir)) return;
    this.sound.playBarrelRoll();
    this.camera.addFovPunch(0.05);
  }

  triggerDropGift(): void {
    if (!this.active || this.dropCooldown > 0) return;
    const gift = this.gifts.consumeSelectedGift();
    if (!gift) {
      this.events.emit('feedback:toast', {
        text: 'Gift Rack Empty!',
        subtext: 'Fly through a glowing Gift Gate to restock!',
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
      this.isFeverActive
    );
    this.sleighRig.triggerThrowAnim();
    this.sleighRig.setInventoryPreview(this.gifts.getInventory());
    this.sound.playDropGift();
  }

  triggerShieldPulse(): void {
    if (!this.active) return;
    if (!this.flight.tryActivateShield(this.mods)) return;

    this.sleighRig.triggerFrostNovaWave();
    this.sound.playShieldPulse();
    const pulseRadius = 28 * this.mods.shieldRadiusMult;

    // 1. Clear nearby Sky-Mines & Shadow Bats for explosive bonus points!
    const clearedMines = this.hazards.clearMinesInRadius(this.flight.position, pulseRadius * 0.8);
    const clearedBats = this.combat.clearBatsInRadius(this.flight.position, pulseRadius * 0.9);
    const clearedTotal = clearedMines + clearedBats;
    if (clearedTotal > 0) {
      const bonus = clearedMines * 150 + clearedBats * 200;
      this.score += bonus;
      this.addFever(clearedTotal * 8);
      this.events.emit('feedback:toast', {
        text: `Frost Nova Cleared ${clearedTotal} Threat${clearedTotal > 1 ? 's' : ''}!`,
        subtext: `+${bonus}`,
        tone: 'ice'
      });
    }

    // 2. Active Multi-Phase Krampus Counterplay:
    // If Staggered or <= 40% HP -> FINISHER BANISH (+2,000)! Otherwise -> Parry fireballs + Frost Shockwave damage!
    if (this.krampus.tryBanish(this.flight.position, pulseRadius)) {
      this.krampusBanishes++;
      const pts = GAME_CONFIG.delivery.scores.krampusBanish * (this.isFeverActive ? 2 : 1);
      this.score += pts;
      this.refreshCombo(true);
      this.addFever(35);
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
        this.combat.spawnReflectedMeteor(origin, kPos, 38);
      });
      if (shock.parriedCount > 0) {
        const parryPts = shock.parriedCount * GAME_CONFIG.delivery.scores.parryReflect;
        this.score += parryPts;
        this.addFever(22);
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
    if (!this.active) return;
    this.gifts.selectSlotManual(index);
    this.emitHud();
  }

  cycleGiftSlot(): void {
    if (!this.active) return;
    this.gifts.cycleSlot();
    this.emitHud();
  }

  cycleGiftSlotPrev(): void {
    if (!this.active) return;
    this.gifts.cycleSlotPrev();
    this.emitHud();
  }

  private handleDamage(sourceLabel: string): void {
    if (this.flight.invulnTimer > 0) return;

    // Timed 360° Barrel Roll Evade turns near-hits into exhilarating Grazes!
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
    this.gifts.setVisible(false);
    this.hazards.setVisible(false);
    this.delivery.setVisible(false);
    this.combat.setVisible(false);
    this.setpieces.setVisible(false);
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
    if (!this.active) return;

    // Dramatic freeze-frame hit-stop on boss banish / parry impact
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
      this.camera.update(rawDt, totalTime, this.flight.position, this.flight.bankAngle, this.flight.boostActive);
      return;
    }

    // Crisp brief slow-mo shimmer on Near-Miss Graze or Fireball Parry!
    let dt = rawDt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
      dt = rawDt * 0.56;
    }

    this.elapsedSec += dt;
    if (this.dropCooldown > 0) this.dropCooldown = Math.max(0, this.dropCooldown - dt);
    if (this.boostSfxCooldown > 0) this.boostSfxCooldown = Math.max(0, this.boostSfxCooldown - dt);
    if (this.grazeCooldown > 0) this.grazeCooldown = Math.max(0, this.grazeCooldown - dt);

    // Fever Overdrive countdown
    if (this.feverTimer > 0) {
      this.feverTimer = Math.max(0, this.feverTimer - dt);
    }

    // Combo Decay Urgency Timer!
    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.comboTimer = 0;
      }
    }

    // Endless Nightmare Wave Escalation (every 30s ramps speed, hazards, bats, lightning & boss HP!)
    if (this.mission.isEndless) {
      const nextWave = 1 + Math.floor(this.elapsedSec / 30);
      if (nextWave > this.wave) {
        this.wave = nextWave;
        this.events.emit('feedback:toast', {
          text: `WAVE ${this.wave} — NIGHTMARE ESCALATES!`,
          subtext: 'Faster flight · Fiercer Bat Squads · Stronger Krampus!',
          tone: 'crimson'
        });
      }
      const ramp = Math.min(1, this.elapsedSec / 150);
      this.flight.setBaseForwardSpeed(this.mission.baseSpeed + ramp * 13);
      this.hazards.setDensity(0.54 + ramp * 0.36);
      this.combat.setBatIntensity(0.62 + ramp * 0.36);
      this.setpieces.setLightningIntensity(0.45 + ramp * 0.5);
      this.krampus.scaleMaxHp(170 + (this.wave - 1) * 35);
      this.activeWeather = Math.floor(this.elapsedSec / 30) % 2 === 1 ? 'blizzard' : 'clear_aurora';
    }

    // Readable sinusoidal crosswind gusts
    const windWave = Math.sin(this.elapsedSec * 0.32) * 0.65 + Math.sin(this.elapsedSec * 0.78) * 0.35;
    this.windX = windWave * this.mission.maxWindStrength * (this.activeWeather === 'blizzard' ? 1.18 : 0.76);

    // Update Star Fox-style Free-Altitude Flight + Barrel Roll
    const wasBoosting = this.flight.boostActive;
    this.flight.update(dt, input, this.windX, this.mods, this.isFeverActive);
    if (this.flight.boostActive && !wasBoosting && this.boostSfxCooldown <= 0) {
      this.sound.playBoost();
      this.boostSfxCooldown = 0.7;
    }

    // Fire Peppermint Star Blaster when Left-Click / F / Mobile FIRE is held!
    if (input.fireHeld) {
      if (this.combat.tryFireBlaster(this.flight.position, this.flight.velocity, this.isFeverActive)) {
        this.sound.playBlasterShot(this.isFeverActive);
      }
    }

    // Sync Sleigh visual rig (including 360° Barrel Roll & Fever stardust aura!)
    this.sleighRig.root.position.copyFrom(this.flight.position);
    this.sleighRig.updateAnimation(dt, totalTime, {
      bankAngle: this.flight.bankAngle,
      barrelRollAngle: this.flight.barrelRollAngle,
      pitchAngle: this.flight.pitchAngle,
      boosting: this.flight.boostActive,
      shieldActive: this.flight.shieldActiveTimer > 0,
      feverActive: this.isFeverActive,
      krampusAlert: this.krampus.getIntensity() > 0.2,
      invulnFlash: this.flight.invulnTimer > 0
    });

    // Update Camera
    this.camera.update(
      dt,
      totalTime,
      this.flight.position,
      this.flight.bankAngle,
      this.flight.boostActive || this.isFeverActive
    );

    // Update Snowflake Village + Weather
    this.village.setWeatherVisuals(this.activeWeather, this.windX, this.krampus.getIntensity());
    this.village.update(dt, totalTime, this.flight.position.z, this.mods.haloLockBonus);

    // Update Gift Supply Gates
    this.gifts.update(dt, totalTime, this.flight.position, this.mods.pickupRadiusMult, (kind, added) => {
      this.sound.playGiftPickup(kind === 'golden_parol');
      this.sleighRig.setInventoryPreview(this.gifts.getInventory());
      if (kind === 'golden_parol') {
        this.flight.restoreShieldCharge(0.35);
        this.addFever(16);
        this.events.emit('feedback:toast', {
          text: '✦ GOLDEN PAROL PICKED UP!',
          subtext: 'Wildcard 2x Gift + Shield & Fever Charge!',
          tone: 'gold'
        });
      } else if (added) {
        this.score += 30;
      }
    });

    // Update 3D Setpieces (Aurora Ring Slaloms, Blizzard Lightning, Power-Ups, Polar Express Train)
    this.setpieces.update(
      dt,
      totalTime,
      this.flight.position,
      this.flight.velocity.z,
      this.hearts < this.mods.maxHearts,
      {
        onRingPassed: (chain, pos) => {
          const ringPts = Math.round(
            (GAME_CONFIG.delivery.scores.auroraRing + (chain - 1) * 140) * (this.isFeverActive ? 2 : 1)
          );
          this.score += ringPts;
          this.refreshCombo(true);
          this.flight.restoreBoost(0.38);
          this.addFever(chain === 3 ? 28 : 14);
          this.combat.spawnExplosion(pos, new Color3(0.32, 0.96, 0.88), 5.0);
          this.camera.addFovPunch(0.05);
          this.sound.playAuroraRing(chain);
          this.events.emit('feedback:toast', {
            text: chain === 3 ? `AURORA SLALOM PERFECT! +${ringPts}` : `AURORA RING x${chain}! +${ringPts}`,
            subtext: '+Boost Refill & Combo Extended!',
            tone: chain === 3 ? 'gold' : 'ice'
          });
        },
        onLightningStrike: () => {
          this.sound.playLightningStrike();
          this.camera.addShake(0.35, 0.14);
        },
        onLightningHitPlayer: () => {
          this.handleDamage('Struck by Blizzard Lightning!');
        },
        onLightningGrazed: () => {
          this.registerGraze('LIGHTNING GRAZE!', 320);
        },
        onPowerUpCollected: (kind) => {
          if (kind === 'fever_star') {
            this.igniteFeverOverdrive();
          } else {
            if (this.hearts < this.mods.maxHearts) {
              this.hearts++;
              this.sound.playGiftPickup(true);
              this.events.emit('feedback:toast', {
                text: 'SLEIGH REPAIRED! +1 HEART',
                subtext: `${this.hearts} / ${this.mods.maxHearts} Integrity`,
                tone: 'emerald'
              });
            } else {
              this.score += 650;
              this.addFever(25);
              this.sound.playGiftPickup(true);
              this.events.emit('feedback:toast', {
                text: 'FULL INTEGRITY BONUS +650',
                subtext: '+Fever Charge!',
                tone: 'gold'
              });
            }
          }
        },
        onTrainArrive: () => {
          this.events.emit('feedback:toast', {
            text: 'POLAR EXPRESS ENTERING VALLEY!',
            subtext: 'Drop ANY gift into the Golden Car for +1,200!',
            tone: 'gold'
          });
        }
      }
    );

    const expressPos = this.setpieces.isExpressTargetAvailable() ? this.setpieces.trainTargetWorldPos : null;

    // Update Ballistic Preview (Manual Gift Matching — no passive auto-switch!)
    this.delivery.updatePreview(
      this.flight.position,
      this.flight.velocity,
      this.windX,
      this.mods.windDeflectMult,
      this.mods.haloLockBonus,
      this.village.getActiveHouses(),
      expressPos,
      totalTime
    );

    // Update Dropped Gift Projectiles, Frozen Block Checks & Polar Express Scoring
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
          } else {
            this.addFever(outcome.grade === 'perfect' ? 20 : 12);
          }
          this.combo = outcome.comboAfter;
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.comboTimer = GAME_CONFIG.combat.comboDecaySec;
          this.score += outcome.pointsDelta;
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
          if (outcome.isUrgentSave) tags.push('URGENT SAVE!');
          if (this.isFeverActive) tags.push('FEVER 2x');
          if (mult > 1) tags.push(`${this.combo} Streak (${mult}x)`);

          const title = outcome.isExpressHit
            ? 'POLAR EXPRESS BULLSEYE!'
            : outcome.isParolBonus
              ? `NOCHE BUENA PAROL ${outcome.grade.toUpperCase()}!`
              : outcome.grade === 'perfect'
                ? 'PERFECT CHIMNEY DROP!'
                : outcome.grade === 'good'
                  ? 'GOOD DELIVERY!'
                  : 'NEAR MISS!';
          this.events.emit('feedback:toast', {
            text: `${title} +${outcome.pointsDelta.toLocaleString()}`,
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
            subtext: `${outcome.pointsDelta} · Switch slots with Q / Scroll / 1–8!`,
            tone: 'crimson'
          });
        } else {
          this.combo = 0;
          this.comboTimer = 0;
          this.sound.playWrongOrMiss();
        }
      }
    );

    // Gather all shootable combat targets: Sky-Mines, Frozen Chimneys, and Multi-Phase Krampus!
    const combatTargets: CombatTargetDescriptor[] = this.hazards.getCombatTargets((pos) => {
      const pts = Math.round(GAME_CONFIG.delivery.scores.mineBlast * (this.isFeverActive ? 2 : 1));
      this.score += pts;
      this.refreshCombo(true);
      this.addFever(12);
      this.combat.spawnExplosion(pos, new Color3(1.0, 0.36, 0.16), 4.6);
      this.sound.playBossHit();
      this.events.emit('feedback:toast', {
        text: `SKY-MINE BLASTED! +${pts}`,
        tone: 'gold'
      });
    });

    for (const h of this.village.getActiveHouses()) {
      if (h.delivered || !h.isFrozen) continue;
      combatTargets.push({
        id: `ice_${h.id}`,
        label: 'FROZEN CHIMNEY',
        position: h.chimneyWorldPos,
        radius: 3.1,
        kind: 'frozen_chimney',
        onHit: () => {
          this.village.shatterHouseIce(h);
          const pts = GAME_CONFIG.delivery.scores.iceShatter;
          this.score += pts;
          this.addFever(10);
          this.combat.spawnExplosion(h.chimneyWorldPos, new Color3(0.75, 0.4, 1.0), 4.5);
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
        label: this.krampus.phase === 'staggered' ? 'KRAMPUS [PRESS E!]' : 'KRAMPUS BOSS',
        position: this.krampus.worldPosition,
        radius: 4.5,
        kind: 'krampus',
        onHit: (dmg) => {
          const res = this.krampus.damageBoss(dmg);
          this.score += 35;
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

    // Update Active Combat (Peppermint Star Blaster, Shadow Bat Squads & Reflected Star-Meteors)
    this.combat.update(dt, totalTime, this.flight.position, combatTargets, {
      onBatKilled: () => {
        const pts = Math.round(GAME_CONFIG.delivery.scores.batKill * getComboMultiplier(this.combo) * (this.isFeverActive ? 2 : 1));
        this.score += pts;
        this.refreshCombo(true);
        this.addFever(13);
        this.sound.playBossHit();
        this.events.emit('feedback:toast', {
          text: `SHADOW BAT DOWN! +${pts}`,
          tone: 'emerald'
        });
      },
      onBatHitPlayer: () => {
        this.handleDamage('Ambushed by Shadow Bat!');
      },
      onBatGrazed: () => {
        this.registerGraze('BAT GRAZE!');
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
    });

    // Update Skull Sky-Mines (with Near-Miss Graze!)
    this.hazards.update(
      dt,
      totalTime,
      this.flight.position,
      () => this.handleDamage('Hit a Skull Sky-Mine!'),
      () => this.registerGraze('MINE GRAZE!')
    );

    // Update Multi-Phase Krampus Boss AI (with Barrel Roll / Shield Fireball Parry!)
    const evadingOrShielded = this.flight.isEvading || this.flight.shieldActiveTimer > 0;
    this.krampus.update(dt, totalTime, this.flight.position, this.flight.velocity.z, evadingOrShielded, {
      onForeshadow: () => {
        this.sound.playKrampusHorn();
        this.sound.setMusicIntensity('krampus');
        this.events.emit('feedback:toast', {
          text: '⚠ KRAMPUS BOSS INCOMING!',
          subtext: 'Blast him (Click/F) · Barrel Roll Fireballs to Parry · Finish with [E]!',
          tone: 'crimson'
        });
      },
      onChaseStart: () => {
        this.sound.playKrampusHorn();
      },
      onHitPlayer: (label) => {
        this.handleDamage(label);
      },
      onParryFireball: (origin, krampusPos) => {
        this.combat.spawnReflectedMeteor(origin, krampusPos, 40);
        const pts = Math.round(GAME_CONFIG.delivery.scores.parryReflect * (this.isFeverActive ? 2 : 1));
        this.score += pts;
        this.refreshCombo(true);
        this.addFever(24);
        this.slowMoTimer = 0.16;
        this.camera.addFovPunch(0.06);
        this.sound.playParryReflect();
        this.events.emit('feedback:toast', {
          text: `FIREBALL PARRIED! +${pts}`,
          subtext: 'Reflected right back at Krampus!',
          tone: 'gold'
        });
      },
      onGrazed: () => {
        this.registerGraze('HELLFIRE GRAZE!');
      },
      onBeamWarning: (highBeam) => {
        this.sound.playKrampusHorn();
        this.events.emit('feedback:toast', {
          text: highBeam ? '⚠ HIGH HELLFIRE BEAM — DIVE LOW [S]!' : '⚠ LOW HELLFIRE BEAM — CLIMB HIGH [W]!',
          subtext: 'Or Barrel Roll through!',
          tone: 'crimson'
        });
      },
      onSummonBats: () => {
        this.combat.spawnBatSquadron(this.flight.position, 4);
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

    // Campaign Victory / Time-Up Checks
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

    // Throttle HUD DOM updates to ~15 Hz for buttery 60fps desktop & mobile
    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.065) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private emitHud(): void {
    const pulseRadius = 28 * this.mods.shieldRadiusMult;
    const locked = this.delivery.lockedHouse;
    const snapshot: HudSnapshot = {
      missionTitle: this.mission.title,
      isEndless: this.mission.isEndless,
      wave: this.wave,
      score: this.score,
      combo: this.combo,
      comboMult: getComboMultiplier(this.combo),
      comboTimerRatio: this.combo > 0 ? Math.max(0, Math.min(1, this.comboTimer / GAME_CONFIG.combat.comboDecaySec)) : 0,
      deliveries: this.deliveries,
      targetDeliveries: this.mission.targetDeliveries,
      timeRemainingSec: this.mission.isEndless ? 0 : Math.max(0, this.mission.durationSec - this.elapsedSec),
      elapsedSec: this.elapsedSec,
      hearts: this.hearts,
      maxHearts: this.mods.maxHearts,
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
            : 'Aurora Night',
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
      canBanishKrampus: this.krampus.canBeBanished(this.flight.position, pulseRadius)
    };
    this.events.emit('hud:update', snapshot);
  }
}
