import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import '@babylonjs/core/Particles/particleSystemComponent';

import { GIFTS, REGULAR_GIFT_KINDS, type GiftKind } from '../data/gifts';
import type { WeatherMode } from '../data/missions';
import type { QualityLevel } from '../core/GameState';

export interface VillageHouseTarget {
  id: number;
  root: TransformNode;
  chimneyWorldPos: Vector3;
  requestedGift: GiftKind;
  isParolBonus: boolean;
  delivered: boolean;
  beaconMesh: Mesh;
  beaconMat: StandardMaterial;
  badgeMesh: Mesh;
  badgeMat: StandardMaterial;
  parolStar: TransformNode;
  windowMat: StandardMaterial;
}

const LANE_X = [-19, -8.5, 0, 8.5, 19];
const HOUSE_COUNT = 16;
const HOUSE_Z_SPACING = 29;

function createSnowflakeTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('snowParticleTex', 64, scene, false);
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, 64, 64);
  const grad = ctx.createRadialGradient(32, 32, 3, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(215,242,255,0.75)');
  grad.addColorStop(1, 'rgba(215,242,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  tex.hasAlpha = true;
  tex.update();
  return tex;
}

function createWindowTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('cottageWinTex', 128, scene, true);
  const ctx = tex.getContext();
  ctx.fillStyle = '#3b241c';
  ctx.fillRect(0, 0, 128, 128);
  // Warm golden lit window panes (Snowflake Village night glow!)
  const drawPane = (x: number, y: number, w: number, h: number) => {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#ffe899');
    g.addColorStop(1, '#ffaa2b');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#3b241c';
    ctx.lineWidth = 4;
    ctx.strokeRect(x, y, w, h);
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.moveTo(x, y + h / 2);
    ctx.lineTo(x + w, y + h / 2);
    ctx.stroke();
  };
  drawPane(16, 22, 36, 40);
  drawPane(76, 22, 36, 40);
  drawPane(46, 76, 36, 42);
  // Festive string lights across eaves
  const bulbColors = ['#ffbe3b', '#ff4757', '#38f2d4', '#ffd97d'];
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = bulbColors[i % bulbColors.length];
    ctx.beginPath();
    ctx.arc(8 + i * 16, 10, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  tex.update();
  return tex;
}

/**
 * Endless recyclable 3D Snowflake Village corridor with Aurora Borealis sky,
 * glowing cottages, color+shape chimney beacons, Golden Parol bonus houses,
 * ThinInstanced snow-dusted pines, and weather/snowfall dynamics.
 */
export class SnowflakeVillage {
  private readonly root: TransformNode;
  private readonly ground: Mesh;
  private readonly river: Mesh;
  private readonly horizonGroup: TransformNode;
  private readonly auroraRibbons: Mesh[] = [];
  private readonly houses: VillageHouseTarget[] = [];
  private readonly pineBlocks: TransformNode[] = [];
  private readonly snowSystem: ParticleSystem;
  private readonly snowEmitter: Mesh;
  private readonly snowTex: DynamicTexture;
  private nextHouseZ = 48;
  private houseIdSeq = 1;
  private parolChance = 0.16;

  private targetFogColor = new Color3(0.04, 0.08, 0.2);
  private targetFogDensity = 0.0046;

  constructor(private readonly scene: Scene) {
    this.root = new TransformNode('villageRoot', scene);
    this.snowTex = createSnowflakeTexture(scene);

    // Base night-sky fog
    scene.clearColor = new Color4(0.03, 0.06, 0.16, 1);
    scene.fogMode = 2; // FOGMODE_EXP2
    scene.fogColor = this.targetFogColor.clone();
    scene.fogDensity = this.targetFogDensity;

    // Endless snow valley floor
    const snowMat = new StandardMaterial('snowGroundMat', scene);
    snowMat.diffuseColor = new Color3(0.76, 0.87, 0.98);
    snowMat.emissiveColor = new Color3(0.09, 0.14, 0.26);
    snowMat.specularColor = new Color3(0.18, 0.24, 0.35);

    this.ground = MeshBuilder.CreateGround('snowGround', { width: 220, height: 620, subdivisions: 2 }, scene);
    this.ground.material = snowMat;
    this.ground.position.y = 0;
    this.ground.parent = this.root;

    // Glistening frozen river winding slightly off-center
    const iceMat = new StandardMaterial('frozenRiverMat', scene);
    iceMat.diffuseColor = new Color3(0.22, 0.56, 0.84);
    iceMat.emissiveColor = new Color3(0.08, 0.24, 0.42);
    iceMat.specularColor = new Color3(0.7, 0.9, 1.0);
    this.river = MeshBuilder.CreateGround('frozenRiver', { width: 7.5, height: 620, subdivisions: 1 }, scene);
    this.river.position.set(13.5, 0.06, 0);
    this.river.material = iceMat;
    this.river.parent = this.root;

    // Horizon backdrop (follows sleigh Z so mountains, moon, stars, and Aurora feel infinite!)
    this.horizonGroup = new TransformNode('horizonGroup', scene);
    this.horizonGroup.parent = this.root;
    this.buildSkyAndMountains();

    // Recyclable Cottages with Chimneys & Gift Beacons
    const windowTex = createWindowTexture(scene);
    for (let i = 0; i < HOUSE_COUNT; i++) {
      this.houses.push(this.createHouse(windowTex));
    }

    // Recyclable ThinInstanced Snow Pine Forest flanks
    this.buildPineFlanks();

    // Lush Snowfall Particle System
    this.snowEmitter = MeshBuilder.CreateBox('snowEmitter', { size: 0.2 }, scene);
    this.snowEmitter.isVisible = false;
    this.snowEmitter.parent = this.root;

    this.snowSystem = new ParticleSystem('snowParticles', 950, scene);
    this.snowSystem.particleTexture = this.snowTex;
    this.snowSystem.emitter = this.snowEmitter;
    this.snowSystem.minEmitBox = new Vector3(-42, 26, -10);
    this.snowSystem.maxEmitBox = new Vector3(42, 34, 85);
    this.snowSystem.color1 = new Color4(0.95, 0.98, 1, 0.85);
    this.snowSystem.color2 = new Color4(0.75, 0.92, 1, 0.65);
    this.snowSystem.minSize = 0.22;
    this.snowSystem.maxSize = 0.58;
    this.snowSystem.minLifeTime = 2.0;
    this.snowSystem.maxLifeTime = 3.6;
    this.snowSystem.emitRate = 240;
    this.snowSystem.gravity = new Vector3(0, -5.5, 0);
    this.snowSystem.direction1 = new Vector3(-2, -6, -4);
    this.snowSystem.direction2 = new Vector3(2, -9, 2);
    this.snowSystem.start();

    this.resetRoute(0.16);
  }

  private buildSkyAndMountains(): void {
    // Radiant Winter Moon
    const moonMat = new StandardMaterial('moonMat', this.scene);
    moonMat.emissiveColor = new Color3(0.96, 0.94, 0.84);
    moonMat.disableLighting = true;
    const moon = MeshBuilder.CreateSphere('winterMoon', { diameter: 26, segments: 14 }, this.scene);
    moon.position.set(-55, 86, 250);
    moon.material = moonMat;
    moon.parent = this.horizonGroup;

    // Starfield via ThinInstances
    const starMat = new StandardMaterial('starFieldMat', this.scene);
    starMat.emissiveColor = new Color3(0.92, 0.96, 1.0);
    starMat.disableLighting = true;
    const starProto = MeshBuilder.CreateBox('starProto', { size: 0.85 }, this.scene);
    starProto.material = starMat;
    starProto.parent = this.horizonGroup;

    const starCount = 130;
    const starMatrices = new Float32Array(starCount * 16);
    for (let i = 0; i < starCount; i++) {
      const x = (Math.random() - 0.5) * 380;
      const y = 42 + Math.random() * 95;
      const z = 140 + Math.random() * 140;
      const s = 0.4 + Math.random() * 1.1;
      const m = Matrix.Compose(new Vector3(s, s, s), Quaternion.Identity(), new Vector3(x, y, z));
      m.copyToArray(starMatrices, i * 16);
    }
    starProto.thinInstanceSetBuffer('matrix', starMatrices, 16, true);

    // Undulating Aurora Borealis Sky Curtains!
    const auroraColors: [number, number, number][] = [
      [0.14, 0.95, 0.78],
      [0.24, 0.68, 1.0],
      [0.64, 0.28, 0.96]
    ];
    auroraColors.forEach((rgb, idx) => {
      const mat = new StandardMaterial(`auroraMat_${idx}`, this.scene);
      mat.emissiveColor = new Color3(rgb[0], rgb[1], rgb[2]);
      mat.diffuseColor = Color3.Black();
      mat.alpha = 0.34 - idx * 0.05;
      mat.backFaceCulling = false;
      mat.disableLighting = true;

      const pathTop: Vector3[] = [];
      const pathBot: Vector3[] = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const x = -170 + t * 340;
        const z = 195 + idx * 24 + Math.sin(t * Math.PI * 2 + idx) * 26;
        const yBase = 58 + idx * 12 + Math.cos(t * Math.PI * 3 + idx) * 9;
        pathBot.push(new Vector3(x, yBase, z));
        pathTop.push(new Vector3(x, yBase + 26, z + 6));
      }
      const ribbon = MeshBuilder.CreateRibbon(`auroraRibbon_${idx}`, { pathArray: [pathBot, pathTop] }, this.scene);
      ribbon.material = mat;
      ribbon.parent = this.horizonGroup;
      this.auroraRibbons.push(ribbon);
    });

    // Distant Snow Mountains along horizon flanks
    const mtnMat = new StandardMaterial('mtnMat', this.scene);
    mtnMat.diffuseColor = new Color3(0.22, 0.32, 0.52);
    mtnMat.emissiveColor = new Color3(0.08, 0.14, 0.28);

    const mtnSpecs = [
      { x: -105, z: 215, h: 68, d: 95 },
      { x: -45, z: 245, h: 52, d: 88 },
      { x: 42, z: 242, h: 64, d: 92 },
      { x: 108, z: 210, h: 74, d: 102 },
      { x: -95, z: 120, h: 48, d: 72 },
      { x: 96, z: 130, h: 52, d: 76 }
    ];
    mtnSpecs.forEach((m, idx) => {
      const cone = MeshBuilder.CreateCylinder(
        `mountain_${idx}`,
        { diameterTop: 4, diameterBottom: m.d, height: m.h, tessellation: 6 },
        this.scene
      );
      cone.position.set(m.x, m.h / 2 - 2, m.z);
      cone.material = mtnMat;
      cone.parent = this.horizonGroup;
    });
  }

  private createHouse(windowTex: DynamicTexture): VillageHouseTarget {
    const id = this.houseIdSeq++;
    const hRoot = new TransformNode(`house_${id}`, this.scene);
    hRoot.parent = this.root;

    const wallMat = new StandardMaterial(`houseWallMat_${id}`, this.scene);
    wallMat.diffuseTexture = windowTex;
    wallMat.emissiveTexture = windowTex;
    wallMat.emissiveColor = new Color3(0.72, 0.58, 0.34);

    const roofSnowMat = new StandardMaterial(`houseRoofMat_${id}`, this.scene);
    roofSnowMat.diffuseColor = new Color3(0.92, 0.96, 1.0);
    roofSnowMat.emissiveColor = new Color3(0.14, 0.2, 0.34);

    const chimneyMat = new StandardMaterial(`chimneyMat_${id}`, this.scene);
    chimneyMat.diffuseColor = new Color3(0.52, 0.24, 0.22);
    chimneyMat.emissiveColor = new Color3(0.12, 0.05, 0.05);

    // Cottage base
    const base = MeshBuilder.CreateBox(`houseBase_${id}`, { width: 7.4, height: 5.2, depth: 6.8 }, this.scene);
    base.position.y = 2.6;
    base.material = wallMat;
    base.parent = hRoot;

    // Pitched snowy roof (4-sided pyramid prism)
    const roof = MeshBuilder.CreateCylinder(
      `houseRoof_${id}`,
      { diameterTop: 0.4, diameterBottom: 11.4, height: 4.4, tessellation: 4 },
      this.scene
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 7.25;
    roof.material = roofSnowMat;
    roof.parent = hRoot;

    // Brick Chimney on roof
    const chimney = MeshBuilder.CreateBox(`chimney_${id}`, { width: 1.85, height: 3.1, depth: 1.85 }, sceneOr(this.scene));
    chimney.position.set(1.6, 8.2, 0);
    chimney.material = chimneyMat;
    chimney.parent = hRoot;

    // Warm rim around chimney opening
    const rim = MeshBuilder.CreateBox(`chimneyRim_${id}`, { width: 2.25, height: 0.4, depth: 2.25 }, this.scene);
    rim.position.set(1.6, 9.75, 0);
    rim.material = roofSnowMat;
    rim.parent = hRoot;

    // Tall vertical target beacon rising into sky so players spot house requests 100m away!
    const beaconMat = new StandardMaterial(`beaconMat_${id}`, this.scene);
    beaconMat.emissiveColor = new Color3(1, 0.3, 0.3);
    beaconMat.diffuseColor = Color3.Black();
    beaconMat.alpha = 0.32;
    beaconMat.disableLighting = true;

    const beaconMesh = MeshBuilder.CreateCylinder(
      `beacon_${id}`,
      { diameterTop: 2.8, diameterBottom: 1.6, height: 18, tessellation: 10 },
      this.scene
    );
    beaconMesh.position.set(1.6, 18.6, 0);
    beaconMesh.material = beaconMat;
    beaconMesh.parent = hRoot;

    // Floating rotating 3D Gift Emblem above the chimney
    const badgeMat = new StandardMaterial(`badgeMat_${id}`, this.scene);
    badgeMat.emissiveColor = new Color3(1, 0.35, 0.35);
    const badgeMesh = MeshBuilder.CreateBox(`badge_${id}`, { size: 1.85 }, this.scene);
    badgeMesh.position.set(1.6, 13.4, 0);
    badgeMesh.material = badgeMat;
    badgeMesh.parent = hRoot;

    // Spinning Filipino Golden Parol Star Lantern (shown on Noche Buena 2x Bonus Houses!)
    const parolStar = new TransformNode(`houseParol_${id}`, this.scene);
    parolStar.position.set(-1.5, 11.2, 3.2);
    parolStar.parent = hRoot;

    const pStarMat = new StandardMaterial(`pStarMat_${id}`, this.scene);
    pStarMat.emissiveColor = new Color3(1.0, 0.82, 0.2);
    const pRingMat = new StandardMaterial(`pRingMat_${id}`, this.scene);
    pRingMat.emissiveColor = new Color3(1.0, 0.32, 0.38);

    const pCore = MeshBuilder.CreatePolyhedron(`pCore_${id}`, { type: 1, size: 1.15 }, this.scene);
    pCore.scaling = new Vector3(1, 1, 0.25);
    pCore.material = pStarMat;
    pCore.parent = parolStar;

    const pRing = MeshBuilder.CreateTorus(`pRing_${id}`, { diameter: 2.6, thickness: 0.2, tessellation: 14 }, this.scene);
    pRing.rotation.x = Math.PI / 2;
    pRing.material = pRingMat;
    pRing.parent = parolStar;

    parolStar.setEnabled(false);

    return {
      id,
      root: hRoot,
      chimneyWorldPos: new Vector3(1.6, 9.9, 0),
      requestedGift: 'red_star',
      isParolBonus: false,
      delivered: false,
      beaconMesh,
      beaconMat,
      badgeMesh,
      badgeMat,
      parolStar,
      windowMat: wallMat
    };
  }

  private buildPineFlanks(): void {
    const trunkMat = new StandardMaterial('pineTrunkMat', this.scene);
    trunkMat.diffuseColor = new Color3(0.32, 0.2, 0.14);

    const foliageMat = new StandardMaterial('pineFoliageMat', this.scene);
    foliageMat.diffuseColor = new Color3(0.11, 0.36, 0.28);
    foliageMat.emissiveColor = new Color3(0.03, 0.1, 0.09);

    const snowCapMat = new StandardMaterial('pineSnowMat', this.scene);
    snowCapMat.diffuseColor = new Color3(0.92, 0.96, 1.0);
    snowCapMat.emissiveColor = new Color3(0.15, 0.22, 0.36);

    // 4 recycling forest chunks along Z (each 120m long, using ThinInstances!)
    for (let b = 0; b < 4; b++) {
      const block = new TransformNode(`pineBlock_${b}`, this.scene);
      block.position.z = b * 120 - 40;
      block.parent = this.root;

      const protoTrunk = MeshBuilder.CreateCylinder(`trunkP_${b}`, { diameter: 0.7, height: 2.4, tessellation: 6 }, this.scene);
      protoTrunk.material = trunkMat;
      protoTrunk.parent = block;

      const protoCone = MeshBuilder.CreateCylinder(`coneP_${b}`, { diameterTop: 0.2, diameterBottom: 4.4, height: 7.4, tessellation: 7 }, this.scene);
      protoCone.material = foliageMat;
      protoCone.parent = block;

      const protoCap = MeshBuilder.CreateCylinder(`capP_${b}`, { diameterTop: 0.1, diameterBottom: 2.8, height: 3.2, tessellation: 7 }, this.scene);
      protoCap.material = snowCapMat;
      protoCap.parent = block;

      const treesPerBlock = 28;
      const trunkMats = new Float32Array(treesPerBlock * 16);
      const coneMats = new Float32Array(treesPerBlock * 16);
      const capMats = new Float32Array(treesPerBlock * 16);

      for (let i = 0; i < treesPerBlock; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const x = side * (29 + Math.random() * 34);
        const z = (i / treesPerBlock) * 120 + (Math.random() - 0.5) * 6;
        const sc = 0.85 + Math.random() * 0.75;

        Matrix.Scaling(sc, sc, sc).multiply(Matrix.Translation(x, 1.2 * sc, z)).copyToArray(trunkMats, i * 16);
        Matrix.Scaling(sc, sc, sc).multiply(Matrix.Translation(x, 5.2 * sc, z)).copyToArray(coneMats, i * 16);
        Matrix.Scaling(sc, sc, sc).multiply(Matrix.Translation(x, 7.6 * sc, z)).copyToArray(capMats, i * 16);
      }
      protoTrunk.thinInstanceSetBuffer('matrix', trunkMats, 16, true);
      protoCone.thinInstanceSetBuffer('matrix', coneMats, 16, true);
      protoCap.thinInstanceSetBuffer('matrix', capMats, 16, true);

      this.pineBlocks.push(block);
    }
  }

  private configureHouse(house: VillageHouseTarget, zPos: number, laneIdx: number): void {
    const x = LANE_X[laneIdx % LANE_X.length] + (Math.random() - 0.5) * 2.4;
    house.root.position.set(x, 0, zPos);
    house.root.rotation.y = x < 0 ? 0.14 : -0.14;
    house.delivered = false;

    // Assign gift request (and occasional Golden Parol Noche Buena bonus house!)
    const isParol = Math.random() < this.parolChance;
    house.isParolBonus = isParol;
    const baseGift = REGULAR_GIFT_KINDS[Math.floor(Math.random() * REGULAR_GIFT_KINDS.length)];
    house.requestedGift = isParol ? 'golden_parol' : baseGift;

    const def = GIFTS[house.requestedGift];
    house.beaconMat.emissiveColor.set(def.rgb[0], def.rgb[1], def.rgb[2]);
    house.beaconMat.alpha = isParol ? 0.44 : 0.3;
    house.beaconMesh.isVisible = true;

    house.badgeMat.diffuseColor.set(def.rgb[0], def.rgb[1], def.rgb[2]);
    house.badgeMat.emissiveColor.set(def.rgb[0] * 0.9, def.rgb[1] * 0.9, def.rgb[2] * 0.9);
    house.badgeMesh.isVisible = true;
    house.badgeMesh.scaling.setAll(isParol ? 1.25 : 1.0);

    house.parolStar.setEnabled(isParol);
    house.windowMat.emissiveColor.set(0.72, 0.58, 0.34);

    // Compute accurate chimney world position
    const cos = Math.cos(house.root.rotation.y);
    const sin = Math.sin(house.root.rotation.y);
    const localX = 1.6;
    const localZ = 0;
    house.chimneyWorldPos.set(
      x + localX * cos + localZ * sin,
      9.9,
      zPos - localX * sin + localZ * cos
    );
  }

  resetRoute(parolChance: number): void {
    this.parolChance = parolChance;
    this.nextHouseZ = 48;
    let prevLane = 2;
    for (let i = 0; i < this.houses.length; i++) {
      let lane = Math.floor(Math.random() * LANE_X.length);
      if (lane === prevLane) lane = (lane + 2) % LANE_X.length;
      prevLane = lane;
      this.configureHouse(this.houses[i], this.nextHouseZ, lane);
      this.nextHouseZ += HOUSE_Z_SPACING;
    }
    this.ground.position.z = 120;
    this.river.position.z = 120;
    this.horizonGroup.position.z = 0;
    for (let b = 0; b < this.pineBlocks.length; b++) {
      this.pineBlocks[b].position.z = b * 120 - 40;
    }
  }

  markHouseDelivered(house: VillageHouseTarget): void {
    house.delivered = true;
    house.beaconMesh.isVisible = false;
    house.badgeMesh.isVisible = false;
    house.windowMat.emissiveColor.set(1.0, 0.88, 0.45);
  }

  getActiveHouses(): readonly VillageHouseTarget[] {
    return this.houses;
  }

  setWeatherVisuals(weather: WeatherMode, windX: number, krampusIntensity: number): void {
    if (krampusIntensity > 0.15) {
      // Shift sky smoothly toward supernatural purple-crimson!
      const k = Math.min(1, krampusIntensity);
      this.targetFogColor.set(0.04 + k * 0.16, 0.08 * (1 - k * 0.7), 0.2 + k * 0.06);
      this.targetFogDensity = 0.0048 + k * 0.0028;
    } else if (weather === 'blizzard') {
      this.targetFogColor.set(0.11, 0.19, 0.34);
      this.targetFogDensity = 0.0072;
    } else if (weather === 'krampus_storm') {
      this.targetFogColor.set(0.12, 0.06, 0.22);
      this.targetFogDensity = 0.0062;
    } else {
      this.targetFogColor.set(0.035, 0.075, 0.19);
      this.targetFogDensity = 0.0044;
    }

    const blizzardFactor = weather === 'blizzard' ? 2.1 : 1.0;
    this.snowSystem.emitRate = Math.floor(220 * blizzardFactor);
    this.snowSystem.gravity.set(windX * 1.45, -6.0 * blizzardFactor, -4);
  }

  setQuality(quality: QualityLevel): void {
    if (quality === 'low') {
      this.snowSystem.emitRate = 95;
    } else if (quality === 'medium') {
      this.snowSystem.emitRate = 220;
    } else {
      this.snowSystem.emitRate = 380;
    }
  }

  update(dt: number, time: number, sleighZ: number, beaconBoostMult: number): void {
    // Keep ground, river, horizon, snow emitter tracking sleighZ seamlessly
    this.ground.position.z = sleighZ + 120;
    this.river.position.z = sleighZ + 120;
    this.horizonGroup.position.z = sleighZ;
    this.snowEmitter.position.set(0, 0, sleighZ + 12);

    // Smooth atmospheric fog & clearColor transition
    Color3.LerpToRef(this.scene.fogColor, this.targetFogColor, Math.min(1, dt * 2.5), this.scene.fogColor);
    this.scene.fogDensity += (this.targetFogDensity - this.scene.fogDensity) * Math.min(1, dt * 2.5);
    this.scene.clearColor.set(this.scene.fogColor.r * 0.85, this.scene.fogColor.g * 0.85, this.scene.fogColor.b * 0.92, 1);

    // Undulate Aurora Borealis curtains
    this.auroraRibbons.forEach((ribbon, idx) => {
      ribbon.position.y = Math.sin(time * (0.55 + idx * 0.18) + idx) * 3.8;
      ribbon.position.x = Math.cos(time * (0.3 + idx * 0.12)) * 12;
    });

    // Recycle pine forest blocks ahead
    for (const block of this.pineBlocks) {
      if (block.position.z < sleighZ - 140) {
        block.position.z += 4 * 120;
      }
    }

    // Recycle passed cottages & animate floating chimney badges + Parol stars
    for (const house of this.houses) {
      if (house.root.position.z < sleighZ - 34) {
        const lane = Math.floor(Math.random() * LANE_X.length);
        this.configureHouse(house, this.nextHouseZ, lane);
        this.nextHouseZ += HOUSE_Z_SPACING;
      } else {
        if (!house.delivered) {
          house.badgeMesh.rotation.y += dt * 1.9;
          house.badgeMesh.position.y = 13.4 + Math.sin(time * 3.2 + house.id) * 0.55;
          house.beaconMesh.scaling.x = beaconBoostMult;
          house.beaconMesh.scaling.z = beaconBoostMult;
        }
        if (house.isParolBonus) {
          house.parolStar.rotation.z += dt * 2.4;
        }
      }
    }
  }

  dispose(): void {
    this.snowSystem.dispose();
    this.snowTex.dispose();
    this.root.dispose(false, true);
  }
}

function sceneOr(scene: Scene): Scene {
  return scene;
}
