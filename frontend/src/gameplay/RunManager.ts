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
import type { DeliverySystem } from './DeliverySystem';
import type { GiftSystem } from './GiftSystem';
import type { HazardSystem } from './HazardSystem';

/**
 * Orchestrates an active Campaign or Endless Nightmare run, connecting all gameplay
 * subsystems cleanly while keeping rendering & UI decoupled via EventBus.
 */
export class RunManager {
  private active = false;
  private mission: MissionDefinition = getMissionById('ch1_lv1');
  private mods!: GameplayModifiers;

  private score = 0;
  private combo = 0;
  private maxCombo = 0;
  private deliveries = 0;
  private perfects = 0;
  private parolDeliveries = 0;
  private krampusBanishes = 0;
  private hearts = 3;
  private elapsedSec = 0;
  private windX = 0;
  private activeWeather: WeatherMode = 'clear_aurora';
  private hudEmitAccum = 0;
  private dropCooldown = 0;
  private boostSfxCooldown = 0;
  private hitStopTimer = 0;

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
    private readonly krampus: KrampusAI
  ) {}

  get isActive(): boolean {
    return this.active;
  }

  get currentMissionId(): MissionId {
    return this.mission.id;
  }

  startRun(missionId: MissionId): void {
    this.mission = getMissionById(missionId);
    this.mods = this.progression.getModifiers();
    this.active = true;

    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.deliveries = 0;
    this.perfects = 0;
    this.parolDeliveries = 0;
    this.krampusBanishes = 0;
    this.hearts = this.mods.maxHearts;
    this.elapsedSec = 0;
    this.windX = 0;
    this.activeWeather = this.mission.weather;
    this.hudEmitAccum = 0;
    this.dropCooldown = 0;

    const parolChance = Math.min(0.36, 0.16 * this.mods.parolSpawnBonus);
    this.village.resetRoute(parolChance);
    this.flight.reset(this.mission.baseSpeed);
    this.gifts.reset(this.mods.inventoryCapacity, Math.min(0.32, 0.14 * this.mods.parolSpawnBonus));
    this.gifts.setVisible(true);
    this.delivery.reset();
    this.delivery.setVisible(true);
    this.hazards.reset(this.mission.skyMineDensity);
    this.hazards.setVisible(true);
    this.krampus.reset(this.mission.krampusEnabled, this.mission.krampusFirstAtSec, this.mission.krampusIntervalSec);

    this.sleighRig.setSkin(this.mods.sleigh);
    this.sleighRig.setInventoryPreview(this.gifts.getInventory());
    this.camera.setMode('FLIGHT_FOLLOW', this.flight.position);
    this.sound.setMusicIntensity(this.mission.weather === 'krampus_storm' ? 'krampus' : 'action');

    this.events.emit('feedback:toast', {
      text: this.mission.title,
      subtext: this.mission.isEndless
        ? 'Survive & climb the App Builders PH Leaderboard!'
        : `Deliver ${this.mission.targetDeliveries} gifts before sunrise!`,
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
    this.krampus.reset(false, 999, 999);
    this.sound.setMusicIntensity('calm');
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
    this.dropCooldown = 0.24;
    this.delivery.dropGift(gift, this.flight.position, this.flight.velocity);
    this.sleighRig.triggerThrowAnim();
    this.sleighRig.setInventoryPreview(this.gifts.getInventory());
    this.sound.playDropGift();
  }

  triggerShieldPulse(): void {
    if (!this.active) return;
    if (!this.flight.tryActivateShield(this.mods)) return;

    this.sleighRig.triggerFrostNovaWave();
    this.sound.playShieldPulse();
    const pulseRadius = 26 * this.mods.shieldRadiusMult;

    // Clear nearby Sky-Mines for bonus points!
    const cleared = this.hazards.clearMinesInRadius(this.flight.position, pulseRadius * 0.75);
    if (cleared > 0) {
      const bonus = cleared * 150;
      this.score += bonus;
      this.events.emit('feedback:toast', {
        text: `Frost Nova cleared ${cleared} Sky-Mine${cleared > 1 ? 's' : ''}!`,
        subtext: `+${bonus}`,
        tone: 'ice'
      });
    }

    // Active Krampus Banish Counterplay!
    if (this.krampus.tryBanish(this.flight.position, pulseRadius)) {
      this.krampusBanishes++;
      this.score += GAME_CONFIG.delivery.scores.krampusBanish;
      this.hitStopTimer = 0.055; // Crisp 55ms impact freeze-frame for dramatic banish punch!
      this.camera.addFovPunch(-0.09);
      this.camera.addShake(1.25, 0.38);
      this.sound.playKrampusBanished();
      this.sound.setMusicIntensity('action');
      this.events.emit('feedback:toast', {
        text: 'KRAMPUS BANISHED!',
        subtext: `+${GAME_CONFIG.delivery.scores.krampusBanish} Bonus`,
        tone: 'gold'
      });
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

  private handleDamage(sourceLabel: string): void {
    if (this.flight.invulnTimer > 0) return;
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
    this.flight.triggerInvuln(1.8);
    this.camera.addShake(1.2, 0.32);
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

  update(dt: number, totalTime: number, input: FlightInputState): void {
    if (!this.active) return;

    // Brief dramatic hit-stop freeze on Krampus banish while letting camera shake/FOV breathe
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      this.camera.update(dt, totalTime, this.flight.position, this.flight.bankAngle, this.flight.boostActive);
      return;
    }

    this.elapsedSec += dt;
    if (this.dropCooldown > 0) this.dropCooldown = Math.max(0, this.dropCooldown - dt);
    if (this.boostSfxCooldown > 0) this.boostSfxCooldown = Math.max(0, this.boostSfxCooldown - dt);

    // Endless Nightmare escalation over time
    if (this.mission.isEndless) {
      const ramp = Math.min(1, this.elapsedSec / 160);
      this.flight.setBaseForwardSpeed(this.mission.baseSpeed + ramp * 12);
      this.hazards.setDensity(0.32 + ramp * 0.55);
      // Cycle clear aurora & blizzard fronts smoothly every 35s
      this.activeWeather = Math.floor(this.elapsedSec / 35) % 2 === 1 ? 'blizzard' : 'clear_aurora';
    }

    // Readable sinusoidal crosswind gusts
    const windWave = Math.sin(this.elapsedSec * 0.28) * 0.65 + Math.sin(this.elapsedSec * 0.71) * 0.35;
    this.windX = windWave * this.mission.maxWindStrength * (this.activeWeather === 'blizzard' ? 1.15 : 0.72);

    // Update Flight
    const wasBoosting = this.flight.boostActive;
    this.flight.update(dt, input, this.windX, this.mods);
    if (this.flight.boostActive && !wasBoosting && this.boostSfxCooldown <= 0) {
      this.sound.playBoost();
      this.boostSfxCooldown = 0.7;
    }

    // Sync Sleigh visual rig
    this.sleighRig.root.position.copyFrom(this.flight.position);
    this.sleighRig.updateAnimation(dt, totalTime, {
      bankAngle: this.flight.bankAngle,
      pitchAngle: this.flight.pitchAngle,
      boosting: this.flight.boostActive,
      shieldActive: this.flight.shieldActiveTimer > 0,
      krampusAlert: this.krampus.getIntensity() > 0.2,
      invulnFlash: this.flight.invulnTimer > 0
    });

    // Update Camera
    this.camera.update(dt, totalTime, this.flight.position, this.flight.bankAngle, this.flight.boostActive);

    // Update Snowflake Village + Weather
    this.village.setWeatherVisuals(this.activeWeather, this.windX, this.krampus.getIntensity());
    this.village.update(dt, totalTime, this.flight.position.z, this.mods.haloLockBonus);

    // Update Gift Supply Gates
    this.gifts.update(dt, totalTime, this.flight.position, this.mods.pickupRadiusMult, (kind, added) => {
      this.sound.playGiftPickup(kind === 'golden_parol');
      this.sleighRig.setInventoryPreview(this.gifts.getInventory());
      if (kind === 'golden_parol') {
        this.flight.restoreShieldCharge(0.35);
        this.events.emit('feedback:toast', {
          text: '✦ GOLDEN PAROL PICKED UP!',
          subtext: 'Wildcard 2x Gift + Shield Charge!',
          tone: 'gold'
        });
      } else if (added) {
        this.score += 25;
      }
    });

    // Update Ballistic Preview + Smart-Assist Gift Slot Suggestion
    const locked = this.delivery.updatePreview(
      this.flight.position,
      this.flight.velocity,
      this.windX,
      this.mods.windDeflectMult,
      this.mods.haloLockBonus,
      this.village.getActiveHouses(),
      totalTime
    );
    this.gifts.suggestSlotForRequest(locked ? locked.requestedGift : null);

    // Update Dropped Gift Projectiles & Chimney Scoring
    this.delivery.updateProjectiles(
      dt,
      this.windX,
      this.mods.windDeflectMult,
      this.village.getActiveHouses(),
      this.combo,
      this.mods.parolScoreBonus,
      this.mods.auroraSurgeEnabled,
      (outcome) => {
        if (outcome.grade === 'perfect' || outcome.grade === 'good' || outcome.grade === 'near_miss') {
          this.deliveries++;
          if (outcome.grade === 'perfect') this.perfects++;
          if (outcome.isParolBonus) {
            this.parolDeliveries++;
            this.flight.restoreShieldCharge(0.25);
          }
          this.combo = outcome.comboAfter;
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.score += outcome.pointsDelta;
          if (outcome.house) this.village.markHouseDelivered(outcome.house);

          // Aurora Surge Capstone passively accelerates shield recharge on 3x+ combos!
          if (this.mods.auroraSurgeEnabled && getComboMultiplier(this.combo) >= 3.0) {
            this.flight.restoreShieldCharge(0.2);
          }

          this.sound.playDeliverySuccess(this.combo, outcome.grade === 'perfect', outcome.isParolBonus);
          if (outcome.isParolBonus) {
            this.camera.addFovPunch(0.075);
            this.camera.addShake(0.42, 0.18);
          } else if (outcome.grade === 'perfect') {
            this.camera.addFovPunch(0.038);
          }
          const mult = getComboMultiplier(this.combo);
          const title = outcome.isParolBonus
            ? `NOCHE BUENA PAROL ${outcome.grade.toUpperCase()}!`
            : outcome.grade === 'perfect'
              ? 'PERFECT CHIMNEY DROP!'
              : outcome.grade === 'good'
                ? 'GOOD DELIVERY!'
                : 'NEAR MISS!';
          this.events.emit('feedback:toast', {
            text: `${title} +${outcome.pointsDelta}`,
            subtext: mult > 1 ? `${this.combo} Streak (${mult}x Combo)` : undefined,
            tone: outcome.isParolBonus || outcome.grade === 'perfect' ? 'gold' : 'emerald'
          });
        } else if (outcome.grade === 'wrong') {
          this.combo = 0;
          this.score = Math.max(0, this.score + outcome.pointsDelta);
          this.sound.playWrongOrMiss();
          this.events.emit('feedback:toast', {
            text: 'Wrong Gift Color!',
            subtext: `${outcome.pointsDelta} • Match the chimney beacon or use Golden Parol!`,
            tone: 'crimson'
          });
        } else {
          this.combo = 0;
          this.sound.playWrongOrMiss();
        }
      }
    );

    // Update Skull Sky-Mines
    this.hazards.update(dt, totalTime, this.flight.position, () => {
      this.handleDamage('Hit a Skull Sky-Mine!');
    });

    // Update Krampus AI
    this.krampus.update(dt, totalTime, this.flight.position, this.flight.velocity.z, {
      onForeshadow: () => {
        this.sound.playKrampusHorn();
        this.sound.setMusicIntensity('krampus');
        this.events.emit('feedback:toast', {
          text: '⚠ KRAMPUS APPROACHES!',
          subtext: 'Ready your Snow Shield Pulse (E) to banish him!',
          tone: 'crimson'
        });
      },
      onChaseStart: () => {
        this.sound.playKrampusHorn();
      },
      onHitPlayer: () => {
        this.handleDamage('Struck by Krampus Shadow Fire!');
      },
      onEscaped: () => {
        this.sound.setMusicIntensity('action');
        this.events.emit('feedback:toast', {
          text: 'Outran Krampus!',
          subtext: '+350 Survival Bonus',
          tone: 'ice'
        });
        this.score += 350;
      }
    });

    // Campaign Victory / Time-Up Checks
    if (!this.mission.isEndless) {
      if (this.deliveries >= this.mission.targetDeliveries) {
        const timeLeft = Math.max(0, Math.round(this.mission.durationSec - this.elapsedSec));
        this.score += timeLeft * 25;
        this.finishRun(true);
        return;
      }
      if (this.elapsedSec >= this.mission.durationSec) {
        this.finishRun(false);
        return;
      }
    }

    // Throttle HUD DOM updates to ~15 Hz for buttery mobile FPS
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.065) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private emitHud(): void {
    const pulseRadius = 26 * this.mods.shieldRadiusMult;
    const locked = this.delivery.lockedHouse;
    const snapshot: HudSnapshot = {
      missionTitle: this.mission.title,
      isEndless: this.mission.isEndless,
      score: this.score,
      combo: this.combo,
      comboMult: getComboMultiplier(this.combo),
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
      krampusState: this.krampus.phase,
      krampusThreatRatio: this.krampus.getIntensity(),
      canBanishKrampus: this.krampus.canBeBanished(this.flight.position, pulseRadius)
    };
    this.events.emit('hud:update', snapshot);
  }
}
