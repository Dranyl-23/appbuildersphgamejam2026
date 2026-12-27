import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';

interface SkyMine {
  root: TransformNode;
  active: boolean;
  baseY: number;
  phase: number;
}

const MINE_POOL_SIZE = 14;

/**
 * Recyclable floating Skull Sky-Mines (inspired by visuals/Items/Screenshot 210006)
 * hanging from eerie blue-violet hazard balloons across the night flight lanes.
 */
export class HazardSystem {
  private readonly root: TransformNode;
  private readonly mines: SkyMine[] = [];
  private nextMineZ = 75;
  private density = 0.2;

  constructor(scene: Scene) {
    this.root = new TransformNode('hazardRoot', scene);

    const mineMat = new StandardMaterial('skyMineIronMat', scene);
    mineMat.diffuseColor = new Color3(0.18, 0.14, 0.24);
    mineMat.emissiveColor = new Color3(0.28, 0.06, 0.22);

    const spikeMat = new StandardMaterial('skyMineSpikeMat', scene);
    spikeMat.emissiveColor = new Color3(1.0, 0.2, 0.45);

    const balloonMat = new StandardMaterial('skyMineBalloonMat', scene);
    balloonMat.diffuseColor = new Color3(0.16, 0.34, 0.48);
    balloonMat.emissiveColor = new Color3(0.18, 0.12, 0.36);

    for (let i = 0; i < MINE_POOL_SIZE; i++) {
      const mRoot = new TransformNode(`skyMine_${i}`, scene);
      mRoot.parent = this.root;

      const bomb = MeshBuilder.CreateSphere(`mineBomb_${i}`, { diameter: 2.3, segments: 10 }, scene);
      bomb.material = mineMat;
      bomb.parent = mRoot;

      // Glowing danger spikes
      for (const dir of [
        new Vector3(1.2, 0, 0),
        new Vector3(-1.2, 0, 0),
        new Vector3(0, 0, 1.2),
        new Vector3(0, 0, -1.2),
        new Vector3(0, -1.2, 0)
      ]) {
        const sp = MeshBuilder.CreateSphere(`mineSp_${i}`, { diameter: 0.48, segments: 6 }, scene);
        sp.position = dir;
        sp.material = spikeMat;
        sp.parent = mRoot;
      }

      const balloon = MeshBuilder.CreateSphere(`mineBalloon_${i}`, { diameter: 2.8, segments: 10 }, scene);
      balloon.position.y = 3.8;
      balloon.material = balloonMat;
      balloon.parent = mRoot;

      const chain = MeshBuilder.CreateCylinder(`mineChain_${i}`, { diameter: 0.12, height: 2.6, tessellation: 6 }, scene);
      chain.position.y = 2.0;
      chain.material = mineMat;
      chain.parent = mRoot;

      mRoot.setEnabled(false);
      this.mines.push({ root: mRoot, active: false, baseY: 16, phase: i * 0.9 });
    }
  }

  reset(density: number): void {
    this.density = density;
    this.nextMineZ = 82;
    for (const mine of this.mines) {
      this.placeMine(mine, this.nextMineZ);
      this.nextMineZ += 26;
    }
  }

  setDensity(density: number): void {
    this.density = Math.max(0, Math.min(1, density));
  }

  private placeMine(mine: SkyMine, zPos: number): void {
    const enabled = Math.random() < this.density;
    mine.active = enabled;
    mine.root.setEnabled(enabled);
    if (enabled) {
      const x = (Math.random() - 0.5) * 44;
      mine.baseY = 13.0 + Math.random() * 7.5;
      mine.root.position.set(x, mine.baseY, zPos);
    } else {
      mine.root.position.set(0, -40, zPos);
    }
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

  update(dt: number, time: number, sleighPos: Vector3, onHitMine: () => void): void {
    for (const mine of this.mines) {
      if (mine.root.position.z < sleighPos.z - 22) {
        this.placeMine(mine, this.nextMineZ);
        this.nextMineZ += Math.max(18, 34 - this.density * 14);
        continue;
      }
      if (!mine.active) continue;

      mine.root.position.y = mine.baseY + Math.sin(time * 2.2 + mine.phase) * 0.8;
      mine.root.rotation.y += dt * 1.1;

      if (Vector3.Distance(sleighPos, mine.root.position) < 3.1) {
        mine.active = false;
        mine.root.setEnabled(false);
        onHitMine();
      }
    }
  }

  dispose(): void {
    this.root.dispose(false, true);
  }
}
