import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';

export type KrampusPhase = 'dormant' | 'foreshadow' | 'warning' | 'chasing' | 'stunned';

interface ShadowOrb {
  mesh: Mesh;
  pos: Vector3;
  vel: Vector3;
  age: number;
}

/**
 * Supernatural dark-fantasy Krampus boss stalker (non-gory, tall horned silhouette,
 * glowing crimson eyes & ember torch) with fair telegraphs and active Snow Shield stun counterplay!
 */
export class KrampusAI {
  private readonly root: TransformNode;
  private readonly body: TransformNode;
  private readonly orbMat: StandardMaterial;
  private readonly orbs: ShadowOrb[] = [];

  phase: KrampusPhase = 'dormant';
  private enabled = false;
  private timerToNextHunt = 999;
  private intervalSec = 40;
  private phaseTimer = 0;
  private attackTimer = 0;

  constructor(private readonly scene: Scene) {
    this.root = new TransformNode('krampusRoot', scene);
    this.body = new TransformNode('krampusBody', scene);
    this.body.parent = this.root;

    const cloakMat = new StandardMaterial('krampusCloakMat', scene);
    cloakMat.diffuseColor = new Color3(0.11, 0.08, 0.16);
    cloakMat.emissiveColor = new Color3(0.16, 0.04, 0.24);

    const hornMat = new StandardMaterial('krampusHornMat', scene);
    hornMat.diffuseColor = new Color3(0.28, 0.22, 0.26);
    hornMat.emissiveColor = new Color3(0.12, 0.05, 0.14);

    const eyeMat = new StandardMaterial('krampusEyeMat', scene);
    eyeMat.emissiveColor = new Color3(1.0, 0.12, 0.28);
    eyeMat.disableLighting = true;

    const emberMat = new StandardMaterial('krampusEmberMat', scene);
    emberMat.emissiveColor = new Color3(1.0, 0.42, 0.12);
    emberMat.disableLighting = true;

    const auraMat = new StandardMaterial('krampusAuraMat', scene);
    auraMat.emissiveColor = new Color3(0.68, 0.12, 0.95);
    auraMat.alpha = 0.24;
    auraMat.disableLighting = true;

    // Tall ominous tattered mantle
    const torso = MeshBuilder.CreateCylinder('krampusTorso', { diameterTop: 1.4, diameterBottom: 2.8, height: 4.8, tessellation: 8 }, scene);
    torso.material = cloakMat;
    torso.parent = this.body;

    // Broad hunched shoulders
    const shoulders = MeshBuilder.CreateBox('krampusShoulders', { width: 3.6, height: 1.1, depth: 1.6 }, scene);
    shoulders.position.y = 1.9;
    shoulders.material = cloakMat;
    shoulders.parent = this.body;

    // Head + curving goat horns
    const head = MeshBuilder.CreateSphere('krampusHead', { diameter: 1.45, segments: 10 }, scene);
    head.position.set(0, 2.95, 0.2);
    head.material = cloakMat;
    head.parent = this.body;

    for (const s of [-1, 1]) {
      const horn = MeshBuilder.CreateCylinder(`kHorn_${s}`, { diameterTop: 0.08, diameterBottom: 0.36, height: 2.2, tessellation: 7 }, scene);
      horn.position.set(s * 0.85, 3.9, 0.1);
      horn.rotation.z = s * -0.58;
      horn.rotation.x = -0.35;
      horn.material = hornMat;
      horn.parent = this.body;

      // Glowing crimson eyes
      const eye = MeshBuilder.CreateSphere(`kEye_${s}`, { diameter: 0.28, segments: 6 }, scene);
      eye.position.set(s * 0.32, 3.0, -0.58);
      eye.material = eyeMat;
      eye.parent = this.body;
    }

    // Blazing dark ember torch in raised hand
    const torchStick = MeshBuilder.CreateCylinder('kTorchStick', { diameter: 0.2, height: 2.4, tessellation: 6 }, scene);
    torchStick.position.set(2.1, 2.5, -0.4);
    torchStick.rotation.z = -0.25;
    torchStick.material = hornMat;
    torchStick.parent = this.body;

    const torchFlame = MeshBuilder.CreateSphere('kTorchFlame', { diameter: 1.1, segments: 8 }, scene);
    torchFlame.position.set(2.4, 3.7, -0.4);
    torchFlame.material = emberMat;
    torchFlame.parent = this.body;

    // Supernatural violet aura ring
    const aura = MeshBuilder.CreateTorus('kAura', { diameter: 5.2, thickness: 0.24, tessellation: 16 }, scene);
    aura.position.y = 0.5;
    aura.material = auraMat;
    aura.parent = this.body;

    this.orbMat = new StandardMaterial('krampusOrbMat', scene);
    this.orbMat.emissiveColor = new Color3(0.95, 0.16, 0.65);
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

  /**
   * Active counterplay! Firing Snow Shield Pulse while Krampus stalks stuns & banishes him!
   */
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
    // Update shadow orbs
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.age += dt;
      o.pos.addInPlace(o.vel.scale(dt));
      o.mesh.position.copyFrom(o.pos);
      o.mesh.scaling.setAll(1 + Math.sin(time * 20) * 0.14);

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

      // Loom dramatically ahead-and-side of Santa so he's clearly visible and banish-able!
      const swayX = Math.sin(time * 1.9) * 12;
      const target = new Vector3(
        sleighPos.x * 0.5 + swayX,
        sleighPos.y + 2.8 + Math.cos(time * 3.1) * 1.4,
        sleighPos.z + 18.5
      );
      Vector3.LerpToRef(this.root.position, target, Math.min(1, dt * 3.8), this.root.position);
      this.body.position.y = Math.sin(time * 5) * 0.4;
      this.body.rotation.z = Math.sin(time * 2.4) * 0.14;

      // Launch fair, telegraphed shadow fireball toward Santa's current lane
      if (this.attackTimer <= 0) {
        this.attackTimer = 2.15;
        const orbMesh = MeshBuilder.CreateSphere('krampusShadowOrb', { diameter: 2.1, segments: 10 }, this.scene);
        orbMesh.material = this.orbMat;
        const spawnPos = this.root.position.add(new Vector3(0, 1.5, -1.5));
        orbMesh.position.copyFrom(spawnPos);

        // Aim at Santa's lane with fair dodge time (~1.1s travel)
        const dir = sleighPos.subtract(spawnPos);
        const travelTime = 1.05;
        const vel = new Vector3(dir.x / travelTime, dir.y / travelTime, sleighSpeedZ - 16);
        this.orbs.push({ mesh: orbMesh, pos: spawnPos, vel, age: 0 });
      }

      if (this.phaseTimer <= 0) {
        this.phase = 'dormant';
        this.timerToNextHunt = this.intervalSec;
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
        this.root.setEnabled(false);
        this.body.rotation.set(0, 0, 0);
      }
    }
  }

  dispose(): void {
    this.clearOrbs();
    this.root.dispose(false, true);
  }
}
