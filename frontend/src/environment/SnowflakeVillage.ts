import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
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
import type { ProceduralTexturePack } from '../graphics/ProceduralTextures';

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
  parolTassels: Mesh[];
  windowMat: StandardMaterial;
  smokePuffs: Mesh[];
  smokePhases: number[];
}

const LANE_X = [-19, -8.5, 0, 8.5, 19];
const HOUSE_COUNT = 16;
const HOUSE_Z_SPACING = 29;

/**
 * High-craft 3D Alpine Snowflake Village with starfield sky dome, cratered moon + halo,
 * silky dancing Aurora Borealis curtains, bumped rolling snow terrain, jagged multi-ridge
 * alpine mountains, 3-tier snow pines, gabled cottages, soft-fade chimney light beams,
 * and radiant 5-point Filipino Golden Parol bonus lanterns.
 */
export class SnowflakeVillage {
  private readonly root: TransformNode;
  private readonly groundChunks: Mesh[] = [];
  private readonly river: Mesh;
  private readonly horizonGroup: TransformNode;
  private readonly auroraRibbons: Mesh[] = [];
  private readonly houses: VillageHouseTarget[] = [];
  private readonly pineBlocks: TransformNode[] = [];
  private readonly plazaTrees: { root: TransformNode; star: Mesh }[] = [];
  private readonly streetLamps: TransformNode[] = [];
  private readonly smokeMat: StandardMaterial;
  private readonly snowSystem: ParticleSystem;
  private readonly snowEmitter: Mesh;
  readonly shadowReceivers: Mesh[] = [];

  private nextHouseZ = 48;
  private houseIdSeq = 1;
  private parolChance = 0.16;
  private currentWindX = 0;

  private targetFogColor = new Color3(0.055, 0.095, 0.21);
  private targetFogDensity = 0.0042;

  constructor(
    private readonly scene: Scene,
    private readonly textures: ProceduralTexturePack
  ) {
    this.root = new TransformNode('villageRoot', scene);

    scene.clearColor = new Color4(0.03, 0.06, 0.15, 1);
    scene.fogMode = 2; // FOGMODE_EXP2
    scene.fogColor = this.targetFogColor.clone();
    scene.fogDensity = this.targetFogDensity;

    // Soft textured chimney smoke
    this.smokeMat = new StandardMaterial('chimneySmokeMat', scene);
    this.smokeMat.diffuseTexture = textures.softSmoke;
    this.smokeMat.opacityTexture = textures.softSmoke;
    this.smokeMat.emissiveColor = new Color3(0.45, 0.54, 0.68);
    this.smokeMat.alpha = 0.52;
    this.smokeMat.disableLighting = true;

    // --- SCULPTED ROLLING SNOW VALLEY TERRAIN (2 recycling chunks of 320m) ---
    const snowMat = new StandardMaterial('snowValleyMat', scene);
    snowMat.diffuseTexture = textures.snowDiffuse;
    snowMat.bumpTexture = textures.snowBump;
    snowMat.bumpTexture.level = 0.65;
    snowMat.diffuseColor = new Color3(0.76, 0.84, 0.96);
    snowMat.emissiveColor = new Color3(0.04, 0.075, 0.15); // Restrained so twilight shadows pop!
    snowMat.specularColor = new Color3(0.42, 0.56, 0.78);
    snowMat.specularPower = 48;

    for (let c = 0; c < 2; c++) {
      const chunk = this.createSculptedSnowChunk(`snowChunk_${c}`, snowMat);
      chunk.position.z = c * 320;
      chunk.receiveShadows = true;
      chunk.parent = this.root;
      this.groundChunks.push(chunk);
      this.shadowReceivers.push(chunk);
    }

    // Crystalline Frozen River reflecting moonlight & aurora
    const iceMat = new PBRMaterial('frozenRiverPbr', scene);
    iceMat.albedoTexture = textures.iceDiffuse;
    iceMat.metallic = 0.35;
    iceMat.roughness = 0.14;
    iceMat.emissiveColor = new Color3(0.05, 0.16, 0.3);
    iceMat.clearCoat.isEnabled = true;
    iceMat.clearCoat.intensity = 0.9;
    this.river = MeshBuilder.CreateGround('frozenRiver', { width: 7.2, height: 640, subdivisions: 1 }, scene);
    this.river.position.set(13.8, 0.08, 120);
    this.river.material = iceMat;
    this.river.receiveShadows = true;
    this.river.parent = this.root;

    // Horizon backdrop (Sky dome, cratered moon + halo, silky aurora, jagged alpine mountain range)
    this.horizonGroup = new TransformNode('horizonGroup', scene);
    this.horizonGroup.parent = this.root;
    this.buildSkyAndAlpineRange();

    // Detailed Gabled Alpine Cottages
    for (let i = 0; i < HOUSE_COUNT; i++) {
      this.houses.push(this.createAlpineCottage());
    }

    // Grand Illuminated Plaza Christmas Trees & Curved Victorian Street Lamps
    this.buildVillageLandmarks();

    // 3-Tier Lush Snow-Laden Pine Forest Flanks (ThinInstanced)
    this.buildMultiTierPineFlanks();

    // Crisp Multi-Layered Atmospheric Snowfall (smaller, softer feathery flakes!)
    this.snowEmitter = MeshBuilder.CreateBox('snowEmitter', { size: 0.2 }, scene);
    this.snowEmitter.isVisible = false;
    this.snowEmitter.parent = this.root;

    this.snowSystem = new ParticleSystem('snowParticles', 1100, scene);
    this.snowSystem.particleTexture = textures.softSnow;
    this.snowSystem.emitter = this.snowEmitter;
    this.snowSystem.minEmitBox = new Vector3(-42, 24, -8);
    this.snowSystem.maxEmitBox = new Vector3(42, 34, 88);
    this.snowSystem.color1 = new Color4(0.95, 0.98, 1, 0.82);
    this.snowSystem.color2 = new Color4(0.76, 0.9, 1, 0.52);
    this.snowSystem.colorDead = new Color4(0.7, 0.85, 1, 0);
    this.snowSystem.minSize = 0.1;
    this.snowSystem.maxSize = 0.32;
    this.snowSystem.minLifeTime = 2.2;
    this.snowSystem.maxLifeTime = 4.2;
    this.snowSystem.emitRate = 260;
    this.snowSystem.gravity = new Vector3(0, -4.8, 0);
    this.snowSystem.direction1 = new Vector3(-1.8, -5.2, -3.5);
    this.snowSystem.direction2 = new Vector3(1.8, -7.8, 2.0);
    this.snowSystem.start();

    this.resetRoute(0.16);
  }

  /**
   * Sculpted snow ground mesh with flat playable village valley and rolling snow ridges on the flanks.
   */
  private createSculptedSnowChunk(name: string, mat: StandardMaterial): Mesh {
    const mesh = MeshBuilder.CreateGround(name, { width: 240, height: 320, subdivisions: 36, updatable: true }, this.scene);
    const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
    if (positions) {
      for (let i = 0; i < positions.length; i += 3) {
        const x = positions[i];
        const z = positions[i + 2];
        const absX = Math.abs(x);
        // Keep central village corridor (-26..26) gently sloped near y=0 so cottages sit cleanly
        let y = 0;
        if (absX > 26) {
          const flank = (absX - 26) / 94;
          const ridge = Math.sin(z * 0.039) * 3.8 + Math.cos(x * 0.08 + z * 0.02) * 2.4;
          y = flank * flank * 26 + flank * (3.5 + ridge);
        } else {
          // Subtle soft snow undulations in the valley floor
          y = Math.sin(x * 0.16) * Math.cos(z * 0.06) * 0.22;
        }
        positions[i + 1] = y;
      }
      mesh.updateVerticesData(VertexBuffer.PositionKind, positions);
      mesh.createNormals(true);
    }
    mesh.material = mat;
    return mesh;
  }

  private buildSkyAndAlpineRange(): void {
    // Panoramic Midnight Starfield Sky Dome
    const skyMat = new StandardMaterial('skyDomeMat', this.scene);
    skyMat.emissiveTexture = this.textures.skyDome;
    skyMat.diffuseColor = Color3.Black();
    skyMat.backFaceCulling = false;
    skyMat.disableLighting = true;
    skyMat.fogEnabled = false;
    const skyDome = MeshBuilder.CreateSphere('nightSkyDome', { diameter: 760, segments: 24 }, this.scene);
    skyDome.material = skyMat;
    skyDome.parent = this.horizonGroup;

    // Cratered Realistic Full Moon + Soft Atmospheric Halo Disc!
    const moonMat = new StandardMaterial('craterMoonMat', this.scene);
    moonMat.emissiveTexture = this.textures.moon;
    moonMat.diffuseColor = Color3.Black();
    moonMat.disableLighting = true;
    moonMat.fogEnabled = false;
    const moon = MeshBuilder.CreateSphere('winterMoon', { diameter: 28, segments: 24 }, this.scene);
    moon.position.set(-56, 86, 265);
    moon.material = moonMat;
    moon.parent = this.horizonGroup;

    const haloMat = new StandardMaterial('moonHaloMat', this.scene);
    haloMat.emissiveTexture = this.textures.moonHalo;
    haloMat.opacityTexture = this.textures.moonHalo;
    haloMat.diffuseColor = Color3.Black();
    haloMat.disableLighting = true;
    haloMat.fogEnabled = false;
    haloMat.alpha = 0.85;
    const haloDisc = MeshBuilder.CreateDisc('moonHaloDisc', { radius: 34, tessellation: 24 }, this.scene);
    haloDisc.position.set(-56, 86, 268);
    haloDisc.material = haloMat;
    haloDisc.parent = this.horizonGroup;

    // Silky Translucent Vertical-Ray Aurora Borealis Curtains (ZERO hard tape edges!)
    const auroraTints: [number, number, number][] = [
      [0.35, 1.0, 0.86],
      [0.42, 0.78, 1.0],
      [0.74, 0.42, 1.0]
    ];
    auroraTints.forEach((rgb, idx) => {
      const mat = new StandardMaterial(`auroraCurtainMat_${idx}`, this.scene);
      mat.emissiveTexture = this.textures.auroraCurtain;
      mat.opacityTexture = this.textures.auroraCurtain;
      mat.emissiveColor = new Color3(rgb[0], rgb[1], rgb[2]);
      mat.diffuseColor = Color3.Black();
      mat.alpha = 0.72 - idx * 0.12;
      mat.backFaceCulling = false;
      mat.disableLighting = true;
      mat.fogEnabled = false;

      const pathTop: Vector3[] = [];
      const pathBot: Vector3[] = [];
      for (let i = 0; i <= 28; i++) {
        const t = i / 28;
        const x = -210 + t * 420;
        const z = 190 + idx * 28 + Math.sin(t * Math.PI * 2.4 + idx * 1.3) * 32;
        const yBase = 56 + idx * 11 + Math.cos(t * Math.PI * 3.1 + idx) * 10;
        pathBot.push(new Vector3(x, yBase, z));
        pathTop.push(new Vector3(x, yBase + 46, z + 10));
      }
      const ribbon = MeshBuilder.CreateRibbon(`auroraRibbon_${idx}`, { pathArray: [pathBot, pathTop] }, this.scene);
      ribbon.material = mat;
      ribbon.parent = this.horizonGroup;
      this.auroraRibbons.push(ribbon);
    });

    // Jagged Multi-Ridge Snowy Alpine Mountain Range (replaces harsh 6-sided pyramids!)
    const mtnMat = new StandardMaterial('alpineRidgeMat', this.scene);
    mtnMat.diffuseTexture = this.textures.mountainRock;
    mtnMat.emissiveColor = new Color3(0.06, 0.1, 0.22);
    mtnMat.specularColor = new Color3(0.18, 0.26, 0.42);
    mtnMat.backFaceCulling = false;

    const buildMountainRange = (name: string, zCenter: number, baseScale: number, seedOffset: number) => {
      const segs = 44;
      const basePath: Vector3[] = [];
      const midPath: Vector3[] = [];
      const peakPath: Vector3[] = [];
      const backPath: Vector3[] = [];

      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const angle = (t - 0.5) * Math.PI * 1.15;
        const radius = zCenter;
        const x = Math.sin(angle) * radius * 1.28;
        const z = Math.cos(angle) * radius;

        // Multi-octave organic alpine peaks (dipping gracefully down in center valley!)
        const valleyDip = 0.42 + 0.58 * Math.min(1, Math.abs(t - 0.5) * 2.6);
        const h1 = Math.abs(Math.sin(t * 17.3 + seedOffset)) * 52;
        const h2 = Math.abs(Math.cos(t * 33.7 + seedOffset * 2)) * 22;
        const h3 = Math.sin(t * 59.1 + seedOffset) * 7;
        const height = Math.max(12, (16 + h1 + h2 + h3) * baseScale * valleyDip);

        const dirX = Math.sin(angle);
        const dirZ = Math.cos(angle);
        basePath.push(new Vector3(x - dirX * 38, -4, z - dirZ * 38));
        midPath.push(new Vector3(x - dirX * 16, height * 0.48, z - dirZ * 16));
        peakPath.push(new Vector3(x, height, z));
        backPath.push(new Vector3(x + dirX * 42, -4, z + dirZ * 42));
      }

      const range = MeshBuilder.CreateRibbon(name, { pathArray: [basePath, midPath, peakPath, backPath] }, this.scene);
      range.material = mtnMat;
      range.parent = this.horizonGroup;
    };

    buildMountainRange('alpineRangeFront', 205, 0.85, 1.2);
    buildMountainRange('alpineRangeBack', 265, 1.18, 4.7);
  }

  private buildVillageLandmarks(): void {
    const trunkMat = new PBRMaterial('plazaTrunkPbr', this.scene);
    trunkMat.albedoColor = new Color3(0.3, 0.18, 0.11);
    trunkMat.metallic = 0.05;
    trunkMat.roughness = 0.9;

    const foliageMat = new PBRMaterial('plazaFoliagePbr', this.scene);
    foliageMat.albedoColor = new Color3(0.08, 0.34, 0.22);
    foliageMat.emissiveColor = new Color3(0.02, 0.08, 0.06);
    foliageMat.metallic = 0.05;
    foliageMat.roughness = 0.84;

    const snowTipMat = new PBRMaterial('plazaSnowTipPbr', this.scene);
    snowTipMat.albedoColor = new Color3(0.92, 0.96, 1.0);
    snowTipMat.metallic = 0.02;
    snowTipMat.roughness = 0.72;

    const starMat = new StandardMaterial('plazaStarMat', this.scene);
    starMat.emissiveColor = new Color3(1.0, 0.86, 0.26);
    starMat.disableLighting = true;

    const ornamentMats = [
      [1.0, 0.82, 0.24],
      [1.0, 0.25, 0.35],
      [0.25, 0.94, 0.86]
    ].map((rgb, i) => {
      const m = new StandardMaterial(`plazaOrnMat_${i}`, this.scene);
      m.emissiveColor = new Color3(rgb[0], rgb[1], rgb[2]);
      m.disableLighting = true;
      return m;
    });

    // 4 Grand 4-Tier Illuminated Village Plaza Christmas Trees
    for (let i = 0; i < 4; i++) {
      const tRoot = new TransformNode(`plazaTree_${i}`, this.scene);
      tRoot.parent = this.root;
      const side = i % 2 === 0 ? -1 : 1;
      tRoot.position.set(side * 25.5, 0, 55 + i * 95);

      const trunk = MeshBuilder.CreateCylinder(`pTrunk_${i}`, { diameter: 1.5, height: 3.2, tessellation: 10 }, this.scene);
      trunk.position.y = 1.6;
      trunk.material = trunkMat;
      trunk.parent = tRoot;

      const tiers = [
        { y: 5.0, h: 5.4, d: 9.0 },
        { y: 8.4, h: 5.0, d: 7.2 },
        { y: 11.4, h: 4.5, d: 5.2 },
        { y: 14.0, h: 3.8, d: 3.2 }
      ];
      tiers.forEach((tier, ti) => {
        const cone = MeshBuilder.CreateCylinder(
          `pCone_${i}_${ti}`,
          { diameterTop: 0.5, diameterBottom: tier.d, height: tier.h, tessellation: 12 },
          this.scene
        );
        cone.position.y = tier.y;
        cone.material = foliageMat;
        cone.parent = tRoot;

        // Snow-dusted upper collar on each tier
        const snowTrim = MeshBuilder.CreateCylinder(
          `pSnow_${i}_${ti}`,
          { diameterTop: 0.45, diameterBottom: tier.d * 0.62, height: tier.h * 0.48, tessellation: 12 },
          this.scene
        );
        snowTrim.position.y = tier.y + tier.h * 0.28;
        snowTrim.material = snowTipMat;
        snowTrim.parent = tRoot;

        for (let b = 0; b < 6; b++) {
          const ang = (b / 6) * Math.PI * 2 + ti * 0.55;
          const r = tier.d * 0.44;
          const orb = MeshBuilder.CreateSphere(`pOrb_${i}_${ti}_${b}`, { diameter: 0.52, segments: 8 }, this.scene);
          orb.position.set(Math.cos(ang) * r, tier.y - tier.h * 0.28, Math.sin(ang) * r);
          orb.material = ornamentMats[(b + ti) % ornamentMats.length];
          orb.parent = tRoot;
        }
      });

      const star = MeshBuilder.CreatePolyhedron(`pTopStar_${i}`, { type: 1, size: 1.25 }, this.scene);
      star.position.y = 16.6;
      star.material = starMat;
      star.parent = tRoot;

      this.plazaTrees.push({ root: tRoot, star });
    }

    // 14 Curved Victorian Wrought-Iron Street Lamps with warm beveled lanterns!
    const ironMat = new PBRMaterial('lampIronPbr', this.scene);
    ironMat.albedoColor = new Color3(0.12, 0.14, 0.19);
    ironMat.metallic = 0.82;
    ironMat.roughness = 0.38;

    const bulbMat = new StandardMaterial('lampBulbMat', this.scene);
    bulbMat.emissiveColor = new Color3(1.0, 0.82, 0.36);
    bulbMat.disableLighting = true;

    const glowPoolMat = new StandardMaterial('lampGlowPoolMat', this.scene);
    glowPoolMat.emissiveTexture = this.textures.softSparkle;
    glowPoolMat.opacityTexture = this.textures.softSparkle;
    glowPoolMat.emissiveColor = new Color3(1.0, 0.74, 0.28);
    glowPoolMat.alpha = 0.42;
    glowPoolMat.disableLighting = true;

    for (let i = 0; i < 14; i++) {
      const lRoot = new TransformNode(`streetLamp_${i}`, this.scene);
      lRoot.parent = this.root;
      const side = i % 2 === 0 ? -1 : 1;
      lRoot.position.set(side * 14.5, 0, 22 + i * 30);

      const base = MeshBuilder.CreateCylinder(`lBase_${i}`, { diameterTop: 0.34, diameterBottom: 0.72, height: 1.1, tessellation: 8 }, this.scene);
      base.position.y = 0.55;
      base.material = ironMat;
      base.parent = lRoot;

      const pole = MeshBuilder.CreateCylinder(`lPole_${i}`, { diameter: 0.2, height: 5.8, tessellation: 8 }, this.scene);
      pole.position.y = 3.5;
      pole.material = ironMat;
      pole.parent = lRoot;

      // Crossbar arm overhanging the road
      const arm = MeshBuilder.CreateBox(`lArm_${i}`, { width: 1.2, height: 0.14, depth: 0.14 }, this.scene);
      arm.position.set(-side * 0.55, 6.25, 0);
      arm.material = ironMat;
      arm.parent = lRoot;

      // Lantern cap + warm glass globe
      const cap = MeshBuilder.CreateCylinder(`lCap_${i}`, { diameterTop: 0.08, diameterBottom: 0.82, height: 0.38, tessellation: 6 }, this.scene);
      cap.position.set(-side * 1.05, 6.18, 0);
      cap.material = ironMat;
      cap.parent = lRoot;

      const globe = MeshBuilder.CreateCylinder(`lGlobe_${i}`, { diameterTop: 0.65, diameterBottom: 0.44, height: 0.68, tessellation: 6 }, this.scene);
      globe.position.set(-side * 1.05, 5.68, 0);
      globe.material = bulbMat;
      globe.parent = lRoot;

      const pool = MeshBuilder.CreateDisc(`lPool_${i}`, { radius: 4.2, tessellation: 16 }, this.scene);
      pool.rotation.x = Math.PI / 2;
      pool.position.set(-side * 1.05, 0.1, 0);
      pool.material = glowPoolMat;
      pool.parent = lRoot;

      this.streetLamps.push(lRoot);
    }
  }

  /**
   * Detailed Bavarian/Nordic Alpine Cottage with gabled overhanging snow roof,
   * lit glowing mullioned windows, brick chimney, soft smoke puffs, sleek vertical-fade
   * target beacon, and authentic 5-point Filipino Golden Parol lantern!
   */
  private createAlpineCottage(): VillageHouseTarget {
    const id = this.houseIdSeq++;
    const hRoot = new TransformNode(`house_${id}`, this.scene);
    hRoot.parent = this.root;

    const wallMat = new StandardMaterial(`houseWallMat_${id}`, this.scene);
    wallMat.diffuseTexture = this.textures.cottageWall;
    wallMat.emissiveTexture = this.textures.cottageEmissive;
    wallMat.emissiveColor = new Color3(0.95, 0.82, 0.56);
    wallMat.specularColor = new Color3(0.08, 0.08, 0.1);

    const roofMat = new StandardMaterial(`houseRoofMat_${id}`, this.scene);
    roofMat.diffuseTexture = this.textures.cottageRoof;
    roofMat.diffuseColor = new Color3(0.94, 0.97, 1.0);
    roofMat.emissiveColor = new Color3(0.08, 0.13, 0.24);
    roofMat.specularColor = new Color3(0.32, 0.42, 0.58);

    const timberMat = new PBRMaterial(`houseTimber_${id}`, this.scene);
    timberMat.albedoColor = new Color3(0.28, 0.15, 0.09);
    timberMat.metallic = 0.05;
    timberMat.roughness = 0.85;

    const chimneyMat = new StandardMaterial(`chimneyMat_${id}`, this.scene);
    chimneyMat.diffuseTexture = this.textures.chimneyBrick;
    chimneyMat.emissiveColor = new Color3(0.08, 0.04, 0.04);

    // Cottage Main Body
    const base = MeshBuilder.CreateBox(`houseBase_${id}`, { width: 7.6, height: 5.4, depth: 7.0 }, this.scene);
    base.position.y = 2.7;
    base.material = wallMat;
    base.parent = hRoot;

    // Front Porch Roof Awning over front door
    const porchRoof = MeshBuilder.CreateBox(`housePorch_${id}`, { width: 3.2, height: 0.35, depth: 1.8 }, this.scene);
    porchRoof.position.set(0, 3.3, 4.1);
    porchRoof.rotation.x = 0.22;
    porchRoof.material = roofMat;
    porchRoof.parent = hRoot;

    // Sculpted Overhanging Gabled Alpine Roof (2 pitched snow slabs + timber ridge beam!)
    for (const side of [-1, 1]) {
      const slope = MeshBuilder.CreateBox(`roofSlope_${id}_${side}`, { width: 5.8, height: 0.52, depth: 8.4 }, this.scene);
      slope.position.set(side * 2.15, 7.05, 0);
      slope.rotation.z = side * -0.76;
      slope.material = roofMat;
      slope.parent = hRoot;

      // Dark timber bargeboard trim along roof eave
      const eave = MeshBuilder.CreateBox(`roofEave_${id}_${side}`, { width: 0.28, height: 0.38, depth: 8.5 }, this.scene);
      eave.position.set(side * 4.2, 5.15, 0);
      eave.material = timberMat;
      eave.parent = hRoot;
    }

    // Thick rounded snow drift crown along roof ridge
    const ridgeSnow = MeshBuilder.CreateCapsule(`roofRidge_${id}`, { radius: 0.42, height: 8.5, tessellation: 10 }, this.scene);
    ridgeSnow.rotation.x = Math.PI / 2;
    ridgeSnow.position.set(0, 9.15, 0);
    ridgeSnow.material = roofMat;
    ridgeSnow.parent = hRoot;

    // Triangular front/back timber gable walls filling the pitched roof peak
    for (const zSide of [-3.4, 3.4]) {
      const gable = MeshBuilder.CreateCylinder(
        `gable_${id}_${zSide}`,
        { diameter: 7.4, height: 0.28, tessellation: 3 },
        this.scene
      );
      gable.rotation.x = Math.PI / 2;
      gable.rotation.z = Math.PI;
      gable.scaling = new Vector3(1.06, 1.0, 0.72);
      gable.position.set(0, 6.75, zSide);
      gable.material = timberMat;
      gable.parent = hRoot;
    }

    // Textured Brick Chimney + Snow Collar
    const chimney = MeshBuilder.CreateBox(`chimney_${id}`, { width: 1.85, height: 3.4, depth: 1.85 }, this.scene);
    chimney.position.set(1.7, 8.2, 0.2);
    chimney.material = chimneyMat;
    chimney.parent = hRoot;

    const rim = MeshBuilder.CreateBox(`chimneyRim_${id}`, { width: 2.25, height: 0.42, depth: 2.25 }, this.scene);
    rim.position.set(1.7, 9.95, 0.2);
    rim.material = roofMat;
    rim.parent = hRoot;

    // 3 Cozy Soft-Textured Rising Smoke Puffs (billboarded discs/spheres drifting with live wind!)
    const smokePuffs: Mesh[] = [];
    const smokePhases: number[] = [];
    for (let s = 0; s < 3; s++) {
      const puff = MeshBuilder.CreateSphere(`smoke_${id}_${s}`, { diameter: 0.95, segments: 8 }, this.scene);
      puff.material = this.smokeMat;
      puff.parent = hRoot;
      smokePuffs.push(puff);
      smokePhases.push(s / 3);
    }

    // Sleek Soft-Fade Volumetric Target Light Shaft (uses textures.beaconBeam — ZERO harsh opaque tubes!)
    const beaconMat = new StandardMaterial(`beaconMat_${id}`, this.scene);
    beaconMat.emissiveTexture = this.textures.beaconBeam;
    beaconMat.opacityTexture = this.textures.beaconBeam;
    beaconMat.emissiveColor = new Color3(1, 0.3, 0.3);
    beaconMat.diffuseColor = Color3.Black();
    beaconMat.alpha = 0.38;
    beaconMat.backFaceCulling = false;
    beaconMat.disableLighting = true;
    beaconMat.fogEnabled = false;

    const beaconMesh = MeshBuilder.CreateCylinder(
      `beacon_${id}`,
      { diameterTop: 2.2, diameterBottom: 1.4, height: 15, tessellation: 14, hasRings: false },
      this.scene
    );
    beaconMesh.position.set(1.7, 17.4, 0.2);
    beaconMesh.material = beaconMat;
    beaconMesh.parent = hRoot;

    // Floating Ornate Glowing 3D Gift Emblem above the chimney
    const badgeMat = new StandardMaterial(`badgeMat_${id}`, this.scene);
    badgeMat.emissiveColor = new Color3(1, 0.35, 0.35);
    const badgeMesh = MeshBuilder.CreatePolyhedron(`badge_${id}`, { type: 1, size: 1.05 }, this.scene);
    badgeMesh.position.set(1.7, 13.2, 0.2);
    badgeMesh.material = badgeMat;
    badgeMesh.parent = hRoot;

    // Authentic 5-Point Sculpted Filipino Golden Parol Star Lantern + Swaying Tassels!
    const parolStar = new TransformNode(`houseParol_${id}`, this.scene);
    parolStar.position.set(-1.3, 11.4, 3.6);
    parolStar.parent = hRoot;

    const pStarMat = new StandardMaterial(`pStarMat_${id}`, this.scene);
    pStarMat.emissiveColor = new Color3(1.0, 0.85, 0.24);
    pStarMat.disableLighting = true;
    const pRingMat = new StandardMaterial(`pRingMat_${id}`, this.scene);
    pRingMat.emissiveColor = new Color3(1.0, 0.28, 0.36);
    pRingMat.disableLighting = true;

    // 5 radiating golden capiz star points!
    for (let pt = 0; pt < 5; pt++) {
      const ang = (pt / 5) * Math.PI * 2;
      const ray = MeshBuilder.CreateCylinder(
        `parolPt_${id}_${pt}`,
        { diameterTop: 0.02, diameterBottom: 0.65, height: 1.55, tessellation: 4 },
        this.scene
      );
      ray.position.set(Math.sin(ang) * 0.72, Math.cos(ang) * 0.72, 0);
      ray.rotation.z = -ang;
      ray.scaling.z = 0.32;
      ray.material = pStarMat;
      ray.parent = parolStar;
    }

    const pCore = MeshBuilder.CreateSphere(`pCore_${id}`, { diameter: 0.9, segments: 10 }, this.scene);
    pCore.scaling.z = 0.4;
    pCore.material = pStarMat;
    pCore.parent = parolStar;

    const pRing = MeshBuilder.CreateTorus(`pRing_${id}`, { diameter: 3.1, thickness: 0.16, tessellation: 20 }, this.scene);
    pRing.rotation.x = Math.PI / 2;
    pRing.material = pRingMat;
    pRing.parent = parolStar;

    // Twin Swaying Festive Parol Tassel Tails
    const parolTassels: Mesh[] = [];
    for (const tx of [-0.65, 0.65]) {
      const tassel = MeshBuilder.CreateCylinder(
        `pTassel_${id}_${tx}`,
        { diameterTop: 0.16, diameterBottom: 0.42, height: 1.55, tessellation: 6 },
        this.scene
      );
      tassel.position.set(tx, -1.95, 0);
      tassel.material = pStarMat;
      tassel.parent = parolStar;
      parolTassels.push(tassel);
    }

    parolStar.setEnabled(false);

    return {
      id,
      root: hRoot,
      chimneyWorldPos: new Vector3(1.7, 10.1, 0.2),
      requestedGift: 'red_star',
      isParolBonus: false,
      delivered: false,
      beaconMesh,
      beaconMat,
      badgeMesh,
      badgeMat,
      parolStar,
      parolTassels,
      windowMat: wallMat,
      smokePuffs,
      smokePhases
    };
  }

  /**
   * 3-Tier Lush Snow-Laden Alpine Pine Forest Flanks (ThinInstanced — super fast & realistic!)
   */
  private buildMultiTierPineFlanks(): void {
    const trunkMat = new StandardMaterial('pineTrunkMat', this.scene);
    trunkMat.diffuseColor = new Color3(0.28, 0.17, 0.11);

    const foliageMat = new StandardMaterial('pineFoliageMat', this.scene);
    foliageMat.diffuseColor = new Color3(0.08, 0.29, 0.22);
    foliageMat.emissiveColor = new Color3(0.02, 0.06, 0.05);

    const snowCapMat = new StandardMaterial('pineSnowMat', this.scene);
    snowCapMat.diffuseColor = new Color3(0.88, 0.94, 1.0);
    snowCapMat.emissiveColor = new Color3(0.08, 0.14, 0.24);

    for (let b = 0; b < 4; b++) {
      const block = new TransformNode(`pineBlock_${b}`, this.scene);
      block.position.z = b * 120 - 40;
      block.parent = this.root;

      const pTrunk = MeshBuilder.CreateCylinder(`trunkP_${b}`, { diameterTop: 0.55, diameterBottom: 0.85, height: 2.6, tessellation: 7 }, this.scene);
      pTrunk.material = trunkMat;
      pTrunk.parent = block;

      const pTier1 = MeshBuilder.CreateCylinder(`tier1P_${b}`, { diameterTop: 0.7, diameterBottom: 5.4, height: 4.6, tessellation: 9 }, this.scene);
      pTier1.material = foliageMat;
      pTier1.parent = block;

      const pTier2 = MeshBuilder.CreateCylinder(`tier2P_${b}`, { diameterTop: 0.5, diameterBottom: 4.1, height: 4.2, tessellation: 9 }, this.scene);
      pTier2.material = foliageMat;
      pTier2.parent = block;

      const pTier3 = MeshBuilder.CreateCylinder(`tier3P_${b}`, { diameterTop: 0.12, diameterBottom: 2.8, height: 3.6, tessellation: 9 }, this.scene);
      pTier3.material = foliageMat;
      pTier3.parent = block;

      const pSnowTop = MeshBuilder.CreateCylinder(`snowTopP_${b}`, { diameterTop: 0.1, diameterBottom: 2.1, height: 2.2, tessellation: 9 }, this.scene);
      pSnowTop.material = snowCapMat;
      pSnowTop.parent = block;

      const pSnowMid = MeshBuilder.CreateCylinder(`snowMidP_${b}`, { diameterTop: 0.9, diameterBottom: 3.1, height: 1.5, tessellation: 9 }, this.scene);
      pSnowMid.material = snowCapMat;
      pSnowMid.parent = block;

      const treesPerBlock = 30;
      const mTrunk = new Float32Array(treesPerBlock * 16);
      const mT1 = new Float32Array(treesPerBlock * 16);
      const mT2 = new Float32Array(treesPerBlock * 16);
      const mT3 = new Float32Array(treesPerBlock * 16);
      const mST = new Float32Array(treesPerBlock * 16);
      const mSM = new Float32Array(treesPerBlock * 16);

      for (let i = 0; i < treesPerBlock; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const x = side * (29 + Math.random() * 38);
        const z = (i / treesPerBlock) * 120 + (Math.random() - 0.5) * 7;
        const sc = 0.85 + Math.random() * 0.85;
        const flankElev = Math.max(0, (Math.abs(x) - 26) / 94);
        const yOff = flankElev * flankElev * 22;

        const rotY = Matrix.RotationY(Math.random() * Math.PI * 2);
        const place = (localY: number) =>
          Matrix.Scaling(sc, sc, sc).multiply(rotY).multiply(Matrix.Translation(x, yOff + localY * sc, z));

        place(1.3).copyToArray(mTrunk, i * 16);
        place(4.0).copyToArray(mT1, i * 16);
        place(6.7).copyToArray(mT2, i * 16);
        place(9.1).copyToArray(mT3, i * 16);
        place(9.9).copyToArray(mST, i * 16);
        place(7.4).copyToArray(mSM, i * 16);
      }

      pTrunk.thinInstanceSetBuffer('matrix', mTrunk, 16, true);
      pTier1.thinInstanceSetBuffer('matrix', mT1, 16, true);
      pTier2.thinInstanceSetBuffer('matrix', mT2, 16, true);
      pTier3.thinInstanceSetBuffer('matrix', mT3, 16, true);
      pSnowTop.thinInstanceSetBuffer('matrix', mST, 16, true);
      pSnowMid.thinInstanceSetBuffer('matrix', mSM, 16, true);

      this.pineBlocks.push(block);
    }
  }

  private configureHouse(house: VillageHouseTarget, zPos: number, laneIdx: number): void {
    const x = LANE_X[laneIdx % LANE_X.length] + (Math.random() - 0.5) * 2.2;
    house.root.position.set(x, 0, zPos);
    house.root.rotation.y = x < 0 ? 0.16 : -0.16;
    house.delivered = false;

    const isParol = Math.random() < this.parolChance;
    house.isParolBonus = isParol;
    const baseGift = REGULAR_GIFT_KINDS[Math.floor(Math.random() * REGULAR_GIFT_KINDS.length)];
    house.requestedGift = isParol ? 'golden_parol' : baseGift;

    const def = GIFTS[house.requestedGift];
    house.beaconMat.emissiveColor.set(def.rgb[0], def.rgb[1], def.rgb[2]);
    house.beaconMat.alpha = isParol ? 0.58 : 0.42;
    house.beaconMesh.isVisible = true;

    house.badgeMat.diffuseColor.set(def.rgb[0], def.rgb[1], def.rgb[2]);
    house.badgeMat.emissiveColor.set(def.rgb[0] * 0.95, def.rgb[1] * 0.95, def.rgb[2] * 0.95);
    house.badgeMesh.isVisible = true;
    house.badgeMesh.scaling.setAll(isParol ? 1.25 : 1.0);

    house.parolStar.setEnabled(isParol);
    house.windowMat.emissiveColor.set(0.95, 0.82, 0.56);

    const cos = Math.cos(house.root.rotation.y);
    const sin = Math.sin(house.root.rotation.y);
    const localX = 1.7;
    const localZ = 0.2;
    house.chimneyWorldPos.set(
      x + localX * cos + localZ * sin,
      10.1,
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
    this.groundChunks.forEach((chunk, idx) => {
      chunk.position.z = idx * 320;
    });
    this.river.position.z = 120;
    this.horizonGroup.position.z = 0;
    for (let b = 0; b < this.pineBlocks.length; b++) {
      this.pineBlocks[b].position.z = b * 120 - 40;
    }
    this.plazaTrees.forEach((pt, idx) => {
      pt.root.position.z = 55 + idx * 95;
    });
    this.streetLamps.forEach((lamp, idx) => {
      lamp.position.z = 22 + idx * 30;
    });
  }

  markHouseDelivered(house: VillageHouseTarget): void {
    house.delivered = true;
    house.beaconMesh.isVisible = false;
    house.badgeMesh.isVisible = false;
    house.windowMat.emissiveColor.set(1.25, 1.05, 0.65);
  }

  getActiveHouses(): readonly VillageHouseTarget[] {
    return this.houses;
  }

  setWeatherVisuals(weather: WeatherMode, windX: number, krampusIntensity: number): void {
    this.currentWindX = windX;
    if (krampusIntensity > 0.15) {
      const k = Math.min(1, krampusIntensity);
      this.targetFogColor.set(0.055 + k * 0.17, 0.09 * (1 - k * 0.72), 0.21 + k * 0.08);
      this.targetFogDensity = 0.0044 + k * 0.0028;
    } else if (weather === 'blizzard') {
      this.targetFogColor.set(0.11, 0.19, 0.34);
      this.targetFogDensity = 0.0068;
    } else if (weather === 'krampus_storm') {
      this.targetFogColor.set(0.12, 0.06, 0.22);
      this.targetFogDensity = 0.0058;
    } else {
      this.targetFogColor.set(0.05, 0.09, 0.2);
      this.targetFogDensity = 0.004;
    }

    const blizzardFactor = weather === 'blizzard' ? 2.1 : 1.0;
    this.snowSystem.emitRate = Math.floor(240 * blizzardFactor);
    this.snowSystem.gravity.set(windX * 1.45, -5.2 * blizzardFactor, -4);
  }

  setQuality(quality: QualityLevel): void {
    if (quality === 'low') {
      this.snowSystem.emitRate = 110;
    } else if (quality === 'medium') {
      this.snowSystem.emitRate = 240;
    } else {
      this.snowSystem.emitRate = 400;
    }
  }

  update(dt: number, time: number, sleighZ: number, beaconBoostMult: number): void {
    // Seamless recycling of sculpted snow ground chunks
    for (const chunk of this.groundChunks) {
      if (chunk.position.z < sleighZ - 190) {
        chunk.position.z += 640;
      }
    }
    this.river.position.z = sleighZ + 120;
    this.horizonGroup.position.z = sleighZ;
    this.snowEmitter.position.set(0, 0, sleighZ + 12);

    Color3.LerpToRef(this.scene.fogColor, this.targetFogColor, Math.min(1, dt * 2.5), this.scene.fogColor);
    this.scene.fogDensity += (this.targetFogDensity - this.scene.fogDensity) * Math.min(1, dt * 2.5);
    this.scene.clearColor.set(this.scene.fogColor.r * 0.78, this.scene.fogColor.g * 0.78, this.scene.fogColor.b * 0.88, 1);

    // Dance Aurora curtains smoothly across the starfield
    this.auroraRibbons.forEach((ribbon, idx) => {
      ribbon.position.y = Math.sin(time * (0.48 + idx * 0.16) + idx * 1.1) * 4.2;
      ribbon.position.x = Math.cos(time * (0.26 + idx * 0.1)) * 16;
    });

    for (const block of this.pineBlocks) {
      if (block.position.z < sleighZ - 140) {
        block.position.z += 4 * 120;
      }
    }

    for (const pt of this.plazaTrees) {
      if (pt.root.position.z < sleighZ - 42) {
        pt.root.position.z += 4 * 95;
      }
      pt.star.rotation.y += dt * 1.8;
    }

    for (const lamp of this.streetLamps) {
      if (lamp.position.z < sleighZ - 26) {
        lamp.position.z += 14 * 30;
      }
    }

    for (const house of this.houses) {
      if (house.root.position.z < sleighZ - 34) {
        const lane = Math.floor(Math.random() * LANE_X.length);
        this.configureHouse(house, this.nextHouseZ, lane);
        this.nextHouseZ += HOUSE_Z_SPACING;
      } else {
        if (!house.delivered) {
          house.badgeMesh.rotation.y += dt * 2.1;
          house.badgeMesh.rotation.x += dt * 0.7;
          house.badgeMesh.position.y = 13.2 + Math.sin(time * 3.2 + house.id) * 0.55;
          house.beaconMesh.scaling.x = beaconBoostMult;
          house.beaconMesh.scaling.z = beaconBoostMult;
        }
        if (house.isParolBonus) {
          house.parolStar.rotation.y = Math.sin(time * 1.4 + house.id) * 0.35;
          house.parolTassels.forEach((t, ti) => {
            t.rotation.z = Math.sin(time * 3.8 + house.id + ti) * 0.22;
          });
        }
        for (let s = 0; s < house.smokePuffs.length; s++) {
          const p = (house.smokePhases[s] + time * 0.38) % 1;
          const puff = house.smokePuffs[s];
          puff.position.set(1.7 + this.currentWindX * 0.34 * p, 10.4 + p * 5.0, 0.2 + Math.sin(time + s) * 0.3);
          const sc = 0.5 + p * 1.25;
          puff.scaling.setAll(sc);
        }
      }
    }
  }

  dispose(): void {
    this.snowSystem.dispose();
    this.root.dispose(false, true);
  }
}

export function _keepQuaternionUsed(): Quaternion {
  return Quaternion.Identity();
}
