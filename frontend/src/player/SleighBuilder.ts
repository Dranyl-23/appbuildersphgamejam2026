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

import { GIFTS, type GiftKind } from '../data/gifts';
import type { SleighDefinition } from '../data/sleighs';
import type { ProceduralTexturePack } from '../graphics/ProceduralTextures';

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
  triggerThrowAnim: () => void;
  triggerFrostNovaWave: () => void;
  resetTrail: (pos: Vector3) => void;
  updateAnimation: (
    dt: number,
    time: number,
    params: {
      bankAngle: number;
      pitchAngle: number;
      boosting: boolean;
      shieldActive: boolean;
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
    m.clearCoat.intensity = 0.92;
    m.clearCoat.roughness = 0.12;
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
 * Builds a high-craft sculpted PBR Sleigh with baroque gold filigree scrollwork,
 * 360-degree IBL-reflective curved golden runners & lanterns, expressive Santa,
 * fur-textured articulated galloping reindeer, and a sweeping real-time 3D
 * golden stardust ribbon trail across the sky!
 */
export function buildSleighRig(
  scene: Scene,
  initialSkin: SleighDefinition,
  textures: ProceduralTexturePack
): SleighRig {
  const root = new TransformNode('sleighRoot', scene);
  const bodyTilt = new TransformNode('sleighBodyTilt', scene);
  bodyTilt.parent = root;
  const shadowCasters: Mesh[] = [];
  const cast = (m: Mesh): Mesh => {
    shadowCasters.push(m);
    return m;
  };

  // --- PBR MATERIALS (Gleaming under our 360° Aurora/Moonlight IBL!) ---
  const bodyMat = makePbr(
    scene,
    'sleighBodyPbr',
    initialSkin.bodyRgb,
    0.22,
    0.24,
    [initialSkin.bodyRgb[0] * 0.1, initialSkin.bodyRgb[1] * 0.1, initialSkin.bodyRgb[2] * 0.1],
    true
  );

  // Baroque Gold Filigree Side Panel PBR Material!
  const filigreeMat = makePbr(scene, 'sleighFiligreePbr', [1, 1, 1], 0.34, 0.22, [0.16, 0.08, 0.04], true);
  filigreeMat.albedoTexture = textures.sleighFiligree;

  const trimMat = makePbr(
    scene,
    'sleighGoldPbr',
    initialSkin.trimRgb,
    0.95,
    0.18,
    [initialSkin.trimRgb[0] * 0.18, initialSkin.trimRgb[1] * 0.18, initialSkin.trimRgb[2] * 0.18]
  );
  const glowMat = makeEmissiveStd(scene, 'sleighGlowMat', initialSkin.glowRgb, 1);
  const seatMat = makePbr(scene, 'sleighVelvetPbr', [0.36, 0.16, 0.09], 0.06, 0.72, [0.03, 0.01, 0.005]);
  const leatherMat = makePbr(scene, 'sleighLeatherPbr', [0.22, 0.12, 0.08], 0.14, 0.62);
  const furWhiteMat = makePbr(scene, 'santaFurPbr', [0.96, 0.97, 0.99], 0.02, 0.9, [0.1, 0.11, 0.14]);

  // --- SCULPTED CURVED SLEIGH HULL ---
  const hullFloor = cast(
    MeshBuilder.CreateBox('sleighFloor', { width: 2.26, height: 0.34, depth: 3.9 }, scene)
  );
  hullFloor.position.set(0, 0.42, -0.05);
  hullFloor.material = bodyMat;
  hullFloor.parent = bodyTilt;

  const frontDash = cast(
    MeshBuilder.CreateCylinder('sleighDash', { diameter: 2.3, height: 1.05, tessellation: 22 }, scene)
  );
  frontDash.rotation.z = Math.PI / 2;
  frontDash.scaling = new Vector3(0.68, 1.0, 0.74);
  frontDash.position.set(0, 0.94, 1.72);
  frontDash.material = bodyMat;
  frontDash.parent = bodyTilt;

  const dashRim = MeshBuilder.CreateCylinder('sleighDashRim', { diameter: 0.24, height: 2.42, tessellation: 14 }, scene);
  dashRim.rotation.z = Math.PI / 2;
  dashRim.position.set(0, 1.5, 1.98);
  dashRim.material = trimMat;
  dashRim.parent = bodyTilt;

  // Rear ornate curved backrest wrapped in baroque gold filigree + rear gilded arch + corner trim posts!
  const backrest = cast(
    MeshBuilder.CreateBox('sleighBackPanel', { width: 2.34, height: 1.58, depth: 0.28 }, scene)
  );
  backrest.position.set(0, 1.32, -1.96);
  backrest.rotation.x = -0.16;
  backrest.material = filigreeMat;
  backrest.parent = bodyTilt;

  // Lower curved golden base trim skirt wrapping left/right/back of sleigh hull
  const lowerTrimCurve = Curve3.CreateCatmullRomSpline(
    [
      new Vector3(-1.18, 0.44, 1.85),
      new Vector3(-1.2, 0.42, -0.1),
      new Vector3(-1.18, 0.48, -1.92),
      new Vector3(0, 0.5, -2.04),
      new Vector3(1.18, 0.48, -1.92),
      new Vector3(1.2, 0.42, -0.1),
      new Vector3(1.18, 0.44, 1.85)
    ],
    20
  );
  const lowerGoldTrim = MeshBuilder.CreateTube(
    'sleighLowerGoldSkirt',
    { path: lowerTrimCurve.getPoints(), radius: 0.085, tessellation: 10 },
    scene
  );
  lowerGoldTrim.material = trimMat;
  lowerGoldTrim.parent = bodyTilt;

  // Sleek 8-point gilded sunburst medallion + crimson jewel crest mounted on the sleigh backrest!
  const crestHub = new TransformNode('sleighRearCrestHub', scene);
  crestHub.position.set(0, 1.36, -2.14);
  crestHub.rotation.x = -0.16;
  crestHub.parent = bodyTilt;

  for (let i = 0; i < 4; i++) {
    const ray = MeshBuilder.CreateBox(`sleighCrestRay_${i}`, { width: 0.1, height: 0.62, depth: 0.05 }, scene);
    ray.rotation.z = (i * Math.PI) / 4;
    ray.material = trimMat;
    ray.parent = crestHub;
  }
  const crestRing = MeshBuilder.CreateTorus('sleighCrestRing', { diameter: 0.34, thickness: 0.05, tessellation: 18 }, scene);
  crestRing.rotation.x = Math.PI / 2;
  crestRing.material = trimMat;
  crestRing.parent = crestHub;

  const crestGem = MeshBuilder.CreateSphere('sleighCrestGem', { diameter: 0.16, segments: 10 }, scene);
  crestGem.scaling.z = 0.5;
  crestGem.position.z = -0.03;
  crestGem.material = bodyMat;
  crestGem.parent = crestHub;

  const crestCurve = Curve3.CreateCatmullRomSpline(
    [
      new Vector3(-1.18, 0.52, -1.9),
      new Vector3(-1.18, 2.04, -1.84),
      new Vector3(-0.72, 2.28, -2.1),
      new Vector3(0, 2.38, -2.16),
      new Vector3(0.72, 2.28, -2.1),
      new Vector3(1.18, 2.04, -1.84),
      new Vector3(1.18, 0.52, -1.9)
    ],
    18
  );
  const backCrest = MeshBuilder.CreateTube(
    'sleighBackCrest',
    { path: crestCurve.getPoints(), radius: 0.105, tessellation: 12 },
    scene
  );
  backCrest.material = trimMat;
  backCrest.parent = bodyTilt;

  const cushion = MeshBuilder.CreateCapsule('sleighCushion', { radius: 0.34, height: 1.95, tessellation: 14 }, scene);
  cushion.rotation.z = Math.PI / 2;
  cushion.position.set(0, 0.85, 0.18);
  cushion.material = seatMat;
  cushion.parent = bodyTilt;

  const plushTrim = MeshBuilder.CreateCapsule('sleighPlushTrim', { radius: 0.15, height: 2.3, tessellation: 12 }, scene);
  plushTrim.rotation.z = Math.PI / 2;
  plushTrim.position.set(0, 1.56, 1.88);
  plushTrim.material = furWhiteMat;
  plushTrim.parent = bodyTilt;

  // --- ORNATE FILIGREE SIDE PANELS, CURVED GOLD RUNNERS & VICTORIAN LANTERNS ---
  for (const side of [-1, 1]) {
    const sidePanel = cast(
      MeshBuilder.CreateBox(`sleighSide_${side}`, { width: 0.18, height: 0.94, depth: 3.52 }, scene)
    );
    sidePanel.position.set(side * 1.13, 0.96, -0.05);
    sidePanel.rotation.z = side * -0.09;
    sidePanel.material = filigreeMat;
    sidePanel.parent = bodyTilt;

    // Graceful S-curve top gold rail
    const railCurve = Curve3.CreateCatmullRomSpline(
      [
        new Vector3(side * 1.18, 2.04, -1.82),
        new Vector3(side * 1.2, 1.48, -0.7),
        new Vector3(side * 1.2, 1.3, 0.45),
        new Vector3(side * 1.18, 1.56, 1.65),
        new Vector3(side * 1.13, 1.44, 2.18)
      ],
      14
    );
    const goldRail = MeshBuilder.CreateTube(
      `sleighGoldRail_${side}`,
      { path: railCurve.getPoints(), radius: 0.1, tessellation: 12 },
      scene
    );
    goldRail.material = trimMat;
    goldRail.parent = bodyTilt;

    // Swept ornate gilded sleigh runner curving gracefully into a tight front curl!
    const runnerCurve = Curve3.CreateCatmullRomSpline(
      [
        new Vector3(side * 1.08, -0.04, -2.35),
        new Vector3(side * 1.08, -0.2, -0.5),
        new Vector3(side * 1.08, -0.18, 1.48),
        new Vector3(side * 1.08, 0.22, 2.62),
        new Vector3(side * 1.08, 0.92, 2.9),
        new Vector3(side * 1.08, 1.14, 2.42),
        new Vector3(side * 1.08, 0.84, 2.28)
      ],
      20
    );
    const runnerTube = cast(
      MeshBuilder.CreateTube(
        `sleighRunner_${side}`,
        { path: runnerCurve.getPoints(), radius: 0.09, tessellation: 12 },
        scene
      )
    );
    runnerTube.material = trimMat;
    runnerTube.parent = bodyTilt;

    for (const zOff of [-1.35, 0.15, 1.45]) {
      const strutCurve = Curve3.CreateCatmullRomSpline(
        [
          new Vector3(side * 1.08, -0.15, zOff),
          new Vector3(side * 1.19, 0.15, zOff + 0.12),
          new Vector3(side * 1.06, 0.48, zOff)
        ],
        6
      );
      const strut = MeshBuilder.CreateTube(
        `sleighStrut_${side}_${zOff}`,
        { path: strutCurve.getPoints(), radius: 0.055, tessellation: 8 },
        scene
      );
      strut.material = trimMat;
      strut.parent = bodyTilt;
    }

    // Hanging Victorian Sleigh Lanterns
    const lHook = MeshBuilder.CreateTorus(`lHook_${side}`, { diameter: 0.28, thickness: 0.04, tessellation: 10 }, scene);
    lHook.position.set(side * 1.34, 1.56, 1.9);
    lHook.material = trimMat;
    lHook.parent = bodyTilt;

    const lCap = MeshBuilder.CreateCylinder(`lCap_${side}`, { diameterTop: 0.05, diameterBottom: 0.42, height: 0.22, tessellation: 6 }, scene);
    lCap.position.set(side * 1.4, 1.48, 1.95);
    lCap.material = leatherMat;
    lCap.parent = bodyTilt;

    const lGlass = MeshBuilder.CreateCylinder(`lGlass_${side}`, { diameterTop: 0.34, diameterBottom: 0.24, height: 0.38, tessellation: 6 }, scene);
    lGlass.position.set(side * 1.4, 1.2, 1.95);
    lGlass.material = glowMat;
    lGlass.parent = bodyTilt;
  }

  const sleighWarmLight = new PointLight('sleighLanternLight', new Vector3(0, 2.4, 2.2), scene);
  sleighWarmLight.diffuse = new Color3(1.0, 0.78, 0.36);
  sleighWarmLight.specular = new Color3(1.0, 0.88, 0.56);
  sleighWarmLight.intensity = 1.9;
  sleighWarmLight.range = 20;
  sleighWarmLight.parent = bodyTilt;

  // --- SLEIGH VARIANT DECORATIONS ---
  const parolGroup = new TransformNode('parolDecor', scene);
  parolGroup.parent = bodyTilt;
  const parolMat = makeEmissiveStd(scene, 'parolCrestMat', [1.0, 0.86, 0.28]);
  const parolRingMat = makeEmissiveStd(scene, 'parolRingMat', [1.0, 0.26, 0.34]);
  const parolSpinners: TransformNode[] = [];
  for (const cfg of [
    { pos: new Vector3(0, 1.72, 2.42), scale: 0.72 },
    { pos: new Vector3(-1.38, 1.15, -0.45), scale: 0.58 },
    { pos: new Vector3(1.38, 1.15, -0.45), scale: 0.58 }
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
    gear.position.set(side * 1.35, 0.72, -0.25);
    gear.material = glowMat;
    gear.parent = auroraGearGroup;
    auroraSpinners.push(gear);
  }

  const iceCrystalGroup = new TransformNode('iceCrystals', scene);
  iceCrystalGroup.parent = bodyTilt;
  for (const side of [-1, 1]) {
    const fin = MeshBuilder.CreateCylinder(`iceFin_${side}`, { diameterTop: 0, diameterBottom: 0.48, height: 1.45, tessellation: 5 }, scene);
    fin.position.set(side * 1.36, 1.15, -0.95);
    fin.rotation.x = -0.85;
    fin.rotation.z = side * -0.45;
    fin.material = glowMat;
    fin.parent = iceCrystalGroup;
  }

  // --- BOOST AFTERBURNER FLAMES ---
  const flameMat = makeEmissiveStd(scene, 'boostFlameMat', [0.3, 0.96, 1.0], 0.82);
  const boostFlames: Mesh[] = [];
  for (const side of [-0.75, 0.75]) {
    const flame = MeshBuilder.CreateCylinder(
      `boostFlame_${side}`,
      { diameterTop: 0.02, diameterBottom: 0.52, height: 2.9, tessellation: 12 },
      scene
    );
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(side, 0.36, -3.25);
    flame.material = flameMat;
    flame.parent = bodyTilt;
    flame.isVisible = false;
    boostFlames.push(flame);
  }

  // --- VOLUMETRIC DUAL-PLANE 3D GOLDEN STARDUST RIBBON TRAIL (og-image.jpg silky magic stream!) ---
  const TRAIL_SEGS = 28;
  const trailHistory: Vector3[] = [];
  for (let i = 0; i < TRAIL_SEGS; i++) {
    trailHistory.push(new Vector3(0, 15, -i * 1.4));
  }
  const ribbonMat = new StandardMaterial('stardustRibbonMat', scene);
  ribbonMat.emissiveTexture = textures.stardustRibbon;
  ribbonMat.opacityTexture = textures.stardustRibbon;
  ribbonMat.emissiveColor = new Color3(1.0, 0.88, 0.42);
  ribbonMat.diffuseColor = Color3.Black();
  ribbonMat.alpha = 0.72;
  ribbonMat.alphaMode = 1; // ALPHA_ADD — luminous gossamer stardust glow!
  ribbonMat.backFaceCulling = false;
  ribbonMat.disableLighting = true;

  const buildHorizPaths = (): [Vector3[], Vector3[]] => {
    const left: Vector3[] = [];
    const right: Vector3[] = [];
    for (let i = 0; i < TRAIL_SEGS; i++) {
      const p = trailHistory[i];
      const t = i / (TRAIL_SEGS - 1);
      const halfW = 0.4 + Math.sin(t * Math.PI) * 1.65 + t * 0.55;
      left.push(new Vector3(p.x - halfW, p.y - 0.12, p.z));
      right.push(new Vector3(p.x + halfW, p.y + 0.12, p.z));
    }
    return [left, right];
  };

  const buildVertPaths = (): [Vector3[], Vector3[]] => {
    const top: Vector3[] = [];
    const bot: Vector3[] = [];
    for (let i = 0; i < TRAIL_SEGS; i++) {
      const p = trailHistory[i];
      const t = i / (TRAIL_SEGS - 1);
      const halfH = 0.25 + Math.sin(t * Math.PI) * 0.95 + t * 0.3;
      top.push(new Vector3(p.x, p.y + halfH, p.z));
      bot.push(new Vector3(p.x, p.y - halfH, p.z));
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

  // --- ULTRA-FINE TWINKLING PIXIE-DUST SPARKLES (Replaces chunky yellow balls!) ---
  const trailSystems: ParticleSystem[] = [];
  for (const side of [-1.05, 1.05]) {
    const emitter = MeshBuilder.CreateBox(`trailEmitter_${side}`, { size: 0.1 }, scene);
    emitter.position.set(side, 0.05, -2.05);
    emitter.isVisible = false;
    emitter.parent = bodyTilt;

    const ps = new ParticleSystem(`runnerTrail_${side}`, 480, scene);
    ps.particleTexture = textures.softSparkle;
    ps.emitter = emitter;
    ps.blendMode = ParticleSystem.BLENDMODE_ADD;
    ps.minEmitBox = new Vector3(-0.35, -0.35, -1.6);
    ps.maxEmitBox = new Vector3(0.35, 0.45, 0.5);
    ps.color1 = new Color4(1.0, 0.94, 0.62, 0.92);
    ps.color2 = new Color4(initialSkin.glowRgb[0], initialSkin.glowRgb[1], initialSkin.glowRgb[2], 0.78);
    ps.colorDead = new Color4(1.0, 0.72, 0.2, 0);
    ps.minSize = 0.05;
    ps.maxSize = 0.22;
    ps.minLifeTime = 0.65;
    ps.maxLifeTime = 1.45;
    ps.emitRate = 165;
    ps.direction1 = new Vector3(-1.4, -0.65, -3.2);
    ps.direction2 = new Vector3(1.4, 0.85, -7.2);
    ps.start();
    trailSystems.push(ps);
  }

  // --- EXPANDING 3D FROST NOVA SHOCKWAVE RING ---
  const novaMat = makeEmissiveStd(scene, 'frostNovaMat', [0.35, 0.94, 1.0], 0.92);
  const frostNovaRing = MeshBuilder.CreateTorus('frostNovaRing', { diameter: 4.6, thickness: 0.32, tessellation: 32 }, scene);
  frostNovaRing.position.set(0, 1.1, 1.2);
  frostNovaRing.material = novaMat;
  frostNovaRing.parent = root;
  frostNovaRing.isVisible = false;
  let frostNovaTimer = 0;

  // --- SCULPTED EXPRESSIVE SANTA (WITH FLUTTERING SCARF!) ---
  const santaRoot = new TransformNode('santaRoot', scene);
  santaRoot.position.set(0, 1.02, 0.22);
  santaRoot.parent = bodyTilt;

  const santaCoatMat = makePbr(scene, 'santaCoatPbr', [0.86, 0.1, 0.16], 0.06, 0.68, [0.12, 0.01, 0.02]);
  const skinMat = makePbr(scene, 'santaSkinPbr', [0.96, 0.76, 0.64], 0.02, 0.58);
  const cheekMat = makePbr(scene, 'santaCheekPbr', [0.98, 0.54, 0.52], 0.02, 0.55);
  const goggleLensMat = makePbr(scene, 'santaGogglePbr', [0.22, 0.85, 1.0], 0.55, 0.1, [0.14, 0.55, 0.72], true);

  const torso = cast(
    MeshBuilder.CreateCylinder('santaTorso', { diameterTop: 0.94, diameterBottom: 1.34, height: 1.24, tessellation: 18 }, scene)
  );
  torso.position.y = 0.62;
  torso.material = santaCoatMat;
  torso.parent = santaRoot;

  const coatCollar = MeshBuilder.CreateTorus('santaCollar', { diameter: 0.92, thickness: 0.23, tessellation: 16 }, scene);
  coatCollar.position.y = 1.22;
  coatCollar.material = furWhiteMat;
  coatCollar.parent = santaRoot;

  const belt = MeshBuilder.CreateTorus('santaBelt', { diameter: 1.18, thickness: 0.18, tessellation: 16 }, scene);
  belt.position.y = 0.46;
  belt.material = leatherMat;
  belt.parent = santaRoot;

  const buckle = MeshBuilder.CreateBox('santaBuckle', { width: 0.34, height: 0.28, depth: 0.14 }, scene);
  buckle.position.set(0, 0.46, 0.62);
  buckle.material = trimMat;
  buckle.parent = santaRoot;

  const head = cast(MeshBuilder.CreateSphere('santaHead', { diameter: 0.76, segments: 16 }, scene));
  head.position.y = 1.54;
  head.material = skinMat;
  head.parent = santaRoot;

  const santaNose = MeshBuilder.CreateSphere('santaNose', { diameter: 0.16, segments: 8 }, scene);
  santaNose.position.set(0, 1.52, 0.36);
  santaNose.material = cheekMat;
  santaNose.parent = santaRoot;

  const beardMain = MeshBuilder.CreateSphere('santaBeardMain', { diameter: 0.74, segments: 14 }, scene);
  beardMain.scaling = new Vector3(1.04, 1.18, 0.74);
  beardMain.position.set(0, 1.24, 0.24);
  beardMain.material = furWhiteMat;
  beardMain.parent = santaRoot;

  const mustache = MeshBuilder.CreateCapsule('santaMustache', { radius: 0.11, height: 0.56, tessellation: 10 }, scene);
  mustache.rotation.z = Math.PI / 2;
  mustache.position.set(0, 1.42, 0.36);
  mustache.material = furWhiteMat;
  mustache.parent = santaRoot;

  for (const s of [-0.15, 0.15]) {
    const lens = MeshBuilder.CreateCylinder(`goggle_${s}`, { diameter: 0.24, height: 0.12, tessellation: 12 }, scene);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(s, 1.64, 0.34);
    lens.material = goggleLensMat;
    lens.parent = santaRoot;
  }

  const hatBrim = MeshBuilder.CreateTorus('santaHatBrim', { diameter: 0.74, thickness: 0.17, tessellation: 16 }, scene);
  hatBrim.position.y = 1.82;
  hatBrim.material = furWhiteMat;
  hatBrim.parent = santaRoot;

  const hatCurve = Curve3.CreateCatmullRomSpline(
    [
      new Vector3(0, 1.84, 0.0),
      new Vector3(0, 2.26, -0.14),
      new Vector3(0, 2.48, -0.52),
      new Vector3(0, 2.28, -0.82)
    ],
    10
  );
  const hatTube = MeshBuilder.CreateTube(
    'santaHatCurved',
    {
      path: hatCurve.getPoints(),
      radiusFunction: (i) => Math.max(0.06, 0.34 * (1 - i / 11)),
      tessellation: 12
    },
    scene
  );
  hatTube.material = santaCoatMat;
  hatTube.parent = santaRoot;

  const hatPom = MeshBuilder.CreateSphere('santaHatPom', { diameter: 0.26, segments: 10 }, scene);
  hatPom.position.set(0, 2.24, -0.86);
  hatPom.material = furWhiteMat;
  hatPom.parent = santaRoot;

  const scarfSegments: Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const seg = MeshBuilder.CreateBox(`santaScarf_${i}`, { width: 0.26 - i * 0.03, height: 0.06, depth: 0.42 }, scene);
    seg.position.set(-0.28, 1.24 - i * 0.04, -0.42 - i * 0.36);
    seg.material = i % 2 === 0 ? trimMat : santaCoatMat;
    seg.parent = santaRoot;
    scarfSegments.push(seg);
  }

  const leftArm = MeshBuilder.CreateCapsule('santaLeftArm', { radius: 0.15, height: 0.85, tessellation: 10 }, scene);
  leftArm.position.set(-0.56, 0.92, 0.32);
  leftArm.rotation.x = 1.12;
  leftArm.rotation.z = 0.25;
  leftArm.material = santaCoatMat;
  leftArm.parent = santaRoot;

  const santaArm = new TransformNode('santaThrowArm', scene);
  santaArm.position.set(0.58, 1.04, 0.08);
  santaArm.parent = santaRoot;
  const armMesh = MeshBuilder.CreateCapsule('santaArmMesh', { radius: 0.15, height: 0.84, tessellation: 10 }, scene);
  armMesh.position.set(0.14, -0.18, 0.26);
  armMesh.rotation.x = 1.1;
  armMesh.material = santaCoatMat;
  armMesh.parent = santaArm;

  const mitten = MeshBuilder.CreateSphere('santaMitten', { diameter: 0.28, segments: 8 }, scene);
  mitten.position.set(0.16, -0.32, 0.64);
  mitten.material = leatherMat;
  mitten.parent = santaArm;

  // --- REAR GIFT RACK (Ribbon-Wrapped Glossy Presents) ---
  const giftSlotMeshes: { root: TransformNode; mat: PBRMaterial }[] = [];
  for (let i = 0; i < 8; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2) % 2;
    const stack = Math.floor(i / 4);
    const gNode = new TransformNode(`rackGiftNode_${i}`, scene);
    gNode.position.set(col === 0 ? -0.42 : 0.42, 0.92 + stack * 0.56, -0.78 - row * 0.6);
    gNode.rotation.y = (i % 3 - 1) * 0.14;
    gNode.parent = bodyTilt;

    const mat = makePbr(scene, `rackGiftPbr_${i}`, [1, 0.3, 0.3], 0.14, 0.3, [0.2, 0.06, 0.06], true);
    const box = MeshBuilder.CreateBox(`rackGift_${i}`, { size: 0.54 }, scene);
    box.material = mat;
    box.parent = gNode;

    const r1 = MeshBuilder.CreateBox(`rackRibA_${i}`, { width: 0.57, height: 0.57, depth: 0.11 }, scene);
    r1.material = trimMat;
    r1.parent = gNode;
    const r2 = MeshBuilder.CreateBox(`rackRibB_${i}`, { width: 0.11, height: 0.57, depth: 0.57 }, scene);
    r2.material = trimMat;
    r2.parent = gNode;

    giftSlotMeshes.push({ root: gNode, mat });
  }

  // --- PAINTERLY FUR-TEXTURED ARTICULATED 3-REINDEER TEAM ---
  const deerCoatMat = makePbr(scene, 'deerCoatPbr', [1, 1, 1], 0.04, 0.72, [0.06, 0.035, 0.02]);
  deerCoatMat.albedoTexture = textures.reindeerFur;

  const deerBellyMat = makePbr(scene, 'deerBellyPbr', [0.92, 0.86, 0.76], 0.02, 0.82, [0.07, 0.055, 0.04]);
  const hoofMat = makePbr(scene, 'deerHoofPbr', [0.12, 0.1, 0.1], 0.35, 0.38);
  const antlerMat = makePbr(scene, 'antlerPbr', [0.78, 0.64, 0.42], 0.18, 0.52, [0.08, 0.06, 0.03]);
  const blanketMat = makePbr(scene, 'deerBlanketPbr', [0.86, 0.12, 0.18], 0.18, 0.48, [0.14, 0.02, 0.03]);
  const rudolphNoseMat = makeEmissiveStd(scene, 'rudolphNoseMat', [1.0, 0.12, 0.18]);
  const reinMat = makePbr(scene, 'reinGoldPbr', [1.0, 0.84, 0.38], 0.9, 0.2, [0.55, 0.42, 0.14]);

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
  }
  const deerTeam: DeerAnimParts[] = [];

  const deerSpecs = [
    { name: 'rudolph', pos: new Vector3(0, 0.86, 8.2), isRudolph: true, phase: 0 },
    { name: 'dasher', pos: new Vector3(-1.45, 0.66, 5.4), isRudolph: false, phase: 1.05 },
    { name: 'blitzen', pos: new Vector3(1.45, 0.66, 5.4), isRudolph: false, phase: 2.1 }
  ];

  let rudolphLight: PointLight | null = null;

  for (const spec of deerSpecs) {
    const dRoot = new TransformNode(spec.name, scene);
    dRoot.position = spec.pos.clone();
    dRoot.parent = root;

    const dTorso = cast(
      MeshBuilder.CreateCapsule(`${spec.name}_torso`, { radius: 0.38, height: 1.76, tessellation: 16 }, scene)
    );
    dTorso.rotation.x = Math.PI / 2;
    dTorso.material = deerCoatMat;
    dTorso.parent = dRoot;

    const ruff = MeshBuilder.CreateSphere(`${spec.name}_ruff`, { diameter: 0.84, segments: 12 }, scene);
    ruff.scaling = new Vector3(0.95, 1.06, 0.88);
    ruff.position.set(0, 0.05, 0.56);
    ruff.material = deerBellyMat;
    ruff.parent = dRoot;

    const blanket = MeshBuilder.CreateCylinder(`${spec.name}_blanket`, { diameter: 0.81, height: 0.78, tessellation: 16 }, scene);
    blanket.rotation.x = Math.PI / 2;
    blanket.position.set(0, 0.06, -0.05);
    blanket.material = blanketMat;
    blanket.parent = dRoot;

    const collar = MeshBuilder.CreateTorus(`${spec.name}_collar`, { diameter: 0.78, thickness: 0.1, tessellation: 16 }, scene);
    collar.position.set(0, 0.14, 0.62);
    collar.rotation.x = 0.55;
    collar.material = trimMat;
    collar.parent = dRoot;

    const tail = MeshBuilder.CreateSphere(`${spec.name}_tail`, { diameter: 0.32, segments: 8 }, scene);
    tail.position.set(0, 0.16, -0.92);
    tail.material = deerBellyMat;
    tail.parent = dRoot;

    const neckPivot = new TransformNode(`${spec.name}_neckPivot`, scene);
    neckPivot.position.set(0, 0.25, 0.68);
    neckPivot.parent = dRoot;

    const neck = MeshBuilder.CreateCapsule(`${spec.name}_neck`, { radius: 0.22, height: 0.92, tessellation: 14 }, scene);
    neck.position.set(0, 0.38, 0.18);
    neck.rotation.x = 0.42;
    neck.material = deerCoatMat;
    neck.parent = neckPivot;

    const headSkull = MeshBuilder.CreateSphere(`${spec.name}_head`, { diameter: 0.46, segments: 14 }, scene);
    headSkull.scaling = new Vector3(0.88, 0.92, 1.16);
    headSkull.position.set(0, 0.78, 0.44);
    headSkull.material = deerCoatMat;
    headSkull.parent = neckPivot;

    const snout = MeshBuilder.CreateCapsule(`${spec.name}_snout`, { radius: 0.15, height: 0.44, tessellation: 12 }, scene);
    snout.rotation.x = Math.PI / 2 + 0.18;
    snout.position.set(0, 0.68, 0.72);
    snout.material = deerBellyMat;
    snout.parent = neckPivot;

    for (const s of [-1, 1]) {
      const ear = MeshBuilder.CreateSphere(`${spec.name}_ear_${s}`, { diameter: 0.22, segments: 8 }, scene);
      ear.scaling = new Vector3(0.55, 1.35, 0.45);
      ear.position.set(s * 0.24, 0.96, 0.32);
      ear.rotation.z = s * -0.58;
      ear.material = deerCoatMat;
      ear.parent = neckPivot;

      const antCurve = Curve3.CreateCatmullRomSpline(
        [
          new Vector3(s * 0.14, 0.96, 0.38),
          new Vector3(s * 0.36, 1.34, 0.28),
          new Vector3(s * 0.58, 1.68, 0.44),
          new Vector3(s * 0.5, 1.96, 0.68)
        ],
        8
      );
      const antMain = MeshBuilder.CreateTube(
        `${spec.name}_antMain_${s}`,
        { path: antCurve.getPoints(), radius: 0.04, tessellation: 6 },
        scene
      );
      antMain.material = antlerMat;
      antMain.parent = neckPivot;

      const tine1 = MeshBuilder.CreateCylinder(`${spec.name}_tine1_${s}`, { diameterTop: 0.02, diameterBottom: 0.06, height: 0.42, tessellation: 6 }, scene);
      tine1.position.set(s * 0.42, 1.54, 0.56);
      tine1.rotation.x = 0.65;
      tine1.rotation.z = s * -0.22;
      tine1.material = antlerMat;
      tine1.parent = neckPivot;

      const tine2 = MeshBuilder.CreateCylinder(`${spec.name}_tine2_${s}`, { diameterTop: 0.02, diameterBottom: 0.055, height: 0.36, tessellation: 6 }, scene);
      tine2.position.set(s * 0.54, 1.76, 0.34);
      tine2.rotation.x = -0.35;
      tine2.rotation.z = s * -0.45;
      tine2.material = antlerMat;
      tine2.parent = neckPivot;
    }

    const nose = MeshBuilder.CreateSphere(`${spec.name}_nose`, { diameter: spec.isRudolph ? 0.28 : 0.14, segments: 10 }, scene);
    nose.position.set(0, 0.66, 0.96);
    nose.material = spec.isRudolph ? rudolphNoseMat : hoofMat;
    nose.parent = neckPivot;

    if (spec.isRudolph) {
      rudolphLight = new PointLight('rudolphNoseLight', new Vector3(0, 0.66, 1.25), scene);
      rudolphLight.diffuse = new Color3(1.0, 0.18, 0.22);
      rudolphLight.intensity = 1.6;
      rudolphLight.range = 12;
      rudolphLight.parent = neckPivot;
    }

    const legs: ArticulatedLeg[] = [];
    for (const isFront of [true, false]) {
      for (const s of [-1, 1]) {
        const hip = new TransformNode(`${spec.name}_hip_${isFront}_${s}`, scene);
        hip.position.set(s * 0.24, -0.18, isFront ? 0.52 : -0.56);
        hip.parent = dRoot;

        const upper = MeshBuilder.CreateCapsule(`${spec.name}_uLeg_${isFront}_${s}`, { radius: 0.09, height: 0.52, tessellation: 8 }, scene);
        upper.position.y = -0.22;
        upper.material = deerCoatMat;
        upper.parent = hip;

        const knee = new TransformNode(`${spec.name}_knee_${isFront}_${s}`, scene);
        knee.position.set(0, -0.44, 0);
        knee.parent = hip;

        const lower = MeshBuilder.CreateCapsule(`${spec.name}_lLeg_${isFront}_${s}`, { radius: 0.065, height: 0.48, tessellation: 8 }, scene);
        lower.position.y = -0.22;
        lower.material = deerCoatMat;
        lower.parent = knee;

        const hoof = MeshBuilder.CreateCylinder(`${spec.name}_hoof_${isFront}_${s}`, { diameter: 0.14, height: 0.12, tessellation: 8 }, scene);
        hoof.position.y = -0.46;
        hoof.material = hoofMat;
        hoof.parent = knee;

        legs.push({ hip, knee, isFront, side: s });
      }
    }

    const reinStart = new Vector3(spec.pos.x * 0.28, 1.52, 1.75);
    const reinEnd = new Vector3(spec.pos.x, spec.pos.y + 0.18, spec.pos.z + 0.55);
    const reinMid = Vector3.Lerp(reinStart, reinEnd, 0.5);
    reinMid.y -= 0.42;
    const reinCurve = Curve3.CreateCatmullRomSpline([reinStart, reinMid, reinEnd], 12);
    const reinMesh = MeshBuilder.CreateTube(
      `${spec.name}_curvedRein`,
      { path: reinCurve.getPoints(), radius: 0.032, tessellation: 6 },
      scene
    );
    reinMesh.material = reinMat;
    reinMesh.parent = root;

    deerTeam.push({ root: dRoot, neckPivot, legs, phaseOffset: spec.phase, baseY: spec.pos.y });
  }

  // --- SNOW SHIELD ENERGY DOME ---
  const shieldMat = makeEmissiveStd(scene, 'snowShieldMat', [0.35, 0.9, 1.0], 0.22);
  const shieldSphere = MeshBuilder.CreateSphere('snowShieldSphere', { diameter: 6.8, segments: 18 }, scene);
  shieldSphere.position.set(0, 1.2, 1.2);
  shieldSphere.material = shieldMat;
  shieldSphere.parent = root;
  shieldSphere.isVisible = false;

  let throwAnimTimer = 0;

  const setSkin = (skin: SleighDefinition): void => {
    bodyMat.albedoColor.set(skin.bodyRgb[0], skin.bodyRgb[1], skin.bodyRgb[2]);
    bodyMat.emissiveColor.set(skin.bodyRgb[0] * 0.1, skin.bodyRgb[1] * 0.1, skin.bodyRgb[2] * 0.1);
    // Classic & Parol keep rich crimson-gold filigree directly; other skins tint the filigree cleanly!
    if (skin.id === 'classic' || skin.id === 'parol_star') {
      filigreeMat.albedoColor.set(1, 1, 1);
    } else {
      filigreeMat.albedoColor.set(
        Math.min(1, skin.bodyRgb[0] + 0.55),
        Math.min(1, skin.bodyRgb[1] + 0.55),
        Math.min(1, skin.bodyRgb[2] + 0.55)
      );
    }
    trimMat.albedoColor.set(skin.trimRgb[0], skin.trimRgb[1], skin.trimRgb[2]);
    trimMat.emissiveColor.set(skin.trimRgb[0] * 0.2, skin.trimRgb[1] * 0.2, skin.trimRgb[2] * 0.2);
    glowMat.diffuseColor.set(skin.glowRgb[0], skin.glowRgb[1], skin.glowRgb[2]);
    glowMat.emissiveColor.set(skin.glowRgb[0], skin.glowRgb[1], skin.glowRgb[2]);
    flameMat.emissiveColor.set(skin.glowRgb[0], skin.glowRgb[1], skin.glowRgb[2]);
    sleighWarmLight.diffuse.set(skin.glowRgb[0], skin.glowRgb[1], skin.glowRgb[2]);
    ribbonMat.emissiveColor.set(
      Math.min(1, skin.glowRgb[0] * 0.5 + 0.5),
      Math.min(1, skin.glowRgb[1] * 0.5 + 0.42),
      Math.min(1, skin.glowRgb[2] * 0.5 + 0.22)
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
        const def = GIFTS[kind];
        slot.mat.albedoColor.set(def.rgb[0], def.rgb[1], def.rgb[2]);
        slot.mat.emissiveColor.set(def.rgb[0] * 0.35, def.rgb[1] * 0.35, def.rgb[2] * 0.35);
      }
    }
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
      const back = (TRAIL_SEGS - 1 - i) * 1.45;
      trailHistory[i].set(pos.x, pos.y + 0.2, pos.z - 2.2 - back);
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
      bankAngle: number;
      pitchAngle: number;
      boosting: boolean;
      shieldActive: boolean;
      krampusAlert: boolean;
      invulnFlash: boolean;
    }
  ): void => {
    bodyTilt.position.y = Math.sin(time * 3.1) * 0.16;
    bodyTilt.rotation.z = params.bankAngle;
    bodyTilt.rotation.x = params.pitchAngle;
    bodyTilt.setEnabled(!params.invulnFlash || Math.floor(time * 16) % 2 === 0);

    // Update sweeping dual-plane 3D Golden Stardust Ribbon Trail behind sleigh!
    trailSampleAccum += dt;
    const headPt = new Vector3(root.position.x, root.position.y + 0.25 + bodyTilt.position.y, root.position.z - 2.1);
    if (trailSampleAccum >= 0.04) {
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
    ribbonMat.alpha = params.boosting ? 0.94 : 0.72;

    santaRoot.rotation.z = params.bankAngle * 0.35;
    hatPom.position.y = 2.24 + Math.sin(time * (params.boosting ? 15 : 8)) * 0.08;
    hatPom.position.x = Math.sin(time * 6) * 0.07;

    const flutterSpeed = params.boosting ? 22 : 11;
    scarfSegments.forEach((seg, i) => {
      seg.rotation.y = Math.sin(time * flutterSpeed - i * 1.1) * (0.2 + i * 0.14);
      seg.rotation.x = Math.cos(time * flutterSpeed * 0.8 - i) * 0.16;
    });

    for (const ps of trailSystems) {
      ps.emitRate = params.boosting ? 320 : 165;
      ps.maxSize = params.boosting ? 0.34 : 0.22;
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
      santaArm.rotation.x = -Math.sin(t * Math.PI) * 1.65;
    } else {
      santaArm.rotation.x = Math.sin(time * 2.6) * 0.1;
    }

    const gallopRate = params.boosting ? 13.5 : 8.8;
    for (const deer of deerTeam) {
      const phase = time * gallopRate + deer.phaseOffset;
      const stride = Math.sin(phase);
      const strideCos = Math.cos(phase);

      deer.root.position.y = deer.baseY + stride * 0.28;
      deer.root.rotation.x = strideCos * 0.16;
      deer.root.rotation.z = params.bankAngle * 0.85;
      deer.neckPivot.rotation.x = -strideCos * 0.14;

      for (const leg of deer.legs) {
        const legPhase = leg.isFront ? phase + leg.side * 0.28 : phase + Math.PI + leg.side * 0.28;
        const swing = Math.sin(legPhase);
        leg.hip.rotation.x = swing * 0.88;
        leg.knee.rotation.x = leg.isFront
          ? Math.max(0, -swing) * 1.05
          : -Math.max(0, swing) * 0.85;
      }
    }

    const nosePulse = params.krampusAlert
      ? 0.65 + Math.abs(Math.sin(time * 15)) * 1.1
      : 0.95 + Math.sin(time * 4.5) * 0.25;
    rudolphNoseMat.emissiveColor.set(nosePulse * 1.35, 0.1 * nosePulse, 0.14 * nosePulse);
    if (rudolphLight) rudolphLight.intensity = 1.2 + nosePulse * 0.95;

    for (const sp of parolSpinners) sp.rotation.z += dt * 1.9;
    for (const gear of auroraSpinners) gear.rotation.x += dt * (params.boosting ? 8 : 2.8);

    for (const flame of boostFlames) {
      flame.isVisible = params.boosting;
      if (params.boosting) {
        const flicker = 0.85 + Math.sin(time * 44) * 0.28;
        flame.scaling.set(1, flicker, 1);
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
    stardustRibbonMesh.dispose();
    stardustVertRibbon.dispose();
    ribbonMat.dispose();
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
    triggerThrowAnim,
    triggerFrostNovaWave,
    resetTrail,
    updateAnimation,
    dispose
  };
}
