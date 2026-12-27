import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';

import { GIFTS, REGULAR_GIFT_KINDS, giftMatchesRequest, type GiftKind } from '../data/gifts';
import {
  buildSculptedGiftMesh,
  GIFT_REALISTIC_PALETTES,
  type SculptedGiftRig
} from '../graphics/GiftMeshBuilder';
import type { ProceduralTexturePack } from '../graphics/ProceduralTextures';

interface AerialGiftGate {
  root: TransformNode;
  swayPivot: TransformNode;
  giftRig: SculptedGiftRig;
  balloonMat: PBRMaterial;
  ringMesh: Mesh;
  ringMat: StandardMaterial;
  kind: GiftKind;
  collected: boolean;
  phase: number;
}

const GATE_COUNT = 7;
const GATE_SPACING = 66;
const GATE_LANES_X = [-15.5, -5.5, 5.5, 15.5];

/**
 * Manages Santa's gift inventory (6–8 slots) and recyclable floating aerial Gift Supply Gates:
 * sculpted 2-piece PBR wrapped presents suspended by 4 golden rigging cords beneath
 * festive striped silk holiday balloons!
 */
export class GiftSystem {
  private readonly root: TransformNode;
  private readonly gates: AerialGiftGate[] = [];
  private readonly brassMat: PBRMaterial;
  private readonly lanternBurnerMat: StandardMaterial;
  private inventory: GiftKind[] = [];
  private capacity = 6;
  private selectedSlot = 0;
  private manualSlotLockTimer = 0;
  private nextGateZ = 56;
  private lastLaneIdx = -1;
  private parolChance = 0.14;

  constructor(
    private readonly scene: Scene,
    private readonly textures: ProceduralTexturePack
  ) {
    this.root = new TransformNode('giftGatesRoot', scene);

    this.brassMat = new PBRMaterial('gateRigBrassPbr', scene);
    this.brassMat.albedoColor = new Color3(0.95, 0.78, 0.34);
    this.brassMat.emissiveColor = new Color3(0.2, 0.14, 0.04);
    this.brassMat.metallic = 0.92;
    this.brassMat.roughness = 0.22;

    this.lanternBurnerMat = new StandardMaterial('gateBurnerGlowMat', scene);
    this.lanternBurnerMat.emissiveColor = new Color3(1.0, 0.84, 0.42);
    this.lanternBurnerMat.diffuseColor = Color3.Black();
    this.lanternBurnerMat.disableLighting = true;

    for (let i = 0; i < GATE_COUNT; i++) {
      this.gates.push(this.createGate(i));
    }
    this.root.setEnabled(false);
  }

  setVisible(visible: boolean): void {
    this.root.setEnabled(visible);
  }

  private createGate(idx: number): AerialGiftGate {
    const gRoot = new TransformNode(`giftGate_${idx}`, this.scene);
    gRoot.parent = this.root;

    // Pendulum sway pivot located at the balloon center so the hanging gift swings gently in winter wind
    const swayPivot = new TransformNode(`giftGateSway_${idx}`, this.scene);
    swayPivot.position.y = 3.1;
    swayPivot.parent = gRoot;

    // 1. Striped Holiday Silk Hot-Air Balloon Canopy (replaces bare cyan sphere!)
    const balloonMat = new PBRMaterial(`gateBalloonPbr_${idx}`, this.scene);
    balloonMat.albedoTexture = this.textures.balloonCanopy;
    balloonMat.metallic = 0.08;
    balloonMat.roughness = 0.42;
    balloonMat.clearCoat.isEnabled = true;
    balloonMat.clearCoat.intensity = 0.35;

    const balloonMesh = MeshBuilder.CreateSphere(`gateBalloon_${idx}`, { diameter: 2.25, segments: 18 }, this.scene);
    balloonMesh.scaling = new Vector3(1.0, 1.18, 1.0);
    balloonMesh.position.y = 0.25;
    balloonMesh.material = balloonMat;
    balloonMesh.parent = swayPivot;

    // Tapered neck + burnished brass rigging ring + warm glowing mini burner lantern
    const neck = MeshBuilder.CreateCylinder(
      `gateNeck_${idx}`,
      { diameterTop: 0.78, diameterBottom: 0.5, height: 0.42, tessellation: 14 },
      this.scene
    );
    neck.position.y = -1.02;
    neck.material = balloonMat;
    neck.parent = swayPivot;

    const collar = MeshBuilder.CreateTorus(
      `gateCollar_${idx}`,
      { diameter: 0.56, thickness: 0.09, tessellation: 14 },
      this.scene
    );
    collar.position.y = -1.24;
    collar.material = this.brassMat;
    collar.parent = swayPivot;

    const burner = MeshBuilder.CreateSphere(`gateBurner_${idx}`, { diameter: 0.28, segments: 8 }, this.scene);
    burner.position.y = -1.16;
    burner.material = this.lanternBurnerMat;
    burner.parent = swayPivot;

    // Brass decorative finial cap atop the balloon
    const topCap = MeshBuilder.CreateSphere(`gateBalloonCap_${idx}`, { diameter: 0.34, segments: 8 }, this.scene);
    topCap.scaling.y = 0.55;
    topCap.position.y = 1.56;
    topCap.material = this.brassMat;
    topCap.parent = swayPivot;

    // 2. Sculpted Realistic 2-Piece PBR Wrapped Gift Box suspended beneath the balloon!
    const giftRig = buildSculptedGiftMesh(this.scene, this.textures, {
      namePrefix: `gatePresent_${idx}`,
      size: 1.75,
      detailed: true
    });
    giftRig.root.position.y = -3.1;
    giftRig.root.parent = swayPivot;

    // 3. Four Taut Braided Golden Harness Cords from Balloon Collar to the 4 Lid Corners!
    const topR = 0.26;
    const botR = 0.86;
    const topY = -1.24;
    const botY = -2.35;
    for (let c = 0; c < 4; c++) {
      const ang = (c * Math.PI) / 2 + Math.PI / 4;
      const pTop = new Vector3(Math.cos(ang) * topR, topY, Math.sin(ang) * topR);
      const pBot = new Vector3(Math.cos(ang) * botR, botY, Math.sin(ang) * botR);
      const cord = MeshBuilder.CreateTube(
        `gateCord_${idx}_${c}`,
        { path: [pTop, pBot], radius: 0.028, tessellation: 6 },
        this.scene
      );
      cord.material = this.brassMat;
      cord.parent = swayPivot;
    }

    // 4. Delicate Translucent Pickup Aura Ring (guides players cleanly without washing out the present)
    const ringMat = new StandardMaterial(`gateRingMat_${idx}`, this.scene);
    ringMat.alpha = 0.56;
    ringMat.diffuseColor = Color3.Black();
    ringMat.disableLighting = true;

    const ringMesh = MeshBuilder.CreateTorus(
      `gateRing_${idx}`,
      { diameter: 4.3, thickness: 0.11, tessellation: 24 },
      this.scene
    );
    ringMesh.rotation.x = 0.22;
    ringMesh.material = ringMat;
    ringMesh.parent = gRoot;

    return {
      root: gRoot,
      swayPivot,
      giftRig,
      balloonMat,
      ringMesh,
      ringMat,
      kind: 'red_star',
      collected: false,
      phase: idx * 1.15
    };
  }

  private configureGate(gate: AerialGiftGate, zPos: number): void {
    // Spread across distinct horizontal lanes so gift balloons never stack single-file in front of Santa!
    let laneIdx = Math.floor(Math.random() * GATE_LANES_X.length);
    if (laneIdx === this.lastLaneIdx) {
      laneIdx = (laneIdx + 1 + Math.floor(Math.random() * (GATE_LANES_X.length - 1))) % GATE_LANES_X.length;
    }
    this.lastLaneIdx = laneIdx;
    const x = GATE_LANES_X[laneIdx] + (Math.random() - 0.5) * 3.0;
    const y = 14.2 + Math.random() * 5.2;
    gate.root.position.set(x, y, zPos);
    gate.root.scaling.setAll(0.82);
    gate.collected = false;
    gate.root.setEnabled(true);

    const isParol = Math.random() < this.parolChance;
    gate.kind = isParol
      ? 'golden_parol'
      : REGULAR_GIFT_KINDS[Math.floor(Math.random() * REGULAR_GIFT_KINDS.length)];

    const def = GIFTS[gate.kind];
    const pal = GIFT_REALISTIC_PALETTES[gate.kind];

    gate.giftRig.setKind(gate.kind);
    gate.balloonMat.albedoColor = new Color3(
      pal.balloonTintRgb[0],
      pal.balloonTintRgb[1],
      pal.balloonTintRgb[2]
    );
    gate.balloonMat.emissiveColor = new Color3(
      pal.emissiveRgb[0] * 1.1,
      pal.emissiveRgb[1] * 1.1,
      pal.emissiveRgb[2] * 1.1
    );
    gate.ringMat.emissiveColor = new Color3(def.rgb[0], def.rgb[1], def.rgb[2]);
  }

  reset(capacity: number, parolChance: number): void {
    this.capacity = capacity;
    this.parolChance = parolChance;
    // Start fully stocked with balanced variety so players can deliver right away!
    const starter: GiftKind[] = ['red_star', 'green_ribbon', 'blue_snowflake', 'red_star', 'green_ribbon', 'blue_snowflake'];
    this.inventory = starter.slice(0, capacity);
    this.selectedSlot = 0;
    this.manualSlotLockTimer = 0;
    this.nextGateZ = 56;
    this.lastLaneIdx = -1;

    for (const gate of this.gates) {
      this.configureGate(gate, this.nextGateZ);
      this.nextGateZ += GATE_SPACING;
    }
  }

  getInventory(): GiftKind[] {
    return this.inventory;
  }

  getSelectedSlot(): number {
    if (this.inventory.length === 0) return 0;
    return Math.min(this.selectedSlot, this.inventory.length - 1);
  }

  selectSlotManual(index: number): void {
    if (index >= 0 && index < this.inventory.length) {
      this.selectedSlot = index;
      this.manualSlotLockTimer = 2.4;
    }
  }

  cycleSlot(): void {
    if (this.inventory.length === 0) return;
    this.selectedSlot = (this.selectedSlot + 1) % this.inventory.length;
    this.manualSlotLockTimer = 2.4;
  }

  /**
   * Smart-assist: when flying over a chimney, auto-highlights the exact matching gift
   * (or Golden Parol wildcard) unless the player recently chose a slot manually.
   */
  suggestSlotForRequest(requested: GiftKind | null): void {
    if (!requested || this.inventory.length === 0 || this.manualSlotLockTimer > 0) return;
    const exactIdx = this.inventory.findIndex((g) => g === requested);
    if (exactIdx !== -1) {
      this.selectedSlot = exactIdx;
      return;
    }
    const wildcardIdx = this.inventory.findIndex((g) => giftMatchesRequest(g, requested));
    if (wildcardIdx !== -1) {
      this.selectedSlot = wildcardIdx;
    }
  }

  consumeSelectedGift(): GiftKind | null {
    if (this.inventory.length === 0) return null;
    const idx = this.getSelectedSlot();
    const [removed] = this.inventory.splice(idx, 1);
    this.selectedSlot = Math.max(0, Math.min(this.selectedSlot, this.inventory.length - 1));
    this.manualSlotLockTimer = 0;
    return removed ?? null;
  }

  addGift(kind: GiftKind): boolean {
    if (this.inventory.length < this.capacity) {
      this.inventory.push(kind);
      return true;
    }
    if (kind === 'golden_parol') {
      const replaceIdx = this.inventory.findIndex((g) => g !== 'golden_parol');
      if (replaceIdx !== -1) {
        this.inventory[replaceIdx] = 'golden_parol';
        return true;
      }
    }
    return false;
  }

  update(
    dt: number,
    time: number,
    sleighPos: Vector3,
    pickupRadiusMult: number,
    onPickup: (kind: GiftKind, wasAdded: boolean) => void
  ): void {
    if (this.manualSlotLockTimer > 0) {
      this.manualSlotLockTimer = Math.max(0, this.manualSlotLockTimer - dt);
    }

    const pickupRadius = 4.6 * pickupRadiusMult;
    const magnetRadius = pickupRadius * 2.1;

    for (const gate of this.gates) {
      // Recycle missed balloons shortly behind Santa (BEFORE they ever reach the camera lens at z - 13!)
      if (gate.root.position.z < sleighPos.z - 5.5) {
        this.nextGateZ = Math.max(this.nextGateZ, sleighPos.z + 95);
        this.configureGate(gate, this.nextGateZ);
        this.nextGateZ += GATE_SPACING;
        continue;
      }

      if (gate.collected) continue;

      // Smoothly shrink away any missed balloon once it passes behind Santa so it never blocks the camera
      const zRel = gate.root.position.z - sleighPos.z;
      if (zRel < -1.5) {
        const fade = Math.max(0.05, 1 - (-1.5 - zRel) / 3.8);
        gate.root.scaling.setAll(0.82 * fade);
      } else {
        gate.root.scaling.setAll(0.82);
      }

      // Natural winter wind sway + graceful hanging present spin
      gate.swayPivot.rotation.z = Math.sin(time * 2.1 + gate.phase) * 0.085;
      gate.swayPivot.rotation.y += dt * 0.65;
      gate.swayPivot.position.y = 3.1 + Math.sin(time * 2.8 + gate.phase) * 0.3;
      gate.ringMesh.rotation.y -= dt * 1.4;
      gate.ringMesh.position.y = Math.sin(time * 2.8 + gate.phase) * 0.3;
      if (gate.giftRig.parolCrest && gate.kind === 'golden_parol') {
        gate.giftRig.parolCrest.rotation.y += dt * 2.2;
      }

      const dist = Vector3.Distance(sleighPos, gate.root.position);

      // Only magnet-pull balloons AHEAD of Santa (never drag a passed balloon back across the camera!)
      if (zRel >= -1.2 && dist < magnetRadius && dist > pickupRadius * 0.5) {
        Vector3.LerpToRef(gate.root.position, sleighPos, Math.min(1, dt * 4.5 * pickupRadiusMult), gate.root.position);
      }

      if (dist <= pickupRadius) {
        gate.collected = true;
        gate.root.setEnabled(false);
        const added = this.addGift(gate.kind);
        if (added && this.inventory.length <= 2) {
          this.addGift(REGULAR_GIFT_KINDS[Math.floor(Math.random() * REGULAR_GIFT_KINDS.length)]);
        }
        onPickup(gate.kind, added);
      }
    }
  }

  dispose(): void {
    for (const g of this.gates) {
      g.giftRig.dispose();
      g.balloonMat.dispose();
      g.ringMat.dispose();
    }
    this.brassMat.dispose();
    this.lanternBurnerMat.dispose();
    this.root.dispose(false, true);
  }
}
