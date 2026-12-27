import { MISSIONS, type MissionId } from '../data/missions';
import type { ProgressionStore } from '../progression/ProgressionStore';
import type { LeaderboardProvider } from '../services/types';

export class CampaignMapUI {
  readonly element: HTMLDivElement;

  constructor(
    private readonly progression: ProgressionStore,
    private readonly leaderboard: LeaderboardProvider,
    private readonly onStartMission: (id: MissionId) => void,
    private readonly onBack: () => void
  ) {
    this.element = document.createElement('div');
    this.element.className = 'ui-layer';
    this.element.style.display = 'none';
  }

  setVisible(visible: boolean): void {
    this.element.style.display = visible ? 'block' : 'none';
    if (visible) {
      this.render();
      void this.loadLeaderboardPreview();
    }
  }

  private render(): void {
    const p = this.progression.profile;
    const chapter1 = MISSIONS.filter((m) => !m.isEndless);
    const endless = MISSIONS.find((m) => m.isEndless)!;
    const endlessBest = p.levelRecords.endless?.bestScore ?? 0;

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

    this.element.innerHTML = `
      <div class="screen-overlay">
        <div class="panel-shell glass-gold">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">🗺️ Chapter 1: Snowflake Village</h2>
              <div style="font-size:0.82rem;color:#9eb3d8;">Complete all 3 nights — earn 6 Stars to unlock the Parol Star Sleigh free!</div>
            </div>
            <button class="btn" data-act="back">← Main Menu</button>
          </div>

          <div class="campaign-grid">
            <div class="campaign-path">
              ${cardsHtml}
            </div>

            <div class="endless-card">
              <div>
                <div style="font-size:0.74rem;color:#d6a4ff;font-weight:800;letter-spacing:0.06em;">COMPETITIVE JAM MODE</div>
                <h3 style="margin:4px 0;font-family:var(--font-display);color:#ffe28a;font-size:1.3rem;">🔥 ${endless.title}</h3>
                <p style="margin:0;font-size:0.82rem;color:#cbd8f0;line-height:1.45;">${endless.description}</p>
              </div>
              <div style="font-size:0.88rem;color:#ffbe3b;font-weight:800;">
                Your Best: ${endlessBest.toLocaleString()}
              </div>
              <button class="btn btn-primary" data-mission="endless">Launch Endless Run 🔥</button>

              <div style="margin-top:4px;">
                <div style="font-size:0.78rem;color:#7ce8ff;font-weight:700;margin-bottom:6px;">Top Endless Scores</div>
                <div id="campaign-lb-box" style="font-size:0.8rem;color:#9eb3d8;">Loading leaderboard...</div>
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
  }

  private async loadLeaderboardPreview(): Promise<void> {
    const box = this.element.querySelector('#campaign-lb-box');
    if (!box) return;
    const res = await this.leaderboard.fetchTop(5);
    if (res.entries.length === 0) {
      box.innerHTML = `<div style="opacity:0.8;">No runs recorded yet — be the first #1!</div>
        <div style="font-size:0.7rem;margin-top:4px;opacity:0.65;">${res.note ?? ''}</div>`;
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
      <div style="font-size:0.68rem;margin-top:6px;opacity:0.7;">${escapeHtml(res.note ?? '')}</div>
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
