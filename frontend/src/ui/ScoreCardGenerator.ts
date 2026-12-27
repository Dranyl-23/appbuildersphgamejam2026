import type { RunSummary } from '../core/EventBus';
import { getMissionById } from '../data/missions';
import { getSleighById, type SleighId } from '../data/sleighs';

/**
 * Generates a crisp 1200x630 shareable PNG "Santa's Nightly Delivery Report" card
 * ready to post directly in the App Builders PH Holiday Game Jam Facebook comments!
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

  // Midnight Aurora background gradient
  const bg = ctx.createLinearGradient(0, 0, 1200, 630);
  bg.addColorStop(0, '#070e24');
  bg.addColorStop(0.55, '#10204c');
  bg.addColorStop(1, '#1d0e33');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 630);

  // Aurora Borealis glow ribbons
  const aurora = ctx.createRadialGradient(840, 120, 40, 840, 140, 520);
  aurora.addColorStop(0, 'rgba(56, 242, 212, 0.38)');
  aurora.addColorStop(0.5, 'rgba(56, 200, 255, 0.16)');
  aurora.addColorStop(1, 'rgba(56, 242, 212, 0)');
  ctx.fillStyle = aurora;
  ctx.fillRect(0, 0, 1200, 630);

  // Snowflakes
  ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
  for (let i = 0; i < 65; i++) {
    const x = (i * 197) % 1200;
    const y = (i * 113) % 630;
    const r = 1.5 + (i % 4);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gold card frame
  ctx.strokeStyle = '#ffbe3b';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, 1144, 574);

  // Header
  ctx.fillStyle = '#38f2d4';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('SANTA’S DELIVERY NIGHTMARE 3D  •  NIGHTLY REPORT', 68, 86);

  ctx.fillStyle = '#ffe28a';
  ctx.font = '900 54px Georgia, serif';
  ctx.fillText(mission.title.toUpperCase(), 68, 152);

  // Stars & Callsign
  const starStr = '★'.repeat(summary.starsEarned) + '☆'.repeat(3 - summary.starsEarned);
  ctx.fillStyle = '#ffbe3b';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(starStr, 68, 212);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.fillText(`Pilot: ${callsign} (Lv.${santaLevel})   •   Sleigh: ${sleigh.name}`, 238, 208);

  // Huge Score Callout Box
  ctx.fillStyle = 'rgba(8, 15, 36, 0.8)';
  ctx.fillRect(68, 248, 520, 210);
  ctx.strokeStyle = 'rgba(255, 190, 59, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(68, 248, 520, 210);

  ctx.fillStyle = '#9eb3d8';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', 100, 294);

  ctx.fillStyle = '#ffbe3b';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.fillText(summary.score.toLocaleString(), 96, 396);

  // Right Metrics Grid
  const metrics = [
    ['DELIVERIES', `${summary.deliveries}`],
    ['PERFECT DROPS', `${summary.perfects}`],
    ['MAX COMBO', `${summary.maxCombo}x`],
    ['PAROL 2X HITS', `${summary.parolDeliveries}`],
    ['KRAMPUS BANISHED', `${summary.krampusBanishes}`],
    ['FLIGHT TIME', `${summary.durationSec}s`]
  ];

  metrics.forEach(([label, val], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 620 + col * 265;
    const y = 248 + row * 74;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.fillRect(x, y, 245, 62);
    ctx.fillStyle = '#9eb3d8';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(label, x + 16, y + 23);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText(val, x + 16, y + 51);
  });

  // Footer Jam Badge
  ctx.fillStyle = '#ffbe3b';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText('CAN YOU BEAT MY SCORE?  #appbuildersphgamejam2026', 68, 548);

  ctx.fillStyle = '#7ce8ff';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText('Built with Babylon.js + TypeScript + Laravel PHP', 68, 578);

  const link = document.createElement('a');
  link.download = `santas-nightmare-${summary.score}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function buildCopyScoreText(callsign: string, sleighId: SleighId, summary: RunSummary): string {
  const mission = getMissionById(summary.missionId);
  const sleigh = getSleighById(sleighId);
  const stars = '⭐'.repeat(summary.starsEarned);
  const liveUrl =
    typeof window !== 'undefined' &&
    window.location.origin.startsWith('http') &&
    !window.location.hostname.includes('localhost') &&
    !window.location.hostname.startsWith('127.') &&
    !window.location.hostname.startsWith('192.168.')
      ? window.location.origin
      : '';

  return [
    `🎅 Santa's Delivery Nightmare 3D — ${mission.title}`,
    `🏆 Score: ${summary.score.toLocaleString()} ${stars}`,
    `🎁 Deliveries: ${summary.deliveries} (${summary.perfects} Perfects | ${summary.parolDeliveries} Parol 2x)`,
    `🔥 Max Combo: ${summary.maxCombo} | ⚡ Krampus Banished: ${summary.krampusBanishes}`,
    `🛷 Sleigh: ${sleigh.name} | Pilot: ${callsign}`,
    liveUrl ? `🎮 Play free: ${liveUrl}` : '',
    `Can you beat my score? #appbuildersphgamejam2026`
  ]
    .filter(Boolean)
    .join('\n');
}
