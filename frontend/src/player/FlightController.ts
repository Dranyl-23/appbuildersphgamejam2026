import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { GAME_CONFIG } from '../app/GameConfig';
import { ARENA_PLAYABLE_RADIUS } from '../environment/SnowflakeVillage';
import type { GameplayModifiers } from '../progression/ProgressionStore';

export interface FlightInputState {
  steerX: number; // -1..1 yaw turn left/right in full 360°!
  steerY: number; // -1..1 true 3D climb/dive altitude!
  boostHeld: boolean;
  brakeHeld: boolean;
  fireHeld: boolean;
}

/**
 * True 360-Degree Star Fox All-Range Sleigh Flight Controller:
 * - Full 360° heading yaw steering around the open Filipino Christmas Village Arena (zero corridor rails!)
 * - Free 3D altitude diving & climbing (skim rooftops below 13.8m for 1.5x LOW-PASS DARE!)
 * - 360° Barrel Roll Evade Dash along local right vector with i-frames + fireball parry window
 * - Soft radial mountain boundary turn-assist so you glide smoothly back toward the Barrio Plaza
 */
export class FlightController {
  readonly position = new Vector3(0, GAME_CONFIG.flight.defaultY, -56);
  readonly velocity = new Vector3(0, 0, 32);

  heading = 0; // Radians: 0 = North (+Z), +PI/2 = East (+X)
  bankAngle = 0;
  pitchAngle = 0;
  boostCharge = 1.0; // 0..1
  boostActive = false;
  shieldActiveTimer = 0;
  shieldCooldownTimer = 0;
  invulnTimer = 0;

  barrelRollTimer = 0;
  barrelRollCooldownTimer = 0;
  barrelRollDir = 1;
  barrelRollAngle = 0;
  private barrelRollImpulseVel = 0;

  private baseForwardSpeed = 32;
  private smoothSpeed = 32;
  private smoothYawRate = 0;
  private smoothYVel = 0;

  reset(baseForwardSpeed: number): void {
    this.baseForwardSpeed = baseForwardSpeed;
    this.smoothSpeed = baseForwardSpeed;
    this.heading = 0;
    this.position.set(0, GAME_CONFIG.flight.defaultY, -56);
    this.velocity.set(0, 0, baseForwardSpeed);
    this.bankAngle = 0;
    this.pitchAngle = 0;
    this.boostCharge = 1.0;
    this.boostActive = false;
    this.shieldActiveTimer = 0;
    this.shieldCooldownTimer = 0;
    this.invulnTimer = 0;
    this.barrelRollTimer = 0;
    this.barrelRollCooldownTimer = 0;
    this.barrelRollDir = 1;
    this.barrelRollAngle = 0;
    this.barrelRollImpulseVel = 0;
    this.smoothYawRate = 0;
    this.smoothYVel = 0;
  }

  getForwardVector(): Vector3 {
    return new Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
  }

  getRightVector(): Vector3 {
    return new Vector3(Math.cos(this.heading), 0, -Math.sin(this.heading));
  }

  setBaseForwardSpeed(speed: number): void {
    this.baseForwardSpeed = speed;
  }

  get isBarrelRolling(): boolean {
    return this.barrelRollTimer > 0;
  }

  get isEvading(): boolean {
    return this.barrelRollTimer > 0.06;
  }

  get isLowAltitudeDare(): boolean {
    return this.position.y <= GAME_CONFIG.flight.lowPassThresholdY;
  }

  getBarrelRollCooldownRatio(): number {
    return Math.min(1, Math.max(0, this.barrelRollCooldownTimer / GAME_CONFIG.flight.baseBarrelRollCooldown));
  }

  tryBarrelRoll(dir: number): boolean {
    if (this.barrelRollCooldownTimer > 0 || this.barrelRollTimer > 0) return false;
    this.barrelRollDir = dir < 0 ? -1 : 1;
    this.barrelRollTimer = GAME_CONFIG.flight.baseBarrelRollDuration;
    this.barrelRollCooldownTimer = GAME_CONFIG.flight.baseBarrelRollCooldown;
    this.barrelRollImpulseVel = this.barrelRollDir * GAME_CONFIG.flight.baseBarrelRollImpulse;
    return true;
  }

  tryActivateShield(mods: GameplayModifiers): boolean {
    if (this.shieldCooldownTimer > 0) return false;
    this.shieldActiveTimer = GAME_CONFIG.flight.baseShieldDuration;
    this.shieldCooldownTimer = GAME_CONFIG.flight.baseShieldCooldown * mods.shieldCooldownMult;
    return true;
  }

  triggerInvuln(seconds: number): void {
    this.invulnTimer = Math.max(this.invulnTimer, seconds);
  }

  restoreShieldCharge(amountRatio: number): void {
    this.shieldCooldownTimer = Math.max(
      0,
      this.shieldCooldownTimer - GAME_CONFIG.flight.baseShieldCooldown * amountRatio
    );
  }

  restoreBoost(amount: number): void {
    this.boostCharge = Math.min(1, this.boostCharge + amount);
  }

  getShieldCooldownRatio(mods: GameplayModifiers): number {
    const maxCd = GAME_CONFIG.flight.baseShieldCooldown * mods.shieldCooldownMult;
    return Math.min(1, Math.max(0, this.shieldCooldownTimer / maxCd));
  }

  update(
    dt: number,
    input: FlightInputState,
    windX: number,
    mods: GameplayModifiers,
    feverActive = false,
    agilityBonusMult = 1.0
  ): void {
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.shieldActiveTimer > 0) this.shieldActiveTimer = Math.max(0, this.shieldActiveTimer - dt);
    if (this.shieldCooldownTimer > 0) this.shieldCooldownTimer = Math.max(0, this.shieldCooldownTimer - dt);
    if (this.barrelRollCooldownTimer > 0) {
      this.barrelRollCooldownTimer = Math.max(0, this.barrelRollCooldownTimer - dt);
    }

    if (this.barrelRollTimer > 0) {
      this.barrelRollTimer = Math.max(0, this.barrelRollTimer - dt);
      const t = 1 - this.barrelRollTimer / GAME_CONFIG.flight.baseBarrelRollDuration;
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      this.barrelRollAngle = -this.barrelRollDir * ease * Math.PI * 2;
      this.barrelRollImpulseVel *= Math.pow(0.025, dt);
    } else {
      this.barrelRollAngle = 0;
      this.barrelRollImpulseVel = 0;
    }

    const boostDrainRate = (feverActive ? 0.45 : 1) / (GAME_CONFIG.flight.baseBoostDuration * mods.boostDurationMult);
    const boostRegenRate = GAME_CONFIG.flight.baseBoostRechargeRate * mods.boostRechargeMult * (feverActive ? 1.5 : 1);

    const minStartCharge = this.boostActive ? 0.005 : 0.14;
    if (input.boostHeld && this.boostCharge > minStartCharge) {
      this.boostActive = true;
      this.boostCharge = Math.max(0, this.boostCharge - boostDrainRate * dt);
      if (this.boostCharge <= 0.005) {
        this.boostActive = false;
      }
    } else {
      this.boostActive = false;
      this.boostCharge = Math.min(1, this.boostCharge + boostRegenRate * dt);
    }

    // Agile 360° yaw steering around the Barrio Plaza!
    const targetYawRate = input.steerX * 1.98 * mods.sleigh.stats.handlingMult * agilityBonusMult;
    this.smoothYawRate += (targetYawRate - this.smoothYawRate) * Math.min(1, dt * 10.5);
    this.heading += this.smoothYawRate * dt;

    // Gentle auto-curve back toward Barrio Plaza if player flies past mountain rim
    const distFromCenter = Math.hypot(this.position.x, this.position.z);
    if (distFromCenter > ARENA_PLAYABLE_RADIUS - 14) {
      const toCenterHeading = Math.atan2(-this.position.x, -this.position.z);
      let diff = toCenterHeading - this.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const rimStrength = Math.min(1, (distFromCenter - (ARENA_PLAYABLE_RADIUS - 14)) / 18);
      this.heading += diff * Math.min(1, dt * (2.6 + rimStrength * 4.5));
    }

    let targetSpeed = this.baseForwardSpeed * mods.sleigh.stats.speedMult * agilityBonusMult * (feverActive ? 1.15 : 1.0);
    if (this.boostActive) {
      targetSpeed *= GAME_CONFIG.flight.boostSpeedMult;
    } else if (input.brakeHeld) {
      targetSpeed *= GAME_CONFIG.flight.brakeSpeedMult;
    }
    this.smoothSpeed += (targetSpeed - this.smoothSpeed) * Math.min(1, dt * 8.0);

    const targetYVel = input.steerY * GAME_CONFIG.flight.verticalSpeed * mods.sleigh.stats.handlingMult;
    this.smoothYVel += (targetYVel - this.smoothYVel) * Math.min(1, dt * 11.0);

    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    const rightX = Math.cos(this.heading);
    const rightZ = -Math.sin(this.heading);

    const windDriftX = windX * 0.34 * mods.windDeflectMult * (this.isBarrelRolling ? 0.15 : 1);

    this.velocity.set(
      fwdX * this.smoothSpeed + rightX * this.barrelRollImpulseVel + windDriftX,
      this.smoothYVel,
      fwdZ * this.smoothSpeed + rightZ * this.barrelRollImpulseVel
    );

    this.position.x += this.velocity.x * dt;
    this.position.y += this.velocity.y * dt;
    this.position.z += this.velocity.z * dt;

    // Hard circular mountain ceiling clamp so sleigh stays safely inside the snowy valley
    const newDist = Math.hypot(this.position.x, this.position.z);
    if (newDist > ARENA_PLAYABLE_RADIUS) {
      const clamp = ARENA_PLAYABLE_RADIUS / newDist;
      this.position.x *= clamp;
      this.position.z *= clamp;
    }

    if (this.position.y < GAME_CONFIG.flight.minY) {
      this.position.y = GAME_CONFIG.flight.minY;
      this.smoothYVel = Math.max(0, this.smoothYVel);
    } else if (this.position.y > GAME_CONFIG.flight.maxY + 3.5) {
      this.position.y = GAME_CONFIG.flight.maxY + 3.5;
      this.smoothYVel = Math.min(0, this.smoothYVel);
    }

    // Expressive banking & pitch angles synchronized with 360° turns!
    const targetBank = -input.steerX * 0.52;
    const targetPitch = -input.steerY * 0.24 + (this.boostActive ? -0.06 : 0);
    this.bankAngle += (targetBank - this.bankAngle) * Math.min(1, dt * 9.5);
    this.pitchAngle += (targetPitch - this.pitchAngle) * Math.min(1, dt * 9.5);
  }
}
