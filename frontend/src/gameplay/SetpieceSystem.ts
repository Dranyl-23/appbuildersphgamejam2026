import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';

import { GAME_CONFIG } from '../app/GameConfig';

interface AuroraRing {
  root: TransformNode;
  torus: Mesh;
  active: boolean;
  collected: boolean;
  chainIndex: number;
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
  timer: number; // counts down telegraph (1.35 -> 0), then strikes (0 -> -0.45)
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
  phase: number;
}

/**
 * Dynamic 3D Setpieces that eliminate repetitive runner pacing:
 * 1. 3D Aurora Boost Ring Slaloms (high/low weaving 3-ring chains rewarding real 3D flight!)
 * 2. Telegraphed Blizzard Lightning Pillars (avoid or Barrel Roll through for Lightning Graze!)
 * 3. Moving Polar Express Bonus Train steaming through the village (drop any gift into the Golden Express Car!)
 * 4. Mid-Air Power-Up Orbs (Overdrive Star -> instant Fever Mode, Cryo Heart -> Sleigh Repair)
 */
export class SetpieceSystem {
  private readonly root: TransformNode;
  private readonly rings: AuroraRing[] = [];
  private readonly ringMat: StandardMaterial;
  private readonly lightningPillars: LightningPillar[] = [];
  private readonly powerUps: PowerUpOrb[] = [];

  // Moving Polar Express Train
  private readonly trainRoot: TransformNode;
  private readonly trainTargetBeacon: Mesh;
  private readonly trainWheelHubs: Mesh[] = [];
  private trainActive = false;
  private trainDelivered = false;
  private trainCooldown = 20;
  private trainX = -3.5;
  readonly trainTargetWorldPos = new Vector3(0, 7.5, -999);

  private ringCooldown = 6.5;
  private ringChainCount = 0;
  private lightningCooldown = 7.0;
  private lightningIntensity = 0.4;
  private powerUpCooldown = 19.0;

  constructor(private readonly scene: Scene) {
    this.root = new TransformNode('setpiecesRoot', scene);

    // 1. Aurora Boost Rings (3-ring slalom pool)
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
      this.rings.push({ root: rRoot, torus, active: false, collected: false, chainIndex: i });
    }

    // 2. Telegraphed Blizzard Lightning Pillars (3 concurrent pool)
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
        { diameter: 7.6, thickness: 0.34, tessellation: 22 },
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

    // 3. Mid-Air Power-Up Orbs (2 pool)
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
      this.powerUps.push({ root: uRoot, core, ring, mat, kind: 'fever_star', active: false, phase: i * 1.9 });
    }

    // 4. Moving Polar Express Bonus Train!
    const { root: tRoot, beacon: tBeacon, wheels } = this.buildPolarExpressTrain();
    this.trainRoot = tRoot;
    this.trainTargetBeacon = tBeacon;
    this.trainWheelHubs = wheels;
    this.trainRoot.setEnabled(false);

    this.root.setEnabled(false);
  }

  private buildPolarExpressTrain(): { root: TransformNode; beacon: Mesh; wheels: Mesh[] } {
    const tRoot = new TransformNode('polarExpressRoot', this.scene);
    tRoot.parent = this.root;

    const locoMat = new PBRMaterial('expressLocoPbr', this.scene);
    locoMat.albedoColor = new Color3(0.08, 0.24, 0.18);
    locoMat.metallic = 0.45;
    locoMat.roughness = 0.32;

    const crimsonCarMat = new PBRMaterial('expressCarPbr', this.scene);
    crimsonCarMat.albedoColor = new Color3(0.68, 0.1, 0.16);
    crimsonCarMat.metallic = 0.35;
    crimsonCarMat.roughness = 0.34;

    const brassMat = new PBRMaterial('expressBrassPbr', this.scene);
    brassMat.albedoColor = new Color3(0.95, 0.78, 0.32);
    brassMat.emissiveColor = new Color3(0.22, 0.15, 0.04);
    brassMat.metallic = 0.92;
    brassMat.roughness = 0.2;

    const glowWindowMat = new StandardMaterial('expressWindowMat', this.scene);
    glowWindowMat.emissiveColor = new Color3(1.0, 0.88, 0.42);
    glowWindowMat.diffuseColor = Color3.Black();
    glowWindowMat.disableLighting = true;

    const wheels: Mesh[] = [];

    // Steam Locomotive (Front, z = +14)
    const boiler = MeshBuilder.CreateCylinder('expressBoiler', { diameter: 3.1, height: 8.2, tessellation: 14 }, this.scene);
    boiler.rotation.x = Math.PI / 2;
    boiler.position.set(0, 3.0, 14);
    boiler.material = locoMat;
    boiler.parent = tRoot;

    const cab = MeshBuilder.CreateBox('expressCab', { width: 3.6, height: 4.4, depth: 3.8 }, this.scene);
    cab.position.set(0, 3.4, 8.6);
    cab.material = crimsonCarMat;
    cab.parent = tRoot;

    const funnel = MeshBuilder.CreateCylinder('expressFunnel', { diameterTop: 1.25, diameterBottom: 0.8, height: 2.2, tessellation: 10 }, this.scene);
    funnel.position.set(0, 5.1, 16.5);
    funnel.material = brassMat;
    funnel.parent = tRoot;

    const headlight = MeshBuilder.CreateSphere('expressHeadlight', { diameter: 1.1, segments: 10 }, this.scene);
    headlight.position.set(0, 3.2, 18.2);
    headlight.material = glowWindowMat;
    headlight.parent = tRoot;

    // Open Golden Express Gift Flatcar (Center Target, z = 0)
    const flatcar = MeshBuilder.CreateBox('expressGiftCar', { width: 4.2, height: 1.8, depth: 10.5 }, this.scene);
    flatcar.position.set(0, 2.2, 0);
    flatcar.material = brassMat;
    flatcar.parent = tRoot;

    const targetPad = MeshBuilder.CreateDisc('expressTargetPad', { radius: 2.8, tessellation: 20 }, this.scene);
    targetPad.rotation.x = Math.PI / 2;
    targetPad.position.set(0, 3.25, 0);
    targetPad.material = glowWindowMat;
    targetPad.parent = tRoot;

    const beacon = MeshBuilder.CreateTorus('expressTargetBeacon', { diameter: 5.4, thickness: 0.28, tessellation: 24 }, this.scene);
    beacon.position.set(0, 6.4, 0);
    beacon.material = glowWindowMat;
    beacon.parent = tRoot;

    // Rear Illuminated Passenger Coach (z = -12)
    const coach = MeshBuilder.CreateBox('expressCoach', { width: 3.8, height: 3.9, depth: 10.2 }, this.scene);
    coach.position.set(0, 3.3, -12);
    coach.material = crimsonCarMat;
    coach.parent = tRoot;

    const coachStrip = MeshBuilder.CreateBox('expressCoachWindows', { width: 3.92, height: 1.15, depth: 8.4 }, this.scene);
    coachStrip.position.set(0, 3.8, -12);
    coachStrip.material = glowWindowMat;
    coachStrip.parent = tRoot;

    // Wheels along both flanks
    for (const wz of [-15, -9, -3, 3, 11, 16]) {
      for (const side of [-1.9, 1.9]) {
        const wheel = MeshBuilder.CreateCylinder(`expressWheel_${wz}_${side}`, { diameter: 1.5, height: 0.35, tessellation: 10 }, this.scene);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(side, 0.9, wz);
        wheel.material = brassMat;
        wheel.parent = tRoot;
        wheels.push(wheel);
      }
    }

    return { root: tRoot, beacon, wheels };
  }

  setVisible(visible: boolean): void {
    this.root.setEnabled(visible);
  }

  reset(lightningIntensity: number): void {
    this.lightningIntensity = lightningIntensity;
    this.ringCooldown = 4.5;
    this.ringChainCount = 0;
    this.lightningCooldown = 5.5;
    this.powerUpCooldown = 16.0;
    this.trainActive = false;
    this.trainDelivered = false;
    this.trainCooldown = 18.0;
    this.trainRoot.setEnabled(false);
    this.trainTargetWorldPos.set(0, 7.5, -999);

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
    return this.trainActive && !this.trainDelivered;
  }

  markExpressDelivered(): void {
    this.trainDelivered = true;
    this.trainTargetBeacon.isVisible = false;
  }

  private spawnAuroraRingSlalom(sleighPos: Vector3): void {
    this.ringChainCount = 0;
    const startX = (Math.random() - 0.5) * 26;
    const dir = startX > 0 ? -1 : 1;
    const yPattern = [21.2, 13.0, 18.2]; // High -> Low Dive -> Mid Climb (true 3D flight!)
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      const rx = Math.max(-22, Math.min(22, startX + dir * i * 11.5));
      const ry = yPattern[i];
      const rz = sleighPos.z + 78 + i * 44;
      r.root.position.set(rx, ry, rz);
      r.active = true;
      r.collected = false;
      r.root.setEnabled(true);
    }
  }

  private spawnLightningPillar(sleighPos: Vector3, sleighVelZ: number): void {
    const slot = this.lightningPillars.find((p) => !p.active);
    if (!slot) return;
    // Lead ahead of Santa's predicted position so player has 1.35s to weave or Barrel Roll!
    const leadZ = sleighPos.z + sleighVelZ * 1.45 + 6;
    const targetX = Math.max(-24, Math.min(24, sleighPos.x + (Math.random() - 0.5) * 16));
    slot.active = true;
    slot.x = targetX;
    slot.z = leadZ;
    slot.timer = 1.35;
    slot.struck = false;
    slot.hitPlayer = false;
    slot.grazed = false;
    slot.root.position.set(targetX, 0, leadZ);
    slot.boltMesh.isVisible = false;
    slot.telegraphRing.isVisible = true;
    slot.telegraphRing.scaling.setAll(1.4);
    slot.telegraphMat.emissiveColor.set(0.38, 0.88, 1.0);
    slot.root.setEnabled(true);
  }

  private spawnPowerUp(sleighPos: Vector3, needsHeart: boolean): void {
    const slot = this.powerUps.find((u) => !u.active);
    if (!slot) return;
    slot.active = true;
    slot.kind = needsHeart && Math.random() < 0.55 ? 'repair_heart' : 'fever_star';
    if (slot.kind === 'fever_star') {
      slot.mat.emissiveColor.set(1.0, 0.86, 0.22);
    } else {
      slot.mat.emissiveColor.set(0.28, 0.96, 0.56);
    }
    const x = (Math.random() - 0.5) * 34;
    const y = Math.random() < 0.5 ? 12.6 : 21.8; // High-skill risk/reward altitude!
    slot.root.position.set(x, y, sleighPos.z + 102);
    slot.root.setEnabled(true);
  }

  update(
    dt: number,
    time: number,
    sleighPos: Vector3,
    sleighVelZ: number,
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
    // 1. Aurora Boost Ring Slaloms
    const anyRingActive = this.rings.some((r) => r.active);
    if (!anyRingActive) {
      this.ringCooldown -= dt;
      if (this.ringCooldown <= 0) {
        this.ringCooldown = 14.5;
        this.spawnAuroraRingSlalom(sleighPos);
      }
    } else {
      for (const r of this.rings) {
        if (!r.active) continue;
        r.torus.rotation.z += dt * 1.9;
        if (r.root.position.z < sleighPos.z - 8) {
          r.active = false;
          r.root.setEnabled(false);
          continue;
        }
        if (!r.collected && Vector3.Distance(sleighPos, r.root.position) <= 5.2) {
          r.collected = true;
          r.active = false;
          r.root.setEnabled(false);
          this.ringChainCount++;
          callbacks.onRingPassed(this.ringChainCount, r.root.position.clone());
        }
      }
    }

    // 2. Telegraphed Blizzard Lightning Pillars
    if (this.lightningIntensity > 0.05) {
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        this.lightningCooldown = Math.max(2.6, 7.2 - this.lightningIntensity * 4.2);
        this.spawnLightningPillar(sleighPos, sleighVelZ);
      }
    }
    for (const p of this.lightningPillars) {
      if (!p.active) continue;
      p.timer -= dt;
      p.telegraphRing.rotation.y += dt * 4.5;

      if (p.timer > 0) {
        // Rising urgency telegraph: ring shrinks & shifts electric white-crimson right before strike!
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
        // Active strike window (0.42s)
        const pulse = 0.8 + Math.sin(time * 60) * 0.25;
        p.boltMesh.scaling.set(pulse, 1, pulse);
        const horizDist = Math.hypot(sleighPos.x - p.x, sleighPos.z - p.z);
        if (!p.hitPlayer && horizDist < 3.2) {
          p.hitPlayer = true;
          callbacks.onLightningHitPlayer();
        } else if (!p.hitPlayer && !p.grazed && horizDist < GAME_CONFIG.combat.grazeRadius + 1.2) {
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

    // 3. Mid-Air Power-Up Orbs
    this.powerUpCooldown -= dt;
    if (this.powerUpCooldown <= 0) {
      this.powerUpCooldown = 21.0;
      this.spawnPowerUp(sleighPos, needsHeart);
    }
    for (const u of this.powerUps) {
      if (!u.active) continue;
      u.core.rotation.y += dt * 3.2;
      u.core.rotation.x += dt * 1.9;
      u.ring.rotation.x += dt * 2.5;
      u.ring.rotation.y -= dt * 2.1;
      if (u.root.position.z < sleighPos.z - 7) {
        u.active = false;
        u.root.setEnabled(false);
        continue;
      }
      if (Vector3.Distance(sleighPos, u.root.position) <= 4.6) {
        u.active = false;
        u.root.setEnabled(false);
        callbacks.onPowerUpCollected(u.kind);
      }
    }

    // 4. Moving Polar Express Bonus Train
    if (!this.trainActive) {
      this.trainCooldown -= dt;
      if (this.trainCooldown <= 0) {
        this.trainActive = true;
        this.trainDelivered = false;
        this.trainX = Math.random() < 0.5 ? -3.5 : 10.5;
        this.trainRoot.position.set(this.trainX, 0.25, sleighPos.z + 110);
        this.trainTargetBeacon.isVisible = true;
        this.trainRoot.setEnabled(true);
        callbacks.onTrainArrive();
      }
    } else {
      // Train steams smoothly forward at 18 m/s so Santa overtakes it across ~6 seconds!
      this.trainRoot.position.z += 18 * dt;
      this.trainTargetWorldPos.set(this.trainX, 9.6, this.trainRoot.position.z);
      this.trainTargetBeacon.rotation.y += dt * 3.0;
      this.trainTargetBeacon.position.y = 6.5 + Math.sin(time * 5.2) * 0.45;
      for (const w of this.trainWheelHubs) {
        w.rotation.x += dt * 9.5;
      }
      if (this.trainRoot.position.z < sleighPos.z - 28) {
        this.trainActive = false;
        this.trainRoot.setEnabled(false);
        this.trainTargetWorldPos.set(0, 7.5, -999);
        this.trainCooldown = 26.0;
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
