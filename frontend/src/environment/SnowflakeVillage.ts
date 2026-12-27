import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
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
  isFrozen: boolean;
  isUrgent: boolean;
  delivered: boolean;
  beaconMesh: Mesh;
  beaconMat: StandardMaterial;
  badgeMesh: Mesh;
  badgeMat: StandardMaterial;
  iceCrystalCluster: TransformNode;
  urgentRingMesh: Mesh;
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
 * Creates a sculpted drooping snow-laden evergreen pine tier (NO smooth cones!):
 * displaces radial lobes outward & downward so each tree looks like a rich alpine spruce.
 */
function createSculptedPineBoughTier(
  scene: Scene,
  name: string,
  diameterBottom: number,
  diameterTop: number,
  height: number,
  lobes: number,
  mat: StandardMaterial
): Mesh {
  const mesh = MeshBuilder.CreateCylinder(
    name,
    {
      diameterTop,
      diameterBottom,
      height,
      tessellation: lobes * 3,
      subdivisions: 4,
      updatable: true
    },
    scene
  );
  const pos = mesh.getVerticesData(VertexBuffer.PositionKind);
  if (pos) {
    const halfH = height / 2;
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i];
      const y = pos[i + 1];
      const z = pos[i + 2];
      const r = Math.hypot(x, z);
      if (r < 0.05) continue;
      const angle = Math.atan2(z, x);
      // 0 at top, 1 at bottom rim
      const downFactor = Math.max(0, Math.min(1, (halfH - y) / height));
      const lobeWave = Math.cos(angle * lobes);
      // Flared scalloped bough tips drooping gracefully under snow weight!
      const radialBoost = 1 + downFactor * (0.28 * lobeWave + 0.1 * Math.sin(angle * lobes * 2));
      pos[i] = x * radialBoost;
      pos[i + 2] = z * radialBoost;
      pos[i + 1] = y - downFactor * Math.max(0, lobeWave) * 0.52;
    }
    mesh.updateVerticesData(VertexBuffer.PositionKind, pos);
    mesh.createNormals(true);
  }
  mesh.material = mat;
  return mesh;
}

/**
 * Storybook Realistic 3D Alpine Snowflake Village echoing og-image.jpg:
 * - Starfield Sky Dome + Cratered Moon + Halo + Layered Backlit Twilight Clouds + Silky Aurora
 * - Sculpted Rolling Bumped Snow Valley + Winding Cobblestone Path + Reflective Frozen River
 * - Snow-Capped Rocky Alpine Cliffs, Boulders & Multi-Ridge Mountain Range
 * - Sculpted Jagged Drooping Pine Boughs (ThinInstanced)
 * - 512px Tudor Alpine Cottages with Round Attic Windows, Rustic Wooden Fences, Twinkling Star Beacons,
 *   and Huge Radiant 8-Point Filipino Capiz Golden Parol Bonus Lanterns!
 */
export class SnowflakeVillage {
  private readonly root: TransformNode;
  private readonly groundChunks: Mesh[] = [];
  private readonly cobbleRoadChunks: Mesh[] = [];
  private readonly riverChunks: Mesh[] = [];
  private readonly cottageGlowMat: StandardMaterial;
  private readonly horizonGroup: TransformNode;
  private readonly auroraRibbons: Mesh[] = [];
  private readonly cloudLayers: Mesh[] = [];
  private readonly houses: VillageHouseTarget[] = [];
  private readonly pineBlocks: TransformNode[] = [];
  private readonly cliffBlocks: TransformNode[] = [];
  private readonly plazaTrees: { root: TransformNode; star: Mesh }[] = [];
  private readonly streetLamps: TransformNode[] = [];
  private readonly smokeMat: StandardMaterial;
  private readonly parolGlowLight: PointLight;
  private readonly snowSystem: ParticleSystem;
  private readonly snowEmitter: Mesh;
  readonly shadowReceivers: Mesh[] = [];

  private nextHouseZ = 48;
  private houseIdSeq = 1;
  private parolChance = 0.18;
  private frozenChance = 0;
  private urgentChance = 0;
  private currentWindX = 0;

  private targetFogColor = new Color3(0.055, 0.098, 0.22);
  private targetFogDensity = 0.0038;

  constructor(
    private readonly scene: Scene,
    private readonly textures: ProceduralTexturePack
  ) {
    this.root = new TransformNode('villageRoot', scene);

    scene.clearColor = new Color4(0.03, 0.06, 0.15, 1);
    scene.fogMode = 2; // FOGMODE_EXP2
    scene.fogColor = this.targetFogColor.clone();
    scene.fogDensity = this.targetFogDensity;

    this.smokeMat = new StandardMaterial('chimneySmokeMat', scene);
    this.smokeMat.diffuseTexture = textures.softSmoke;
    this.smokeMat.opacityTexture = textures.softSmoke;
    this.smokeMat.emissiveColor = new Color3(0.45, 0.54, 0.68);
    this.smokeMat.alpha = 0.48;
    this.smokeMat.disableLighting = true;

    // Warm Golden PointLight that follows the nearest Golden Parol house!
    this.parolGlowLight = new PointLight('parolBeaconLight', new Vector3(0, 14, 60), scene);
    this.parolGlowLight.diffuse = new Color3(1.0, 0.78, 0.24);
    this.parolGlowLight.intensity = 2.4;
    this.parolGlowLight.range = 34;
    this.parolGlowLight.parent = this.root;

    // --- SCULPTED ROLLING SNOW VALLEY TERRAIN ---
    const snowMat = new StandardMaterial('snowValleyMat', scene);
    snowMat.diffuseTexture = textures.snowDiffuse;
    snowMat.bumpTexture = textures.snowBump;
    snowMat.bumpTexture.level = 0.55;
    snowMat.diffuseColor = new Color3(0.76, 0.85, 0.97);
    snowMat.emissiveColor = new Color3(0.04, 0.075, 0.15);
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

    // Warm Golden Window Spill Light Material (paints cozy amber glow on snow around cottages!)
    this.cottageGlowMat = new StandardMaterial('cottageSnowSpillMat', scene);
    this.cottageGlowMat.emissiveTexture = textures.softSparkle;
    this.cottageGlowMat.opacityTexture = textures.softSparkle;
    this.cottageGlowMat.emissiveColor = new Color3(1.0, 0.72, 0.26);
    this.cottageGlowMat.alpha = 0.42;
    this.cottageGlowMat.alphaMode = 1; // ALPHA_ADD
    this.cottageGlowMat.disableLighting = true;

    // Winding Organic S-Curve Cobblestone Village Lane (2 recycling 320m ribbons!)
    const roadMat = new StandardMaterial('cobbleRoadMat', scene);
    roadMat.diffuseTexture = textures.cobblePath;
    roadMat.opacityTexture = textures.cobblePath;
    roadMat.emissiveColor = new Color3(0.06, 0.08, 0.14);

    // Winding Organic Crystalline Frozen River reflecting our 360° Aurora IBL!
    const iceMat = new PBRMaterial('frozenRiverPbr', scene);
    iceMat.albedoTexture = textures.iceDiffuse;
    iceMat.useAlphaFromAlbedoTexture = true;
    iceMat.transparencyMode = 2; // ALPHABLEND
    iceMat.metallic = 0.42;
    iceMat.roughness = 0.1;
    iceMat.emissiveColor = new Color3(0.05, 0.16, 0.3);
    iceMat.clearCoat.isEnabled = true;
    iceMat.clearCoat.intensity = 0.95;

    const buildWindingStrip = (
      name: string,
      baseX: number,
      width: number,
      yOffset: number,
      amp: number,
      phase: number,
      mat: StandardMaterial | PBRMaterial
    ): Mesh => {
      // CreateGround preserves native U (across width, keeping feathered side banks!) & V (along 320m length!)
      const strip = MeshBuilder.CreateGround(
        name,
        { width, height: 320, subdivisionsX: 6, subdivisionsY: 48, updatable: true },
        scene
      );
      const positions = strip.getVerticesData(VertexBuffer.PositionKind);
      if (positions) {
        for (let i = 0; i < positions.length; i += 3) {
          const localX = positions[i];
          const z = positions[i + 2];
          // Periodic over 320m so chunks join seamlessly!
          const cx = baseX + Math.sin((z / 320) * Math.PI * 2 + phase) * amp;
          const worldX = localX + cx;
          // Hug exact sculpted snow terrain height so road & river never clip or float!
          const groundY = Math.sin(worldX * 0.16) * Math.cos(z * 0.06) * 0.2;
          positions[i] = worldX;
          positions[i + 1] = groundY + yOffset;
        }
        strip.updateVerticesData(VertexBuffer.PositionKind, positions);
        strip.createNormals(true);
      }
      strip.material = mat;
      strip.receiveShadows = true;
      strip.parent = this.root;
      return strip;
    };

    for (let c = 0; c < 2; c++) {
      const road = buildWindingStrip(`cobbleChunk_${c}`, -3.5, 8.6, 0.11, 3.6, 0, roadMat);
      road.position.z = c * 320;
      this.cobbleRoadChunks.push(road);

      const riv = buildWindingStrip(`riverChunk_${c}`, 16.5, 7.2, 0.09, 3.0, 1.4, iceMat);
      riv.position.z = c * 320;
      this.riverChunks.push(riv);
    }

    // Horizon backdrop (Sky dome, Moon + Halo, Twilight Clouds, Silky Aurora, Alpine Mountains)
    this.horizonGroup = new TransformNode('horizonGroup', scene);
    this.horizonGroup.parent = this.root;
    this.buildSkyAndAlpineRange();

    // Detailed Storybook Tudor Alpine Cottages with Wooden Fences & Twinkling Stars
    for (let i = 0; i < HOUSE_COUNT; i++) {
      this.houses.push(this.createAlpineCottage());
    }

    // Grand Illuminated Plaza Christmas Trees & Victorian Wrought-Iron Street Lamps
    this.buildVillageLandmarks();

    // Sculpted Jagged Snow-Laden Pine Forest & Snow-Capped Rocky Valley Cliffs!
    this.buildSculptedPineFlanks();
    this.buildValleyCliffsAndBoulders();

    // Crisp Atmospheric Snowfall
    this.snowEmitter = MeshBuilder.CreateBox('snowEmitter', { size: 0.2 }, scene);
    this.snowEmitter.isVisible = false;
    this.snowEmitter.parent = this.root;

    this.snowSystem = new ParticleSystem('snowParticles', 1100, scene);
    this.snowSystem.particleTexture = textures.softSnow;
    this.snowSystem.emitter = this.snowEmitter;
    this.snowSystem.minEmitBox = new Vector3(-42, 24, -8);
    this.snowSystem.maxEmitBox = new Vector3(42, 34, 88);
    this.snowSystem.color1 = new Color4(0.95, 0.98, 1, 0.8);
    this.snowSystem.color2 = new Color4(0.76, 0.9, 1, 0.5);
    this.snowSystem.colorDead = new Color4(0.7, 0.85, 1, 0);
    this.snowSystem.minSize = 0.09;
    this.snowSystem.maxSize = 0.3;
    this.snowSystem.minLifeTime = 2.2;
    this.snowSystem.maxLifeTime = 4.2;
    this.snowSystem.emitRate = 250;
    this.snowSystem.gravity = new Vector3(0, -4.6, 0);
    this.snowSystem.direction1 = new Vector3(-1.8, -5.0, -3.5);
    this.snowSystem.direction2 = new Vector3(1.8, -7.4, 2.0);
    this.snowSystem.start();

    this.resetRoute(0.18);
  }

  private createSculptedSnowChunk(name: string, mat: StandardMaterial): Mesh {
    const mesh = MeshBuilder.CreateGround(name, { width: 240, height: 320, subdivisions: 36, updatable: true }, this.scene);
    const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
    if (positions) {
      for (let i = 0; i < positions.length; i += 3) {
        const x = positions[i];
        const z = positions[i + 2];
        const absX = Math.abs(x);
        let y = 0;
        if (absX > 26) {
          const flank = (absX - 26) / 94;
          const ridge = Math.sin(z * 0.039) * 3.8 + Math.cos(x * 0.08 + z * 0.02) * 2.4;
          y = flank * flank * 26 + flank * (3.5 + ridge);
        } else {
          y = Math.sin(x * 0.16) * Math.cos(z * 0.06) * 0.2;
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
    const skyMat = new StandardMaterial('skyDomeMat', this.scene);
    skyMat.emissiveTexture = this.textures.skyDome;
    skyMat.diffuseColor = Color3.Black();
    skyMat.backFaceCulling = false;
    skyMat.disableLighting = true;
    skyMat.fogEnabled = false;
    const skyDome = MeshBuilder.CreateSphere('nightSkyDome', { diameter: 760, segments: 24 }, this.scene);
    skyDome.material = skyMat;
    skyDome.parent = this.horizonGroup;

    // Large Iconic Cratered Full Moon — emissiveColor MUST be Black so it doesn't add white on top of emissiveTexture!
    const moonMat = new StandardMaterial('craterMoonMat', this.scene);
    moonMat.emissiveTexture = this.textures.moon;
    moonMat.opacityTexture = this.textures.moon;
    moonMat.emissiveColor = Color3.Black();
    moonMat.diffuseColor = Color3.Black();
    moonMat.disableLighting = true;
    moonMat.fogEnabled = false;
    const moon = MeshBuilder.CreateDisc('winterMoon', { radius: 17.5, tessellation: 44 }, this.scene);
    moon.position.set(-48, 76, 252);
    moon.material = moonMat;
    moon.parent = this.horizonGroup;

    const haloMat = new StandardMaterial('moonHaloMat', this.scene);
    haloMat.emissiveTexture = this.textures.moonHalo;
    haloMat.opacityTexture = this.textures.moonHalo;
    haloMat.emissiveColor = Color3.Black();
    haloMat.diffuseColor = Color3.Black();
    haloMat.disableLighting = true;
    haloMat.fogEnabled = false;
    haloMat.alpha = 0.72;
    const haloDisc = MeshBuilder.CreateDisc('moonHaloDisc', { radius: 42, tessellation: 28 }, this.scene);
    haloDisc.position.set(-48, 76, 258);
    haloDisc.material = haloMat;
    haloDisc.parent = this.horizonGroup;

    // Layered Painterly Backlit Twilight Clouds drifting below the Moon & Aurora!
    const cloudMat = new StandardMaterial('twilightCloudMat', this.scene);
    cloudMat.emissiveTexture = this.textures.twilightCloud;
    cloudMat.opacityTexture = this.textures.twilightCloud;
    cloudMat.emissiveColor = new Color3(0.65, 0.8, 1.0);
    cloudMat.diffuseColor = Color3.Black();
    cloudMat.alpha = 0.56;
    cloudMat.backFaceCulling = false;
    cloudMat.disableLighting = true;
    cloudMat.fogEnabled = false;

    const cloudSpecs = [
      { x: -125, y: 54, z: 225, w: 145, h: 52, crimson: false },
      { x: -22, y: 46, z: 235, w: 155, h: 56, crimson: false },
      { x: 96, y: 58, z: 220, w: 168, h: 60, crimson: true },
      { x: 165, y: 48, z: 210, w: 152, h: 54, crimson: true }
    ];
    const crimsonCloudMat = new StandardMaterial('krampusCloudMat', this.scene);
    crimsonCloudMat.emissiveTexture = this.textures.twilightCloud;
    crimsonCloudMat.opacityTexture = this.textures.twilightCloud;
    crimsonCloudMat.emissiveColor = new Color3(0.75, 0.24, 0.48);
    crimsonCloudMat.diffuseColor = Color3.Black();
    crimsonCloudMat.alpha = 0.42;
    crimsonCloudMat.backFaceCulling = false;
    crimsonCloudMat.disableLighting = true;
    crimsonCloudMat.fogEnabled = false;

    cloudSpecs.forEach((c, idx) => {
      const plane = MeshBuilder.CreatePlane(`twilightCloud_${idx}`, { width: c.w, height: c.h }, this.scene);
      plane.position.set(c.x, c.y, c.z);
      plane.material = c.crimson ? crimsonCloudMat : cloudMat;
      plane.parent = this.horizonGroup;
      this.cloudLayers.push(plane);
    });

    // Silky Translucent Vertical-Ray Aurora Borealis Curtains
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
      mat.alpha = 0.76 - idx * 0.12;
      mat.backFaceCulling = false;
      mat.disableLighting = true;
      mat.fogEnabled = false;

      const pathTop: Vector3[] = [];
      const pathBot: Vector3[] = [];
      for (let i = 0; i <= 28; i++) {
        const t = i / 28;
        const x = -215 + t * 430;
        const z = 188 + idx * 28 + Math.sin(t * Math.PI * 2.4 + idx * 1.3) * 32;
        const yBase = 54 + idx * 11 + Math.cos(t * Math.PI * 3.1 + idx) * 10;
        pathBot.push(new Vector3(x, yBase, z));
        pathTop.push(new Vector3(x, yBase + 48, z + 10));
      }
      const ribbon = MeshBuilder.CreateRibbon(`auroraRibbon_${idx}`, { pathArray: [pathBot, pathTop] }, this.scene);
      ribbon.material = mat;
      ribbon.parent = this.horizonGroup;
      this.auroraRibbons.push(ribbon);
    });

    // Jagged Multi-Ridge Snowy Alpine Mountain Range
    const mtnMat = new StandardMaterial('alpineRidgeMat', this.scene);
    mtnMat.diffuseTexture = this.textures.mountainRock;
    mtnMat.emissiveColor = new Color3(0.06, 0.11, 0.24);
    mtnMat.specularColor = new Color3(0.2, 0.28, 0.44);
    mtnMat.backFaceCulling = false;

    const buildMountainRange = (name: string, zCenter: number, baseScale: number, seedOffset: number) => {
      const segs = 88;
      const basePath: Vector3[] = [];
      const midPath: Vector3[] = [];
      const peakPath: Vector3[] = [];
      const backPath: Vector3[] = [];

      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const angle = (t - 0.5) * Math.PI * 1.18;
        const radius = zCenter;
        const x = Math.sin(angle) * radius * 1.3;
        const z = Math.cos(angle) * radius;

        const valleyDip = 0.4 + 0.6 * Math.min(1, Math.abs(t - 0.5) * 2.5);
        // Sharp multi-octave alpine spire profile (zero flat trapezoid ridges!)
        const h1 = Math.pow(Math.abs(Math.sin(t * 19.5 + seedOffset)), 1.35) * 58;
        const h2 = Math.pow(Math.abs(Math.cos(t * 41.3 + seedOffset * 2.1)), 1.5) * 26;
        const h3 = Math.abs(Math.sin(t * 79.0 + seedOffset * 0.7)) * 11;
        const height = Math.max(11, (14 + h1 + h2 + h3) * baseScale * valleyDip);

        const dirX = Math.sin(angle);
        const dirZ = Math.cos(angle);
        basePath.push(new Vector3(x - dirX * 38, -4, z - dirZ * 38));
        midPath.push(new Vector3(x - dirX * 16, height * 0.5, z - dirZ * 16));
        peakPath.push(new Vector3(x, height, z));
        backPath.push(new Vector3(x + dirX * 42, -4, z + dirZ * 42));
      }

      const range = MeshBuilder.CreateRibbon(name, { pathArray: [basePath, midPath, peakPath, backPath] }, this.scene);
      range.material = mtnMat;
      range.parent = this.horizonGroup;
    };

    buildMountainRange('alpineRangeFront', 205, 0.86, 1.2);
    buildMountainRange('alpineRangeBack', 265, 1.2, 4.7);
  }

  private buildVillageLandmarks(): void {
    const trunkMat = new PBRMaterial('plazaTrunkPbr', this.scene);
    trunkMat.albedoColor = new Color3(0.3, 0.18, 0.11);
    trunkMat.metallic = 0.05;
    trunkMat.roughness = 0.9;

    const boughMat = new StandardMaterial('plazaBoughMat', this.scene);
    boughMat.diffuseTexture = this.textures.pineNeedle;
    boughMat.emissiveColor = new Color3(0.05, 0.12, 0.1);

    const starMat = new StandardMaterial('plazaStarMat', this.scene);
    starMat.emissiveColor = new Color3(1.0, 0.88, 0.28);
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

    // 4 Grand Sculpted Illuminated Village Plaza Christmas Trees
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
        { y: 5.0, h: 5.2, d: 9.2 },
        { y: 8.5, h: 4.8, d: 7.4 },
        { y: 11.6, h: 4.4, d: 5.4 },
        { y: 14.2, h: 3.8, d: 3.4 }
      ];
      tiers.forEach((tier, ti) => {
        const bough = createSculptedPineBoughTier(
          this.scene,
          `pBough_${i}_${ti}`,
          tier.d,
          0.4,
          tier.h,
          7,
          boughMat
        );
        bough.position.y = tier.y;
        bough.rotation.y = ti * 0.45;
        bough.parent = tRoot;

        for (let b = 0; b < 7; b++) {
          const ang = (b / 7) * Math.PI * 2 + ti * 0.55;
          const r = tier.d * 0.45;
          const orb = MeshBuilder.CreateSphere(`pOrb_${i}_${ti}_${b}`, { diameter: 0.52, segments: 8 }, this.scene);
          orb.position.set(Math.cos(ang) * r, tier.y - tier.h * 0.28, Math.sin(ang) * r);
          orb.material = ornamentMats[(b + ti) % ornamentMats.length];
          orb.parent = tRoot;
        }
      });

      const star = MeshBuilder.CreatePolyhedron(`pTopStar_${i}`, { type: 1, size: 1.25 }, this.scene);
      star.position.y = 16.8;
      star.material = starMat;
      star.parent = tRoot;

      this.plazaTrees.push({ root: tRoot, star });
    }

    // 14 Curved Victorian Wrought-Iron Street Lamps
    const ironMat = new PBRMaterial('lampIronPbr', this.scene);
    ironMat.albedoColor = new Color3(0.14, 0.16, 0.22);
    ironMat.metallic = 0.88;
    ironMat.roughness = 0.32;

    const bulbMat = new StandardMaterial('lampBulbMat', this.scene);
    bulbMat.emissiveColor = new Color3(1.0, 0.82, 0.36);
    bulbMat.disableLighting = true;

    const glowPoolMat = new StandardMaterial('lampGlowPoolMat', this.scene);
    glowPoolMat.emissiveTexture = this.textures.softSparkle;
    glowPoolMat.opacityTexture = this.textures.softSparkle;
    glowPoolMat.emissiveColor = new Color3(1.0, 0.74, 0.28);
    glowPoolMat.alpha = 0.44;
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

      const arm = MeshBuilder.CreateBox(`lArm_${i}`, { width: 1.2, height: 0.14, depth: 0.14 }, this.scene);
      arm.position.set(-side * 0.55, 6.25, 0);
      arm.material = ironMat;
      arm.parent = lRoot;

      const cap = MeshBuilder.CreateCylinder(`lCap_${i}`, { diameterTop: 0.08, diameterBottom: 0.82, height: 0.38, tessellation: 6 }, this.scene);
      cap.position.set(-side * 1.05, 6.18, 0);
      cap.material = ironMat;
      cap.parent = lRoot;

      const globe = MeshBuilder.CreateCylinder(`lGlobe_${i}`, { diameterTop: 0.65, diameterBottom: 0.44, height: 0.68, tessellation: 6 }, this.scene);
      globe.position.set(-side * 1.05, 5.68, 0);
      globe.material = bulbMat;
      globe.parent = lRoot;

      const pool = MeshBuilder.CreateDisc(`lPool_${i}`, { radius: 4.5, tessellation: 16 }, this.scene);
      pool.rotation.x = Math.PI / 2;
      pool.position.set(-side * 1.05, 0.1, 0);
      pool.material = glowPoolMat;
      pool.parent = lRoot;

      this.streetLamps.push(lRoot);
    }
  }

  /**
   * Storybook Tudor Alpine Cottage with wooden yard fences, warm arched doors & round attic windows,
   * twinkling multi-ray chimney star marker (replaces neon cylinder!), and HUGE backlit Filipino
   * Capiz Golden Parol star lantern on Noche Buena bonus cottages!
   */
  private createAlpineCottage(): VillageHouseTarget {
    const id = this.houseIdSeq++;
    const hRoot = new TransformNode(`house_${id}`, this.scene);
    hRoot.parent = this.root;

    const wallMat = new StandardMaterial(`houseWallMat_${id}`, this.scene);
    wallMat.diffuseTexture = this.textures.cottageWall;
    wallMat.emissiveTexture = this.textures.cottageEmissive;
    wallMat.emissiveColor = new Color3(1.0, 0.86, 0.58);
    wallMat.specularColor = new Color3(0.08, 0.08, 0.1);

    const roofMat = new StandardMaterial(`houseRoofMat_${id}`, this.scene);
    roofMat.diffuseTexture = this.textures.cottageRoof;
    roofMat.diffuseColor = new Color3(0.94, 0.97, 1.0);
    roofMat.emissiveColor = new Color3(0.08, 0.13, 0.24);
    roofMat.specularColor = new Color3(0.32, 0.42, 0.58);

    const timberMat = new PBRMaterial(`houseTimber_${id}`, this.scene);
    timberMat.albedoColor = new Color3(0.3, 0.17, 0.1);
    timberMat.metallic = 0.05;
    timberMat.roughness = 0.85;

    const chimneyMat = new StandardMaterial(`chimneyMat_${id}`, this.scene);
    chimneyMat.diffuseTexture = this.textures.chimneyBrick;
    chimneyMat.emissiveColor = new Color3(0.08, 0.04, 0.04);

    // Cottage Main Body + Warm Golden Window Light Pool Spilling onto Snow!
    const base = MeshBuilder.CreateBox(`houseBase_${id}`, { width: 7.6, height: 5.4, depth: 7.0 }, this.scene);
    base.position.y = 2.7;
    base.material = wallMat;
    base.parent = hRoot;

    const snowSpill = MeshBuilder.CreateDisc(`houseSnowSpill_${id}`, { radius: 8.4, tessellation: 18 }, this.scene);
    snowSpill.rotation.x = Math.PI / 2;
    snowSpill.position.set(0, 0.18, 0.6);
    snowSpill.material = this.cottageGlowMat;
    snowSpill.parent = hRoot;

    // Rustic Snow-Dusted Wooden Yard Fence along cottage front & side (storybook og-image.jpg detail!)
    const fenceRail = MeshBuilder.CreateBox(`fenceRail_${id}`, { width: 9.2, height: 0.16, depth: 0.14 }, this.scene);
    fenceRail.position.set(0, 1.05, 4.9);
    fenceRail.material = timberMat;
    fenceRail.parent = hRoot;

    for (const fx of [-4.2, -2.4, 2.4, 4.2]) {
      const post = MeshBuilder.CreateBox(`fencePost_${id}_${fx}`, { width: 0.24, height: 1.5, depth: 0.24 }, this.scene);
      post.position.set(fx, 0.75, 4.9);
      post.material = timberMat;
      post.parent = hRoot;

      const cap = MeshBuilder.CreateSphere(`fenceSnow_${id}_${fx}`, { diameter: 0.34, segments: 6 }, this.scene);
      cap.position.set(fx, 1.54, 4.9);
      cap.material = roofMat;
      cap.parent = hRoot;
    }

    // Front Porch Roof Awning
    const porchRoof = MeshBuilder.CreateBox(`housePorch_${id}`, { width: 3.4, height: 0.36, depth: 1.9 }, this.scene);
    porchRoof.position.set(0, 3.35, 4.15);
    porchRoof.rotation.x = 0.24;
    porchRoof.material = roofMat;
    porchRoof.parent = hRoot;

    // Overhanging Gabled Alpine Roof
    for (const side of [-1, 1]) {
      const slope = MeshBuilder.CreateBox(`roofSlope_${id}_${side}`, { width: 5.9, height: 0.54, depth: 8.5 }, this.scene);
      slope.position.set(side * 2.15, 7.05, 0);
      slope.rotation.z = side * -0.76;
      slope.material = roofMat;
      slope.parent = hRoot;

      const eave = MeshBuilder.CreateBox(`roofEave_${id}_${side}`, { width: 0.28, height: 0.38, depth: 8.6 }, this.scene);
      eave.position.set(side * 4.22, 5.15, 0);
      eave.material = timberMat;
      eave.parent = hRoot;
    }

    const ridgeSnow = MeshBuilder.CreateCapsule(`roofRidge_${id}`, { radius: 0.44, height: 8.6, tessellation: 10 }, this.scene);
    ridgeSnow.rotation.x = Math.PI / 2;
    ridgeSnow.position.set(0, 9.18, 0);
    ridgeSnow.material = roofMat;
    ridgeSnow.parent = hRoot;

    for (const zSide of [-3.4, 3.4]) {
      const gable = MeshBuilder.CreateCylinder(`gable_${id}_${zSide}`, { diameter: 7.4, height: 0.28, tessellation: 3 }, this.scene);
      gable.rotation.x = Math.PI / 2;
      gable.rotation.z = Math.PI;
      gable.scaling = new Vector3(1.06, 1.0, 0.72);
      gable.position.set(0, 6.75, zSide);
      gable.material = timberMat;
      gable.parent = hRoot;
    }

    const chimney = MeshBuilder.CreateBox(`chimney_${id}`, { width: 1.85, height: 3.4, depth: 1.85 }, this.scene);
    chimney.position.set(1.7, 8.2, 0.2);
    chimney.material = chimneyMat;
    chimney.parent = hRoot;

    const rim = MeshBuilder.CreateBox(`chimneyRim_${id}`, { width: 2.25, height: 0.42, depth: 2.25 }, this.scene);
    rim.position.set(1.7, 9.95, 0.2);
    rim.material = roofMat;
    rim.parent = hRoot;

    // 3 Soft Rising Smoke Puffs
    const smokePuffs: Mesh[] = [];
    const smokePhases: number[] = [];
    for (let s = 0; s < 3; s++) {
      const puff = MeshBuilder.CreateSphere(`smoke_${id}_${s}`, { diameter: 0.92, segments: 8 }, this.scene);
      puff.material = this.smokeMat;
      puff.parent = hRoot;
      smokePuffs.push(puff);
      smokePhases.push(s / 3);
    }

    // Subtle Short Magical Chimney Halo Shaft (NOT a tall neon tube!)
    const beaconMat = new StandardMaterial(`beaconMat_${id}`, this.scene);
    beaconMat.emissiveTexture = this.textures.beaconBeam;
    beaconMat.opacityTexture = this.textures.beaconBeam;
    beaconMat.emissiveColor = new Color3(1, 0.3, 0.3);
    beaconMat.diffuseColor = Color3.Black();
    beaconMat.alpha = 0.28;
    beaconMat.backFaceCulling = false;
    beaconMat.disableLighting = true;
    beaconMat.fogEnabled = false;

    const beaconMesh = MeshBuilder.CreateCylinder(
      `beacon_${id}`,
      { diameterTop: 2.4, diameterBottom: 1.2, height: 7.5, tessellation: 14 },
      this.scene
    );
    beaconMesh.position.set(1.7, 13.8, 0.2);
    beaconMesh.material = beaconMat;
    beaconMesh.parent = hRoot;

    // Sculpted Twinkling 3D Multi-Ray Christmas Star hovering right above the chimney (no blocky cube!)
    const badgeMat = new StandardMaterial(`badgeMat_${id}`, this.scene);
    badgeMat.emissiveColor = new Color3(1, 0.85, 0.35);
    badgeMat.disableLighting = true;
    const badgeMesh = MeshBuilder.CreateCylinder(
      `badge_${id}`,
      { diameterTop: 0.02, diameterBottom: 0.95, height: 2.35, tessellation: 4 },
      this.scene
    );
    badgeMesh.position.set(1.7, 12.6, 0.2);
    badgeMesh.material = badgeMat;
    badgeMesh.parent = hRoot;

    const badgeCross = MeshBuilder.CreateCylinder(
      `badgeCross_${id}`,
      { diameterTop: 0.02, diameterBottom: 0.95, height: 2.35, tessellation: 4 },
      this.scene
    );
    badgeCross.rotation.z = Math.PI / 2;
    badgeCross.material = badgeMat;
    badgeCross.parent = badgeMesh;

    const badgeCore = MeshBuilder.CreateSphere(`badgeCore_${id}`, { diameter: 0.72, segments: 8 }, this.scene);
    badgeCore.material = badgeMat;
    badgeCore.parent = badgeMesh;

    // HUGE Radiant 8-Point Filipino Capiz-Shell Golden Parol Star Lantern + Swaying Tassels!
    const parolStar = new TransformNode(`houseParol_${id}`, this.scene);
    parolStar.position.set(0, 12.6, 1.6);
    parolStar.scaling.setAll(1.42);
    parolStar.parent = hRoot;

    const pStarMat = new StandardMaterial(`pStarMat_${id}`, this.scene);
    pStarMat.emissiveTexture = this.textures.parolCapiz;
    pStarMat.emissiveColor = new Color3(1.0, 0.92, 0.48);
    pStarMat.disableLighting = true;

    const pRingMat = new StandardMaterial(`pRingMat_${id}`, this.scene);
    pRingMat.emissiveColor = new Color3(1.0, 0.45, 0.18);
    pRingMat.disableLighting = true;

    // 8 radiating illuminated Capiz star points (layered primary + secondary rays!)
    for (let pt = 0; pt < 8; pt++) {
      const ang = (pt / 8) * Math.PI * 2;
      const isMain = pt % 2 === 0;
      const ray = MeshBuilder.CreateCylinder(
        `parolPt_${id}_${pt}`,
        { diameterTop: 0.02, diameterBottom: isMain ? 0.72 : 0.48, height: isMain ? 1.85 : 1.35, tessellation: 4 },
        this.scene
      );
      const dist = isMain ? 0.85 : 0.62;
      ray.position.set(Math.sin(ang) * dist, Math.cos(ang) * dist, 0);
      ray.rotation.z = -ang;
      ray.scaling.z = 0.32;
      ray.material = pStarMat;
      ray.parent = parolStar;
    }

    const pCore = MeshBuilder.CreateSphere(`pCore_${id}`, { diameter: 1.1, segments: 12 }, this.scene);
    pCore.scaling.z = 0.42;
    pCore.material = pStarMat;
    pCore.parent = parolStar;

    const pRing = MeshBuilder.CreateTorus(`pRing_${id}`, { diameter: 3.3, thickness: 0.16, tessellation: 24 }, this.scene);
    pRing.rotation.x = Math.PI / 2;
    pRing.material = pRingMat;
    pRing.parent = parolStar;

    const parolTassels: Mesh[] = [];
    for (const tx of [-0.72, 0.72]) {
      const tassel = MeshBuilder.CreateCylinder(
        `pTassel_${id}_${tx}`,
        { diameterTop: 0.16, diameterBottom: 0.44, height: 1.65, tessellation: 6 },
        this.scene
      );
      tassel.position.set(tx, -2.05, 0);
      tassel.material = pStarMat;
      tassel.parent = parolStar;
      parolTassels.push(tassel);
    }

    parolStar.setEnabled(false);

    // Jagged Krampus Cursed Ice Crystal Shell sealing Frozen Chimneys (blast open with Star Blaster!)
    const iceCrystalCluster = new TransformNode(`houseIce_${id}`, this.scene);
    iceCrystalCluster.position.set(1.7, 10.6, 0.2);
    iceCrystalCluster.parent = hRoot;
    const iceMat = new StandardMaterial(`houseIceMat_${id}`, this.scene);
    iceMat.emissiveColor = new Color3(0.68, 0.24, 0.96);
    iceMat.diffuseColor = new Color3(0.45, 0.72, 1.0);
    iceMat.alpha = 0.88;
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const shard = MeshBuilder.CreateCylinder(
        `iceShard_${id}_${s}`,
        { diameterTop: 0.04, diameterBottom: 0.95, height: 3.1 + (s % 2) * 0.7, tessellation: 5 },
        this.scene
      );
      shard.position.set(Math.cos(ang) * 0.65, 0.7, Math.sin(ang) * 0.65);
      shard.rotation.z = -Math.cos(ang) * 0.42;
      shard.rotation.x = Math.sin(ang) * 0.42;
      shard.material = iceMat;
      shard.parent = iceCrystalCluster;
    }
    iceCrystalCluster.setEnabled(false);

    // Pulsing Crimson-Amber "Child Waking Up!" Urgent Countdown Ring around rooftop
    const urgentMat = new StandardMaterial(`houseUrgentMat_${id}`, this.scene);
    urgentMat.emissiveColor = new Color3(1.0, 0.34, 0.18);
    urgentMat.diffuseColor = Color3.Black();
    urgentMat.alpha = 0.85;
    urgentMat.disableLighting = true;
    const urgentRingMesh = MeshBuilder.CreateTorus(
      `houseUrgentRing_${id}`,
      { diameter: 7.4, thickness: 0.28, tessellation: 24 },
      this.scene
    );
    urgentRingMesh.position.set(1.7, 10.8, 0.2);
    urgentRingMesh.material = urgentMat;
    urgentRingMesh.isVisible = false;
    urgentRingMesh.parent = hRoot;

    return {
      id,
      root: hRoot,
      chimneyWorldPos: new Vector3(1.7, 10.1, 0.2),
      requestedGift: 'red_star',
      isParolBonus: false,
      isFrozen: false,
      isUrgent: false,
      delivered: false,
      beaconMesh,
      beaconMat,
      badgeMesh,
      badgeMat,
      iceCrystalCluster,
      urgentRingMesh,
      parolStar,
      parolTassels,
      windowMat: wallMat,
      smokePuffs,
      smokePhases
    };
  }

  /**
   * Sculpted Jagged Drooping Snow-Laden Spruce Pines (ThinInstanced — zero smooth traffic cones!)
   */
  private buildSculptedPineFlanks(): void {
    const trunkMat = new StandardMaterial('pineTrunkMat', this.scene);
    trunkMat.diffuseColor = new Color3(0.28, 0.17, 0.11);

    const boughMat = new StandardMaterial('pineNeedleMat', this.scene);
    boughMat.diffuseTexture = this.textures.pineNeedle;
    boughMat.diffuseColor = new Color3(0.9, 0.96, 1.0);
    boughMat.emissiveColor = new Color3(0.05, 0.11, 0.13);
    boughMat.specularColor = new Color3(0.24, 0.34, 0.48);

    for (let b = 0; b < 4; b++) {
      const block = new TransformNode(`pineBlock_${b}`, this.scene);
      block.position.z = b * 120 - 40;
      block.parent = this.root;

      const pTrunk = MeshBuilder.CreateCylinder(`trunkP_${b}`, { diameterTop: 0.52, diameterBottom: 0.88, height: 2.6, tessellation: 7 }, this.scene);
      pTrunk.material = trunkMat;
      pTrunk.parent = block;

      const pTier1 = createSculptedPineBoughTier(this.scene, `bough1P_${b}`, 5.6, 0.8, 4.4, 7, boughMat);
      pTier1.parent = block;

      const pTier2 = createSculptedPineBoughTier(this.scene, `bough2P_${b}`, 4.3, 0.6, 4.0, 7, boughMat);
      pTier2.parent = block;

      const pTier3 = createSculptedPineBoughTier(this.scene, `bough3P_${b}`, 2.9, 0.14, 3.6, 6, boughMat);
      pTier3.parent = block;

      const treesPerBlock = 32;
      const mTrunk = new Float32Array(treesPerBlock * 16);
      const mT1 = new Float32Array(treesPerBlock * 16);
      const mT2 = new Float32Array(treesPerBlock * 16);
      const mT3 = new Float32Array(treesPerBlock * 16);

      for (let i = 0; i < treesPerBlock; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const x = side * (28 + Math.random() * 40);
        const z = (i / treesPerBlock) * 120 + (Math.random() - 0.5) * 7;
        const sc = 0.85 + Math.random() * 0.9;
        const flankElev = Math.max(0, (Math.abs(x) - 26) / 94);
        const yOff = flankElev * flankElev * 22;

        const rot1 = Matrix.RotationY(Math.random() * Math.PI * 2);
        const rot2 = Matrix.RotationY(Math.random() * Math.PI * 2);
        const rot3 = Matrix.RotationY(Math.random() * Math.PI * 2);

        const place = (localY: number, rot: Matrix) =>
          Matrix.Scaling(sc, sc, sc).multiply(rot).multiply(Matrix.Translation(x, yOff + localY * sc, z));

        place(1.3, rot1).copyToArray(mTrunk, i * 16);
        place(3.8, rot1).copyToArray(mT1, i * 16);
        place(6.6, rot2).copyToArray(mT2, i * 16);
        place(9.2, rot3).copyToArray(mT3, i * 16);
      }

      pTrunk.thinInstanceSetBuffer('matrix', mTrunk, 16, true);
      pTier1.thinInstanceSetBuffer('matrix', mT1, 16, true);
      pTier2.thinInstanceSetBuffer('matrix', mT2, 16, true);
      pTier3.thinInstanceSetBuffer('matrix', mT3, 16, true);

      this.pineBlocks.push(block);
    }
  }

  /**
   * Snow-Capped Rocky Valley Cliffs & Snowy Boulders flanking Snowflake Village (direct og-image.jpg feel!)
   */
  private buildValleyCliffsAndBoulders(): void {
    const cliffMat = new StandardMaterial('valleyCliffMat', this.scene);
    cliffMat.diffuseTexture = this.textures.cliffRock;
    cliffMat.emissiveColor = new Color3(0.05, 0.08, 0.16);
    cliffMat.specularColor = new Color3(0.18, 0.25, 0.38);

    const cliffSnowMat = new StandardMaterial('cliffSnowCapMat', this.scene);
    cliffSnowMat.diffuseColor = new Color3(0.86, 0.92, 0.99);
    cliffSnowMat.emissiveColor = new Color3(0.08, 0.12, 0.22);
    cliffSnowMat.specularColor = new Color3(0.32, 0.42, 0.62);

    for (let b = 0; b < 3; b++) {
      const block = new TransformNode(`cliffBlock_${b}`, this.scene);
      block.position.z = b * 140 - 30;
      block.parent = this.root;

      for (const side of [-1, 1]) {
        // Multi-peak sculpted snowy alpine cliff crag (replaces flat low-poly trapezoid!)
        const cliff = MeshBuilder.CreatePolyhedron(`valleyCliff_${b}_${side}`, { type: 4, size: 10.5 }, this.scene);
        cliff.scaling = new Vector3(1.55, 1.35, 2.3);
        cliff.position.set(side * 58, 7.2, side > 0 ? 45 : 95);
        cliff.rotation.y = side * 0.45 + b;
        cliff.material = cliffMat;
        cliff.parent = block;

        const cragSpire = MeshBuilder.CreateCylinder(
          `valleyCragSpire_${b}_${side}`,
          { diameterTop: 2.2, diameterBottom: 15, height: 15, tessellation: 7 },
          this.scene
        );
        cragSpire.position.set(side * 60, 8.8, (side > 0 ? 45 : 95) + 8);
        cragSpire.rotation.y = b * 0.9;
        cragSpire.material = cliffMat;
        cragSpire.parent = block;

        const cliffCap = MeshBuilder.CreateSphere(`cliffSnowCap_${b}_${side}`, { diameter: 14.5, segments: 12 }, this.scene);
        cliffCap.scaling = new Vector3(1.5, 0.48, 2.2);
        cliffCap.position.set(side * 58, 13.5, side > 0 ? 45 : 95);
        cliffCap.rotation.y = side * 0.45 + b;
        cliffCap.material = cliffSnowMat;
        cliffCap.parent = block;

        // Snow-capped boulders tucked naturally along the pine tree line
        const boulder = MeshBuilder.CreatePolyhedron(`snowBoulder_${b}_${side}`, { type: 1, size: 2.1 }, this.scene);
        boulder.scaling = new Vector3(1.35, 0.72, 1.05);
        boulder.position.set(side * 30.5, 0.8, 30 + b * 25);
        boulder.material = cliffMat;
        boulder.parent = block;

        const boulderCap = MeshBuilder.CreateSphere(`boulderCap_${b}_${side}`, { diameter: 2.5, segments: 8 }, this.scene);
        boulderCap.scaling = new Vector3(1.25, 0.36, 0.96);
        boulderCap.position.set(side * 30.5, 1.55, 30 + b * 25);
        boulderCap.material = cliffSnowMat;
        boulderCap.parent = block;
      }

      this.cliffBlocks.push(block);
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

    house.isFrozen = !isParol && Math.random() < this.frozenChance;
    house.isUrgent = !house.isFrozen && Math.random() < this.urgentChance;
    house.iceCrystalCluster.setEnabled(house.isFrozen);
    house.urgentRingMesh.isVisible = house.isUrgent;

    const def = GIFTS[house.requestedGift];
    house.beaconMat.emissiveColor.set(def.rgb[0], def.rgb[1], def.rgb[2]);
    house.beaconMat.alpha = isParol ? 0.44 : 0.28;
    house.beaconMesh.isVisible = true;

    house.badgeMat.diffuseColor.set(def.rgb[0], def.rgb[1], def.rgb[2]);
    house.badgeMat.emissiveColor.set(def.rgb[0] * 1.1, def.rgb[1] * 1.1, def.rgb[2] * 1.1);
    house.badgeMesh.isVisible = !isParol; // Parol houses showcase the giant 8-point Capiz Parol star!

    house.parolStar.setEnabled(isParol);
    house.windowMat.emissiveColor.set(1.0, 0.86, 0.58);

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

  resetRoute(parolChance: number, frozenChance = 0, urgentChance = 0): void {
    this.parolChance = parolChance;
    this.frozenChance = frozenChance;
    this.urgentChance = urgentChance;
    this.nextHouseZ = 42;
    let prevLane = 2;
    for (let i = 0; i < this.houses.length; i++) {
      let lane = Math.floor(Math.random() * LANE_X.length);
      if (lane === prevLane) lane = (lane + 2) % LANE_X.length;
      prevLane = lane;
      this.configureHouse(this.houses[i], this.nextHouseZ, lane);
      // Guarantee house #2 is always a dazzling Golden Parol cottage so the Menu vista pops immediately!
      if (i === 1 && !this.houses[i].isParolBonus) {
        this.houses[i].isParolBonus = true;
        this.houses[i].isFrozen = false;
        this.houses[i].iceCrystalCluster.setEnabled(false);
        this.houses[i].requestedGift = 'golden_parol';
        this.houses[i].parolStar.setEnabled(true);
        this.houses[i].badgeMesh.isVisible = false;
        this.houses[i].beaconMat.emissiveColor.set(1.0, 0.78, 0.24);
        this.houses[i].beaconMat.alpha = 0.44;
      }
      this.nextHouseZ += HOUSE_Z_SPACING;
    }
    this.groundChunks.forEach((chunk, idx) => {
      chunk.position.z = idx * 320;
    });
    this.cobbleRoadChunks.forEach((chunk, idx) => {
      chunk.position.z = idx * 320;
    });
    this.riverChunks.forEach((chunk, idx) => {
      chunk.position.z = idx * 320;
    });
    this.horizonGroup.position.z = 0;
    for (let b = 0; b < this.pineBlocks.length; b++) {
      this.pineBlocks[b].position.z = b * 120 - 40;
    }
    for (let b = 0; b < this.cliffBlocks.length; b++) {
      this.cliffBlocks[b].position.z = b * 140 - 30;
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
    house.isUrgent = false;
    house.isFrozen = false;
    house.iceCrystalCluster.setEnabled(false);
    house.urgentRingMesh.isVisible = false;
    house.beaconMesh.isVisible = false;
    house.badgeMesh.isVisible = false;
    house.windowMat.emissiveColor.set(1.3, 1.1, 0.7);
  }

  shatterHouseIce(house: VillageHouseTarget): void {
    house.isFrozen = false;
    house.iceCrystalCluster.setEnabled(false);
  }

  getActiveHouses(): readonly VillageHouseTarget[] {
    return this.houses;
  }

  setWeatherVisuals(weather: WeatherMode, windX: number, krampusIntensity: number): void {
    this.currentWindX = windX;
    if (krampusIntensity > 0.15) {
      const k = Math.min(1, krampusIntensity);
      this.targetFogColor.set(0.055 + k * 0.18, 0.09 * (1 - k * 0.72), 0.22 + k * 0.08);
      this.targetFogDensity = 0.004 + k * 0.0028;
    } else if (weather === 'blizzard') {
      this.targetFogColor.set(0.11, 0.19, 0.34);
      this.targetFogDensity = 0.0064;
    } else if (weather === 'krampus_storm') {
      this.targetFogColor.set(0.12, 0.06, 0.22);
      this.targetFogDensity = 0.0054;
    } else {
      this.targetFogColor.set(0.052, 0.095, 0.21);
      this.targetFogDensity = 0.0036;
    }

    const blizzardFactor = weather === 'blizzard' ? 2.1 : 1.0;
    this.snowSystem.emitRate = Math.floor(230 * blizzardFactor);
    this.snowSystem.gravity.set(windX * 1.45, -5.0 * blizzardFactor, -4);
  }

  setQuality(quality: QualityLevel): void {
    if (quality === 'low') {
      this.snowSystem.emitRate = 100;
    } else if (quality === 'medium') {
      this.snowSystem.emitRate = 230;
    } else {
      this.snowSystem.emitRate = 390;
    }
  }

  update(dt: number, time: number, sleighZ: number, beaconBoostMult: number): void {
    for (const chunk of this.groundChunks) {
      if (chunk.position.z < sleighZ - 190) {
        chunk.position.z += 640;
      }
    }
    for (const chunk of this.cobbleRoadChunks) {
      if (chunk.position.z < sleighZ - 190) chunk.position.z += 640;
    }
    for (const chunk of this.riverChunks) {
      if (chunk.position.z < sleighZ - 190) chunk.position.z += 640;
    }
    this.horizonGroup.position.z = sleighZ;
    this.snowEmitter.position.set(0, 0, sleighZ + 12);

    Color3.LerpToRef(this.scene.fogColor, this.targetFogColor, Math.min(1, dt * 2.5), this.scene.fogColor);
    this.scene.fogDensity += (this.targetFogDensity - this.scene.fogDensity) * Math.min(1, dt * 2.5);
    this.scene.clearColor.set(this.scene.fogColor.r * 0.78, this.scene.fogColor.g * 0.78, this.scene.fogColor.b * 0.88, 1);

    this.auroraRibbons.forEach((ribbon, idx) => {
      ribbon.position.y = Math.sin(time * (0.48 + idx * 0.16) + idx * 1.1) * 4.2;
      ribbon.position.x = Math.cos(time * (0.26 + idx * 0.1)) * 16;
    });

    this.cloudLayers.forEach((cloud, idx) => {
      cloud.position.x += Math.sin(time * 0.12 + idx) * dt * 0.6;
    });

    for (const block of this.pineBlocks) {
      if (block.position.z < sleighZ - 140) block.position.z += 4 * 120;
    }
    for (const block of this.cliffBlocks) {
      if (block.position.z < sleighZ - 150) block.position.z += 3 * 140;
    }
    for (const pt of this.plazaTrees) {
      if (pt.root.position.z < sleighZ - 42) pt.root.position.z += 4 * 95;
      pt.star.rotation.y += dt * 1.8;
    }
    for (const lamp of this.streetLamps) {
      if (lamp.position.z < sleighZ - 26) lamp.position.z += 14 * 30;
    }

    // Move warm golden Parol PointLight onto the closest upcoming Golden Parol cottage!
    let closestParolHouse: VillageHouseTarget | null = null;
    let closestParolDist = Infinity;

    for (const house of this.houses) {
      if (house.root.position.z < sleighZ - 34) {
        const lane = Math.floor(Math.random() * LANE_X.length);
        this.configureHouse(house, this.nextHouseZ, lane);
        this.nextHouseZ += HOUSE_Z_SPACING;
      } else {
        if (!house.delivered) {
          house.badgeMesh.rotation.y += dt * 2.3;
          house.badgeMesh.rotation.x += dt * 0.8;
          house.badgeMesh.position.y = 12.6 + Math.sin(time * 3.4 + house.id) * 0.48;
          house.beaconMesh.scaling.x = beaconBoostMult;
          house.beaconMesh.scaling.z = beaconBoostMult;
          if (house.isFrozen) {
            house.iceCrystalCluster.rotation.y += dt * 1.1;
          }
          if (house.isUrgent) {
            const pulse = 0.75 + Math.abs(Math.sin(time * 7.5 + house.id)) * 0.45;
            house.urgentRingMesh.scaling.set(pulse, 1, pulse);
            house.urgentRingMesh.position.y = 10.9 + Math.sin(time * 6 + house.id) * 0.3;
          }
        }
        if (house.isParolBonus) {
          const dz = house.root.position.z - sleighZ;
          if (dz > -10 && dz < closestParolDist) {
            closestParolDist = dz;
            closestParolHouse = house;
          }
          house.parolStar.rotation.y = Math.sin(time * 1.3 + house.id) * 0.32;
          house.parolTassels.forEach((t, ti) => {
            t.rotation.z = Math.sin(time * 3.8 + house.id + ti) * 0.24;
          });
        }
        for (let s = 0; s < house.smokePuffs.length; s++) {
          const p = (house.smokePhases[s] + time * 0.38) % 1;
          const puff = house.smokePuffs[s];
          puff.position.set(1.7 + this.currentWindX * 0.34 * p, 10.4 + p * 5.0, 0.2 + Math.sin(time + s) * 0.3);
          puff.scaling.setAll(0.5 + p * 1.25);
        }
      }
    }

    if (closestParolHouse) {
      this.parolGlowLight.position.set(
        closestParolHouse.root.position.x,
        13.5,
        closestParolHouse.root.position.z + 1.5
      );
      this.parolGlowLight.intensity = 2.4 + Math.sin(time * 5) * 0.35;
    }
  }

  dispose(): void {
    this.snowSystem.dispose();
    this.parolGlowLight.dispose();
    this.root.dispose(false, true);
  }
}
