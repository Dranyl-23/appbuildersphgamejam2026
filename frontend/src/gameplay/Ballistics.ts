import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { GAME_CONFIG } from '../app/GameConfig';

export const CHIMNEY_TARGET_Y = 9.9;

export interface BallisticPreviewResult {
  points: Vector3[];
  landingPoint: Vector3;
  flightTimeSec: number;
}

/**
 * Computes initial projectile velocity from the sleigh's current motion so gifts arc
 * smoothly ahead of Santa into the player's visual sweet spot.
 */
export function computeGiftLaunchVelocity(sleighVelocity: Vector3): Vector3 {
  return new Vector3(
    sleighVelocity.x * 0.55,
    3.6, // slight upward lob for a readable celebratory parabola
    Math.max(18, sleighVelocity.z * 0.96 + 4.5)
  );
}

/**
 * Deterministic Euler step shared identically by trajectory preview AND live projectiles.
 */
export function stepBallisticState(
  pos: Vector3,
  vel: Vector3,
  windX: number,
  windDeflectMult: number,
  dt: number
): void {
  const windAccelX = windX * 1.15 * windDeflectMult;
  vel.x += windAccelX * dt;
  vel.y += GAME_CONFIG.gravity * dt;
  pos.x += vel.x * dt;
  pos.y += vel.y * dt;
  pos.z += vel.z * dt;
}

/**
 * Simulates the exact trajectory arc until reaching rooftop chimney plane (`CHIMNEY_TARGET_Y`).
 */
export function simulateBallisticArc(
  startPos: Vector3,
  launchVel: Vector3,
  windX: number,
  windDeflectMult: number,
  targetY = CHIMNEY_TARGET_Y,
  stepDt = 0.04,
  maxSteps = 45
): BallisticPreviewResult {
  const pos = startPos.clone();
  const vel = launchVel.clone();
  const points: Vector3[] = [pos.clone()];
  let elapsed = 0;

  for (let i = 0; i < maxSteps; i++) {
    const prevPos = pos.clone();
    stepBallisticState(pos, vel, windX, windDeflectMult, stepDt);
    elapsed += stepDt;

    if (pos.y <= targetY && vel.y < 0) {
      const denom = prevPos.y - pos.y;
      const frac = denom > 0.0001 ? Math.max(0, Math.min(1, (prevPos.y - targetY) / denom)) : 1;
      const exactLanding = Vector3.Lerp(prevPos, pos, frac);
      exactLanding.y = targetY;
      points.push(exactLanding);
      return {
        points,
        landingPoint: exactLanding,
        flightTimeSec: elapsed - stepDt * (1 - frac)
      };
    }

    points.push(pos.clone());
  }

  const fallback = pos.clone();
  fallback.y = targetY;
  return {
    points,
    landingPoint: fallback,
    flightTimeSec: elapsed
  };
}
