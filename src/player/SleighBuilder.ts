import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import '@babylonjs/core/Particles/particleSystemComponent';

import { GIFTS, type GiftKind } from '../data/gifts';
import type { SleighDefinition } from '../data/sleighs';

export interface SleighRig {
  root: TransformNode;
  bodyTilt: TransformNode;
  santaArm: TransformNode;
  shieldSphere: Mesh;
  boostFlames: Mesh[];
  rudolphNoseMat: StandardMaterial;
  setSkin: (skin: SleighDefinition) => void;
  setInventoryPreview: (gifts: GiftKind[]) => void;
  triggerThrowAnim: () => void;
  triggerFrostNovaWave: () => void;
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

function makeMat(
  scene: Scene,
  name: string,
  diffuse: [number, number, number],
  emissive: [number, number, number] = [0, 0, 0],
  alpha = 1
): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = new Color3(diffuse[0], diffuse[1], diffuse[2]);
  m.emissiveColor = new Color3(emissive[0], emissive[1], emissive[2]);
  m.specularColor = new Color3(0.25, 0.25, 0.28);
  m.alpha = alpha;
  return m;
}

function createSparkleTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('sleighSparkleTex', 64, scene, false);
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, 64, 64);
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,220,120,0.85)');
  grad.addColorStop(1, 'rgba(255,190,60,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  tex.hasAlpha = true;
  tex.update();
  return tex;
}

/**
 * Builds a stylized procedural low-poly Sleigh + Heroic Santa + 3-Reindeer Team (led by Rudolph),
 * complete with glittering magical runner trails and an expanding 3D Frost Nova shockwave ring!
 */
export function buildSleighRig(scene: Scene, initialSkin: SleighDefinition): SleighRig {
  const root = new TransformNode('sleighRoot', scene);
  const bodyTilt = new TransformNode('sleighBodyTilt', scene);
  bodyTilt.parent = root;

  const bodyMat = makeMat(scene, 'sleighBodyMat', initialSkin.bodyRgb, [
    initialSkin.bodyRgb[0] * 0.14,
    initialSkin.bodyRgb[1] * 0.14,
    initialSkin.bodyRgb[2] * 0.14
  ]);
  const trimMat = makeMat(scene, 'sleighTrimMat', initialSkin.trimRgb, [
    initialSkin.trimRgb[0] * 0.3,
    initialSkin.trimRgb[1] * 0.3,
    initialSkin.trimRgb[2] * 0.3
  ]);
  const glowMat = makeMat(scene, 'sleighGlowMat', initialSkin.glowRgb, initialSkin.glowRgb);
  const seatMat = makeMat(scene, 'sleighSeatMat', [0.1, 0.48, 0.24], [0.02, 0.1, 0.05]);
  const woodDarkMat = makeMat(scene, 'sleighDarkMat', [0.16, 0.12, 0.15]);

  // --- SLEIGH HULL ---
  const baseHull = MeshBuilder.CreateBox('sleighHull', { width: 2.3, height: 0.75, depth: 3.9 }, scene);
  baseHull.position.set(0, 0.55, 0);
  baseHull.material = bodyMat;
  baseHull.parent = bodyTilt;

  const prow = MeshBuilder.CreateCylinder('sleighProw', { diameter: 2.3, height: 1.0, tessellation: 12 }, scene);
  prow.rotation.z = Math.PI / 2;
  prow.scaling = new Vector3(0.75, 1, 0.75);
  prow.position.set(0, 0.85, 1.85);
  prow.material = bodyMat;
  prow.parent = bodyTilt;

  for (const side of [-1, 1]) {
    const wall = MeshBuilder.CreateBox(`sleighWall_${side}`, { width: 0.22, height: 0.82, depth: 3.6 }, scene);
    wall.position.set(side * 1.12, 1.05, -0.1);
    wall.material = bodyMat;
    wall.parent = bodyTilt;

    const rail = MeshBuilder.CreateBox(`sleighRail_${side}`, { width: 0.28, height: 0.18, depth: 3.75 }, scene);
    rail.position.set(side * 1.14, 1.48, -0.05);
    rail.material = trimMat;
    rail.parent = bodyTilt;

    const runner = MeshBuilder.CreateBox(`runner_${side}`, { width: 0.16, height: 0.16, depth: 4.8 }, scene);
    runner.position.set(side * 1.05, -0.12, 0.25);
    runner.material = trimMat;
    runner.parent = bodyTilt;

    const curl = MeshBuilder.CreateTorus(`runnerCurl_${side}`, { diameter: 0.85, thickness: 0.14, tessellation: 12 }, scene);
    curl.rotation.y = Math.PI / 2;
    curl.position.set(side * 1.05, 0.28, 2.55);
    curl.material = trimMat;
    curl.parent = bodyTilt;

    for (const zOff of [-1.2, 0.2, 1.4]) {
      const strut = MeshBuilder.CreateBox(`strut_${side}_${zOff}`, { width: 0.14, height: 0.55, depth: 0.14 }, scene);
      strut.position.set(side * 1.05, 0.16, zOff);
      strut.material = trimMat;
      strut.parent = bodyTilt;
    }

    const lantern = MeshBuilder.CreateSphere(`lantern_${side}`, { diameter: 0.36, segments: 8 }, scene);
    lantern.position.set(side * 1.24, 1.38, 1.82);
    lantern.material = glowMat;
    lantern.parent = bodyTilt;
  }

  const backrest = MeshBuilder.CreateBox('sleighBackrest', { width: 2.25, height: 1.45, depth: 0.32 }, scene);
  backrest.position.set(0, 1.35, -1.8);
  backrest.rotation.x = -0.18;
  backrest.material = bodyMat;
  backrest.parent = bodyTilt;

  const backrestTrim = MeshBuilder.CreateBox('sleighBackTrim', { width: 2.4, height: 0.22, depth: 0.4 }, scene);
  backrestTrim.position.set(0, 2.08, -1.94);
  backrestTrim.material = trimMat;
  backrestTrim.parent = bodyTilt;

  const cushion = MeshBuilder.CreateBox('sleighSeat', { width: 1.9, height: 0.4, depth: 1.25 }, scene);
  cushion.position.set(0, 0.98, 0.15);
  cushion.material = seatMat;
  cushion.parent = bodyTilt;

  // --- VARIANT DECORATIONS ---
  const parolGroup = new TransformNode('parolDecor', scene);
  parolGroup.parent = bodyTilt;
  const parolMat = makeMat(scene, 'parolCrestMat', [1, 0.82, 0.22], [1.0, 0.78, 0.18]);
  const parolRingMat = makeMat(scene, 'parolRingMat', [1, 0.3, 0.4], [0.95, 0.2, 0.3]);
  const parolSpinners: TransformNode[] = [];
  for (const cfg of [
    { pos: new Vector3(0, 1.6, 2.28), scale: 0.72 },
    { pos: new Vector3(-1.32, 1.15, -0.4), scale: 0.56 },
    { pos: new Vector3(1.32, 1.15, -0.4), scale: 0.56 }
  ]) {
    const spinner = new TransformNode('parolSpinner', scene);
    spinner.position = cfg.pos;
    spinner.scaling.setAll(cfg.scale);
    spinner.parent = parolGroup;
    const starA = MeshBuilder.CreatePolyhedron('parolStarA', { type: 1, size: 0.45 }, scene);
    starA.scaling = new Vector3(1, 1, 0.28);
    starA.material = parolMat;
    starA.parent = spinner;
    const starRing = MeshBuilder.CreateTorus('parolRing', { diameter: 1.05, thickness: 0.1, tessellation: 12 }, scene);
    starRing.rotation.x = Math.PI / 2;
    starRing.material = parolRingMat;
    starRing.parent = spinner;
    parolSpinners.push(spinner);
  }

  const auroraGearGroup = new TransformNode('auroraGears', scene);
  auroraGearGroup.parent = bodyTilt;
  const auroraSpinners: Mesh[] = [];
  for (const side of [-1, 1]) {
    const gear = MeshBuilder.CreateTorus(`auroraGear_${side}`, { diameter: 1.1, thickness: 0.16, tessellation: 10 }, scene);
    gear.rotation.z = Math.PI / 2;
    gear.position.set(side * 1.32, 0.68, -0.2);
    gear.material = glowMat;
    gear.parent = auroraGearGroup;
    auroraSpinners.push(gear);
  }

  const iceCrystalGroup = new TransformNode('iceCrystals', scene);
  iceCrystalGroup.parent = bodyTilt;
  for (const side of [-1, 1]) {
    const fin = MeshBuilder.CreateCylinder(`iceFin_${side}`, { diameterTop: 0, diameterBottom: 0.5, height: 1.35, tessellation: 5 }, scene);
    fin.position.set(side * 1.35, 1.1, -0.9);
    fin.rotation.x = -0.85;
    fin.rotation.z = side * -0.45;
    fin.material = glowMat;
    fin.parent = iceCrystalGroup;
  }

  // --- BOOST FLAMES ---
  const flameMat = makeMat(scene, 'boostFlameMat', [0.25, 0.95, 1.0], [0.25, 0.95, 1.0], 0.85);
  const boostFlames: Mesh[] = [];
  for (const side of [-0.72, 0.72]) {
    const flame = MeshBuilder.CreateCylinder(
      `boostFlame_${side}`,
      { diameterTop: 0.02, diameterBottom: 0.55, height: 2.6, tessellation: 10 },
      scene
    );
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(side, 0.45, -3.15);
    flame.material = flameMat;
    flame.parent = bodyTilt;
    flame.isVisible = false;
    boostFlames.push(flame);
  }

  // --- MAGICAL SPARKLE RUNNER TRAIL ---
  const trailEmitter = MeshBuilder.CreateBox('sleighTrailEmitter', { size: 0.2 }, scene);
  trailEmitter.position.set(0, 0.15, -2.3);
  trailEmitter.isVisible = false;
  trailEmitter.parent = bodyTilt;

  const sparkleTex = createSparkleTexture(scene);
  const trailSystem = new ParticleSystem('sleighMagicTrail', 280, scene);
  trailSystem.particleTexture = sparkleTex;
  trailSystem.emitter = trailEmitter;
  trailSystem.minEmitBox = new Vector3(-1.1, -0.25, -0.2);
  trailSystem.maxEmitBox = new Vector3(1.1, 0.25, 0.2);
  trailSystem.color1 = new Color4(initialSkin.glowRgb[0], initialSkin.glowRgb[1], initialSkin.glowRgb[2], 0.95);
  trailSystem.color2 = new Color4(1.0, 0.92, 0.55, 0.85);
  trailSystem.colorDead = new Color4(0.2, 0.6, 1.0, 0);
  trailSystem.minSize = 0.28;
  trailSystem.maxSize = 0.72;
  trailSystem.minLifeTime = 0.38;
  trailSystem.maxLifeTime = 0.78;
  trailSystem.emitRate = 75;
  trailSystem.direction1 = new Vector3(-0.9, -0.4, -5);
  trailSystem.direction2 = new Vector3(0.9, 0.6, -9);
  trailSystem.start();

  // --- EXPANDING 3D FROST NOVA SHOCKWAVE RING ---
  const novaMat = makeMat(scene, 'frostNovaMat', [0.35, 0.92, 1.0], [0.35, 0.94, 1.0], 0.9);
  novaMat.disableLighting = true;
  const frostNovaRing = MeshBuilder.CreateTorus('frostNovaRing', { diameter: 4.5, thickness: 0.35, tessellation: 28 }, scene);
  frostNovaRing.position.set(0, 1.0, 1.2);
  frostNovaRing.material = novaMat;
  frostNovaRing.parent = root;
  frostNovaRing.isVisible = false;
  let frostNovaTimer = 0;

  // --- HEROIC SANTA ---
  const santaRoot = new TransformNode('santaRoot', scene);
  santaRoot.position.set(0, 1.15, 0.25);
  santaRoot.parent = bodyTilt;

  const santaRedMat = makeMat(scene, 'santaRedMat', [0.88, 0.12, 0.18], [0.16, 0.02, 0.03]);
  const furWhiteMat = makeMat(scene, 'santaFurMat', [0.96, 0.96, 0.98], [0.14, 0.14, 0.16]);
  const skinMat = makeMat(scene, 'santaSkinMat', [0.96, 0.78, 0.66], [0.1, 0.07, 0.06]);
  const goggleMat = makeMat(scene, 'santaGoggleMat', [0.35, 0.88, 1.0], [0.25, 0.75, 0.95]);

  const torso = MeshBuilder.CreateCylinder('santaTorso', { diameterTop: 0.95, diameterBottom: 1.25, height: 1.25, tessellation: 10 }, scene);
  torso.position.y = 0.6;
  torso.material = santaRedMat;
  torso.parent = santaRoot;

  const belt = MeshBuilder.CreateCylinder('santaBelt', { diameter: 1.2, height: 0.2, tessellation: 10 }, scene);
  belt.position.y = 0.42;
  belt.material = woodDarkMat;
  belt.parent = santaRoot;

  const buckle = MeshBuilder.CreateBox('santaBuckle', { width: 0.34, height: 0.28, depth: 0.18 }, scene);
  buckle.position.set(0, 0.42, 0.58);
  buckle.material = trimMat;
  buckle.parent = santaRoot;

  const head = MeshBuilder.CreateSphere('santaHead', { diameter: 0.72, segments: 10 }, scene);
  head.position.y = 1.5;
  head.material = skinMat;
  head.parent = santaRoot;

  const beard = MeshBuilder.CreateCylinder('santaBeard', { diameterTop: 0.66, diameterBottom: 0.18, height: 0.62, tessellation: 8 }, scene);
  beard.position.set(0, 1.24, 0.24);
  beard.rotation.x = -0.22;
  beard.material = furWhiteMat;
  beard.parent = santaRoot;

  const goggles = MeshBuilder.CreateBox('santaGoggles', { width: 0.62, height: 0.22, depth: 0.24 }, scene);
  goggles.position.set(0, 1.56, 0.28);
  goggles.material = goggleMat;
  goggles.parent = santaRoot;

  const hatBrim = MeshBuilder.CreateTorus('santaHatBrim', { diameter: 0.72, thickness: 0.16, tessellation: 12 }, scene);
  hatBrim.position.y = 1.76;
  hatBrim.material = furWhiteMat;
  hatBrim.parent = santaRoot;

  const hatCone = MeshBuilder.CreateCylinder('santaHatCone', { diameterTop: 0.06, diameterBottom: 0.64, height: 0.85, tessellation: 10 }, scene);
  hatCone.position.set(0, 2.15, -0.18);
  hatCone.rotation.x = -0.45;
  hatCone.material = santaRedMat;
  hatCone.parent = santaRoot;

  const pom = MeshBuilder.CreateSphere('santaHatPom', { diameter: 0.24, segments: 8 }, scene);
  pom.position.set(0, 2.48, -0.44);
  pom.material = furWhiteMat;
  pom.parent = santaRoot;

  const santaArm = new TransformNode('santaThrowArm', scene);
  santaArm.position.set(0.58, 1.02, 0.1);
  santaArm.parent = santaRoot;
  const armMesh = MeshBuilder.CreateCylinder('santaArmMesh', { diameter: 0.28, height: 0.78, tessellation: 8 }, scene);
  armMesh.position.set(0.15, -0.2, 0.25);
  armMesh.rotation.x = 1.1;
  armMesh.material = santaRedMat;
  armMesh.parent = santaArm;

  // --- REAR GIFT RACK ---
  const giftSlotMeshes: { box: Mesh; mat: StandardMaterial }[] = [];
  for (let i = 0; i < 8; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2) % 2;
    const stack = Math.floor(i / 4);
    const mat = makeMat(scene, `rackGiftMat_${i}`, [1, 0.3, 0.3], [0.25, 0.08, 0.08]);
    const box = MeshBuilder.CreateBox(`rackGift_${i}`, { size: 0.56 }, scene);
    box.position.set(col === 0 ? -0.42 : 0.42, 1.05 + stack * 0.58, -0.78 - row * 0.62);
    box.material = mat;
    box.parent = bodyTilt;
    giftSlotMeshes.push({ box, mat });
  }

  // --- REINDEER TEAM ---
  const deerBrownMat = makeMat(scene, 'deerBrownMat', [0.56, 0.36, 0.22], [0.07, 0.04, 0.02]);
  const deerCreamMat = makeMat(scene, 'deerCreamMat', [0.9, 0.84, 0.74], [0.08, 0.07, 0.05]);
  const antlerMat = makeMat(scene, 'antlerMat', [0.76, 0.62, 0.38], [0.12, 0.1, 0.05]);
  const rudolphNoseMat = makeMat(scene, 'rudolphNoseMat', [1.0, 0.12, 0.16], [1.0, 0.12, 0.18]);
  const reinMat = makeMat(scene, 'reinMat', [1.0, 0.82, 0.32], [0.6, 0.46, 0.14]);

  interface DeerAnimParts {
    root: TransformNode;
    legs: Mesh[];
    phaseOffset: number;
  }
  const deerTeam: DeerAnimParts[] = [];

  const deerSpecs = [
    { name: 'rudolph', pos: new Vector3(0, 0.7, 7.6), isRudolph: true, phase: 0 },
    { name: 'dasher', pos: new Vector3(-1.35, 0.55, 5.1), isRudolph: false, phase: 1.1 },
    { name: 'blitzen', pos: new Vector3(1.35, 0.55, 5.1), isRudolph: false, phase: 2.2 }
  ];

  for (const spec of deerSpecs) {
    const dRoot = new TransformNode(spec.name, scene);
    dRoot.position = spec.pos;
    dRoot.parent = root;

    const dBody = MeshBuilder.CreateBox(`${spec.name}_body`, { width: 0.68, height: 0.68, depth: 1.65 }, scene);
    dBody.material = deerBrownMat;
    dBody.parent = dRoot;

    const dChest = MeshBuilder.CreateBox(`${spec.name}_chest`, { width: 0.74, height: 0.55, depth: 0.45 }, scene);
    dChest.position.set(0, 0.05, 0.58);
    dChest.material = trimMat;
    dChest.parent = dRoot;

    const dNeck = MeshBuilder.CreateCylinder(`${spec.name}_neck`, { diameterTop: 0.36, diameterBottom: 0.46, height: 0.85, tessellation: 8 }, scene);
    dNeck.position.set(0, 0.58, 0.72);
    dNeck.rotation.x = 0.36;
    dNeck.material = deerBrownMat;
    dNeck.parent = dRoot;

    const dHead = MeshBuilder.CreateBox(`${spec.name}_head`, { width: 0.42, height: 0.4, depth: 0.72 }, scene);
    dHead.position.set(0, 0.96, 1.02);
    dHead.material = deerCreamMat;
    dHead.parent = dRoot;

    for (const s of [-1, 1]) {
      const ant = MeshBuilder.CreateCylinder(`${spec.name}_ant_${s}`, { diameterTop: 0.05, diameterBottom: 0.1, height: 0.88, tessellation: 6 }, scene);
      ant.position.set(s * 0.28, 1.42, 0.86);
      ant.rotation.z = s * -0.42;
      ant.rotation.x = -0.2;
      ant.material = antlerMat;
      ant.parent = dRoot;
    }

    const nose = MeshBuilder.CreateSphere(`${spec.name}_nose`, { diameter: spec.isRudolph ? 0.34 : 0.16, segments: 8 }, scene);
    nose.position.set(0, 0.95, 1.42);
    nose.material = spec.isRudolph ? rudolphNoseMat : woodDarkMat;
    nose.parent = dRoot;

    const legs: Mesh[] = [];
    for (const lx of [-0.24, 0.24]) {
      for (const lz of [-0.55, 0.55]) {
        const leg = MeshBuilder.CreateBox(`${spec.name}_leg_${lx}_${lz}`, { width: 0.16, height: 0.82, depth: 0.18 }, scene);
        leg.position.set(lx, -0.58, lz);
        leg.material = deerBrownMat;
        leg.parent = dRoot;
        legs.push(leg);
      }
    }

    const reinLen = Vector3.Distance(spec.pos, new Vector3(0, 1.0, 2.0));
    const rein = MeshBuilder.CreateCylinder(`${spec.name}_rein`, { diameter: 0.055, height: reinLen, tessellation: 6 }, scene);
    rein.position = Vector3.Lerp(spec.pos, new Vector3(0, 1.0, 2.0), 0.5);
    rein.lookAt(spec.pos);
    rein.rotate(Vector3.Right(), Math.PI / 2);
    rein.material = reinMat;
    rein.parent = root;

    deerTeam.push({ root: dRoot, legs, phaseOffset: spec.phase });
  }

  // --- SNOW SHIELD SPHERE ---
  const shieldMat = makeMat(scene, 'snowShieldMat', [0.35, 0.88, 1.0], [0.25, 0.85, 1.0], 0.28);
  const shieldSphere = MeshBuilder.CreateSphere('snowShieldSphere', { diameter: 6.4, segments: 14 }, scene);
  shieldSphere.position.set(0, 1.2, 1.2);
  shieldSphere.material = shieldMat;
  shieldSphere.parent = root;
  shieldSphere.isVisible = false;

  let throwAnimTimer = 0;

  const setSkin = (skin: SleighDefinition): void => {
    bodyMat.diffuseColor.set(skin.bodyRgb[0], skin.bodyRgb[1], skin.bodyRgb[2]);
    bodyMat.emissiveColor.set(skin.bodyRgb[0] * 0.16, skin.bodyRgb[1] * 0.16, skin.bodyRgb[2] * 0.16);
    trimMat.diffuseColor.set(skin.trimRgb[0], skin.trimRgb[1], skin.trimRgb[2]);
    trimMat.emissiveColor.set(skin.trimRgb[0] * 0.34, skin.trimRgb[1] * 0.34, skin.trimRgb[2] * 0.34);
    glowMat.diffuseColor.set(skin.glowRgb[0], skin.glowRgb[1], skin.glowRgb[2]);
    glowMat.emissiveColor.set(skin.glowRgb[0], skin.glowRgb[1], skin.glowRgb[2]);
    flameMat.emissiveColor.set(skin.glowRgb[0], skin.glowRgb[1], skin.glowRgb[2]);
    trailSystem.color1 = new Color4(skin.glowRgb[0], skin.glowRgb[1], skin.glowRgb[2], 0.95);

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
        slot.box.isVisible = false;
      } else {
        slot.box.isVisible = true;
        const def = GIFTS[kind];
        slot.mat.diffuseColor.set(def.rgb[0], def.rgb[1], def.rgb[2]);
        slot.mat.emissiveColor.set(def.rgb[0] * 0.45, def.rgb[1] * 0.45, def.rgb[2] * 0.45);
      }
    }
  };

  const triggerThrowAnim = (): void => {
    throwAnimTimer = 0.28;
  };

  const triggerFrostNovaWave = (): void => {
    frostNovaTimer = 0.48;
    frostNovaRing.isVisible = true;
    frostNovaRing.scaling.setAll(1);
    novaMat.alpha = 0.95;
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
    bodyTilt.position.y = Math.sin(time * 3.4) * 0.16;
    bodyTilt.rotation.z = params.bankAngle;
    bodyTilt.rotation.x = params.pitchAngle;
    bodyTilt.setEnabled(!params.invulnFlash || Math.floor(time * 16) % 2 === 0);

    // Intensify golden/aurora runner sparkle trail while boosting!
    trailSystem.emitRate = params.boosting ? 220 : 75;
    trailSystem.maxSize = params.boosting ? 1.05 : 0.65;

    // Expanding Frost Nova Shockwave animation
    if (frostNovaTimer > 0) {
      frostNovaTimer = Math.max(0, frostNovaTimer - dt);
      const progress = 1 - frostNovaTimer / 0.48;
      const scale = 1 + progress * 12.5;
      frostNovaRing.scaling.set(scale, 1 + progress * 2.5, scale);
      novaMat.alpha = Math.max(0, 0.95 * (1 - progress));
      if (frostNovaTimer <= 0) {
        frostNovaRing.isVisible = false;
      }
    }

    if (throwAnimTimer > 0) {
      throwAnimTimer = Math.max(0, throwAnimTimer - dt);
      const t = 1 - throwAnimTimer / 0.28;
      santaArm.rotation.x = -Math.sin(t * Math.PI) * 1.45;
    } else {
      santaArm.rotation.x = Math.sin(time * 2.5) * 0.12;
    }

    const gallopRate = params.boosting ? 14 : 9.5;
    for (const deer of deerTeam) {
      const wave = Math.sin(time * gallopRate + deer.phaseOffset);
      deer.root.position.y = (deer.phaseOffset === 0 ? 0.72 : 0.56) + wave * 0.24;
      deer.root.rotation.x = Math.cos(time * gallopRate + deer.phaseOffset) * 0.14;
      deer.root.rotation.z = params.bankAngle * 0.75;
      deer.legs[0].rotation.x = wave * 0.75;
      deer.legs[1].rotation.x = -wave * 0.75;
      deer.legs[2].rotation.x = -wave * 0.75;
      deer.legs[3].rotation.x = wave * 0.75;
    }

    const nosePulse = params.krampusAlert
      ? 0.55 + Math.abs(Math.sin(time * 14)) * 0.85
      : 0.75 + Math.sin(time * 4) * 0.25;
    rudolphNoseMat.emissiveColor.set(nosePulse * 1.2, 0.1 * nosePulse, 0.14 * nosePulse);

    for (const sp of parolSpinners) sp.rotation.z += dt * 1.8;
    for (const gear of auroraSpinners) gear.rotation.x += dt * (params.boosting ? 7.5 : 2.6);

    for (const flame of boostFlames) {
      flame.isVisible = params.boosting;
      if (params.boosting) {
        const flicker = 0.85 + Math.sin(time * 42) * 0.25;
        flame.scaling.set(1, flicker, 1);
      }
    }

    shieldSphere.isVisible = params.shieldActive;
    if (params.shieldActive) {
      const s = 1 + Math.sin(time * 9) * 0.05;
      shieldSphere.scaling.setAll(s);
      shieldSphere.rotation.y += dt * 1.4;
    }
  };

  const dispose = (): void => {
    trailSystem.dispose();
    sparkleTex.dispose();
    root.dispose(false, true);
  };

  return {
    root,
    bodyTilt,
    santaArm,
    shieldSphere,
    boostFlames,
    rudolphNoseMat,
    setSkin,
    setInventoryPreview,
    triggerThrowAnim,
    triggerFrostNovaWave,
    updateAnimation,
    dispose
  };
}
