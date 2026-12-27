import { buildFallbackDailyManifest, type BountyDefinition, type DailyManifest } from '../data/bounties';
import { MISSIONS, type MissionId } from '../data/missions';
import type { ProgressionStore } from '../progression/ProgressionStore';
import type { LeaderboardProvider } from '../services/types';
import { icon, panelFiligreeCorners } from './icons';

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
        const isBoss = m.krampusEnabled;

        return `
          <div class="mission-card ${unlocked ? '' : 'locked'} ${isBoss ? 'boss' : ''}">
            <div class="mission-node-badge">${isBoss ? icon('krampus', 22) : m.index}</div>
            <div class="mission-info">
              <h3>${m.title}</h3>
              <p>${m.description}</p>
              <div class="mission-meta">
                <span class="star-rating" aria-label="${stars} of 3 stars">${renderStars(stars)}</span>
                <span class="meta-item">${icon('gift', 13)} ${m.targetDeliveries} Gifts</span>
                <span class="meta-item">${icon('clock', 13)} ${m.durationSec}s</span>
                ${rec ? `<span class="meta-item" style="color:var(--brass-light);">Best ${rec.bestScore.toLocaleString()}</span>` : ''}
              </div>
            </div>
            <button class="btn ${isBoss ? 'btn-crimson' : 'btn-brass'} btn-sm" data-mission="${m.id}" ${unlocked ? '' : 'disabled'}>
              ${unlocked ? `${icon('play', 13)} Fly` : `${icon('lock', 13)} Locked`}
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
          <div class="bounty-card ${ready ? 'ready' : ''}">
            <div style="flex:1;min-width:0;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:0.85rem;font-weight:700;color:var(--text-warm);">
                <span>${escapeHtml(b.title)}</span>
                <span class="stat-chip coins" style="font-size:0.76rem;">+${icon('coin', 12)} ${b.coins}</span>
              </div>
              <div style="font-size:0.74rem;color:var(--text-muted);margin-top:2px;">${escapeHtml(b.description)}</div>
              <div style="margin-top:7px;display:flex;align-items:center;gap:8px;">
                <div class="stat-bar-track" style="flex:1;"><div class="stat-bar-fill" style="width:${pct}%"></div></div>
                <span style="font-size:0.72rem;color:var(--aurora-bright);font-weight:700;font-variant-numeric:tabular-nums;">${cur}/${b.target}</span>
              </div>
            </div>
            <button class="btn btn-sm ${ready ? 'btn-brass' : 'btn-ghost'}" data-bounty="${b.id}" ${ready ? '' : 'disabled'}>
              ${claimed ? `${icon('check', 13)} Claimed` : ready ? 'Claim' : 'Active'}
            </button>
          </div>
        `;
      })
      .join('');

    this.element.innerHTML = `
      <div class="screen-overlay">
        <div class="panel-shell folio-panel">
          ${panelFiligreeCorners()}
          <div class="panel-header">
            <div>
              <div class="panel-eyebrow">Flight Atlas · UTC ${escapeHtml(this.manifest.period_key)}</div>
              <h2 class="panel-title">${icon('compass', 22)} Campaign, Daily &amp; Bounties</h2>
              <div class="panel-subtitle">Earn 6 Campaign Stars to unlock the Filipino Parol Star Sleigh free.</div>
            </div>
            <button class="btn btn-ghost btn-sm" data-act="back">${icon('arrowLeft', 15)} Main Menu</button>
          </div>

          <div class="campaign-grid">
            <div class="campaign-path">
              ${cardsHtml}

              <div class="mission-card daily-banner">
                <div class="mission-node-badge">${icon('parol', 22)}</div>
                <div class="mission-info">
                  <h3 style="color:var(--aurora-bright);">Daily Challenge · ${escapeHtml(daily.title)}</h3>
                  <p>${escapeHtml(daily.modifier)}</p>
                  <div class="mission-meta">
                    <span class="meta-item">Seed #${daily.seed % 10000}</span>
                    <span class="meta-item">${icon('gift', 13)} ${daily.target_deliveries} Gifts</span>
                    <span class="meta-item">${icon('clock', 13)} ${daily.duration_sec}s</span>
                  </div>
                </div>
                <button class="btn btn-aurora btn-sm" data-mission="daily">${icon('play', 13)} Play Daily</button>
              </div>
            </div>

            <div style="display:flex;flex-direction:column;gap:14px;">
              <div class="endless-card">
                <div>
                  <div style="font-size:0.68rem;color:#ff9cb0;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;">Competitive Jam Mode</div>
                  <h3 style="margin:4px 0 4px;display:flex;align-items:center;gap:8px;font-family:var(--font-display);color:var(--brass-bright);font-size:1.2rem;">
                    ${icon('flame', 19)} ${endless.title}
                  </h3>
                  <p style="margin:0;font-size:0.8rem;color:var(--text-frost);line-height:1.45;">${endless.description}</p>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <span style="font-size:0.85rem;color:var(--brass-light);font-weight:800;">Best: ${endlessBest.toLocaleString()}</span>
                  <button class="btn btn-crimson btn-sm" data-mission="endless">${icon('flame', 14)} Launch Endless</button>
                </div>
                <div>
                  <div style="font-size:0.72rem;color:var(--text-muted);font-weight:700;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:5px;">Top Endless Scores</div>
                  <div id="campaign-lb-box" style="font-size:0.78rem;color:var(--text-muted);">Loading leaderboard...</div>
                </div>
              </div>

              <div style="display:flex;flex-direction:column;gap:8px;">
                <div class="bounty-section-title">${icon('target', 14)} Tonight's Bounties (UTC Daily)</div>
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
      box.innerHTML = `<div style="opacity:0.85;">No runs recorded yet — claim #1 tonight!</div>
        <div style="font-size:0.68rem;margin-top:4px;opacity:0.65;">${escapeHtml(res.note ?? '')}</div>`;
      return;
    }
    const rows = res.entries
      .map((e, i) => {
        const cls = i === 0 ? 'r1' : i === 1 ? 'r2' : i === 2 ? 'r3' : 'rn';
        return `
          <tr>
            <td><span class="rank-medal ${cls}">#${i + 1}</span></td>
            <td>${escapeHtml(e.callsign)}</td>
            <td style="color:var(--brass-light);font-weight:800;text-align:right;">${e.score.toLocaleString()}</td>
          </tr>
        `;
      })
      .join('');
    box.innerHTML = `
      <table class="lb-table">
        <tbody>${rows}</tbody>
      </table>
      <div style="font-size:0.68rem;margin-top:5px;color:var(--text-dim);">${escapeHtml(res.note ?? '')}</div>
    `;
  }
}

function renderStars(count: number): string {
  return [0, 1, 2]
    .map((i) =>
      i < count
        ? `<span>${icon('star', 13)}</span>`
        : `<span class="empty">${icon('starOutline', 13)}</span>`
    )
    .join('');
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
