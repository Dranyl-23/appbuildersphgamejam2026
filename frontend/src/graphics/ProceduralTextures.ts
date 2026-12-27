import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Scene } from '@babylonjs/core/scene';

export interface ProceduralTexturePack {
  skyDome: DynamicTexture;
  moon: DynamicTexture;
  moonHalo: DynamicTexture;
  auroraCurtain: DynamicTexture;
  snowDiffuse: DynamicTexture;
  snowBump: DynamicTexture;
  iceDiffuse: DynamicTexture;
  cottageWall: DynamicTexture;
  cottageEmissive: DynamicTexture;
  cottageRoof: DynamicTexture;
  chimneyBrick: DynamicTexture;
  mountainRock: DynamicTexture;
  beaconBeam: DynamicTexture;
  softSnow: DynamicTexture;
  softSparkle: DynamicTexture;
  softSmoke: DynamicTexture;
  dispose: () => void;
}

/**
 * Generates crisp procedural canvas textures & bump maps once at startup (0 KB network cost)
 * to turn low-poly primitives into rich, illuminated stylized-realistic 3D materials.
 */
export function createProceduralTextures(scene: Scene): ProceduralTexturePack {
  const created: DynamicTexture[] = [];
  const track = (tex: DynamicTexture): DynamicTexture => {
    created.push(tex);
    return tex;
  };

  // 1. Rich Midnight-to-Twilight Starfield Sky Dome
  const skyDome = track(new DynamicTexture('skyDomeTex', { width: 1024, height: 512 }, scene, true));
  {
    const ctx = skyDome.getContext();
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0.0, '#020612');
    g.addColorStop(0.35, '#071330');
    g.addColorStop(0.62, '#112554');
    g.addColorStop(0.78, '#1a3466');
    g.addColorStop(1.0, '#0d1b3a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle Milky Way nebula glow band
    const neb = ctx.createRadialGradient(540, 175, 20, 540, 175, 340);
    neb.addColorStop(0, 'rgba(92, 168, 255, 0.22)');
    neb.addColorStop(0.5, 'rgba(130, 88, 225, 0.10)');
    neb.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, 1024, 512);

    // Crisp multi-sized twinkling starfield (seeded deterministic look)
    let s = 1337;
    const rand = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
    for (let i = 0; i < 650; i++) {
      const x = rand() * 1024;
      const y = rand() * 340;
      const r = rand() < 0.85 ? 0.6 + rand() * 0.9 : 1.5 + rand() * 1.1;
      const a = 0.35 + rand() * 0.65;
      ctx.fillStyle = rand() < 0.2 ? `rgba(175,225,255,${a})` : rand() < 0.15 ? `rgba(255,235,190,${a})` : `rgba(255,255,255,${a})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    skyDome.update();
  }

  // 2. Cratered Realistic Full Moon
  const moon = track(new DynamicTexture('moonTex', 256, scene, true));
  {
    const ctx = moon.getContext();
    const g = ctx.createRadialGradient(112, 108, 12, 128, 128, 128);
    g.addColorStop(0, '#fffef5');
    g.addColorStop(0.7, '#e2ebfa');
    g.addColorStop(1, '#a9bddc');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    const craters: [number, number, number, number][] = [
      [84, 92, 26, 0.16],
      [152, 78, 34, 0.13],
      [136, 154, 28, 0.17],
      [68, 152, 18, 0.14],
      [178, 134, 16, 0.12],
      [112, 118, 12, 0.1],
      [118, 60, 14, 0.11],
      [96, 178, 22, 0.13]
    ];
    for (const [cx, cy, r, alpha] of craters) {
      const cg = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.1, cx, cy, r);
      cg.addColorStop(0, `rgba(110, 132, 168, ${alpha})`);
      cg.addColorStop(0.85, `rgba(130, 150, 185, ${alpha * 0.65})`);
      cg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    moon.update();
  }

  // 3. Soft Moon Atmospheric Halo
  const moonHalo = track(new DynamicTexture('moonHaloTex', 256, scene, false));
  {
    const ctx = moonHalo.getContext();
    ctx.clearRect(0, 0, 256, 256);
    const g = ctx.createRadialGradient(128, 128, 24, 128, 128, 126);
    g.addColorStop(0, 'rgba(210, 232, 255, 0.72)');
    g.addColorStop(0.38, 'rgba(135, 195, 255, 0.26)');
    g.addColorStop(0.75, 'rgba(72, 140, 235, 0.08)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    moonHalo.hasAlpha = true;
    moonHalo.update();
  }

  // 4. Silky Vertical-Ray Aurora Borealis Curtain Texture (zero hard edges!)
  const auroraCurtain = track(new DynamicTexture('auroraCurtainTex', { width: 512, height: 256 }, scene, false));
  {
    const ctx = auroraCurtain.getContext();
    ctx.clearRect(0, 0, 512, 256);

    // Draw dozens of soft vertical glowing aurora rays that fade smoothly at top, bottom, left, right
    for (let x = 0; x < 512; x += 3) {
      const edgeFade = Math.sin((x / 512) * Math.PI);
      const rayStrength = (0.35 + 0.65 * Math.pow(Math.sin(x * 0.065) * 0.5 + 0.5, 2)) * edgeFade;
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0.0, 'rgba(130, 60, 255, 0)');
      g.addColorStop(0.24, `rgba(128, 72, 255, ${0.34 * rayStrength})`);
      g.addColorStop(0.55, `rgba(42, 235, 215, ${0.72 * rayStrength})`);
      g.addColorStop(0.78, `rgba(62, 255, 175, ${0.88 * rayStrength})`);
      g.addColorStop(1.0, 'rgba(42, 255, 195, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 4, 256);
    }
    auroraCurtain.hasAlpha = true;
    auroraCurtain.update();
  }

  // 5. Snow Diffuse + TRUE RGB Tangent-Space Normal Map (#8080ff flat up — zero dark striping!)
  const snowDiffuse = track(new DynamicTexture('snowDiffTex', 512, scene, true));
  const snowBump = track(new DynamicTexture('snowBumpTex', 512, scene, true));
  {
    const dCtx = snowDiffuse.getContext();
    const bCtx = snowBump.getContext();

    dCtx.fillStyle = '#c4daf2';
    dCtx.fillRect(0, 0, 512, 512);
    // Tangent-space flat normal (128, 128, 255) = pointing straight up!
    bCtx.fillStyle = 'rgb(128, 128, 255)';
    bCtx.fillRect(0, 0, 512, 512);

    // Subtle organic moonlit snow-drift undulations & soft blue twilight shading
    for (let i = 0; i < 28; i++) {
      const y = (i / 28) * 512;
      const cx = 256 + Math.sin(i * 1.7) * 110;
      const ry = 22 + (i % 4) * 7;

      const gD = dCtx.createLinearGradient(0, y - ry, 0, y + ry);
      gD.addColorStop(0, 'rgba(155, 186, 226, 0.14)');
      gD.addColorStop(0.5, 'rgba(238, 246, 255, 0.22)');
      gD.addColorStop(1, 'rgba(155, 186, 226, 0.14)');
      dCtx.save();
      dCtx.translate(cx, y);
      dCtx.scale(1, ry / 220);
      dCtx.fillStyle = gD;
      dCtx.beginPath();
      dCtx.arc(0, 0, 220, 0, Math.PI * 2);
      dCtx.fill();
      dCtx.restore();

      // Gentle tangent-space normal tilt (keeps B=255 so lighting stays bright & smooth!)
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

    // Fine crystalline snow sparkles
    for (let i = 0; i < 360; i++) {
      const x = (i * 97) % 512;
      const y = (i * 173) % 512;
      dCtx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.55)' : 'rgba(170,202,240,0.22)';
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

  // 6. Crystalline Frozen River Texture
  const iceDiffuse = track(new DynamicTexture('iceDiffTex', 256, scene, true));
  {
    const ctx = iceDiffuse.getContext();
    const g = ctx.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, '#629ec8');
    g.addColorStop(0.2, '#22598a');
    g.addColorStop(0.5, '#3b92c8');
    g.addColorStop(0.8, '#1e507e');
    g.addColorStop(1, '#629ec8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = 'rgba(210, 245, 255, 0.45)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 16; i++) {
      ctx.beginPath();
      ctx.moveTo((i * 37) % 256, (i * 53) % 256);
      ctx.lineTo(((i * 37) + 46) % 256, ((i * 53) + 28) % 256);
      ctx.stroke();
    }
    iceDiffuse.wrapU = Texture.WRAP_ADDRESSMODE;
    iceDiffuse.wrapV = Texture.WRAP_ADDRESSMODE;
    iceDiffuse.vScale = 28;
    iceDiffuse.update();
  }

  // 7. Rich Alpine Timber-Frame Cottage Wall + Separate Window Emissive Map!
  const cottageWall = track(new DynamicTexture('cottageWallTex', 256, scene, true));
  const cottageEmissive = track(new DynamicTexture('cottageEmissiveTex', 256, scene, true));
  {
    const wCtx = cottageWall.getContext();
    const eCtx = cottageEmissive.getContext();

    // Warm dark cedar timber logs + cream plaster upper story + stone base
    wCtx.fillStyle = '#5a3624';
    wCtx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) {
      wCtx.fillStyle = y % 32 === 0 ? '#4d2d1e' : '#653d29';
      wCtx.fillRect(0, y, 256, 15);
      wCtx.fillStyle = '#331c12';
      wCtx.fillRect(0, y + 15, 256, 1);
    }
    // Stone foundation strip at bottom
    wCtx.fillStyle = '#4c566a';
    wCtx.fillRect(0, 212, 256, 44);
    for (let x = 0; x < 256; x += 28) {
      wCtx.strokeStyle = '#2d3442';
      wCtx.lineWidth = 2;
      wCtx.strokeRect(x, 212, 28, 22);
      wCtx.strokeRect(x - 14, 234, 28, 22);
    }
    // Timber cross beams
    wCtx.fillStyle = '#341d13';
    wCtx.fillRect(0, 0, 14, 212);
    wCtx.fillRect(242, 0, 14, 212);
    wCtx.fillRect(0, 114, 256, 10);

    // Emissive starts black (only windows, door lantern, and Christmas lights glow!)
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, 256, 256);

    const drawWindow = (x: number, y: number, w: number, h: number) => {
      // Wooden shutter frame on wall
      wCtx.fillStyle = '#1f4d36';
      wCtx.fillRect(x - 10, y - 4, w + 20, h + 8);
      // Warm amber glowing pane on BOTH diffuse & emissive
      for (const ctx of [wCtx, eCtx]) {
        const g = ctx.createRadialGradient(x + w / 2, y + h / 2, 4, x + w / 2, y + h / 2, w * 0.8);
        g.addColorStop(0, '#fff7cc');
        g.addColorStop(0.55, '#ffc247');
        g.addColorStop(1, '#d97214');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);

        // Dark window mullions
        ctx.fillStyle = '#2a160c';
        ctx.fillRect(x + w / 2 - 2, y, 4, h);
        ctx.fillRect(x, y + h / 2 - 2, w, 4);
      }
      // Snow sill
      wCtx.fillStyle = '#e8f3ff';
      wCtx.fillRect(x - 6, y + h + 2, w + 12, 7);
    };

    drawWindow(32, 34, 62, 58);
    drawWindow(162, 34, 62, 58);
    drawWindow(32, 138, 56, 54);
    drawWindow(168, 138, 56, 54);

    // Arched Wooden Front Door + Festive Wreath
    wCtx.fillStyle = '#401e12';
    wCtx.fillRect(104, 142, 48, 76);
    wCtx.strokeStyle = '#ffbe3b';
    wCtx.lineWidth = 2;
    wCtx.strokeRect(104, 142, 48, 76);
    // Green wreath on door
    wCtx.strokeStyle = '#1c8a4c';
    wCtx.lineWidth = 6;
    wCtx.beginPath();
    wCtx.arc(128, 172, 11, 0, Math.PI * 2);
    wCtx.stroke();
    // Red ribbon bow
    wCtx.fillStyle = '#ff3b4e';
    wCtx.fillRect(124, 180, 8, 6);

    // Warm string lights draped under eaves
    const bulbs = ['#ffcf56', '#ff4757', '#38f2d4', '#ffd97d'];
    for (let i = 0; i < 12; i++) {
      const bx = 12 + i * 21;
      const by = 14 + Math.round(Math.sin((i % 4) * 0.9) * 5);
      const col = bulbs[i % bulbs.length];
      wCtx.fillStyle = col;
      eCtx.fillStyle = col;
      wCtx.beginPath();
      wCtx.arc(bx, by, 4.5, 0, Math.PI * 2);
      wCtx.fill();
      eCtx.beginPath();
      eCtx.arc(bx, by, 5, 0, Math.PI * 2);
      eCtx.fill();
    }

    cottageWall.update();
    cottageEmissive.update();
  }

  // 8. Snow-Draped Shingle Roof Texture
  const cottageRoof = track(new DynamicTexture('cottageRoofTex', 256, scene, true));
  {
    const ctx = cottageRoof.getContext();
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#eef6ff');
    g.addColorStop(0.55, '#cfe2f7');
    g.addColorStop(0.85, '#8ba8cc');
    g.addColorStop(1, '#4c3830');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle snow-covered shingle rows
    ctx.strokeStyle = 'rgba(95, 130, 175, 0.28)';
    ctx.lineWidth = 2;
    for (let y = 24; y < 256; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    cottageRoof.update();
  }

  // 9. Warm Brick Chimney Texture
  const chimneyBrick = track(new DynamicTexture('chimneyBrickTex', 128, scene, true));
  {
    const ctx = chimneyBrick.getContext();
    ctx.fillStyle = '#3b2525';
    ctx.fillRect(0, 0, 128, 128);
    for (let row = 0; row < 8; row++) {
      const offset = (row % 2) * 16;
      for (let col = -1; col < 5; col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#7c362e' : '#652b25';
        ctx.fillRect(col * 32 + offset + 2, row * 16 + 2, 28, 12);
      }
    }
    chimneyBrick.update();
  }

  // 10. Jagged Snowy Alpine Mountain Texture (rocky slate base + bright snowy summit!)
  const mountainRock = track(new DynamicTexture('mountainRockTex', 256, scene, true));
  {
    const ctx = mountainRock.getContext();
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0.0, '#dcebfa');
    g.addColorStop(0.32, '#aac6e6');
    g.addColorStop(0.52, '#3a4f78');
    g.addColorStop(0.82, '#1d2d4f');
    g.addColorStop(1.0, '#121d38');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    // Jagged snow ridge streaks down crags
    for (let i = 0; i < 24; i++) {
      const x = (i / 24) * 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(225, 240, 255, 0.35)' : 'rgba(18, 28, 52, 0.35)';
      ctx.beginPath();
      ctx.moveTo(x, 60);
      ctx.lineTo(x + 16, 175 + (i % 5) * 14);
      ctx.lineTo(x - 10, 175);
      ctx.closePath();
      ctx.fill();
    }
    mountainRock.update();
  }

  // 11. Soft Vertical-Fade Chimney Light Beam Texture (replaces harsh solid neon cylinders!)
  const beaconBeam = track(new DynamicTexture('beaconBeamTex', { width: 64, height: 256 }, scene, false));
  {
    const ctx = beaconBeam.getContext();
    ctx.clearRect(0, 0, 64, 256);
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
    g.addColorStop(0.35, 'rgba(255, 255, 255, 0.14)');
    g.addColorStop(0.75, 'rgba(255, 255, 255, 0.45)');
    g.addColorStop(0.95, 'rgba(255, 255, 255, 0.85)');
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 256);
    beaconBeam.hasAlpha = true;
    beaconBeam.update();
  }

  // 12. Soft Feathery Snow, Sparkle Star & Smoke Particle Textures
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
    // Crisp 4-point star flare
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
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
    g.addColorStop(0, 'rgba(215, 226, 245, 0.55)');
    g.addColorStop(0.6, 'rgba(165, 184, 215, 0.22)');
    g.addColorStop(1, 'rgba(130, 150, 185, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    softSmoke.hasAlpha = true;
    softSmoke.update();
  }

  return {
    skyDome,
    moon,
    moonHalo,
    auroraCurtain,
    snowDiffuse,
    snowBump,
    iceDiffuse,
    cottageWall,
    cottageEmissive,
    cottageRoof,
    chimneyBrick,
    mountainRock,
    beaconBeam,
    softSnow,
    softSparkle,
    softSmoke,
    dispose: () => {
      for (const tex of created) tex.dispose();
    }
  };
}
