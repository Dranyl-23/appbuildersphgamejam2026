import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';

import { GAME_CONFIG } from '../app/GameConfig';
import type { ProceduralTexturePack } from '../graphics/ProceduralTextures';
import type { CombatTargetDescriptor } from './CombatSystem';

interface SkyMine {
  root: TransformNode;
  mineBody: TransformNode;
  auraRing: Mesh;
  active: boolean;
  respawnTimer: number;
  hp: number;
  grazed: boolean;
  seeker: boolean;
  orbitAngle: number;
  orbitRadius: number;
  orbitDir: number;
  baseY: number;
  phase: number;
}

const MINE_POOL_SIZE = 14;

/**
 * Dark-fantasy forged-iron spiked Sky-Mines patrolling 360 degrees around the Barrio Arena!
 * Destructible with Santa's Star Blaster, grazeable for bonus points, and cleared by Snow Shield.
 */
export class HazardSystem {
  private readonly root: TransformNode;
  private readonly mines: SkyMine[] = [];
  private readonly ironMat: PBRMaterial;
  private readonly bandMat: PBRMaterial;
  private readonly emberTipMat: StandardMaterial;
  private readonly auraMat: StandardMaterial;
  private readonly balloonMat: PBRMaterial;
  private density = 0.45;

  constructor(scene: Scene, textures: ProceduralTexturePack) {
    this.root = new TransformNode('hazardRoot', scene);

    this.ironMat = new PBRMaterial('skyMineForgedIronPbr', scene);
    this.ironMat.albedoColor = new Color3(0.15, 0.14, 0.19);
    this.ironMat.emissiveColor = new Color3(0.04, 0.015, 0.025);
    this.ironMat.metallic = 0.88;
    this.ironMat.roughness = 0.36;

    this.bandMat = new PBRMaterial('skyMineBronzeBandPbr', scene);
    this.bandMat.albedoColor = new Color3(0.45, 0.24, 0.16);
    this.bandMat.emissiveColor = new Color3(0.08, 0.02, 0.01);
    this.bandMat.metallic = 0.84;
    this.bandMat.roughness = 0.34;

    this.emberTipMat = new StandardMaterial('skyMineEmberTipMat', scene);
    this.emberTipMat.emissiveColor = new Color3(1.0, 0.24, 0.16);
    this.emberTipMat.diffuseColor = Color3.Black();
    this.emberTipMat.disableLighting = true;

    this.auraMat = new StandardMaterial('skyMineDangerRingMat', scene);
    this.auraMat.emissiveColor = new Color3(1.0, 0.18, 0.34);
    this.auraMat.diffuseColor = Color3.Black();
    this.auraMat.alpha = 0.62;
    this.auraMat.disableLighting = true;

    this.balloonMat = new PBRMaterial('skyMineBalloonPbr', scene);
    this.balloonMat.albedoTexture = textures.balloonCanopy;
    this.balloonMat.albedoColor = new Color3(0.36, 0.12, 0.26);
    this.balloonMat.emissiveColor = new Color3(0.12, 0.02, 0.06);
    this.balloonMat.metallic = 0.12;
    this.balloonMat.roughness = 0.48;

    const spikeDirs: [Vector3, Vector3][] = [
      [new Vector3(1, 0, 0), new Vector3(0, 0, -Math.PI / 2)],
      [new Vector3(-1, 0, 0), new Vector3(0, 0, Math.PI / 2)],
      [new Vector3(0, 0, 1), new Vector3(Math.PI / 2, 0, 0)],
      [new Vector3(0, 0, -1), new Vector3(-Math.PI / 2, 0, 0)],
      [new Vector3(0, -1, 0), new Vector3(Math.PI, 0, 0)],
      [new Vector3(0.7, -0.55, 0.45).normalize(), new Vector3(0.55, 0, -2.2)],
      [new Vector3(-0.7, -0.55, -0.45).normalize(), new Vector3(-0.55, 0, 2.2)]
    ];

    for (let i = 0; i < MINE_POOL_SIZE; i++) {
      const mRoot = new TransformNode(`skyMine_${i}`, scene);
      mRoot.parent = this.root;

      const mineBody = new TransformNode(`mineBody_${i}`, scene);
      mineBody.parent = mRoot;

      const hull = MeshBuilder.CreateSphere(`mineHull_${i}`, { diameter: 2.15, segments: 14 }, scene);
      hull.material = this.ironMat;
      hull.parent = mineBody;

      const eqBandA = MeshBuilder.CreateTorus(`mineBandA_${i}`, { diameter: 2.16, thickness: 0.16, tessellation: 18 }, scene);
      eqBandA.material = this.bandMat;
      eqBandA.parent = mineBody;

      const eqBandB = MeshBuilder.CreateTorus(`mineBandB_${i}`, { diameter: 2.16, thickness: 0.14, tessellation: 18 }, scene);
      eqBandB.rotation.x = Math.PI / 2;
      eqBandB.material = this.bandMat;
      eqBandB.parent = mineBody;

      for (const s of [-0.34, 0.34]) {
        const vent = MeshBuilder.CreateBox(`mineVent_${i}_${s}`, { width: 0.28, height: 0.15, depth: 0.12 }, scene);
        vent.position.set(s, 0.16, -1.04);
        vent.rotation.z = s > 0 ? 0.25 : -0.25;
        vent.material = this.emberTipMat;
        vent.parent = mineBody;
      }

      spikeDirs.forEach(([dir, rot], idx) => {
        const spike = MeshBuilder.CreateCylinder(
          `mineSpike_${i}_${idx}`,
          { diameterTop: 0.08, diameterBottom: 0.34, height: 0.68, tessellation: 7 },
          scene
        );
        spike.position = dir.scale(1.18);
        spike.rotation = rot;
        spike.material = this.ironMat;
        spike.parent = mineBody;

        const tip = MeshBuilder.CreateSphere(`mineTip_${i}_${idx}`, { diameter: 0.22, segments: 6 }, scene);
        tip.position = dir.scale(1.52);
        tip.material = this.emberTipMat;
        tip.parent = mineBody;
      });

      for (let c = 0; c < 5; c++) {
        const link = MeshBuilder.CreateTorus(`mineChainLink_${i}_${c}`, { diameter: 0.38, thickness: 0.085, tessellation: 10 }, scene);
        link.scaling = new Vector3(0.72, 1.32, 0.72);
        link.position.y = 1.25 + c * 0.36;
        link.rotation.y = (c % 2) * (Math.PI / 2);
        link.material = this.ironMat;
        link.parent = mRoot;
      }

      const balloon = MeshBuilder.CreateSphere(`mineBalloon_${i}`, { diameter: 2.3, segments: 16 }, scene);
      balloon.scaling = new Vector3(1.0, 1.16, 1.0);
      balloon.position.y = 4.15;
      balloon.material = this.balloonMat;
      balloon.parent = mRoot;

      const collar = MeshBuilder.CreateTorus(`mineCollar_${i}`, { diameter: 0.64, thickness: 0.11, tessellation: 12 }, scene);
      collar.position.y = 2.86;
      collar.material = this.bandMat;
      collar.parent = mRoot;

      const beacon = MeshBuilder.CreateSphere(`mineBeacon_${i}`, { diameter: 0.34, segments: 8 }, scene);
      beacon.position.y = 2.95;
      beacon.material = this.emberTipMat;
      beacon.parent = mRoot;

      const auraRing = MeshBuilder.CreateTorus(`mineAura_${i}`, { diameter: 3.45, thickness: 0.1, tessellation: 20 }, scene);
      auraRing.rotation.x = 0.28;
      auraRing.material = this.auraMat;
      auraRing.parent = mRoot;

      mRoot.setEnabled(false);
      this.mines.push({
        root: mRoot,
        mineBody,
        auraRing,
        active: false,
        respawnTimer: 0,
        hp: 15,
        grazed: false,
        seeker: i % 3 === 0,
        orbitAngle: (i / MINE_POOL_SIZE) * Math.PI * 2,
        orbitRadius: 36 + (i % 4) * 18,
        orbitDir: i % 2 === 0 ? 1 : -1,
        baseY: 16,
        phase: i * 0.9
      });
    }

    this.root.setEnabled(false);
  }

  setVisible(visible: boolean): void {
    this.root.setEnabled(visible);
  }

  reset(density: number): void {
    this.density = density;
    this.mines.forEach((mine, idx) => {
      const activeCount = Math.max(4, Math.round(MINE_POOL_SIZE * Math.min(1, density + 0.18)));
      if (idx < activeCount) {
        this.spawnMine(mine, idx);
      } else {
        mine.active = false;
        mine.respawnTimer = 999;
        mine.root.setEnabled(false);
      }
    });
  }

  setDensity(density: number): void {
    this.density = Math.max(0, Math.min(1, density));
  }

  private spawnMine(mine: SkyMine, idx: number, avoidPos?: Vector3): void {
    let ang = (idx / MINE_POOL_SIZE) * Math.PI * 2 + Math.random() * 0.9;
    let rad = 32 + Math.random() * 62;
    let x = Math.cos(ang) * rad;
    let z = Math.sin(ang) * rad;
    if (avoidPos && Math.hypot(x - avoidPos.x, z - avoidPos.z) < 28) {
      ang += Math.PI;
      x = Math.cos(ang) * rad;
      z = Math.sin(ang) * rad;
    }

    mine.active = true;
    mine.respawnTimer = 0;
    mine.hp = 15;
    mine.grazed = false;
    mine.orbitAngle = ang;
    mine.orbitRadius = rad;
    mine.baseY = 12.6 + Math.random() * 9.5;
    mine.root.position.set(x, mine.baseY, z);
    mine.root.scaling.setAll(0.9);
    mine.root.setEnabled(true);
  }

  getCombatTargets(onMineDestroyed: (pos: Vector3) => void): CombatTargetDescriptor[] {
    const out: CombatTargetDescriptor[] = [];
    for (let i = 0; i < this.mines.length; i++) {
      const m = this.mines[i];
      if (!m.active) continue;
      out.push({
        id: `mine_${i}`,
        label: 'SKY-MINE',
        position: m.root.position,
        radius: 2.45,
        kind: 'mine',
        onHit: (dmg) => {
          m.hp -= dmg;
          if (m.hp <= 0) {
            const pos = m.root.position.clone();
            m.active = false;
            m.respawnTimer = 9.0;
            m.root.setEnabled(false);
            onMineDestroyed(pos);
          }
        }
      });
    }
    return out;
  }

  clearMinesInRadius(center: Vector3, radius: number): number {
    let cleared = 0;
    for (const m of this.mines) {
      if (!m.active) continue;
      if (Vector3.Distance(center, m.root.position) <= radius) {
        m.active = false;
        m.respawnTimer = 10.0;
        m.root.setEnabled(false);
        cleared++;
      }
    }
    return cleared;
  }

  update(
    dt: number,
    time: number,
    sleighPos: Vector3,
    onHitMine: () => void,
    onGrazedMine?: () => void
  ): void {
    const emberPulse = 0.8 + Math.sin(time * 9) * 0.35;
    this.emberTipMat.emissiveColor.set(emberPulse, 0.16 * emberPulse, 0.1 * emberPulse);

    const activeLimit = Math.max(4, Math.round(MINE_POOL_SIZE * Math.min(1, this.density + 0.18)));

    this.mines.forEach((mine, idx) => {
      if (!mine.active) {
        if (idx < activeLimit && mine.respawnTimer >= 500) {
          mine.respawnTimer = 1.5 + idx * 0.35;
        }
        if (mine.respawnTimer < 500) {
          mine.respawnTimer -= dt;
          if (mine.respawnTimer <= 0) {
            this.spawnMine(mine, idx, sleighPos);
          }
        }
        return;
      }

      const dist = Vector3.Distance(sleighPos, mine.root.position);
      if (mine.seeker && dist < 34 && dist > 3.5) {
        // Seeker mines gently drift toward Santa when patrolling nearby!
        const toSleigh = sleighPos.subtract(mine.root.position).normalize();
        mine.root.position.addInPlace(toSleigh.scale(dt * 4.8));
      } else {
        mine.orbitAngle += dt * 0.08 * mine.orbitDir;
        const tx = Math.cos(mine.orbitAngle) * mine.orbitRadius;
        const tz = Math.sin(mine.orbitAngle) * mine.orbitRadius;
        mine.root.position.x += (tx - mine.root.position.x) * Math.min(1, dt * 1.2);
        mine.root.position.z += (tz - mine.root.position.z) * Math.min(1, dt * 1.2);
        mine.root.position.y = mine.baseY + Math.sin(time * 2.2 + mine.phase) * 0.72;
      }

      mine.root.rotation.z = Math.sin(time * 1.9 + mine.phase) * 0.08;
      mine.mineBody.rotation.y += dt * 1.35;
      mine.auraRing.rotation.y -= dt * 2.2;

      if (dist < 2.95) {
        mine.active = false;
        mine.respawnTimer = 9.0;
        mine.root.setEnabled(false);
        onHitMine();
      } else if (!mine.grazed && dist < GAME_CONFIG.combat.grazeRadius) {
        mine.grazed = true;
        onGrazedMine?.();
      } else if (mine.grazed && dist > GAME_CONFIG.combat.grazeRadius + 5) {
        mine.grazed = false;
      }
    });
  }

  dispose(): void {
    this.ironMat.dispose();
    this.bandMat.dispose();
    this.emberTipMat.dispose();
    this.auraMat.dispose();
    this.balloonMat.dispose();
    this.root.dispose(false, true);
  }
}
