import { GAME_CONFIG } from '../app/GameConfig';
import type { RunSummary } from '../core/EventBus';
import { getMissionById, type MissionId } from '../data/missions';
import type { ProgressionStore } from '../progression/ProgressionStore';
import type { LeaderboardProvider } from '../services/types';
import { icon, panelFiligreeCorners } from './icons';
import { buildCopyScoreText, downloadShareableScoreCard } from './ScoreCardGenerator';

export interface ResultsActions {
  onRetry: (missionId: MissionId) => void;
  onOpenSkillTree: () => void;
  onOpenWorkshop: () => void;
  onMainMenu: () => void;
}

export class ResultsScreenUI {
  readonly element: HTMLDivElement;
  private lastSummary: RunSummary | null = null;
  private submitted = false;

  constructor(
    private readonly progression: ProgressionStore,
    private readonly leaderboard: LeaderboardProvider,
    private readonly actions: ResultsActions
  ) {
    this.element = document.createElement('div');
    this.element.className = 'ui-layer';
    this.element.style.display = 'none';
  }

  show(summary: RunSummary): void {
    this.lastSummary = summary;
    this.submitted = false;
    this.element.style.display = 'block';
    this.render();
    void this.refreshLeaderboard();
  }

  hide(): void {
    this.element.style.display = 'none';
  }

  private render(): void {
    const summary = this.lastSummary;
    if (!summary) return;
    const p = this.progression.profile;
    const mission = getMissionById(summary.missionId);
    const starsMarkup = [0, 1, 2]
      .map((i) =>
        i < summary.starsEarned
          ? `<span style="color:var(--brass-light);filter:drop-shadow(0 0 8px rgba(242,207,126,0.65));">${icon('star', 28)}</span>`
          : `<span style="color:rgba(212,157,61,0.28);">${icon('starOutline', 28)}</span>`
      )
      .join('');

    const headline = mission.isEndless
      ? 'Endless Nightmare Report'
      : summary.victory
        ? 'Christmas Eve Saved'
        : 'Dawn Broke Too Soon';

    this.element.innerHTML = `
      <div class="screen-overlay">
        <div class="panel-shell folio-panel">
          ${panelFiligreeCorners()}
          <div class="panel-header">
            <div>
              <div class="panel-eyebrow">${escapeHtml(mission.title)}</div>
              <h2 class="panel-title">
                ${icon(mission.isEndless ? 'flame' : summary.victory ? 'trophy' : 'clock', 22)}
                ${headline}
              </h2>
            </div>
            <div style="display:flex;align-items:center;gap:6px;" aria-label="${summary.starsEarned} of 3 stars">
              ${starsMarkup}
            </div>
          </div>

          <div class="results-grid">
            <div style="display:flex;flex-direction:column;gap:12px;">
              <div class="score-hero-card">
                <div>
                  <div style="font-size:0.7rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--brass-light);font-weight:800;">
                    Final Score ${summary.isNewBest ? '· New Best' : ''}
                  </div>
                  <div class="score-hero-value">${summary.score.toLocaleString()}</div>
                </div>
                <div style="text-align:right;font-size:0.84rem;display:flex;flex-direction:column;gap:4px;">
                  <span class="stat-chip coins" style="justify-content:flex-end;">+${icon('coin', 14)} ${summary.coinsEarned} Coins</span>
                  <span class="stat-chip aurora" style="justify-content:flex-end;">+${summary.xpEarned} XP ${summary.leveledUp ? `(Lv.${summary.newLevel}!)` : ''}</span>
                </div>
              </div>

              <div class="results-stats">
                <div class="result-metric">
                  <div class="label">Deliveries</div>
                  <div class="val">${icon('gift', 17)} ${summary.deliveries}</div>
                </div>
                <div class="result-metric">
                  <div class="label">Perfect Drops</div>
                  <div class="val">${icon('star', 17)} ${summary.perfects}</div>
                </div>
                <div class="result-metric">
                  <div class="label">Max Combo</div>
                  <div class="val">${icon('flame', 17)} ${summary.maxCombo}x</div>
                </div>
                <div class="result-metric">
                  <div class="label">Parol / Banishes</div>
                  <div class="val">${icon('parol', 16)} ${summary.parolDeliveries} · ${icon('shield', 16)} ${summary.krampusBanishes}</div>
                </div>
              </div>

              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button class="btn btn-brass btn-sm" data-act="download-card">${icon('download', 15)} Download Report Card</button>
                <button class="btn btn-ghost btn-sm" data-act="copy-score">${icon('copy', 15)} Copy Score for FB</button>
              </div>
              <div id="copy-feedback" style="font-size:0.78rem;color:var(--aurora-bright);min-height:18px;"></div>

              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;">
                <button class="btn btn-crimson" data-act="retry">${icon('restart', 15)} Fly Again</button>
                <button class="btn btn-aurora" data-act="skills">${icon('tree', 15)} Skill Tree</button>
                <button class="btn btn-ghost" data-act="workshop">${icon('wrench', 15)} Workshop</button>
                <button class="btn btn-ghost" data-act="menu">${icon('home', 15)} Menu</button>
              </div>
            </div>

            <div class="leaderboard-card">
              <div style="display:flex;align-items:center;gap:8px;font-family:var(--font-display);font-weight:700;color:var(--brass-bright);font-size:0.98rem;">
                ${icon('trophy', 17)} App Builders PH Leaderboard
              </div>
              <div class="callsign-row">
                <input
                  id="lb-callsign"
                  class="input-field"
                  type="text"
                  maxlength="20"
                  aria-label="Santa Callsign"
                  value="${p.callsign.replace(/"/g, '&quot;')}"
                  placeholder="Enter Santa Callsign"
                />
                <button class="btn btn-brass btn-sm" id="lb-submit-btn" ${this.submitted ? 'disabled' : ''}>
                  ${this.submitted ? `${icon('check', 14)} Posted` : 'Post Score'}
                </button>
              </div>
              <div id="lb-status" style="font-size:0.76rem;color:var(--aurora-bright);"></div>
              <div id="lb-table-wrap" style="max-height:245px;overflow-y:auto;">Loading scores...</div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.element.querySelector('[data-act="retry"]')?.addEventListener('click', () => this.actions.onRetry(summary.missionId));
    this.element.querySelector('[data-act="skills"]')?.addEventListener('click', () => this.actions.onOpenSkillTree());
    this.element.querySelector('[data-act="workshop"]')?.addEventListener('click', () => this.actions.onOpenWorkshop());
    this.element.querySelector('[data-act="menu"]')?.addEventListener('click', () => this.actions.onMainMenu());

    this.element.querySelector('[data-act="download-card"]')?.addEventListener('click', () => {
      downloadShareableScoreCard({
        callsign: this.progression.profile.callsign,
        sleighId: this.progression.profile.equippedSleigh,
        santaLevel: this.progression.profile.level,
        summary
      });
      const fb = this.element.querySelector('#copy-feedback');
      if (fb) fb.textContent = 'Report Card PNG downloaded — drop it in the App Builders PH comments!';
    });

    this.element.querySelector('[data-act="copy-score"]')?.addEventListener('click', async () => {
      const txt = buildCopyScoreText(
        this.progression.profile.callsign,
        this.progression.profile.equippedSleigh,
        summary
      );
      const fb = this.element.querySelector('#copy-feedback');
      try {
        await navigator.clipboard.writeText(txt);
        if (fb) fb.textContent = 'Copied! Paste into #appbuildersphgamejam2026 comments!';
      } catch {
        if (fb) fb.textContent = 'Copy unavailable on this browser — use Download Report Card!';
      }
    });

    this.element.querySelector('#lb-submit-btn')?.addEventListener('click', async () => {
      if (this.submitted) return;
      const input = this.element.querySelector<HTMLInputElement>('#lb-callsign');
      const statusEl = this.element.querySelector('#lb-status');
      const btn = this.element.querySelector<HTMLButtonElement>('#lb-submit-btn');
      const callsign = input?.value ?? this.progression.profile.callsign;
      this.progression.setCallsign(callsign);

      if (btn) btn.disabled = true;
      if (statusEl) statusEl.textContent = 'Submitting verified run...';

      const res = await this.leaderboard.submitRun({
        callsign: this.progression.profile.callsign,
        mode: summary.missionId,
        score: summary.score,
        durationSec: summary.durationSec,
        deliveries: summary.deliveries,
        perfects: summary.perfects,
        maxCombo: summary.maxCombo,
        krampusBanishes: summary.krampusBanishes,
        sleighId: this.progression.profile.equippedSleigh,
        clientVersion: GAME_CONFIG.clientVersion
      });

      this.submitted = true;
      if (btn) btn.innerHTML = `${icon('check', 14)} Posted`;
      if (statusEl) statusEl.textContent = res.message ?? 'Score posted!';
      await this.refreshLeaderboard();
    });
  }

  private async refreshLeaderboard(): Promise<void> {
    const wrap = this.element.querySelector('#lb-table-wrap');
    const statusEl = this.element.querySelector('#lb-status');
    if (!wrap) return;
    const mode = this.lastSummary?.missionId ?? 'endless';
    const result = await this.leaderboard.fetchTop(12, mode);
    if (statusEl && !statusEl.textContent) {
      statusEl.textContent = result.note ?? '';
    }
    if (result.entries.length === 0) {
      wrap.innerHTML = `<div style="font-size:0.8rem;color:var(--text-muted);padding:8px 0;">No posted scores yet — enter your callsign and click <strong>Post Score</strong>!</div>`;
      return;
    }

    const rows = result.entries
      .map((e, i) => {
        const cls = i === 0 ? 'r1' : i === 1 ? 'r2' : i === 2 ? 'r3' : 'rn';
        return `
          <tr>
            <td><span class="rank-medal ${cls}">#${i + 1}</span></td>
            <td>${escapeHtml(e.callsign)}</td>
            <td style="color:var(--brass-light);font-weight:800;">${e.score.toLocaleString()}</td>
            <td style="color:var(--text-frost);">${e.deliveries}</td>
          </tr>
        `;
      })
      .join('');

    wrap.innerHTML = `
      <table class="lb-table">
        <thead><tr><th>Rank</th><th>Callsign</th><th>Score</th><th>Gifts</th></tr></thead>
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
