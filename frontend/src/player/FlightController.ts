import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { GAME_CONFIG } from '../app/GameConfig';
import type { GameplayModifiers } from '../progression/ProgressionStore';

export interface FlightInputState {
  steerX: number; // -1..1
  steerY: number; // -1..1 (climb/dive — true free 3D altitude!)
  boostHeld: boolean;
  brakeHeld: boolean;
  fireHeld: boolean;
}

/**
 * High-agility Star Fox-style 3D arcade sleigh flight controller:
 * - True 3D altitude control (no rail auto-leveling! Dive low for 1.5x Daredevil Drops or climb over beams!)
 * - 360° Barrel Roll Evade Dash with brief i-frames + fireball parry deflection window
 * - Smooth boost fuel hysteresis, Snow Shield active pulse & crosswind drift
 */
export class FlightController {
  readonly position = new Vector3(0, GAME_CONFIG.flight.defaultY, 0);
  readonly velocity = new Vector3(0, 0, 34);

  bankAngle = 0;
  pitchAngle = 0;
  boostCharge = 1.0; // 0..1
  boostActive = false;
  shieldActiveTimer = 0;
  shieldCooldownTimer = 0;
  invulnTimer = 0;

  // 360° Barrel Roll Evade state
  barrelRollTimer = 0;
  barrelRollCooldownTimer = 0;
  barrelRollDir = 1; // -1 left, +1 right
  barrelRollAngle = 0; // 0..2π visual roll added cleanly onto bodyTilt.rotation.z
  private barrelRollImpulseVel = 0;

  private baseForwardSpeed = 33;
  private smoothSpeedZ = 33;
  private smoothXVel = 0;
  private smoothYVel = 0;

  reset(baseForwardSpeed: number): void {
    this.baseForwardSpeed = baseForwardSpeed;
    this.smoothSpeedZ = baseForwardSpeed;
    this.position.set(0, GAME_CONFIG.flight.defaultY, 0);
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
    this.smoothXVel = 0;
    this.smoothYVel = 0;
  }

  setBaseForwardSpeed(speed: number): void {
    this.baseForwardSpeed = speed;
  }

  get isBarrelRolling(): boolean {
    return this.barrelRollTimer > 0;
  }

  get isEvading(): boolean {
    // Active i-frames & projectile parry deflection window during a Barrel Roll!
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

  update(dt: number, input: FlightInputState, windX: number, mods: GameplayModifiers, feverActive = false): void {
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.shieldActiveTimer > 0) this.shieldActiveTimer = Math.max(0, this.shieldActiveTimer - dt);
    if (this.shieldCooldownTimer > 0) this.shieldCooldownTimer = Math.max(0, this.shieldCooldownTimer - dt);
    if (this.barrelRollCooldownTimer > 0) {
      this.barrelRollCooldownTimer = Math.max(0, this.barrelRollCooldownTimer - dt);
    }

    // Update 360° Barrel Roll spin & lateral snap burst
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

    // Boost fuel management with clean hysteresis (free boost recharge bonus during Fever!)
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

    // Smooth forward cruise speed
    let targetSpeedZ = this.baseForwardSpeed * mods.sleigh.stats.speedMult * (feverActive ? 1.14 : 1.0);
    if (this.boostActive) {
      targetSpeedZ *= GAME_CONFIG.flight.boostSpeedMult;
    } else if (input.brakeHeld) {
      targetSpeedZ *= GAME_CONFIG.flight.brakeSpeedMult;
    }
    this.smoothSpeedZ += (targetSpeedZ - this.smoothSpeedZ) * Math.min(1, dt * 8.5);
    const speedZ = this.smoothSpeedZ;

    // Snappy Star Fox lateral & vertical control — NO forced auto-leveling rail!
    const windPush = windX * 0.48 * mods.windDeflectMult * (this.isBarrelRolling ? 0.15 : 1);
    const targetXVel = input.steerX * GAME_CONFIG.flight.steerSpeed * mods.sleigh.stats.handlingMult + windPush;
    const targetYVel = input.steerY * GAME_CONFIG.flight.verticalSpeed * mods.sleigh.stats.handlingMult;

    const lerpRate = Math.min(1, dt * 11.5);
    this.smoothXVel += (targetXVel - this.smoothXVel) * lerpRate;
    this.smoothYVel += (targetYVel - this.smoothYVel) * lerpRate;

    this.velocity.set(this.smoothXVel + this.barrelRollImpulseVel, this.smoothYVel, speedZ);

    this.position.x += this.velocity.x * dt;
    this.position.y += this.velocity.y * dt;
    this.position.z += this.velocity.z * dt;

    // Clamp cleanly within safe 3D flight airspace
    if (this.position.x < GAME_CONFIG.flight.minX) {
      this.position.x = GAME_CONFIG.flight.minX;
      this.smoothXVel = Math.max(0, this.smoothXVel);
      this.barrelRollImpulseVel = Math.max(0, this.barrelRollImpulseVel);
    } else if (this.position.x > GAME_CONFIG.flight.maxX) {
      this.position.x = GAME_CONFIG.flight.maxX;
      this.smoothXVel = Math.min(0, this.smoothXVel);
      this.barrelRollImpulseVel = Math.min(0, this.barrelRollImpulseVel);
    }

    if (this.position.y < GAME_CONFIG.flight.minY) {
      this.position.y = GAME_CONFIG.flight.minY;
      this.smoothYVel = Math.max(0, this.smoothYVel);
    } else if (this.position.y > GAME_CONFIG.flight.maxY) {
      this.position.y = GAME_CONFIG.flight.maxY;
      this.smoothYVel = Math.min(0, this.smoothYVel);
    }

    // Expressive banking & pitch angles (plus dramatic dive tilt!)
    const targetBank = -input.steerX * 0.44;
    const targetPitch = -input.steerY * 0.24 + (this.boostActive ? -0.06 : 0);
    this.bankAngle += (targetBank - this.bankAngle) * Math.min(1, dt * 9.5);
    this.pitchAngle += (targetPitch - this.pitchAngle) * Math.min(1, dt * 9.5);
  }
}
