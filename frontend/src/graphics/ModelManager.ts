import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { Scene } from '@babylonjs/core/scene';
import '@babylonjs/loaders/glTF';

export type ModelKey =
  | 'santa_sleigh'
  | 'santa_claus'
  | 'reindeer'
  | 'krampus_boss'
  | 'bahay_na_bato'
  | 'simbang_church'
  | 'village_house'
  | 'jeepney'
  | 'christmas_tree'
  | 'shadow_bat'
  | 'snowman';

const MODEL_FILES: Record<ModelKey, string> = {
  santa_sleigh: 'santa-sleigh.glb',
  santa_claus: 'santa-claus.glb',
  reindeer: 'reindeer.glb',
  krampus_boss: 'krampus-boss.glb',
  bahay_na_bato: 'bahay-na-bato.glb',
  simbang_church: 'simbang-church.glb',
  village_house: 'village-house.glb',
  jeepney: 'jeepney.glb',
  christmas_tree: 'christmas-tree.glb',
  shadow_bat: 'shadow-bat.glb',
  snowman: 'snowman.glb'
};

export interface InstantiateOptions {
  name: string;
  targetHeight?: number;
  targetMaxExtent?: number;
  groundAtY0?: boolean;
  rotationY?: number;
  emissiveTint?: [number, number, number];
  cloneMeshes?: boolean;
  parent?: TransformNode;
}

export interface ModelInstance {
  root: TransformNode;
  meshes: AbstractMesh[];
  dispose: () => void;
}

/**
 * Loads CC0 20k-triangle PBR `.glb` models from `/models/` into reusable Babylon AssetContainers,
 * auto-normalizes scale, grounding, and midnight PBR visibility, and instantiates cleanly across the scene.
 */
export class ModelManager {
  private readonly containers = new Map<ModelKey, AssetContainer>();
  private readonly pending = new Map<ModelKey, Promise<AssetContainer | null>>();

  constructor(private readonly scene: Scene) {}

  async preload(keys: ModelKey[]): Promise<void> {
    await Promise.all(keys.map((k) => this.load(k)));
  }

  async preloadAll(): Promise<void> {
    await this.preload(Object.keys(MODEL_FILES) as ModelKey[]);
  }

  has(key: ModelKey): boolean {
    return this.containers.has(key);
  }

  async load(key: ModelKey): Promise<AssetContainer | null> {
    const cached = this.containers.get(key);
    if (cached) return cached;

    const inflight = this.pending.get(key);
    if (inflight) return inflight;

    const filename = MODEL_FILES[key];
    const promise = SceneLoader.LoadAssetContainerAsync('/models/', filename, this.scene)
      .then((container) => {
        // Tune PBR materials once on the master container for balanced moonlit night shading (no washed-out glare)
        for (const mat of container.materials) {
          const pbr = mat as PBRMaterial;
          if (pbr && typeof pbr.metallic === 'number') {
            pbr.environmentIntensity = 0.78;
            if (pbr.roughness !== null && pbr.roughness !== undefined && pbr.roughness > 0.92) {
              pbr.roughness = 0.84;
            }
          }
        }
        this.containers.set(key, container);
        return container;
      })
      .catch((err) => {
        console.warn(`[ModelManager] Could not load /models/${filename}:`, err);
        return null;
      });

    this.pending.set(key, promise);
    return promise;
  }

  /**
   * Synchronously instantiates an already-loaded model, normalized to exact target dimensions.
   */
  instantiate(key: ModelKey, opts: InstantiateOptions): ModelInstance | null {
    const container = this.containers.get(key);
    if (!container) return null;

    const inst = container.instantiateModelsToScene(
      (sourceName) => `${opts.name}_${sourceName}`,
      false,
      opts.cloneMeshes ? { doNotInstantiate: true } : undefined
    );
    const holder = new TransformNode(opts.name, this.scene);
    const inner = new TransformNode(`${opts.name}_fit`, this.scene);
    inner.parent = holder;

    const meshes: AbstractMesh[] = [];
    for (const rootNode of inst.rootNodes) {
      rootNode.parent = inner;
      rootNode.getChildMeshes(false).forEach((m) => meshes.push(m));
      if ('getBoundingInfo' in rootNode) {
        meshes.push(rootNode as AbstractMesh);
      }
    }

    // Measure exact aggregate bounding box at world origin BEFORE parenting/rotating
    // so parent world transforms never skew the model's centering offset!
    holder.computeWorldMatrix(true);
    inner.computeWorldMatrix(true);
    let min = new Vector3(Infinity, Infinity, Infinity);
    let max = new Vector3(-Infinity, -Infinity, -Infinity);
    let validBounds = false;

    for (const m of meshes) {
      if (m.getTotalVertices() <= 0) continue;
      m.computeWorldMatrix(true);
      m.refreshBoundingInfo({});
      const bi = m.getBoundingInfo();
      min = Vector3.Minimize(min, bi.boundingBox.minimumWorld);
      max = Vector3.Maximize(max, bi.boundingBox.maximumWorld);
      validBounds = true;

      if (opts.emissiveTint && m.material) {
        const pbr = m.material as PBRMaterial;
        if (pbr.emissiveColor) {
          pbr.emissiveColor = new Color3(opts.emissiveTint[0], opts.emissiveTint[1], opts.emissiveTint[2]);
        }
      }
    }

    if (validBounds) {
      const size = max.subtract(min);
      const center = min.add(max).scale(0.5);
      let scale = 1;
      if (opts.targetHeight && size.y > 0.001) {
        scale = opts.targetHeight / size.y;
      } else if (opts.targetMaxExtent) {
        const maxDim = Math.max(size.x, size.y, size.z);
        if (maxDim > 0.001) scale = opts.targetMaxExtent / maxDim;
      }

      inner.scaling.setAll(scale);
      const yShift = opts.groundAtY0 ? -min.y * scale : -center.y * scale;
      inner.position.set(-center.x * scale, yShift, -center.z * scale);
    }

    if (opts.rotationY) {
      holder.rotation.y = opts.rotationY;
    }
    if (opts.parent) {
      holder.parent = opts.parent;
    }

    return {
      root: holder,
      meshes,
      dispose: () => {
        inst.dispose();
        holder.dispose(false, true);
      }
    };
  }

  /**
   * Convenience async helper: loads model if needed, then instantiates and attaches to parent.
   */
  async instantiateAsync(key: ModelKey, opts: InstantiateOptions): Promise<ModelInstance | null> {
    const c = await this.load(key);
    if (!c) return null;
    return this.instantiate(key, opts);
  }

  dispose(): void {
    for (const c of this.containers.values()) {
      c.dispose();
    }
    this.containers.clear();
    this.pending.clear();
  }
}
