import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';

export type CameraMode = 'MENU_ORBIT' | 'WORKSHOP_SHOWCASE' | 'FLIGHT_FOLLOW';

/**
 * Smooth 360-degree cinematic camera supporting:
 * - MENU_ORBIT: sweeping showcase circling Santa above the illuminated Filipino Christmas Plaza!
 * - WORKSHOP_SHOWCASE: interactive 360° drag-to-spin turntable offset cleanly left of the Workshop dock!
 * - FLIGHT_FOLLOW: agile 360° heading-locked Star Fox All-Range chase camera with launch swoop & FOV kick!
 */
export class CameraController {
  readonly camera: FreeCamera;
  private mode: CameraMode = 'MENU_ORBIT';
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private reducedShake = false;

  private currentLookAt = new Vector3(0, 15, 0);
  private lookAtInitialized = false;

  private flightSwoopTimer = 0;
  private readonly flightSwoopDuration = 1.05;
  private fovPunch = 0;

  private workshopYaw = 0.65;
  private workshopPitch = 0.24;
  private workshopDragging = false;
  private workshopIdleAfterDrag = 2.0;

  constructor(scene: Scene) {
    this.camera = new FreeCamera('mainCam', new Vector3(12, 20, -68), scene);
    this.camera.minZ = 0.5;
    this.camera.maxZ = 560;
    this.camera.fov = 0.94;
  }

  setMode(mode: CameraMode, anchorPos?: Vector3, heading = 0): void {
    const prev = this.mode;
    this.mode = mode;

    if (mode === 'FLIGHT_FOLLOW' && prev !== 'FLIGHT_FOLLOW') {
      this.flightSwoopTimer = this.flightSwoopDuration;
      if (anchorPos) {
        const fwdX = Math.sin(heading);
        const fwdZ = Math.cos(heading);
        const rightX = Math.cos(heading);
        const rightZ = -Math.sin(heading);
        this.camera.position.set(
          anchorPos.x - fwdX * 14 + rightX * 11,
          anchorPos.y + 5.2,
          anchorPos.z - fwdZ * 14 + rightZ * 11
        );
        this.currentLookAt.set(anchorPos.x + fwdX * 18, anchorPos.y + 0.4, anchorPos.z + fwdZ * 18);
        this.lookAtInitialized = true;
      }
    } else if (mode === 'WORKSHOP_SHOWCASE') {
      this.workshopYaw = 0.72;
      this.workshopPitch = 0.22;
      this.workshopDragging = false;
      this.workshopIdleAfterDrag = 2.0;
    }
  }

  setReducedShake(reduced: boolean): void {
    this.reducedShake = reduced;
  }

  addShake(intensity: number, duration: number): void {
    if (this.reducedShake) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  addFovPunch(delta: number): void {
    if (this.reducedShake) return;
    this.fovPunch = Math.max(-0.12, Math.min(0.14, this.fovPunch + delta));
  }

  setWorkshopDragging(dragging: boolean): void {
    this.workshopDragging = dragging;
    if (dragging) {
      this.workshopIdleAfterDrag = 0;
    }
  }

  dragWorkshopOrbit(deltaX: number, deltaY: number): void {
    if (this.mode !== 'WORKSHOP_SHOWCASE') return;
    this.workshopYaw -= deltaX * 0.0095;
    this.workshopPitch = Math.max(-0.08, Math.min(0.62, this.workshopPitch + deltaY * 0.0065));
    this.workshopIdleAfterDrag = 0;
  }

  update(
    dt: number,
    time: number,
    sleighPos: Vector3,
    bankAngle: number,
    boosting: boolean,
    heading = 0
  ): void {
    let targetPos: Vector3;
    let targetLookAt: Vector3;
    let targetFov = 0.95;
    let posLerpRate = 5.5;
    let lookLerpRate = 8.5;

    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);
    const rightX = Math.cos(heading);
    const rightZ = -Math.sin(heading);

    if (this.mode === 'MENU_ORBIT') {
      // Sweeping 3/4 scenic hero view following Santa circling the Illuminated Barrio Plaza!
      const sideSwing = 11.5 + Math.sin(time * 0.35) * 2.2;
      targetPos = new Vector3(
        sleighPos.x - fwdX * 14.5 + rightX * sideSwing,
        sleighPos.y + 4.0 + Math.sin(time * 0.5) * 0.6,
        sleighPos.z - fwdZ * 14.5 + rightZ * sideSwing
      );
      targetLookAt = new Vector3(
        sleighPos.x + fwdX * 12.0 - rightX * 5.2,
        sleighPos.y - 0.5,
        sleighPos.z + fwdZ * 12.0 - rightZ * 5.2
      );
      targetFov = 0.92;
      posLerpRate = 4.2;
      lookLerpRate = 6.0;
    } else if (this.mode === 'WORKSHOP_SHOWCASE') {
      if (!this.workshopDragging) {
        this.workshopIdleAfterDrag += dt;
        if (this.workshopIdleAfterDrag > 1.8) {
          this.workshopYaw += dt * 0.42;
        }
      }

      const dist = 15.2;
      const pivotX = sleighPos.x + fwdX * 2.35;
      const pivotZ = sleighPos.z + fwdZ * 2.35;
      const horizDist = Math.cos(this.workshopPitch) * dist;
      const camX = pivotX + Math.sin(this.workshopYaw) * horizDist;
      const camY = sleighPos.y + 1.8 + Math.sin(this.workshopPitch) * dist;
      const camZ = pivotZ + Math.cos(this.workshopYaw) * horizDist;
      targetPos = new Vector3(camX, camY, camZ);

      const cfX = pivotX - camX;
      const cfZ = pivotZ - camZ;
      const fLen = Math.hypot(cfX, cfZ) || 1;
      const crX = cfZ / fLen;
      const crZ = -cfX / fLen;
      const isNarrowViewport = typeof window !== 'undefined' && window.innerWidth <= 860;
      const screenRightShift = isNarrowViewport ? 0 : 2.15;

      targetLookAt = new Vector3(
        pivotX + crX * screenRightShift,
        sleighPos.y + (isNarrowViewport ? -0.4 : 1.05),
        pivotZ + crZ * screenRightShift
      );
      targetFov = 0.84;
      posLerpRate = this.workshopDragging ? 14.0 : 6.0;
      lookLerpRate = this.workshopDragging ? 14.0 : 7.0;
    } else {
      // Crisp 360° All-Range Chase Camera locked behind Santa's heading vector!
      const zBack = boosting ? 15.8 : 13.4;
      const sideLag = -bankAngle * 5.2;
      const basePos = new Vector3(
        sleighPos.x - fwdX * zBack + rightX * sideLag,
        sleighPos.y + (boosting ? 6.4 : 7.0),
        sleighPos.z - fwdZ * zBack + rightZ * sideLag
      );
      const baseLook = new Vector3(
        sleighPos.x + fwdX * 28,
        sleighPos.y - 1.6,
        sleighPos.z + fwdZ * 28
      );

      if (this.flightSwoopTimer > 0) {
        this.flightSwoopTimer = Math.max(0, this.flightSwoopTimer - dt);
        const u = this.flightSwoopTimer / this.flightSwoopDuration;
        const ease = u * u * (3 - 2 * u);
        targetPos = new Vector3(
          basePos.x + rightX * ease * 10.5,
          basePos.y - ease * 1.6,
          basePos.z + rightZ * ease * 10.5
        );
        targetLookAt = baseLook;
        targetFov = 0.95 - ease * 0.08;
        posLerpRate = 6.5;
        lookLerpRate = 8.0;
      } else {
        targetPos = basePos;
        targetLookAt = baseLook;
        targetFov = boosting ? 1.15 : 0.96;
        posLerpRate = 8.8;
        lookLerpRate = 11.5;
      }
    }

    const posAlpha = Math.min(1, dt * posLerpRate);
    Vector3.LerpToRef(this.camera.position, targetPos, posAlpha, this.camera.position);

    if (!this.lookAtInitialized) {
      this.currentLookAt.copyFrom(targetLookAt);
      this.lookAtInitialized = true;
    } else {
      const lookAlpha = Math.min(1, dt * lookLerpRate);
      Vector3.LerpToRef(this.currentLookAt, targetLookAt, lookAlpha, this.currentLookAt);
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const decay = this.shakeTimer > 0 ? this.shakeIntensity : 0;
      this.camera.position.x += (Math.random() - 0.5) * decay;
      this.camera.position.y += (Math.random() - 0.5) * decay;
    }

    this.fovPunch *= Math.pow(0.015, dt);
    if (Math.abs(this.fovPunch) < 0.001) this.fovPunch = 0;

    const finalFov = Math.max(0.72, Math.min(1.26, targetFov + this.fovPunch));
    this.camera.fov += (finalFov - this.camera.fov) * Math.min(1, dt * 7.5);
    this.camera.setTarget(this.currentLookAt);
  }
}
