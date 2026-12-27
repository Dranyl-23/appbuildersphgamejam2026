import type { QualityLevel } from '../core/GameState';
import type { DailyManifest } from '../data/bounties';
import { computeLevelFromXp, type ProgressionStore } from '../progression/ProgressionStore';
import type { CloudAuthService } from '../services/CloudAuthService';
import type { CommunityStats, LeaderboardProvider } from '../services/types';

export interface MainMenuActions {
  onQuickPlay: () => void;
  onOpenCampaign: () => void;
  onOpenDaily: () => void;
  onOpenEndless: () => void;
  onOpenSkillTree: () => void;
  onOpenWorkshop: () => void;
  onOpenAccount: () => void;
  onToggleMute: () => void;
  onCycleQuality: () => void;
  onToggleReducedShake: () => void;
}

export class MainMenuUI {
  readonly element: HTMLDivElement;
  private communityStats: CommunityStats | null = null;
  private dailyTitle = 'Daily Challenge';

  constructor(
    private readonly progression: ProgressionStore,
    private readonly leaderboard: LeaderboardProvider,
    private readonly auth: CloudAuthService,
    private readonly actions: MainMenuActions
  ) {
    this.element = document.createElement('div');
    this.element.className = 'ui-layer';
    this.render();
    void this.refreshCommunityStats();
  }

  setDailyManifest(manifest: DailyManifest): void {
    this.dailyTitle = manifest.daily_challenge.title;
    if (this.element.style.display !== 'none') this.render();
  }

  private async refreshCommunityStats(): Promise<void> {
    const stats = await this.leaderboard.fetchStats();
    if (stats && stats.totalRuns > 0) {
      this.communityStats = stats;
      const statsEl = this.element.querySelector('#menu-community-stats');
      if (statsEl) {
        statsEl.textContent = `Global Live Stats: ${stats.totalDeliveries.toLocaleString()} Gifts Delivered • ${stats.totalKrampusBanishes.toLocaleString()} Krampus Banished`;
      }
    }
  }

  setVisible(visible: boolean): void {
    this.element.style.display = visible ? 'block' : 'none';
    if (visible) {
      this.render();
      void this.refreshCommunityStats();
    }
  }

  render(): void {
    const p = this.progression.profile;
    const lv = computeLevelFromXp(p.xp);
    const totalStars = this.progression.getTotalStars();
    const qualityLabel: Record<QualityLevel, string> = {
      low: 'Low (Fast)',
      medium: 'Medium',
      high: 'High'
    };

    this.element.innerHTML = `
      <div class="top-profile-bar">
        <div class="profile-pill glass">
          <span class="stat-chip level">🎅 Lv.${lv.level} ${escapeHtml(p.callsign)}</span>
          <span class="stat-chip coins">🪙 ${p.coins}</span>
          <span class="stat-chip stars">⭐ ${totalStars}/9</span>
          <button class="btn btn-sm ${this.auth.isAuthenticated ? 'btn-aurora' : ''}" data-act="account">
            ${this.auth.isAuthenticated ? '☁️ Synced' : '☁️ Cloud Save'}
          </button>
        </div>
        <div class="profile-pill glass">
          <button class="btn btn-sm" data-act="mute">${p.muted ? '🔇 Muted' : '🔊 Audio On'}</button>
          <button class="btn btn-sm" data-act="quality">✨ ${qualityLabel[p.quality]}</button>
          <button class="btn btn-sm" data-act="shake">${p.reducedShake ? 'Calm Cam' : 'Dynamic Cam'}</button>
        </div>
      </div>

      <div class="menu-banner-wrap">
        <div class="menu-banner glass-gold">
          <div>
            <h1 class="game-logo">SANTA'S DELIVERY NIGHTMARE 3D</h1>
            <p class="game-tagline">One night. Endless chaos. Every gift matters.</p>
          </div>

          <div class="menu-nav">
            <button class="btn btn-primary" data-act="quickplay">
              <span>🛷 PLAY NOW</span>
              <span class="sub">Chapter 1 • Instant Play</span>
            </button>
            <button class="btn btn-gold" data-act="endless">
              <span>🔥 ENDLESS NIGHTMARE</span>
              <span class="sub">Global Leaderboard</span>
            </button>
            <button class="btn btn-aurora" data-act="daily">
              <span>🌟 DAILY CHALLENGE</span>
              <span class="sub">${escapeHtml(this.dailyTitle)}</span>
            </button>
            <button class="btn" data-act="campaign">
              <span>🗺️ CAMPAIGN &amp; BOUNTIES</span>
              <span class="sub">3 Levels + Daily Quests</span>
            </button>
            <button class="btn" data-act="skills">
              <span>🎄 CHRISTMAS SKILL TREE</span>
              <span class="sub">${p.unlockedSkills.length}/8 Ornaments</span>
            </button>
            <button class="btn" data-act="workshop">
              <span>🛠️ 3D SLEIGH WORKSHOP</span>
              <span class="sub">${p.unlockedSleighs.length}/5 Sleighs</span>
            </button>
          </div>

          <div class="menu-footer-badge">
            <strong>App Builders PH Holiday Game Jam 2026</strong><br/>
            100% Free • Catch <strong>✦ Golden Parol</strong> bonus houses for 2x score &amp; fire <strong>🛡️ Snow Shield (E)</strong> to banish Krampus!
            <div id="menu-community-stats" style="margin-top:5px;color:#38f2d4;font-weight:700;">${
              this.communityStats && this.communityStats.totalRuns > 0
                ? `Global Live Stats: ${this.communityStats.totalDeliveries.toLocaleString()} Gifts Delivered • ${this.communityStats.totalKrampusBanishes.toLocaleString()} Krampus Banished`
                : ''
            }</div>
          </div>
        </div>
      </div>
    `;

    this.element.querySelector('[data-act="quickplay"]')?.addEventListener('click', () => this.actions.onQuickPlay());
    this.element.querySelector('[data-act="campaign"]')?.addEventListener('click', () => this.actions.onOpenCampaign());
    this.element.querySelector('[data-act="daily"]')?.addEventListener('click', () => this.actions.onOpenDaily());
    this.element.querySelector('[data-act="endless"]')?.addEventListener('click', () => this.actions.onOpenEndless());
    this.element.querySelector('[data-act="skills"]')?.addEventListener('click', () => this.actions.onOpenSkillTree());
    this.element.querySelector('[data-act="workshop"]')?.addEventListener('click', () => this.actions.onOpenWorkshop());
    this.element.querySelector('[data-act="account"]')?.addEventListener('click', () => this.actions.onOpenAccount());
    this.element.querySelector('[data-act="mute"]')?.addEventListener('click', () => {
      this.actions.onToggleMute();
      this.render();
    });
    this.element.querySelector('[data-act="quality"]')?.addEventListener('click', () => {
      this.actions.onCycleQuality();
      this.render();
    });
    this.element.querySelector('[data-act="shake"]')?.addEventListener('click', () => {
      this.actions.onToggleReducedShake();
      this.render();
    });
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
