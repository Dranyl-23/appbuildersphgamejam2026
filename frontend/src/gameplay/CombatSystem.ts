import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { LinesMesh } from '@babylonjs/core/Meshes/linesMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';

import { GAME_CONFIG } from '../app/GameConfig';
import type { ModelManager } from '../graphics/ModelManager';

export interface CombatTargetDescriptor {
  id: string;
  label: string;
  position: Vector3;
  radius: number;
  kind: 'krampus' | 'bat' | 'mine' | 'frozen_chimney';
  onHit: (damage: number) => void;
}

export interface RogueliteCombatMods {
  spreadLevel: number; // 0 = single alternating, 1 = 3-way, 2+ = 5-way!
  fireRateMult: number;
  chainLightningLevel: number; // 0..3 chains
  homingMissileLevel: number; // 0..3
  parolDroneLevel: number; // 0..2
  joseMariAuraLevel: number; // 0..3
  fireTrailLevel: number; // 0..3
}

interface PlayerBolt {
  mesh: Mesh;
  pos: Vector3;
  vel: Vector3;
  damage: number;
  reflected: boolean;
  homing: boolean;
  age: number;
}

interface ShadowBat {
  root: TransformNode;
  fallbackGroup: TransformNode;
  leftWing: Mesh;
  rightWing: Mesh;
  active: boolean;
  hp: number;
  slowTimer: number;
  grazed: boolean;
  speed: number;
  phase: number;
}

interface XpStarGem {
  mesh: Mesh;
  pos: Vector3;
  value: number;
  age: number;
}

interface CombatExplosion {
  mesh: Mesh;
  mat: StandardMaterial;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface LightningBeamVfx {
  mesh: LinesMesh;
  life: number;
}

interface FireWakePatch {
  mesh: Mesh;
  pos: Vector3;
  life: number;
}

const BAT_POOL_SIZE = 12;

/**
 * Full 360-Degree Star Fox + Vampire Survivors Sleigh Combat System:
 * - Real 20k-triangle CC0 `.glb` Shadow Bats (`shadow-bat.glb`) swooping from all 360° around the plaza!
 * - Peppermint Star Blaster with soft forward reticle lock + Lantaka 3/5-way Spread Shot
 * - Bibingka Chain Lightning arcs jumping across nearby enemies
 * - Homing Aguinaldo Star Missiles seeking Bats & Krampus
 * - Orbiting Capiz Parol Wing-Drones auto-zapping nearby threats with golden star beams
 * - Jose Mari Chan Fever Aura periodic golden chime wave slowing bats & magnetizing XP Spirit Stars
 * - Kalesa Turbo Fire Trail scorching pursuing bats
 */
export class CombatSystem {
  private readonly root: TransformNode;
  private readonly boltMat: StandardMaterial;
  private readonly feverBoltMat: StandardMaterial;
  private readonly missileMat: StandardMaterial;
  private readonly parryMeteorMat: StandardMaterial;
  private readonly xpGemMat: StandardMaterial;
  private readonly firePatchMat: StandardMaterial;
  private readonly batBodyMat: PBRMaterial;
  private readonly batWingMat: PBRMaterial;
  private readonly batEyeMat: StandardMaterial;

  private readonly bolts: PlayerBolt[] = [];
  private readonly bats: ShadowBat[] = [];
  private readonly xpGems: XpStarGem[] = [];
  private readonly explosions: CombatExplosion[] = [];
  private readonly beams: LightningBeamVfx[] = [];
  private readonly firePatches: FireWakePatch[] = [];

  private fireCooldown = 0;
  private shotCounter = 0;
  private cannonSide = 1;
  private batSpawnTimer = 3.0;
  private droneFireTimer = 0.85;
  private joseAuraTimer = 3.5;
  private fireTrailTimer = 0.25;
  private batIntensity = 0.55;

  reticleLocked = false;
  reticleTargetLabel: string | null = null;
  private lockedTargetPos: Vector3 | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly models?: ModelManager
  ) {
    this.root = new TransformNode('combatRoot', scene);

    this.boltMat = new StandardMaterial('starBoltMat', scene);
    this.boltMat.emissiveColor = new Color3(1.0, 0.86, 0.34);
    this.boltMat.diffuseColor = Color3.Black();
    this.boltMat.disableLighting = true;

    this.feverBoltMat = new StandardMaterial('feverStarBoltMat', scene);
    this.feverBoltMat.emissiveColor = new Color3(0.42, 0.98, 0.94);
    this.feverBoltMat.diffuseColor = Color3.Black();
    this.feverBoltMat.disableLighting = true;

    this.missileMat = new StandardMaterial('aguinaldoMissileMat', scene);
    this.missileMat.emissiveColor = new Color3(1.0, 0.64, 0.18);
    this.missileMat.diffuseColor = Color3.Black();
    this.missileMat.disableLighting = true;

    this.parryMeteorMat = new StandardMaterial('parryMeteorMat', scene);
    this.parryMeteorMat.emissiveColor = new Color3(0.5, 0.96, 1.0);
    this.parryMeteorMat.diffuseColor = Color3.Black();
    this.parryMeteorMat.disableLighting = true;

    this.xpGemMat = new StandardMaterial('spiritXpStarMat', scene);
    this.xpGemMat.emissiveColor = new Color3(0.44, 0.98, 0.86);
    this.xpGemMat.diffuseColor = Color3.Black();
    this.xpGemMat.disableLighting = true;

    this.firePatchMat = new StandardMaterial('nocheBuenaFireMat', scene);
    this.firePatchMat.emissiveColor = new Color3(1.0, 0.44, 0.12);
    this.firePatchMat.diffuseColor = Color3.Black();
    this.firePatchMat.alpha = 0.82;
    this.firePatchMat.disableLighting = true;

    this.batBodyMat = new PBRMaterial('shadowBatBodyPbr', scene);
    this.batBodyMat.albedoColor = new Color3(0.14, 0.1, 0.18);
    this.batBodyMat.emissiveColor = new Color3(0.08, 0.02, 0.05);
    this.batBodyMat.metallic = 0.2;
    this.batBodyMat.roughness = 0.72;

    this.batWingMat = new PBRMaterial('shadowBatWingPbr', scene);
    this.batWingMat.albedoColor = new Color3(0.42, 0.08, 0.16);
    this.batWingMat.emissiveColor = new Color3(0.24, 0.03, 0.07);
    this.batWingMat.metallic = 0.12;
    this.batWingMat.roughness = 0.58;
    this.batWingMat.backFaceCulling = false;

    this.batEyeMat = new StandardMaterial('shadowBatEyeMat', scene);
    this.batEyeMat.emissiveColor = new Color3(1.0, 0.45, 0.08);
    this.batEyeMat.diffuseColor = Color3.Black();
    this.batEyeMat.disableLighting = true;

    for (let i = 0; i < BAT_POOL_SIZE; i++) {
      this.bats.push(this.createBat(i));
    }

    this.root.setEnabled(false);
    void this.hydrateBatModels();
  }

  private async hydrateBatModels(): Promise<void> {
    if (!this.models) return;
    await this.models.load('shadow_bat');
    this.bats.forEach((bat, idx) => {
      const inst = this.models!.instantiate('shadow_bat', {
        name: `glbShadowBat_${idx}`,
        targetMaxExtent: 4.4,
        groundAtY0: false,
        emissiveTint: [0.22, 0.04, 0.08],
        parent: bat.root
      });
      if (inst) {
        bat.fallbackGroup.setEnabled(false);
      }
    });
  }

  private createBat(idx: number): ShadowBat {
    const bRoot = new TransformNode(`shadowBat_${idx}`, this.scene);
    bRoot.parent = this.root;

    const fallbackGroup = new TransformNode(`shadowBatFallback_${idx}`, this.scene);
    fallbackGroup.parent = bRoot;

    const torso = MeshBuilder.CreateSphere(`batTorso_${idx}`, { diameter: 1.15, segments: 10 }, this.scene);
    torso.scaling = new Vector3(0.95, 0.85, 1.35);
    torso.material = this.batBodyMat;
    torso.parent = fallbackGroup;

    const leftWing = MeshBuilder.CreateBox(`batLWing_${idx}`, { width: 2.0, height: 0.08, depth: 1.15 }, this.scene);
    leftWing.setPivotPoint(new Vector3(1.0, 0, 0));
    leftWing.position.set(-1.35, 0.1, 0.1);
    leftWing.material = this.batWingMat;
    leftWing.parent = fallbackGroup;

    const rightWing = MeshBuilder.CreateBox(`batRWing_${idx}`, { width: 2.0, height: 0.08, depth: 1.15 }, this.scene);
    rightWing.setPivotPoint(new Vector3(-1.0, 0, 0));
    rightWing.position.set(1.35, 0.1, 0.1);
    rightWing.material = this.batWingMat;
    rightWing.parent = fallbackGroup;

    bRoot.setEnabled(false);
    return {
      root: bRoot,
      fallbackGroup,
      leftWing,
      rightWing,
      active: false,
      hp: 10,
      slowTimer: 0,
      grazed: false,
      speed: 17,
      phase: idx * 1.3
    };
  }

  setVisible(visible: boolean): void {
    this.root.setEnabled(visible);
  }

  reset(batIntensity: number): void {
    this.batIntensity = batIntensity;
    this.fireCooldown = 0;
    this.shotCounter = 0;
    this.batSpawnTimer = 2.6;
    this.droneFireTimer = 0.85;
    this.joseAuraTimer = 3.2;
    this.fireTrailTimer = 0.2;
    this.reticleLocked = false;
    this.reticleTargetLabel = null;
    this.lockedTargetPos = null;

    for (const b of this.bolts) b.mesh.dispose();
    this.bolts.length = 0;
    for (const g of this.xpGems) g.mesh.dispose();
    this.xpGems.length = 0;
    for (const ex of this.explosions) {
      ex.mesh.dispose();
      ex.mat.dispose();
    }
    this.explosions.length = 0;
    for (const beam of this.beams) beam.mesh.dispose();
    this.beams.length = 0;
    for (const fp of this.firePatches) fp.mesh.dispose();
    this.firePatches.length = 0;

    for (const bat of this.bats) {
      bat.active = false;
      bat.grazed = false;
      bat.slowTimer = 0;
      bat.root.setEnabled(false);
    }
  }

  setBatIntensity(intensity: number): void {
    this.batIntensity = Math.max(0, Math.min(1, intensity));
  }

  getActiveBatPositions(): Vector3[] {
    return this.bats.filter((b) => b.active).map((b) => b.root.position);
  }

  spawnExplosion(pos: Vector3, color: Color3, maxScale = 4.2): void {
    const mat = new StandardMaterial(`cExpMat_${Date.now()}_${Math.random()}`, this.scene);
    mat.emissiveColor.copyFrom(color);
    mat.diffuseColor = Color3.Black();
    mat.alpha = 0.92;
    mat.disableLighting = true;

    const ring = MeshBuilder.CreateTorus(`cExpRing_${Date.now()}`, { diameter: 1.8, thickness: 0.24, tessellation: 18 }, this.scene);
    ring.position.copyFrom(pos);
    ring.rotation.x = Math.PI / 2;
    ring.material = mat;
    ring.parent = this.root;

    this.explosions.push({ mesh: ring, mat, life: 0, maxLife: 0.36, maxScale });
  }

  spawnBeamLine(from: Vector3, to: Vector3, color: Color3): void {
    const mid = Vector3.Lerp(from, to, 0.5);
    mid.x += (Math.random() - 0.5) * 1.4;
    mid.y += (Math.random() - 0.5) * 1.4;
    mid.z += (Math.random() - 0.5) * 1.4;
    const line = MeshBuilder.CreateLines(`combatArc_${Date.now()}_${Math.random()}`, { points: [from, mid, to] }, this.scene);
    line.color = color;
    line.parent = this.root;
    this.beams.push({ mesh: line, life: 0.16 });
  }

  spawnXpStar(pos: Vector3, value = 22): void {
    if (this.xpGems.length >= 24) return;
    const mesh = MeshBuilder.CreatePolyhedron(`xpStar_${Date.now()}_${Math.random()}`, { type: 1, size: 0.85 }, this.scene);
    mesh.position.copyFrom(pos);
    mesh.material = this.xpGemMat;
    mesh.parent = this.root;
    this.xpGems.push({ mesh, pos: pos.clone(), value, age: 0 });
  }

  /**
   * Spawns a V-formation Shadow Bat flock ahead of Santa's 360° heading!
   */
  spawnBatSquadron(sleighPos: Vector3, sleighHeading: number, count = 3): void {
    const fwdX = Math.sin(sleighHeading);
    const fwdZ = Math.cos(sleighHeading);
    const rightX = Math.cos(sleighHeading);
    const rightZ = -Math.sin(sleighHeading);

    const spawnDist = 72;
    let spawned = 0;
    for (const bat of this.bats) {
      if (bat.active) continue;
      const offsetIdx = spawned - Math.floor(count / 2);
      const sx = sleighPos.x + fwdX * (spawnDist + Math.abs(offsetIdx) * 8) + rightX * (offsetIdx * 8.5);
      const sz = sleighPos.z + fwdZ * (spawnDist + Math.abs(offsetIdx) * 8) + rightZ * (offsetIdx * 8.5);
      const sy = Math.max(12.2, Math.min(24.0, sleighPos.y + (Math.random() - 0.5) * 6));

      bat.active = true;
      bat.hp = 10;
      bat.slowTimer = 0;
      bat.grazed = false;
      bat.speed = 16 + Math.random() * 5.5;
      bat.phase = spawned * 0.9 + Math.random() * 2;
      bat.root.position.set(sx, sy, sz);
      bat.root.scaling.setAll(1.0);
      bat.root.setEnabled(true);
      spawned++;
      if (spawned >= count) break;
    }
  }

  /**
   * Fires Santa's Peppermint Star Blaster (with Lantaka 3/5-way Spread + Homing Aguinaldo Missiles)!
   */
  tryFireBlaster(
    sleighPos: Vector3,
    sleighVel: Vector3,
    sleighHeading: number,
    feverActive: boolean,
    roguelite: RogueliteCombatMods
  ): boolean {
    if (this.fireCooldown > 0) return false;
    const baseCd = feverActive ? GAME_CONFIG.combat.feverFireCooldown : GAME_CONFIG.combat.fireCooldown;
    this.fireCooldown = baseCd / Math.max(0.8, roguelite.fireRateMult);
    this.cannonSide *= -1;
    this.shotCounter++;

    const fwdX = Math.sin(sleighHeading);
    const fwdZ = Math.cos(sleighHeading);
    const rightX = Math.cos(sleighHeading);
    const rightZ = -Math.sin(sleighHeading);

    const boltSpeed = 128 + Math.hypot(sleighVel.x, sleighVel.z);
    const muzzleCenter = new Vector3(sleighPos.x + fwdX * 2.8, sleighPos.y + 0.55, sleighPos.z + fwdZ * 2.8);
    const baseDir = this.lockedTargetPos
      ? this.lockedTargetPos.subtract(muzzleCenter).normalize()
      : new Vector3(fwdX, -0.025, fwdZ).normalize();

    // Determine Lantaka spread barrels (1 -> 3 -> 5)!
    const totalBarrels = feverActive
      ? Math.max(3, 3 + roguelite.spreadLevel * 2)
      : roguelite.spreadLevel >= 2
        ? 5
        : roguelite.spreadLevel === 1
          ? 3
          : 1;

    const spreadAngles: number[] = [];
    if (totalBarrels === 1) {
      spreadAngles.push(0);
    } else if (totalBarrels === 3) {
      spreadAngles.push(-0.075, 0, 0.075);
    } else {
      spreadAngles.push(-0.14, -0.07, 0, 0.07, 0.14);
    }

    spreadAngles.forEach((ang, idx) => {
      const sideOffset = totalBarrels === 1 ? this.cannonSide * 1.2 : (idx - (totalBarrels - 1) / 2) * 0.65;
      const origin = new Vector3(
        muzzleCenter.x + rightX * sideOffset,
        muzzleCenter.y,
        muzzleCenter.z + rightZ * sideOffset
      );
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const dir = new Vector3(baseDir.x * cos + baseDir.z * sin, baseDir.y, -baseDir.x * sin + baseDir.z * cos).normalize();

      const bolt = MeshBuilder.CreateCapsule(
        `starBolt_${Date.now()}_${idx}`,
        { radius: feverActive ? 0.25 : 0.2, height: 2.4, tessellation: 7 },
        this.scene
      );
      bolt.rotation.x = Math.PI / 2;
      bolt.rotation.y = Math.atan2(dir.x, dir.z);
      bolt.position.copyFrom(origin);
      bolt.material = feverActive ? this.feverBoltMat : this.boltMat;
      bolt.parent = this.root;

      this.bolts.push({
        mesh: bolt,
        pos: origin,
        vel: dir.scale(boltSpeed),
        damage: feverActive ? 16 : 10,
        reflected: false,
        homing: false,
        age: 0
      });
    });

    // Homing Aguinaldo Star Missiles (every 3rd shot when drafted!)
    if (roguelite.homingMissileLevel > 0 && this.shotCounter % 3 === 0) {
      const missileCount = Math.min(2, roguelite.homingMissileLevel);
      for (let m = 0; m < missileCount; m++) {
        const s = m === 0 ? -1 : 1;
        const origin = new Vector3(muzzleCenter.x + rightX * s * 2.2, muzzleCenter.y + 0.5, muzzleCenter.z + rightZ * s * 2.2);
        const missile = MeshBuilder.CreatePolyhedron(`aguinaldoMissile_${Date.now()}_${m}`, { type: 1, size: 0.58 }, this.scene);
        missile.position.copyFrom(origin);
        missile.material = this.missileMat;
        missile.parent = this.root;

        this.bolts.push({
          mesh: missile,
          pos: origin,
          vel: new Vector3(fwdX + rightX * s * 0.35, 0.12, fwdZ + rightZ * s * 0.35).normalize().scale(82),
          damage: 14 + roguelite.homingMissileLevel * 5,
          reflected: false,
          homing: true,
          age: 0
        });
      }
    }

    return true;
  }

  spawnReflectedMeteor(origin: Vector3, targetPos: Vector3, damage = 38): void {
    const dir = targetPos.subtract(origin).normalize();
    const meteor = MeshBuilder.CreatePolyhedron(`parryMeteor_${Date.now()}`, { type: 1, size: 1.05 }, this.scene);
    meteor.position.copyFrom(origin);
    meteor.material = this.parryMeteorMat;
    meteor.parent = this.root;

    this.bolts.push({
      mesh: meteor,
      pos: origin.clone(),
      vel: dir.scale(96),
      damage,
      reflected: true,
      homing: false,
      age: 0
    });
    this.spawnExplosion(origin, new Color3(0.42, 0.96, 1.0), 4.8);
  }

  clearBatsInRadius(center: Vector3, radius: number): number {
    let cleared = 0;
    for (const bat of this.bats) {
      if (!bat.active) continue;
      if (Vector3.Distance(center, bat.root.position) <= radius) {
        const pos = bat.root.position.clone();
        this.spawnExplosion(pos, new Color3(0.45, 0.95, 1.0), 4.0);
        this.spawnXpStar(pos, 24);
        bat.active = false;
        bat.root.setEnabled(false);
        cleared++;
      }
    }
    return cleared;
  }

  update(
    dt: number,
    time: number,
    sleighPos: Vector3,
    sleighHeading: number,
    boosting: boolean,
    dronePositions: Vector3[],
    roguelite: RogueliteCombatMods,
    externalTargets: CombatTargetDescriptor[],
    callbacks: {
      onBatKilled: (pos: Vector3) => void;
      onBatHitPlayer: () => void;
      onBatGrazed: () => void;
      onXpGemCollected: (value: number) => void;
      onJoseAuraPulse?: () => void;
      onParryMeteorHitKrampus?: () => void;
    }
  ): void {
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);

    const fwdX = Math.sin(sleighHeading);
    const fwdZ = Math.cos(sleighHeading);

    // Periodically spawn Shadow Bat flocks
    if (this.batIntensity > 0.05) {
      this.batSpawnTimer -= dt;
      if (this.batSpawnTimer <= 0) {
        this.batSpawnTimer = Math.max(4.2, 9.8 - this.batIntensity * 5.0);
        const squadSize = this.batIntensity > 0.72 ? 4 : 3;
        this.spawnBatSquadron(sleighPos, sleighHeading, squadSize);
      }
    }

    const allTargets: CombatTargetDescriptor[] = [...externalTargets];

    for (let i = 0; i < this.bats.length; i++) {
      const bat = this.bats[i];
      if (!bat.active) continue;

      if (bat.slowTimer > 0) bat.slowTimer = Math.max(0, bat.slowTimer - dt);
      const speedMult = bat.slowTimer > 0 ? 0.35 : 1.0;

      // Shadow Bats swoop dynamically toward Santa from all 360° with erratic bat weave!
      const toSanta = sleighPos.subtract(bat.root.position);
      const distToSleigh = toSanta.length();
      if (distToSleigh > 0.2) {
        const dir = toSanta.scale(1 / distToSleigh);
        const weave = Math.sin(time * 3.8 + bat.phase) * 0.45;
        bat.root.position.x += (dir.x - dir.z * weave) * bat.speed * speedMult * dt;
        bat.root.position.y += (dir.y + Math.cos(time * 4.5 + bat.phase) * 0.25) * bat.speed * 0.65 * speedMult * dt;
        bat.root.position.z += (dir.z + dir.x * weave) * bat.speed * speedMult * dt;
        bat.root.rotation.y = Math.atan2(dir.x, dir.z);
      }

      const flap = Math.sin(time * 16 + bat.phase) * 0.75;
      bat.leftWing.rotation.z = flap;
      bat.rightWing.rotation.z = -flap;
      bat.root.rotation.z = Math.sin(time * 6 + bat.phase) * 0.22;

      if (distToSleigh > 145) {
        bat.active = false;
        bat.root.setEnabled(false);
        continue;
      }

      if (distToSleigh < 2.85) {
        this.spawnExplosion(bat.root.position, new Color3(1.0, 0.25, 0.35), 3.6);
        bat.active = false;
        bat.root.setEnabled(false);
        callbacks.onBatHitPlayer();
        continue;
      } else if (!bat.grazed && distToSleigh < GAME_CONFIG.combat.grazeRadius) {
        bat.grazed = true;
        callbacks.onBatGrazed();
      } else if (bat.grazed && distToSleigh > GAME_CONFIG.combat.grazeRadius + 6) {
        bat.grazed = false;
      }

      allTargets.push({
        id: `bat_${i}`,
        label: 'SHADOW BAT',
        position: bat.root.position,
        radius: 2.9,
        kind: 'bat',
        onHit: (dmg) => {
          bat.hp -= dmg;
          if (bat.hp <= 0) {
            const pos = bat.root.position.clone();
            this.spawnExplosion(pos, new Color3(1.0, 0.62, 0.2), 4.4);
            this.spawnXpStar(pos, 26);
            bat.active = false;
            bat.root.setEnabled(false);
            callbacks.onBatKilled(pos);
          }
        }
      });
    }

    // Roguelite: Orbiting Capiz Parol Wing-Drones auto-zap closest enemies with golden beams!
    if (roguelite.parolDroneLevel > 0 && dronePositions.length > 0 && allTargets.length > 0) {
      this.droneFireTimer -= dt;
      if (this.droneFireTimer <= 0) {
        this.droneFireTimer = Math.max(0.45, 0.95 - roguelite.parolDroneLevel * 0.2);
        for (const dPos of dronePositions) {
          let nearest: CombatTargetDescriptor | null = null;
          let minD = 44;
          for (const t of allTargets) {
            const d = Vector3.Distance(dPos, t.position);
            if (d < minD) {
              minD = d;
              nearest = t;
            }
          }
          if (nearest) {
            this.spawnBeamLine(dPos, nearest.position.clone(), new Color3(1.0, 0.9, 0.34));
            nearest.onHit(10 + roguelite.parolDroneLevel * 4);
          }
        }
      }
    }

    // Roguelite: Jose Mari Chan Fever Aura periodic golden shockwave (slows bats + pulls XP!)
    if (roguelite.joseMariAuraLevel > 0) {
      this.joseAuraTimer -= dt;
      if (this.joseAuraTimer <= 0) {
        this.joseAuraTimer = Math.max(2.6, 4.8 - roguelite.joseMariAuraLevel * 0.6);
        const auraRadius = 24 + roguelite.joseMariAuraLevel * 8;
        this.spawnExplosion(sleighPos, new Color3(1.0, 0.88, 0.34), 10.5);
        for (const bat of this.bats) {
          if (bat.active && Vector3.Distance(sleighPos, bat.root.position) <= auraRadius) {
            bat.slowTimer = 3.2;
            bat.hp -= 5 * roguelite.joseMariAuraLevel;
            if (bat.hp <= 0) {
              const pos = bat.root.position.clone();
              this.spawnExplosion(pos, new Color3(1.0, 0.82, 0.28), 4.0);
              this.spawnXpStar(pos, 26);
              bat.active = false;
              bat.root.setEnabled(false);
              callbacks.onBatKilled(pos);
            }
          }
        }
        callbacks.onJoseAuraPulse?.();
      }
    }

    // Roguelite: Kalesa Turbo Fire Trail scorching pursuing bats while boosting!
    if (roguelite.fireTrailLevel > 0 && boosting) {
      this.fireTrailTimer -= dt;
      if (this.fireTrailTimer <= 0) {
        this.fireTrailTimer = 0.18;
        const patchPos = new Vector3(sleighPos.x - fwdX * 3.2, sleighPos.y, sleighPos.z - fwdZ * 3.2);
        const sphere = MeshBuilder.CreateSphere(`fireWake_${Date.now()}`, { diameter: 3.4, segments: 8 }, this.scene);
        sphere.position.copyFrom(patchPos);
        sphere.material = this.firePatchMat;
        sphere.parent = this.root;
        this.firePatches.push({ mesh: sphere, pos: patchPos, life: 1.6 });
      }
    }
    for (let i = this.firePatches.length - 1; i >= 0; i--) {
      const fp = this.firePatches[i];
      fp.life -= dt;
      fp.mesh.scaling.setAll(Math.max(0.1, fp.life / 1.6));
      for (const bat of this.bats) {
        if (bat.active && Vector3.Distance(fp.pos, bat.root.position) < 4.2) {
          const pos = bat.root.position.clone();
          this.spawnExplosion(pos, new Color3(1.0, 0.45, 0.14), 4.2);
          this.spawnXpStar(pos, 26);
          bat.active = false;
          bat.root.setEnabled(false);
          callbacks.onBatKilled(pos);
        }
      }
      if (fp.life <= 0) {
        fp.mesh.dispose();
        this.firePatches.splice(i, 1);
      }
    }

    // 360° Forward-Cone Star Fox Soft Reticle Lock-On!
    let bestTarget: CombatTargetDescriptor | null = null;
    let bestScore = Infinity;
    for (const t of allTargets) {
      const toT = t.position.subtract(sleighPos);
      const forwardProj = toT.x * fwdX + toT.z * fwdZ;
      if (forwardProj < 5 || forwardProj > 95) continue;
      const perpX = toT.x - fwdX * forwardProj;
      const perpZ = toT.z - fwdZ * forwardProj;
      const lateral = Math.hypot(perpX, toT.y, perpZ);
      const coneLimit = 4.6 + forwardProj * 0.26;
      if (lateral <= coneLimit) {
        const priorityBias = t.kind === 'krampus' ? 0.6 : t.kind === 'bat' ? 0.78 : t.kind === 'frozen_chimney' ? 0.85 : 1.0;
        const score = (lateral * 2.2 + forwardProj * 0.3) * priorityBias;
        if (score < bestScore) {
          bestScore = score;
          bestTarget = t;
        }
      }
    }

    this.reticleLocked = bestTarget !== null;
    this.reticleTargetLabel = bestTarget ? bestTarget.label : null;
    this.lockedTargetPos = bestTarget ? bestTarget.position : null;

    // Step Player Bolts, Homing Aguinaldo Missiles & Reflected Star-Meteors!
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.age += dt;

      if (b.homing && allTargets.length > 0) {
        let closest: CombatTargetDescriptor | null = null;
        let minD = 75;
        for (const t of allTargets) {
          if (t.kind === 'frozen_chimney') continue;
          const d = Vector3.Distance(b.pos, t.position);
          if (d < minD) {
            minD = d;
            closest = t;
          }
        }
        if (closest) {
          const desired = closest.position.subtract(b.pos).normalize().scale(88);
          Vector3.LerpToRef(b.vel, desired, Math.min(1, dt * 8.5), b.vel);
        }
      }

      b.pos.addInPlace(b.vel.scale(dt));
      b.mesh.position.copyFrom(b.pos);
      if (b.reflected || b.homing) {
        b.mesh.rotation.y += dt * 10;
        b.mesh.rotation.x += dt * 7;
      }

      let hit = false;
      for (const t of allTargets) {
        if (b.reflected && t.kind !== 'krampus') continue;
        const hitRadius = t.radius + (b.reflected ? 2.6 : b.homing ? 1.8 : 1.25);
        if (Vector3.Distance(b.pos, t.position) <= hitRadius) {
          t.onHit(b.damage);
          this.spawnExplosion(
            b.pos,
            b.reflected ? new Color3(0.42, 0.96, 1.0) : new Color3(1.0, 0.86, 0.32),
            b.reflected ? 6.4 : 2.8
          );

          // Roguelite: Bibingka Chain Lightning arcs to nearby targets!
          if (!b.reflected && roguelite.chainLightningLevel > 0) {
            let chainsLeft = roguelite.chainLightningLevel + 1;
            for (const other of allTargets) {
              if (other.id === t.id || chainsLeft <= 0) continue;
              if (Vector3.Distance(t.position, other.position) <= 28) {
                this.spawnBeamLine(t.position.clone(), other.position.clone(), new Color3(0.42, 0.96, 1.0));
                other.onHit(Math.round(b.damage * 0.75));
                chainsLeft--;
              }
            }
          }

          if (b.reflected && t.kind === 'krampus') {
            callbacks.onParryMeteorHitKrampus?.();
          }
          hit = true;
          break;
        }
      }

      if (hit || b.age > 1.65 || Vector3.Distance(b.pos, sleighPos) > 135) {
        b.mesh.dispose();
        this.bolts.splice(i, 1);
      }
    }

    // Collect Magnetized XP Spirit Stars!
    const gemMagnetRadius = 22 + roguelite.joseMariAuraLevel * 14;
    for (let i = this.xpGems.length - 1; i >= 0; i--) {
      const g = this.xpGems[i];
      g.age += dt;
      g.mesh.rotation.y += dt * 4.2;
      const dist = Vector3.Distance(g.pos, sleighPos);
      if (dist < gemMagnetRadius) {
        Vector3.LerpToRef(g.pos, sleighPos, Math.min(1, dt * 9.5), g.pos);
        g.mesh.position.copyFrom(g.pos);
      }
      if (dist < 4.5) {
        callbacks.onXpGemCollected(g.value);
        g.mesh.dispose();
        this.xpGems.splice(i, 1);
      } else if (g.age > 16) {
        g.mesh.dispose();
        this.xpGems.splice(i, 1);
      }
    }

    // Decay Chain Lightning & Parol Drone Laser Beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) {
        this.beams[i].mesh.dispose();
        this.beams.splice(i, 1);
      }
    }

    // Update impact shockwave rings
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.life += dt;
      if (ex.life >= ex.maxLife) {
        ex.mesh.dispose();
        ex.mat.dispose();
        this.explosions.splice(i, 1);
        continue;
      }
      const p = ex.life / ex.maxLife;
      const sc = 0.8 + p * ex.maxScale;
      ex.mesh.scaling.set(sc, sc, sc);
      ex.mat.alpha = Math.max(0, 0.92 * (1 - p));
    }
  }

  dispose(): void {
    for (const b of this.bolts) b.mesh.dispose();
    for (const g of this.xpGems) g.mesh.dispose();
    for (const beam of this.beams) beam.mesh.dispose();
    for (const fp of this.firePatches) fp.mesh.dispose();
    for (const ex of this.explosions) {
      ex.mesh.dispose();
      ex.mat.dispose();
    }
    this.boltMat.dispose();
    this.feverBoltMat.dispose();
    this.missileMat.dispose();
    this.parryMeteorMat.dispose();
    this.xpGemMat.dispose();
    this.firePatchMat.dispose();
    this.batBodyMat.dispose();
    this.batWingMat.dispose();
    this.batEyeMat.dispose();
    this.root.dispose(false, true);
  }
}
