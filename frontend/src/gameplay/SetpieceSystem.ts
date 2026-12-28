import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';

import { GAME_CONFIG } from '../app/GameConfig';
import type { ModelManager } from '../graphics/ModelManager';

interface AuroraRing {
  root: TransformNode;
  torus: Mesh;
  active: boolean;
  collected: boolean;
}

interface LightningPillar {
  root: TransformNode;
  telegraphRing: Mesh;
  telegraphMat: StandardMaterial;
  boltMesh: Mesh;
  boltMat: StandardMaterial;
  active: boolean;
  x: number;
  z: number;
  timer: number;
  struck: boolean;
  hitPlayer: boolean;
  grazed: boolean;
}

type PowerUpKind = 'fever_star' | 'repair_heart';

interface PowerUpOrb {
  root: TransformNode;
  core: Mesh;
  ring: Mesh;
  mat: StandardMaterial;
  kind: PowerUpKind;
  active: boolean;
}

/**
 * Dynamic 360-Degree Barrio Setpieces:
 * 1. Real 3D PHILIPPINE JEEPNEY (`jeepney.glb`) decked in glowing Christmas lights driving
 *    continuously around the circular Barrio Plaza loop (`radius = 36m`) — drop ANY gift on it
 *    for a massive `+1,200 NOCHE BUENA JEEPNEY!` bonus!
 * 2. 3D Aurora Boost Ring Slalom Curves floating across high/low altitude around the plaza!
 * 3. Telegraphed Blizzard Lightning Pillars striking ahead of Santa's flight vector!
 * 4. Mid-Air Power-Up Orbs (Overdrive Star & Repair Heart) hovering above risky spots!
 */
export class SetpieceSystem {
  private readonly root: TransformNode;
  private readonly rings: AuroraRing[] = [];
  private readonly ringMat: StandardMaterial;
  private readonly lightningPillars: LightningPillar[] = [];
  private readonly powerUps: PowerUpOrb[] = [];

  // Real 3D Noche Buena Philippine Jeepney circling the Plaza Loop!
  private readonly jeepneyRoot: TransformNode;
  private readonly jeepneyFallback: TransformNode;
  private readonly jeepneyBeacon: Mesh;
  private jeepneyAngle = 0.6;
  private jeepneyDeliveredCooldown = 0;
  readonly trainTargetWorldPos = new Vector3(36, 9.6, 0);

  private ringCooldown = 4.5;
  private ringChainCount = 0;
  private lightningCooldown = 6.0;
  private lightningIntensity = 0.45;
  private powerUpCooldown = 14.0;

  constructor(
    scene: Scene,
    private readonly models?: ModelManager
  ) {
    this.root = new TransformNode('setpiecesRoot', scene);

    // 1. Aurora Boost Rings (3-ring curved 3D slalom!)
    this.ringMat = new StandardMaterial('auroraBoostRingMat', scene);
    this.ringMat.emissiveColor = new Color3(0.28, 0.96, 0.88);
    this.ringMat.diffuseColor = Color3.Black();
    this.ringMat.alpha = 0.88;
    this.ringMat.disableLighting = true;

    for (let i = 0; i < 3; i++) {
      const rRoot = new TransformNode(`auroraRing_${i}`, scene);
      rRoot.parent = this.root;

      const torus = MeshBuilder.CreateTorus(`aRingTorus_${i}`, { diameter: 9.2, thickness: 0.42, tessellation: 28 }, scene);
      torus.rotation.x = Math.PI / 2;
      torus.material = this.ringMat;
      torus.parent = rRoot;

      const inner = MeshBuilder.CreateTorus(`aRingInner_${i}`, { diameter: 7.4, thickness: 0.14, tessellation: 24 }, scene);
      inner.rotation.x = Math.PI / 2;
      inner.material = this.ringMat;
      inner.parent = rRoot;

      rRoot.setEnabled(false);
      this.rings.push({ root: rRoot, torus, active: false, collected: false });
    }

    // 2. Telegraphed Blizzard Lightning Pillars
    for (let i = 0; i < 3; i++) {
      const pRoot = new TransformNode(`lightningPillar_${i}`, scene);
      pRoot.parent = this.root;

      const telegraphMat = new StandardMaterial(`lTelegraphMat_${i}`, scene);
      telegraphMat.emissiveColor = new Color3(0.42, 0.88, 1.0);
      telegraphMat.diffuseColor = Color3.Black();
      telegraphMat.alpha = 0.72;
      telegraphMat.disableLighting = true;

      const telegraphRing = MeshBuilder.CreateTorus(
        `lTeleRing_${i}`,
        { diameter: 7.8, thickness: 0.36, tessellation: 22 },
        scene
      );
      telegraphRing.position.y = 15.5;
      telegraphRing.material = telegraphMat;
      telegraphRing.parent = pRoot;

      const boltMat = new StandardMaterial(`lBoltMat_${i}`, scene);
      boltMat.emissiveColor = new Color3(0.86, 0.96, 1.0);
      boltMat.diffuseColor = Color3.Black();
      boltMat.alpha = 0.95;
      boltMat.disableLighting = true;

      const boltMesh = MeshBuilder.CreateCylinder(
        `lBolt_${i}`,
        { diameterTop: 2.2, diameterBottom: 3.0, height: 42, tessellation: 8 },
        scene
      );
      boltMesh.position.y = 21;
      boltMesh.material = boltMat;
      boltMesh.isVisible = false;
      boltMesh.parent = pRoot;

      pRoot.setEnabled(false);
      this.lightningPillars.push({
        root: pRoot,
        telegraphRing,
        telegraphMat,
        boltMesh,
        boltMat,
        active: false,
        x: 0,
        z: 0,
        timer: 0,
        struck: false,
        hitPlayer: false,
        grazed: false
      });
    }

    // 3. Mid-Air Power-Up Orbs
    for (let i = 0; i < 2; i++) {
      const uRoot = new TransformNode(`powerUpOrb_${i}`, scene);
      uRoot.parent = this.root;

      const mat = new StandardMaterial(`powerUpMat_${i}`, scene);
      mat.emissiveColor = new Color3(1.0, 0.86, 0.24);
      mat.diffuseColor = Color3.Black();
      mat.disableLighting = true;

      const core = MeshBuilder.CreatePolyhedron(`pUpCore_${i}`, { type: 1, size: 1.1 }, scene);
      core.material = mat;
      core.parent = uRoot;

      const ring = MeshBuilder.CreateTorus(`pUpRing_${i}`, { diameter: 3.8, thickness: 0.16, tessellation: 20 }, scene);
      ring.material = mat;
      ring.parent = uRoot;

      uRoot.setEnabled(false);
      this.powerUps.push({ root: uRoot, core, ring, mat, kind: 'fever_star', active: false });
    }

    // 4. Real 3D Noche Buena Philippine Jeepney circling the Plaza Loop!
    this.jeepneyRoot = new TransformNode('nocheBuenaJeepneyRoot', scene);
    this.jeepneyRoot.parent = this.root;

    this.jeepneyFallback = new TransformNode('jeepneyFallback', scene);
    this.jeepneyFallback.parent = this.jeepneyRoot;
    const jFallbackMat = new StandardMaterial('jeepFallbackMat', scene);
    jFallbackMat.emissiveColor = new Color3(0.9, 0.22, 0.28);
    const jBox = MeshBuilder.CreateBox('jeepFallbackBox', { width: 3.4, height: 3.2, depth: 9.2 }, scene);
    jBox.position.y = 1.8;
    jBox.material = jFallbackMat;
    jBox.parent = this.jeepneyFallback;

    const beaconMat = new StandardMaterial('jeepneyTargetBeaconMat', scene);
    beaconMat.emissiveColor = new Color3(1.0, 0.88, 0.28);
    beaconMat.diffuseColor = Color3.Black();
    beaconMat.disableLighting = true;

    this.jeepneyBeacon = MeshBuilder.CreateTorus('jeepneyTargetBeacon', { diameter: 5.8, thickness: 0.3, tessellation: 24 }, scene);
    this.jeepneyBeacon.position.set(0, 6.2, 0);
    this.jeepneyBeacon.material = beaconMat;
    this.jeepneyBeacon.parent = this.jeepneyRoot;

    this.root.setEnabled(false);
    void this.hydrateJeepneyModel();
  }

  private async hydrateJeepneyModel(): Promise<void> {
    if (!this.models) return;
    const inst = await this.models.instantiateAsync('jeepney', {
      name: 'glbPhilippineJeepney',
      targetMaxExtent: 11.5,
      groundAtY0: true,
      emissiveTint: [0.14, 0.11, 0.08],
      parent: this.jeepneyRoot
    });
    if (inst) {
      this.jeepneyFallback.setEnabled(false);
    }
  }

  setVisible(visible: boolean): void {
    this.root.setEnabled(visible);
  }

  reset(lightningIntensity: number): void {
    this.lightningIntensity = lightningIntensity;
    this.ringCooldown = 2.0;
    this.ringChainCount = 0;
    this.lightningCooldown = 5.5;
    this.powerUpCooldown = 14.0;
    this.jeepneyAngle = 0.6;
    this.jeepneyDeliveredCooldown = 0;
    this.jeepneyBeacon.isVisible = true;

    for (const r of this.rings) {
      r.active = false;
      r.collected = false;
      r.root.setEnabled(false);
    }
    for (const l of this.lightningPillars) {
      l.active = false;
      l.root.setEnabled(false);
      l.boltMesh.isVisible = false;
    }
    for (const u of this.powerUps) {
      u.active = false;
      u.root.setEnabled(false);
    }
  }

  setLightningIntensity(intensity: number): void {
    this.lightningIntensity = Math.max(0, Math.min(1, intensity));
  }

  isExpressTargetAvailable(): boolean {
    return this.jeepneyDeliveredCooldown <= 0;
  }

  markExpressDelivered(): void {
    this.jeepneyDeliveredCooldown = 16.0;
    this.jeepneyBeacon.isVisible = false;
  }

  getActiveRingPositions(): Vector3[] {
    return this.rings.filter((r) => r.active).map((r) => r.root.position);
  }

  private spawnAuroraRingSlalom(sleighPos: Vector3, heading: number): void {
    this.ringChainCount = 0;
    // Curve a 3-ring slalom around the circular plaza ahead of Santa!
    const baseAngle = Math.atan2(sleighPos.z, sleighPos.x);
    const orbitDir = Math.sin(heading - baseAngle) >= 0 ? 1 : -1;
    const yPattern = [21.0, 12.8, 17.8];
    const baseR = 46;
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      const ang = baseAngle + orbitDir * (0.48 + i * 0.42);
      const rad = baseR + (i === 1 ? -10 : 8);
      const rx = Math.cos(ang) * rad;
      const rz = Math.sin(ang) * rad;
      r.root.position.set(rx, yPattern[i], rz);
      // Orient ring perpendicular to the circular tangent!
      r.root.rotation.y = -ang;
      r.active = true;
      r.collected = false;
      r.root.setEnabled(true);
    }
  }

  private spawnLightningPillar(sleighPos: Vector3, sleighVel: Vector3): void {
    const slot = this.lightningPillars.find((p) => !p.active);
    if (!slot) return;
    const leadX = Math.max(-96, Math.min(96, sleighPos.x + sleighVel.x * 1.35 + (Math.random() - 0.5) * 14));
    const leadZ = Math.max(-96, Math.min(96, sleighPos.z + sleighVel.z * 1.35 + (Math.random() - 0.5) * 14));
    slot.active = true;
    slot.x = leadX;
    slot.z = leadZ;
    slot.timer = 1.35;
    slot.struck = false;
    slot.hitPlayer = false;
    slot.grazed = false;
    slot.root.position.set(leadX, 0, leadZ);
    slot.boltMesh.isVisible = false;
    slot.telegraphRing.isVisible = true;
    slot.telegraphRing.scaling.setAll(1.4);
    slot.telegraphMat.emissiveColor.set(0.38, 0.88, 1.0);
    slot.root.setEnabled(true);
  }

  private spawnPowerUp(needsHeart: boolean): void {
    const slot = this.powerUps.find((u) => !u.active);
    if (!slot) return;
    slot.active = true;
    slot.kind = needsHeart && Math.random() < 0.55 ? 'repair_heart' : 'fever_star';
    if (slot.kind === 'fever_star') {
      slot.mat.emissiveColor.set(1.0, 0.86, 0.22);
    } else {
      slot.mat.emissiveColor.set(0.28, 0.96, 0.56);
    }
    const ang = Math.random() * Math.PI * 2;
    const rad = 24 + Math.random() * 52;
    const y = Math.random() < 0.5 ? 13.0 : 21.6;
    slot.root.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
    slot.root.setEnabled(true);
  }

  update(
    dt: number,
    time: number,
    sleighPos: Vector3,
    sleighVel: Vector3,
    sleighHeading: number,
    needsHeart: boolean,
    callbacks: {
      onRingPassed: (chainCount: number, pos: Vector3) => void;
      onLightningStrike: () => void;
      onLightningHitPlayer: () => void;
      onLightningGrazed: () => void;
      onPowerUpCollected: (kind: PowerUpKind) => void;
      onTrainArrive: () => void;
    }
  ): void {
    // 1. Real 3D Noche Buena Philippine Jeepney cruising continuously around the Plaza Loop (r = 36m)!
    const loopR = 36;
    this.jeepneyAngle += dt * 0.34;
    const jx = Math.cos(this.jeepneyAngle) * loopR;
    const jz = Math.sin(this.jeepneyAngle) * loopR;
    this.jeepneyRoot.position.set(jx, 0.16, jz);
    // Tangent direction along counter-clockwise circle: (-sin, cos)
    this.jeepneyRoot.rotation.y = Math.atan2(-Math.sin(this.jeepneyAngle), Math.cos(this.jeepneyAngle));
    this.trainTargetWorldPos.set(jx, 9.6, jz);

    if (this.jeepneyDeliveredCooldown > 0) {
      this.jeepneyDeliveredCooldown = Math.max(0, this.jeepneyDeliveredCooldown - dt);
      if (this.jeepneyDeliveredCooldown <= 0) {
        this.jeepneyBeacon.isVisible = true;
        callbacks.onTrainArrive();
      }
    } else {
      this.jeepneyBeacon.rotation.y += dt * 3.0;
      this.jeepneyBeacon.position.y = 6.2 + Math.sin(time * 5.2) * 0.45;
    }

    // 2. Aurora Boost Ring Slaloms
    const anyRingActive = this.rings.some((r) => r.active);
    if (!anyRingActive) {
      this.ringCooldown -= dt;
      if (this.ringCooldown <= 0) {
        this.ringCooldown = 11.5;
        this.spawnAuroraRingSlalom(sleighPos, sleighHeading);
      }
    } else {
      for (const r of this.rings) {
        if (!r.active) continue;
        r.torus.rotation.z += dt * 1.9;
        if (!r.collected && Vector3.Distance(sleighPos, r.root.position) <= 5.8) {
          r.collected = true;
          r.active = false;
          r.root.setEnabled(false);
          this.ringChainCount++;
          callbacks.onRingPassed(this.ringChainCount, r.root.position.clone());
        }
      }
    }

    // 3. Telegraphed Blizzard Lightning Pillars
    if (this.lightningIntensity > 0.05) {
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        this.lightningCooldown = Math.max(2.8, 7.4 - this.lightningIntensity * 4.2);
        this.spawnLightningPillar(sleighPos, sleighVel);
      }
    }
    for (const p of this.lightningPillars) {
      if (!p.active) continue;
      p.timer -= dt;
      p.telegraphRing.rotation.y += dt * 4.5;

      if (p.timer > 0) {
        const frac = p.timer / 1.35;
        p.telegraphRing.scaling.setAll(0.75 + frac * 0.85);
        p.telegraphRing.position.y = sleighPos.y;
        p.telegraphMat.emissiveColor.set(1.0 - frac * 0.6, 0.88 * frac + 0.12, 1.0);
      } else if (!p.struck) {
        p.struck = true;
        p.boltMesh.isVisible = true;
        p.telegraphRing.isVisible = false;
        callbacks.onLightningStrike();
      } else {
        const pulse = 0.8 + Math.sin(time * 60) * 0.25;
        p.boltMesh.scaling.set(pulse, 1, pulse);
        const horizDist = Math.hypot(sleighPos.x - p.x, sleighPos.z - p.z);
        if (!p.hitPlayer && horizDist < 3.4) {
          p.hitPlayer = true;
          callbacks.onLightningHitPlayer();
        } else if (!p.hitPlayer && !p.grazed && horizDist < GAME_CONFIG.combat.grazeRadius + 1.4) {
          p.grazed = true;
          callbacks.onLightningGrazed();
        }
        if (p.timer < -0.44) {
          p.active = false;
          p.boltMesh.isVisible = false;
          p.root.setEnabled(false);
        }
      }
    }

    // 4. Mid-Air Power-Up Orbs
    this.powerUpCooldown -= dt;
    if (this.powerUpCooldown <= 0) {
      this.powerUpCooldown = 19.0;
      this.spawnPowerUp(needsHeart);
    }
    for (const u of this.powerUps) {
      if (!u.active) continue;
      u.core.rotation.y += dt * 3.2;
      u.core.rotation.x += dt * 1.9;
      u.ring.rotation.x += dt * 2.5;
      u.ring.rotation.y -= dt * 2.1;
      if (Vector3.Distance(sleighPos, u.root.position) <= 5.2) {
        u.active = false;
        u.root.setEnabled(false);
        callbacks.onPowerUpCollected(u.kind);
      }
    }
  }

  dispose(): void {
    this.ringMat.dispose();
    for (const p of this.lightningPillars) {
      p.telegraphMat.dispose();
      p.boltMat.dispose();
    }
    for (const u of this.powerUps) {
      u.mat.dispose();
    }
    this.root.dispose(false, true);
  }
}
