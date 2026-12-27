import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';

import type { GiftKind } from '../data/gifts';
import type { ProceduralTexturePack } from './ProceduralTextures';

export interface GiftColorPalette {
  paperRgb: [number, number, number];
  emissiveRgb: [number, number, number];
  ribbonRgb: [number, number, number];
  ribbonEmissiveRgb: [number, number, number];
  balloonTintRgb: [number, number, number];
}

/**
 * Rich, realistic holiday lacquer & satin wrapping palettes — avoiding washed-out neon cubes
 * while keeping crisp instant color-coding (Crimson / Pine Emerald / Royal Sapphire / Burnished Gold).
 */
export const GIFT_REALISTIC_PALETTES: Record<GiftKind, GiftColorPalette> = {
  red_star: {
    paperRgb: [0.84, 0.11, 0.18],
    emissiveRgb: [0.16, 0.02, 0.03],
    ribbonRgb: [0.98, 0.8, 0.3],
    ribbonEmissiveRgb: [0.22, 0.16, 0.04],
    balloonTintRgb: [0.95, 0.3, 0.36]
  },
  green_ribbon: {
    paperRgb: [0.09, 0.56, 0.31],
    emissiveRgb: [0.02, 0.13, 0.07],
    ribbonRgb: [0.94, 0.22, 0.28],
    ribbonEmissiveRgb: [0.22, 0.04, 0.05],
    balloonTintRgb: [0.28, 0.86, 0.54]
  },
  blue_snowflake: {
    paperRgb: [0.12, 0.42, 0.86],
    emissiveRgb: [0.03, 0.11, 0.24],
    ribbonRgb: [0.9, 0.96, 1.0],
    ribbonEmissiveRgb: [0.18, 0.26, 0.36],
    balloonTintRgb: [0.4, 0.78, 1.0]
  },
  golden_parol: {
    paperRgb: [0.95, 0.68, 0.16],
    emissiveRgb: [0.28, 0.18, 0.03],
    ribbonRgb: [1.0, 0.92, 0.64],
    ribbonEmissiveRgb: [0.38, 0.28, 0.08],
    balloonTintRgb: [1.0, 0.84, 0.32]
  }
};

export interface SculptedGiftRig {
  root: TransformNode;
  paperMat: PBRMaterial;
  ribbonMat: PBRMaterial;
  parolCrest: TransformNode | null;
  setKind: (kind: GiftKind) => void;
  dispose: () => void;
}

export interface GiftRigOptions {
  namePrefix: string;
  /** Base box width/depth in world units (e.g. 1.75 for aerial crate, 1.25 for projectile, 0.52 for sleigh cargo) */
  size: number;
  /** Include hanging parchment tag & optional Golden Parol 8-point mini crest */
  detailed?: boolean;
}

/**
 * Builds a tactile, realistic 2-piece PBR wrapped Christmas present:
 * - Embossed wrapping paper base + overhanging fitted lid with dark shadow lip seam
 * - Crossed metallic satin ribbons hugging both base and overhanging lid
 * - Sculpted 4-loop 3D bow + center silk knot + angled ribbon tails
 * - Optional tilted parchment gift tag and glowing mini Parol crest on Golden Parol wildcards
 */
export function buildSculptedGiftMesh(
  scene: Scene,
  textures: ProceduralTexturePack,
  opts: GiftRigOptions
): SculptedGiftRig {
  const { namePrefix, size, detailed = true } = opts;
  const root = new TransformNode(`${namePrefix}_giftRoot`, scene);

  const paperMat = new PBRMaterial(`${namePrefix}_paperPbr`, scene);
  paperMat.albedoTexture = textures.giftWrapPaper;
  paperMat.bumpTexture = textures.giftWrapBump;
  paperMat.bumpTexture.level = 0.55;
  paperMat.metallic = 0.14;
  paperMat.roughness = 0.34;
  paperMat.clearCoat.isEnabled = true;
  paperMat.clearCoat.intensity = 0.45;
  paperMat.clearCoat.roughness = 0.26;

  const ribbonMat = new PBRMaterial(`${namePrefix}_ribbonPbr`, scene);
  ribbonMat.metallic = 0.86;
  ribbonMat.roughness = 0.2;
  ribbonMat.clearCoat.isEnabled = true;
  ribbonMat.clearCoat.intensity = 0.7;

  const seamMat = new PBRMaterial(`${namePrefix}_seamPbr`, scene);
  seamMat.albedoColor = new Color3(0.06, 0.08, 0.14);
  seamMat.metallic = 0.05;
  seamMat.roughness = 0.9;

  // 1. Lower Gift Box Base
  const baseH = size * 0.76;
  const baseBox = MeshBuilder.CreateBox(`${namePrefix}_base`, { width: size, height: baseH, depth: size }, scene);
  baseBox.position.y = -size * 0.1;
  baseBox.material = paperMat;
  baseBox.parent = root;

  // Subtle dark shadow lip tucked right under the overhanging lid
  const seamH = size * 0.04;
  const lidSeam = MeshBuilder.CreateBox(
    `${namePrefix}_seam`,
    { width: size * 1.03, height: seamH, depth: size * 1.03 },
    scene
  );
  lidSeam.position.y = size * 0.285;
  lidSeam.material = seamMat;
  lidSeam.parent = root;

  // 2. Overhanging Fitted Box Lid
  const lidW = size * 1.09;
  const lidH = size * 0.24;
  const lidBox = MeshBuilder.CreateBox(`${namePrefix}_lid`, { width: lidW, height: lidH, depth: lidW }, scene);
  lidBox.position.y = size * 0.4;
  lidBox.material = paperMat;
  lidBox.parent = root;

  // 3. Crossed Satin Metallic Ribbons (wrapping BOTH base and wider lid cleanly!)
  const ribThick = size * 0.16;
  const baseRibA = MeshBuilder.CreateBox(
    `${namePrefix}_baseRibA`,
    { width: size * 1.03, height: baseH + 0.01, depth: ribThick },
    scene
  );
  baseRibA.position.y = -size * 0.1;
  baseRibA.material = ribbonMat;
  baseRibA.parent = root;

  const baseRibB = MeshBuilder.CreateBox(
    `${namePrefix}_baseRibB`,
    { width: ribThick, height: baseH + 0.01, depth: size * 1.03 },
    scene
  );
  baseRibB.position.y = -size * 0.1;
  baseRibB.material = ribbonMat;
  baseRibB.parent = root;

  const lidRibA = MeshBuilder.CreateBox(
    `${namePrefix}_lidRibA`,
    { width: lidW + size * 0.03, height: lidH + size * 0.03, depth: ribThick * 1.04 },
    scene
  );
  lidRibA.position.y = size * 0.4;
  lidRibA.material = ribbonMat;
  lidRibA.parent = root;

  const lidRibB = MeshBuilder.CreateBox(
    `${namePrefix}_lidRibB`,
    { width: ribThick * 1.04, height: lidH + size * 0.03, depth: lidW + size * 0.03 },
    scene
  );
  lidRibB.position.y = size * 0.4;
  lidRibB.material = ribbonMat;
  lidRibB.parent = root;

  // 4. Sculpted 4-Loop 3D Satin Ribbon Bow + Central Knot on Top of Lid
  const bowY = size * 0.54;
  const bowHub = new TransformNode(`${namePrefix}_bowHub`, scene);
  bowHub.position.y = bowY;
  bowHub.parent = root;

  const knot = MeshBuilder.CreateSphere(`${namePrefix}_knot`, { diameter: size * 0.22, segments: 8 }, scene);
  knot.scaling = new Vector3(1.05, 0.72, 1.05);
  knot.material = ribbonMat;
  knot.parent = bowHub;

  const loopCount = detailed ? 4 : 2;
  for (let i = 0; i < loopCount; i++) {
    const ang = (i / loopCount) * Math.PI * 2 + Math.PI / 4;
    const loop = MeshBuilder.CreateTorus(
      `${namePrefix}_bowLoop_${i}`,
      { diameter: size * 0.34, thickness: size * 0.085, tessellation: 12 },
      scene
    );
    loop.scaling = new Vector3(1.15, 0.68, 0.72);
    loop.rotation.y = ang;
    loop.rotation.z = 0.48;
    loop.position.set(Math.cos(ang) * size * 0.17, size * 0.075, -Math.sin(ang) * size * 0.17);
    loop.material = ribbonMat;
    loop.parent = bowHub;
  }

  let parolCrest: TransformNode | null = null;
  let tagMat: PBRMaterial | null = null;
  let parolMat: PBRMaterial | null = null;

  if (detailed) {
    // 2 Fluttering Ribbon Tails draped neatly over the lid edge
    for (const side of [-1, 1]) {
      const tail = MeshBuilder.CreateBox(
        `${namePrefix}_tail_${side}`,
        { width: size * 0.12, height: size * 0.025, depth: size * 0.36 },
        scene
      );
      tail.position.set(side * size * 0.16, size * 0.01, size * 0.24);
      tail.rotation.y = side * 0.42;
      tail.rotation.x = 0.14;
      tail.material = ribbonMat;
      tail.parent = bowHub;
    }

    // Warm Cream Parchment Gift Tag tucked neatly beside the bow
    tagMat = new PBRMaterial(`${namePrefix}_tagPbr`, scene);
    tagMat.albedoColor = new Color3(0.98, 0.94, 0.84);
    tagMat.emissiveColor = new Color3(0.12, 0.1, 0.06);
    tagMat.metallic = 0.05;
    tagMat.roughness = 0.7;
    const tag = MeshBuilder.CreateBox(
      `${namePrefix}_tag`,
      { width: size * 0.26, height: size * 0.025, depth: size * 0.17 },
      scene
    );
    tag.position.set(size * 0.28, size * 0.005, -size * 0.22);
    tag.rotation.y = 0.55;
    tag.material = tagMat;
    tag.parent = bowHub;

    // Glowing Mini 8-Point Filipino Capiz Parol Finial (visible on Golden Parol Wildcard gifts!)
    parolCrest = new TransformNode(`${namePrefix}_parolCrest`, scene);
    parolCrest.position.set(0, size * 0.24, 0);
    parolCrest.parent = bowHub;

    parolMat = new PBRMaterial(`${namePrefix}_parolStarPbr`, scene);
    parolMat.albedoTexture = textures.parolCapiz;
    parolMat.emissiveTexture = textures.parolCapiz;
    parolMat.emissiveColor = new Color3(1.0, 0.78, 0.22);
    parolMat.metallic = 0.3;
    parolMat.roughness = 0.25;

    for (let r = 0; r < 4; r++) {
      const ray = MeshBuilder.CreateBox(
        `${namePrefix}_parolRay_${r}`,
        { width: size * 0.11, height: size * 0.56, depth: size * 0.06 },
        scene
      );
      ray.rotation.z = (r * Math.PI) / 4;
      ray.material = parolMat;
      ray.parent = parolCrest;
    }
    parolCrest.setEnabled(false);
  }

  const setKind = (kind: GiftKind): void => {
    const pal = GIFT_REALISTIC_PALETTES[kind];
    paperMat.albedoColor.set(pal.paperRgb[0], pal.paperRgb[1], pal.paperRgb[2]);
    paperMat.emissiveColor.set(pal.emissiveRgb[0], pal.emissiveRgb[1], pal.emissiveRgb[2]);
    ribbonMat.albedoColor.set(pal.ribbonRgb[0], pal.ribbonRgb[1], pal.ribbonRgb[2]);
    ribbonMat.emissiveColor.set(pal.ribbonEmissiveRgb[0], pal.ribbonEmissiveRgb[1], pal.ribbonEmissiveRgb[2]);
    if (parolCrest) {
      parolCrest.setEnabled(kind === 'golden_parol');
    }
  };

  setKind('red_star');

  return {
    root,
    paperMat,
    ribbonMat,
    parolCrest,
    setKind,
    dispose: () => {
      root.dispose(false, true);
      paperMat.dispose();
      ribbonMat.dispose();
      seamMat.dispose();
      tagMat?.dispose();
      parolMat?.dispose();
    }
  };
}
