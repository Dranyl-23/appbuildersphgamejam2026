import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';

export type CameraMode = 'MENU_ORBIT' | 'WORKSHOP_SHOWCASE' | 'FLIGHT_FOLLOW';

/**
 * Smooth cinematic camera handling Live 3D Main Menu orbit,
 * 3D Sleigh Workshop turntable showcase, and third-person arcade flight follow.
 */
export class CameraController {
  readonly camera: FreeCamera;
  private mode: CameraMode = 'MENU_ORBIT';
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private reducedShake = false;

  constructor(scene: Scene) {
    this.camera = new FreeCamera('mainCam', new Vector3(0, 22, -16), scene);
    this.camera.minZ = 0.5;
    this.camera.maxZ = 460;
    this.camera.fov = 0.94;
  }

  setMode(mode: CameraMode): void {
    this.mode = mode;
  }

  setReducedShake(reduced: boolean): void {
    this.reducedShake = reduced;
  }

  addShake(intensity: number, duration: number): void {
    if (this.reducedShake) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  update(
    dt: number,
    time: number,
    sleighPos: Vector3,
    bankAngle: number,
    boosting: boolean
  ): void {
    let targetPos: Vector3;
    let lookAt: Vector3;
    let targetFov = 0.94;

    if (this.mode === 'MENU_ORBIT') {
      // Iconic og-image.jpg composition: shifts Santa, curved gold filigree sleigh, and sweeping stardust ribbon
      // cleanly into the open center-right sky above the glowing cobblestone Snowflake Village & Golden Parol!
      const sway = Math.sin(time * 0.24) * 1.8;
      targetPos = new Vector3(
        sleighPos.x + 12.2 + sway,
        sleighPos.y + 3.2 + Math.sin(time * 0.5) * 0.55,
        sleighPos.z - 14.8
      );
      lookAt = new Vector3(sleighPos.x - 5.8, sleighPos.y + 0.4, sleighPos.z + 15.0);
      targetFov = 0.9;
    } else if (this.mode === 'WORKSHOP_SHOWCASE') {
      // Heroic close-up 3/4 turntable for inspecting sleigh skins!
      const angle = time * 0.55;
      targetPos = new Vector3(
        sleighPos.x + Math.sin(angle) * 10.2,
        sleighPos.y + 3.2,
        sleighPos.z + Math.cos(angle) * 10.2 + 1.5
      );
      lookAt = new Vector3(sleighPos.x, sleighPos.y + 1.1, sleighPos.z + 1.8);
      targetFov = 0.8;
    } else {
      // Crisp 3rd-person flight follow: keeps sleigh lower-middle & chimneys/halo super readable!
      const zBack = boosting ? 14.2 : 12.6;
      targetPos = new Vector3(
        sleighPos.x * 0.86 - bankAngle * 3.8,
        sleighPos.y + 6.8,
        sleighPos.z - zBack
      );
      lookAt = new Vector3(
        sleighPos.x * 0.92,
        sleighPos.y - 1.5,
        sleighPos.z + 28
      );
      targetFov = boosting ? 1.1 : 0.95;
    }

    const lerpFactor = Math.min(1, dt * (this.mode === 'FLIGHT_FOLLOW' ? 8.0 : 4.0));
    Vector3.LerpToRef(this.camera.position, targetPos, lerpFactor, this.camera.position);

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const decay = this.shakeTimer > 0 ? this.shakeIntensity : 0;
      this.camera.position.x += (Math.random() - 0.5) * decay;
      this.camera.position.y += (Math.random() - 0.5) * decay;
    }

    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
    this.camera.setTarget(lookAt);
  }
}
