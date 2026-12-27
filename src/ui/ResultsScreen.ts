import { GAME_CONFIG } from '../app/GameConfig';
import type { RunSummary } from '../core/EventBus';
import { getMissionById, type MissionId } from '../data/missions';
import type { ProgressionStore } from '../progression/ProgressionStore';
import type { LeaderboardProvider } from '../services/types';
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
    const starsHtml = '★'.repeat(summary.starsEarned) + '☆'.repeat(3 - summary.starsEarned);
    const headline = mission.isEndless
      ? '🔥 Endless Nightmare Report'
      : summary.victory
        ? '🎉 Night Saved!'
        : '❄️ Dawn Broke Too Soon';

    this.element.innerHTML = `
      <div class="screen-overlay">
        <div class="panel-shell glass-gold">
          <div class="panel-header">
            <div>
              <div style="font-size:0.78rem;color:#7ce8ff;font-weight:700;">${mission.title}</div>
              <h2 class="panel-title">${headline}</h2>
            </div>
            <div style="font-size:2rem;color:#ffbe3b;letter-spacing:4px;">${starsHtml}</div>
          </div>

          <div class="results-grid">
            <div style="display:flex;flex-direction:column;gap:12px;">
              <div style="padding:14px 16px;border-radius:16px;background:rgba(255,190,59,0.12);border:1px solid rgba(255,190,59,0.45);display:flex;align-items:baseline;justify-content:space-between;">
                <div>
                  <div style="font-size:0.76rem;color:#ffe28a;font-weight:700;">FINAL SCORE ${summary.isNewBest ? '• NEW BEST!' : ''}</div>
                  <div style="font-size:2.1rem;font-weight:900;color:#ffbe3b;">${summary.score.toLocaleString()}</div>
                </div>
                <div style="text-align:right;font-size:0.84rem;">
                  <div style="color:#ffbe3b;font-weight:800;">+🪙 ${summary.coinsEarned} Coins</div>
                  <div style="color:#38f2d4;font-weight:700;">+${summary.xpEarned} XP ${summary.leveledUp ? `(LEVEL UP → Lv.${summary.newLevel}!)` : ''}</div>
                </div>
              </div>

              <div class="results-stats">
                <div class="result-metric"><div class="label">Deliveries</div><div class="val">🎁 ${summary.deliveries}</div></div>
                <div class="result-metric"><div class="label">Perfect Drops</div><div class="val">★ ${summary.perfects}</div></div>
                <div class="result-metric"><div class="label">Max Combo</div><div class="val">🔥 ${summary.maxCombo}</div></div>
                <div class="result-metric"><div class="label">Parol 2x / Krampus</div><div class="val">✦ ${summary.parolDeliveries} / ⚡ ${summary.krampusBanishes}</div></div>
              </div>

              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button class="btn btn-gold" data-act="download-card">📸 Download Report Card PNG</button>
                <button class="btn" data-act="copy-score">📋 Copy Score for FB</button>
              </div>
              <div id="copy-feedback" style="font-size:0.78rem;color:#38f2d4;min-height:18px;"></div>

              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;">
                <button class="btn btn-primary" data-act="retry">↻ Fly Again</button>
                <button class="btn btn-aurora" data-act="skills">🎄 Christmas Skill Tree</button>
                <button class="btn" data-act="workshop">🛠️ Sleigh Workshop</button>
                <button class="btn" data-act="menu">🏠 Menu</button>
              </div>
            </div>

            <div style="padding:16px;border-radius:16px;background:rgba(8,14,34,0.85);border:1px solid rgba(124,232,255,0.28);display:flex;flex-direction:column;gap:10px;">
              <div style="font-weight:800;color:#ffe28a;font-size:0.98rem;">🏆 App Builders PH Leaderboard</div>
              <div class="callsign-row">
                <input
                  id="lb-callsign"
                  class="input-field"
                  type="text"
                  maxlength="20"
                  value="${p.callsign.replace(/"/g, '&quot;')}"
                  placeholder="Enter Santa Callsign"
                />
                <button class="btn btn-gold btn-sm" id="lb-submit-btn" ${this.submitted ? 'disabled' : ''}>
                  ${this.submitted ? '✓ Posted' : 'Post Score'}
                </button>
              </div>
              <div id="lb-status" style="font-size:0.76rem;color:#7ce8ff;"></div>
              <div id="lb-table-wrap" style="max-height:240px;overflow-y:auto;">Loading scores...</div>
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
        if (fb) fb.textContent = 'Copy unavailable on this browser — use Download Report Card PNG!';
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
      if (btn) btn.textContent = '✓ Posted';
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
      wrap.innerHTML = `<div style="font-size:0.8rem;color:#9eb3d8;padding:8px 0;">No posted scores yet — enter your callsign and click <strong>Post Score</strong>!</div>`;
      return;
    }

    const rows = result.entries
      .map(
        (e, i) => `
      <tr>
        <td style="font-weight:800;color:${i < 3 ? '#ffbe3b' : '#9eb3d8'};">#${i + 1}</td>
        <td>${escapeHtml(e.callsign)}</td>
        <td style="color:#ffbe3b;font-weight:800;">${e.score.toLocaleString()}</td>
        <td style="color:#7ce8ff;">${e.deliveries}🎁</td>
      </tr>`
      )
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
