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

import { GAME_CONFIG } from '../app/GameConfig';
import type { ModelManager } from '../graphics/ModelManager';
import type { ProceduralTexturePack } from '../graphics/ProceduralTextures';

export type KrampusPhase = 'dormant' | 'foreshadow' | 'warning' | 'chasing' | 'staggered' | 'stunned';

interface ShadowFireball {
  root: TransformNode;
  ringA: Mesh;
  ringB: Mesh;
  pos: Vector3;
  vel: Vector3;
  age: number;
  grazed: boolean;
}

/**
 * Cinema-grade dark-fantasy Krampus boss stalker (inspired directly by og-image.jpg):
 * - Towering shaggy charcoal-obsidian beast anatomy with hunched shoulders, fur mane,
 *   forged iron chains, tattered fluttering cloak strips, snarling fanged snout & goat beard
 * - Massive ridged spiraled ram horns & slanted molten-amber predator eyes
 * - True sculpted scalloped bat-leather wings with curved bone arms, thumb claws & finger spars
 * - Articulated clawed arms gripping a wrought-iron caged hellfire brazier staff
 * - Dark charcoal shadow-mist, crackling molten ember sparks, and volumetric magma fireballs
 */
export class KrampusAI {
  private readonly root: TransformNode;
  private readonly body: TransformNode;
  private readonly headPivot: TransformNode;
  private readonly leftWing: TransformNode;
  private readonly rightWing: TransformNode;
  private readonly leftArm: TransformNode;
  private readonly rightArm: TransformNode;
  private readonly cloakStrips: Mesh[] = [];
  private readonly flameTongues: Mesh[] = [];
  private readonly krampusLight: PointLight;
  private readonly smokeAura: ParticleSystem;
  private readonly emberSparks: ParticleSystem;
  private readonly fireballCoreMat: PBRMaterial;
  private readonly fireballFlareMat: StandardMaterial;
  private readonly fireballRingMat: StandardMaterial;
  private readonly beamMesh: Mesh;
  private readonly beamMat: StandardMaterial;
  private readonly orbs: ShadowFireball[] = [];

  phase: KrampusPhase = 'dormant';
  hp = 160;
  maxHp = 160;
  private enabled = false;
  private timerToNextHunt = 999;
  private intervalSec = 40;
  private phaseTimer = 0;
  private attackTimer = 0;
  private beamCooldown = 6.5;
  private beamState: 'idle' | 'charging' | 'firing' = 'idle';
  private beamTimer = 0;
  private beamTargetY = 14.0;
  private beamHitThisSweep = false;
  private beamGrazedThisSweep = false;
  private hitFlashTimer = 0;
  private batsSummonedPhase3 = false;

  constructor(
    private readonly scene: Scene,
    textures: ProceduralTexturePack,
    models?: ModelManager
  ) {
    this.root = new TransformNode('krampusRoot', scene);
    this.body = new TransformNode('krampusBody', scene);
    this.body.parent = this.root;

    // Asynchronously mount real 20k-triangle CC0 Armored Demon Lord `.glb` for Krampus Boss!
    if (models) {
      void models
        .instantiateAsync('krampus_boss', {
          name: 'glbKrampusDemonLord',
          targetHeight: 8.8,
          groundAtY0: false,
          rotationY: Math.PI,
          emissiveTint: [0.16, 0.03, 0.05],
          parent: this.body
        })
        .then((inst) => {
          if (!inst) return;
          inst.root.position.set(0, 1.2, 0);
          // Hide all primitive torso/head/wings/arms while keeping glowing hellfire light, smoke mist, embers & beams!
          for (const m of this.body.getChildMeshes(false)) {
            if (!m.name.includes('glbKrampusDemonLord') && !m.name.includes('kSmokeEmitter')) {
              m.isVisible = false;
            }
          }
        });
    }

    // --- DARK-FANTASY PBR MATERIALS (Charcoal Beast Fur, Veined Leather, Forged Iron, Molten Ember) ---
    const furMat = new PBRMaterial('krampusFurPbr', scene);
    furMat.albedoTexture = textures.krampusFur;
    furMat.albedoColor = new Color3(0.88, 0.85, 0.92);
    furMat.emissiveColor = new Color3(0.055, 0.015, 0.025); // Deep volcanic undertone — NO lavender wash!
    furMat.metallic = 0.06;
    furMat.roughness = 0.84;

    const maneMat = new PBRMaterial('krampusManePbr', scene);
    maneMat.albedoTexture = textures.krampusFur;
    maneMat.albedoColor = new Color3(0.55, 0.5, 0.58);
    maneMat.emissiveColor = new Color3(0.04, 0.01, 0.02);
    maneMat.metallic = 0.05;
    maneMat.roughness = 0.9;

    const wingMembraneMat = new PBRMaterial('krampusWingMembranePbr', scene);
    wingMembraneMat.albedoTexture = textures.krampusWing;
    wingMembraneMat.albedoColor = new Color3(0.92, 0.86, 0.88);
    wingMembraneMat.emissiveColor = new Color3(0.11, 0.018, 0.025);
    wingMembraneMat.metallic = 0.12;
    wingMembraneMat.roughness = 0.68;
    wingMembraneMat.backFaceCulling = false;

    const hornMat = new PBRMaterial('krampusHornPbr', scene);
    hornMat.albedoTexture = textures.krampusHorn;
    hornMat.albedoColor = new Color3(0.92, 0.86, 0.82);
    hornMat.emissiveColor = new Color3(0.04, 0.03, 0.025);
    hornMat.metallic = 0.24;
    hornMat.roughness = 0.44;

    const ironMat = new PBRMaterial('krampusIronPbr', scene);
    ironMat.albedoColor = new Color3(0.24, 0.23, 0.27);
    ironMat.emissiveColor = new Color3(0.03, 0.015, 0.015);
    ironMat.metallic = 0.88;
    ironMat.roughness = 0.36;

    const bronzeMat = new PBRMaterial('krampusBronzePbr', scene);
    bronzeMat.albedoColor = new Color3(0.58, 0.38, 0.2);
    bronzeMat.emissiveColor = new Color3(0.08, 0.04, 0.01);
    bronzeMat.metallic = 0.85;
    bronzeMat.roughness = 0.34;

    const fangMat = new PBRMaterial('krampusFangPbr', scene);
    fangMat.albedoColor = new Color3(0.92, 0.88, 0.78);
    fangMat.metallic = 0.08;
    fangMat.roughness = 0.35;

    const eyeMat = new StandardMaterial('krampusMoltenEyeMat', scene);
    eyeMat.emissiveColor = new Color3(1.0, 0.38, 0.04); // Blazing molten-amber eyes like og-image.jpg!
    eyeMat.diffuseColor = Color3.Black();
    eyeMat.disableLighting = true;

    const flameCoreMat = new StandardMaterial('krampusFlameCoreMat', scene);
    flameCoreMat.emissiveColor = new Color3(1.0, 0.86, 0.36);
    flameCoreMat.diffuseColor = Color3.Black();
    flameCoreMat.disableLighting = true;

    const flameOuterMat = new StandardMaterial('krampusFlameOuterMat', scene);
    flameOuterMat.emissiveColor = new Color3(1.0, 0.28, 0.04);
    flameOuterMat.diffuseColor = Color3.Black();
    flameOuterMat.alpha = 0.82;
    flameOuterMat.alphaMode = 1; // ALPHA_ADD
    flameOuterMat.disableLighting = true;

    // --- 1. MUSCULAR HUNCHED BEAST TORSO, SHAGGY MANE & FORGED IRON CHAINS ---
    const upperChest = MeshBuilder.CreateSphere('kUpperChest', { diameter: 2.9, segments: 14 }, scene);
    upperChest.scaling = new Vector3(1.18, 1.05, 0.88);
    upperChest.position.set(0, 1.55, 0.05);
    upperChest.material = furMat;
    upperChest.parent = this.body;

    // Hunched muscular back traps
    const hunch = MeshBuilder.CreateSphere('kHunchBack', { diameter: 2.4, segments: 12 }, scene);
    hunch.scaling = new Vector3(1.15, 0.92, 0.95);
    hunch.position.set(0, 2.25, 0.48);
    hunch.material = maneMat;
    hunch.parent = this.body;

    // Muscular abdomen tapering down to waist
    const abdomen = MeshBuilder.CreateCylinder(
      'kAbdomen',
      { diameterTop: 2.55, diameterBottom: 1.65, height: 2.3, tessellation: 12 },
      scene
    );
    abdomen.position.set(0, 0.15, 0.12);
    abdomen.material = furMat;
    abdomen.parent = this.body;

    // Sculpted Pectoral Plates & Fur Shoulder Tufts (gives fierce broad-shouldered silhouette!)
    for (const s of [-1, 1]) {
      const pec = MeshBuilder.CreateSphere(`kPec_${s}`, { diameter: 1.25, segments: 10 }, scene);
      pec.scaling = new Vector3(1.05, 0.85, 0.65);
      pec.position.set(s * 0.68, 1.75, -0.92);
      pec.material = furMat;
      pec.parent = this.body;

      // Spiked iron shoulder pauldron + shaggy fur ruff
      const pauldron = MeshBuilder.CreateSphere(`kPauldron_${s}`, { diameter: 1.35, segments: 10 }, scene);
      pauldron.scaling = new Vector3(1.1, 0.78, 1.0);
      pauldron.position.set(s * 1.68, 2.2, 0.1);
      pauldron.material = ironMat;
      pauldron.parent = this.body;

      for (let t = 0; t < 3; t++) {
        const spike = MeshBuilder.CreateCylinder(
          `kShoulderSpike_${s}_${t}`,
          { diameterTop: 0.02, diameterBottom: 0.22, height: 0.75 + t * 0.1, tessellation: 6 },
          scene
        );
        spike.position.set(s * (1.85 + t * 0.18), 2.65 - t * 0.14, 0.18 - t * 0.16);
        spike.rotation.z = s * (-0.45 - t * 0.2);
        spike.material = ironMat;
        spike.parent = this.body;
      }
    }

    // Shaggy neck mane collar spikes
    for (let m = 0; m < 8; m++) {
      const ang = (m / 8) * Math.PI * 2;
      const tuft = MeshBuilder.CreateCylinder(
        `kManeTuft_${m}`,
        { diameterTop: 0.04, diameterBottom: 0.52, height: 1.25, tessellation: 6 },
        scene
      );
      tuft.position.set(Math.cos(ang) * 1.15, 2.38, Math.sin(ang) * 0.95 + 0.1);
      tuft.rotation.z = -Math.cos(ang) * 0.72;
      tuft.rotation.x = Math.sin(ang) * 0.62;
      tuft.material = maneMat;
      tuft.parent = this.body;
    }

    // Heavy Forged Iron Chain Harness crisscrossed across his chest + Waist Belt & Bronze Clasp
    for (const s of [-1, 1]) {
      const chainCurve = Curve3.CreateCatmullRomSpline(
        [
          new Vector3(s * 1.55, 2.25, -0.35),
          new Vector3(s * 0.4, 1.3, -1.24),
          new Vector3(-s * 0.92, -0.45, -0.92)
        ],
        10
      );
      const chain = MeshBuilder.CreateTube(
        `kChestChain_${s}`,
        { path: chainCurve.getPoints(), radius: 0.095, tessellation: 6 },
        scene
      );
      chain.material = ironMat;
      chain.parent = this.body;
    }

    const belt = MeshBuilder.CreateTorus('kIronBelt', { diameter: 1.92, thickness: 0.24, tessellation: 14 }, scene);
    belt.position.set(0, -0.78, 0.1);
    belt.material = ironMat;
    belt.parent = this.body;

    const buckle = MeshBuilder.CreatePolyhedron('kBeltBuckle', { type: 1, size: 0.36 }, scene);
    buckle.scaling = new Vector3(1.15, 1.25, 0.45);
    buckle.position.set(0, -0.76, -0.96);
    buckle.material = bronzeMat;
    buckle.parent = this.body;

    // Tattered Multi-Strip Flowing Obsidian Cloak / Fur Skirt (replaces bowling-pin cone!)
    const stripCount = 7;
    for (let i = 0; i < stripCount; i++) {
      const ang = (i / stripCount) * Math.PI * 2;
      const strip = MeshBuilder.CreateCylinder(
        `kCloakStrip_${i}`,
        { diameterTop: 0.72, diameterBottom: 0.14, height: 2.9 + (i % 2) * 0.55, tessellation: 5 },
        scene
      );
      strip.scaling = new Vector3(1.1, 1.0, 0.26);
      strip.position.set(Math.cos(ang) * 0.86, -2.1, Math.sin(ang) * 0.78 + 0.15);
      strip.rotation.y = -ang + Math.PI / 2;
      strip.rotation.x = 0.22;
      strip.material = i % 2 === 0 ? furMat : maneMat;
      strip.parent = this.body;
      this.cloakStrips.push(strip);
    }

    // --- 2. FIERCE SCULPTED BEAST HEAD, SPIRALED RAM HORNS, SNOUT & MOLTEN SLIT EYES ---
    this.headPivot = new TransformNode('krampusHeadPivot', scene);
    this.headPivot.position.set(0, 2.98, -0.22);
    this.headPivot.parent = this.body;

    const cranium = MeshBuilder.CreateSphere('kCranium', { diameter: 1.48, segments: 14 }, scene);
    cranium.scaling = new Vector3(0.95, 1.06, 1.1);
    cranium.material = furMat;
    cranium.parent = this.headPivot;

    // Prominent furrowed brow ridge overhanging the blazing eyes
    const brow = MeshBuilder.CreateBox('kBrowRidge', { width: 1.24, height: 0.28, depth: 0.52 }, scene);
    brow.position.set(0, 0.26, -0.62);
    brow.rotation.x = 0.24;
    brow.material = maneMat;
    brow.parent = this.headPivot;

    // Sculpted beast snout & snarling jaw
    const snout = MeshBuilder.CreateCylinder(
      'kSnout',
      { diameterTop: 0.76, diameterBottom: 0.44, height: 0.82, tessellation: 10 },
      scene
    );
    snout.rotation.x = Math.PI / 2 + 0.15;
    snout.position.set(0, -0.18, -0.78);
    snout.material = furMat;
    snout.parent = this.headPivot;

    // Shaggy pointed Krampus goat beard cascading down his chin
    const beard = MeshBuilder.CreateCylinder(
      'kGoatBeard',
      { diameterTop: 0.64, diameterBottom: 0.06, height: 1.35, tessellation: 7 },
      scene
    );
    beard.position.set(0, -0.95, -0.68);
    beard.rotation.x = -0.18;
    beard.material = maneMat;
    beard.parent = this.headPivot;

    for (const s of [-1, 1]) {
      // Slanted Blazing Molten-Amber Predator Eyes (fierce narrow glowing slits!)
      const eye = MeshBuilder.CreateBox(`kSlitEye_${s}`, { width: 0.32, height: 0.11, depth: 0.1 }, scene);
      eye.position.set(s * 0.32, 0.1, -0.74);
      eye.rotation.z = s * 0.34;
      eye.rotation.y = s * -0.22;
      eye.material = eyeMat;
      eye.parent = this.headPivot;

      // Sharp ivory fangs protruding from snout
      const fang = MeshBuilder.CreateCylinder(
        `kFang_${s}`,
        { diameterTop: 0.09, diameterBottom: 0.015, height: 0.3, tessellation: 6 },
        scene
      );
      fang.position.set(s * 0.18, -0.4, -0.98);
      fang.rotation.x = -0.15;
      fang.material = fangMat;
      fang.parent = this.headPivot;

      // Swept pointed demon ears
      const ear = MeshBuilder.CreateCylinder(
        `kEar_${s}`,
        { diameterTop: 0.02, diameterBottom: 0.28, height: 0.95, tessellation: 6 },
        scene
      );
      ear.position.set(s * 0.88, 0.25, 0.05);
      ear.rotation.z = s * -1.15;
      ear.rotation.y = s * 0.35;
      ear.material = furMat;
      ear.parent = this.headPivot;

      // Massive Thick Ridged Spiraled Ram Horns (just like og-image.jpg!)
      const hornCurve = Curve3.CreateCatmullRomSpline(
        [
          new Vector3(s * 0.36, 0.52, -0.05),
          new Vector3(s * 1.05, 1.55, 0.15),
          new Vector3(s * 1.98, 1.82, 0.65),
          new Vector3(s * 2.38, 1.02, 0.35),
          new Vector3(s * 1.96, 0.28, -0.45),
          new Vector3(s * 1.48, 0.55, -0.92)
        ],
        18
      );
      const hornPts = hornCurve.getPoints();
      const horn = MeshBuilder.CreateTube(
        `kSpiralHorn_${s}`,
        {
          path: hornPts,
          radiusFunction: (i) => {
            const t = i / (hornPts.length - 1);
            return Math.max(0.045, 0.32 * Math.pow(1 - t, 0.78));
          },
          tessellation: 10
        },
        scene
      );
      horn.material = hornMat;
      horn.parent = this.headPivot;

      // Forged bronze horn cuff near horn base
      const hornBand = MeshBuilder.CreateTorus(
        `kHornBand_${s}`,
        { diameter: 0.62, thickness: 0.09, tessellation: 10 },
        scene
      );
      hornBand.position.set(s * 0.68, 1.04, 0.04);
      hornBand.rotation.z = s * -0.62;
      hornBand.material = bronzeMat;
      hornBand.parent = this.headPivot;
    }

    // --- 3. TRUE SCULPTED SCALLOPED BAT/DEMON LEATHER WINGS (ZERO RECTANGLES!) ---
    const buildDemonWing = (side: number): TransformNode => {
      const pivot = new TransformNode(`kWingPivot_${side}`, scene);
      pivot.position.set(side * 1.15, 2.05, 0.62);
      pivot.parent = this.body;

      // Anatomical curved wing arm: shoulder -> high clawed knuckle -> sweeping outer tip
      const armKeyPts = [
        new Vector3(0, 0, 0),
        new Vector3(side * 1.8, 1.45, 0.55),
        new Vector3(side * 3.85, 2.15, 0.32),
        new Vector3(side * 5.85, 1.35, -0.25)
      ];
      const topCurve = Curve3.CreateCatmullRomSpline(armKeyPts, 18);
      const topPts = topCurve.getPoints();

      const wingArmBone = MeshBuilder.CreateTube(
        `kWingArmBone_${side}`,
        {
          path: topPts,
          radiusFunction: (i) => Math.max(0.05, 0.2 * (1 - (i / (topPts.length - 1)) * 0.72)),
          tessellation: 8
        },
        scene
      );
      wingArmBone.material = hornMat;
      wingArmBone.parent = pivot;

      // Sharp Wing Thumb Talon at the elevated wing knuckle!
      const thumbClaw = MeshBuilder.CreateCylinder(
        `kWingThumb_${side}`,
        { diameterTop: 0.02, diameterBottom: 0.16, height: 0.72, tessellation: 6 },
        scene
      );
      thumbClaw.position.set(side * 3.85, 2.48, 0.18);
      thumbClaw.rotation.z = side * -0.35;
      thumbClaw.rotation.x = -0.35;
      thumbClaw.material = hornMat;
      thumbClaw.parent = pivot;

      // Build scalloped bat-wing lower edge matching 4 curved membrane scallops!
      const knuckle = new Vector3(side * 3.85, 2.15, 0.32);
      const tipPositions = [
        new Vector3(side * 0.25, -2.15, 0.35),
        new Vector3(side * 2.1, -1.75, 0.25),
        new Vector3(side * 3.95, -1.35, 0.08),
        new Vector3(side * 5.35, -0.45, -0.18),
        new Vector3(side * 5.85, 1.35, -0.25)
      ];

      // 3 Radiating Bony Wing Finger Spars fanning from the knuckle down to membrane peaks
      for (let f = 1; f <= 3; f++) {
        const mid = Vector3.Lerp(knuckle, tipPositions[f], 0.5);
        mid.y += 0.35;
        mid.z += 0.14;
        const sparCurve = Curve3.CreateCatmullRomSpline([knuckle, mid, tipPositions[f]], 8);
        const spar = MeshBuilder.CreateTube(
          `kWingFinger_${side}_${f}`,
          {
            path: sparCurve.getPoints(),
            radiusFunction: (i) => Math.max(0.03, 0.095 * (1 - i / 12)),
            tessellation: 6
          },
          scene
        );
        spar.material = hornMat;
        spar.parent = pivot;
      }

      // Scalloped concave bat-wing trailing edge sampled with matching vertex count to topPts!
      const botPts: Vector3[] = [];
      const count = topPts.length;
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1);
        const segFloat = u * (tipPositions.length - 1);
        const segIdx = Math.min(tipPositions.length - 2, Math.floor(segFloat));
        const localT = segFloat - segIdx;
        const pA = tipPositions[segIdx];
        const pB = tipPositions[segIdx + 1];
        const pt = Vector3.Lerp(pA, pB, localT);
        // Deep concave bat-wing arch cut inward between each pair of wing fingers!
        const scallopArch = Math.sin(localT * Math.PI) * 0.72;
        pt.y += scallopArch;
        pt.z += scallopArch * 0.12;
        botPts.push(pt);
      }

      const midPts = topPts.map((tp, idx) => {
        const m = Vector3.Lerp(tp, botPts[idx], 0.48);
        m.z += 0.22; // Slight billowing camber as wings beat through night air!
        return m;
      });

      const membrane = MeshBuilder.CreateRibbon(
        `kScallopedWing_${side}`,
        { pathArray: [topPts, midPts, botPts] },
        scene
      );
      membrane.material = wingMembraneMat;
      membrane.parent = pivot;

      return pivot;
    };
    this.leftWing = buildDemonWing(-1);
    this.rightWing = buildDemonWing(1);

    // --- 4. MUSCULAR ARTICULATED ARMS, CLAWED HANDS & CAGED IRON HELLFIRE BRAZIER STAFF ---
    const buildArm = (side: number): TransformNode => {
      const shoulderPivot = new TransformNode(`kArmPivot_${side}`, scene);
      shoulderPivot.position.set(side * 1.72, 1.85, -0.05);
      shoulderPivot.parent = this.body;

      const bicep = MeshBuilder.CreateCapsule(
        `kBicep_${side}`,
        { radius: 0.44, height: 1.75, tessellation: 10 },
        scene
      );
      bicep.position.set(side * 0.25, -0.62, -0.25);
      bicep.rotation.z = side * 0.28;
      bicep.rotation.x = 0.38;
      bicep.material = furMat;
      bicep.parent = shoulderPivot;

      const forearm = MeshBuilder.CreateCapsule(
        `kForearm_${side}`,
        { radius: 0.36, height: 1.65, tessellation: 10 },
        scene
      );
      forearm.position.set(side * 0.48, -1.15, -1.08);
      forearm.rotation.x = 1.18;
      forearm.rotation.z = side * 0.12;
      forearm.material = furMat;
      forearm.parent = shoulderPivot;

      // Forged iron wrist bracer
      const bracer = MeshBuilder.CreateCylinder(
        `kBracer_${side}`,
        { diameterTop: 0.68, diameterBottom: 0.78, height: 0.62, tessellation: 10 },
        scene
      );
      bracer.position.set(side * 0.52, -1.26, -1.42);
      bracer.rotation.x = 1.18;
      bracer.material = ironMat;
      bracer.parent = shoulderPivot;

      // Clawed Hand & 4 Razor Talons
      const palm = MeshBuilder.CreateSphere(`kPalm_${side}`, { diameter: 0.56, segments: 8 }, scene);
      palm.position.set(side * 0.55, -1.42, -1.82);
      palm.material = furMat;
      palm.parent = shoulderPivot;

      for (let c = 0; c < 4; c++) {
        const claw = MeshBuilder.CreateCylinder(
          `kClaw_${side}_${c}`,
          { diameterTop: 0.015, diameterBottom: 0.085, height: 0.48, tessellation: 5 },
          scene
        );
        claw.position.set(side * 0.55 + (c - 1.5) * 0.14, -1.52, -2.14);
        claw.rotation.x = 1.65;
        claw.material = hornMat;
        claw.parent = shoulderPivot;
      }

      return shoulderPivot;
    };

    this.leftArm = buildArm(-1);
    this.rightArm = buildArm(1);

    // Ornate Wrought-Iron Caged Hellfire Brazier Staff gripped in Right Hand (NO orange lollipop!)
    const staffRoot = new TransformNode('kStaffRoot', scene);
    staffRoot.position.set(0.56, -1.42, -1.86);
    staffRoot.rotation.x = -0.32;
    staffRoot.rotation.z = -0.14;
    staffRoot.parent = this.rightArm;

    const staffCurve = Curve3.CreateCatmullRomSpline(
      [
        new Vector3(0, -1.9, 0),
        new Vector3(-0.08, 0, 0.06),
        new Vector3(0.08, 1.9, -0.05),
        new Vector3(0, 3.15, 0)
      ],
      12
    );
    const staffPole = MeshBuilder.CreateTube(
      'kStaffPole',
      { path: staffCurve.getPoints(), radius: 0.1, tessellation: 8 },
      scene
    );
    staffPole.material = ironMat;
    staffPole.parent = staffRoot;

    // Forged Iron Brazier Basket & 4 Curved Lantern Cage Ribs
    const brazierBase = MeshBuilder.CreateCylinder(
      'kBrazierBase',
      { diameterTop: 0.92, diameterBottom: 0.36, height: 0.44, tessellation: 10 },
      scene
    );
    brazierBase.position.y = 3.25;
    brazierBase.material = ironMat;
    brazierBase.parent = staffRoot;

    const brazierCrown = MeshBuilder.CreateTorus(
      'kBrazierCrown',
      { diameter: 0.96, thickness: 0.1, tessellation: 12 },
      scene
    );
    brazierCrown.position.y = 4.25;
    brazierCrown.material = bronzeMat;
    brazierCrown.parent = staffRoot;

    for (let r = 0; r < 4; r++) {
      const ang = (r / 4) * Math.PI * 2;
      const ribCurve = Curve3.CreateCatmullRomSpline(
        [
          new Vector3(Math.cos(ang) * 0.42, 3.35, Math.sin(ang) * 0.42),
          new Vector3(Math.cos(ang) * 0.62, 3.82, Math.sin(ang) * 0.62),
          new Vector3(Math.cos(ang) * 0.42, 4.28, Math.sin(ang) * 0.42),
          new Vector3(0, 4.65, 0)
        ],
        8
      );
      const rib = MeshBuilder.CreateTube(
        `kCageRib_${r}`,
        { path: ribCurve.getPoints(), radius: 0.045, tessellation: 6 },
        scene
      );
      rib.material = ironMat;
      rib.parent = staffRoot;
    }

    // Layered Flickering Volumetric Hellfire Flame Tongues inside the Iron Cage
    const coreFlame = MeshBuilder.CreateCylinder(
      'kFlameCore',
      { diameterTop: 0.02, diameterBottom: 0.5, height: 1.05, tessellation: 8 },
      scene
    );
    coreFlame.position.y = 3.88;
    coreFlame.material = flameCoreMat;
    coreFlame.parent = staffRoot;
    this.flameTongues.push(coreFlame);

    for (let f = 0; f < 3; f++) {
      const ang = (f / 3) * Math.PI * 2;
      const tongue = MeshBuilder.CreateCylinder(
        `kFlameTongue_${f}`,
        { diameterTop: 0.02, diameterBottom: 0.44, height: 1.45, tessellation: 7 },
        scene
      );
      tongue.position.set(Math.cos(ang) * 0.14, 4.02, Math.sin(ang) * 0.14);
      tongue.rotation.z = Math.cos(ang) * 0.14;
      tongue.rotation.x = Math.sin(ang) * 0.14;
      tongue.material = flameOuterMat;
      tongue.parent = staffRoot;
      this.flameTongues.push(tongue);
    }

    // Real Fiery Crimson-Orange PointLight casting ominous hellfire glow onto nearby snow & sleigh!
    this.krampusLight = new PointLight('krampusHellfireLight', new Vector3(0, 2.8, -2.0), scene);
    this.krampusLight.diffuse = new Color3(1.0, 0.24, 0.08);
    this.krampusLight.intensity = 0;
    this.krampusLight.range = 32;
    this.krampusLight.parent = this.body;

    // --- 5. DARK CHARCOAL SHADOW-MIST & CRACKLING MOLTEN EMBER SPARKS (ZERO GIANT PINK DOTS!) ---
    const smokeEmitter = MeshBuilder.CreateBox('kSmokeEmitter', { size: 0.2 }, scene);
    smokeEmitter.isVisible = false;
    smokeEmitter.parent = this.body;

    this.smokeAura = new ParticleSystem('krampusShadowMist', 95, scene);
    this.smokeAura.particleTexture = textures.softSmoke;
    this.smokeAura.emitter = smokeEmitter;
    this.smokeAura.minEmitBox = new Vector3(-2.2, -1.8, 0.2);
    this.smokeAura.maxEmitBox = new Vector3(2.2, 2.4, 1.4);
    this.smokeAura.color1 = new Color4(0.06, 0.03, 0.08, 0.42);
    this.smokeAura.color2 = new Color4(0.24, 0.04, 0.06, 0.3);
    this.smokeAura.colorDead = new Color4(0.02, 0.01, 0.04, 0);
    this.smokeAura.minSize = 0.85;
    this.smokeAura.maxSize = 2.0;
    this.smokeAura.minLifeTime = 0.55;
    this.smokeAura.maxLifeTime = 1.15;
    this.smokeAura.emitRate = 34;
    this.smokeAura.direction1 = new Vector3(-1.4, 1.2, 2.5);
    this.smokeAura.direction2 = new Vector3(1.4, 2.8, 5.2);

    this.emberSparks = new ParticleSystem('krampusEmberSparks', 160, scene);
    this.emberSparks.particleTexture = textures.softSparkle;
    this.emberSparks.emitter = smokeEmitter;
    this.emberSparks.blendMode = ParticleSystem.BLENDMODE_ADD;
    this.emberSparks.minEmitBox = new Vector3(-2.8, -1.2, -0.6);
    this.emberSparks.maxEmitBox = new Vector3(2.8, 3.4, 1.2);
    this.emberSparks.color1 = new Color4(1.0, 0.72, 0.18, 0.95);
    this.emberSparks.color2 = new Color4(1.0, 0.22, 0.05, 0.88);
    this.emberSparks.colorDead = new Color4(0.55, 0.06, 0.02, 0);
    this.emberSparks.minSize = 0.08;
    this.emberSparks.maxSize = 0.28;
    this.emberSparks.minLifeTime = 0.45;
    this.emberSparks.maxLifeTime = 1.1;
    this.emberSparks.emitRate = 85;
    this.emberSparks.direction1 = new Vector3(-1.8, 1.6, 1.5);
    this.emberSparks.direction2 = new Vector3(1.8, 4.2, 4.5);

    // --- 6. VOLUMETRIC MAGMA-EMBER SHADOW FIREBALL MATERIALS ---
    this.fireballCoreMat = new PBRMaterial('krampusFireballCorePbr', scene);
    this.fireballCoreMat.albedoColor = new Color3(0.14, 0.04, 0.06);
    this.fireballCoreMat.emissiveColor = new Color3(0.95, 0.24, 0.04);
    this.fireballCoreMat.metallic = 0.2;
    this.fireballCoreMat.roughness = 0.5;

    this.fireballFlareMat = new StandardMaterial('krampusFireballFlareMat', scene);
    this.fireballFlareMat.emissiveColor = new Color3(1.0, 0.42, 0.08);
    this.fireballFlareMat.diffuseColor = Color3.Black();
    this.fireballFlareMat.alpha = 0.42;
    this.fireballFlareMat.alphaMode = 1; // ALPHA_ADD
    this.fireballFlareMat.disableLighting = true;

    this.fireballRingMat = new StandardMaterial('krampusFireballRingMat', scene);
    this.fireballRingMat.emissiveColor = new Color3(0.92, 0.12, 0.24);
    this.fireballRingMat.diffuseColor = Color3.Black();
    this.fireballRingMat.alpha = 0.82;
    this.fireballRingMat.disableLighting = true;

    // --- 7. PHASE 2/3 SWEEPING HELLFIRE BEAM WALL (Dive under or climb over, or Barrel Roll through!) ---
    this.beamMat = new StandardMaterial('krampusHellfireBeamMat', scene);
    this.beamMat.emissiveColor = new Color3(1.0, 0.28, 0.08);
    this.beamMat.diffuseColor = Color3.Black();
    this.beamMat.alpha = 0.88;
    this.beamMat.disableLighting = true;

    this.beamMesh = MeshBuilder.CreateCylinder(
      'krampusHellfireBeam',
      { diameter: 1.9, height: 64, tessellation: 12 },
      scene
    );
    this.beamMesh.rotation.z = Math.PI / 2;
    this.beamMesh.material = this.beamMat;
    this.beamMesh.isVisible = false;

    this.root.setEnabled(false);
  }

  private spawnFireball(origin: Vector3, vel: Vector3): void {
    const fRoot = new TransformNode(`krampusFireball_${Date.now()}`, this.scene);
    fRoot.position.copyFrom(origin);

    const core = MeshBuilder.CreatePolyhedron('kFbCore', { type: 2, size: 0.78 }, this.scene);
    core.material = this.fireballCoreMat;
    core.parent = fRoot;

    const flare = MeshBuilder.CreateSphere('kFbFlare', { diameter: 2.15, segments: 12 }, this.scene);
    flare.material = this.fireballFlareMat;
    flare.parent = fRoot;

    const ringA = MeshBuilder.CreateTorus('kFbRingA', { diameter: 2.35, thickness: 0.11, tessellation: 18 }, this.scene);
    ringA.material = this.fireballRingMat;
    ringA.parent = fRoot;

    const ringB = MeshBuilder.CreateTorus('kFbRingB', { diameter: 1.95, thickness: 0.09, tessellation: 16 }, this.scene);
    ringB.rotation.x = Math.PI / 2;
    ringB.material = this.fireballRingMat;
    ringB.parent = fRoot;

    this.orbs.push({ root: fRoot, ringA, ringB, pos: origin.clone(), vel, age: 0, grazed: false });
  }

  reset(enabled: boolean, firstAtSec: number, intervalSec: number, maxHp = 160): void {
    this.enabled = enabled;
    this.phase = 'dormant';
    this.maxHp = Math.max(80, maxHp);
    this.hp = this.maxHp;
    this.timerToNextHunt = firstAtSec;
    this.intervalSec = intervalSec;
    this.phaseTimer = 0;
    this.attackTimer = 0;
    this.beamCooldown = 5.5;
    this.beamState = 'idle';
    this.beamTimer = 0;
    this.beamHitThisSweep = false;
    this.beamGrazedThisSweep = false;
    this.hitFlashTimer = 0;
    this.batsSummonedPhase3 = false;
    this.beamMesh.isVisible = false;
    this.krampusLight.intensity = 0;
    this.smokeAura.stop();
    this.emberSparks.stop();
    this.root.setEnabled(false);
    this.clearOrbs();
  }

  scaleMaxHp(nextMaxHp: number): void {
    this.maxHp = Math.max(80, nextMaxHp);
  }

  get worldPosition(): Vector3 {
    return this.root.position;
  }

  get hpRatio(): number {
    return Math.max(0, Math.min(1, this.hp / Math.max(1, this.maxHp)));
  }

  get bossPhaseNumber(): 1 | 2 | 3 {
    const r = this.hpRatio;
    if (r <= 0.35) return 3;
    if (r <= 0.68) return 2;
    return 1;
  }

  get isBeamWarning(): boolean {
    return this.beamState === 'charging' || this.beamState === 'firing';
  }

  isCombatTargetable(): boolean {
    return this.root.isEnabled() && (this.phase === 'warning' || this.phase === 'chasing' || this.phase === 'staggered');
  }

  damageBoss(amount: number): { staggeredNow: boolean } {
    if (!this.isCombatTargetable()) return { staggeredNow: false };
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlashTimer = 0.14;
    if (this.hp <= 0 && this.phase !== 'staggered') {
      this.phase = 'staggered';
      this.phaseTimer = 4.8;
      this.beamState = 'idle';
      this.beamMesh.isVisible = false;
      this.clearOrbs();
      return { staggeredNow: true };
    }
    return { staggeredNow: false };
  }

  private clearOrbs(): void {
    for (const o of this.orbs) o.root.dispose(false, true);
    this.orbs.length = 0;
  }

  getIntensity(): number {
    if (this.phase === 'foreshadow') return 0.55;
    if (this.phase === 'warning') return 0.85;
    if (this.phase === 'chasing' || this.phase === 'staggered') return 1.0;
    return 0;
  }

  /**
   * Snow Shield Pulse (E) can Banish Krampus cleanly once his HP is broken (staggered)
   * or below 40% HP while within range! Above 40%, E deals heavy stagger damage instead
   * so the boss is a true multi-phase fight rather than a 1-button instant delete.
   */
  canBeBanished(sleighPos: Vector3, pulseRadius: number): boolean {
    if (!this.root.isEnabled()) return false;
    if (this.phase === 'staggered') {
      return Vector3.Distance(sleighPos, this.root.position) <= pulseRadius * 1.45;
    }
    if (this.phase === 'chasing' && this.hpRatio <= 0.4) {
      return Vector3.Distance(sleighPos, this.root.position) <= pulseRadius;
    }
    return false;
  }

  tryBanish(sleighPos: Vector3, pulseRadius: number): boolean {
    if (!this.canBeBanished(sleighPos, pulseRadius)) return false;
    this.phase = 'stunned';
    this.phaseTimer = 2.1;
    this.beamState = 'idle';
    this.beamMesh.isVisible = false;
    this.clearOrbs();
    return true;
  }

  /**
   * When Santa fires Snow Shield Pulse while Krampus is still above 40% HP,
   * it stuns his beam, reflects all nearby fireballs, and deals solid frost damage!
   */
  applyShieldShockwave(
    sleighPos: Vector3,
    pulseRadius: number,
    onParryFireball: (origin: Vector3, krampusPos: Vector3) => void
  ): { hitBoss: boolean; parriedCount: number; staggeredNow: boolean } {
    let parriedCount = 0;
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      if (Vector3.Distance(o.pos, sleighPos) <= pulseRadius) {
        const origin = o.pos.clone();
        o.root.dispose(false, true);
        this.orbs.splice(i, 1);
        parriedCount++;
        if (this.root.isEnabled()) {
          onParryFireball(origin, this.root.position.clone());
        }
      }
    }
    if (this.isCombatTargetable() && Vector3.Distance(sleighPos, this.root.position) <= pulseRadius * 1.15) {
      this.beamState = 'idle';
      this.beamMesh.isVisible = false;
      const res = this.damageBoss(28);
      return { hitBoss: true, parriedCount, staggeredNow: res.staggeredNow };
    }
    return { hitBoss: false, parriedCount, staggeredNow: false };
  }

  update(
    dt: number,
    time: number,
    sleighPos: Vector3,
    sleighVel: Vector3,
    sleighHeading: number,
    isEvadingOrShielded: boolean,
    callbacks: {
      onForeshadow: () => void;
      onChaseStart: () => void;
      onHitPlayer: (label: string) => void;
      onParryFireball: (origin: Vector3, krampusPos: Vector3) => void;
      onGrazed: () => void;
      onBeamWarning: (highBeam: boolean) => void;
      onSummonBats: () => void;
      onEscaped: () => void;
    }
  ): void {
    const fwdX = Math.sin(sleighHeading);
    const fwdZ = Math.cos(sleighHeading);
    const rightX = Math.cos(sleighHeading);
    const rightZ = -Math.sin(sleighHeading);

    // Update active magma fireballs with Barrel Roll Parry + Graze detection in full 360° space!
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.age += dt;
      o.pos.addInPlace(o.vel.scale(dt));
      o.root.position.copyFrom(o.pos);
      o.ringA.rotation.y += dt * 7.5;
      o.ringA.rotation.z += dt * 4.2;
      o.ringB.rotation.x -= dt * 6.8;
      o.root.scaling.setAll(1 + Math.sin(time * 24 + i) * 0.1);

      const dist = Vector3.Distance(o.pos, sleighPos);
      if (isEvadingOrShielded && dist < 5.6) {
        const origin = o.pos.clone();
        o.root.dispose(false, true);
        this.orbs.splice(i, 1);
        callbacks.onParryFireball(origin, this.root.position.clone());
        continue;
      }
      if (dist < 2.85) {
        o.root.dispose(false, true);
        this.orbs.splice(i, 1);
        callbacks.onHitPlayer('Struck by Krampus Shadow Fire!');
        continue;
      }
      if (!o.grazed && dist < GAME_CONFIG.combat.grazeRadius) {
        o.grazed = true;
        callbacks.onGrazed();
      }
      if (o.age > 3.6 || dist > 110) {
        o.root.dispose(false, true);
        this.orbs.splice(i, 1);
      }
    }

    if (!this.enabled) return;

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      const flash = 1 + Math.sin(time * 65) * 0.08;
      this.body.scaling.setAll(flash);
    } else {
      this.body.scaling.setAll(1);
    }

    // Face Krampus menacingly toward Santa at all 360° angles!
    if (this.root.isEnabled() && this.phase !== 'stunned') {
      const toSanta = sleighPos.subtract(this.root.position);
      this.root.rotation.y = Math.atan2(toSanta.x, toSanta.z) + Math.PI;
    }

    // Powerful articulated wing beats, menacing claw sway, tattered cloak flutter & hellfire flicker!
    if (this.root.isEnabled()) {
      const wingCycle = time * 5.6;
      const flapY = Math.sin(wingCycle) * 0.56;
      const flapZ = Math.cos(wingCycle) * 0.16;
      this.leftWing.rotation.y = -0.22 + flapY;
      this.leftWing.rotation.z = flapZ;
      this.rightWing.rotation.y = 0.22 - flapY;
      this.rightWing.rotation.z = -flapZ;

      this.headPivot.rotation.x = 0.12 + Math.sin(time * 3.2) * 0.08;
      this.headPivot.rotation.y = Math.sin(time * 2.1) * 0.16;

      this.leftArm.rotation.x = Math.sin(time * 4.4) * 0.24 - 0.18;
      this.rightArm.rotation.x = Math.cos(time * 3.6) * 0.16;

      this.cloakStrips.forEach((strip, idx) => {
        strip.rotation.x = 0.24 + Math.sin(time * 9 + idx * 1.1) * 0.18;
      });

      this.flameTongues.forEach((tongue, idx) => {
        const flicker = 0.85 + Math.sin(time * 28 + idx * 2.1) * 0.26;
        tongue.scaling.set(0.92 + Math.cos(time * 20 + idx) * 0.1, flicker, 0.92);
      });
    }

    if (this.phase === 'dormant') {
      this.timerToNextHunt -= dt;
      if (this.timerToNextHunt <= 0) {
        this.phase = 'foreshadow';
        this.phaseTimer = 3.2;
        callbacks.onForeshadow();
      }
      return;
    }

    if (this.phase === 'foreshadow') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'warning';
        this.phaseTimer = 1.65;
        this.hp = this.maxHp;
        this.beamState = 'idle';
        this.beamCooldown = 5.0;
        this.batsSummonedPhase3 = false;
        this.root.setEnabled(true);
        this.krampusLight.intensity = 2.8;
        this.smokeAura.start();
        this.emberSparks.start();
        this.root.position.set(
          sleighPos.x + fwdX * 34 + rightX * 14,
          sleighPos.y + 8,
          sleighPos.z + fwdZ * 34 + rightZ * 14
        );
        callbacks.onChaseStart();
      }
      return;
    }

    if (this.phase === 'warning') {
      this.phaseTimer -= dt;
      const target = new Vector3(
        sleighPos.x + fwdX * 28,
        sleighPos.y + 3.0,
        sleighPos.z + fwdZ * 28
      );
      Vector3.LerpToRef(this.root.position, target, Math.min(1, dt * 3.8), this.root.position);
      if (this.phaseTimer <= 0) {
        this.phase = 'chasing';
        this.phaseTimer = 26.0;
        this.attackTimer = 1.1;
      }
      return;
    }

    if (this.phase === 'chasing') {
      this.phaseTimer -= dt;
      this.attackTimer -= dt;
      const pNum = this.bossPhaseNumber;

      if (pNum === 3 && !this.batsSummonedPhase3) {
        this.batsSummonedPhase3 = true;
        callbacks.onSummonBats();
      }

      const swaySpeed = pNum === 3 ? 2.5 : pNum === 2 ? 2.05 : 1.7;
      const swaySide = Math.sin(time * swaySpeed) * 14;
      const distAhead = pNum === 3 ? 23.5 : 27.0;
      const target = new Vector3(
        sleighPos.x + fwdX * distAhead + rightX * swaySide,
        Math.max(14.0, Math.min(23.5, sleighPos.y + 2.0 + Math.cos(time * 2.9) * 2.0)),
        sleighPos.z + fwdZ * distAhead + rightZ * swaySide
      );
      Vector3.LerpToRef(this.root.position, target, Math.min(1, dt * 4.0), this.root.position);
      this.body.position.y = Math.sin(time * 5.2) * 0.4;
      this.body.rotation.z = Math.sin(time * 2.6) * 0.14;

      // Phase 2 & 3: Telegraphed Horizontal Sweeping Hellfire Beam Wall aligned perpendicular to Santa!
      if (pNum >= 2) {
        if (this.beamState === 'idle') {
          this.beamCooldown -= dt;
          if (this.beamCooldown <= 0) {
            this.beamState = 'charging';
            this.beamTimer = 1.25;
            this.beamHitThisSweep = false;
            this.beamGrazedThisSweep = false;
            const highBeam = Math.random() < 0.5;
            this.beamTargetY = highBeam ? 19.6 : 13.4;
            this.beamMesh.isVisible = true;
            this.beamMesh.scaling.set(0.18, 1, 0.18);
            this.beamMat.emissiveColor.set(1.0, 0.62, 0.14);
            this.beamMat.alpha = 0.45;
            callbacks.onBeamWarning(highBeam);
          }
        } else if (this.beamState === 'charging') {
          this.beamTimer -= dt;
          this.beamMesh.position.set(sleighPos.x + fwdX * 14, this.beamTargetY, sleighPos.z + fwdZ * 14);
          this.beamMesh.rotation.y = sleighHeading;
          const pulse = 0.2 + Math.abs(Math.sin(time * 24)) * 0.22;
          this.beamMesh.scaling.set(pulse, 1, pulse);
          if (this.beamTimer <= 0) {
            this.beamState = 'firing';
            this.beamTimer = 0.95;
            this.beamMat.emissiveColor.set(1.0, 0.2, 0.06);
            this.beamMat.alpha = 0.92;
          }
        } else if (this.beamState === 'firing') {
          this.beamTimer -= dt;
          this.beamMesh.position.set(sleighPos.x + fwdX * 2.0, this.beamTargetY, sleighPos.z + fwdZ * 2.0);
          this.beamMesh.rotation.y = sleighHeading;
          const thick = 1.15 + Math.sin(time * 45) * 0.22;
          this.beamMesh.scaling.set(thick, 1, thick);

          const dy = Math.abs(sleighPos.y - this.beamTargetY);
          if (!this.beamHitThisSweep && !isEvadingOrShielded && dy < 2.2) {
            this.beamHitThisSweep = true;
            callbacks.onHitPlayer('Scorched by Krampus Hellfire Beam!');
          } else if (!this.beamHitThisSweep && !this.beamGrazedThisSweep && dy < 4.5) {
            this.beamGrazedThisSweep = true;
            callbacks.onGrazed();
          }

          if (this.beamTimer <= 0) {
            this.beamState = 'idle';
            this.beamMesh.isVisible = false;
            this.beamCooldown = pNum === 3 ? 5.2 : 6.8;
          }
        }
      }

      // 360° Aimed Magma Fireball Volleys intercepting Santa's predicted position!
      if (this.attackTimer <= 0 && this.beamState !== 'firing') {
        this.attackTimer = pNum === 3 ? 1.55 : pNum === 2 ? 1.85 : 2.05;
        const spawnPos = this.root.position.add(new Vector3(0, 2.0, 0));
        const travelTime = pNum === 3 ? 0.92 : 1.08;
        const predicted = sleighPos.add(sleighVel.scale(travelTime * 0.65));
        const spreads = pNum === 1 ? [-5.5, 5.5] : [-9.5, 0, 9.5];
        for (const sx of spreads) {
          const aimPt = new Vector3(predicted.x + rightX * sx, predicted.y, predicted.z + rightZ * sx);
          const vel = aimPt.subtract(spawnPos).scale(1 / travelTime);
          this.spawnFireball(spawnPos, vel);
        }
      }

      if (this.phaseTimer <= 0) {
        this.phase = 'dormant';
        this.timerToNextHunt = this.intervalSec;
        this.beamState = 'idle';
        this.beamMesh.isVisible = false;
        this.krampusLight.intensity = 0;
        this.smokeAura.stop();
        this.emberSparks.stop();
        this.root.setEnabled(false);
        this.clearOrbs();
        callbacks.onEscaped();
      }
      return;
    }

    if (this.phase === 'staggered') {
      this.phaseTimer -= dt;
      const target = new Vector3(
        sleighPos.x + fwdX * 18,
        sleighPos.y + 1.4,
        sleighPos.z + fwdZ * 18
      );
      Vector3.LerpToRef(this.root.position, target, Math.min(1, dt * 4.5), this.root.position);
      this.body.rotation.z = Math.sin(time * 18) * 0.25;
      this.body.rotation.y = Math.sin(time * 11) * 0.35;
      if (this.phaseTimer <= 0) {
        this.phase = 'dormant';
        this.timerToNextHunt = this.intervalSec;
        this.krampusLight.intensity = 0;
        this.smokeAura.stop();
        this.emberSparks.stop();
        this.root.setEnabled(false);
        this.body.rotation.set(0, 0, 0);
        callbacks.onEscaped();
      }
      return;
    }

    if (this.phase === 'stunned') {
      this.phaseTimer -= dt;
      this.root.position.y += dt * 16;
      this.root.position.x += fwdX * dt * 28;
      this.root.position.z += fwdZ * dt * 28;
      this.body.rotation.y += dt * 12;
      if (this.phaseTimer <= 0) {
        this.phase = 'dormant';
        this.timerToNextHunt = this.intervalSec;
        this.krampusLight.intensity = 0;
        this.smokeAura.stop();
        this.emberSparks.stop();
        this.root.setEnabled(false);
        this.body.rotation.set(0, 0, 0);
      }
    }
  }

  dispose(): void {
    this.clearOrbs();
    this.beamMesh.dispose();
    this.beamMat.dispose();
    this.smokeAura.dispose();
    this.emberSparks.dispose();
    this.krampusLight.dispose();
    this.fireballCoreMat.dispose();
    this.fireballFlareMat.dispose();
    this.fireballRingMat.dispose();
    this.root.dispose(false, true);
  }
}
