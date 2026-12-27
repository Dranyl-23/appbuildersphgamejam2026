import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';

import { GAME_CONFIG } from '../app/GameConfig';

export interface CombatTargetDescriptor {
  id: string;
  label: string;
  position: Vector3;
  radius: number;
  kind: 'krampus' | 'bat' | 'mine' | 'frozen_chimney';
  onHit: (damage: number) => void;
}

interface PlayerBolt {
  mesh: Mesh;
  pos: Vector3;
  vel: Vector3;
  damage: number;
  reflected: boolean;
  age: number;
}

interface ShadowBat {
  root: TransformNode;
  leftWing: Mesh;
  rightWing: Mesh;
  active: boolean;
  hp: number;
  grazed: boolean;
  baseX: number;
  baseY: number;
  speedZ: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
}

interface CombatExplosion {
  mesh: Mesh;
  mat: StandardMaterial;
  life: number;
  maxLife: number;
  maxScale: number;
}

const BAT_POOL_SIZE = 10;

/**
 * Star Fox-style sleigh combat system:
 * - Twin Peppermint Star Blaster cannons (triple spread during Fever Overdrive) with soft forward lock-on
 * - Swooping dark-fantasy Shadow Bat / Krampus Imp squadrons flying in dynamic V & weave formations
 * - Reflected Star-Meteor counter-projectiles fired back at Krampus on Barrel Roll / Snow Shield parry
 * - Crisp explosive starburst impact rings
 */
export class CombatSystem {
  private readonly root: TransformNode;
  private readonly boltMat: StandardMaterial;
  private readonly feverBoltMat: StandardMaterial;
  private readonly parryMeteorMat: StandardMaterial;
  private readonly batBodyMat: PBRMaterial;
  private readonly batWingMat: PBRMaterial;
  private readonly batEyeMat: StandardMaterial;

  private readonly bolts: PlayerBolt[] = [];
  private readonly bats: ShadowBat[] = [];
  private readonly explosions: CombatExplosion[] = [];

  private fireCooldown = 0;
  private cannonSide = 1;
  private batSpawnTimer = 4.0;
  private batIntensity = 0.5;

  reticleLocked = false;
  reticleTargetLabel: string | null = null;
  private lockedTargetPos: Vector3 | null = null;

  constructor(private readonly scene: Scene) {
    this.root = new TransformNode('combatRoot', scene);

    this.boltMat = new StandardMaterial('starBoltMat', scene);
    this.boltMat.emissiveColor = new Color3(1.0, 0.86, 0.34);
    this.boltMat.diffuseColor = Color3.Black();
    this.boltMat.disableLighting = true;

    this.feverBoltMat = new StandardMaterial('feverStarBoltMat', scene);
    this.feverBoltMat.emissiveColor = new Color3(0.42, 0.98, 0.94);
    this.feverBoltMat.diffuseColor = Color3.Black();
    this.feverBoltMat.disableLighting = true;

    this.parryMeteorMat = new StandardMaterial('parryMeteorMat', scene);
    this.parryMeteorMat.emissiveColor = new Color3(0.5, 0.96, 1.0);
    this.parryMeteorMat.diffuseColor = Color3.Black();
    this.parryMeteorMat.disableLighting = true;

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
  }

  private createBat(idx: number): ShadowBat {
    const bRoot = new TransformNode(`shadowBat_${idx}`, this.scene);
    bRoot.parent = this.root;

    const torso = MeshBuilder.CreateSphere(`batTorso_${idx}`, { diameter: 1.15, segments: 10 }, this.scene);
    torso.scaling = new Vector3(0.95, 0.85, 1.35);
    torso.material = this.batBodyMat;
    torso.parent = bRoot;

    // Pointed devil ears & blazing ember eyes
    for (const s of [-1, 1]) {
      const ear = MeshBuilder.CreateCylinder(
        `batEar_${idx}_${s}`,
        { diameterTop: 0.02, diameterBottom: 0.22, height: 0.55, tessellation: 5 },
        this.scene
      );
      ear.position.set(s * 0.26, 0.55, -0.35);
      ear.rotation.z = s * -0.35;
      ear.material = this.batBodyMat;
      ear.parent = bRoot;

      const eye = MeshBuilder.CreateSphere(`batEye_${idx}_${s}`, { diameter: 0.2, segments: 6 }, this.scene);
      eye.position.set(s * 0.22, 0.12, -0.66);
      eye.material = this.batEyeMat;
      eye.parent = bRoot;
    }

    const leftWing = MeshBuilder.CreateBox(`batLWing_${idx}`, { width: 2.0, height: 0.08, depth: 1.15 }, this.scene);
    leftWing.setPivotPoint(new Vector3(1.0, 0, 0));
    leftWing.position.set(-1.35, 0.1, 0.1);
    leftWing.material = this.batWingMat;
    leftWing.parent = bRoot;

    const rightWing = MeshBuilder.CreateBox(`batRWing_${idx}`, { width: 2.0, height: 0.08, depth: 1.15 }, this.scene);
    rightWing.setPivotPoint(new Vector3(-1.0, 0, 0));
    rightWing.position.set(1.35, 0.1, 0.1);
    rightWing.material = this.batWingMat;
    rightWing.parent = bRoot;

    bRoot.setEnabled(false);
    return {
      root: bRoot,
      leftWing,
      rightWing,
      active: false,
      hp: 1,
      grazed: false,
      baseX: 0,
      baseY: 16,
      speedZ: 12,
      swayAmp: 4,
      swayFreq: 2.4,
      phase: idx * 1.3
    };
  }

  setVisible(visible: boolean): void {
    this.root.setEnabled(visible);
  }

  reset(batIntensity: number): void {
    this.batIntensity = batIntensity;
    this.fireCooldown = 0;
    this.batSpawnTimer = 3.2;
    this.reticleLocked = false;
    this.reticleTargetLabel = null;
    this.lockedTargetPos = null;

    for (const b of this.bolts) b.mesh.dispose();
    this.bolts.length = 0;

    for (const ex of this.explosions) {
      ex.mesh.dispose();
      ex.mat.dispose();
    }
    this.explosions.length = 0;

    for (const bat of this.bats) {
      bat.active = false;
      bat.grazed = false;
      bat.root.setEnabled(false);
    }
  }

  setBatIntensity(intensity: number): void {
    this.batIntensity = Math.max(0, Math.min(1, intensity));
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

  /**
   * Spawns a V-formation flock of 3–4 swooping Shadow Bats ahead of Santa!
   */
  spawnBatSquadron(sleighPos: Vector3, count = 3): void {
    const centerX = Math.max(-18, Math.min(18, sleighPos.x * 0.45 + (Math.random() - 0.5) * 20));
    const centerY = Math.max(12.6, Math.min(22.2, sleighPos.y + (Math.random() - 0.5) * 6));
    let spawned = 0;

    for (const bat of this.bats) {
      if (bat.active) continue;
      const offsetIdx = spawned - Math.floor(count / 2);
      bat.active = true;
      bat.hp = 1;
      bat.grazed = false;
      bat.baseX = Math.max(-24, Math.min(24, centerX + offsetIdx * 6.2));
      bat.baseY = Math.max(12.2, Math.min(22.8, centerY + Math.abs(offsetIdx) * 1.4));
      bat.speedZ = 10 + Math.random() * 6;
      bat.swayAmp = 3.2 + Math.random() * 2.5;
      bat.swayFreq = 2.0 + Math.random() * 1.2;
      bat.phase = spawned * 0.9 + Math.random() * 2;
      bat.root.position.set(bat.baseX, bat.baseY, sleighPos.z + 96 + Math.abs(offsetIdx) * 8);
      bat.root.scaling.setAll(1.0);
      bat.root.setEnabled(true);
      spawned++;
      if (spawned >= count) break;
    }
  }

  /**
   * Fires Santa's Peppermint Star Blaster! Returns true if a shot fired this frame.
   */
  tryFireBlaster(sleighPos: Vector3, sleighVel: Vector3, feverActive: boolean): boolean {
    if (this.fireCooldown > 0) return false;
    this.fireCooldown = feverActive ? GAME_CONFIG.combat.feverFireCooldown : GAME_CONFIG.combat.fireCooldown;
    this.cannonSide *= -1;

    const boltSpeed = 128 + sleighVel.z;
    const baseDir = this.lockedTargetPos
      ? this.lockedTargetPos.subtract(new Vector3(sleighPos.x, sleighPos.y + 0.5, sleighPos.z + 2.4)).normalize()
      : new Vector3(0, -0.025, 1).normalize();

    const offsets = feverActive ? [-1.5, 0, 1.5] : [this.cannonSide * 1.25];
    const spreadAngles = feverActive ? [-0.055, 0, 0.055] : [0];

    offsets.forEach((xOff, idx) => {
      const origin = new Vector3(sleighPos.x + xOff, sleighPos.y + 0.55, sleighPos.z + 2.6);
      const ang = spreadAngles[idx];
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const dir = new Vector3(baseDir.x * cos + baseDir.z * sin, baseDir.y, -baseDir.x * sin + baseDir.z * cos).normalize();

      const bolt = MeshBuilder.CreateCapsule(
        `starBolt_${Date.now()}_${idx}`,
        { radius: feverActive ? 0.24 : 0.19, height: 2.3, tessellation: 7 },
        this.scene
      );
      bolt.rotation.x = Math.PI / 2;
      bolt.position.copyFrom(origin);
      bolt.material = feverActive ? this.feverBoltMat : this.boltMat;
      bolt.parent = this.root;

      this.bolts.push({
        mesh: bolt,
        pos: origin,
        vel: dir.scale(boltSpeed),
        damage: feverActive ? 16 : 10,
        reflected: false,
        age: 0
      });
    });

    return true;
  }

  /**
   * Launches a supercharged reflected Star-Meteor directly back into Krampus!
   */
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
      age: 0
    });
    this.spawnExplosion(origin, new Color3(0.42, 0.96, 1.0), 4.8);
  }

  /**
   * Clears all Shadow Bats within Snow Shield shockwave radius.
   */
  clearBatsInRadius(center: Vector3, radius: number): number {
    let cleared = 0;
    for (const bat of this.bats) {
      if (!bat.active) continue;
      if (Vector3.Distance(center, bat.root.position) <= radius) {
        this.spawnExplosion(bat.root.position, new Color3(0.45, 0.95, 1.0), 4.0);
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
    externalTargets: CombatTargetDescriptor[],
    callbacks: {
      onBatKilled: (pos: Vector3) => void;
      onBatHitPlayer: () => void;
      onBatGrazed: () => void;
      onParryMeteorHitKrampus?: () => void;
    }
  ): void {
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);

    // Periodically spawn Shadow Bat squadrons scaled by mission intensity
    if (this.batIntensity > 0.05) {
      this.batSpawnTimer -= dt;
      if (this.batSpawnTimer <= 0) {
        this.batSpawnTimer = Math.max(4.6, 10.5 - this.batIntensity * 5.2);
        const squadSize = this.batIntensity > 0.72 ? 4 : 3;
        this.spawnBatSquadron(sleighPos, squadSize);
      }
    }

    // Build combined combat target list (external targets + active Shadow Bats)
    const allTargets: CombatTargetDescriptor[] = [...externalTargets];

    for (let i = 0; i < this.bats.length; i++) {
      const bat = this.bats[i];
      if (!bat.active) continue;

      // Move bat toward Santa while weaving menacingly across the sky
      bat.root.position.z -= bat.speedZ * dt;
      bat.root.position.x = bat.baseX + Math.sin(time * bat.swayFreq + bat.phase) * bat.swayAmp;
      bat.root.position.y = bat.baseY + Math.cos(time * (bat.swayFreq * 1.2) + bat.phase) * 1.5;

      const flap = Math.sin(time * 16 + bat.phase) * 0.75;
      bat.leftWing.rotation.z = flap;
      bat.rightWing.rotation.z = -flap;

      const zRel = bat.root.position.z - sleighPos.z;
      if (zRel < -5.5) {
        bat.active = false;
        bat.root.setEnabled(false);
        continue;
      }
      if (zRel < -1.5) {
        bat.root.scaling.setAll(Math.max(0.05, 1 - (-1.5 - zRel) / 3.8));
      }

      const distToSleigh = Vector3.Distance(bat.root.position, sleighPos);
      if (distToSleigh < 2.8) {
        this.spawnExplosion(bat.root.position, new Color3(1.0, 0.25, 0.35), 3.6);
        bat.active = false;
        bat.root.setEnabled(false);
        callbacks.onBatHitPlayer();
        continue;
      } else if (!bat.grazed && zRel < 2.2 && distToSleigh < GAME_CONFIG.combat.grazeRadius) {
        bat.grazed = true;
        callbacks.onBatGrazed();
      }

      allTargets.push({
        id: `bat_${i}`,
        label: 'SHADOW BAT',
        position: bat.root.position,
        radius: 2.85,
        kind: 'bat',
        onHit: (dmg) => {
          bat.hp -= dmg;
          if (bat.hp <= 0) {
            this.spawnExplosion(bat.root.position, new Color3(1.0, 0.62, 0.2), 4.4);
            bat.active = false;
            bat.root.setEnabled(false);
            callbacks.onBatKilled(bat.root.position.clone());
          }
        }
      });
    }

    // Star Fox Soft Forward Cone Target Lock-On
    let bestTarget: CombatTargetDescriptor | null = null;
    let bestScore = Infinity;
    for (const t of allTargets) {
      const dz = t.position.z - sleighPos.z;
      if (dz < 5 || dz > 92) continue;
      const dx = t.position.x - sleighPos.x;
      const dy = t.position.y - (sleighPos.y + 0.4);
      const lateral = Math.hypot(dx, dy);
      const coneLimit = 4.2 + dz * 0.24; // ~13.5 deg forward lock cone
      if (lateral <= coneLimit) {
        const priorityBias = t.kind === 'krampus' ? 0.62 : t.kind === 'bat' ? 0.8 : t.kind === 'frozen_chimney' ? 0.85 : 1.0;
        const score = (lateral * 2.4 + dz * 0.32) * priorityBias;
        if (score < bestScore) {
          bestScore = score;
          bestTarget = t;
        }
      }
    }

    this.reticleLocked = bestTarget !== null;
    this.reticleTargetLabel = bestTarget ? bestTarget.label : null;
    this.lockedTargetPos = bestTarget ? bestTarget.position : null;

    // Step player Star Blaster bolts & Reflected Star-Meteors
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.age += dt;
      b.pos.addInPlace(b.vel.scale(dt));
      b.mesh.position.copyFrom(b.pos);
      if (b.reflected) {
        b.mesh.rotation.y += dt * 10;
        b.mesh.rotation.x += dt * 7;
      }

      let hit = false;
      for (const t of allTargets) {
        if (b.reflected && t.kind !== 'krampus') continue;
        const hitRadius = t.radius + (b.reflected ? 2.4 : 1.15);
        if (Vector3.Distance(b.pos, t.position) <= hitRadius) {
          t.onHit(b.damage);
          this.spawnExplosion(
            b.pos,
            b.reflected ? new Color3(0.42, 0.96, 1.0) : new Color3(1.0, 0.86, 0.32),
            b.reflected ? 6.4 : 2.8
          );
          if (b.reflected && t.kind === 'krampus') {
            callbacks.onParryMeteorHitKrampus?.();
          }
          hit = true;
          break;
        }
      }

      if (hit || b.age > 1.35 || b.pos.z > sleighPos.z + 115) {
        b.mesh.dispose();
        this.bolts.splice(i, 1);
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
    for (const ex of this.explosions) {
      ex.mesh.dispose();
      ex.mat.dispose();
    }
    this.boltMat.dispose();
    this.feverBoltMat.dispose();
    this.parryMeteorMat.dispose();
    this.batBodyMat.dispose();
    this.batWingMat.dispose();
    this.batEyeMat.dispose();
    this.root.dispose(false, true);
  }
}
