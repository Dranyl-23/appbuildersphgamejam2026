import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { GAME_CONFIG } from '../app/GameConfig';
import type { GameplayModifiers } from '../progression/ProgressionStore';

export interface FlightInputState {
  steerX: number; // -1..1
  steerY: number; // -1..1 (climb/dive)
  boostHeld: boolean;
  brakeHeld: boolean;
}

/**
 * Arcade forward-cruising sleigh flight controller.
 * Smooth banking, bounded safe altitude lanes, rechargeable boost,
 * Snow Shield Pulse active cooldown, and readable crosswind drift.
 */
export class FlightController {
  readonly position = new Vector3(0, GAME_CONFIG.flight.defaultY, 0);
  readonly velocity = new Vector3(0, 0, 30);

  bankAngle = 0;
  pitchAngle = 0;
  boostCharge = 1.0; // 0..1
  boostActive = false;
  shieldActiveTimer = 0;
  shieldCooldownTimer = 0;
  invulnTimer = 0;

  private baseForwardSpeed = 28;
  private smoothSpeedZ = 28;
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
    this.smoothXVel = 0;
    this.smoothYVel = 0;
  }

  setBaseForwardSpeed(speed: number): void {
    this.baseForwardSpeed = speed;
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
    this.shieldCooldownTimer = Math.max(0, this.shieldCooldownTimer - GAME_CONFIG.flight.baseShieldCooldown * amountRatio);
  }

  getShieldCooldownRatio(mods: GameplayModifiers): number {
    const maxCd = GAME_CONFIG.flight.baseShieldCooldown * mods.shieldCooldownMult;
    return Math.min(1, Math.max(0, this.shieldCooldownTimer / maxCd));
  }

  update(dt: number, input: FlightInputState, windX: number, mods: GameplayModifiers): void {
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.shieldActiveTimer > 0) this.shieldActiveTimer = Math.max(0, this.shieldActiveTimer - dt);
    if (this.shieldCooldownTimer > 0) this.shieldCooldownTimer = Math.max(0, this.shieldCooldownTimer - dt);

    // Boost fuel management with clean hysteresis (prevents 30fps on/off chatter when held near empty!)
    const boostDrainRate = 1 / (GAME_CONFIG.flight.baseBoostDuration * mods.boostDurationMult);
    const boostRegenRate = GAME_CONFIG.flight.baseBoostRechargeRate * mods.boostRechargeMult;

    const minStartCharge = this.boostActive ? 0.005 : 0.16;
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

    // Smoothly ramped forward cruise speed (prevents ballistic arc & camera snap when tapping Shift!)
    let targetSpeedZ = this.baseForwardSpeed * mods.sleigh.stats.speedMult;
    if (this.boostActive) {
      targetSpeedZ *= GAME_CONFIG.flight.boostSpeedMult;
    } else if (input.brakeHeld) {
      targetSpeedZ *= GAME_CONFIG.flight.brakeSpeedMult;
    }
    this.smoothSpeedZ += (targetSpeedZ - this.smoothSpeedZ) * Math.min(1, dt * 7.5);
    const speedZ = this.smoothSpeedZ;

    // Lateral steering + mild crosswind push (reduced by sleigh & skills)
    const windPush = windX * 0.42 * mods.windDeflectMult;
    const targetXVel = input.steerX * GAME_CONFIG.flight.steerSpeed * mods.sleigh.stats.handlingMult + windPush;
    const targetYVel = input.steerY * GAME_CONFIG.flight.verticalSpeed * mods.sleigh.stats.handlingMult;

    const lerpRate = Math.min(1, dt * 8.5);
    this.smoothXVel += (targetXVel - this.smoothXVel) * lerpRate;
    this.smoothYVel += (targetYVel - this.smoothYVel) * lerpRate;

    // Gentle auto-return toward comfortable flight height when vertical input is idle
    let autoLevelY = 0;
    if (Math.abs(input.steerY) < 0.05) {
      autoLevelY = (GAME_CONFIG.flight.defaultY - this.position.y) * 0.75;
    }

    this.velocity.set(this.smoothXVel, this.smoothYVel + autoLevelY, speedZ);

    this.position.x += this.velocity.x * dt;
    this.position.y += this.velocity.y * dt;
    this.position.z += this.velocity.z * dt;

    // Clamp cleanly within safe village flight corridor
    if (this.position.x < GAME_CONFIG.flight.minX) {
      this.position.x = GAME_CONFIG.flight.minX;
      this.smoothXVel = Math.max(0, this.smoothXVel);
    } else if (this.position.x > GAME_CONFIG.flight.maxX) {
      this.position.x = GAME_CONFIG.flight.maxX;
      this.smoothXVel = Math.min(0, this.smoothXVel);
    }

    if (this.position.y < GAME_CONFIG.flight.minY) {
      this.position.y = GAME_CONFIG.flight.minY;
      this.smoothYVel = Math.max(0, this.smoothYVel);
    } else if (this.position.y > GAME_CONFIG.flight.maxY) {
      this.position.y = GAME_CONFIG.flight.maxY;
      this.smoothYVel = Math.min(0, this.smoothYVel);
    }

    // Expressive banking & pitch angles
    const targetBank = -input.steerX * 0.36;
    const targetPitch = -input.steerY * 0.16 + (this.boostActive ? -0.05 : 0);
    this.bankAngle += (targetBank - this.bankAngle) * Math.min(1, dt * 7);
    this.pitchAngle += (targetPitch - this.pitchAngle) * Math.min(1, dt * 7);
  }
}
