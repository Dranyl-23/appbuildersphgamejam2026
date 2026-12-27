import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { LinesMesh } from '@babylonjs/core/Meshes/linesMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';

import { GAME_CONFIG, getComboMultiplier } from '../app/GameConfig';
import type { DeliveryGrade } from '../core/EventBus';
import { giftMatchesRequest, type GiftKind } from '../data/gifts';
import type { VillageHouseTarget } from '../environment/SnowflakeVillage';
import { buildSculptedGiftMesh, type SculptedGiftRig } from '../graphics/GiftMeshBuilder';
import type { ProceduralTexturePack } from '../graphics/ProceduralTextures';
import { CHIMNEY_TARGET_Y, computeGiftLaunchVelocity, simulateBallisticArc, stepBallisticState } from './Ballistics';

interface ActiveGiftProjectile {
  rig: SculptedGiftRig;
  kind: GiftKind;
  pos: Vector3;
  vel: Vector3;
  age: number;
  resolved: boolean;
}

interface BurstParticle {
  mesh: Mesh;
  vel: Vector3;
  life: number;
  maxLife: number;
}

interface ImpactRing {
  mesh: Mesh;
  mat: StandardMaterial;
  life: number;
  maxLife: number;
}

export interface DeliveryOutcome {
  grade: DeliveryGrade;
  pointsDelta: number;
  comboAfter: number;
  isParolBonus: boolean;
  house?: VillageHouseTarget;
}

/**
 * Renders live deterministic trajectory preview + glowing rooftop Drop Halo,
 * flies ribbon-wrapped PBR gift projectiles, resolves single-hit chimney scoring,
 * and triggers celebratory starbursts + expanding golden impact rings!
 */
export class DeliverySystem {
  private readonly root: TransformNode;
  private readonly projectiles: ActiveGiftProjectile[] = [];
  private readonly bursts: BurstParticle[] = [];
  private readonly impactRings: ImpactRing[] = [];
  private readonly burstMat: StandardMaterial;
  private readonly haloRing: Mesh;
  private readonly haloInner: Mesh;
  private readonly haloMat: StandardMaterial;
  private arcLine: LinesMesh | null = null;
  private readonly arcPointsCount = 18;

  lockedHouse: VillageHouseTarget | null = null;
  lastLandingPoint = new Vector3(0, CHIMNEY_TARGET_Y, 24);

  constructor(
    private readonly scene: Scene,
    private readonly textures: ProceduralTexturePack
  ) {
    this.root = new TransformNode('deliverySystemRoot', scene);

    this.haloMat = new StandardMaterial('dropHaloMat', scene);
    this.haloMat.emissiveColor = new Color3(0.32, 0.88, 1.0);
    this.haloMat.diffuseColor = Color3.Black();
    this.haloMat.alpha = 0.82;
    this.haloMat.disableLighting = true;

    this.haloRing = MeshBuilder.CreateTorus('dropHaloRing', { diameter: 6.2, thickness: 0.28, tessellation: 28 }, scene);
    this.haloRing.material = this.haloMat;
    this.haloRing.parent = this.root;

    this.haloInner = MeshBuilder.CreateDisc('dropHaloInner', { radius: 2.6, tessellation: 24 }, scene);
    this.haloInner.rotation.x = Math.PI / 2;
    this.haloInner.material = this.haloMat;
    this.haloInner.parent = this.root;

    this.burstMat = new StandardMaterial('deliveryBurstMat', scene);
    this.burstMat.emissiveColor = new Color3(1.0, 0.85, 0.25);
    this.burstMat.disableLighting = true;

    const initPts: Vector3[] = [];
    for (let i = 0; i < this.arcPointsCount; i++) {
      initPts.push(new Vector3(0, 12, i));
    }
    this.arcLine = MeshBuilder.CreateLines(
      'trajectoryArc',
      { points: initPts, updatable: true, useVertexAlpha: false },
      scene
    );
    this.arcLine.color = new Color3(0.45, 0.92, 1.0);
    this.arcLine.parent = this.root;
  }

  setVisible(visible: boolean): void {
    this.root.setEnabled(visible);
  }

  reset(): void {
    for (const p of this.projectiles) {
      p.rig.dispose();
    }
    this.projectiles.length = 0;
    for (const b of this.bursts) b.mesh.dispose();
    this.bursts.length = 0;
    for (const r of this.impactRings) {
      r.mesh.dispose();
      r.mat.dispose();
    }
    this.impactRings.length = 0;
    this.lockedHouse = null;
  }

  updatePreview(
    sleighPos: Vector3,
    sleighVel: Vector3,
    windX: number,
    windDeflectMult: number,
    haloLockBonus: number,
    houses: readonly VillageHouseTarget[],
    time: number
  ): VillageHouseTarget | null {
    const start = new Vector3(sleighPos.x, sleighPos.y + 0.6, sleighPos.z + 1.2);
    const launchVel = computeGiftLaunchVelocity(sleighVel);
    const sim = simulateBallisticArc(start, launchVel, windX, windDeflectMult, CHIMNEY_TARGET_Y);
    this.lastLandingPoint.copyFrom(sim.landingPoint);

    const sampled: Vector3[] = [];
    for (let i = 0; i < this.arcPointsCount; i++) {
      const idx = Math.min(sim.points.length - 1, Math.floor((i / (this.arcPointsCount - 1)) * (sim.points.length - 1)));
      sampled.push(sim.points[idx]);
    }
    if (this.arcLine) {
      this.arcLine = MeshBuilder.CreateLines('trajectoryArc', { points: sampled, instance: this.arcLine });
    }

    let bestHouse: VillageHouseTarget | null = null;
    let bestDist = GAME_CONFIG.delivery.nearMissRadius * haloLockBonus;
    for (const h of houses) {
      if (h.delivered) continue;
      const dx = h.chimneyWorldPos.x - sim.landingPoint.x;
      const dz = h.chimneyWorldPos.z - sim.landingPoint.z;
      const dist = Math.hypot(dx, dz);
      if (dist < bestDist) {
        bestDist = dist;
        bestHouse = h;
      }
      h.beaconMat.alpha = h.isParolBonus ? 0.44 : 0.28;
    }
    this.lockedHouse = bestHouse;
    if (bestHouse) {
      bestHouse.beaconMat.alpha = 0.78;
    }

    const haloPos = bestHouse ? Vector3.Lerp(sim.landingPoint, bestHouse.chimneyWorldPos, 0.35) : sim.landingPoint;
    this.haloRing.position.set(haloPos.x, CHIMNEY_TARGET_Y + 0.4, haloPos.z);
    this.haloInner.position.set(haloPos.x, CHIMNEY_TARGET_Y + 0.35, haloPos.z);

    if (bestHouse) {
      const pulse = 1.0 + Math.sin(time * 14) * 0.12;
      this.haloRing.scaling.setAll(pulse);
      this.haloMat.emissiveColor.set(1.0, 0.84, 0.22);
      this.haloMat.alpha = 0.9;
      if (this.arcLine) this.arcLine.color = new Color3(1.0, 0.86, 0.28);
    } else {
      this.haloRing.scaling.setAll(1.0);
      this.haloMat.emissiveColor.set(0.32, 0.88, 1.0);
      this.haloMat.alpha = 0.52;
      if (this.arcLine) this.arcLine.color = new Color3(0.45, 0.92, 1.0);
    }

    return bestHouse;
  }

  dropGift(kind: GiftKind, sleighPos: Vector3, sleighVel: Vector3): void {
    const rig = buildSculptedGiftMesh(this.scene, this.textures, {
      namePrefix: `dropped_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      size: 1.32,
      detailed: true
    });
    rig.setKind(kind);
    rig.root.parent = this.root;

    const startPos = new Vector3(sleighPos.x, sleighPos.y + 0.6, sleighPos.z + 1.2);
    rig.root.position.copyFrom(startPos);

    this.projectiles.push({
      rig,
      kind,
      pos: startPos,
      vel: computeGiftLaunchVelocity(sleighVel),
      age: 0,
      resolved: false
    });
  }

  private spawnCelebrationBurst(origin: Vector3, color: Color3): void {
    this.burstMat.emissiveColor.copyFrom(color);
    for (let i = 0; i < 16; i++) {
      const p = MeshBuilder.CreatePolyhedron('confettiStar', { type: 1, size: 0.34 }, this.scene);
      p.position.copyFrom(origin);
      p.material = this.burstMat;
      p.parent = this.root;
      const angle = (i / 16) * Math.PI * 2 + Math.random() * 0.35;
      const speed = 5.0 + Math.random() * 6.5;
      this.bursts.push({
        mesh: p,
        vel: new Vector3(Math.cos(angle) * speed, 9 + Math.random() * 7.5, Math.sin(angle) * speed),
        life: 0,
        maxLife: 0.78 + Math.random() * 0.28
      });
    }

    // Expanding luminous halo shockwave right off the chimney rim!
    const ringMat = new StandardMaterial(`impactRingMat_${Date.now()}_${Math.random()}`, this.scene);
    ringMat.emissiveColor.copyFrom(color);
    ringMat.alpha = 0.92;
    ringMat.disableLighting = true;
    const ring = MeshBuilder.CreateTorus('chimneyImpactRing', { diameter: 2.6, thickness: 0.2, tessellation: 24 }, this.scene);
    ring.position.set(origin.x, origin.y + 0.5, origin.z);
    ring.material = ringMat;
    ring.parent = this.root;
    this.impactRings.push({ mesh: ring, mat: ringMat, life: 0, maxLife: 0.55 });
  }

  updateProjectiles(
    dt: number,
    windX: number,
    windDeflectMult: number,
    houses: readonly VillageHouseTarget[],
    currentCombo: number,
    parolScoreBonus: number,
    auroraSurgeEnabled: boolean,
    onResolve: (outcome: DeliveryOutcome) => void
  ): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      stepBallisticState(p.pos, p.vel, windX, windDeflectMult, dt);
      p.rig.root.position.copyFrom(p.pos);
      p.rig.root.rotation.x += dt * 4.5;
      p.rig.root.rotation.y += dt * 3.8;

      if (!p.resolved && (p.pos.y <= CHIMNEY_TARGET_Y + 0.5 || p.age > 3.0)) {
        p.resolved = true;

        let hitHouse: VillageHouseTarget | null = null;
        let minDist = Infinity;
        for (const h of houses) {
          if (h.delivered) continue;
          const dist = Math.hypot(h.chimneyWorldPos.x - p.pos.x, h.chimneyWorldPos.z - p.pos.z);
          if (dist < minDist) {
            minDist = dist;
            hitHouse = h;
          }
        }

        if (hitHouse && minDist <= GAME_CONFIG.delivery.nearMissRadius) {
          const matches = giftMatchesRequest(p.kind, hitHouse.requestedGift);
          if (matches) {
            const grade: DeliveryGrade =
              minDist <= GAME_CONFIG.delivery.perfectRadius
                ? 'perfect'
                : minDist <= GAME_CONFIG.delivery.goodRadius
                  ? 'good'
                  : 'near_miss';

            const basePts =
              grade === 'perfect'
                ? GAME_CONFIG.delivery.scores.perfect
                : grade === 'good'
                  ? GAME_CONFIG.delivery.scores.good
                  : GAME_CONFIG.delivery.scores.nearMiss;

            const nextCombo = currentCombo + 1;
            const comboMult = getComboMultiplier(nextCombo);
            const isParolBonus = hitHouse.isParolBonus || p.kind === 'golden_parol';
            const parolMult = isParolBonus ? 2.0 + parolScoreBonus : 1.0;
            const auroraMult = auroraSurgeEnabled && comboMult >= 3.0 ? 1.25 : 1.0;
            const pointsDelta = Math.round(basePts * comboMult * parolMult * auroraMult);

            const burstCol = isParolBonus
              ? new Color3(1.0, 0.85, 0.2)
              : grade === 'perfect'
                ? new Color3(1.0, 0.9, 0.35)
                : new Color3(0.35, 0.95, 0.78);
            this.spawnCelebrationBurst(hitHouse.chimneyWorldPos, burstCol);

            onResolve({
              grade,
              pointsDelta,
              comboAfter: nextCombo,
              isParolBonus,
              house: hitHouse
            });
          } else {
            onResolve({
              grade: 'wrong',
              pointsDelta: GAME_CONFIG.delivery.scores.wrongHouse,
              comboAfter: 0,
              isParolBonus: false,
              house: hitHouse
            });
          }
        } else {
          onResolve({
            grade: 'miss',
            pointsDelta: 0,
            comboAfter: 0,
            isParolBonus: false
          });
        }

        p.rig.dispose();
        this.projectiles.splice(i, 1);
      }
    }

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        b.mesh.dispose();
        this.bursts.splice(i, 1);
        continue;
      }
      b.vel.y -= 18 * dt;
      b.mesh.position.addInPlace(b.vel.scale(dt));
      b.mesh.rotation.x += dt * 6;
      b.mesh.rotation.z += dt * 5;
      const s = Math.max(0.05, 1 - b.life / b.maxLife);
      b.mesh.scaling.setAll(s);
    }

    for (let i = this.impactRings.length - 1; i >= 0; i--) {
      const r = this.impactRings[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        r.mesh.dispose();
        r.mat.dispose();
        this.impactRings.splice(i, 1);
        continue;
      }
      const p = r.life / r.maxLife;
      const sc = 1 + p * 5.2;
      r.mesh.scaling.set(sc, 1, sc);
      r.mesh.position.y += dt * 3.5;
      r.mat.alpha = Math.max(0, 0.92 * (1 - p));
    }
  }

  dispose(): void {
    this.reset();
    this.root.dispose(false, true);
  }
}

export const DELIVERY_SCORE_COLORS = {
  gold: new Color4(1, 0.82, 0.22, 1)
};
