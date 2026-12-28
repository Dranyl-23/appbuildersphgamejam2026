import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Curve3 } from '@babylonjs/core/Maths/math.path';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import '@babylonjs/core/Particles/particleSystemComponent';

import type { GiftKind } from '../data/gifts';
import type { SleighDefinition } from '../data/sleighs';
import { buildSculptedGiftMesh, type SculptedGiftRig } from '../graphics/GiftMeshBuilder';
import type { ModelManager } from '../graphics/ModelManager';
import type { ProceduralTexturePack } from '../graphics/ProceduralTextures';
import { ReindeerGallopAnimator } from './ReindeerGallopAnimator';

export interface SleighRig {
  root: TransformNode;
  bodyTilt: TransformNode;
  santaArm: TransformNode;
  shieldSphere: Mesh;
  boostFlames: Mesh[];
  rudolphNoseMat: StandardMaterial;
  shadowCasters: Mesh[];
  setSkin: (skin: SleighDefinition) => void;
  setInventoryPreview: (gifts: GiftKind[]) => void;
  setParolDronesActive: (count: number) => void;
  getDroneWorldPositions: () => Vector3[];
  triggerThrowAnim: () => void;
  triggerFrostNovaWave: () => void;
  resetTrail: (pos: Vector3) => void;
  updateAnimation: (
    dt: number,
    time: number,
    params: {
      heading?: number;
      bankAngle: number;
      barrelRollAngle?: number;
      pitchAngle: number;
      boosting: boolean;
      shieldActive: boolean;
      feverActive?: boolean;
      krampusAlert: boolean;
      invulnFlash: boolean;
    }
  ) => void;
  dispose: () => void;
}

function makePbr(
  scene: Scene,
  name: string,
  albedo: [number, number, number],
  metallic: number,
  roughness: number,
  emissive: [number, number, number] = [0, 0, 0],
  clearCoat = false
): PBRMaterial {
  const m = new PBRMaterial(name, scene);
  m.albedoColor = new Color3(albedo[0], albedo[1], albedo[2]);
  m.metallic = metallic;
  m.roughness = roughness;
  m.emissiveColor = new Color3(emissive[0], emissive[1], emissive[2]);
  if (clearCoat) {
    m.clearCoat.isEnabled = true;
    m.clearCoat.intensity = 1.0;
    m.clearCoat.roughness = 0.08;
  }
  return m;
}

function makeEmissiveStd(
  scene: Scene,
  name: string,
  rgb: [number, number, number],
  alpha = 1
): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = new Color3(rgb[0], rgb[1], rgb[2]);
  m.emissiveColor = new Color3(rgb[0], rgb[1], rgb[2]);
  m.alpha = alpha;
  m.disableLighting = true;
  return m;
}

/**
 * Cinema-grade sculpted storybook 3D Santa Sleigh & Reindeer Team (echoing og-image.jpg):
 * - True 3D flared baroque curved coach shell (CreateRibbon — ZERO flat rectangular boxes!)
 * - Deep piano-lacquer royal crimson + embossed 1024px Victorian gold filigree & normal map
 * - Raised 3D golden scrollwork tubes, heavy double-scroll antique brass runners & volumetric coach lanterns
 * - Sculpted Pixar-storybook Santa with deep scarlet velvet coat, full flowing white hair & beard,
 *   plush multi-tuft fur trims, leather belt, and posed mittens gripping braided reins
 * - Anatomical chestnut-bay reindeer team with muscular haunches, tapered jointed legs, royal burgundy
 *   gold-belled leather harnesses, branching 4-tine antlers, Rudolph's glowing halo nose, and
 *   lush multi-layer swirling golden stardust + reindeer hoof magic trails!
 */
export function buildSleighRig(
  scene: Scene,
  initialSkin: SleighDefinition,
  textures: ProceduralTexturePack,
  models?: ModelManager
): SleighRig {
  const root = new TransformNode('sleighRoot', scene);
  const bodyTilt = new TransformNode('sleighBodyTilt', scene);
  bodyTilt.parent = root;
  const shadowCasters: Mesh[] = [];
  const cast = (m: Mesh): Mesh => {
    shadowCasters.push(m);
    return m;
  };

  // --- HIGH-CRAFT PBR MATERIALS (Deep Rich Lacquer, Gleaming Antique Brass, Plush Velvet) ---
  const bodyMat = makePbr(
    scene,
    'sleighBodyPbr',
    [initialSkin.bodyRgb[0] * 0.72, initialSkin.bodyRgb[1] * 0.6, initialSkin.bodyRgb[2] * 0.65],
    0.16,
    0.2,
    [initialSkin.bodyRgb[0] * 0.04, initialSkin.bodyRgb[1] * 0.02, initialSkin.bodyRgb[2] * 0.02],
    true
  );
  bodyMat.backFaceCulling = false;

  // Deep Mirror-Gloss Ruby Lacquer + Embossed Baroque Gold Filigree + Tangent Normal Map!
  const filigreeMat = makePbr(scene, 'sleighFiligreePbr', [1, 1, 1], 0.28, 0.18, [0.04, 0.015, 0.008], true);
  filigreeMat.albedoTexture = textures.sleighFiligree;
  filigreeMat.bumpTexture = textures.sleighFiligreeBump;
  filigreeMat.bumpTexture.level = 0.85;
  filigreeMat.backFaceCulling = false;

  const trimMat = makePbr(
    scene,
    'sleighGoldPbr',
    [1.0, 0.82, 0.34],
    0.96,
    0.16,
    [0.14, 0.1, 0.02]
  );

  const darkBrassMat = makePbr(scene, 'sleighDarkBrassPbr', [0.55, 0.4, 0.18], 0.9, 0.3, [0.04, 0.025, 0.005]);
  const glowMat = makeEmissiveStd(scene, 'sleighGlowMat', initialSkin.glowRgb, 1);
  const seatMat = makePbr(scene, 'sleighVelvetPbr', [0.28, 0.11, 0.07], 0.04, 0.82, [0.02, 0.008, 0.004]);
  seatMat.bumpTexture = textures.santaVelvetBump;
  seatMat.bumpTexture.level = 0.45;

  const leatherMat = makePbr(scene, 'sleighLeatherPbr', [0.16, 0.09, 0.06], 0.16, 0.56);
  const furWhiteMat = makePbr(scene, 'santaFurPbr', [0.95, 0.96, 0.99], 0.01, 0.92, [0.08, 0.09, 0.12]);
  furWhiteMat.bumpTexture = textures.santaVelvetBump;
  furWhiteMat.bumpTexture.level = 0.65;

  // Soft Volumetric Halo Material for Coach Lanterns & Rudolph's Nose!
  const lanternHaloMat = new StandardMaterial('sleighLanternHaloMat', scene);
  lanternHaloMat.emissiveTexture = textures.softSparkle;
  lanternHaloMat.opacityTexture = textures.softSparkle;
  lanternHaloMat.emissiveColor = new Color3(1.0, 0.78, 0.32);
  lanternHaloMat.diffuseColor = Color3.Black();
  lanternHaloMat.alpha = 0.82;
  lanternHaloMat.alphaMode = 1; // ALPHA_ADD
  lanternHaloMat.disableLighting = true;

  // =========================================================================
  // 1. TRUE SCULPTED BAROQUE CURVED COACH SLEIGH (CreateRibbon Shells!)
  // =========================================================================
  // Curved contoured keel floor
  const floorPathL: Vector3[] = [];
  const floorPathC: Vector3[] = [];
  const floorPathR: Vector3[] = [];
  const hullSteps = 16;
  for (let i = 0; i <= hullSteps; i++) {
    const t = i / hullSteps; // 0 = rear (-2.0), 1 = prow (+2.2)
    const z = -2.0 + t * 4.2;
    const widthScale = 0.88 + Math.sin(t * Math.PI) * 0.14 - (t > 0.8 ? (t - 0.8) * 1.1 : 0);
    const keelY = 0.42 + (t > 0.72 ? Math.pow((t - 0.72) / 0.28, 2) * 0.85 : 0) + (t < 0.14 ? Math.pow((0.14 - t) / 0.14, 2) * 0.24 : 0);
    floorPathL.push(new Vector3(-0.96 * widthScale, keelY, z));
    floorPathC.push(new Vector3(0, keelY - 0.08, z));
    floorPathR.push(new Vector3(0.96 * widthScale, keelY, z));
  }
  const curvedKeel = cast(
    MeshBuilder.CreateRibbon('sleighCurvedKeel', { pathArray: [floorPathL, floorPathC, floorPathR] }, scene)
  );
  curvedKeel.material = bodyMat;
  curvedKeel.parent = bodyTilt;

  // Sculpted Flared S-Curve Coach Side Walls (Graceful high swan-back -> dipped waist -> scrolled prow!)
  const rimProfileZ = [-2.08, -1.85, -1.32, -0.62, 0.12, 0.88, 1.56, 2.02, 2.26];
  const rimProfileY = [2.22, 2.14, 1.72, 1.38, 1.24, 1.36, 1.62, 1.76, 1.48];
  const rimProfileX = [1.18, 1.26, 1.28, 1.26, 1.24, 1.24, 1.22, 1.12, 0.96];

  const keelProfileZ = [-1.92, -1.68, -1.2, -0.58, 0.12, 0.85, 1.48, 1.88, 2.05];
  const keelProfileY = [0.64, 0.46, 0.42, 0.4, 0.4, 0.42, 0.56, 0.88, 1.18];
  const keelProfileX = [0.9, 0.96, 0.98, 0.98, 0.96, 0.95, 0.92, 0.84, 0.74];

  const lanternHalos: Mesh[] = [];
  const blasterCrystals: Mesh[] = [];

  for (const side of [-1, 1]) {
    const botPts = keelProfileZ.map((z, i) => new Vector3(side * keelProfileX[i], keelProfileY[i], z));
    const midPts = keelProfileZ.map((_, i) => {
      const bz = keelProfileZ[i];
      const tz = rimProfileZ[i];
      const by = keelProfileY[i];
      const ty = rimProfileY[i];
      const bx = keelProfileX[i];
      const tx = rimProfileX[i];
      // Outward belled coach belly curve for authentic baroque carriage volume!
      return new Vector3(side * ((bx + tx) * 0.5 + 0.11), (by + ty) * 0.5 - 0.04, (bz + tz) * 0.5);
    });
    const topPts = rimProfileZ.map((z, i) => new Vector3(side * rimProfileX[i], rimProfileY[i], z));

    const smoothBot = Curve3.CreateCatmullRomSpline(botPts, 4).getPoints();
    const smoothMid = Curve3.CreateCatmullRomSpline(midPts, 4).getPoints();
    const smoothTop = Curve3.CreateCatmullRomSpline(topPts, 4).getPoints();

    const sideShell = cast(
      MeshBuilder.CreateRibbon(
        `sleighCurvedSide_${side}`,
        { pathArray: side > 0 ? [smoothBot, smoothMid, smoothTop] : [smoothTop, smoothMid, smoothBot] },
        scene
      )
    );
    sideShell.material = filigreeMat;
    sideShell.parent = bodyTilt;

    // Thick Gleaming Sculpted Gold Top Scroll Rail following exact S-curve rim + coiled prow volute!
    const topRailPts = [
      ...smoothTop,
      new Vector3(side * 0.96, 1.36, 2.34),
      new Vector3(side * 0.96, 1.24, 2.18),
      new Vector3(side * 0.96, 1.38, 2.08)
    ];
    const goldRail = MeshBuilder.CreateTube(
      `sleighGoldRail_${side}`,
      { path: topRailPts, radius: 0.092, tessellation: 12 },
      scene
    );
    goldRail.material = trimMat;
    goldRail.parent = bodyTilt;

    // Gleaming Gold Lower Base Molding hugging the curved coach keel
    const goldKeelTrim = MeshBuilder.CreateTube(
      `sleighKeelTrim_${side}`,
      { path: smoothBot, radius: 0.068, tessellation: 10 },
      scene
    );
    goldKeelTrim.material = trimMat;
    goldKeelTrim.parent = bodyTilt;

    // Raised 3D Sculpted Gold Acanthus Side Scroll Ornament (catches real specular highlights!)
    const sideScrollCurve = Curve3.CreateCatmullRomSpline(
      [
        new Vector3(side * 1.26, 0.82, -1.25),
        new Vector3(side * 1.32, 1.22, -0.55),
        new Vector3(side * 1.3, 0.95, 0.25),
        new Vector3(side * 1.28, 1.18, 1.05),
        new Vector3(side * 1.2, 0.96, 1.48)
      ],
      14
    );
    const sideScroll = MeshBuilder.CreateTube(
      `sleighSideScroll3D_${side}`,
      { path: sideScrollCurve.getPoints(), radius: 0.036, tessellation: 8 },
      scene
    );
    sideScroll.material = trimMat;
    sideScroll.parent = bodyTilt;

    // Heavy Double-Curled Antique Brass Sleigh Runners (exact sweeping og-image.jpg swan scroll!)
    const runnerCurve = Curve3.CreateCatmullRomSpline(
      [
        new Vector3(side * 1.04, 0.14, -2.52),
        new Vector3(side * 1.04, -0.16, -1.85),
        new Vector3(side * 1.04, -0.22, -0.1),
        new Vector3(side * 1.04, -0.18, 1.65),
        new Vector3(side * 1.04, 0.28, 2.75),
        new Vector3(side * 1.04, 1.02, 3.06),
        new Vector3(side * 1.04, 1.32, 2.52),
        new Vector3(side * 1.04, 0.95, 2.26),
        new Vector3(side * 1.04, 0.88, 2.55)
      ],
      26
    );
    const runnerTube = cast(
      MeshBuilder.CreateTube(
        `sleighRunner_${side}`,
        { path: runnerCurve.getPoints(), radius: 0.095, tessellation: 14 },
        scene
      )
    );
    runnerTube.material = trimMat;
    runnerTube.parent = bodyTilt;

    // Rear runner curled tail finial
    const rearScroll = MeshBuilder.CreateTorus(
      `sleighRearRunnerScroll_${side}`,
      { diameter: 0.34, thickness: 0.075, tessellation: 14 },
      scene
    );
    rearScroll.rotation.y = Math.PI / 2;
    rearScroll.position.set(side * 1.04, 0.24, -2.48);
    rearScroll.material = trimMat;
    rearScroll.parent = bodyTilt;

    // Ornate S-Scroll Suspension Brackets connecting runner to sleigh belly
    for (const zOff of [-1.42, 0.08, 1.42]) {
      const strutCurve = Curve3.CreateCatmullRomSpline(
        [
          new Vector3(side * 1.04, -0.18, zOff),
          new Vector3(side * 1.18, 0.12, zOff + 0.14),
          new Vector3(side * 0.98, 0.34, zOff - 0.06),
          new Vector3(side * 0.96, 0.5, zOff)
        ],
        8
      );
      const strut = MeshBuilder.CreateTube(
        `sleighStrut_${side}_${zOff}`,
        { path: strutCurve.getPoints(), radius: 0.052, tessellation: 8 },
        scene
      );
      strut.material = trimMat;
      strut.parent = bodyTilt;
    }

    // Ornate Victorian Brass Coach Lantern + Volumetric Golden Halo Billboard!
    const bracket = MeshBuilder.CreateTube(
      `lBracket_${side}`,
      {
        path: [
          new Vector3(side * 1.12, 1.52, 1.88),
          new Vector3(side * 1.38, 1.66, 1.98),
          new Vector3(side * 1.44, 1.54, 2.02)
        ],
        radius: 0.032,
        tessellation: 6
      },
      scene
    );
    bracket.material = trimMat;
    bracket.parent = bodyTilt;

    const lCap = MeshBuilder.CreateCylinder(`lCap_${side}`, { diameterTop: 0.06, diameterBottom: 0.44, height: 0.24, tessellation: 6 }, scene);
    lCap.position.set(side * 1.44, 1.48, 2.02);
    lCap.material = darkBrassMat;
    lCap.parent = bodyTilt;

    const lGlass = MeshBuilder.CreateCylinder(`lGlass_${side}`, { diameterTop: 0.34, diameterBottom: 0.22, height: 0.4, tessellation: 6 }, scene);
    lGlass.position.set(side * 1.44, 1.18, 2.02);
    lGlass.material = glowMat;
    lGlass.parent = bodyTilt;

    const lBase = MeshBuilder.CreateCylinder(`lBase_${side}`, { diameterTop: 0.26, diameterBottom: 0.06, height: 0.18, tessellation: 6 }, scene);
    lBase.position.set(side * 1.44, 0.92, 2.02);
    lBase.material = trimMat;
    lBase.parent = bodyTilt;

    const halo = MeshBuilder.CreatePlane(`lHalo_${side}`, { size: 1.55 }, scene);
    halo.position.set(side * 1.44, 1.18, 2.02);
    halo.billboardMode = 7; // BILLBOARDMODE_ALL
    halo.material = lanternHaloMat;
    halo.parent = bodyTilt;
    lanternHalos.push(halo);

    // Sleek Brass-and-Crystal Peppermint Star Blaster Prow Cannons!
    const barrel = MeshBuilder.CreateCylinder(
      `starBlasterBarrel_${side}`,
      { diameterTop: 0.14, diameterBottom: 0.22, height: 0.95, tessellation: 10 },
      scene
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(side * 1.12, 0.72, 2.15);
    barrel.material = darkBrassMat;
    barrel.parent = bodyTilt;

    const muzzleRing = MeshBuilder.CreateTorus(
      `starBlasterRing_${side}`,
      { diameter: 0.2, thickness: 0.04, tessellation: 10 },
      scene
    );
    muzzleRing.position.set(side * 1.12, 0.72, 2.62);
    muzzleRing.material = trimMat;
    muzzleRing.parent = bodyTilt;

    const crystal = MeshBuilder.CreateSphere(`starBlasterCrystal_${side}`, { diameter: 0.15, segments: 8 }, scene);
    crystal.position.set(side * 1.12, 0.72, 2.64);
    crystal.material = glowMat;
    crystal.parent = bodyTilt;
    blasterCrystals.push(crystal);
  }

  // Curved Sculpted Baroque Backrest Shell (bows gracefully backward with flared crown — NOT a flat slab!)
  const backRows: Vector3[][] = [];
  const backYLevels = [
    { y: 0.56, zCenter: -1.94, zEdge: -1.9, halfW: 0.92 },
    { y: 1.05, zCenter: -2.14, zEdge: -2.02, halfW: 1.12 },
    { y: 1.62, zCenter: -2.28, zEdge: -2.08, halfW: 1.24 },
    { y: 2.18, zCenter: -2.36, zEdge: -2.08, halfW: 1.18 },
    { y: 2.38, zCenter: -2.16, zEdge: -1.96, halfW: 1.04 } // Rolled swan-neck top curl!
  ];
  for (const row of backYLevels) {
    const pts: Vector3[] = [];
    for (let j = 0; j <= 10; j++) {
      const u = (j / 10) * 2 - 1; // -1..1
      const arch = 1 - u * u;
      pts.push(new Vector3(u * row.halfW, row.y + arch * 0.14, row.zEdge + arch * (row.zCenter - row.zEdge)));
    }
    backRows.push(pts);
  }
  const curvedBackShell = cast(MeshBuilder.CreateRibbon('sleighCurvedBack', { pathArray: backRows }, scene));
  curvedBackShell.material = filigreeMat;
  curvedBackShell.parent = bodyTilt;

  // Sculpted Rolled Gold Crown Arch framing the curved backrest
  const backCrownPts = backRows[3].map((p) => new Vector3(p.x, p.y + 0.08, p.z - 0.02));
  const backCrown = MeshBuilder.CreateTube(
    'sleighBackCrown',
    { path: backCrownPts, radius: 0.105, tessellation: 12 },
    scene
  );
  backCrown.material = trimMat;
  backCrown.parent = bodyTilt;

  // Raised 3D Sculpted Gold Baroque Crest & Faceted Ruby Jewel on Curved Back Panel!
  const crestHub = new TransformNode('sleighRearCrestHub', scene);
  crestHub.position.set(0, 1.56, -2.34);
  crestHub.rotation.x = -0.18;
  crestHub.parent = bodyTilt;

  const crestOuterRing = MeshBuilder.CreateTorus('sleighCrestOuter', { diameter: 0.62, thickness: 0.055, tessellation: 20 }, scene);
  crestOuterRing.rotation.x = Math.PI / 2;
  crestOuterRing.material = trimMat;
  crestOuterRing.parent = crestHub;

  for (const s of [-1, 1]) {
    const wingScroll = Curve3.CreateCatmullRomSpline(
      [
        new Vector3(s * 0.28, 0.02, 0.02),
        new Vector3(s * 0.56, 0.2, 0.08),
        new Vector3(s * 0.82, 0.06, 0.16),
        new Vector3(s * 0.66, -0.18, 0.12),
        new Vector3(s * 0.34, -0.1, 0.04)
      ],
      10
    );
    const scrollMesh = MeshBuilder.CreateTube(
      `sleighBackWingScroll_${s}`,
      { path: wingScroll.getPoints(), radius: 0.036, tessellation: 8 },
      scene
    );
    scrollMesh.material = trimMat;
    scrollMesh.parent = crestHub;
  }

  for (let i = 0; i < 4; i++) {
    const ray = MeshBuilder.CreateCylinder(
      `sleighCrestRay_${i}`,
      { diameterTop: 0.02, diameterBottom: 0.1, height: 0.44, tessellation: 4 },
      scene
    );
    ray.rotation.z = (i * Math.PI) / 4;
    ray.material = trimMat;
    ray.parent = crestHub;
  }

  const crestGem = MeshBuilder.CreatePolyhedron('sleighCrestGem', { type: 1, size: 0.15 }, scene);
  crestGem.scaling = new Vector3(1, 1.15, 0.55);
  crestGem.position.z = -0.04;
  crestGem.material = bodyMat;
  crestGem.parent = crestHub;

  // Curved Sculpted Front Prow Apron & Gilded Swan Dashboard Roll
  const prowRows: Vector3[][] = [];
  const prowLevels = [
    { y: 0.68, zCenter: 1.98, zEdge: 1.72, halfW: 0.9 },
    { y: 1.15, zCenter: 2.34, zEdge: 2.02, halfW: 0.98 },
    { y: 1.62, zCenter: 2.32, zEdge: 2.06, halfW: 1.06 },
    { y: 1.48, zCenter: 2.1, zEdge: 1.92, halfW: 1.04 }
  ];
  for (const row of prowLevels) {
    const pts: Vector3[] = [];
    for (let j = 0; j <= 10; j++) {
      const u = (j / 10) * 2 - 1;
      const arch = 1 - u * u;
      pts.push(new Vector3(u * row.halfW, row.y + arch * 0.12, row.zEdge + arch * (row.zCenter - row.zEdge)));
    }
    prowRows.push(pts);
  }
  const curvedProw = cast(MeshBuilder.CreateRibbon('sleighCurvedProw', { pathArray: prowRows }, scene));
  curvedProw.material = bodyMat;
  curvedProw.parent = bodyTilt;

  const prowGoldCrest = MeshBuilder.CreateTube(
    'sleighProwGoldCrest',
    { path: prowRows[2], radius: 0.088, tessellation: 12 },
    scene
  );
  prowGoldCrest.material = trimMat;
  prowGoldCrest.parent = bodyTilt;

  // Plush Tufted Mahogany-Leather Seat & Quilted Backrest Bolster
  const cushion = MeshBuilder.CreateCapsule('sleighCushion', { radius: 0.34, height: 1.85, tessellation: 16 }, scene);
  cushion.rotation.z = Math.PI / 2;
  cushion.position.set(0, 0.78, 0.25);
  cushion.material = seatMat;
  cushion.parent = bodyTilt;

  const seatBackBolster = MeshBuilder.CreateCapsule('sleighSeatBack', { radius: 0.32, height: 1.88, tessellation: 14 }, scene);
  seatBackBolster.rotation.z = Math.PI / 2;
  seatBackBolster.position.set(0, 1.38, -0.32);
  seatBackBolster.material = seatMat;
  seatBackBolster.parent = bodyTilt;

  // Overflowing Velvet Santa Toy Sack nestled behind the seat!
  const sackMat = makePbr(scene, 'santaToySackPbr', [0.46, 0.24, 0.12], 0.04, 0.88, [0.03, 0.015, 0.008]);
  sackMat.bumpTexture = textures.santaVelvetBump;
  const toySack = MeshBuilder.CreateSphere('santaToySack', { diameter: 1.48, segments: 14 }, scene);
  toySack.scaling = new Vector3(1.18, 0.92, 0.88);
  toySack.position.set(0, 1.12, -1.22);
  toySack.material = sackMat;
  toySack.parent = bodyTilt;

  const sleighWarmLight = new PointLight('sleighLanternLight', new Vector3(0, 2.4, 2.3), scene);
  sleighWarmLight.diffuse = new Color3(1.0, 0.74, 0.34);
  sleighWarmLight.specular = new Color3(0.95, 0.82, 0.5);
  sleighWarmLight.intensity = 1.25;
  sleighWarmLight.range = 18;
  sleighWarmLight.parent = bodyTilt;

  // --- SLEIGH VARIANT DECORATIONS ---
  const parolGroup = new TransformNode('parolDecor', scene);
  parolGroup.parent = bodyTilt;
  const parolMat = makeEmissiveStd(scene, 'parolCrestMat', [1.0, 0.86, 0.28]);
  const parolRingMat = makeEmissiveStd(scene, 'parolRingMat', [1.0, 0.26, 0.34]);
  const parolSpinners: TransformNode[] = [];
  for (const cfg of [
    { pos: new Vector3(0, 1.9, 2.45), scale: 0.72 },
    { pos: new Vector3(-1.42, 1.15, -0.45), scale: 0.58 },
    { pos: new Vector3(1.42, 1.15, -0.45), scale: 0.58 }
  ]) {
    const spinner = new TransformNode('parolSpinner', scene);
    spinner.position = cfg.pos;
    spinner.scaling.setAll(cfg.scale);
    spinner.parent = parolGroup;
    const starA = MeshBuilder.CreatePolyhedron('parolStarA', { type: 1, size: 0.45 }, scene);
    starA.scaling = new Vector3(1, 1, 0.26);
    starA.material = parolMat;
    starA.parent = spinner;
    const starRing = MeshBuilder.CreateTorus('parolRing', { diameter: 1.12, thickness: 0.1, tessellation: 16 }, scene);
    starRing.rotation.x = Math.PI / 2;
    starRing.material = parolRingMat;
    starRing.parent = spinner;
    parolSpinners.push(spinner);
  }

  const auroraGearGroup = new TransformNode('auroraGears', scene);
  auroraGearGroup.parent = bodyTilt;
  const auroraSpinners: Mesh[] = [];
  for (const side of [-1, 1]) {
    const gear = MeshBuilder.CreateTorus(`auroraGear_${side}`, { diameter: 1.18, thickness: 0.14, tessellation: 16 }, scene);
    gear.rotation.z = Math.PI / 2;
    gear.position.set(side * 1.38, 0.72, -0.25);
    gear.material = glowMat;
    gear.parent = auroraGearGroup;
    auroraSpinners.push(gear);
  }

  const iceCrystalGroup = new TransformNode('iceCrystals', scene);
  iceCrystalGroup.parent = bodyTilt;
  for (const side of [-1, 1]) {
    const fin = MeshBuilder.CreateCylinder(`iceFin_${side}`, { diameterTop: 0, diameterBottom: 0.48, height: 1.45, tessellation: 5 }, scene);
    fin.position.set(side * 1.4, 1.15, -0.95);
    fin.rotation.x = -0.85;
    fin.rotation.z = side * -0.45;
    fin.material = glowMat;
    fin.parent = iceCrystalGroup;
  }

  // --- BOOST AFTERBURNER MAGIC PLUMES ---
  const flameMat = makeEmissiveStd(scene, 'boostFlameMat', [1.0, 0.86, 0.42], 0.0);
  flameMat.alphaMode = 1;
  const boostFlames: Mesh[] = [];
  for (const side of [-0.75, 0.75]) {
    const flame = MeshBuilder.CreateCylinder(
      `boostFlame_${side}`,
      { diameterTop: 0.02, diameterBottom: 0.38, height: 2.2, tessellation: 12 },
      scene
    );
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(side, 0.28, -2.95);
    flame.material = flameMat;
    flame.parent = bodyTilt;
    flame.isVisible = false;
    boostFlames.push(flame);
  }

  // =========================================================================
  // 2. SWEEPING LUMINOUS GOLDEN STARDUST STREAM + HOOF MAGIC TRAILS (og-image.jpg!)
  // =========================================================================
  const TRAIL_SEGS = 32;
  const trailHistory: Vector3[] = [];
  for (let i = 0; i < TRAIL_SEGS; i++) {
    trailHistory.push(new Vector3(0, 15, -i * 1.35));
  }
  const ribbonMat = new StandardMaterial('stardustRibbonMat', scene);
  ribbonMat.emissiveTexture = textures.stardustRibbon;
  ribbonMat.opacityTexture = textures.stardustRibbon;
  ribbonMat.emissiveColor = new Color3(0.92, 0.72, 0.24);
  ribbonMat.diffuseColor = Color3.Black();
  ribbonMat.alpha = 0.54;
  ribbonMat.alphaMode = 1; // ALPHA_ADD
  ribbonMat.backFaceCulling = false;
  ribbonMat.disableLighting = true;

  let ribbonWavePhase = 0;
  const buildHorizPaths = (): [Vector3[], Vector3[]] => {
    const left: Vector3[] = [];
    const right: Vector3[] = [];
    for (let i = 0; i < TRAIL_SEGS; i++) {
      const p = trailHistory[i];
      const t = i / (TRAIL_SEGS - 1);
      const sway = Math.sin(t * 7.0 - ribbonWavePhase) * (1 - t) * 0.55;
      const halfW = 0.5 + Math.sin(t * Math.PI) * 2.15 + t * 0.65;
      left.push(new Vector3(p.x - halfW + sway, p.y - 0.18, p.z));
      right.push(new Vector3(p.x + halfW + sway, p.y + 0.18, p.z));
    }
    return [left, right];
  };

  const buildVertPaths = (): [Vector3[], Vector3[]] => {
    const top: Vector3[] = [];
    const bot: Vector3[] = [];
    for (let i = 0; i < TRAIL_SEGS; i++) {
      const p = trailHistory[i];
      const t = i / (TRAIL_SEGS - 1);
      const swayY = Math.cos(t * 6.0 - ribbonWavePhase * 1.1) * (1 - t) * 0.35;
      const halfH = 0.35 + Math.sin(t * Math.PI) * 1.25 + t * 0.35;
      top.push(new Vector3(p.x, p.y + halfH + swayY, p.z));
      bot.push(new Vector3(p.x, p.y - halfH + swayY, p.z));
    }
    return [top, bot];
  };

  let stardustRibbonMesh = MeshBuilder.CreateRibbon(
    'sleighStardustRibbon',
    { pathArray: buildHorizPaths(), updatable: true },
    scene
  );
  stardustRibbonMesh.material = ribbonMat;

  let stardustVertRibbon = MeshBuilder.CreateRibbon(
    'sleighStardustVertRibbon',
    { pathArray: buildVertPaths(), updatable: true },
    scene
  );
  stardustVertRibbon.material = ribbonMat;
  let trailSampleAccum = 0;

  // Glittering Star-Dust Runner & Swirling Wake Particle Streams
  const trailSystems: ParticleSystem[] = [];
  for (const side of [-1.05, 1.05]) {
    const emitter = MeshBuilder.CreateBox(`trailEmitter_${side}`, { size: 0.1 }, scene);
    emitter.position.set(side, 0.05, -2.2);
    emitter.isVisible = false;
    emitter.parent = bodyTilt;

    const ps = new ParticleSystem(`runnerTrail_${side}`, 560, scene);
    ps.particleTexture = textures.softSparkle;
    ps.emitter = emitter;
    ps.blendMode = ParticleSystem.BLENDMODE_ADD;
    ps.minEmitBox = new Vector3(-0.45, -0.45, -1.8);
    ps.maxEmitBox = new Vector3(0.45, 0.65, 0.6);
    ps.color1 = new Color4(1.0, 0.96, 0.72, 0.98);
    ps.color2 = new Color4(1.0, 0.72, 0.22, 0.88);
    ps.colorDead = new Color4(1.0, 0.56, 0.12, 0);
    ps.minSize = 0.08;
    ps.maxSize = 0.32;
    ps.minLifeTime = 0.75;
    ps.maxLifeTime = 1.65;
    ps.emitRate = 210;
    ps.direction1 = new Vector3(-1.8, -0.8, -3.5);
    ps.direction2 = new Vector3(1.8, 1.1, -8.2);
    ps.start();
    trailSystems.push(ps);
  }

  // Barrel Roll / Fever Swirling Aurora Halo Ring around the Sleigh
  const rollRingMat = makeEmissiveStd(scene, 'barrelRollAuraMat', [0.42, 0.96, 1.0], 0.0);
  rollRingMat.alphaMode = 1;
  const rollAuraRing = MeshBuilder.CreateTorus('barrelRollAuraRing', { diameter: 4.4, thickness: 0.22, tessellation: 28 }, scene);
  rollAuraRing.rotation.x = Math.PI / 2;
  rollAuraRing.position.set(0, 1.15, 0.8);
  rollAuraRing.material = rollRingMat;
  rollAuraRing.parent = bodyTilt;
  rollAuraRing.isVisible = false;

  // --- EXPANDING 3D FROST NOVA SHOCKWAVE RING ---
  const novaMat = makeEmissiveStd(scene, 'frostNovaMat', [0.35, 0.94, 1.0], 0.92);
  const frostNovaRing = MeshBuilder.CreateTorus('frostNovaRing', { diameter: 4.6, thickness: 0.32, tessellation: 32 }, scene);
  frostNovaRing.position.set(0, 1.1, 1.2);
  frostNovaRing.material = novaMat;
  frostNovaRing.parent = root;
  frostNovaRing.isVisible = false;
  let frostNovaTimer = 0;

  // =========================================================================
  // 3. PIXAR-STORYBOOK REALISTIC SANTA (Deep Crimson Velvet + Full Hair & Beard!)
  // =========================================================================
  const santaRoot = new TransformNode('santaRoot', scene);
  santaRoot.position.set(0, 0.96, 0.28);
  santaRoot.parent = bodyTilt;

  // TRUE rich deep crimson velvet (NOT pastel salmon pink!)
  const santaCoatMat = makePbr(scene, 'santaCoatPbr', [0.68, 0.045, 0.085], 0.04, 0.78, [0.045, 0.004, 0.008]);
  santaCoatMat.bumpTexture = textures.santaVelvetBump;
  santaCoatMat.bumpTexture.level = 0.55;

  const skinMat = makePbr(scene, 'santaSkinPbr', [0.92, 0.7, 0.56], 0.02, 0.62);
  const cheekMat = makePbr(scene, 'santaCheekPbr', [0.9, 0.44, 0.42], 0.02, 0.58);
  const eyeDarkMat = makePbr(scene, 'santaEyePbr', [0.06, 0.06, 0.09], 0.3, 0.12);

  // Jolly broad-shouldered sculpted velvet coat torso
  const torso = cast(
    MeshBuilder.CreateCylinder('santaTorso', { diameterTop: 1.02, diameterBottom: 1.44, height: 1.24, tessellation: 20 }, scene)
  );
  torso.position.y = 0.62;
  torso.material = santaCoatMat;
  torso.parent = santaRoot;

  // Rounded broad shoulders (eliminates peg/cone look!)
  for (const s of [-0.48, 0.48]) {
    const sh = MeshBuilder.CreateSphere(`santaShoulder_${s}`, { diameter: 0.56, segments: 12 }, scene);
    sh.position.set(s, 1.06, 0.02);
    sh.material = santaCoatMat;
    sh.parent = santaRoot;
  }

  // Fluffy Multi-Tuft White Fur Collar Ring wrapping Santa's shoulders
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const tuft = MeshBuilder.CreateSphere(`santaCollarTuft_${i}`, { diameter: 0.34, segments: 10 }, scene);
    tuft.position.set(Math.cos(ang) * 0.46, 1.24 + (i % 2) * 0.03, Math.sin(ang) * 0.44);
    tuft.material = furWhiteMat;
    tuft.parent = santaRoot;
  }

  // Wide Dark Leather Belt + Gleaming Beveled Brass Buckle
  const belt = MeshBuilder.CreateTorus('santaBelt', { diameter: 1.28, thickness: 0.22, tessellation: 18 }, scene);
  belt.position.y = 0.46;
  belt.material = leatherMat;
  belt.parent = santaRoot;

  const buckle = MeshBuilder.CreateTorus('santaBuckleFrame', { diameter: 0.32, thickness: 0.06, tessellation: 4 }, scene);
  buckle.rotation.z = Math.PI / 4;
  buckle.position.set(0, 0.46, 0.66);
  buckle.material = trimMat;
  buckle.parent = santaRoot;

  // Expressive Head + Full Silvery-White Hair Curls Around Back & Sides (NEVER bald from behind!)
  const head = cast(MeshBuilder.CreateSphere('santaHead', { diameter: 0.78, segments: 18 }, scene));
  head.position.y = 1.56;
  head.material = skinMat;
  head.parent = santaRoot;

  // 9 Overlapping Fluffy White Hair Curls flowing around the back & sides of Santa's head!
  for (let h = 0; h < 9; h++) {
    const ang = Math.PI * 0.62 + (h / 8) * Math.PI * 1.76; // Covers left side -> full back -> right side!
    const curl = MeshBuilder.CreateSphere(`santaHairCurl_${h}`, { diameter: 0.32 + (h % 2) * 0.05, segments: 10 }, scene);
    curl.scaling = new Vector3(1.0, 1.25, 0.95);
    curl.position.set(Math.cos(ang) * 0.34, 1.48 - (h % 2) * 0.06, Math.sin(ang) * 0.34);
    curl.material = furWhiteMat;
    curl.parent = santaRoot;
  }

  // Expressive face details (jolly rosy nose, cheeks, gleaming dark eyes, snowy eyebrows)
  const santaNose = MeshBuilder.CreateSphere('santaNose', { diameter: 0.16, segments: 10 }, scene);
  santaNose.position.set(0, 1.54, 0.39);
  santaNose.material = cheekMat;
  santaNose.parent = santaRoot;

  for (const s of [-1, 1]) {
    const cheek = MeshBuilder.CreateSphere(`santaCheek_${s}`, { diameter: 0.17, segments: 8 }, scene);
    cheek.position.set(s * 0.18, 1.5, 0.33);
    cheek.material = cheekMat;
    cheek.parent = santaRoot;

    const eye = MeshBuilder.CreateSphere(`santaEye_${s}`, { diameter: 0.095, segments: 8 }, scene);
    eye.position.set(s * 0.13, 1.63, 0.35);
    eye.material = eyeDarkMat;
    eye.parent = santaRoot;

    const brow = MeshBuilder.CreateCapsule(`santaBrow_${s}`, { radius: 0.042, height: 0.16, tessellation: 8 }, scene);
    brow.rotation.z = Math.PI / 2 + s * 0.16;
    brow.position.set(s * 0.14, 1.72, 0.35);
    brow.material = furWhiteMat;
    brow.parent = santaRoot;
  }

  // Full Layered Sculpted Storybook Beard & Curved Handlebar Mustache
  const beardMain = MeshBuilder.CreateSphere('santaBeardMain', { diameter: 0.78, segments: 14 }, scene);
  beardMain.scaling = new Vector3(1.08, 1.22, 0.78);
  beardMain.position.set(0, 1.22, 0.28);
  beardMain.material = furWhiteMat;
  beardMain.parent = santaRoot;

  for (const bx of [-0.2, 0, 0.2]) {
    const bLock = MeshBuilder.CreateSphere(`santaBeardLock_${bx}`, { diameter: 0.36, segments: 10 }, scene);
    bLock.scaling = new Vector3(0.95, 1.35, 0.85);
    bLock.position.set(bx, 0.94 + Math.abs(bx) * 0.35, 0.42 - Math.abs(bx) * 0.2);
    bLock.material = furWhiteMat;
    bLock.parent = santaRoot;
  }

  for (const s of [-1, 1]) {
    const stache = MeshBuilder.CreateCapsule(`santaStache_${s}`, { radius: 0.095, height: 0.3, tessellation: 10 }, scene);
    stache.rotation.z = Math.PI / 2 - s * 0.28;
    stache.position.set(s * 0.14, 1.44, 0.39);
    stache.material = furWhiteMat;
    stache.parent = santaRoot;
  }

  // Plush Tufted Fur Hat Brim + Cozy Sculpted Velvet Hood + Fluffy Pom-Pom
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const brimPuff = MeshBuilder.CreateSphere(`hatBrimPuff_${i}`, { diameter: 0.26, segments: 10 }, scene);
    brimPuff.position.set(Math.cos(ang) * 0.37, 1.84, Math.sin(ang) * 0.37);
    brimPuff.material = furWhiteMat;
    brimPuff.parent = santaRoot;
  }

  const hatCurve = Curve3.CreateCatmullRomSpline(
    [
      new Vector3(0, 1.84, 0.04),
      new Vector3(-0.04, 2.24, -0.06),
      new Vector3(-0.18, 2.48, -0.42),
      new Vector3(-0.34, 2.26, -0.78)
    ],
    14
  );
  const hatPts = hatCurve.getPoints();
  const hatTube = MeshBuilder.CreateTube(
    'santaHatCurved',
    {
      path: hatPts,
      radiusFunction: (i) => {
        const t = i / (hatPts.length - 1);
        return Math.max(0.08, 0.41 * Math.pow(1 - t * 0.82, 0.85));
      },
      tessellation: 14
    },
    scene
  );
  hatTube.material = santaCoatMat;
  hatTube.parent = santaRoot;

  const hatPom = MeshBuilder.CreateSphere('santaHatPom', { diameter: 0.34, segments: 12 }, scene);
  hatPom.position.set(-0.38, 2.22, -0.84);
  hatPom.material = furWhiteMat;
  hatPom.parent = santaRoot;

  // Flowing Velvet & Gold Trim Scarf
  const scarfSegments: Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const seg = MeshBuilder.CreateBox(`santaScarf_${i}`, { width: 0.28 - i * 0.03, height: 0.06, depth: 0.4 }, scene);
    seg.position.set(-0.34, 1.2 - i * 0.04, -0.38 - i * 0.34);
    seg.material = i % 2 === 0 ? trimMat : santaCoatMat;
    seg.parent = santaRoot;
    scarfSegments.push(seg);
  }

  // Left Arm (Velvet Sleeve + Plush Fur Cuff + Leather Mitten Gripping Reins Forward!)
  const leftArm = MeshBuilder.CreateCapsule('santaLeftArm', { radius: 0.17, height: 0.86, tessellation: 12 }, scene);
  leftArm.position.set(-0.6, 0.94, 0.42);
  leftArm.rotation.x = 1.24;
  leftArm.rotation.z = 0.22;
  leftArm.material = santaCoatMat;
  leftArm.parent = santaRoot;

  const leftCuff = MeshBuilder.CreateTorus('santaLeftCuff', { diameter: 0.34, thickness: 0.11, tessellation: 12 }, scene);
  leftCuff.rotation.x = Math.PI / 2;
  leftCuff.position.set(-0.56, 0.82, 0.78);
  leftCuff.material = furWhiteMat;
  leftCuff.parent = santaRoot;

  const leftMitten = MeshBuilder.CreateSphere('santaLeftMitten', { diameter: 0.28, segments: 10 }, scene);
  leftMitten.position.set(-0.52, 0.78, 0.94);
  leftMitten.material = leatherMat;
  leftMitten.parent = santaRoot;

  // Right Throwing Arm (Natural Pose + Plush Fur Cuff + Dark Leather Glove!)
  const santaArm = new TransformNode('santaThrowArm', scene);
  santaArm.position.set(0.62, 1.06, 0.12);
  santaArm.parent = santaRoot;
  const armMesh = MeshBuilder.CreateCapsule('santaArmMesh', { radius: 0.17, height: 0.82, tessellation: 12 }, scene);
  armMesh.position.set(0.08, -0.18, 0.34);
  armMesh.rotation.x = 1.22;
  armMesh.rotation.z = -0.18;
  armMesh.material = santaCoatMat;
  armMesh.parent = santaArm;

  const rightCuff = MeshBuilder.CreateTorus('santaRightCuff', { diameter: 0.34, thickness: 0.11, tessellation: 12 }, scene);
  rightCuff.rotation.x = Math.PI / 2;
  rightCuff.position.set(0.14, -0.32, 0.68);
  rightCuff.material = furWhiteMat;
  rightCuff.parent = santaArm;

  const mitten = MeshBuilder.CreateSphere('santaMitten', { diameter: 0.28, segments: 10 }, scene);
  mitten.position.set(0.16, -0.35, 0.84);
  mitten.material = leatherMat;
  mitten.parent = santaArm;

  // --- REAR GIFT RACK (Sculpted 2-Piece Wrapped PBR Presents peeking from Santa's Sack!) ---
  const giftSlotMeshes: SculptedGiftRig[] = [];
  for (let i = 0; i < 8; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2) % 2;
    const stack = Math.floor(i / 4);
    const rig = buildSculptedGiftMesh(scene, textures, {
      namePrefix: `rackGift_${i}`,
      size: 0.5,
      detailed: false
    });
    rig.root.position.set(col === 0 ? -0.44 : 0.44, 1.15 + stack * 0.52, -0.92 - row * 0.56);
    rig.root.rotation.y = ((i % 3) - 1) * 0.22;
    rig.root.rotation.z = (col === 0 ? 1 : -1) * 0.08;
    rig.root.parent = bodyTilt;
    giftSlotMeshes.push(rig);
  }

  // =========================================================================
  // 4. ANATOMICAL CHESTNUT-BAY REINDEER TEAM + GOLD-BELLED HARNESSES + HOOF MAGIC
  // =========================================================================
  const deerCoatMat = makePbr(scene, 'deerCoatPbr', [0.96, 0.92, 0.88], 0.04, 0.74, [0.035, 0.018, 0.008]);
  deerCoatMat.albedoTexture = textures.reindeerFur;
  deerCoatMat.bumpTexture = textures.reindeerFurBump;
  deerCoatMat.bumpTexture.level = 0.65;

  const deerRuffMat = makePbr(scene, 'deerRuffPbr', [0.88, 0.8, 0.68], 0.02, 0.86, [0.04, 0.03, 0.02]);
  deerRuffMat.bumpTexture = textures.santaVelvetBump;

  const hoofMat = makePbr(scene, 'deerHoofPbr', [0.1, 0.08, 0.08], 0.42, 0.32);
  const antlerMat = makePbr(scene, 'antlerPbr', [0.68, 0.54, 0.36], 0.16, 0.5, [0.05, 0.035, 0.018]);

  // Deep Royal Velvet-Burgundy Leather Harness (NO bubblegum pink!)
  const harnessLeatherMat = makePbr(scene, 'deerHarnessLeatherPbr', [0.46, 0.045, 0.075], 0.14, 0.46, [0.03, 0.004, 0.006]);
  const rudolphNoseMat = makeEmissiveStd(scene, 'rudolphNoseMat', [1.0, 0.14, 0.16]);
  const rudolphHaloMat = new StandardMaterial('rudolphHaloMat', scene);
  rudolphHaloMat.emissiveTexture = textures.softSparkle;
  rudolphHaloMat.opacityTexture = textures.softSparkle;
  rudolphHaloMat.emissiveColor = new Color3(1.0, 0.2, 0.22);
  rudolphHaloMat.diffuseColor = Color3.Black();
  rudolphHaloMat.alpha = 0.92;
  rudolphHaloMat.alphaMode = 1;
  rudolphHaloMat.disableLighting = true;

  const reinMat = makePbr(scene, 'reinLeatherGoldPbr', [0.76, 0.56, 0.22], 0.72, 0.28, [0.16, 0.1, 0.02]);

  interface ArticulatedLeg {
    hip: TransformNode;
    knee: TransformNode;
    isFront: boolean;
    side: number;
  }

  interface DeerAnimParts {
    root: TransformNode;
    neckPivot: TransformNode;
    legs: ArticulatedLeg[];
    phaseOffset: number;
    baseY: number;
    gallopAnimator?: ReindeerGallopAnimator;
  }
  const deerTeam: DeerAnimParts[] = [];
  const hoofTrailSystems: ParticleSystem[] = [];

  const deerSpecs = [
    { name: 'rudolph', pos: new Vector3(0, 0.9, 8.4), isRudolph: true, phase: 0 },
    { name: 'dasher', pos: new Vector3(-1.48, 0.68, 5.5), isRudolph: false, phase: 1.05 },
    { name: 'blitzen', pos: new Vector3(1.48, 0.68, 5.5), isRudolph: false, phase: 2.1 }
  ];

  let rudolphLight: PointLight | null = null;
  let rudolphHaloMesh: Mesh | null = null;

  for (const spec of deerSpecs) {
    const dRoot = new TransformNode(spec.name, scene);
    dRoot.position = spec.pos.clone();
    dRoot.parent = root;

    // Anatomical Sculpted Reindeer Body (Deep chest + slim waist + muscular hindquarters — NOT a white egg!)
    const chestBarrel = cast(MeshBuilder.CreateSphere(`${spec.name}_chest`, { diameter: 0.96, segments: 14 }, scene));
    chestBarrel.scaling = new Vector3(0.84, 0.92, 1.15);
    chestBarrel.position.set(0, 0.04, 0.34);
    chestBarrel.material = deerCoatMat;
    chestBarrel.parent = dRoot;

    const midTorso = cast(
      MeshBuilder.CreateCylinder(
        `${spec.name}_midTorso`,
        { diameterTop: 0.84, diameterBottom: 0.78, height: 1.05, tessellation: 14 },
        scene
      )
    );
    midTorso.rotation.x = Math.PI / 2;
    midTorso.scaling = new Vector3(0.92, 1.0, 0.95);
    midTorso.position.set(0, 0.05, -0.04);
    midTorso.material = deerCoatMat;
    midTorso.parent = dRoot;

    const haunches = cast(MeshBuilder.CreateSphere(`${spec.name}_haunches`, { diameter: 0.92, segments: 14 }, scene));
    haunches.scaling = new Vector3(0.84, 0.9, 1.08);
    haunches.position.set(0, 0.06, -0.52);
    haunches.material = deerCoatMat;
    haunches.parent = dRoot;

    // Fluffy Warm Cream Chest Ruff (tucked naturally at front throat!)
    const ruff = MeshBuilder.CreateSphere(`${spec.name}_ruff`, { diameter: 0.64, segments: 12 }, scene);
    ruff.scaling = new Vector3(0.9, 1.08, 0.85);
    ruff.position.set(0, 0.06, 0.72);
    ruff.material = deerRuffMat;
    ruff.parent = dRoot;

    // Crisp Short Upturned White-Tipped Reindeer Tail
    const tail = MeshBuilder.CreateCylinder(
      `${spec.name}_tail`,
      { diameterTop: 0.05, diameterBottom: 0.24, height: 0.36, tessellation: 8 },
      scene
    );
    tail.position.set(0, 0.22, -0.98);
    tail.rotation.x = -0.82;
    tail.material = deerRuffMat;
    tail.parent = dRoot;

    // Royal Burgundy Leather & Gold-Piped Harness Saddle + Crossed Straps + 3D Golden Sleigh Bells!
    const saddleCloth = MeshBuilder.CreateCylinder(
      `${spec.name}_saddle`,
      { diameter: 0.84, height: 0.62, tessellation: 16 },
      scene
    );
    saddleCloth.rotation.x = Math.PI / 2;
    saddleCloth.scaling = new Vector3(0.95, 1.0, 0.96);
    saddleCloth.position.set(0, 0.06, -0.02);
    saddleCloth.material = harnessLeatherMat;
    saddleCloth.parent = dRoot;

    // Gilded front & rear saddle trim rings
    for (const tz of [-0.31, 0.27]) {
      const saddlePiping = MeshBuilder.CreateTorus(
        `${spec.name}_saddlePiping_${tz}`,
        { diameter: 0.84, thickness: 0.048, tessellation: 16 },
        scene
      );
      saddlePiping.position.set(0, 0.06, tz);
      saddlePiping.material = trimMat;
      saddlePiping.parent = dRoot;
    }

    // Ornate Leather Collar studded with 6 Gleaming 3D Golden Jingle Bells!
    const collar = MeshBuilder.CreateTorus(`${spec.name}_collar`, { diameter: 0.78, thickness: 0.11, tessellation: 16 }, scene);
    collar.position.set(0, 0.14, 0.64);
    collar.rotation.x = 0.56;
    collar.material = harnessLeatherMat;
    collar.parent = dRoot;

    for (let b = 0; b < 6; b++) {
      const ang = (b / 6) * Math.PI * 2;
      const bell = MeshBuilder.CreateSphere(`${spec.name}_bell_${b}`, { diameter: 0.13, segments: 8 }, scene);
      bell.position.set(Math.cos(ang) * 0.41, 0.14 + Math.sin(ang) * 0.22, 0.68 + Math.sin(ang) * 0.26);
      bell.material = trimMat;
      bell.parent = dRoot;
    }

    // Expressive Sculpted Reindeer Neck, Head, Glossy Eyes & Grand 4-Tine Branching Antlers!
    const neckPivot = new TransformNode(`${spec.name}_neckPivot`, scene);
    neckPivot.position.set(0, 0.24, 0.68);
    neckPivot.parent = dRoot;

    const neck = MeshBuilder.CreateCylinder(
      `${spec.name}_neck`,
      { diameterTop: 0.34, diameterBottom: 0.52, height: 0.96, tessellation: 14 },
      scene
    );
    neck.position.set(0, 0.4, 0.2);
    neck.rotation.x = 0.44;
    neck.material = deerCoatMat;
    neck.parent = neckPivot;

    const headSkull = MeshBuilder.CreateSphere(`${spec.name}_head`, { diameter: 0.46, segments: 14 }, scene);
    headSkull.scaling = new Vector3(0.86, 0.92, 1.18);
    headSkull.position.set(0, 0.82, 0.46);
    headSkull.material = deerCoatMat;
    headSkull.parent = neckPivot;

    const snout = MeshBuilder.CreateCylinder(
      `${spec.name}_snout`,
      { diameterTop: 0.19, diameterBottom: 0.28, height: 0.42, tessellation: 12 },
      scene
    );
    snout.rotation.x = Math.PI / 2 + 0.16;
    snout.position.set(0, 0.72, 0.76);
    snout.material = deerCoatMat;
    snout.parent = neckPivot;

    // Gold bridle strap across snout
    const bridle = MeshBuilder.CreateTorus(`${spec.name}_bridle`, { diameter: 0.26, thickness: 0.035, tessellation: 12 }, scene);
    bridle.position.set(0, 0.73, 0.74);
    bridle.material = trimMat;
    bridle.parent = neckPivot;

    for (const s of [-1, 1]) {
      const eye = MeshBuilder.CreateSphere(`${spec.name}_eye_${s}`, { diameter: 0.085, segments: 8 }, scene);
      eye.position.set(s * 0.18, 0.85, 0.62);
      eye.material = eyeDarkMat;
      eye.parent = neckPivot;

      const ear = MeshBuilder.CreateSphere(`${spec.name}_ear_${s}`, { diameter: 0.22, segments: 8 }, scene);
      ear.scaling = new Vector3(0.5, 1.45, 0.42);
      ear.position.set(s * 0.24, 1.0, 0.34);
      ear.rotation.z = s * -0.62;
      ear.material = deerCoatMat;
      ear.parent = neckPivot;

      // Sweeping Sculpted Branching Royal Antlers (tapered main beam + 3 graceful tines!)
      const antCurve = Curve3.CreateCatmullRomSpline(
        [
          new Vector3(s * 0.13, 0.98, 0.4),
          new Vector3(s * 0.38, 1.38, 0.28),
          new Vector3(s * 0.62, 1.76, 0.46),
          new Vector3(s * 0.54, 2.08, 0.74)
        ],
        10
      );
      const antPts = antCurve.getPoints();
      const antMain = MeshBuilder.CreateTube(
        `${spec.name}_antMain_${s}`,
        {
          path: antPts,
          radiusFunction: (i) => Math.max(0.018, 0.048 * (1 - (i / (antPts.length - 1)) * 0.62)),
          tessellation: 7
        },
        scene
      );
      antMain.material = antlerMat;
      antMain.parent = neckPivot;

      const browTine = MeshBuilder.CreateCylinder(`${spec.name}_browTine_${s}`, { diameterTop: 0.015, diameterBottom: 0.052, height: 0.36, tessellation: 6 }, scene);
      browTine.position.set(s * 0.26, 1.24, 0.54);
      browTine.rotation.x = 0.85;
      browTine.rotation.z = s * -0.18;
      browTine.material = antlerMat;
      browTine.parent = neckPivot;

      const tine1 = MeshBuilder.CreateCylinder(`${spec.name}_tine1_${s}`, { diameterTop: 0.015, diameterBottom: 0.052, height: 0.44, tessellation: 6 }, scene);
      tine1.position.set(s * 0.46, 1.62, 0.62);
      tine1.rotation.x = 0.62;
      tine1.rotation.z = s * -0.22;
      tine1.material = antlerMat;
      tine1.parent = neckPivot;

      const tine2 = MeshBuilder.CreateCylinder(`${spec.name}_tine2_${s}`, { diameterTop: 0.015, diameterBottom: 0.048, height: 0.38, tessellation: 6 }, scene);
      tine2.position.set(s * 0.58, 1.84, 0.34);
      tine2.rotation.x = -0.35;
      tine2.rotation.z = s * -0.45;
      tine2.material = antlerMat;
      tine2.parent = neckPivot;
    }

    const nose = MeshBuilder.CreateSphere(`${spec.name}_nose`, { diameter: spec.isRudolph ? 0.24 : 0.14, segments: 12 }, scene);
    nose.position.set(0, 0.69, 0.99);
    nose.material = spec.isRudolph ? rudolphNoseMat : hoofMat;
    nose.parent = neckPivot;

    if (spec.isRudolph) {
      rudolphLight = new PointLight('rudolphNoseLight', new Vector3(0, 0.69, 1.28), scene);
      rudolphLight.diffuse = new Color3(1.0, 0.18, 0.22);
      rudolphLight.intensity = 1.8;
      rudolphLight.range = 14;
      rudolphLight.parent = neckPivot;

      rudolphHaloMesh = MeshBuilder.CreatePlane('rudolphNoseHalo', { size: 1.05 }, scene);
      rudolphHaloMesh.position.set(0, 0.69, 1.05);
      rudolphHaloMesh.billboardMode = 7;
      rudolphHaloMesh.material = rudolphHaloMat;
      rudolphHaloMesh.parent = neckPivot;
    }

    // Anatomical Tapered Articulated Legs (muscular thigh/shoulder -> slender cannon bone -> dark cloven hoof!)
    const legs: ArticulatedLeg[] = [];
    for (const isFront of [true, false]) {
      for (const s of [-1, 1]) {
        const hip = new TransformNode(`${spec.name}_hip_${isFront}_${s}`, scene);
        hip.position.set(s * 0.25, -0.14, isFront ? 0.48 : -0.56);
        hip.parent = dRoot;

        const upper = MeshBuilder.CreateCylinder(
          `${spec.name}_uLeg_${isFront}_${s}`,
          { diameterTop: isFront ? 0.24 : 0.3, diameterBottom: 0.15, height: 0.54, tessellation: 10 },
          scene
        );
        upper.position.y = -0.24;
        upper.material = deerCoatMat;
        upper.parent = hip;

        const knee = new TransformNode(`${spec.name}_knee_${isFront}_${s}`, scene);
        knee.position.set(0, -0.48, 0);
        knee.parent = hip;

        const lower = MeshBuilder.CreateCylinder(
          `${spec.name}_lLeg_${isFront}_${s}`,
          { diameterTop: 0.14, diameterBottom: 0.1, height: 0.5, tessellation: 10 },
          scene
        );
        lower.position.y = -0.24;
        lower.material = deerCoatMat;
        lower.parent = knee;

        const hoof = MeshBuilder.CreateCylinder(
          `${spec.name}_hoof_${isFront}_${s}`,
          { diameterTop: 0.12, diameterBottom: 0.15, height: 0.13, tessellation: 8 },
          scene
        );
        hoof.position.y = -0.5;
        hoof.material = hoofMat;
        hoof.parent = knee;

        legs.push({ hip, knee, isFront, side: s });
      }
    }

    // Glowing Golden Hoof Magic Sparkle Stream streaming behind each flying reindeer!
    const hoofEmitter = MeshBuilder.CreateBox(`${spec.name}_hoofEmitter`, { size: 0.1 }, scene);
    hoofEmitter.position.set(0, -0.78, -0.3);
    hoofEmitter.isVisible = false;
    hoofEmitter.parent = dRoot;

    const hoofPs = new ParticleSystem(`${spec.name}_hoofMagic`, 130, scene);
    hoofPs.particleTexture = textures.softSparkle;
    hoofPs.emitter = hoofEmitter;
    hoofPs.blendMode = ParticleSystem.BLENDMODE_ADD;
    hoofPs.minEmitBox = new Vector3(-0.32, -0.2, -0.6);
    hoofPs.maxEmitBox = new Vector3(0.32, 0.15, 0.5);
    hoofPs.color1 = new Color4(1.0, 0.94, 0.62, 0.9);
    hoofPs.color2 = new Color4(1.0, 0.72, 0.24, 0.72);
    hoofPs.colorDead = new Color4(1.0, 0.52, 0.1, 0);
    hoofPs.minSize = 0.06;
    hoofPs.maxSize = 0.22;
    hoofPs.minLifeTime = 0.45;
    hoofPs.maxLifeTime = 1.05;
    hoofPs.emitRate = 65;
    hoofPs.direction1 = new Vector3(-0.6, -0.4, -3.2);
    hoofPs.direction2 = new Vector3(0.6, 0.4, -6.5);
    hoofPs.start();
    hoofTrailSystems.push(hoofPs);

    // Graceful Sweeping Reins from Santa's Gloved Hands to each Reindeer Bridle
    const reinStart = new Vector3(spec.pos.x * 0.22 - 0.15, 1.72, 1.25);
    const reinEnd = new Vector3(spec.pos.x, spec.pos.y + 0.56, spec.pos.z + 0.72);
    const reinMid = Vector3.Lerp(reinStart, reinEnd, 0.52);
    reinMid.y -= 0.46;
    const reinCurve = Curve3.CreateCatmullRomSpline([reinStart, reinMid, reinEnd], 14);
    const reinMesh = MeshBuilder.CreateTube(
      `${spec.name}_curvedRein`,
      { path: reinCurve.getPoints(), radius: 0.026, tessellation: 6 },
      scene
    );
    reinMesh.material = reinMat;
    reinMesh.parent = root;

    deerTeam.push({ root: dRoot, neckPivot, legs, phaseOffset: spec.phase, baseY: spec.pos.y });
  }

  // --- SNOW SHIELD ENERGY DOME & TWIN ORBITING CAPIZ PAROL WING-DRONES (Roguelite Upgrade!) ---
  const shieldMat = makeEmissiveStd(scene, 'snowShieldMat', [0.35, 0.9, 1.0], 0.22);
  const shieldSphere = MeshBuilder.CreateSphere('snowShieldSphere', { diameter: 6.8, segments: 18 }, scene);
  shieldSphere.position.set(0, 1.2, 1.2);
  shieldSphere.material = shieldMat;
  shieldSphere.parent = root;
  shieldSphere.isVisible = false;

  const parolDroneNodes: TransformNode[] = [];
  const droneStarMat = makeEmissiveStd(scene, 'parolDroneStarMat', [1.0, 0.9, 0.36], 1);
  const droneRingMat = makeEmissiveStd(scene, 'parolDroneRingMat', [0.38, 0.96, 0.92], 1);
  for (let d = 0; d < 2; d++) {
    const dNode = new TransformNode(`parolWingDrone_${d}`, scene);
    dNode.parent = root;
    const core = MeshBuilder.CreatePolyhedron(`pDroneCore_${d}`, { type: 1, size: 0.45 }, scene);
    core.material = droneStarMat;
    core.parent = dNode;
    const ring = MeshBuilder.CreateTorus(`pDroneRing_${d}`, { diameter: 1.35, thickness: 0.1, tessellation: 18 }, scene);
    ring.material = droneRingMat;
    ring.parent = dNode;
    dNode.setEnabled(false);
    parolDroneNodes.push(dNode);
  }
  let activeDroneCount = 0;

  // Asynchronously mount real 20k-triangle CC0 `.glb` models (`santa-sleigh.glb`, `santa-claus.glb`, `reindeer.glb`)!
  if (models) {
    void (async () => {
      await models.preload(['santa_sleigh', 'santa_claus', 'reindeer']);

      const glbSleigh = models.instantiate('santa_sleigh', {
        name: 'glbHeroSleigh',
        targetMaxExtent: 5.4,
        groundAtY0: true,
        emissiveTint: [0.035, 0.02, 0.015],
        parent: bodyTilt
      });
      if (glbSleigh) {
        glbSleigh.root.position.set(0, -0.25, 0.1);
        // Hide procedural hull & runner meshes while keeping lanterns, gift rack, cannons & trails!
        for (const m of bodyTilt.getChildMeshes(false)) {
          if (
            m.name.startsWith('sleighCurved') ||
            m.name.startsWith('sleighGoldRail') ||
            m.name.startsWith('sleighKeelTrim') ||
            m.name.startsWith('sleighSideScroll') ||
            m.name.startsWith('sleighBack') ||
            m.name.startsWith('sleighProw') ||
            m.name.startsWith('sleighCushion') ||
            m.name.startsWith('sleighSeatBack') ||
            m.name.startsWith('sleighRunner') ||
            m.name.startsWith('sleighRearRunner') ||
            m.name.startsWith('sleighStrut')
          ) {
            m.isVisible = false;
          }
        }
      }

      const glbSanta = models.instantiate('santa_claus', {
        name: 'glbHeroSanta',
        targetHeight: 2.35,
        groundAtY0: true,
        emissiveTint: [0.035, 0.02, 0.02],
        parent: santaRoot
      });
      if (glbSanta) {
        glbSanta.root.position.set(0, 0.36, 0.05);
        for (const m of santaRoot.getChildMeshes(false)) {
          if (!m.name.includes('glbHeroSanta') && !m.name.startsWith('santaScarf')) {
            m.isVisible = false;
          }
        }
      }

      for (let i = 0; i < deerTeam.length; i++) {
        const deer = deerTeam[i];
        const glbDeer = models.instantiate('reindeer', {
          name: `glbHeroDeer_${i}`,
          targetHeight: 2.15,
          groundAtY0: true,
          emissiveTint: [0.03, 0.022, 0.016],
          cloneMeshes: true,
          parent: deer.root
        });
        if (glbDeer) {
          glbDeer.root.position.set(0, -0.82, 0);
          deer.gallopAnimator = new ReindeerGallopAnimator(glbDeer.meshes);
          for (const m of deer.root.getChildMeshes(false)) {
            if (
              !m.name.includes(`glbHeroDeer_${i}`) &&
              !m.name.includes('rudolphNoseHalo') &&
              !m.name.includes('hoofEmitter')
            ) {
              m.isVisible = false;
            }
          }
        }
      }
    })();
  }

  let throwAnimTimer = 0;
  let boostBlend = 0;
  let gallopPhase = 0;
  let flutterPhase = 0;
  let hatPhase = 0;

  const setSkin = (skin: SleighDefinition): void => {
    bodyMat.albedoColor.set(skin.bodyRgb[0] * 0.72, skin.bodyRgb[1] * 0.62, skin.bodyRgb[2] * 0.66);
    bodyMat.emissiveColor.set(skin.bodyRgb[0] * 0.04, skin.bodyRgb[1] * 0.02, skin.bodyRgb[2] * 0.02);
    if (skin.id === 'classic' || skin.id === 'parol_star') {
      filigreeMat.albedoColor.set(1, 1, 1);
    } else {
      filigreeMat.albedoColor.set(
        Math.min(1, skin.bodyRgb[0] + 0.45),
        Math.min(1, skin.bodyRgb[1] + 0.45),
        Math.min(1, skin.bodyRgb[2] + 0.45)
      );
    }
    trimMat.albedoColor.set(skin.trimRgb[0], skin.trimRgb[1], skin.trimRgb[2]);
    trimMat.emissiveColor.set(skin.trimRgb[0] * 0.14, skin.trimRgb[1] * 0.12, skin.trimRgb[2] * 0.06);
    glowMat.diffuseColor.set(skin.glowRgb[0], skin.glowRgb[1], skin.glowRgb[2]);
    glowMat.emissiveColor.set(skin.glowRgb[0], skin.glowRgb[1], skin.glowRgb[2]);
    flameMat.emissiveColor.set(skin.glowRgb[0], skin.glowRgb[1], skin.glowRgb[2]);
    sleighWarmLight.diffuse.set(skin.glowRgb[0], skin.glowRgb[1], skin.glowRgb[2]);
    lanternHaloMat.emissiveColor.set(skin.glowRgb[0], skin.glowRgb[1], skin.glowRgb[2]);
    ribbonMat.emissiveColor.set(
      Math.min(1, skin.glowRgb[0] * 0.45 + 0.55),
      Math.min(1, skin.glowRgb[1] * 0.45 + 0.42),
      Math.min(1, skin.glowRgb[2] * 0.45 + 0.18)
    );
    for (const ps of trailSystems) {
      ps.color2 = new Color4(skin.glowRgb[0], skin.glowRgb[1], skin.glowRgb[2], 0.9);
    }

    parolGroup.setEnabled(Boolean(skin.hasParolCrest));
    auroraGearGroup.setEnabled(Boolean(skin.hasAuroraGears));
    iceCrystalGroup.setEnabled(Boolean(skin.hasIceCrystals));
  };

  setSkin(initialSkin);

  const setInventoryPreview = (gifts: GiftKind[]): void => {
    for (let i = 0; i < giftSlotMeshes.length; i++) {
      const slot = giftSlotMeshes[i];
      const kind = gifts[i];
      if (!kind) {
        slot.root.setEnabled(false);
      } else {
        slot.root.setEnabled(true);
        slot.setKind(kind);
      }
    }
  };

  const setParolDronesActive = (count: number): void => {
    activeDroneCount = Math.max(0, Math.min(2, count));
    parolDroneNodes.forEach((n, idx) => n.setEnabled(idx < activeDroneCount));
  };

  const getDroneWorldPositions = (): Vector3[] => {
    const out: Vector3[] = [];
    for (let i = 0; i < activeDroneCount; i++) {
      out.push(parolDroneNodes[i].getAbsolutePosition().clone());
    }
    return out;
  };

  const triggerThrowAnim = (): void => {
    throwAnimTimer = 0.3;
  };

  const triggerFrostNovaWave = (): void => {
    frostNovaTimer = 0.52;
    frostNovaRing.isVisible = true;
    frostNovaRing.scaling.setAll(1);
    novaMat.alpha = 0.95;
  };

  const resetTrail = (pos: Vector3): void => {
    for (let i = 0; i < TRAIL_SEGS; i++) {
      const back = (TRAIL_SEGS - 1 - i) * 1.4;
      trailHistory[i].set(pos.x, pos.y + 0.25, pos.z - 2.2 - back);
    }
    stardustRibbonMesh = MeshBuilder.CreateRibbon('sleighStardustRibbon', {
      pathArray: buildHorizPaths(),
      instance: stardustRibbonMesh
    });
    stardustVertRibbon = MeshBuilder.CreateRibbon('sleighStardustVertRibbon', {
      pathArray: buildVertPaths(),
      instance: stardustVertRibbon
    });
  };

  const updateAnimation = (
    dt: number,
    time: number,
    params: {
      heading?: number;
      bankAngle: number;
      barrelRollAngle?: number;
      pitchAngle: number;
      boosting: boolean;
      shieldActive: boolean;
      feverActive?: boolean;
      krampusAlert: boolean;
      invulnFlash: boolean;
    }
  ): void => {
    const heading = params.heading ?? 0;
    root.rotation.y = heading;

    const rollAngle = params.barrelRollAngle ?? 0;
    const isRolling = Math.abs(rollAngle) > 0.01;
    bodyTilt.position.y = Math.sin(time * 3.1) * 0.16;
    bodyTilt.rotation.z = params.bankAngle + rollAngle;
    bodyTilt.rotation.x = params.pitchAngle;
    bodyTilt.setEnabled(!params.invulnFlash || Math.floor(time * 16) % 2 === 0);

    // Orbit Twin Capiz Parol Wing-Drones gracefully around Santa when drafted!
    for (let d = 0; d < activeDroneCount; d++) {
      const ang = time * 2.8 + d * Math.PI;
      parolDroneNodes[d].position.set(Math.cos(ang) * 3.8, 1.8 + Math.sin(time * 4 + d) * 0.45, 0.8 + Math.sin(ang) * 2.2);
      parolDroneNodes[d].rotation.y += dt * 3.5;
      parolDroneNodes[d].rotation.z += dt * 2.0;
    }

    // Sweeping undulating 3D Golden Stardust Ribbon Trail anchored behind Santa's 360° heading!
    ribbonWavePhase += dt * (4.5 + boostBlend * 4.0);
    trailSampleAccum += dt;
    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);
    const headPt = new Vector3(
      root.position.x - fwdX * 2.2,
      root.position.y + 0.25 + bodyTilt.position.y,
      root.position.z - fwdZ * 2.2
    );
    if (trailSampleAccum >= 0.036) {
      trailSampleAccum = 0;
      for (let i = 0; i < TRAIL_SEGS - 1; i++) {
        trailHistory[i].copyFrom(trailHistory[i + 1]);
      }
    }
    trailHistory[TRAIL_SEGS - 1].copyFrom(headPt);
    stardustRibbonMesh = MeshBuilder.CreateRibbon('sleighStardustRibbon', {
      pathArray: buildHorizPaths(),
      instance: stardustRibbonMesh
    });
    stardustVertRibbon = MeshBuilder.CreateRibbon('sleighStardustVertRibbon', {
      pathArray: buildVertPaths(),
      instance: stardustVertRibbon
    });

    // Smooth continuous boost blend & accumulated animation phases (zero pose-teleport!)
    boostBlend += ((params.boosting ? 1 : 0) - boostBlend) * Math.min(1, dt * 8.5);
    hatPhase += dt * (8 + boostBlend * 6.5);
    flutterPhase += dt * (11 + boostBlend * 10);
    gallopPhase += dt * (9.2 + boostBlend * 4.5);

    ribbonMat.alpha = Math.min(0.84, 0.52 + boostBlend * 0.18 + (params.feverActive ? 0.14 : 0));
    if (params.feverActive) {
      ribbonMat.emissiveColor.set(0.98, 0.88, 0.44);
    } else if (isRolling) {
      ribbonMat.emissiveColor.set(0.38, 0.88, 0.96);
    } else {
      ribbonMat.emissiveColor.set(0.92, 0.72, 0.24);
    }

    // Barrel Roll / Fever glowing helix ring around sleigh!
    if (isRolling || params.feverActive) {
      rollAuraRing.isVisible = true;
      rollAuraRing.rotation.z += dt * 11;
      rollRingMat.alpha = isRolling ? 0.82 : 0.42 + Math.sin(time * 12) * 0.18;
      rollRingMat.emissiveColor.set(
        params.feverActive ? 1.0 : 0.42,
        params.feverActive ? 0.86 : 0.96,
        params.feverActive ? 0.34 : 1.0
      );
    } else {
      rollAuraRing.isVisible = false;
    }

    // Flickering warm lantern halos & blaster crystal pulse
    const haloPulse = 0.92 + Math.sin(time * 9.5) * 0.12 + boostBlend * 0.18;
    for (const h of lanternHalos) {
      h.scaling.setAll(haloPulse);
    }
    const crysScale = params.feverActive ? 1.45 + Math.sin(time * 24) * 0.22 : 1.0 + Math.sin(time * 8) * 0.1;
    for (const c of blasterCrystals) {
      c.scaling.setAll(crysScale);
    }

    santaRoot.rotation.z = params.bankAngle * 0.32;
    hatPom.position.y = 2.22 + Math.sin(hatPhase) * 0.08;
    hatPom.position.x = -0.38 + Math.sin(time * 6) * 0.07;

    scarfSegments.forEach((seg, i) => {
      seg.rotation.y = Math.sin(flutterPhase - i * 1.05) * (0.2 + i * 0.14);
      seg.rotation.x = Math.cos(flutterPhase * 0.8 - i) * 0.15;
    });

    for (const ps of trailSystems) {
      ps.emitRate = 210 + boostBlend * 170 + (params.feverActive ? 140 : 0);
      ps.maxSize = 0.3 + boostBlend * 0.12;
    }
    for (const hps of hoofTrailSystems) {
      hps.emitRate = 65 + boostBlend * 65 + (params.feverActive ? 55 : 0);
    }

    if (frostNovaTimer > 0) {
      frostNovaTimer = Math.max(0, frostNovaTimer - dt);
      const progress = 1 - frostNovaTimer / 0.52;
      const scale = 1 + progress * 13.5;
      frostNovaRing.scaling.set(scale, 1 + progress * 2.5, scale);
      novaMat.alpha = Math.max(0, 0.95 * (1 - progress));
      if (frostNovaTimer <= 0) frostNovaRing.isVisible = false;
    }

    if (throwAnimTimer > 0) {
      throwAnimTimer = Math.max(0, throwAnimTimer - dt);
      const t = 1 - throwAnimTimer / 0.3;
      santaArm.rotation.x = -Math.sin(t * Math.PI) * 1.55;
    } else {
      santaArm.rotation.x = Math.sin(time * 2.6) * 0.1;
    }

    for (const deer of deerTeam) {
      const phase = gallopPhase + deer.phaseOffset;
      const stride = Math.sin(phase);
      const strideCos = Math.cos(phase);

      // Natural flying stag bounding arc: chest pitches UPWARD (-rotation.x) on forward reach & levels on tuck!
      deer.root.position.y = deer.baseY + stride * 0.24;
      deer.root.rotation.x = -Math.sin(phase - 0.35) * 0.13;
      deer.root.rotation.z = params.bankAngle * 0.85;
      deer.neckPivot.rotation.x = -strideCos * 0.14;
      deer.gallopAnimator?.update(phase, boostBlend + (params.feverActive ? 0.4 : 0));

      for (const leg of deer.legs) {
        const legPhase = leg.isFront ? phase + leg.side * 0.28 : phase + Math.PI + leg.side * 0.28;
        const swing = Math.sin(legPhase);
        leg.hip.rotation.x = swing * 0.92;
        leg.knee.rotation.x = leg.isFront
          ? Math.max(0, -swing) * 1.08
          : -Math.max(0, swing) * 0.88;
      }
    }

    const nosePulse = params.krampusAlert
      ? 0.65 + Math.abs(Math.sin(time * 15)) * 1.15
      : 0.98 + Math.sin(time * 4.5) * 0.22;
    rudolphNoseMat.emissiveColor.set(nosePulse * 1.4, 0.1 * nosePulse, 0.14 * nosePulse);
    if (rudolphLight) rudolphLight.intensity = 1.4 + nosePulse * 1.0;
    if (rudolphHaloMesh) rudolphHaloMesh.scaling.setAll(0.88 + nosePulse * 0.34);

    for (const sp of parolSpinners) sp.rotation.z += dt * 1.9;
    for (const gear of auroraSpinners) gear.rotation.x += dt * (2.8 + boostBlend * 5.2);

    flameMat.alpha = boostBlend * 0.62;
    const showFlames = boostBlend > 0.03;
    for (const flame of boostFlames) {
      flame.isVisible = showFlames;
      if (showFlames) {
        const flicker = (0.88 + Math.sin(time * 36) * 0.16) * boostBlend;
        flame.scaling.set(0.75 + boostBlend * 0.32, flicker, 0.75 + boostBlend * 0.32);
      }
    }

    shieldSphere.isVisible = params.shieldActive;
    if (params.shieldActive) {
      const s = 1 + Math.sin(time * 9) * 0.05;
      shieldSphere.scaling.setAll(s);
      shieldSphere.rotation.y += dt * 1.5;
    }
  };

  const dispose = (): void => {
    for (const ps of trailSystems) ps.dispose();
    for (const hps of hoofTrailSystems) hps.dispose();
    stardustRibbonMesh.dispose();
    stardustVertRibbon.dispose();
    ribbonMat.dispose();
    lanternHaloMat.dispose();
    rudolphHaloMat.dispose();
    sleighWarmLight.dispose();
    rudolphLight?.dispose();
    root.dispose(false, true);
  };

  return {
    root,
    bodyTilt,
    santaArm,
    shieldSphere,
    boostFlames,
    rudolphNoseMat,
    shadowCasters,
    setSkin,
    setInventoryPreview,
    setParolDronesActive,
    getDroneWorldPositions,
    triggerThrowAnim,
    triggerFrostNovaWave,
    resetTrail,
    updateAnimation,
    dispose
  };
}
