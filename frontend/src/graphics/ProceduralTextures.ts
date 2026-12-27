import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { EquiRectangularCubeTexture } from '@babylonjs/core/Materials/Textures/equiRectangularCubeTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Scene } from '@babylonjs/core/scene';

export interface ProceduralTexturePack {
  environmentCube: EquiRectangularCubeTexture;
  skyDome: DynamicTexture;
  moon: DynamicTexture;
  moonHalo: DynamicTexture;
  auroraCurtain: DynamicTexture;
  twilightCloud: DynamicTexture;
  stardustRibbon: DynamicTexture;
  snowDiffuse: DynamicTexture;
  snowBump: DynamicTexture;
  cobblePath: DynamicTexture;
  iceDiffuse: DynamicTexture;
  cottageWall: DynamicTexture;
  cottageEmissive: DynamicTexture;
  cottageRoof: DynamicTexture;
  chimneyBrick: DynamicTexture;
  mountainRock: DynamicTexture;
  cliffRock: DynamicTexture;
  pineNeedle: DynamicTexture;
  sleighFiligree: DynamicTexture;
  sleighFiligreeBump: DynamicTexture;
  reindeerFur: DynamicTexture;
  reindeerFurBump: DynamicTexture;
  santaVelvetBump: DynamicTexture;
  parolCapiz: DynamicTexture;
  giftWrapPaper: DynamicTexture;
  giftWrapBump: DynamicTexture;
  balloonCanopy: DynamicTexture;
  krampusFur: DynamicTexture;
  krampusWing: DynamicTexture;
  krampusHorn: DynamicTexture;
  beaconBeam: DynamicTexture;
  softSnow: DynamicTexture;
  softSparkle: DynamicTexture;
  softSmoke: DynamicTexture;
  dispose: () => void;
}

/**
 * Generates a 360-degree equirectangular Night + Full Moon + Aurora + Warm Village
 * environment reflection map (IBL) so every PBR gold runner, clearcoat red sleigh,
 * brass lantern, and frozen river reflects real sky & village lights!
 */
function createEnvironmentReflectionCube(scene: Scene): EquiRectangularCubeTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Vertical sky-to-snow twilight irradiance gradient
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, '#071434');
  g.addColorStop(0.32, '#133163');
  g.addColorStop(0.47, '#274d7a');
  g.addColorStop(0.52, '#5a4a38'); // Warm glowing village bounce along horizon!
  g.addColorStop(0.65, '#3b5882'); // Moonlit snow ground bounce
  g.addColorStop(1.0, '#1e3252');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  // Bright Full Moon specular highlight spot (upper left)
  const moonSpot = ctx.createRadialGradient(135, 62, 4, 135, 62, 56);
  moonSpot.addColorStop(0, '#ffffff');
  moonSpot.addColorStop(0.28, 'rgba(215, 240, 255, 0.92)');
  moonSpot.addColorStop(0.65, 'rgba(120, 190, 255, 0.35)');
  moonSpot.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = moonSpot;
  ctx.fillRect(0, 0, 512, 256);

  // Vibrant Emerald-Teal Aurora specular ribbon
  const aur = ctx.createRadialGradient(270, 56, 12, 270, 56, 150);
  aur.addColorStop(0, 'rgba(72, 255, 205, 0.85)');
  aur.addColorStop(0.5, 'rgba(42, 195, 245, 0.42)');
  aur.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aur;
  ctx.fillRect(0, 0, 512, 256);

  // Warm Golden Village Glow Pools along lower horizon (gives gold runners warm highlights!)
  for (const x of [90, 220, 340, 445]) {
    const warm = ctx.createRadialGradient(x, 146, 5, x, 146, 62);
    warm.addColorStop(0, 'rgba(255, 212, 102, 0.82)');
    warm.addColorStop(0.5, 'rgba(255, 162, 52, 0.32)');
    warm.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, 512, 256);
  }

  return new EquiRectangularCubeTexture(canvas.toDataURL('image/png'), scene, 128, false, false);
}

/**
 * Generates crisp painterly procedural PBR textures, tangent-space normal maps,
 * baroque sleigh scrollwork, fur gradients, pine needles, clouds, and stardust ribbons.
 */
export function createProceduralTextures(scene: Scene): ProceduralTexturePack {
  const created: DynamicTexture[] = [];
  const track = (tex: DynamicTexture): DynamicTexture => {
    created.push(tex);
    return tex;
  };

  const environmentCube = createEnvironmentReflectionCube(scene);

  // 1. Rich Midnight-to-Twilight Starfield Sky Dome
  const skyDome = track(new DynamicTexture('skyDomeTex', { width: 1024, height: 512 }, scene, true));
  {
    const ctx = skyDome.getContext();
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0.0, '#03081a');
    g.addColorStop(0.32, '#09183c');
    g.addColorStop(0.58, '#142c62');
    g.addColorStop(0.76, '#1f3d78');
    g.addColorStop(1.0, '#0f2044');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 512);

    const neb = ctx.createRadialGradient(540, 170, 20, 540, 170, 360);
    neb.addColorStop(0, 'rgba(92, 175, 255, 0.24)');
    neb.addColorStop(0.45, 'rgba(138, 86, 228, 0.12)');
    neb.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, 1024, 512);

    let s = 1337;
    const rand = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
    for (let i = 0; i < 720; i++) {
      const x = rand() * 1024;
      const y = rand() * 345;
      const r = rand() < 0.84 ? 0.55 + rand() * 0.9 : 1.4 + rand() * 1.1;
      const a = 0.35 + rand() * 0.65;
      ctx.fillStyle =
        rand() < 0.22
          ? `rgba(175,228,255,${a})`
          : rand() < 0.16
            ? `rgba(255,235,188,${a})`
            : `rgba(255,255,255,${a})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    skyDome.update();
  }

  // 2. High-Contrast Painterly Full Moon (crisp lunar maria & craters, mapped 1:1 to moon disc!)
  const moon = track(new DynamicTexture('moonTex', 512, scene, true));
  {
    const ctx = moon.getContext();
    ctx.clearRect(0, 0, 512, 512);
    // Circular soft moon body with subtle limb shading
    const g = ctx.createRadialGradient(212, 206, 22, 256, 256, 248);
    g.addColorStop(0, '#eef6ff');
    g.addColorStop(0.55, '#cfe0f5');
    g.addColorStop(0.86, '#9cb8dc');
    g.addColorStop(0.97, '#7594bf');
    g.addColorStop(1, 'rgba(117, 148, 191, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(256, 256, 248, 0, Math.PI * 2);
    ctx.fill();

    // Clip maria & craters inside moon circle
    ctx.save();
    ctx.beginPath();
    ctx.arc(256, 256, 244, 0, Math.PI * 2);
    ctx.clip();

    // Iconic lunar seas (maria) — bold enough to read clearly at sky distance!
    const maria: [number, number, number, number][] = [
      [168, 182, 74, 0.56],
      [318, 158, 86, 0.5],
      [292, 312, 78, 0.58],
      [148, 320, 56, 0.5],
      [372, 272, 48, 0.46],
      [234, 246, 44, 0.44],
      [242, 118, 42, 0.42],
      [196, 376, 54, 0.48],
      [340, 214, 42, 0.42]
    ];
    for (const [cx, cy, r, alpha] of maria) {
      const cg = ctx.createRadialGradient(cx - r * 0.16, cy - r * 0.16, r * 0.08, cx, cy, r);
      cg.addColorStop(0, `rgba(56, 80, 122, ${alpha})`);
      cg.addColorStop(0.72, `rgba(82, 108, 152, ${alpha * 0.72})`);
      cg.addColorStop(1, 'rgba(120, 150, 195, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp rim-lit impact craters (Tycho-style rays + bright rims)
    const craters: [number, number, number][] = [
      [205, 368, 20],
      [145, 232, 16],
      [344, 336, 18],
      [286, 198, 14],
      [192, 140, 13],
      [376, 195, 12],
      [252, 294, 11]
    ];
    for (const [cx, cy, r] of craters) {
      ctx.strokeStyle = 'rgba(242, 250, 255, 0.58)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(68, 92, 136, 0.34)';
      ctx.beginPath();
      ctx.arc(cx + 2, cy + 2, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    moon.hasAlpha = true;
    moon.update();
  }

  // 3. Soft Moon Atmospheric Halo
  const moonHalo = track(new DynamicTexture('moonHaloTex', 256, scene, false));
  {
    const ctx = moonHalo.getContext();
    ctx.clearRect(0, 0, 256, 256);
    const g = ctx.createRadialGradient(128, 128, 22, 128, 128, 126);
    g.addColorStop(0, 'rgba(220, 238, 255, 0.78)');
    g.addColorStop(0.38, 'rgba(138, 198, 255, 0.3)');
    g.addColorStop(0.75, 'rgba(72, 142, 240, 0.1)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    moonHalo.hasAlpha = true;
    moonHalo.update();
  }

  // 4. Silky Vertical-Ray Aurora Borealis Curtain
  const auroraCurtain = track(new DynamicTexture('auroraCurtainTex', { width: 512, height: 256 }, scene, false));
  {
    const ctx = auroraCurtain.getContext();
    ctx.clearRect(0, 0, 512, 256);
    for (let x = 0; x < 512; x += 3) {
      const edgeFade = Math.sin((x / 512) * Math.PI);
      const rayStrength = (0.32 + 0.68 * Math.pow(Math.sin(x * 0.068) * 0.5 + 0.5, 2)) * edgeFade;
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0.0, 'rgba(135, 65, 255, 0)');
      g.addColorStop(0.22, `rgba(140, 75, 255, ${0.42 * rayStrength})`);
      g.addColorStop(0.54, `rgba(45, 238, 215, ${0.78 * rayStrength})`);
      g.addColorStop(0.78, `rgba(68, 255, 178, ${0.92 * rayStrength})`);
      g.addColorStop(1.0, 'rgba(42, 255, 195, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 4, 256);
    }
    auroraCurtain.hasAlpha = true;
    auroraCurtain.update();
  }

  // 5. Layered Wispy Moonlit Twilight Cloud Bank (natural silhouettes, no round blobs!)
  const twilightCloud = track(new DynamicTexture('twilightCloudTex', { width: 512, height: 256 }, scene, false));
  {
    const ctx = twilightCloud.getContext();
    ctx.clearRect(0, 0, 512, 256);
    const puffs: [number, number, number, number, number][] = [
      [105, 172, 92, 42, 0.55],
      [182, 148, 108, 48, 0.72],
      [268, 136, 122, 52, 0.78],
      [355, 152, 105, 46, 0.68],
      [424, 176, 78, 36, 0.5],
      [230, 178, 145, 44, 0.62]
    ];
    for (const [cx, cy, rx, ry, a] of puffs) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, -rx * 0.25, rx * 0.08, 0, 0, rx);
      g.addColorStop(0, `rgba(182, 218, 255, ${a * 0.45})`);
      g.addColorStop(0.45, `rgba(54, 82, 138, ${a * 0.58})`);
      g.addColorStop(0.82, `rgba(22, 36, 76, ${a * 0.34})`);
      g.addColorStop(1, 'rgba(12, 22, 52, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    twilightCloud.hasAlpha = true;
    twilightCloud.update();
  }

  // 6. Sweeping Luminous Golden Stardust Magic Stream Texture (rich og-image.jpg swirling galaxy ribbon!)
  const stardustRibbon = track(new DynamicTexture('stardustRibbonTex', { width: 512, height: 256 }, scene, false));
  {
    const ctx = stardustRibbon.getContext() as unknown as CanvasRenderingContext2D;
    ctx.clearRect(0, 0, 512, 256);

    // Rich golden-amber gossamer nebula core tapering gracefully toward tail (left -> right = tail -> sleigh)
    for (let x = 0; x < 512; x += 2) {
      const u = x / 512;
      const along = Math.pow(u, 0.72) * (1 - Math.pow(Math.max(0, (u - 0.92) / 0.08), 2));
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0.0, 'rgba(255, 168, 32, 0)');
      g.addColorStop(0.18, `rgba(255, 174, 42, ${0.18 * along})`);
      g.addColorStop(0.38, `rgba(255, 214, 96, ${0.52 * along})`);
      g.addColorStop(0.5, `rgba(255, 250, 216, ${0.95 * along})`);
      g.addColorStop(0.62, `rgba(255, 214, 96, ${0.52 * along})`);
      g.addColorStop(0.82, `rgba(255, 174, 42, ${0.18 * along})`);
      g.addColorStop(1.0, 'rgba(255, 168, 32, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 3, 256);
    }

    // Braided intertwining magic light filaments weaving along the ribbon
    for (let strand = 0; strand < 3; strand++) {
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 6) {
        const u = x / 512;
        const y = 128 + Math.sin(u * Math.PI * (3.5 + strand * 1.4) + strand * 2.1) * (24 + strand * 18) * (0.4 + 0.6 * u);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = strand === 0 ? 'rgba(255, 252, 224, 0.75)' : 'rgba(255, 206, 86, 0.42)';
      ctx.lineWidth = strand === 0 ? 3.5 : 2.2;
      ctx.stroke();
    }

    // Crisp glittering 4-point star flares & fine gold dust scattered across the stream
    for (let i = 0; i < 240; i++) {
      const px = 12 + ((i * 67) % 496);
      const u = px / 512;
      const spread = 14 + Math.sin(i * 1.9) * 86;
      const py = 128 + spread;
      const alpha = Math.pow(u, 0.65) * (0.45 + (i % 5) * 0.12);

      if (i % 7 === 0) {
        const arm = 5 + (i % 3) * 3;
        ctx.fillStyle = `rgba(255, 252, 226, ${Math.min(1, alpha)})`;
        ctx.beginPath();
        ctx.moveTo(px, py - arm);
        ctx.lineTo(px + 1.5, py - 1.5);
        ctx.lineTo(px + arm, py);
        ctx.lineTo(px + 1.5, py + 1.5);
        ctx.lineTo(px, py + arm);
        ctx.lineTo(px - 1.5, py + 1.5);
        ctx.lineTo(px - arm, py);
        ctx.lineTo(px - 1.5, py - 1.5);
        ctx.closePath();
        ctx.fill();
      } else {
        const rad = i % 3 === 0 ? 2.4 : 1.3;
        ctx.fillStyle = `rgba(255, 236, 160, ${alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    stardustRibbon.hasAlpha = true;
    stardustRibbon.update();
  }

  // 7. Snow Diffuse + TRUE RGB Tangent-Space Normal Map (#8080ff flat up)
  const snowDiffuse = track(new DynamicTexture('snowDiffTex', 512, scene, true));
  const snowBump = track(new DynamicTexture('snowBumpTex', 512, scene, true));
  {
    const dCtx = snowDiffuse.getContext();
    const bCtx = snowBump.getContext();

    dCtx.fillStyle = '#c4daf2';
    dCtx.fillRect(0, 0, 512, 512);
    bCtx.fillStyle = 'rgb(128, 128, 255)';
    bCtx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 28; i++) {
      const y = (i / 28) * 512;
      const cx = 256 + Math.sin(i * 1.7) * 110;
      const ry = 22 + (i % 4) * 7;

      const gD = dCtx.createLinearGradient(0, y - ry, 0, y + ry);
      gD.addColorStop(0, 'rgba(155, 186, 226, 0.14)');
      gD.addColorStop(0.5, 'rgba(238, 246, 255, 0.24)');
      gD.addColorStop(1, 'rgba(155, 186, 226, 0.14)');
      dCtx.save();
      dCtx.translate(cx, y);
      dCtx.scale(1, ry / 220);
      dCtx.fillStyle = gD;
      dCtx.beginPath();
      dCtx.arc(0, 0, 220, 0, Math.PI * 2);
      dCtx.fill();
      dCtx.restore();

      const gN = bCtx.createLinearGradient(0, y - ry, 0, y + ry);
      gN.addColorStop(0, 'rgba(128, 146, 255, 0.35)');
      gN.addColorStop(0.5, 'rgba(128, 128, 255, 0.0)');
      gN.addColorStop(1, 'rgba(128, 110, 255, 0.35)');
      bCtx.save();
      bCtx.translate(cx, y);
      bCtx.scale(1, ry / 210);
      bCtx.fillStyle = gN;
      bCtx.beginPath();
      bCtx.arc(0, 0, 210, 0, Math.PI * 2);
      bCtx.fill();
      bCtx.restore();
    }

    for (let i = 0; i < 360; i++) {
      const x = (i * 97) % 512;
      const y = (i * 173) % 512;
      dCtx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.58)' : 'rgba(170,202,240,0.22)';
      dCtx.fillRect(x, y, 2, 2);
    }

    snowDiffuse.wrapU = Texture.WRAP_ADDRESSMODE;
    snowDiffuse.wrapV = Texture.WRAP_ADDRESSMODE;
    snowDiffuse.uScale = 10;
    snowDiffuse.vScale = 24;
    snowDiffuse.update();

    snowBump.wrapU = Texture.WRAP_ADDRESSMODE;
    snowBump.wrapV = Texture.WRAP_ADDRESSMODE;
    snowBump.uScale = 10;
    snowBump.vScale = 24;
    snowBump.update();
  }

  // 8. Snow-Dusted Cobblestone Village Lane Texture
  const cobblePath = track(new DynamicTexture('cobblePathTex', 256, scene, false));
  {
    const ctx = cobblePath.getContext();
    ctx.clearRect(0, 0, 256, 256);
    // Soft snow-feathered edges on left & right of village road
    const roadGrad = ctx.createLinearGradient(0, 0, 256, 0);
    roadGrad.addColorStop(0, 'rgba(170, 195, 224, 0)');
    roadGrad.addColorStop(0.18, 'rgba(155, 172, 196, 0.72)');
    roadGrad.addColorStop(0.5, 'rgba(182, 174, 164, 0.85)');
    roadGrad.addColorStop(0.82, 'rgba(155, 172, 196, 0.72)');
    roadGrad.addColorStop(1, 'rgba(170, 195, 224, 0)');
    ctx.fillStyle = roadGrad;
    ctx.fillRect(0, 0, 256, 256);

    // Cobblestone pavers dusted with snow
    for (let row = 0; row < 10; row++) {
      const y = row * 26;
      const shift = (row % 2) * 18;
      for (let col = 1; col < 6; col++) {
        const x = col * 38 + shift - 12;
        if (x < 34 || x > 192) continue;
        ctx.fillStyle = (row + col) % 2 === 0 ? 'rgba(135, 146, 165, 0.65)' : 'rgba(165, 158, 148, 0.62)';
        ctx.fillRect(x, y + 3, 30, 19);
        ctx.strokeStyle = 'rgba(235, 245, 255, 0.55)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y + 3, 30, 19);
      }
    }
    cobblePath.hasAlpha = true;
    cobblePath.wrapU = Texture.WRAP_ADDRESSMODE;
    cobblePath.wrapV = Texture.WRAP_ADDRESSMODE;
    cobblePath.vScale = 44;
    cobblePath.update();
  }

  // 9. Crystalline Frozen River Texture (soft alpha-feathered snowbanks — zero harsh edge!)
  const iceDiffuse = track(new DynamicTexture('iceDiffTex', 256, scene, false));
  {
    const ctx = iceDiffuse.getContext();
    ctx.clearRect(0, 0, 256, 256);
    const g = ctx.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0.0, 'rgba(130, 185, 228, 0)');
    g.addColorStop(0.18, 'rgba(42, 108, 162, 0.88)');
    g.addColorStop(0.5, 'rgba(66, 156, 212, 0.96)');
    g.addColorStop(0.82, 'rgba(38, 96, 148, 0.88)');
    g.addColorStop(1.0, 'rgba(130, 185, 228, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = 'rgba(218, 246, 255, 0.45)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 18; i++) {
      const x = 42 + ((i * 37) % 160);
      const y = (i * 53) % 256;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 28, (y + 24) % 256);
      ctx.stroke();
    }
    iceDiffuse.hasAlpha = true;
    iceDiffuse.wrapU = Texture.WRAP_ADDRESSMODE;
    iceDiffuse.wrapV = Texture.WRAP_ADDRESSMODE;
    iceDiffuse.vScale = 28;
    iceDiffuse.update();
  }

  // 10. High-Res 512x512 Painterly Alpine Timber Cottage Wall + Separate Window Emissive Map!
  const cottageWall = track(new DynamicTexture('cottageWallTex', 512, scene, true));
  const cottageEmissive = track(new DynamicTexture('cottageEmissiveTex', 512, scene, true));
  {
    const wCtx = cottageWall.getContext();
    const eCtx = cottageEmissive.getContext();

    // Warm storybook cream-stucco upper story + aged cedar lower timber + stone foundation!
    wCtx.fillStyle = '#c8b49a';
    wCtx.fillRect(0, 0, 512, 236);
    // Warm cedar planks lower half
    wCtx.fillStyle = '#68412b';
    wCtx.fillRect(0, 236, 512, 186);
    for (let y = 236; y < 422; y += 24) {
      wCtx.fillStyle = y % 48 === 0 ? '#5a3622' : '#734830';
      wCtx.fillRect(0, y, 512, 22);
      wCtx.fillStyle = '#381e12';
      wCtx.fillRect(0, y + 22, 512, 2);
    }
    // Hand-laid stone base foundation
    wCtx.fillStyle = '#535e73';
    wCtx.fillRect(0, 422, 512, 90);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 10; col++) {
        const x = col * 54 + (row % 2) * 24 - 12;
        const y = 422 + row * 30;
        wCtx.fillStyle = (row + col) % 2 === 0 ? '#626f86' : '#4a5568';
        wCtx.fillRect(x + 2, y + 2, 50, 26);
        wCtx.strokeStyle = '#2d3444';
        wCtx.lineWidth = 3;
        wCtx.strokeRect(x + 2, y + 2, 50, 26);
      }
    }

    // Tudor Half-Timber Framing Beams (diagonal braces + sturdy posts!)
    wCtx.fillStyle = '#3b2114';
    wCtx.fillRect(0, 0, 24, 422);
    wCtx.fillRect(488, 0, 24, 422);
    wCtx.fillRect(0, 226, 512, 20);
    wCtx.fillRect(194, 0, 18, 230);
    wCtx.fillRect(300, 0, 18, 230);
    // Diagonal Tudor braces
    wCtx.strokeStyle = '#3b2114';
    wCtx.lineWidth = 14;
    wCtx.beginPath();
    wCtx.moveTo(20, 226);
    wCtx.lineTo(120, 32);
    wCtx.moveTo(492, 226);
    wCtx.lineTo(392, 32);
    wCtx.stroke();

    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, 512, 512);

    const drawGlowingWindow = (x: number, y: number, w: number, h: number) => {
      // Forest-green painted wooden shutters
      wCtx.fillStyle = '#1f5038';
      wCtx.fillRect(x - 16, y - 6, w + 32, h + 12);
      wCtx.strokeStyle = '#123222';
      wCtx.lineWidth = 3;
      wCtx.strokeRect(x - 16, y - 6, w + 32, h + 12);

      for (const ctx of [wCtx, eCtx]) {
        const g = ctx.createRadialGradient(x + w / 2, y + h / 2, 8, x + w / 2, y + h / 2, w * 0.85);
        g.addColorStop(0, '#fffce0');
        g.addColorStop(0.5, '#ffca52');
        g.addColorStop(1, '#d97614');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);

        ctx.fillStyle = '#2d180d';
        ctx.fillRect(x + w / 2 - 4, y, 8, h);
        ctx.fillRect(x, y + h / 2 - 4, w, 8);
      }
      // Snow-piled window sill
      wCtx.fillStyle = '#ebf4ff';
      wCtx.fillRect(x - 10, y + h + 4, w + 20, 12);
    };

    drawGlowingWindow(62, 72, 108, 104);
    drawGlowingWindow(342, 72, 108, 104);
    drawGlowingWindow(58, 276, 108, 100);
    drawGlowingWindow(346, 276, 108, 100);

    // Center Round Glowing Attic Window (signature og-image.jpg detail!)
    for (const ctx of [wCtx, eCtx]) {
      const rg = ctx.createRadialGradient(256, 120, 6, 256, 120, 42);
      rg.addColorStop(0, '#fffde6');
      rg.addColorStop(0.55, '#ffc94d');
      rg.addColorStop(1, '#d97614');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(256, 120, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3b2114';
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(256, 82);
      ctx.lineTo(256, 158);
      ctx.moveTo(218, 120);
      ctx.lineTo(294, 120);
      ctx.stroke();
    }

    // Arched Storybook Wooden Door + Golden Porch Lantern + Wreath!
    wCtx.fillStyle = '#472213';
    wCtx.beginPath();
    wCtx.arc(256, 330, 50, Math.PI, 0);
    wCtx.lineTo(306, 444);
    wCtx.lineTo(206, 444);
    wCtx.closePath();
    wCtx.fill();
    wCtx.strokeStyle = '#ffbe3b';
    wCtx.lineWidth = 4;
    wCtx.stroke();

    // Glowing door window pane & festive wreath
    wCtx.strokeStyle = '#1c8c4e';
    wCtx.lineWidth = 10;
    wCtx.beginPath();
    wCtx.arc(256, 344, 20, 0, Math.PI * 2);
    wCtx.stroke();
    wCtx.fillStyle = '#ff3b4e';
    wCtx.fillRect(248, 360, 16, 12);

    // Glowing golden porch lantern next to door
    for (const ctx of [wCtx, eCtx]) {
      ctx.fillStyle = '#ffe585';
      ctx.beginPath();
      ctx.arc(320, 318, 9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm string lights draped along eaves
    const bulbs = ['#ffd966', '#ff5268', '#52f7df', '#ffe694'];
    for (let i = 0; i < 18; i++) {
      const bx = 18 + i * 28;
      const by = 22 + Math.round(Math.sin((i % 5) * 0.85) * 9);
      const col = bulbs[i % bulbs.length];
      wCtx.fillStyle = col;
      eCtx.fillStyle = col;
      wCtx.beginPath();
      wCtx.arc(bx, by, 6, 0, Math.PI * 2);
      wCtx.fill();
      eCtx.beginPath();
      eCtx.arc(bx, by, 7, 0, Math.PI * 2);
      eCtx.fill();
    }

    cottageWall.update();
    cottageEmissive.update();
  }

  // 11. Snow-Draped Shingle Roof Texture
  const cottageRoof = track(new DynamicTexture('cottageRoofTex', 256, scene, true));
  {
    const ctx = cottageRoof.getContext();
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#f0f7ff');
    g.addColorStop(0.58, '#d2e4f8');
    g.addColorStop(0.86, '#90aed0');
    g.addColorStop(1, '#4c3830');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(95, 132, 178, 0.28)';
    ctx.lineWidth = 2;
    for (let y = 24; y < 256; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    cottageRoof.update();
  }

  // 12. Warm Brick Chimney Texture
  const chimneyBrick = track(new DynamicTexture('chimneyBrickTex', 128, scene, true));
  {
    const ctx = chimneyBrick.getContext();
    ctx.fillStyle = '#3b2525';
    ctx.fillRect(0, 0, 128, 128);
    for (let row = 0; row < 8; row++) {
      const offset = (row % 2) * 16;
      for (let col = -1; col < 5; col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#853c32' : '#6c2e26';
        ctx.fillRect(col * 32 + offset + 2, row * 16 + 2, 28, 12);
      }
    }
    chimneyBrick.update();
  }

  // 13. Jagged Snowy Alpine Mountain Texture & Rocky Cliff Texture
  const mountainRock = track(new DynamicTexture('mountainRockTex', 256, scene, true));
  {
    const ctx = mountainRock.getContext();
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0.0, '#e2f0fc');
    g.addColorStop(0.32, '#afcbe8');
    g.addColorStop(0.52, '#3d547e');
    g.addColorStop(0.82, '#1f3054');
    g.addColorStop(1.0, '#13203d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 24; i++) {
      const x = (i / 24) * 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(225, 240, 255, 0.36)' : 'rgba(18, 28, 52, 0.36)';
      ctx.beginPath();
      ctx.moveTo(x, 56);
      ctx.lineTo(x + 16, 178 + (i % 5) * 14);
      ctx.lineTo(x - 10, 178);
      ctx.closePath();
      ctx.fill();
    }
    mountainRock.update();
  }

  const cliffRock = track(new DynamicTexture('cliffRockTex', 256, scene, true));
  {
    const ctx = cliffRock.getContext();
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0.0, '#e6f2ff');
    g.addColorStop(0.18, '#b8d2ec');
    g.addColorStop(0.24, '#394862');
    g.addColorStop(0.65, '#253147');
    g.addColorStop(1.0, '#192235');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 20; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(16, 22, 36, 0.45)' : 'rgba(155, 185, 220, 0.22)';
      ctx.fillRect((i * 29) % 256, 56 + (i % 4) * 30, 22, 95);
    }
    cliffRock.update();
  }

  // 14. Rich Snow-Laden Spruce Pine Needle Texture (replaces flat dark green cones!)
  const pineNeedle = track(new DynamicTexture('pineNeedleTex', 256, scene, true));
  {
    const ctx = pineNeedle.getContext();
    // Top half thick sunlit snow resting on pine boughs; bottom half lush deep spruce needles!
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0.0, '#eef6ff');
    g.addColorStop(0.32, '#cce0f5');
    g.addColorStop(0.46, '#235e47');
    g.addColorStop(0.75, '#123e2e');
    g.addColorStop(1.0, '#092219');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    // Jagged snow-drip lobes & textured pine needle strokes!
    for (let i = 0; i < 32; i++) {
      const x = (i / 32) * 256;
      ctx.fillStyle = 'rgba(232, 244, 255, 0.82)';
      ctx.beginPath();
      ctx.moveTo(x - 10, 62);
      ctx.lineTo(x, 124 + (i % 3) * 18);
      ctx.lineTo(x + 10, 62);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(42, 118, 86, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 120);
      ctx.lineTo(x - 8, 240);
      ctx.moveTo(x, 120);
      ctx.lineTo(x + 8, 240);
      ctx.stroke();
    }
    pineNeedle.update();
  }

  // 15. Royal Deep Ruby-Lacquer Baroque Gold Filigree + Embossed Normal Map (NO flat yellow daisy!)
  const sleighFiligree = track(new DynamicTexture('sleighFiligreeTex', { width: 1024, height: 512 }, scene, true));
  const sleighFiligreeBump = track(new DynamicTexture('sleighFiligreeBumpTex', { width: 512, height: 256 }, scene, true));
  {
    const ctx = sleighFiligree.getContext() as unknown as CanvasRenderingContext2D;
    const bCtx = sleighFiligreeBump.getContext() as unknown as CanvasRenderingContext2D;

    // Deep glossy piano-lacquer royal cherry-crimson gradient with dark sculpted lower bevel shading
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0.0, '#960e1c');
    g.addColorStop(0.28, '#7a0915');
    g.addColorStop(0.68, '#54040c');
    g.addColorStop(1.0, '#2a0206');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle recessed carriage panel vignette AO
    const vig = ctx.createRadialGradient(512, 236, 90, 512, 256, 540);
    vig.addColorStop(0, 'rgba(185, 24, 38, 0.24)');
    vig.addColorStop(0.7, 'rgba(55, 4, 10, 0.12)');
    vig.addColorStop(1, 'rgba(16, 2, 5, 0.58)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, 1024, 512);

    // Base flat normal map (#8080ff)
    bCtx.fillStyle = 'rgb(128, 128, 255)';
    bCtx.fillRect(0, 0, 512, 256);

    const drawBaroqueArt = (target: CanvasRenderingContext2D, scale: number, isBump: boolean) => {
      target.save();
      target.scale(scale, scale);

      // Ornate recessed double gold pinstripe frame
      target.strokeStyle = isBump ? 'rgb(185, 165, 255)' : '#d69e36';
      target.lineWidth = 10;
      target.strokeRect(22, 26, 980, 460);
      target.strokeStyle = isBump ? 'rgb(210, 190, 255)' : '#fae08c';
      target.lineWidth = 3.5;
      target.strokeRect(42, 46, 940, 420);

      // Sweeping symmetrical Victorian acanthus leaf scrollwork (like og-image.jpg!)
      const drawAcanthusSide = (cx: number, cy: number, flipX: number) => {
        target.save();
        target.translate(cx, cy);
        target.scale(flipX, 1);
        target.lineCap = 'round';
        target.lineJoin = 'round';

        // Shadow under embossed gold filigree
        if (!isBump) {
          target.strokeStyle = 'rgba(26, 2, 5, 0.65)';
          target.lineWidth = 16;
          target.beginPath();
          target.moveTo(-210, 68);
          target.bezierCurveTo(-135, -108, 45, -112, 138, 14);
          target.bezierCurveTo(192, 84, 106, 138, 56, 78);
          target.bezierCurveTo(22, 36, 70, -14, 102, 22);
          target.stroke();
        }

        // Primary sculpted antique gold scroll vine
        const goldGrad = target.createLinearGradient(-200, -90, 160, 110);
        goldGrad.addColorStop(0, '#c88722');
        goldGrad.addColorStop(0.45, '#ffe896');
        goldGrad.addColorStop(1, '#b67418');
        target.strokeStyle = isBump ? 'rgb(215, 185, 255)' : goldGrad;
        target.lineWidth = 11;
        target.beginPath();
        target.moveTo(-210, 62);
        target.bezierCurveTo(-135, -114, 45, -118, 138, 8);
        target.bezierCurveTo(192, 78, 106, 132, 56, 72);
        target.bezierCurveTo(22, 30, 70, -20, 102, 16);
        target.stroke();

        // Secondary delicate filigree curls & flourishing leaf tips
        target.lineWidth = 6.5;
        target.beginPath();
        target.moveTo(-64, 18);
        target.bezierCurveTo(-12, 112, -138, 126, -152, 58);
        target.bezierCurveTo(-162, 14, -108, -10, -90, 26);
        target.stroke();

        target.lineWidth = 5;
        target.beginPath();
        target.moveTo(-125, -45);
        target.bezierCurveTo(-78, -98, -14, -105, 16, -68);
        target.stroke();

        // Corner fleur-de-lis flourish
        target.beginPath();
        target.moveTo(-235, -125);
        target.quadraticCurveTo(-195, -125, -185, -80);
        target.moveTo(-235, 125);
        target.quadraticCurveTo(-195, 125, -185, 80);
        target.stroke();

        // Gilded bead studs
        target.fillStyle = isBump ? 'rgb(225, 200, 255)' : '#fff2ba';
        for (const [px, py, r] of [
          [0, -68, 7],
          [-92, -38, 6],
          [86, -24, 6],
          [-38, 66, 5.5],
          [-198, -98, 5],
          [-198, 98, 5]
        ]) {
          target.beginPath();
          target.arc(px, py, r, 0, Math.PI * 2);
          target.fill();
        }
        target.restore();
      };

      drawAcanthusSide(305, 256, 1);
      drawAcanthusSide(719, 256, -1);

      // Refined Royal Emblem Crest Ring (delicate open gold compass star, NOT chunky yellow flower)
      target.strokeStyle = isBump ? 'rgb(218, 192, 255)' : '#f8d97c';
      target.lineWidth = 6;
      target.beginPath();
      target.arc(512, 256, 62, 0, Math.PI * 2);
      target.stroke();
      target.lineWidth = 3;
      target.beginPath();
      target.arc(512, 256, 48, 0, Math.PI * 2);
      target.stroke();

      target.fillStyle = isBump ? 'rgb(230, 210, 255)' : '#ffe99c';
      target.beginPath();
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        const r = i % 4 === 0 ? 54 : i % 2 === 0 ? 34 : 11;
        const x = 512 + Math.cos(ang) * r;
        const y = 256 + Math.sin(ang) * r;
        if (i === 0) target.moveTo(x, y);
        else target.lineTo(x, y);
      }
      target.closePath();
      target.fill();
      target.restore();
    };

    drawBaroqueArt(ctx, 1, false);
    drawBaroqueArt(bCtx, 0.5, true);
    sleighFiligree.update();
    sleighFiligreeBump.update();
  }

  // 16. Rich Warm Chestnut-Bay Reindeer Fur + Micro-Fur Normal Map (NO white eggshell rump!)
  const reindeerFur = track(new DynamicTexture('reindeerFurTex', 512, scene, true));
  const reindeerFurBump = track(new DynamicTexture('reindeerFurBumpTex', 256, scene, true));
  {
    const ctx = reindeerFur.getContext();
    const bCtx = reindeerFurBump.getContext();

    // Rich chestnut-bay winter pelt (dark walnut back -> warm cinnamon chestnut flanks -> soft fawn low trim)
    const g = ctx.createLinearGradient(0, 0, 512, 512);
    g.addColorStop(0.0, '#4c2612');
    g.addColorStop(0.35, '#6d3a1c');
    g.addColorStop(0.68, '#874d26');
    g.addColorStop(1.0, '#5a2f16');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

    bCtx.fillStyle = 'rgb(128, 128, 255)';
    bCtx.fillRect(0, 0, 256, 256);

    // 1,600 layered fine directional pelt hair strokes for rich plush fur realism
    for (let i = 0; i < 1600; i++) {
      const x = (i * 89) % 512;
      const y = (i * 137) % 512;
      const len = 10 + (i % 9);
      ctx.strokeStyle =
        i % 3 === 0
          ? 'rgba(182, 122, 72, 0.24)'
          : i % 3 === 1
            ? 'rgba(54, 24, 10, 0.26)'
            : 'rgba(138, 78, 38, 0.22)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len * 0.35, y + len);
      ctx.stroke();

      if (i < 700) {
        const bx = (i * 61) % 256;
        const by = (i * 97) % 256;
        bCtx.strokeStyle = i % 2 === 0 ? 'rgba(155, 138, 255, 0.38)' : 'rgba(102, 118, 255, 0.36)';
        bCtx.lineWidth = 1.4;
        bCtx.beginPath();
        bCtx.moveTo(bx, by);
        bCtx.lineTo(bx + 3, by + 9);
        bCtx.stroke();
      }
    }
    reindeerFur.update();
    reindeerFurBump.update();
  }

  // 16b. Tactile Santa Velvet & Plush White Fur Normal Map
  const santaVelvetBump = track(new DynamicTexture('santaVelvetBumpTex', 256, scene, true));
  {
    const bCtx = santaVelvetBump.getContext();
    bCtx.fillStyle = 'rgb(128, 128, 255)';
    bCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 950; i++) {
      const x = (i * 53) % 256;
      const y = (i * 83) % 256;
      bCtx.fillStyle = i % 2 === 0 ? 'rgba(156, 148, 255, 0.32)' : 'rgba(104, 112, 255, 0.28)';
      bCtx.beginPath();
      bCtx.arc(x, y, 2.2 + (i % 3), 0, Math.PI * 2);
      bCtx.fill();
    }
    santaVelvetBump.update();
  }

  // 17. Backlit Filipino Capiz-Shell Golden Parol Mosaic Texture!
  const parolCapiz = track(new DynamicTexture('parolCapizTex', 256, scene, true));
  {
    const ctx = parolCapiz.getContext();
    const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
    g.addColorStop(0, '#fffdf0');
    g.addColorStop(0.35, '#ffe066');
    g.addColorStop(0.75, '#ff9d1c');
    g.addColorStop(1, '#d94814');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = 'rgba(255, 250, 220, 0.72)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(128, 128);
      ctx.lineTo(128 + Math.cos(ang) * 128, 128 + Math.sin(ang) * 128);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(128, 128, 52, 0, Math.PI * 2);
    ctx.stroke();
    parolCapiz.update();
  }

  // 17b. Luxury Embossed Wrapping Paper Diffuse + TRUE RGB Normal Map (tints cleanly to any gift color!)
  const giftWrapPaper = track(new DynamicTexture('giftWrapPaperTex', 512, scene, true));
  const giftWrapBump = track(new DynamicTexture('giftWrapBumpTex', 256, scene, true));
  {
    const dCtx = giftWrapPaper.getContext();
    const bCtx = giftWrapBump.getContext();

    // Base matte-satin fine paper with subtle edge darkening (fake ambient occlusion on box edges!)
    dCtx.fillStyle = '#e8ecf2';
    dCtx.fillRect(0, 0, 512, 512);
    bCtx.fillStyle = 'rgb(128, 128, 255)';
    bCtx.fillRect(0, 0, 256, 256);

    // Subtle woven paper fiber grain
    for (let y = 0; y < 512; y += 4) {
      dCtx.fillStyle = y % 8 === 0 ? 'rgba(255, 255, 255, 0.06)' : 'rgba(18, 24, 42, 0.045)';
      dCtx.fillRect(0, y, 512, 2);
    }

    // Diagonal luxury foil satin stripes
    dCtx.save();
    dCtx.strokeStyle = 'rgba(255, 250, 232, 0.24)';
    dCtx.lineWidth = 14;
    for (let i = -512; i < 1024; i += 48) {
      dCtx.beginPath();
      dCtx.moveTo(i, 0);
      dCtx.lineTo(i + 512, 512);
      dCtx.stroke();
    }
    dCtx.strokeStyle = 'rgba(255, 244, 210, 0.14)';
    dCtx.lineWidth = 3;
    for (let i = -512; i < 1024; i += 48) {
      dCtx.beginPath();
      dCtx.moveTo(i + 12, 0);
      dCtx.lineTo(i + 524, 512);
      dCtx.stroke();
    }
    dCtx.restore();

    // Matching diagonal embossed ridges in tangent-space normal map
    bCtx.save();
    for (let i = -256; i < 512; i += 24) {
      bCtx.strokeStyle = 'rgba(156, 150, 255, 0.45)';
      bCtx.lineWidth = 5;
      bCtx.beginPath();
      bCtx.moveTo(i, 0);
      bCtx.lineTo(i + 256, 256);
      bCtx.stroke();

      bCtx.strokeStyle = 'rgba(104, 110, 255, 0.4)';
      bCtx.lineWidth = 4;
      bCtx.beginPath();
      bCtx.moveTo(i + 4, 0);
      bCtx.lineTo(i + 260, 256);
      bCtx.stroke();
    }
    bCtx.restore();

    // Delicate embossed winter star motifs scattered across the wrapping paper
    for (let gy = 48; gy < 512; gy += 96) {
      for (let gx = 48; gx < 512; gx += 96) {
        const ox = gx + ((gy / 96) % 2 === 0 ? 0 : 48);
        if (ox > 490) continue;
        dCtx.fillStyle = 'rgba(255, 250, 226, 0.34)';
        dCtx.beginPath();
        for (let k = 0; k < 8; k++) {
          const r = k % 2 === 0 ? 11 : 4.2;
          const a = (k * Math.PI) / 4;
          const px = ox + Math.cos(a) * r;
          const py = gy + Math.sin(a) * r;
          if (k === 0) dCtx.moveTo(px, py);
          else dCtx.lineTo(px, py);
        }
        dCtx.closePath();
        dCtx.fill();
      }
    }

    // Crisp dark ambient-occlusion frame along each cube face border so boxes read with solid 3D edges!
    const edgeShade = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
      const g = dCtx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, 'rgba(12, 16, 32, 0.44)');
      g.addColorStop(1, 'rgba(12, 16, 32, 0)');
      dCtx.fillStyle = g;
      dCtx.fillRect(rx, ry, rw, rh);
    };
    edgeShade(0, 0, 0, 34, 0, 0, 512, 34);
    edgeShade(0, 512, 0, 478, 0, 478, 512, 34);
    edgeShade(0, 0, 34, 0, 0, 0, 34, 512);
    edgeShade(512, 0, 478, 0, 478, 0, 34, 512);

    giftWrapPaper.update();
    giftWrapBump.update();
  }

  // 17c. Festive Striped Silk Hot-Air / Holiday Lantern Balloon Canopy Texture
  const balloonCanopy = track(new DynamicTexture('balloonCanopyTex', { width: 512, height: 256 }, scene, true));
  {
    const ctx = balloonCanopy.getContext();
    const gores = 12;
    const goreW = 512 / gores;
    for (let i = 0; i < gores; i++) {
      const x = i * goreW;
      const isCream = i % 2 === 0;
      const g = ctx.createLinearGradient(x, 0, x + goreW, 0);
      if (isCream) {
        g.addColorStop(0, '#cfc2a6');
        g.addColorStop(0.5, '#fff6e2');
        g.addColorStop(1, '#cfc2a6');
      } else {
        g.addColorStop(0, '#8d9bb5');
        g.addColorStop(0.5, '#d8e2f4');
        g.addColorStop(1, '#8d9bb5');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, goreW + 1, 256);

      // Braided golden gore seam piping
      ctx.fillStyle = '#d49d3d';
      ctx.fillRect(x - 1, 0, 2.5, 256);
    }

    // Horizontal decorative gilded equator band
    ctx.fillStyle = 'rgba(218, 165, 58, 0.85)';
    ctx.fillRect(0, 114, 512, 16);
    ctx.fillStyle = 'rgba(255, 245, 210, 0.85)';
    ctx.fillRect(0, 119, 512, 6);

    // Subtle warm shading toward poles
    const shade = ctx.createLinearGradient(0, 0, 0, 256);
    shade.addColorStop(0, 'rgba(18, 26, 48, 0.35)');
    shade.addColorStop(0.25, 'rgba(255, 255, 255, 0.08)');
    shade.addColorStop(0.72, 'rgba(255, 224, 150, 0.14)');
    shade.addColorStop(1, 'rgba(24, 16, 10, 0.45)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 512, 256);
    balloonCanopy.update();
  }

  // 17d. Krampus Shaggy Obsidian Beast Fur Texture (charcoal-black fur with subtle crimson-ember depth!)
  const krampusFur = track(new DynamicTexture('krampusFurTex', 256, scene, true));
  {
    const ctx = krampusFur.getContext();
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0.0, '#121218');
    g.addColorStop(0.55, '#1d1922');
    g.addColorStop(1.0, '#0c0a10');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    // Layered shaggy beast fur tufts
    for (let i = 0; i < 650; i++) {
      const x = (i * 53) % 256;
      const y = (i * 89) % 256;
      const len = 10 + (i % 14);
      const sway = ((i % 7) - 3) * 1.4;
      ctx.strokeStyle =
        i % 9 === 0
          ? 'rgba(138, 42, 46, 0.24)'
          : i % 3 === 0
            ? 'rgba(66, 68, 84, 0.34)'
            : 'rgba(8, 7, 12, 0.65)';
      ctx.lineWidth = i % 4 === 0 ? 2.2 : 1.3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + sway, y + len);
      ctx.stroke();
    }
    krampusFur.update();
  }

  // 17e. Krampus Veined Leathery Bat-Wing Membrane (charcoal leather + glowing crimson-ember veins + ragged lower edge)
  const krampusWing = track(new DynamicTexture('krampusWingTex', { width: 512, height: 256 }, scene, true));
  {
    const ctx = krampusWing.getContext();
    ctx.clearRect(0, 0, 512, 256);

    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0.0, '#141219');
    g.addColorStop(0.42, '#22151f');
    g.addColorStop(0.78, '#36121b');
    g.addColorStop(1.0, '#1b0b12');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);

    // Organic stretched leather folds & crimson-lit translucent webbing
    for (let i = 0; i < 42; i++) {
      const rx = (i * 37) % 512;
      const ry = 40 + ((i * 59) % 180);
      const rad = 26 + (i % 4) * 18;
      const glow = ctx.createRadialGradient(rx, ry, 2, rx, ry, rad);
      glow.addColorStop(0, 'rgba(145, 28, 36, 0.24)');
      glow.addColorStop(1, 'rgba(20, 10, 16, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(rx, ry, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine branching dark & ember veins radiating from top wing bone
    for (let v = 0; v < 24; v++) {
      const startX = (v / 24) * 512;
      ctx.strokeStyle = v % 3 === 0 ? 'rgba(180, 46, 38, 0.34)' : 'rgba(10, 8, 14, 0.55)';
      ctx.lineWidth = v % 4 === 0 ? 2.4 : 1.2;
      ctx.beginPath();
      ctx.moveTo(startX, 0);
      ctx.quadraticCurveTo(startX + (v % 2 === 0 ? 24 : -24), 125, startX + (v % 3 - 1) * 32, 256);
      ctx.stroke();
    }
    krampusWing.update();
  }

  // 17f. Ridged Ancient Ram Horn Keratin Texture
  const krampusHorn = track(new DynamicTexture('krampusHornTex', { width: 256, height: 128 }, scene, true));
  {
    const ctx = krampusHorn.getContext();
    const g = ctx.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0.0, '#2a2428');
    g.addColorStop(0.5, '#4c4246');
    g.addColorStop(1.0, '#181418');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);

    // Raised keratin growth rings along the horn length
    for (let x = 0; x < 256; x += 10) {
      ctx.fillStyle = 'rgba(14, 11, 15, 0.65)';
      ctx.fillRect(x, 0, 4, 128);
      ctx.fillStyle = 'rgba(138, 122, 118, 0.36)';
      ctx.fillRect(x + 4, 0, 3, 128);
    }
    krampusHorn.update();
  }

  // 18. Soft Vertical-Fade Chimney Beam & Particle Textures
  const beaconBeam = track(new DynamicTexture('beaconBeamTex', { width: 64, height: 256 }, scene, false));
  {
    const ctx = beaconBeam.getContext();
    ctx.clearRect(0, 0, 64, 256);
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
    g.addColorStop(0.45, 'rgba(255, 255, 255, 0.12)');
    g.addColorStop(0.82, 'rgba(255, 255, 255, 0.42)');
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 256);
    beaconBeam.hasAlpha = true;
    beaconBeam.update();
  }

  const softSnow = track(new DynamicTexture('softSnowTex', 64, scene, false));
  {
    const ctx = softSnow.getContext();
    ctx.clearRect(0, 0, 64, 64);
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    g.addColorStop(0.45, 'rgba(220, 242, 255, 0.55)');
    g.addColorStop(1, 'rgba(200, 232, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    softSnow.hasAlpha = true;
    softSnow.update();
  }

  const softSparkle = track(new DynamicTexture('softSparkleTex', 64, scene, false));
  {
    const ctx = softSparkle.getContext();
    ctx.clearRect(0, 0, 64, 64);
    const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 28);
    g.addColorStop(0, 'rgba(255, 255, 245, 1)');
    g.addColorStop(0.28, 'rgba(255, 224, 125, 0.85)');
    g.addColorStop(0.65, 'rgba(255, 180, 60, 0.25)');
    g.addColorStop(1, 'rgba(255, 160, 30, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.moveTo(32, 4);
    ctx.lineTo(35, 29);
    ctx.lineTo(60, 32);
    ctx.lineTo(35, 35);
    ctx.lineTo(32, 60);
    ctx.lineTo(29, 35);
    ctx.lineTo(4, 32);
    ctx.lineTo(29, 29);
    ctx.closePath();
    ctx.fill();
    softSparkle.hasAlpha = true;
    softSparkle.update();
  }

  const softSmoke = track(new DynamicTexture('softSmokeTex', 64, scene, false));
  {
    const ctx = softSmoke.getContext();
    ctx.clearRect(0, 0, 64, 64);
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    g.addColorStop(0, 'rgba(220, 232, 248, 0.58)');
    g.addColorStop(0.6, 'rgba(165, 184, 215, 0.24)');
    g.addColorStop(1, 'rgba(130, 150, 185, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    softSmoke.hasAlpha = true;
    softSmoke.update();
  }

  return {
    environmentCube,
    skyDome,
    moon,
    moonHalo,
    auroraCurtain,
    twilightCloud,
    stardustRibbon,
    snowDiffuse,
    snowBump,
    cobblePath,
    iceDiffuse,
    cottageWall,
    cottageEmissive,
    cottageRoof,
    chimneyBrick,
    mountainRock,
    cliffRock,
    pineNeedle,
    sleighFiligree,
    sleighFiligreeBump,
    reindeerFur,
    reindeerFurBump,
    santaVelvetBump,
    parolCapiz,
    giftWrapPaper,
    giftWrapBump,
    balloonCanopy,
    krampusFur,
    krampusWing,
    krampusHorn,
    beaconBeam,
    softSnow,
    softSparkle,
    softSmoke,
    dispose: () => {
      environmentCube.dispose();
      for (const tex of created) tex.dispose();
    }
  };
}
