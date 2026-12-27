import type { RunSummary } from '../core/EventBus';
import { getMissionById } from '../data/missions';
import { getSleighById, type SleighId } from '../data/sleighs';

/**
 * Generates a high-craft 1200x630 shareable PNG "Santa's Nightly Delivery Report"
 * styled in the Nocturne Brass & Winter Velvet aesthetic — ready to drop straight
 * into the App Builders PH Holiday Game Jam Facebook comments.
 */
export function downloadShareableScoreCard(params: {
  callsign: string;
  sleighId: SleighId;
  santaLevel: number;
  summary: RunSummary;
}): void {
  const { callsign, sleighId, santaLevel, summary } = params;
  const mission = getMissionById(summary.missionId);
  const sleigh = getSleighById(sleighId);

  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Deep Nocturne Velvet Night Sky
  const bg = ctx.createLinearGradient(0, 0, 1200, 630);
  bg.addColorStop(0, '#050915');
  bg.addColorStop(0.5, '#0b152c');
  bg.addColorStop(1, '#1a0d26');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 630);

  // 2. Silky Emerald-Teal Aurora Borealis + Warm Candle Glow
  const aurora = ctx.createRadialGradient(860, 80, 30, 860, 130, 520);
  aurora.addColorStop(0, 'rgba(51, 207, 185, 0.34)');
  aurora.addColorStop(0.5, 'rgba(66, 170, 235, 0.14)');
  aurora.addColorStop(1, 'rgba(51, 207, 185, 0)');
  ctx.fillStyle = aurora;
  ctx.fillRect(0, 0, 1200, 630);

  const warmGlow = ctx.createRadialGradient(260, 340, 20, 260, 340, 420);
  warmGlow.addColorStop(0, 'rgba(212, 157, 61, 0.16)');
  warmGlow.addColorStop(1, 'rgba(212, 157, 61, 0)');
  ctx.fillStyle = warmGlow;
  ctx.fillRect(0, 0, 1200, 630);

  // 3. Delicate Starlight & Soft Snow Bokeh
  for (let i = 0; i < 82; i++) {
    const x = (i * 197 + 41) % 1200;
    const y = (i * 113 + 29) % 630;
    const r = i % 7 === 0 ? 3.2 : 1.1 + (i % 3) * 0.6;
    ctx.fillStyle = i % 5 === 0 ? 'rgba(242, 207, 126, 0.45)' : 'rgba(235, 244, 255, 0.38)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Subtle Glowing 8-Point Filipino Capiz Parol Watermark (Top-Right)
  drawParolEmblem(ctx, 1068, 126, 62, 'rgba(242, 207, 126, 0.22)', 'rgba(255, 241, 204, 0.48)');

  // 5. Double Burnished Brass Frame + 4 Filigree L-Bracket Corners
  ctx.strokeStyle = 'rgba(242, 207, 126, 0.65)';
  ctx.lineWidth = 2.5;
  roundRect(ctx, 24, 24, 1152, 582, 18);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(212, 157, 61, 0.24)';
  ctx.lineWidth = 1;
  roundRect(ctx, 34, 34, 1132, 562, 12);
  ctx.stroke();

  drawBrassCorner(ctx, 40, 40, 1, 1);
  drawBrassCorner(ctx, 1160, 40, -1, 1);
  drawBrassCorner(ctx, 40, 590, 1, -1);
  drawBrassCorner(ctx, 1160, 590, -1, -1);

  // 6. Kicker & Carved Serif Headline
  ctx.fillStyle = '#f2cf7e';
  ctx.font = '700 17px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('SANTA’S DELIVERY NIGHTMARE 3D   ·   NIGHTLY FLIGHT REPORT', 68, 84);

  const titleGrad = ctx.createLinearGradient(0, 96, 0, 156);
  titleGrad.addColorStop(0, '#fff9e6');
  titleGrad.addColorStop(0.55, '#f2cf7e');
  titleGrad.addColorStop(1, '#c88e2e');
  ctx.fillStyle = titleGrad;
  ctx.font = '900 48px Cinzel, Georgia, serif';
  ctx.fillText(mission.title.toUpperCase(), 68, 144);

  // 7. Painted Gold 5-Point Stars + Royal Crimson Level Seal + Pilot & Sleigh Info
  for (let i = 0; i < 3; i++) {
    drawFivePointStar(ctx, 84 + i * 44, 194, 16, i < summary.starsEarned);
  }

  // Crimson LV badge
  const lvGrad = ctx.createLinearGradient(0, 174, 0, 212);
  lvGrad.addColorStop(0, '#c92638');
  lvGrad.addColorStop(1, '#7a101e');
  ctx.fillStyle = lvGrad;
  roundRect(ctx, 224, 174, 72, 36, 8);
  ctx.fill();
  ctx.strokeStyle = '#f2cf7e';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = '#fff5dc';
  ctx.font = '800 17px Cinzel, Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`LV.${santaLevel}`, 260, 198);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#f5f0e6';
  ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`${callsign}`, 310, 200);

  const pilotWidth = ctx.measureText(`${callsign}`).width;
  ctx.fillStyle = '#8ea5c7';
  ctx.font = '600 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`·   ${sleigh.name}`, 326 + pilotWidth, 200);

  // 8. Hero Score Plaque (Left)
  const scoreBg = ctx.createLinearGradient(68, 240, 588, 462);
  scoreBg.addColorStop(0, 'rgba(42, 30, 14, 0.72)');
  scoreBg.addColorStop(1, 'rgba(9, 15, 34, 0.92)');
  ctx.fillStyle = scoreBg;
  roundRect(ctx, 68, 240, 520, 222, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 207, 126, 0.62)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#f2cf7e';
  ctx.font = '800 17px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(summary.isNewBest ? 'FINAL SCORE   ·   NEW PERSONAL BEST' : 'FINAL SCORE', 100, 284);

  const scoreGrad = ctx.createLinearGradient(0, 300, 0, 412);
  scoreGrad.addColorStop(0, '#fff9e6');
  scoreGrad.addColorStop(0.55, '#f2cf7e');
  scoreGrad.addColorStop(1, '#d49d3d');
  ctx.fillStyle = scoreGrad;
  ctx.font = '900 92px Cinzel, Georgia, serif';
  ctx.fillText(summary.score.toLocaleString(), 96, 392);

  ctx.fillStyle = '#8ef5e7';
  ctx.font = '700 19px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`+${summary.coinsEarned} Workshop Coins   ·   +${summary.xpEarned} XP`, 100, 438);

  // 9. Six Sculpted Metric Plaques (Right 2x3 Grid)
  const metrics: [string, string, string][] = [
    ['DELIVERIES', `${summary.deliveries}`, '#f5f0e6'],
    ['PERFECT DROPS', `${summary.perfects}`, '#f2cf7e'],
    ['MAX COMBO', `${summary.maxCombo}x`, '#ff9c6b'],
    ['PAROL 2X HITS', `${summary.parolDeliveries}`, '#fff1cc'],
    ['KRAMPUS BANISHED', `${summary.krampusBanishes}`, '#8ef5e7'],
    ['FLIGHT TIME', `${summary.durationSec}s`, '#cddbf0']
  ];

  metrics.forEach(([label, val, accent], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 618 + col * 264;
    const y = 240 + row * 77;

    ctx.fillStyle = 'rgba(11, 19, 40, 0.86)';
    roundRect(ctx, x, y, 248, 66, 11);
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 157, 61, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#8ea5c7';
    ctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(label, x + 16, y + 23);

    ctx.fillStyle = accent;
    ctx.font = '800 26px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(val, x + 16, y + 53);
  });

  // 10. Ornamental Hairline Rule & Jam Challenge Footer
  const divGrad = ctx.createLinearGradient(68, 0, 1132, 0);
  divGrad.addColorStop(0, 'rgba(212, 157, 61, 0)');
  divGrad.addColorStop(0.2, 'rgba(242, 207, 126, 0.5)');
  divGrad.addColorStop(0.8, 'rgba(242, 207, 126, 0.5)');
  divGrad.addColorStop(1, 'rgba(212, 157, 61, 0)');
  ctx.fillStyle = divGrad;
  ctx.fillRect(68, 498, 1064, 1.5);

  ctx.fillStyle = '#f2cf7e';
  ctx.font = '800 23px Cinzel, Georgia, serif';
  ctx.fillText('CAN YOU BEAT MY SCORE?   #appbuildersphgamejam2026', 68, 540);

  const liveHost = getPublicHostUrl();
  ctx.fillStyle = '#8ef5e7';
  ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    liveHost
      ? `Play Free in Browser: ${liveHost}   ·   Babylon.js + Laravel 13 PHP`
      : '100% Free 3D Browser Adventure   ·   Babylon.js + TypeScript + Laravel 13 PHP',
    68,
    572
  );

  const link = document.createElement('a');
  link.download = `santas-nightmare-${summary.score}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function buildCopyScoreText(callsign: string, sleighId: SleighId, summary: RunSummary): string {
  const mission = getMissionById(summary.missionId);
  const sleigh = getSleighById(sleighId);
  const stars = '★'.repeat(summary.starsEarned) + '☆'.repeat(3 - summary.starsEarned);
  const liveUrl = getPublicHostUrl();

  return [
    `Santa's Delivery Nightmare 3D — ${mission.title}`,
    `Score: ${summary.score.toLocaleString()} (${stars})`,
    `Deliveries: ${summary.deliveries} (${summary.perfects} Perfects | ${summary.parolDeliveries} Parol 2x)`,
    `Max Combo: ${summary.maxCombo}x | Krampus Banished: ${summary.krampusBanishes}`,
    `Sleigh: ${sleigh.name} | Pilot: ${callsign}`,
    liveUrl ? `Play free: ${liveUrl}` : '',
    `Can you beat my score? #appbuildersphgamejam2026`
  ]
    .filter(Boolean)
    .join('\n');
}

function getPublicHostUrl(): string {
  if (typeof window === 'undefined') return '';
  const origin = window.location.origin;
  if (
    origin.startsWith('http') &&
    !window.location.hostname.includes('localhost') &&
    !window.location.hostname.startsWith('127.') &&
    !window.location.hostname.startsWith('192.168.')
  ) {
    return origin;
  }
  return '';
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawBrassCorner(ctx: CanvasRenderingContext2D, x: number, y: number, sx: number, sy: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.fillStyle = '#f2cf7e';
  ctx.fillRect(0, 0, 26, 3);
  ctx.fillRect(0, 0, 3, 26);
  ctx.restore();
}

function drawFivePointStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, outerR: number, filled: boolean): void {
  const innerR = outerR * 0.44;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(ang) * r;
    const py = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = '#f2cf7e';
    ctx.fill();
  }
  ctx.strokeStyle = filled ? '#fff1cc' : 'rgba(212, 157, 61, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function drawParolEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  fill: string,
  stroke: string
): void {
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius * 1.45);
  glow.addColorStop(0, 'rgba(242, 207, 126, 0.32)');
  glow.addColorStop(1, 'rgba(242, 207, 126, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.42;
    const ang = -Math.PI / 2 + (i * Math.PI) / 8;
    const px = cx + Math.cos(ang) * r;
    const py = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}
