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
  hp: number;
  grazed: boolean;
  seeker: boolean;
  baseY: number;
  phase: number;
}

const MINE_POOL_SIZE = 12;

/**
 * Dark-fantasy forged-iron spiked Sky-Mines tethered by interlocking iron chain links
 * beneath obsidian-crimson striped hazard balloons (matching the rebuilt Krampus boss!).
 */
export class HazardSystem {
  private readonly root: TransformNode;
  private readonly mines: SkyMine[] = [];
  private readonly ironMat: PBRMaterial;
  private readonly bandMat: PBRMaterial;
  private readonly emberTipMat: StandardMaterial;
  private readonly auraMat: StandardMaterial;
  private readonly balloonMat: PBRMaterial;
  private nextMineZ = 82;
  private density = 0.2;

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

      // 1. Forged-Iron Naval Mine Sphere + Crossed Riveted Equator Bands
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

      // Glowing molten-ember eyes/vents etched onto front of mine (subtle dark-fantasy skull silhouette!)
      for (const s of [-0.34, 0.34]) {
        const vent = MeshBuilder.CreateBox(`mineVent_${i}_${s}`, { width: 0.28, height: 0.15, depth: 0.12 }, scene);
        vent.position.set(s, 0.16, -1.04);
        vent.rotation.z = s > 0 ? 0.25 : -0.25;
        vent.material = this.emberTipMat;
        vent.parent = mineBody;
      }

      // 2. Tapered Forged-Iron Detonator Spikes with Pulsing Crimson-Ember Tips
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

      // 3. Interlocking Forged-Iron Chain Links (replaces solid cylinder stick!)
      for (let c = 0; c < 5; c++) {
        const link = MeshBuilder.CreateTorus(`mineChainLink_${i}_${c}`, { diameter: 0.38, thickness: 0.085, tessellation: 10 }, scene);
        link.scaling = new Vector3(0.72, 1.32, 0.72);
        link.position.y = 1.25 + c * 0.36;
        link.rotation.y = (c % 2) * (Math.PI / 2);
        link.material = this.ironMat;
        link.parent = mRoot;
      }

      // 4. Sculpted Dark-Obsidian Striped Storm Hazard Balloon + Iron Collar & Ember Beacon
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

      // 5. Crisp Crimson Hazard Warning Ring (keeps mines instantly readable in snowstorms!)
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
        hp: 15,
        grazed: false,
        seeker: i % 3 === 0,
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
    this.nextMineZ = 88;
    for (const mine of this.mines) {
      this.placeMine(mine, this.nextMineZ);
      this.nextMineZ += 30;
    }
  }

  setDensity(density: number): void {
    this.density = Math.max(0, Math.min(1, density));
  }

  private placeMine(mine: SkyMine, zPos: number): void {
    const enabled = Math.random() < this.density;
    mine.active = enabled;
    mine.hp = 15;
    mine.grazed = false;
    mine.root.setEnabled(enabled);
    if (enabled) {
      const x = (Math.random() - 0.5) * 46;
      mine.baseY = 12.6 + Math.random() * 9.5;
      mine.root.position.set(x, mine.baseY, zPos);
      mine.root.scaling.setAll(0.9);
    } else {
      mine.root.position.set(0, -40, zPos);
    }
  }

  /**
   * Returns shootable mine targets for Santa's Peppermint Star Blaster!
   */
  getCombatTargets(onMineDestroyed: (pos: Vector3) => void): CombatTargetDescriptor[] {
    const out: CombatTargetDescriptor[] = [];
    for (let i = 0; i < this.mines.length; i++) {
      const m = this.mines[i];
      if (!m.active) continue;
      out.push({
        id: `mine_${i}`,
        label: 'SKY-MINE',
        position: m.root.position,
        radius: 2.35,
        kind: 'mine',
        onHit: (dmg) => {
          m.hp -= dmg;
          if (m.hp <= 0) {
            const pos = m.root.position.clone();
            m.active = false;
            m.root.setEnabled(false);
            onMineDestroyed(pos);
          }
        }
      });
    }
    return out;
  }

  /**
   * Clears all mines within shockwave radius when Santa triggers Snow Shield Pulse!
   */
  clearMinesInRadius(center: Vector3, radius: number): number {
    let cleared = 0;
    for (const m of this.mines) {
      if (!m.active) continue;
      if (Vector3.Distance(center, m.root.position) <= radius) {
        m.active = false;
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
    // Pulse glowing crimson detonator tips smoothly
    const emberPulse = 0.8 + Math.sin(time * 9) * 0.35;
    this.emberTipMat.emissiveColor.set(emberPulse, 0.16 * emberPulse, 0.1 * emberPulse);

    for (const mine of this.mines) {
      // Recycle passed mines cleanly BEFORE they ever reach the camera lens at z - 13
      if (mine.root.position.z < sleighPos.z - 5.5) {
        this.nextMineZ = Math.max(this.nextMineZ, sleighPos.z + 95);
        this.placeMine(mine, this.nextMineZ);
        this.nextMineZ += Math.max(20, 34 - this.density * 13);
        continue;
      }
      if (!mine.active) continue;

      const zRel = mine.root.position.z - sleighPos.z;
      if (zRel < -1.5) {
        const fade = Math.max(0.05, 1 - (-1.5 - zRel) / 3.8);
        mine.root.scaling.setAll(0.9 * fade);
      } else {
        mine.root.scaling.setAll(0.9);
      }

      // Seeker mines gently wake up and drift toward Santa's lane when within 42m!
      if (mine.seeker && zRel > 4 && zRel < 42) {
        const dx = sleighPos.x - mine.root.position.x;
        mine.root.position.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * 4.2);
      }

      mine.root.position.y = mine.baseY + Math.sin(time * 2.2 + mine.phase) * 0.72;
      mine.root.rotation.z = Math.sin(time * 1.9 + mine.phase) * 0.08;
      mine.mineBody.rotation.y += dt * 1.35;
      mine.auraRing.rotation.y -= dt * 2.2;

      const dist = Vector3.Distance(sleighPos, mine.root.position);
      if (dist < 2.95) {
        mine.active = false;
        mine.root.setEnabled(false);
        onHitMine();
      } else if (!mine.grazed && zRel < 2.0 && dist < GAME_CONFIG.combat.grazeRadius) {
        mine.grazed = true;
        onGrazedMine?.();
      }
    }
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
