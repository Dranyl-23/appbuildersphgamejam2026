import { buildFallbackDailyManifest, type BountyDefinition, type DailyManifest } from '../data/bounties';
import { MISSIONS, type MissionId } from '../data/missions';
import type { ProgressionStore } from '../progression/ProgressionStore';
import type { LeaderboardProvider } from '../services/types';

export class CampaignMapUI {
  readonly element: HTMLDivElement;
  private manifest: DailyManifest = buildFallbackDailyManifest();

  constructor(
    private readonly progression: ProgressionStore,
    private readonly leaderboard: LeaderboardProvider,
    private readonly onStartMission: (id: MissionId) => void,
    private readonly onClaimBounty: (bounty: BountyDefinition) => Promise<void>,
    private readonly onBack: () => void
  ) {
    this.element = document.createElement('div');
    this.element.className = 'ui-layer';
    this.element.style.display = 'none';
  }

  setDailyManifest(manifest: DailyManifest): void {
    this.manifest = manifest;
    if (this.element.style.display !== 'none') this.render();
  }

  setVisible(visible: boolean): void {
    this.element.style.display = visible ? 'block' : 'none';
    if (visible) {
      this.render();
      void this.loadLeaderboardPreview();
    }
  }

  render(): void {
    const p = this.progression.profile;
    const chapter1 = MISSIONS.filter((m) => m.chapter === 1);
    const endless = MISSIONS.find((m) => m.id === 'endless')!;
    const endlessBest = p.levelRecords.endless?.bestScore ?? 0;
    const daily = this.manifest.daily_challenge;

    const cardsHtml = chapter1
      .map((m) => {
        const unlocked = this.progression.isMissionUnlocked(m.id);
        const rec = p.levelRecords[m.id];
        const stars = rec?.bestStars ?? 0;
        const starText = '★'.repeat(stars) + '☆'.repeat(3 - stars);
        const isBoss = m.krampusEnabled;

        return `
          <div class="mission-card ${unlocked ? '' : 'locked'} ${isBoss ? 'boss' : ''}">
            <div class="mission-node-badge">${isBoss ? '👹' : m.index}</div>
            <div class="mission-info">
              <h3>${m.title}</h3>
              <p>${m.description}</p>
              <div class="mission-meta">
                <span style="color:#ffbe3b;font-weight:800;">${starText}</span>
                <span>🎁 Goal: ${m.targetDeliveries}</span>
                <span>⏱ ${m.durationSec}s</span>
                ${rec ? `<span>Best: ${rec.bestScore.toLocaleString()}</span>` : ''}
              </div>
            </div>
            <button class="btn ${isBoss ? 'btn-primary' : 'btn-gold'}" data-mission="${m.id}" ${unlocked ? '' : 'disabled'}>
              ${unlocked ? 'Fly ▶' : '🔒 Locked'}
            </button>
          </div>
        `;
      })
      .join('');

    const bountiesHtml = this.manifest.bounties
      .map((b) => {
        const cur = Math.min(b.target, this.progression.getBountyProgressValue(b));
        const pct = Math.round((cur / b.target) * 100);
        const claimed = this.progression.isBountyClaimed(b.id);
        const ready = cur >= b.target && !claimed;

        return `
          <div style="padding:10px 12px;border-radius:12px;background:rgba(10,18,44,0.82);border:1px solid ${
            ready ? '#ffbe3b' : 'rgba(124,232,255,0.22)'
          };display:flex;align-items:center;gap:12px;">
            <div style="flex:1;min-width:0;">
              <div style="font-size:0.86rem;font-weight:800;color:#f3f7ff;">${escapeHtml(b.title)} <span style="color:#ffbe3b;">(+🪙 ${b.coins})</span></div>
              <div style="font-size:0.74rem;color:#9eb3d8;">${escapeHtml(b.description)}</div>
              <div style="margin-top:6px;display:flex;align-items:center;gap:8px;">
                <div class="stat-bar-track" style="flex:1;"><div class="stat-bar-fill" style="width:${pct}%"></div></div>
                <span style="font-size:0.72rem;color:#7ce8ff;font-weight:700;">${cur}/${b.target}</span>
              </div>
            </div>
            <button class="btn btn-sm ${ready ? 'btn-gold' : ''}" data-bounty="${b.id}" ${ready ? '' : 'disabled'}>
              ${claimed ? '✓ Claimed' : ready ? 'Claim!' : 'In Progress'}
            </button>
          </div>
        `;
      })
      .join('');

    this.element.innerHTML = `
      <div class="screen-overlay">
        <div class="panel-shell glass-gold">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">🗺️ Campaign, Daily Challenge &amp; Bounties</h2>
              <div style="font-size:0.82rem;color:#9eb3d8;">UTC Day ${escapeHtml(this.manifest.period_key)} • Earn 6 Campaign Stars to unlock the Parol Star Sleigh free!</div>
            </div>
            <button class="btn" data-act="back">← Main Menu</button>
          </div>

          <div class="campaign-grid">
            <div class="campaign-path">
              ${cardsHtml}

              <div class="mission-card" style="border-color:rgba(56,242,212,0.55);background:linear-gradient(135deg,rgba(14,48,58,0.88),rgba(10,20,48,0.9));">
                <div class="mission-node-badge" style="border-color:#38f2d4;">🌟</div>
                <div class="mission-info">
                  <h3 style="color:#7cfce5;">Daily Challenge: ${escapeHtml(daily.title)}</h3>
                  <p>${escapeHtml(daily.modifier)}</p>
                  <div class="mission-meta">
                    <span>Seed #${daily.seed % 10000}</span>
                    <span>🎁 Goal: ${daily.target_deliveries}</span>
                    <span>⏱ ${daily.duration_sec}s</span>
                  </div>
                </div>
                <button class="btn btn-aurora" data-mission="daily">Play Daily ▶</button>
              </div>
            </div>

            <div style="display:flex;flex-direction:column;gap:14px;">
              <div class="endless-card">
                <div>
                  <div style="font-size:0.74rem;color:#d6a4ff;font-weight:800;letter-spacing:0.06em;">COMPETITIVE JAM MODE</div>
                  <h3 style="margin:4px 0;font-family:var(--font-display);color:#ffe28a;font-size:1.25rem;">🔥 ${endless.title}</h3>
                  <p style="margin:0;font-size:0.8rem;color:#cbd8f0;line-height:1.4;">${endless.description}</p>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <span style="font-size:0.86rem;color:#ffbe3b;font-weight:800;">Best: ${endlessBest.toLocaleString()}</span>
                  <button class="btn btn-primary btn-sm" data-mission="endless">Launch Endless 🔥</button>
                </div>
                <div>
                  <div style="font-size:0.76rem;color:#7ce8ff;font-weight:700;margin-bottom:4px;">Top Endless Scores</div>
                  <div id="campaign-lb-box" style="font-size:0.78rem;color:#9eb3d8;">Loading leaderboard...</div>
                </div>
              </div>

              <div style="display:flex;flex-direction:column;gap:8px;">
                <div style="font-size:0.82rem;font-weight:800;color:#ffe28a;">🎯 Tonight's Bounties (UTC Daily)</div>
                ${bountiesHtml}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.element.querySelector('[data-act="back"]')?.addEventListener('click', () => this.onBack());
    this.element.querySelectorAll<HTMLButtonElement>('[data-mission]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.mission as MissionId;
        this.onStartMission(id);
      });
    });
    this.element.querySelectorAll<HTMLButtonElement>('[data-bounty]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const b = this.manifest.bounties.find((x) => x.id === btn.dataset.bounty);
        if (b) {
          void this.onClaimBounty(b).then(() => this.render());
        }
      });
    });
  }

  private async loadLeaderboardPreview(): Promise<void> {
    const box = this.element.querySelector('#campaign-lb-box');
    if (!box) return;
    const res = await this.leaderboard.fetchTop(4, 'endless');
    if (res.entries.length === 0) {
      box.innerHTML = `<div style="opacity:0.8;">No runs recorded yet — be the first #1!</div>
        <div style="font-size:0.68rem;margin-top:4px;opacity:0.65;">${escapeHtml(res.note ?? '')}</div>`;
      return;
    }
    const rows = res.entries
      .map(
        (e, i) => `
      <tr>
        <td>#${i + 1}</td>
        <td>${escapeHtml(e.callsign)}</td>
        <td style="color:#ffbe3b;font-weight:800;">${e.score.toLocaleString()}</td>
      </tr>`
      )
      .join('');
    box.innerHTML = `
      <table class="lb-table">
        <tbody>${rows}</tbody>
      </table>
      <div style="font-size:0.66rem;margin-top:4px;opacity:0.7;">${escapeHtml(res.note ?? '')}</div>
    `;
  }
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      default: return '&#39;';
    }
  });
}
