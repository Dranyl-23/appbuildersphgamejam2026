import type { MissionId } from '../data/missions';
import { getSleighById, type SleighId } from '../data/sleighs';
import type { CommunityStats, LeaderboardProvider } from '../services/types';
import { icon, panelFiligreeCorners } from './icons';

type LeaderboardTabMode = 'endless' | 'daily' | 'ch1_lv3';

const MODE_TABS: { id: LeaderboardTabMode; label: string; cta: string }[] = [
  { id: 'endless', label: 'Endless Nightmare', cta: 'Launch Endless & Beat #1' },
  { id: 'daily', label: 'UTC Daily Challenge', cta: 'Fly Today’s Daily' },
  { id: 'ch1_lv3', label: "Krampus's Hunt", cta: "Fly Krampus's Hunt" }
];

/**
 * Main Menu Hall of Fame / Live Global Leaderboard Modal.
 * Lets App Builders PH players inspect top verified scores & global stats right from the title screen.
 */
export class LeaderboardModalUI {
  readonly element: HTMLDivElement;
  private activeMode: LeaderboardTabMode = 'endless';
  private stats: CommunityStats | null = null;
  private loading = false;

  constructor(
    private readonly leaderboard: LeaderboardProvider,
    private readonly onLaunchMode: (mode: MissionId) => void
  ) {
    this.element = document.createElement('div');
    this.element.className = 'ui-layer';
    this.element.style.display = 'none';
    this.element.style.zIndex = '48';
  }

  get isOpen(): boolean {
    return this.element.style.display !== 'none';
  }

  open(initialMode: LeaderboardTabMode = 'endless'): void {
    this.activeMode = initialMode;
    this.element.style.display = 'block';
    this.renderShell();
    void this.loadData();
  }

  close(): void {
    this.element.style.display = 'none';
  }

  private renderShell(): void {
    const activeTab = MODE_TABS.find((t) => t.id === this.activeMode) ?? MODE_TABS[0];
    const tabsHtml = MODE_TABS.map(
      (t) => `
        <button
          type="button"
          role="tab"
          aria-selected="${t.id === this.activeMode}"
          class="tab-btn ${t.id === this.activeMode ? 'active' : ''}"
          data-lb-mode="${t.id}"
        >
          ${t.label}
        </button>
      `
    ).join('');

    this.element.innerHTML = `
      <div class="screen-overlay">
        <div class="panel-shell folio-panel" style="max-width:760px;">
          ${panelFiligreeCorners()}
          <div class="panel-header">
            <div>
              <div class="panel-eyebrow">App Builders PH Holiday Game Jam 2026</div>
              <h2 class="panel-title">${icon('trophy', 22)} Hall of Fame</h2>
              <div class="panel-subtitle">Verified pilot runs across Endless Nightmare, UTC Daily Challenge, and Boss Hunt.</div>
            </div>
            <button class="btn btn-ghost btn-icon-only" data-act="close" aria-label="Close Hall of Fame">${icon('close', 16)}</button>
          </div>

          <div id="hof-stats-bar" class="lb-community-bar" style="${this.stats && this.stats.totalRuns > 0 ? '' : 'display:none;'}">
            ${this.renderStatsInner()}
          </div>

          <div class="lb-mode-tabs" role="tablist">
            ${tabsHtml}
          </div>

          <div id="hof-table-box" class="leaderboard-card" style="min-height:240px;max-height:340px;overflow-y:auto;">
            <div style="padding:26px 12px;text-align:center;color:var(--text-muted);font-size:0.86rem;">
              Fetching top verified runs...
            </div>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div id="hof-source-note" style="font-size:0.75rem;color:var(--text-muted);"></div>
            <div style="display:flex;align-items:center;gap:8px;">
              <button class="btn btn-ghost btn-sm" data-act="refresh" ${this.loading ? 'disabled' : ''}>
                ${icon('sync', 14)} Refresh
              </button>
              <button class="btn btn-crimson btn-sm" data-act="launch">
                ${icon('play', 14)} ${activeTab.cta}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.element.querySelector('[data-act="close"]')?.addEventListener('click', () => this.close());
    this.element.querySelector('[data-act="refresh"]')?.addEventListener('click', () => void this.loadData());
    this.element.querySelector('[data-act="launch"]')?.addEventListener('click', () => {
      this.close();
      this.onLaunchMode(this.activeMode);
    });
    this.element.querySelectorAll<HTMLButtonElement>('[data-lb-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeMode = btn.dataset.lbMode as LeaderboardTabMode;
        this.renderShell();
        void this.loadData();
      });
    });
  }

  private renderStatsInner(): string {
    if (!this.stats || this.stats.totalRuns <= 0) return '';
    return `
      <span>${icon('gift', 14)} <strong>${this.stats.totalDeliveries.toLocaleString()}</strong> Gifts Delivered</span>
      <span class="strip-sep" aria-hidden="true"></span>
      <span>${icon('shield', 14)} <strong>${this.stats.totalKrampusBanishes.toLocaleString()}</strong> Krampus Banished</span>
      <span class="strip-sep" aria-hidden="true"></span>
      <span>${icon('flame', 14)} <strong>${this.stats.totalRuns.toLocaleString()}</strong> Verified Runs</span>
    `;
  }

  private async loadData(): Promise<void> {
    this.loading = true;
    const modeAtRequest = this.activeMode;
    const [boardRes, statsRes] = await Promise.all([
      this.leaderboard.fetchTop(15, modeAtRequest),
      this.leaderboard.fetchStats()
    ]);
    this.loading = false;
    if (this.element.style.display === 'none' || this.activeMode !== modeAtRequest) return;

    if (statsRes && statsRes.totalRuns > 0) {
      this.stats = statsRes;
      const statsBar = this.element.querySelector<HTMLElement>('#hof-stats-bar');
      if (statsBar) {
        statsBar.style.display = 'flex';
        statsBar.innerHTML = this.renderStatsInner();
      }
    }

    const noteEl = this.element.querySelector('#hof-source-note');
    if (noteEl) {
      noteEl.textContent = boardRes.note ?? 'App Builders PH Leaderboard';
    }

    const box = this.element.querySelector('#hof-table-box');
    if (!box) return;

    if (boardRes.entries.length === 0) {
      box.innerHTML = `
        <div style="padding:36px 16px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px;">
          <span style="color:var(--brass-light);opacity:0.8;">${icon('trophy', 30)}</span>
          <div style="font-family:var(--font-display);font-size:1rem;color:var(--brass-bright);">No Verified Runs Yet</div>
          <div style="font-size:0.82rem;color:var(--text-muted);max-width:340px;">
            Be the first pilot to claim <strong>#1</strong> in this mode and set the benchmark for App Builders PH!
          </div>
        </div>
      `;
      return;
    }

    const rows = boardRes.entries
      .map((e, i) => {
        const cls = i === 0 ? 'r1' : i === 1 ? 'r2' : i === 2 ? 'r3' : 'rn';
        const sleigh = getSleighById(e.sleighId as SleighId);
        return `
          <tr>
            <td><span class="rank-medal ${cls}">#${i + 1}</span></td>
            <td style="font-weight:700;color:var(--text-warm);">${escapeHtml(e.callsign)}</td>
            <td style="color:var(--brass-bright);font-weight:800;">${e.score.toLocaleString()}</td>
            <td style="color:var(--text-frost);">${e.deliveries}</td>
            <td style="color:var(--aurora-bright);">${e.maxCombo}x</td>
            <td style="color:${sleigh.accentHex};font-size:0.75rem;font-weight:600;">${escapeHtml(sleigh.name)}</td>
          </tr>
        `;
      })
      .join('');

    box.innerHTML = `
      <table class="lb-table">
        <thead>
          <tr>
            <th>Rank</th>
            <th>Pilot</th>
            <th>Score</th>
            <th>Gifts</th>
            <th>Combo</th>
            <th>Sleigh</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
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
