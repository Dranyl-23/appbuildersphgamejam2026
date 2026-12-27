import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';

import { GIFTS, REGULAR_GIFT_KINDS, giftMatchesRequest, type GiftKind } from '../data/gifts';

interface AerialGiftGate {
  root: TransformNode;
  crateMesh: Mesh;
  balloonMesh: Mesh;
  ringMesh: Mesh;
  crateMat: StandardMaterial;
  ringMat: StandardMaterial;
  kind: GiftKind;
  collected: boolean;
}

const GATE_COUNT = 10;
const GATE_SPACING = 34;

/**
 * Manages Santa's gift inventory (6–8 slots) and recyclable floating aerial Gift Supply Gates.
 */
export class GiftSystem {
  private readonly root: TransformNode;
  private readonly gates: AerialGiftGate[] = [];
  private inventory: GiftKind[] = [];
  private capacity = 6;
  private selectedSlot = 0;
  private manualSlotLockTimer = 0;
  private nextGateZ = 34;
  private parolChance = 0.14;

  constructor(private readonly scene: Scene) {
    this.root = new TransformNode('giftGatesRoot', scene);
    for (let i = 0; i < GATE_COUNT; i++) {
      this.gates.push(this.createGate(i));
    }
  }

  private createGate(idx: number): AerialGiftGate {
    const gRoot = new TransformNode(`giftGate_${idx}`, this.scene);
    gRoot.parent = this.root;

    const crateMat = new StandardMaterial(`gateCrateMat_${idx}`, this.scene);
    const ringMat = new StandardMaterial(`gateRingMat_${idx}`, this.scene);
    ringMat.alpha = 0.72;
    ringMat.disableLighting = true;

    const crateMesh = MeshBuilder.CreateBox(`gateCrate_${idx}`, { size: 1.9 }, this.scene);
    crateMesh.material = crateMat;
    crateMesh.parent = gRoot;

    // Festive Glowing Pickup Ring around the floating gift crate!
    const ringMesh = MeshBuilder.CreateTorus(`gateRing_${idx}`, { diameter: 4.4, thickness: 0.22, tessellation: 16 }, this.scene);
    ringMesh.material = ringMat;
    ringMesh.parent = gRoot;

    // Floating festive balloon holding crate aloft
    const balloonMesh = MeshBuilder.CreateSphere(`gateBalloon_${idx}`, { diameter: 1.8, segments: 10 }, this.scene);
    balloonMesh.position.y = 3.1;
    balloonMesh.material = crateMat;
    balloonMesh.parent = gRoot;

    const stringMesh = MeshBuilder.CreateCylinder(`gateString_${idx}`, { diameter: 0.06, height: 2.2, tessellation: 6 }, this.scene);
    stringMesh.position.y = 1.9;
    stringMesh.parent = gRoot;

    return {
      root: gRoot,
      crateMesh,
      balloonMesh,
      ringMesh,
      crateMat,
      ringMat,
      kind: 'red_star',
      collected: false
    };
  }

  private configureGate(gate: AerialGiftGate, zPos: number): void {
    const x = (Math.random() - 0.5) * 38;
    const y = 13.5 + Math.random() * 6.5;
    gate.root.position.set(x, y, zPos);
    gate.collected = false;
    gate.root.setEnabled(true);

    const isParol = Math.random() < this.parolChance;
    gate.kind = isParol
      ? 'golden_parol'
      : REGULAR_GIFT_KINDS[Math.floor(Math.random() * REGULAR_GIFT_KINDS.length)];

    const def = GIFTS[gate.kind];
    gate.crateMat.diffuseColor = new Color3(def.rgb[0], def.rgb[1], def.rgb[2]);
    gate.crateMat.emissiveColor = new Color3(def.rgb[0] * 0.7, def.rgb[1] * 0.7, def.rgb[2] * 0.7);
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
    this.nextGateZ = 34;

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
    // Prefer exact non-wildcard match first so Golden Parol isn't wasted unnecessarily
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
    // If rack is full and player catches a Golden Parol, replace a regular duplicate so Parol always feels rewarding!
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
      if (gate.root.position.z < sleighPos.z - 22) {
        this.configureGate(gate, this.nextGateZ);
        this.nextGateZ += GATE_SPACING;
        continue;
      }

      if (gate.collected) continue;

      // Spin & gently bob floating gift gate
      gate.crateMesh.rotation.y += dt * 2.1;
      gate.ringMesh.rotation.y -= dt * 1.4;
      gate.crateMesh.position.y = Math.sin(time * 3 + gate.root.position.z) * 0.35;

      const dist = Vector3.Distance(sleighPos, gate.root.position);

      // Gentle magnetic pull toward sleigh when Gift Magnet or close!
      if (dist < magnetRadius && dist > pickupRadius * 0.5) {
        Vector3.LerpToRef(gate.root.position, sleighPos, Math.min(1, dt * 4.5 * pickupRadiusMult), gate.root.position);
      }

      if (dist <= pickupRadius) {
        gate.collected = true;
        gate.root.setEnabled(false);
        const added = this.addGift(gate.kind);
        // Also bonus-top-up 1 extra regular gift if rack was nearly empty so players never stall out!
        if (added && this.inventory.length <= 2) {
          this.addGift(REGULAR_GIFT_KINDS[Math.floor(Math.random() * REGULAR_GIFT_KINDS.length)]);
        }
        onPickup(gate.kind, added);
      }
    }
  }

  dispose(): void {
    this.root.dispose(false, true);
  }
}
