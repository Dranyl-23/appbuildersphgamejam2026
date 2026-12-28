import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import '@babylonjs/core/Particles/particleSystemComponent';

import { GIFTS, REGULAR_GIFT_KINDS, type GiftKind } from '../data/gifts';
import type { WeatherMode } from '../data/missions';
import type { QualityLevel } from '../core/GameState';
import { buildSculptedGiftMesh, type SculptedGiftRig } from '../graphics/GiftMeshBuilder';
import type { ModelManager } from '../graphics/ModelManager';
import type { ProceduralTexturePack } from '../graphics/ProceduralTextures';

export interface VillageHouseTarget {
  id: number;
  root: TransformNode;
  fallbackBody: TransformNode;
  chimneyWorldPos: Vector3;
  requestedGift: GiftKind;
  isParolBonus: boolean;
  isFrozen: boolean;
  isUrgent: boolean;
  delivered: boolean;
  respawnTimer: number;
  beaconMesh: Mesh;
  beaconMat: StandardMaterial;
  badgeHolder: TransformNode;
  badgeGiftRig: SculptedGiftRig;
  badgeRing: Mesh;
  badgeRingMat: StandardMaterial;
  iceCrystalCluster: TransformNode;
  urgentRingMesh: Mesh;
  parolStar: TransformNode;
  parolTassels: Mesh[];
  windowMat: StandardMaterial;
  smokePuffs: Mesh[];
  smokePhases: number[];
}

export const ARENA_PLAYABLE_RADIUS = 114;

/**
 * 360-Degree Open-World Filipino Christmas Barrio & Snowflake Plaza Arena:
 * - Heart of the plaza (0,0,0): Colossal Real 3D Flocked Christmas Tree crowned with a Giant Rotating
 *   San Fernando Capiz Parol Star + warm golden plaza lanterns!
 * - North Landmark (0, 62): Authentic Real 3D Baroque Simbang Gabi Church (`simbang-church.glb`)!
 * - 18 Real 3D Houses arranged in 2 walkable/flyable rings around the circular cobblestone plaza:
 *   alternating Filipino Bahay-na-Bato Ancestral Houses (`bahay-na-bato.glb`) & Snowy Christmas Cottages
 *   (`village-house.glb`) with live chimney beacons, Frozen Cursed Ice shells, Urgent countdown rings,
 *   and dynamic request respawning so the entire 360° barrio stays alive!
 * - Ringed by Real 3D Flocked Christmas Pines (`christmas-tree.glb`), Classic Snowmen (`snowman.glb`),
 *   360° Jagged Alpine Peaks, Cratered Full Moon, and Silky Aurora Borealis Curtains!
 */
export class SnowflakeVillage {
  private readonly root: TransformNode;
  private readonly horizonGroup: TransformNode;
  private readonly auroraRibbons: Mesh[] = [];
  private readonly cloudLayers: Mesh[] = [];
  private readonly houses: VillageHouseTarget[] = [];
  private readonly centralParolStar: TransformNode;
  private readonly plazaTreeHolder: TransformNode;
  private readonly churchHolder: TransformNode;
  private readonly forestHolders: { holder: TransformNode; fallback: TransformNode; isSnowman: boolean }[] = [];
  private readonly smokeMat: StandardMaterial;
  private readonly parolGlowLight: PointLight;
  private readonly plazaWarmLight: PointLight;
  private readonly churchWarmLight: PointLight;
  private readonly snowSystem: ParticleSystem;
  private readonly snowEmitter: Mesh;
  readonly shadowReceivers: Mesh[] = [];

  private houseIdSeq = 1;
  private parolChance = 0.2;
  private frozenChance = 0;
  private urgentChance = 0;
  private currentWindX = 0;

  private targetFogColor = new Color3(0.038, 0.068, 0.165);
  private targetFogDensity = 0.0024;

  constructor(
    private readonly scene: Scene,
    private readonly textures: ProceduralTexturePack,
    private readonly models?: ModelManager
  ) {
    this.root = new TransformNode('villageArenaRoot', scene);

    scene.clearColor = new Color4(0.025, 0.048, 0.125, 1);
    scene.fogMode = 2; // FOGMODE_EXP2
    scene.fogColor = this.targetFogColor.clone();
    scene.fogDensity = this.targetFogDensity;

    this.smokeMat = new StandardMaterial('chimneySmokeMat', scene);
    this.smokeMat.diffuseTexture = textures.softSmoke;
    this.smokeMat.opacityTexture = textures.softSmoke;
    this.smokeMat.emissiveColor = new Color3(0.45, 0.54, 0.68);
    this.smokeMat.alpha = 0.44;
    this.smokeMat.disableLighting = true;

    // Warm Golden PointLights anchoring the Grand Plaza & Simbang Gabi Church!
    this.plazaWarmLight = new PointLight('plazaTreeLight', new Vector3(0, 18, 0), scene);
    this.plazaWarmLight.diffuse = new Color3(1.0, 0.74, 0.3);
    this.plazaWarmLight.intensity = 1.45;
    this.plazaWarmLight.range = 62;
    this.plazaWarmLight.parent = this.root;

    this.churchWarmLight = new PointLight('simbangChurchLight', new Vector3(0, 16, 56), scene);
    this.churchWarmLight.diffuse = new Color3(1.0, 0.7, 0.28);
    this.churchWarmLight.intensity = 1.35;
    this.churchWarmLight.range = 52;
    this.churchWarmLight.parent = this.root;

    this.parolGlowLight = new PointLight('parolBeaconLight', new Vector3(0, 14, 48), scene);
    this.parolGlowLight.diffuse = new Color3(1.0, 0.76, 0.28);
    this.parolGlowLight.intensity = 1.3;
    this.parolGlowLight.range = 34;
    this.parolGlowLight.parent = this.root;

    // --- 1. 360° SCULPTED BOWL SNOW VALLEY FLOOR (Rich Moonlit Winter Blue, No Whiteout!) ---
    const snowMat = new StandardMaterial('snowValleyMat', scene);
    snowMat.diffuseTexture = textures.snowDiffuse;
    snowMat.bumpTexture = textures.snowBump;
    snowMat.bumpTexture.level = 0.65;
    snowMat.diffuseColor = new Color3(0.42, 0.54, 0.74);
    snowMat.emissiveColor = new Color3(0.015, 0.032, 0.075);
    snowMat.specularColor = new Color3(0.22, 0.34, 0.54);
    snowMat.specularPower = 80;

    const terrain = this.createCircularSnowValley(snowMat);
    terrain.receiveShadows = true;
    terrain.parent = this.root;
    this.shadowReceivers.push(terrain);

    // --- 2. CIRCULAR COBBLESTONE PLAZA RING ROAD (Jeepney Track @ radius 36m!) & FROZEN POND ---
    const roadMat = new PBRMaterial('plazaCobbleRingPbr', scene);
    roadMat.albedoTexture = textures.cobblePath;
    roadMat.albedoColor = new Color3(0.75, 0.72, 0.68);
    roadMat.metallic = 0.08;
    roadMat.roughness = 0.76;
    roadMat.backFaceCulling = false;

    const ringOuter = 40.5;
    const ringInner = 31.5;
    const roadInnerPts: Vector3[] = [];
    const roadOuterPts: Vector3[] = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      roadInnerPts.push(new Vector3(Math.cos(a) * ringInner, 0.12, Math.sin(a) * ringInner));
      roadOuterPts.push(new Vector3(Math.cos(a) * ringOuter, 0.12, Math.sin(a) * ringOuter));
    }
    const plazaLoopRoad = MeshBuilder.CreateRibbon(
      'plazaLoopRoad',
      { pathArray: [roadInnerPts, roadOuterPts] },
      scene
    );
    plazaLoopRoad.material = roadMat;
    plazaLoopRoad.receiveShadows = true;
    plazaLoopRoad.parent = this.root;

    // Central illuminated cobblestone plaza disc
    const plazaDisc = MeshBuilder.CreateDisc('centralPlazaDisc', { radius: 18, tessellation: 40 }, scene);
    plazaDisc.rotation.x = Math.PI / 2;
    plazaDisc.position.y = 0.1;
    plazaDisc.material = roadMat;
    plazaDisc.receiveShadows = true;
    plazaDisc.parent = this.root;

    // Deep Reflective Midnight Sapphire Ice Skating Pond on South-East Plaza Flank
    const iceMat = new PBRMaterial('frozenPondPbr', scene);
    iceMat.albedoColor = new Color3(0.14, 0.28, 0.48);
    iceMat.metallic = 0.32;
    iceMat.roughness = 0.14;
    iceMat.emissiveColor = new Color3(0.012, 0.035, 0.08);
    iceMat.clearCoat.isEnabled = true;
    iceMat.clearCoat.intensity = 0.85;
    iceMat.backFaceCulling = false;

    const icePond = MeshBuilder.CreateDisc('frozenSkatingPond', { radius: 14, tessellation: 36 }, scene);
    icePond.rotation.x = Math.PI / 2;
    icePond.position.set(22, 0.14, -22);
    icePond.material = iceMat;
    icePond.parent = this.root;

    // Soft Snowy Bank Rim framing the Skating Pond naturally into the terrain
    const pondRim = MeshBuilder.CreateTorus(
      'frozenPondRim',
      { diameter: 28.4, thickness: 1.5, tessellation: 36 },
      scene
    );
    pondRim.scaling.y = 0.28;
    pondRim.position.set(22, 0.12, -22);
    pondRim.material = snowMat;
    pondRim.parent = this.root;

    // --- 3. 360° SKY DOME, FULL MOON, AURORA CURTAINS & ALPINE MOUNTAIN RING ---
    this.horizonGroup = new TransformNode('horizonGroup', scene);
    this.horizonGroup.parent = this.root;
    this.buildSkyAndAlpineRing();

    // --- 4. GRAND PLAZA CENTERPIECE: GIANT FLOCKED CHRISTMAS TREE + SAN FERNANDO CAPIZ PAROL ---
    this.plazaTreeHolder = new TransformNode('grandPlazaTreeHolder', scene);
    this.plazaTreeHolder.parent = this.root;
    this.centralParolStar = this.buildGrandPlazaCenterpiece();

    // --- 5. NORTH LANDMARK: BAROQUE SIMBANG GABI CHURCH (0, 0, 64) ---
    this.churchHolder = new TransformNode('simbangChurchHolder', scene);
    this.churchHolder.position.set(0, 0, 66);
    this.churchHolder.rotation.y = Math.PI; // Faces South directly into the Plaza!
    this.churchHolder.parent = this.root;
    this.buildSimbangGabiLandmark();

    // --- 6. 18 BARRIO TARGET HOUSES (BAHAY-NA-BATO & CHRISTMAS COTTAGES IN 360° RINGS!) ---
    const houseCoords: { x: number; z: number; yaw: number; isBahay: boolean }[] = [];
    // Inner Ring (8 houses around radius ~52m, leaving North gap open for Simbang Gabi Church!)
    const innerAngles = [0.42, 1.02, 2.12, 2.72, 3.45, 4.18, 4.92, 5.72];
    innerAngles.forEach((ang, idx) => {
      const r = 52 + (idx % 2) * 4;
      houseCoords.push({
        x: Math.cos(ang) * r,
        z: Math.sin(ang) * r,
        yaw: Math.atan2(-Math.cos(ang), -Math.sin(ang)),
        isBahay: idx % 2 === 0
      });
    });
    // Outer Ring (10 houses around radius ~84m)
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + 0.25;
      const r = 82 + (i % 2) * 8;
      houseCoords.push({
        x: Math.cos(ang) * r,
        z: Math.sin(ang) * r,
        yaw: Math.atan2(-Math.cos(ang), -Math.sin(ang)),
        isBahay: i % 2 === 1
      });
    }

    houseCoords.forEach((cfg) => {
      this.houses.push(this.createBarrioHouse(cfg.x, cfg.z, cfg.yaw, cfg.isBahay));
    });

    // --- 7. OUTSKIRT FLOCKED CHRISTMAS FOREST, SNOWMEN & PLAZA STREET LAMPS ---
    this.buildBarrioForestAndLamps();

    // --- 8. ATMOSPHERIC SNOWFALL FOLLOWING SANTA ---
    this.snowEmitter = MeshBuilder.CreateBox('snowEmitter', { size: 0.2 }, scene);
    this.snowEmitter.isVisible = false;
    this.snowEmitter.parent = this.root;

    this.snowSystem = new ParticleSystem('snowParticles', 1200, scene);
    this.snowSystem.particleTexture = textures.softSnow;
    this.snowSystem.emitter = this.snowEmitter;
    this.snowSystem.minEmitBox = new Vector3(-55, 28, -55);
    this.snowSystem.maxEmitBox = new Vector3(55, 40, 55);
    this.snowSystem.color1 = new Color4(0.96, 0.99, 1, 0.85);
    this.snowSystem.color2 = new Color4(0.76, 0.9, 1, 0.52);
    this.snowSystem.colorDead = new Color4(0.7, 0.85, 1, 0);
    this.snowSystem.minSize = 0.09;
    this.snowSystem.maxSize = 0.28;
    this.snowSystem.minLifeTime = 2.4;
    this.snowSystem.maxLifeTime = 4.4;
    this.snowSystem.emitRate = 280;
    this.snowSystem.gravity = new Vector3(0, -4.4, 0);
    this.snowSystem.direction1 = new Vector3(-2.0, -5.0, -2.0);
    this.snowSystem.direction2 = new Vector3(2.0, -7.2, 2.0);
    this.snowSystem.start();

    this.resetRoute(0.22);
    void this.hydrateGlbModels();
  }

  /**
   * Asynchronously swaps in all real 20,000-triangle CC0 `.glb` architectural & nature models
   * (`simbang-church.glb`, `bahay-na-bato.glb`, `village-house.glb`, `christmas-tree.glb`, `snowman.glb`)!
   */
  private async hydrateGlbModels(): Promise<void> {
    if (!this.models) return;
    await this.models.preload(['simbang_church', 'bahay_na_bato', 'village_house', 'christmas_tree', 'snowman']);

    // 1. Central Giant Flocked Christmas Tree (24m tall!)
    const giantTree = this.models.instantiate('christmas_tree', {
      name: 'glbGrandPlazaTree',
      targetHeight: 24,
      groundAtY0: true,
      parent: this.plazaTreeHolder
    });
    if (giantTree) {
      this.plazaTreeHolder.getChildTransformNodes(true).forEach((n) => {
        if (n.name === 'plazaFallbackTree') n.setEnabled(false);
      });
    }

    // 2. North Landmark: Authentic Baroque Simbang Gabi Church (23m tall!)
    const church = this.models.instantiate('simbang_church', {
      name: 'glbSimbangChurch',
      targetHeight: 23,
      groundAtY0: true,
      parent: this.churchHolder
    });
    if (church) {
      this.churchHolder.getChildTransformNodes(true).forEach((n) => {
        if (n.name === 'churchFallback') n.setEnabled(false);
      });
    }

    // 3. All 18 Target Houses: Real Bahay-na-Bato Ancestral Houses & Christmas Village Cottages!
    this.houses.forEach((h, idx) => {
      const key = idx % 2 === 0 ? 'bahay_na_bato' : 'village_house';
      const inst = this.models!.instantiate(key, {
        name: `glbHouse_${h.id}`,
        targetHeight: 9.8,
        groundAtY0: true,
        emissiveTint: [0.035, 0.028, 0.022],
        parent: h.root
      });
      if (inst) {
        h.fallbackBody.setEnabled(false);
      }
    });

    // 4. Outskirt Real Flocked Trees & Classic Snowmen!
    this.forestHolders.forEach((entry, idx) => {
      const key = entry.isSnowman ? 'snowman' : 'christmas_tree';
      const h = entry.isSnowman ? 4.2 : 10.5 + (idx % 4) * 2.4;
      const inst = this.models!.instantiate(key, {
        name: `glbProp_${idx}`,
        targetHeight: h,
        groundAtY0: true,
        parent: entry.holder
      });
      if (inst) {
        entry.fallback.setEnabled(false);
      }
    });
  }

  private sampleTerrainHeight(x: number, z: number): number {
    const r = Math.hypot(x, z);
    if (r > 102) {
      const flank = (r - 102) / 68;
      const ridge = Math.sin(Math.atan2(z, x) * 9) * 3.8 + Math.cos(r * 0.14) * 1.8;
      return flank * flank * 26 + flank * (3.2 + ridge);
    }
    if (r > 42) {
      return Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.28;
    }
    return 0;
  }

  private createCircularSnowValley(mat: StandardMaterial): Mesh {
    const mesh = MeshBuilder.CreateGround('snowValleyArena', { width: 340, height: 340, subdivisions: 56, updatable: true }, this.scene);
    const pos = mesh.getVerticesData(VertexBuffer.PositionKind);
    if (pos) {
      for (let i = 0; i < pos.length; i += 3) {
        pos[i + 1] = this.sampleTerrainHeight(pos[i], pos[i + 2]);
      }
      mesh.updateVerticesData(VertexBuffer.PositionKind, pos);
      mesh.createNormals(true);
    }
    mesh.material = mat;
    return mesh;
  }

  private buildSkyAndAlpineRing(): void {
    const skyMat = new StandardMaterial('skyDomeMat', this.scene);
    skyMat.emissiveTexture = this.textures.skyDome;
    skyMat.diffuseColor = Color3.Black();
    skyMat.backFaceCulling = false;
    skyMat.disableLighting = true;
    skyMat.fogEnabled = false;
    const skyDome = MeshBuilder.CreateSphere('nightSkyDome', { diameter: 760, segments: 24 }, this.scene);
    skyDome.material = skyMat;
    skyDome.parent = this.horizonGroup;

    // Crisp Cratered Full Moon + Soft Halo
    const moonMat = new StandardMaterial('craterMoonMat', this.scene);
    moonMat.emissiveTexture = this.textures.moon;
    moonMat.opacityTexture = this.textures.moon;
    moonMat.emissiveColor = Color3.Black();
    moonMat.diffuseColor = Color3.Black();
    moonMat.disableLighting = true;
    moonMat.fogEnabled = false;
    const moon = MeshBuilder.CreateDisc('winterMoon', { radius: 22, tessellation: 44 }, this.scene);
    moon.position.set(-70, 96, 260);
    moon.billboardMode = 7;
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
    const haloDisc = MeshBuilder.CreateDisc('moonHaloDisc', { radius: 52, tessellation: 28 }, this.scene);
    haloDisc.position.set(-70, 96, 266);
    haloDisc.billboardMode = 7;
    haloDisc.material = haloMat;
    haloDisc.parent = this.horizonGroup;

    // 360° Silky Aurora Borealis Ring Curtains Overhead!
    const auroraTints: [number, number, number][] = [
      [0.32, 1.0, 0.86],
      [0.42, 0.76, 1.0],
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
      const segs = 48;
      const rad = 185 + idx * 24;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const wobble = Math.sin(a * 3 + idx * 1.4) * 18;
        const r = rad + wobble;
        const yBase = 62 + idx * 10 + Math.cos(a * 4 + idx) * 8;
        pathBot.push(new Vector3(Math.cos(a) * r, yBase, Math.sin(a) * r));
        pathTop.push(new Vector3(Math.cos(a) * (r + 12), yBase + 46, Math.sin(a) * (r + 12)));
      }
      const ribbon = MeshBuilder.CreateRibbon(`auroraRibbon_${idx}`, { pathArray: [pathBot, pathTop] }, this.scene);
      ribbon.material = mat;
      ribbon.parent = this.horizonGroup;
      this.auroraRibbons.push(ribbon);
    });

    // 360° Full-Panorama Jagged Snowy Alpine Mountain Ring!
    const mtnMat = new StandardMaterial('alpineRidgeMat', this.scene);
    mtnMat.diffuseTexture = this.textures.mountainRock;
    mtnMat.emissiveColor = new Color3(0.055, 0.1, 0.22);
    mtnMat.specularColor = new Color3(0.2, 0.28, 0.44);
    mtnMat.backFaceCulling = false;

    const buildRingRange = (name: string, radius: number, scale: number, seed: number) => {
      const segs = 96;
      const basePath: Vector3[] = [];
      const midPath: Vector3[] = [];
      const peakPath: Vector3[] = [];
      const backPath: Vector3[] = [];

      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        const h1 = Math.pow(Math.abs(Math.sin(a * 7 + seed)), 1.3) * 46;
        const h2 = Math.pow(Math.abs(Math.cos(a * 15 + seed * 2)), 1.45) * 22;
        const h3 = Math.abs(Math.sin(a * 29 + seed)) * 9;
        const height = Math.max(14, (16 + h1 + h2 + h3) * scale);

        basePath.push(new Vector3(cos * (radius - 28), -3, sin * (radius - 28)));
        midPath.push(new Vector3(cos * (radius - 10), height * 0.52, sin * (radius - 10)));
        peakPath.push(new Vector3(cos * radius, height, sin * radius));
        backPath.push(new Vector3(cos * (radius + 32), -3, sin * (radius + 32)));
      }
      const range = MeshBuilder.CreateRibbon(name, { pathArray: [basePath, midPath, peakPath, backPath] }, this.scene);
      range.material = mtnMat;
      range.parent = this.horizonGroup;
    };

    buildRingRange('alpineRingFront', 188, 0.85, 1.1);
    buildRingRange('alpineRingBack', 238, 1.25, 4.3);
  }

  private buildGrandPlazaCenterpiece(): TransformNode {
    // Immediate fallback spruce while `christmas-tree.glb` loads asynchronously
    const fallback = new TransformNode('plazaFallbackTree', this.scene);
    fallback.parent = this.plazaTreeHolder;

    const boughMat = new StandardMaterial('plazaFallbackBoughMat', this.scene);
    boughMat.diffuseTexture = this.textures.pineNeedle;
    boughMat.emissiveColor = new Color3(0.05, 0.12, 0.1);

    const cone = MeshBuilder.CreateCylinder('plazaFallbackCone', { diameterTop: 0.4, diameterBottom: 13, height: 22, tessellation: 12 }, this.scene);
    cone.position.y = 11.5;
    cone.material = boughMat;
    cone.parent = fallback;

    // Giant Glowing 8-Point San Fernando Capiz Parol Star crowning the Plaza Tree (y = 25.6m)!
    const parolRoot = new TransformNode('giantSanFernandoParol', this.scene);
    parolRoot.position.set(0, 25.6, 0);
    parolRoot.parent = this.plazaTreeHolder;

    const pStarMat = new StandardMaterial('giantParolStarMat', this.scene);
    pStarMat.emissiveTexture = this.textures.parolCapiz;
    pStarMat.emissiveColor = new Color3(1.0, 0.9, 0.44);
    pStarMat.disableLighting = true;

    const pRingMat = new StandardMaterial('giantParolRingMat', this.scene);
    pRingMat.emissiveColor = new Color3(1.0, 0.36, 0.18);
    pRingMat.disableLighting = true;

    for (let pt = 0; pt < 8; pt++) {
      const ang = (pt / 8) * Math.PI * 2;
      const isMain = pt % 2 === 0;
      const ray = MeshBuilder.CreateCylinder(
        `giantParolPt_${pt}`,
        { diameterTop: 0.04, diameterBottom: isMain ? 1.35 : 0.9, height: isMain ? 3.5 : 2.5, tessellation: 4 },
        this.scene
      );
      const dist = isMain ? 1.65 : 1.18;
      ray.position.set(Math.sin(ang) * dist, Math.cos(ang) * dist, 0);
      ray.rotation.z = -ang;
      ray.scaling.z = 0.36;
      ray.material = pStarMat;
      ray.parent = parolRoot;
    }

    const ring = MeshBuilder.CreateTorus('giantParolOuterRing', { diameter: 6.4, thickness: 0.28, tessellation: 32 }, this.scene);
    ring.rotation.x = Math.PI / 2;
    ring.material = pRingMat;
    ring.parent = parolRoot;

    // Glowing Festive Warm Light Ring encircling the Plaza Tree base
    const spillMat = new StandardMaterial('plazaCenterGlowMat', this.scene);
    spillMat.emissiveTexture = this.textures.softSparkle;
    spillMat.opacityTexture = this.textures.softSparkle;
    spillMat.emissiveColor = new Color3(1.0, 0.78, 0.28);
    spillMat.alpha = 0.56;
    spillMat.alphaMode = 1;
    spillMat.disableLighting = true;
    const glowDisc = MeshBuilder.CreateDisc('plazaCenterSpill', { radius: 22, tessellation: 24 }, this.scene);
    glowDisc.rotation.x = Math.PI / 2;
    glowDisc.position.y = 0.2;
    glowDisc.material = spillMat;
    glowDisc.parent = this.plazaTreeHolder;

    return parolRoot;
  }

  private buildSimbangGabiLandmark(): void {
    const fallback = new TransformNode('churchFallback', this.scene);
    fallback.parent = this.churchHolder;
    const mat = new StandardMaterial('churchFallbackMat', this.scene);
    mat.diffuseTexture = this.textures.cottageWall;
    mat.emissiveTexture = this.textures.cottageEmissive;
    mat.emissiveColor = new Color3(0.95, 0.82, 0.56);
    const box = MeshBuilder.CreateBox('churchFallbackBox', { width: 15, height: 14, depth: 12 }, this.scene);
    box.position.y = 7;
    box.material = mat;
    box.parent = fallback;

    // Glowing Golden Cross & Warm Cathedral Light Pool
    const crossMat = new StandardMaterial('churchCrossMat', this.scene);
    crossMat.emissiveColor = new Color3(1.0, 0.88, 0.42);
    crossMat.disableLighting = true;
    const vBar = MeshBuilder.CreateBox('churchCrossV', { width: 0.45, height: 3.4, depth: 0.45 }, this.scene);
    vBar.position.set(0, 24.4, 0);
    vBar.material = crossMat;
    vBar.parent = this.churchHolder;
    const hBar = MeshBuilder.CreateBox('churchCrossH', { width: 2.2, height: 0.45, depth: 0.45 }, this.scene);
    hBar.position.set(0, 25.0, 0);
    hBar.material = crossMat;
    hBar.parent = this.churchHolder;
  }

  private createBarrioHouse(x: number, z: number, yaw: number, _isBahay: boolean): VillageHouseTarget {
    const id = this.houseIdSeq++;
    const groundY = this.sampleTerrainHeight(x, z);
    const hRoot = new TransformNode(`house_${id}`, this.scene);
    hRoot.position.set(x, groundY - 0.22, z);
    hRoot.rotation.y = yaw;
    hRoot.parent = this.root;

    // Clean warm fallback cottage while real `.glb` Bahay-na-Bato / Christmas Cottage loads
    const fallbackBody = new TransformNode(`houseFallback_${id}`, this.scene);
    fallbackBody.parent = hRoot;

    const wallMat = new StandardMaterial(`houseWallMat_${id}`, this.scene);
    wallMat.diffuseTexture = this.textures.cottageWall;
    wallMat.emissiveTexture = this.textures.cottageEmissive;
    wallMat.emissiveColor = new Color3(1.0, 0.86, 0.58);

    const base = MeshBuilder.CreateBox(`houseBase_${id}`, { width: 8.4, height: 6.4, depth: 7.4 }, this.scene);
    base.position.y = 3.2;
    base.material = wallMat;
    base.parent = fallbackBody;

    // Warm Golden Window Glow Pool on Snow beneath every house!
    const spillMat = new StandardMaterial(`houseSpillMat_${id}`, this.scene);
    spillMat.emissiveTexture = this.textures.softSparkle;
    spillMat.opacityTexture = this.textures.softSparkle;
    spillMat.emissiveColor = new Color3(1.0, 0.72, 0.28);
    spillMat.alpha = 0.44;
    spillMat.alphaMode = 1;
    spillMat.disableLighting = true;
    const snowSpill = MeshBuilder.CreateDisc(`houseSnowSpill_${id}`, { radius: 9.8, tessellation: 18 }, this.scene);
    snowSpill.rotation.x = Math.PI / 2;
    snowSpill.position.set(0, 0.16, 0);
    snowSpill.material = spillMat;
    snowSpill.parent = hRoot;

    // Rising Smoke Puffs
    const smokePuffs: Mesh[] = [];
    const smokePhases: number[] = [];
    for (let s = 0; s < 3; s++) {
      const puff = MeshBuilder.CreateSphere(`smoke_${id}_${s}`, { diameter: 0.9, segments: 8 }, this.scene);
      puff.material = this.smokeMat;
      puff.parent = hRoot;
      smokePuffs.push(puff);
      smokePhases.push(s / 3);
    }

    // Soft Additive Moonlight Delivery Beacon Shaft (no harsh murky gray cylinder!)
    const beaconMat = new StandardMaterial(`beaconMat_${id}`, this.scene);
    beaconMat.emissiveTexture = this.textures.beaconBeam;
    beaconMat.opacityTexture = this.textures.beaconBeam;
    beaconMat.emissiveColor = new Color3(1, 0.3, 0.3);
    beaconMat.diffuseColor = Color3.Black();
    beaconMat.alpha = 0.22;
    beaconMat.alphaMode = 1; // ALPHA_ADD for luminous atmospheric light shaft
    beaconMat.backFaceCulling = false;
    beaconMat.disableLighting = true;
    beaconMat.fogEnabled = false;

    const beaconMesh = MeshBuilder.CreateCylinder(
      `beacon_${id}`,
      { diameterTop: 2.2, diameterBottom: 0.9, height: 9.2, tessellation: 18 },
      this.scene
    );
    beaconMesh.position.set(0, 14.4, 0);
    beaconMesh.material = beaconMat;
    beaconMesh.parent = hRoot;

    // Sculpted 3D Floating Wrapped Gift Marker framed inside a Glowing Filigree Halo Ring!
    const badgeHolder = new TransformNode(`badgeHolder_${id}`, this.scene);
    badgeHolder.position.set(0, 12.6, 0);
    badgeHolder.parent = hRoot;

    const badgeGiftRig = buildSculptedGiftMesh(this.scene, this.textures, {
      namePrefix: `houseBadgeGift_${id}`,
      size: 1.55,
      detailed: true
    });
    badgeGiftRig.root.parent = badgeHolder;

    const badgeRingMat = new StandardMaterial(`badgeRingMat_${id}`, this.scene);
    badgeRingMat.emissiveColor = new Color3(1, 0.85, 0.35);
    badgeRingMat.diffuseColor = Color3.Black();
    badgeRingMat.alpha = 0.78;
    badgeRingMat.alphaMode = 1;
    badgeRingMat.disableLighting = true;

    const badgeRing = MeshBuilder.CreateTorus(
      `badgeRing_${id}`,
      { diameter: 3.35, thickness: 0.11, tessellation: 28 },
      this.scene
    );
    badgeRing.rotation.x = Math.PI * 0.38;
    badgeRing.material = badgeRingMat;
    badgeRing.parent = badgeHolder;

    // Giant 8-Point Golden Capiz Parol Star on Noche Buena Bonus Houses!
    const parolStar = new TransformNode(`houseParol_${id}`, this.scene);
    parolStar.position.set(0, 13.4, 0);
    parolStar.scaling.setAll(1.45);
    parolStar.parent = hRoot;

    const pStarMat = new StandardMaterial(`pStarMat_${id}`, this.scene);
    pStarMat.emissiveTexture = this.textures.parolCapiz;
    pStarMat.emissiveColor = new Color3(1.0, 0.92, 0.48);
    pStarMat.disableLighting = true;

    const pRingMat = new StandardMaterial(`pRingMat_${id}`, this.scene);
    pRingMat.emissiveColor = new Color3(1.0, 0.42, 0.16);
    pRingMat.disableLighting = true;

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

    // Jagged Krampus Cursed Ice Crystal Shell sealing Frozen Rooftops!
    const iceCrystalCluster = new TransformNode(`houseIce_${id}`, this.scene);
    iceCrystalCluster.position.set(0, 10.6, 0);
    iceCrystalCluster.parent = hRoot;
    const iceMat = new StandardMaterial(`houseIceMat_${id}`, this.scene);
    iceMat.emissiveColor = new Color3(0.68, 0.24, 0.98);
    iceMat.diffuseColor = new Color3(0.45, 0.72, 1.0);
    iceMat.alpha = 0.88;
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const shard = MeshBuilder.CreateCylinder(
        `iceShard_${id}_${s}`,
        { diameterTop: 0.04, diameterBottom: 1.05, height: 3.5 + (s % 2) * 0.7, tessellation: 5 },
        this.scene
      );
      shard.position.set(Math.cos(ang) * 0.75, 0.8, Math.sin(ang) * 0.75);
      shard.rotation.z = -Math.cos(ang) * 0.42;
      shard.rotation.x = Math.sin(ang) * 0.42;
      shard.material = iceMat;
      shard.parent = iceCrystalCluster;
    }
    iceCrystalCluster.setEnabled(false);

    // Pulsing Crimson-Amber "Gising na ang Bata!" Urgent Countdown Ring!
    const urgentMat = new StandardMaterial(`houseUrgentMat_${id}`, this.scene);
    urgentMat.emissiveColor = new Color3(1.0, 0.34, 0.18);
    urgentMat.diffuseColor = Color3.Black();
    urgentMat.alpha = 0.86;
    urgentMat.disableLighting = true;
    const urgentRingMesh = MeshBuilder.CreateTorus(
      `houseUrgentRing_${id}`,
      { diameter: 8.6, thickness: 0.32, tessellation: 24 },
      this.scene
    );
    urgentRingMesh.position.set(0, 10.9, 0);
    urgentRingMesh.material = urgentMat;
    urgentRingMesh.isVisible = false;
    urgentRingMesh.parent = hRoot;

    return {
      id,
      root: hRoot,
      fallbackBody,
      chimneyWorldPos: new Vector3(x, 10.1, z),
      requestedGift: 'red_star',
      isParolBonus: false,
      isFrozen: false,
      isUrgent: false,
      delivered: false,
      respawnTimer: 0,
      beaconMesh,
      beaconMat,
      badgeHolder,
      badgeGiftRig,
      badgeRing,
      badgeRingMat,
      iceCrystalCluster,
      urgentRingMesh,
      parolStar,
      parolTassels,
      windowMat: wallMat,
      smokePuffs,
      smokePhases
    };
  }

  private buildBarrioForestAndLamps(): void {
    const fallbackPineMat = new StandardMaterial('outskirtPineFallbackMat', this.scene);
    fallbackPineMat.diffuseTexture = this.textures.pineNeedle;

    // 26 Real 3D Flocked Christmas Trees & 6 Classic Snowmen encircling the barrio (clear of the SE skating pond!)
    const snowmanAngles = [0.22, 1.15, 2.05, 2.85, 3.72, 4.45];
    for (let i = 0; i < 32; i++) {
      const isSnowman = i >= 26;
      const ang = isSnowman
        ? snowmanAngles[i - 26]
        : (i / 26) * Math.PI * 2 + (i % 2) * 0.08;
      const r = isSnowman ? 24 + (i % 2) * 3 : 98 + (i % 3) * 14;
      const px = Math.cos(ang) * r;
      const pz = Math.sin(ang) * r;
      const py = this.sampleTerrainHeight(px, pz) - (isSnowman ? 0.16 : 0.65);
      const holder = new TransformNode(`forestHolder_${i}`, this.scene);
      holder.position.set(px, py, pz);
      holder.rotation.y = ang + Math.PI;
      holder.parent = this.root;

      const fallback = new TransformNode(`forestFallback_${i}`, this.scene);
      fallback.parent = holder;
      const mesh = isSnowman
        ? MeshBuilder.CreateSphere(`snowFallback_${i}`, { diameter: 2.2, segments: 8 }, this.scene)
        : MeshBuilder.CreateCylinder(`treeFallback_${i}`, { diameterTop: 0.3, diameterBottom: 5.5, height: 11, tessellation: 8 }, this.scene);
      mesh.position.y = isSnowman ? 1.1 : 5.5;
      mesh.material = fallbackPineMat;
      mesh.parent = fallback;

      this.forestHolders.push({ holder, fallback, isSnowman });
    }

    // 16 Glowing Victorian Brass Plaza Street Lamps lining the Jeepney Loop Road!
    const ironMat = new PBRMaterial('plazaLampIronPbr', this.scene);
    ironMat.albedoColor = new Color3(0.14, 0.16, 0.22);
    ironMat.metallic = 0.88;
    ironMat.roughness = 0.32;

    const bulbMat = new StandardMaterial('plazaLampBulbMat', this.scene);
    bulbMat.emissiveColor = new Color3(1.0, 0.84, 0.38);
    bulbMat.disableLighting = true;

    const poolMat = new StandardMaterial('plazaLampPoolMat', this.scene);
    poolMat.emissiveTexture = this.textures.softSparkle;
    poolMat.opacityTexture = this.textures.softSparkle;
    poolMat.emissiveColor = new Color3(1.0, 0.74, 0.28);
    poolMat.alpha = 0.42;
    poolMat.alphaMode = 1;
    poolMat.disableLighting = true;

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 === 0 ? 30.2 : 41.8;
      const lRoot = new TransformNode(`plazaLamp_${i}`, this.scene);
      lRoot.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      lRoot.parent = this.root;

      const pole = MeshBuilder.CreateCylinder(`pLampPole_${i}`, { diameter: 0.22, height: 6.2, tessellation: 8 }, this.scene);
      pole.position.y = 3.1;
      pole.material = ironMat;
      pole.parent = lRoot;

      const globe = MeshBuilder.CreateSphere(`pLampGlobe_${i}`, { diameter: 0.72, segments: 8 }, this.scene);
      globe.position.y = 6.35;
      globe.material = bulbMat;
      globe.parent = lRoot;

      const pool = MeshBuilder.CreateDisc(`pLampPool_${i}`, { radius: 4.8, tessellation: 14 }, this.scene);
      pool.rotation.x = Math.PI / 2;
      pool.position.y = 0.14;
      pool.material = poolMat;
      pool.parent = lRoot;
    }
  }

  private rollHouseRequest(house: VillageHouseTarget, forceParol = false): void {
    house.delivered = false;
    house.respawnTimer = 0;

    const isParol = forceParol || Math.random() < this.parolChance;
    house.isParolBonus = isParol;
    const baseGift = REGULAR_GIFT_KINDS[Math.floor(Math.random() * REGULAR_GIFT_KINDS.length)];
    house.requestedGift = isParol ? 'golden_parol' : baseGift;

    house.isFrozen = !isParol && Math.random() < this.frozenChance;
    house.isUrgent = !house.isFrozen && Math.random() < this.urgentChance;
    house.iceCrystalCluster.setEnabled(house.isFrozen);
    house.urgentRingMesh.isVisible = house.isUrgent;

    const def = GIFTS[house.requestedGift];
    house.beaconMat.emissiveColor.set(def.rgb[0], def.rgb[1], def.rgb[2]);
    house.beaconMat.alpha = isParol ? 0.3 : 0.2;
    house.beaconMesh.isVisible = true;

    house.badgeGiftRig.setKind(house.requestedGift);
    house.badgeRingMat.emissiveColor.set(def.rgb[0], def.rgb[1], def.rgb[2]);
    house.badgeHolder.setEnabled(!isParol);

    house.parolStar.setEnabled(isParol);
    house.windowMat.emissiveColor.set(1.0, 0.86, 0.58);
  }

  resetRoute(parolChance: number, frozenChance = 0, urgentChance = 0): void {
    this.parolChance = parolChance;
    this.frozenChance = frozenChance;
    this.urgentChance = urgentChance;

    this.houses.forEach((h, idx) => {
      this.rollHouseRequest(h, idx === 0 || idx === 5 || idx === 11);
    });
  }

  markHouseDelivered(house: VillageHouseTarget): void {
    house.delivered = true;
    house.respawnTimer = 14.0; // Re-lights with a fresh holiday request after 14s so the 360° town stays busy!
    house.isUrgent = false;
    house.isFrozen = false;
    house.iceCrystalCluster.setEnabled(false);
    house.urgentRingMesh.isVisible = false;
    house.beaconMesh.isVisible = false;
    house.badgeHolder.setEnabled(false);
    house.parolStar.setEnabled(false);
    house.windowMat.emissiveColor.set(1.35, 1.15, 0.72);
  }

  shatterHouseIce(house: VillageHouseTarget): void {
    house.isFrozen = false;
    house.iceCrystalCluster.setEnabled(false);
  }

  shatterAllFrozenInRadius(center: Vector3, radius: number): number {
    let count = 0;
    for (const h of this.houses) {
      if (!h.delivered && h.isFrozen && Vector3.Distance(center, h.chimneyWorldPos) <= radius) {
        this.shatterHouseIce(h);
        count++;
      }
    }
    return count;
  }

  getActiveHouses(): readonly VillageHouseTarget[] {
    return this.houses;
  }

  setWeatherVisuals(weather: WeatherMode, windX: number, krampusIntensity: number): void {
    this.currentWindX = windX;
    if (krampusIntensity > 0.15) {
      const k = Math.min(1, krampusIntensity);
      this.targetFogColor.set(0.05 + k * 0.17, 0.075 * (1 - k * 0.72), 0.18 + k * 0.08);
      this.targetFogDensity = 0.0028 + k * 0.0022;
    } else if (weather === 'blizzard') {
      this.targetFogColor.set(0.085, 0.155, 0.28);
      this.targetFogDensity = 0.0042;
    } else if (weather === 'krampus_storm') {
      this.targetFogColor.set(0.11, 0.055, 0.2);
      this.targetFogDensity = 0.0038;
    } else {
      this.targetFogColor.set(0.038, 0.068, 0.165);
      this.targetFogDensity = 0.0023;
    }

    const blizzardFactor = weather === 'blizzard' ? 2.0 : 1.0;
    this.snowSystem.emitRate = Math.floor(260 * blizzardFactor);
    this.snowSystem.gravity.set(windX * 1.4, -4.8 * blizzardFactor, 0);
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

  update(dt: number, time: number, sleighPos: Vector3, beaconBoostMult: number): void {
    this.snowEmitter.position.set(sleighPos.x, 0, sleighPos.z);

    Color3.LerpToRef(this.scene.fogColor, this.targetFogColor, Math.min(1, dt * 2.5), this.scene.fogColor);
    this.scene.fogDensity += (this.targetFogDensity - this.scene.fogDensity) * Math.min(1, dt * 2.5);
    this.scene.clearColor.set(
      this.scene.fogColor.r * 0.72,
      this.scene.fogColor.g * 0.72,
      this.scene.fogColor.b * 0.86,
      1
    );

    // Rotate the Giant San Fernando Capiz Parol atop the Plaza Christmas Tree!
    this.centralParolStar.rotation.y += dt * 0.75;
    this.plazaWarmLight.intensity = 1.45 + Math.sin(time * 3.8) * 0.16;

    this.auroraRibbons.forEach((ribbon, idx) => {
      ribbon.position.y = Math.sin(time * (0.45 + idx * 0.15) + idx * 1.1) * 3.8;
      ribbon.rotation.y += dt * (0.012 + idx * 0.006);
    });

    this.cloudLayers.forEach((cloud, idx) => {
      cloud.position.x += Math.sin(time * 0.12 + idx) * dt * 0.5;
    });

    // Update all 18 barrio houses & dynamic request respawning
    let closestParolHouse: VillageHouseTarget | null = null;
    let closestParolDist = Infinity;

    for (const house of this.houses) {
      if (house.delivered) {
        house.respawnTimer -= dt;
        if (house.respawnTimer <= 0) {
          this.rollHouseRequest(house, false);
        }
      } else {
        house.badgeGiftRig.root.rotation.y += dt * 1.65;
        house.badgeGiftRig.root.rotation.z = Math.sin(time * 2.2 + house.id) * 0.14;
        house.badgeRing.rotation.y -= dt * 1.25;
        house.badgeHolder.position.y = 12.6 + Math.sin(time * 3.1 + house.id) * 0.45;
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
        if (house.isParolBonus) {
          const d = Vector3.Distance(sleighPos, house.chimneyWorldPos);
          if (d < closestParolDist) {
            closestParolDist = d;
            closestParolHouse = house;
          }
          house.parolStar.rotation.y += dt * 1.15;
          house.parolTassels.forEach((t, ti) => {
            t.rotation.z = Math.sin(time * 3.8 + house.id + ti) * 0.24;
          });
        }
      }

      for (let s = 0; s < house.smokePuffs.length; s++) {
        const p = (house.smokePhases[s] + time * 0.36) % 1;
        const puff = house.smokePuffs[s];
        puff.position.set(this.currentWindX * 0.34 * p, 10.4 + p * 5.2, Math.sin(time + s) * 0.3);
        puff.scaling.setAll(0.5 + p * 1.2);
      }
    }

    if (closestParolHouse) {
      this.parolGlowLight.position.set(
        closestParolHouse.chimneyWorldPos.x,
        14,
        closestParolHouse.chimneyWorldPos.z
      );
      this.parolGlowLight.intensity = 1.3 + Math.sin(time * 5) * 0.18;
    }
  }

  dispose(): void {
    this.snowSystem.dispose();
    this.parolGlowLight.dispose();
    this.plazaWarmLight.dispose();
    this.churchWarmLight.dispose();
    this.root.dispose(false, true);
  }
}
