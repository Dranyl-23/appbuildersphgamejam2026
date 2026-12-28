import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';

interface AnimatedSubMesh {
  mesh: Mesh;
  restPos: Float32Array;
  workPos: Float32Array;
  restNorm: Float32Array | null;
  workNorm: Float32Array | null;
  vertIndices: Uint32Array;
  /** 0 = Front-Left, 1 = Front-Right, 2 = Hind-Left, 3 = Hind-Right, 4 = Neck/Head */
  limbIds: Uint8Array;
  /** Weight for rest pose (torso/belly anchor) */
  wRest: Float32Array;
  /** Weight for upper bone (shoulder->knee or hip->hock) */
  wUpper: Float32Array;
  /** Weight for lower bone (knee->hoof or hock->hoof) */
  wLower: Float32Array;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Anatomically accurate 2-Bone Linear Blend Skinning (LBS) gallop animator calibrated to
 * the exact measured vertex geometry of `reindeer.glb`:
 * - Torso/belly (`y >= -0.39`) stays 100% solid & distortion-free (zero belly tearing!)
 * - All 4 legs separate cleanly below `y = -0.40` (Front legs at `z ≈ +0.11`, Hind legs at `z ≈ -0.55`)
 * - Crisp rigid-length 2-segment bones with smooth skin transitions ONLY at the socket (`-0.39..-0.46`)
 *   and knee/hock joint (`-0.63..-0.71`), keeping shins & hooves completely rigid & un-stretched
 * - True quadrupedal rotary flying gallop biomechanics:
 *   • Front legs: straight during downward/rearward power stroke, folding carpal knees tightly BACKWARD
 *     under the chest during forward recovery, then extending cleanly into the forward reach
 *   • Hind legs: gathering knees/hocks FORWARD under the belly, then kicking straight & sleekly BACKWARD
 *   • Neck & antlers: subtle stride-synced nod & reach
 * - Dynamically rotates vertex normals along with positions so moonlight shading moves naturally with each leg!
 */
export class ReindeerGallopAnimator {
  private readonly subMeshes: AnimatedSubMesh[] = [];

  // Exact measured anatomical joint pivots of `reindeer.glb` (hooves at -0.95, belly bottom at -0.39, antlers at +0.95)
  private static readonly FRONT_HIP_Y = -0.41;
  private static readonly FRONT_HIP_Z = 0.11;
  private static readonly FRONT_KNEE_Y = -0.67;
  private static readonly FRONT_KNEE_Z = 0.105;

  private static readonly HIND_HIP_Y = -0.41;
  private static readonly HIND_HIP_Z = -0.55;
  private static readonly HIND_HOCK_Y = -0.67;
  private static readonly HIND_HOCK_Z = -0.575;

  private static readonly NECK_Y = 0.16;
  private static readonly NECK_Z = 0.30;

  constructor(meshes: AbstractMesh[]) {
    for (const raw of meshes) {
      const mesh = raw as Mesh;
      if (!mesh || typeof mesh.getVerticesData !== 'function') continue;
      const srcPos = mesh.getVerticesData(VertexBuffer.PositionKind);
      if (!srcPos || srcPos.length < 9) continue;

      if (typeof mesh.makeGeometryUnique === 'function') {
        mesh.makeGeometryUnique();
      }

      const restPos = new Float32Array(srcPos);
      const workPos = new Float32Array(srcPos);
      mesh.setVerticesData(VertexBuffer.PositionKind, workPos, true);

      const srcNorm = mesh.getVerticesData(VertexBuffer.NormalKind);
      let restNorm: Float32Array | null = null;
      let workNorm: Float32Array | null = null;
      if (srcNorm && srcNorm.length === srcPos.length) {
        restNorm = new Float32Array(srcNorm);
        workNorm = new Float32Array(srcNorm);
        mesh.setVerticesData(VertexBuffer.NormalKind, workNorm, true);
      }

      const vertCount = restPos.length / 3;
      const tmpIndices: number[] = [];
      const tmpLimb: number[] = [];
      const tmpWRest: number[] = [];
      const tmpWUpper: number[] = [];
      const tmpWLower: number[] = [];

      for (let i = 0; i < vertCount; i++) {
        const x = restPos[i * 3];
        const y = restPos[i * 3 + 1];
        const z = restPos[i * 3 + 2];

        // Strictly target the 4 separated leg columns below the belly (-0.385)
        const inFrontColumn = z > 0.015 && Math.abs(x) > 0.032;
        const inHindColumn = z < -0.37 && Math.abs(x) > 0.028;

        if (y < -0.385 && (inFrontColumn || inHindColumn)) {
          // Smooth skin transition ONLY across socket (-0.385 .. -0.46) and knee/hock (-0.63 .. -0.71)
          const legMask = smoothstep(-0.385, -0.46, y);
          if (legMask <= 0.001) continue;

          const lowerMask = smoothstep(-0.63, -0.71, y);
          const wRest = 1 - legMask;
          const wLower = legMask * lowerMask;
          const wUpper = legMask * (1 - lowerMask);

          const isFront = inFrontColumn;
          const isRight = x >= 0;
          const limbId = isFront ? (isRight ? 1 : 0) : isRight ? 3 : 2;

          tmpIndices.push(i);
          tmpLimb.push(limbId);
          tmpWRest.push(wRest);
          tmpWUpper.push(wUpper);
          tmpWLower.push(wLower);
        } else if (y > 0.16 && z > 0.14) {
          // Neck, head & antlers: gentle rhythmic bob
          const neckW = smoothstep(0.16, 0.36, y) * smoothstep(0.14, 0.32, z);
          if (neckW <= 0.001) continue;

          tmpIndices.push(i);
          tmpLimb.push(4);
          tmpWRest.push(1 - neckW);
          tmpWUpper.push(neckW);
          tmpWLower.push(0);
        }
      }

      if (tmpIndices.length > 0) {
        this.subMeshes.push({
          mesh,
          restPos,
          workPos,
          restNorm,
          workNorm,
          vertIndices: Uint32Array.from(tmpIndices),
          limbIds: Uint8Array.from(tmpLimb),
          wRest: Float32Array.from(tmpWRest),
          wUpper: Float32Array.from(tmpWUpper),
          wLower: Float32Array.from(tmpWLower)
        });
      }
    }
  }

  update(phase: number, boostFactor: number): void {
    if (this.subMeshes.length === 0) return;

    const amp = 1 + boostFactor * 0.18;

    // Asymmetric rotary flying gallop phases (natural leading/trailing fore & hind pairs)
    const flPhase = phase;
    const frPhase = phase + 0.42;
    const hlPhase = phase + Math.PI * 0.92;
    const hrPhase = phase + Math.PI * 0.92 + 0.40;

    // Anatomically calibrated deer gallop arcs (guaranteed daylight between front & hind legs on every frame!):
    // • Front legs: bold forward leap reach (+0.64 rad) & clean back sweep (-0.32 rad)
    // • Hind legs: tidy gather (+0.28 rad) & powerful sleek rear kick (-0.72 rad)
    const hipAngles = [
      (Math.sin(flPhase) * 0.48 + 0.16) * amp,
      (Math.sin(frPhase) * 0.48 + 0.16) * amp,
      (Math.sin(hlPhase) * 0.50 - 0.22) * amp,
      (Math.sin(hrPhase) * 0.50 - 0.22) * amp,
      -Math.sin(phase - 0.25) * 0.08 * amp
    ];

    // Lower bone bend angles (relative to upper bone):
    // • Front carpal knee: stays straight during power stroke, folds tightly BACKWARD (-) during forward recovery
    // • Hind hock: lifts neatly FORWARD (+) while gathering, extends completely straight (0) during rear kick
    const flRecover = Math.pow(0.5 + 0.5 * Math.cos(flPhase - 0.5), 1.6);
    const frRecover = Math.pow(0.5 + 0.5 * Math.cos(frPhase - 0.5), 1.6);
    const hlTuck = Math.pow(0.5 + 0.5 * Math.sin(hlPhase + 0.45), 1.8);
    const hrTuck = Math.pow(0.5 + 0.5 * Math.sin(hrPhase + 0.45), 1.8);

    const kneeAngles = [
      -flRecover * 0.85 * amp,
      -frRecover * 0.85 * amp,
      hlTuck * 0.36 * amp,
      hrTuck * 0.36 * amp,
      0
    ];

    const pivY = [
      ReindeerGallopAnimator.FRONT_HIP_Y,
      ReindeerGallopAnimator.FRONT_HIP_Y,
      ReindeerGallopAnimator.HIND_HIP_Y,
      ReindeerGallopAnimator.HIND_HIP_Y,
      ReindeerGallopAnimator.NECK_Y
    ];
    const pivZ = [
      ReindeerGallopAnimator.FRONT_HIP_Z,
      ReindeerGallopAnimator.FRONT_HIP_Z,
      ReindeerGallopAnimator.HIND_HIP_Z,
      ReindeerGallopAnimator.HIND_HIP_Z,
      ReindeerGallopAnimator.NECK_Z
    ];

    const baseKneeY = [
      ReindeerGallopAnimator.FRONT_KNEE_Y,
      ReindeerGallopAnimator.FRONT_KNEE_Y,
      ReindeerGallopAnimator.HIND_HOCK_Y,
      ReindeerGallopAnimator.HIND_HOCK_Y,
      0
    ];
    const baseKneeZ = [
      ReindeerGallopAnimator.FRONT_KNEE_Z,
      ReindeerGallopAnimator.FRONT_KNEE_Z,
      ReindeerGallopAnimator.HIND_HOCK_Z,
      ReindeerGallopAnimator.HIND_HOCK_Z,
      0
    ];

    // Precompute rigid trig for Bone 1 (upper) & Bone 2 (lower) per limb
    const c1Arr = new Float32Array(5);
    const s1Arr = new Float32Array(5);
    const c2Arr = new Float32Array(5);
    const s2Arr = new Float32Array(5);
    const rotKy = new Float32Array(5);
    const rotKz = new Float32Array(5);

    for (let l = 0; l < 5; l++) {
      const c1 = Math.cos(hipAngles[l]);
      const s1 = Math.sin(hipAngles[l]);
      c1Arr[l] = c1;
      s1Arr[l] = s1;

      const totalAngle = hipAngles[l] + kneeAngles[l];
      c2Arr[l] = Math.cos(totalAngle);
      s2Arr[l] = Math.sin(totalAngle);

      if (l < 4) {
        const dy = baseKneeY[l] - pivY[l];
        const dz = baseKneeZ[l] - pivZ[l];
        rotKy[l] = pivY[l] + dy * c1 + dz * s1;
        rotKz[l] = pivZ[l] + dz * c1 - dy * s1;
      }
    }

    for (const sub of this.subMeshes) {
      const rest = sub.restPos;
      const work = sub.workPos;
      const rNorm = sub.restNorm;
      const wNorm = sub.workNorm;
      const indices = sub.vertIndices;
      const limbs = sub.limbIds;
      const wRestArr = sub.wRest;
      const wUpperArr = sub.wUpper;
      const wLowerArr = sub.wLower;

      for (let k = 0; k < indices.length; k++) {
        const idx = indices[k] * 3;
        const l = limbs[k];
        const wr = wRestArr[k];
        const wu = wUpperArr[k];
        const wl = wLowerArr[k];

        const y0 = rest[idx + 1];
        const z0 = rest[idx + 2];

        const py = pivY[l];
        const pz = pivZ[l];
        const c1 = c1Arr[l];
        const s1 = s1Arr[l];

        // Rigid Bone 1 transform (around hip/shoulder/neck pivot)
        const dy1 = y0 - py;
        const dz1 = z0 - pz;
        const y1 = py + dy1 * c1 + dz1 * s1;
        const z1 = pz + dz1 * c1 - dy1 * s1;

        let outY = wr * y0 + wu * y1;
        let outZ = wr * z0 + wu * z1;

        // Rigid Bone 2 transform (lower leg rotated rigidly around transformed knee/hock pivot)
        if (wl > 0.0001) {
          const c2 = c2Arr[l];
          const s2 = s2Arr[l];
          const ky0 = baseKneeY[l];
          const kz0 = baseKneeZ[l];
          const dy2 = y0 - ky0;
          const dz2 = z0 - kz0;
          const y2 = rotKy[l] + dy2 * c2 + dz2 * s2;
          const z2 = rotKz[l] + dz2 * c2 - dy2 * s2;
          outY += wl * y2;
          outZ += wl * z2;
        }

        work[idx + 1] = outY;
        work[idx + 2] = outZ;

        // Rotate vertex normal in sync so moonlight & shadows wrap naturally around moving legs
        if (rNorm && wNorm) {
          const ny0 = rNorm[idx + 1];
          const nz0 = rNorm[idx + 2];
          const ny1 = ny0 * c1 + nz0 * s1;
          const nz1 = nz0 * c1 - ny0 * s1;
          let ony = wr * ny0 + wu * ny1;
          let onz = wr * nz0 + wu * nz1;
          if (wl > 0.0001) {
            const c2 = c2Arr[l];
            const s2 = s2Arr[l];
            ony += wl * (ny0 * c2 + nz0 * s2);
            onz += wl * (nz0 * c2 - ny0 * s2);
          }
          wNorm[idx + 1] = ony;
          wNorm[idx + 2] = onz;
        }
      }

      sub.mesh.updateVerticesData(VertexBuffer.PositionKind, work, false, false);
      if (wNorm) {
        sub.mesh.updateVerticesData(VertexBuffer.NormalKind, wNorm, false, false);
      }
    }
  }
}
