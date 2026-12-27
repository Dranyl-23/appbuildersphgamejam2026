import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';

export type CameraMode = 'MENU_ORBIT' | 'WORKSHOP_SHOWCASE' | 'FLIGHT_FOLLOW';

/**
 * Smooth cinematic camera handling Live 3D Main Menu vista,
 * interactive drag-to-spin 3D Sleigh Workshop turntable (framed left of the dock),
 * and third-person arcade flight follow with swoop intro & impact FOV punch.
 */
export class CameraController {
  readonly camera: FreeCamera;
  private mode: CameraMode = 'MENU_ORBIT';
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private reducedShake = false;

  // Smooth lookAt tracking so mode changes glide instead of snapping
  private currentLookAt = new Vector3(0, 15, 20);
  private lookAtInitialized = false;

  // Cinematic flight launch swoop (1.15s glide from 3/4 vista right behind Santa's sleigh)
  private flightSwoopTimer = 0;
  private readonly flightSwoopDuration = 1.15;

  // Dynamic FOV kick for Boost exhilaration, Golden Parol drops & Krampus banishes
  private fovPunch = 0;

  // Interactive Workshop drag-to-spin state
  private workshopYaw = 0.65;
  private workshopPitch = 0.24;
  private workshopDragging = false;
  private workshopIdleAfterDrag = 2.0;

  constructor(scene: Scene) {
    this.camera = new FreeCamera('mainCam', new Vector3(12, 18, -14), scene);
    this.camera.minZ = 0.5;
    this.camera.maxZ = 460;
    this.camera.fov = 0.92;
  }

  setMode(mode: CameraMode, anchorPos?: Vector3): void {
    const prev = this.mode;
    this.mode = mode;

    if (mode === 'FLIGHT_FOLLOW' && prev !== 'FLIGHT_FOLLOW') {
      this.flightSwoopTimer = this.flightSwoopDuration;
      if (anchorPos) {
        // Place camera at the scenic 3/4 side-aft angle relative to the fresh flight spawn
        // so it sweeps smoothly behind Santa's sleigh over 1.15s!
        this.camera.position.set(anchorPos.x + 11.5, anchorPos.y + 4.2, anchorPos.z - 12.5);
        this.currentLookAt.set(anchorPos.x - 1.5, anchorPos.y + 0.6, anchorPos.z + 12);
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

  /** Brief FOV punch (positive widens for exhilaration, negative zooms briefly on dramatic banish) */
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
    boosting: boolean
  ): void {
    let targetPos: Vector3;
    let targetLookAt: Vector3;
    let targetFov = 0.94;
    let posLerpRate = 4.2;
    let lookLerpRate = 7.0;

    if (this.mode === 'MENU_ORBIT') {
      // Iconic open-vista composition: Santa, ornate filigree sleigh, and golden stardust ribbon
      // framed cleanly in the center-right sky above Snowflake Village & the Golden Parol!
      const sway = Math.sin(time * 0.24) * 1.8;
      targetPos = new Vector3(
        sleighPos.x + 12.2 + sway,
        sleighPos.y + 3.2 + Math.sin(time * 0.5) * 0.55,
        sleighPos.z - 14.8
      );
      targetLookAt = new Vector3(sleighPos.x - 5.8, sleighPos.y + 0.4, sleighPos.z + 15.0);
      targetFov = 0.9;
    } else if (this.mode === 'WORKSHOP_SHOWCASE') {
      // Auto-orbit gently when user isn't dragging (resumes smoothly 2s after drag release)
      if (!this.workshopDragging) {
        this.workshopIdleAfterDrag += dt;
        if (this.workshopIdleAfterDrag > 1.8) {
          this.workshopYaw += dt * 0.42;
        }
      }

      const dist = 14.6;
      const pivotZ = sleighPos.z + 2.35; // True center between sleigh hull and lead reindeer team
      const horizDist = Math.cos(this.workshopPitch) * dist;
      const camX = sleighPos.x + Math.sin(this.workshopYaw) * horizDist;
      const camY = sleighPos.y + 1.6 + Math.sin(this.workshopPitch) * dist;
      const camZ = pivotZ + Math.cos(this.workshopYaw) * horizDist;
      targetPos = new Vector3(camX, camY, camZ);

      // Compute camera-right horizontal vector so shifting lookAt right centers the entire sleigh + reindeer
      // squarely inside the unobstructed LEFT showcase stage (away from the right-docked Workshop panel!)
      const forwardX = sleighPos.x - camX;
      const forwardZ = pivotZ - camZ;
      const fLen = Math.hypot(forwardX, forwardZ) || 1;
      const rightX = forwardZ / fLen;
      const rightZ = -forwardX / fLen;
      const isNarrowViewport = typeof window !== 'undefined' && window.innerWidth <= 860;
      const screenRightShift = isNarrowViewport ? 0 : 2.15;

      targetLookAt = new Vector3(
        sleighPos.x + rightX * screenRightShift,
        sleighPos.y + (isNarrowViewport ? -0.4 : 1.05),
        pivotZ + rightZ * screenRightShift
      );
      targetFov = 0.84;
      posLerpRate = this.workshopDragging ? 14.0 : 6.0;
      lookLerpRate = this.workshopDragging ? 14.0 : 7.0;
    } else {
      // Crisp 3rd-person flight follow with cinematic launch swoop & boost exhilaration!
      const zBack = boosting ? 14.6 : 12.6;
      const basePos = new Vector3(
        sleighPos.x * 0.86 - bankAngle * 4.1,
        sleighPos.y + (boosting ? 6.4 : 6.8),
        sleighPos.z - zBack
      );
      const baseLook = new Vector3(
        sleighPos.x * 0.92,
        sleighPos.y - 1.5,
        sleighPos.z + 28
      );

      if (this.flightSwoopTimer > 0) {
        this.flightSwoopTimer = Math.max(0, this.flightSwoopTimer - dt);
        const u = this.flightSwoopTimer / this.flightSwoopDuration; // 1 -> 0
        const ease = u * u * (3 - 2 * u);
        // Sweeping side-arc entry behind Santa's sleigh
        targetPos = new Vector3(
          basePos.x + ease * 11.2,
          basePos.y - ease * 1.8,
          basePos.z + ease * 2.5
        );
        targetLookAt = new Vector3(
          baseLook.x - ease * 2.4,
          baseLook.y + ease * 1.8,
          baseLook.z - ease * 12
        );
        targetFov = 0.95 - ease * 0.08;
        posLerpRate = 6.5;
        lookLerpRate = 7.5;
      } else {
        targetPos = basePos;
        targetLookAt = baseLook;
        targetFov = boosting ? 1.14 : 0.95;
        posLerpRate = 8.5;
        lookLerpRate = 11.0;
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

    // Decay impact FOV punch smoothly back to 0
    this.fovPunch *= Math.pow(0.015, dt);
    if (Math.abs(this.fovPunch) < 0.001) this.fovPunch = 0;

    const finalFov = Math.max(0.72, Math.min(1.26, targetFov + this.fovPunch));
    this.camera.fov += (finalFov - this.camera.fov) * Math.min(1, dt * 7.5);
    this.camera.setTarget(this.currentLookAt);
  }
}
