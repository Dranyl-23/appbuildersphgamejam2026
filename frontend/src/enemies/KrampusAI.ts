import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Curve3 } from '@babylonjs/core/Maths/math.path';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import type { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import '@babylonjs/core/Particles/particleSystemComponent';

export type KrampusPhase = 'dormant' | 'foreshadow' | 'warning' | 'chasing' | 'stunned';

interface ShadowOrb {
  mesh: Mesh;
  pos: Vector3;
  vel: Vector3;
  age: number;
}

/**
 * Supernatural dark-fantasy Krampus boss stalker with sculpted curved horns,
 * articulated flapping shadow wings, blazing ember torch + crimson PointLight,
 * swirling smoke particle aura, and active Snow Shield banish counterplay!
 */
export class KrampusAI {
  private readonly root: TransformNode;
  private readonly body: TransformNode;
  private readonly leftWing: TransformNode;
  private readonly rightWing: TransformNode;
  private readonly torchFlame: Mesh;
  private readonly krampusLight: PointLight;
  private readonly smokeAura: ParticleSystem;
  private readonly orbMat: StandardMaterial;
  private readonly orbs: ShadowOrb[] = [];

  phase: KrampusPhase = 'dormant';
  private enabled = false;
  private timerToNextHunt = 999;
  private intervalSec = 40;
  private phaseTimer = 0;
  private attackTimer = 0;

  constructor(private readonly scene: Scene, smokeTex: DynamicTexture) {
    this.root = new TransformNode('krampusRoot', scene);
    this.body = new TransformNode('krampusBody', scene);
    this.body.parent = this.root;

    const cloakMat = new PBRMaterial('krampusCloakPbr', scene);
    cloakMat.albedoColor = new Color3(0.09, 0.06, 0.14);
    cloakMat.emissiveColor = new Color3(0.14, 0.03, 0.22);
    cloakMat.metallic = 0.22;
    cloakMat.roughness = 0.78;

    const wingMat = new PBRMaterial('krampusWingPbr', scene);
    wingMat.albedoColor = new Color3(0.12, 0.05, 0.18);
    wingMat.emissiveColor = new Color3(0.24, 0.04, 0.34);
    wingMat.metallic = 0.15;
    wingMat.roughness = 0.65;
    wingMat.alpha = 0.92;

    const hornMat = new PBRMaterial('krampusHornPbr', scene);
    hornMat.albedoColor = new Color3(0.26, 0.2, 0.24);
    hornMat.metallic = 0.35;
    hornMat.roughness = 0.45;

    const eyeMat = new StandardMaterial('krampusEyeMat', scene);
    eyeMat.emissiveColor = new Color3(1.0, 0.14, 0.24);
    eyeMat.disableLighting = true;

    const emberMat = new StandardMaterial('krampusEmberMat', scene);
    emberMat.emissiveColor = new Color3(1.0, 0.45, 0.1);
    emberMat.disableLighting = true;

    const auraMat = new StandardMaterial('krampusAuraMat', scene);
    auraMat.emissiveColor = new Color3(0.72, 0.14, 0.98);
    auraMat.alpha = 0.32;
    auraMat.disableLighting = true;

    // Sculpted towering torso & tattered cloak
    const torso = MeshBuilder.CreateCylinder('krampusTorso', { diameterTop: 1.5, diameterBottom: 3.1, height: 5.0, tessellation: 12 }, scene);
    torso.material = cloakMat;
    torso.parent = this.body;

    const shoulders = MeshBuilder.CreateCapsule('krampusShoulders', { radius: 0.72, height: 3.8, tessellation: 12 }, scene);
    shoulders.rotation.z = Math.PI / 2;
    shoulders.position.y = 1.95;
    shoulders.material = cloakMat;
    shoulders.parent = this.body;

    const head = MeshBuilder.CreateSphere('krampusHead', { diameter: 1.48, segments: 14 }, scene);
    head.scaling = new Vector3(0.92, 1.08, 1.05);
    head.position.set(0, 3.05, 0.15);
    head.material = cloakMat;
    head.parent = this.body;

    // Sweeping Curved Dark-Fantasy Ram Horns (CreateTube!)
    for (const s of [-1, 1]) {
      const hornCurve = Curve3.CreateCatmullRomSpline(
        [
          new Vector3(s * 0.45, 3.55, 0.1),
          new Vector3(s * 1.15, 4.45, -0.1),
          new Vector3(s * 1.75, 4.15, 0.55),
          new Vector3(s * 1.48, 3.35, 0.85)
        ],
        10
      );
      const horn = MeshBuilder.CreateTube(
        `kHornCurved_${s}`,
        {
          path: hornCurve.getPoints(),
          radiusFunction: (i) => Math.max(0.05, 0.22 * (1 - i / 12)),
          tessellation: 8
        },
        scene
      );
      horn.material = hornMat;
      horn.parent = this.body;

      const eye = MeshBuilder.CreateSphere(`kEye_${s}`, { diameter: 0.28, segments: 8 }, scene);
      eye.position.set(s * 0.34, 3.12, -0.6);
      eye.material = eyeMat;
      eye.parent = this.body;
    }

    // Articulated Flapping Shadow Wings!
    const buildWing = (side: number): TransformNode => {
      const pivot = new TransformNode(`kWingPivot_${side}`, scene);
      pivot.position.set(side * 1.25, 2.0, 0.45);
      pivot.parent = this.body;

      const membrane = MeshBuilder.CreateBox(`kWingMembrane_${side}`, { width: 4.8, height: 2.6, depth: 0.14 }, scene);
      membrane.position.set(side * 2.4, 0.4, 0.2);
      membrane.rotation.z = side * 0.18;
      membrane.material = wingMat;
      membrane.parent = pivot;

      const spar = MeshBuilder.CreateCylinder(`kWingSpar_${side}`, { diameter: 0.18, height: 5.0, tessellation: 6 }, scene);
      spar.rotation.z = Math.PI / 2 - side * 0.18;
      spar.position.set(side * 2.4, 1.45, 0.16);
      spar.material = hornMat;
      spar.parent = pivot;

      return pivot;
    };
    this.leftWing = buildWing(-1);
    this.rightWing = buildWing(1);

    // Blazing Ember Torch + Real Crimson PointLight!
    const torchStick = MeshBuilder.CreateCylinder('kTorchStick', { diameter: 0.22, height: 2.6, tessellation: 8 }, scene);
    torchStick.position.set(2.2, 2.5, -0.45);
    torchStick.rotation.z = -0.25;
    torchStick.material = hornMat;
    torchStick.parent = this.body;

    this.torchFlame = MeshBuilder.CreateSphere('kTorchFlame', { diameter: 1.15, segments: 10 }, scene);
    this.torchFlame.position.set(2.5, 3.85, -0.45);
    this.torchFlame.material = emberMat;
    this.torchFlame.parent = this.body;

    this.krampusLight = new PointLight('krampusCrimsonLight', new Vector3(0, 2.5, -1.5), scene);
    this.krampusLight.diffuse = new Color3(1.0, 0.15, 0.42);
    this.krampusLight.intensity = 0;
    this.krampusLight.range = 28;
    this.krampusLight.parent = this.body;

    const aura = MeshBuilder.CreateTorus('kAura', { diameter: 5.6, thickness: 0.22, tessellation: 20 }, scene);
    aura.position.y = 0.5;
    aura.material = auraMat;
    aura.parent = this.body;

    // Swirling Supernatural Dark-Violet Smoke Trail!
    const smokeEmitter = MeshBuilder.CreateBox('kSmokeEmitter', { size: 0.2 }, scene);
    smokeEmitter.isVisible = false;
    smokeEmitter.parent = this.body;
    this.smokeAura = new ParticleSystem('krampusSmokeAura', 140, scene);
    this.smokeAura.particleTexture = smokeTex;
    this.smokeAura.emitter = smokeEmitter;
    this.smokeAura.minEmitBox = new Vector3(-1.4, -1.5, -0.5);
    this.smokeAura.maxEmitBox = new Vector3(1.4, 2.2, 1.0);
    this.smokeAura.color1 = new Color4(0.62, 0.12, 0.92, 0.6);
    this.smokeAura.color2 = new Color4(0.95, 0.15, 0.35, 0.45);
    this.smokeAura.colorDead = new Color4(0.08, 0.02, 0.14, 0);
    this.smokeAura.minSize = 0.9;
    this.smokeAura.maxSize = 2.4;
    this.smokeAura.minLifeTime = 0.6;
    this.smokeAura.maxLifeTime = 1.3;
    this.smokeAura.emitRate = 48;
    this.smokeAura.direction1 = new Vector3(-1.2, 1.5, 2.5);
    this.smokeAura.direction2 = new Vector3(1.2, 3.2, 5.0);

    this.orbMat = new StandardMaterial('krampusOrbMat', scene);
    this.orbMat.emissiveColor = new Color3(1.0, 0.18, 0.68);
    this.orbMat.disableLighting = true;

    this.root.setEnabled(false);
  }

  reset(enabled: boolean, firstAtSec: number, intervalSec: number): void {
    this.enabled = enabled;
    this.phase = 'dormant';
    this.timerToNextHunt = firstAtSec;
    this.intervalSec = intervalSec;
    this.phaseTimer = 0;
    this.attackTimer = 0;
    this.krampusLight.intensity = 0;
    this.smokeAura.stop();
    this.root.setEnabled(false);
    this.clearOrbs();
  }

  private clearOrbs(): void {
    for (const o of this.orbs) o.mesh.dispose();
    this.orbs.length = 0;
  }

  getIntensity(): number {
    if (this.phase === 'foreshadow') return 0.55;
    if (this.phase === 'warning') return 0.85;
    if (this.phase === 'chasing') return 1.0;
    return 0;
  }

  canBeBanished(sleighPos: Vector3, pulseRadius: number): boolean {
    if (this.phase !== 'chasing' && this.phase !== 'warning') return false;
    return Vector3.Distance(sleighPos, this.root.position) <= pulseRadius;
  }

  tryBanish(sleighPos: Vector3, pulseRadius: number): boolean {
    if (!this.canBeBanished(sleighPos, pulseRadius)) return false;
    this.phase = 'stunned';
    this.phaseTimer = 2.0;
    this.clearOrbs();
    return true;
  }

  update(
    dt: number,
    time: number,
    sleighPos: Vector3,
    sleighSpeedZ: number,
    callbacks: {
      onForeshadow: () => void;
      onChaseStart: () => void;
      onHitPlayer: () => void;
      onEscaped: () => void;
    }
  ): void {
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.age += dt;
      o.pos.addInPlace(o.vel.scale(dt));
      o.mesh.position.copyFrom(o.pos);
      o.mesh.scaling.setAll(1 + Math.sin(time * 22) * 0.16);

      if (Vector3.Distance(o.pos, sleighPos) < 2.9) {
        o.mesh.dispose();
        this.orbs.splice(i, 1);
        callbacks.onHitPlayer();
        continue;
      }
      if (o.age > 3.2 || o.pos.z < sleighPos.z - 16) {
        o.mesh.dispose();
        this.orbs.splice(i, 1);
      }
    }

    if (!this.enabled) return;

    // Dramatic wing flap & torch flicker whenever Krampus is visible
    if (this.root.isEnabled()) {
      const flap = Math.sin(time * 6.5) * 0.52;
      this.leftWing.rotation.y = -0.25 + flap;
      this.rightWing.rotation.y = 0.25 - flap;
      this.torchFlame.scaling.setAll(0.9 + Math.sin(time * 32) * 0.18);
    }

    if (this.phase === 'dormant') {
      this.timerToNextHunt -= dt;
      if (this.timerToNextHunt <= 0) {
        this.phase = 'foreshadow';
        this.phaseTimer = 3.2;
        callbacks.onForeshadow();
      }
      return;
    }

    if (this.phase === 'foreshadow') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'warning';
        this.phaseTimer = 2.0;
        this.root.setEnabled(true);
        this.krampusLight.intensity = 2.4;
        this.smokeAura.start();
        this.root.position.set(sleighPos.x + 14, sleighPos.y + 8, sleighPos.z + 28);
        callbacks.onChaseStart();
      }
      return;
    }

    if (this.phase === 'warning') {
      this.phaseTimer -= dt;
      const target = new Vector3(sleighPos.x * 0.6, sleighPos.y + 3.5, sleighPos.z + 20);
      Vector3.LerpToRef(this.root.position, target, Math.min(1, dt * 3.5), this.root.position);
      this.body.rotation.y = Math.sin(time * 3) * 0.2;
      if (this.phaseTimer <= 0) {
        this.phase = 'chasing';
        this.phaseTimer = 13.5;
        this.attackTimer = 1.6;
      }
      return;
    }

    if (this.phase === 'chasing') {
      this.phaseTimer -= dt;
      this.attackTimer -= dt;

      const swayX = Math.sin(time * 1.9) * 12;
      const target = new Vector3(
        sleighPos.x * 0.5 + swayX,
        sleighPos.y + 2.8 + Math.cos(time * 3.1) * 1.4,
        sleighPos.z + 18.5
      );
      Vector3.LerpToRef(this.root.position, target, Math.min(1, dt * 3.8), this.root.position);
      this.body.position.y = Math.sin(time * 5) * 0.42;
      this.body.rotation.z = Math.sin(time * 2.4) * 0.14;

      if (this.attackTimer <= 0) {
        this.attackTimer = 2.15;
        const orbMesh = MeshBuilder.CreateSphere('krampusShadowOrb', { diameter: 2.1, segments: 12 }, this.scene);
        orbMesh.material = this.orbMat;
        const spawnPos = this.root.position.add(new Vector3(0, 1.5, -1.5));
        orbMesh.position.copyFrom(spawnPos);

        const dir = sleighPos.subtract(spawnPos);
        const travelTime = 1.05;
        const vel = new Vector3(dir.x / travelTime, dir.y / travelTime, sleighSpeedZ - 16);
        this.orbs.push({ mesh: orbMesh, pos: spawnPos, vel, age: 0 });
      }

      if (this.phaseTimer <= 0) {
        this.phase = 'dormant';
        this.timerToNextHunt = this.intervalSec;
        this.krampusLight.intensity = 0;
        this.smokeAura.stop();
        this.root.setEnabled(false);
        this.clearOrbs();
        callbacks.onEscaped();
      }
      return;
    }

    if (this.phase === 'stunned') {
      this.phaseTimer -= dt;
      this.root.position.y += dt * 16;
      this.root.position.z += dt * 36;
      this.body.rotation.y += dt * 12;
      if (this.phaseTimer <= 0) {
        this.phase = 'dormant';
        this.timerToNextHunt = this.intervalSec;
        this.krampusLight.intensity = 0;
        this.smokeAura.stop();
        this.root.setEnabled(false);
        this.body.rotation.set(0, 0, 0);
      }
    }
  }

  dispose(): void {
    this.clearOrbs();
    this.smokeAura.dispose();
    this.krampusLight.dispose();
    this.root.dispose(false, true);
  }
}
