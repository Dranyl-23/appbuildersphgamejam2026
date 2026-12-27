import type { QualityLevel } from '../core/GameState';
import type { DailyManifest } from '../data/bounties';
import { computeLevelFromXp, type ProgressionStore } from '../progression/ProgressionStore';
import type { CloudAuthService } from '../services/CloudAuthService';
import type { CommunityStats, LeaderboardProvider } from '../services/types';
import { icon, ornamentDivider } from './icons';

export interface MainMenuActions {
  onQuickPlay: () => void;
  onOpenCampaign: () => void;
  onOpenDaily: () => void;
  onOpenEndless: () => void;
  onOpenSkillTree: () => void;
  onOpenWorkshop: () => void;
  onOpenLeaderboard: () => void;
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
        statsEl.textContent = `Global Live: ${stats.totalDeliveries.toLocaleString()} Gifts Delivered · ${stats.totalKrampusBanishes.toLocaleString()} Krampus Banished`;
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
      low: 'Fast',
      medium: 'Balanced',
      high: 'Ultra'
    };

    this.element.innerHTML = `
      <div class="menu-stage-scrim" aria-hidden="true"></div>

      <header class="top-profile-bar">
        <div class="profile-strip velvet-bar">
          <span class="level-crest">LV.${lv.level}</span>
          <span class="callsign-label">${escapeHtml(p.callsign)}</span>
          <span class="strip-sep" aria-hidden="true"></span>
          <span class="stat-chip coins" title="Workshop Coins">${icon('coin', 15)} ${p.coins}</span>
          <span class="stat-chip stars" title="Campaign Stars">${icon('star', 14)} ${totalStars}/9</span>
          <button
            class="util-btn ${this.auth.isAuthenticated ? 'active' : 'brass-pill'}"
            data-act="account"
            aria-label="${this.auth.isAuthenticated ? 'Account Synced' : 'Sign In or Register Account'}"
          >
            ${icon(this.auth.isAuthenticated ? 'cloudCheck' : 'user', 15)}
            <span>${this.auth.isAuthenticated ? 'Synced' : 'Sign In / Register'}</span>
          </button>
        </div>

        <div class="utility-strip velvet-bar">
          <button
            class="util-btn brass-pill"
            data-act="leaderboard"
            aria-label="Open Hall of Fame Leaderboard"
          >
            ${icon('trophy', 15)}
            <span>Hall of Fame</span>
          </button>
          <span class="strip-sep" aria-hidden="true"></span>
          <button
            class="util-btn ${p.muted ? '' : 'active'}"
            data-act="mute"
            aria-label="${p.muted ? 'Unmute Audio' : 'Mute Audio'}"
          >
            ${icon(p.muted ? 'volumeOff' : 'volumeOn', 15)}
            <span class="util-label">${p.muted ? 'Muted' : 'Sound'}</span>
          </button>
          <button
            class="util-btn"
            data-act="quality"
            aria-label="Cycle graphics quality"
          >
            ${icon('sparkle', 15)}
            <span class="util-label">${qualityLabel[p.quality]}</span>
          </button>
          <button
            class="util-btn"
            data-act="shake"
            aria-label="Toggle camera motion"
          >
            ${icon('camera', 15)}
            <span class="util-label">${p.reducedShake ? 'Calm Cam' : 'Dynamic'}</span>
          </button>
        </div>
      </header>

      <main class="menu-column" aria-label="Main Menu">
        <div class="menu-column-inner">
          <div class="title-crest">
            <div class="title-kicker">
              ${icon('parol', 13)}
              <span>App Builders PH Holiday Jam</span>
            </div>
            <p class="title-super">SANTA'S DELIVERY</p>
            <div class="title-main-row">
              <h1 class="title-main">NIGHTMARE</h1>
              <span class="title-3d-seal">3D</span>
            </div>
            <p class="title-storyline">One night. Endless chaos. Every gift matters.</p>
          </div>

          ${ornamentDivider(true)}

          <button class="hero-play-btn" data-act="quickplay">
            <span class="hero-play-emblem">${icon('sleigh', 22)}</span>
            <span class="hero-play-copy">
              <span class="hero-play-title">PLAY NOW</span>
              <span class="hero-play-sub">Chapter 1 · Instant Flight</span>
            </span>
            <span class="hero-play-arrow">${icon('arrowRight', 20)}</span>
          </button>

          <div class="menu-mode-grid">
            <button class="mode-plaque endless" data-act="endless">
              <div class="mode-plaque-head">
                <span class="mode-tag">Ranked</span>
                <span class="mode-icon-badge">${icon('flame', 17)}</span>
              </div>
              <div class="mode-plaque-title">ENDLESS</div>
              <div class="mode-plaque-sub">Global Leaderboard</div>
            </button>

            <button class="mode-plaque daily" data-act="daily">
              <div class="mode-plaque-head">
                <span class="mode-tag">UTC Daily</span>
                <span class="mode-icon-badge">${icon('parol', 17)}</span>
              </div>
              <div class="mode-plaque-title">CHALLENGE</div>
              <div class="mode-plaque-sub">${escapeHtml(this.dailyTitle)}</div>
            </button>
          </div>

          <nav class="menu-secondary-list" aria-label="Game Modes and Upgrades">
            <button class="menu-link-row" data-act="campaign">
              <span class="menu-link-ico">${icon('compass', 16)}</span>
              <span class="menu-link-text">Campaign &amp; Bounties</span>
              <span class="menu-link-meta">3 Levels + Quests ${icon('chevronRight', 14)}</span>
            </button>

            <button class="menu-link-row" data-act="skills">
              <span class="menu-link-ico">${icon('tree', 16)}</span>
              <span class="menu-link-text">Christmas Skill Tree</span>
              <span class="menu-link-meta">${p.unlockedSkills.length}/8 Lit ${icon('chevronRight', 14)}</span>
            </button>

            <button class="menu-link-row" data-act="workshop">
              <span class="menu-link-ico">${icon('wrench', 16)}</span>
              <span class="menu-link-text">3D Sleigh Workshop</span>
              <span class="menu-link-meta">${p.unlockedSleighs.length}/5 Sleighs ${icon('chevronRight', 14)}</span>
            </button>
          </nav>

          <div class="menu-foot-strip">
            100% Free · Catch <strong>Golden Parol</strong> cottages for 2x score &amp; pulse <strong>Snow Shield [E]</strong> to banish Krampus.
            <div id="menu-community-stats" class="menu-community-line">${
              this.communityStats && this.communityStats.totalRuns > 0
                ? `Global Live: ${this.communityStats.totalDeliveries.toLocaleString()} Gifts Delivered · ${this.communityStats.totalKrampusBanishes.toLocaleString()} Krampus Banished`
                : ''
            }</div>
          </div>
        </div>
      </main>
    `;

    this.element.querySelector('[data-act="quickplay"]')?.addEventListener('click', () => this.actions.onQuickPlay());
    this.element.querySelector('[data-act="campaign"]')?.addEventListener('click', () => this.actions.onOpenCampaign());
    this.element.querySelector('[data-act="daily"]')?.addEventListener('click', () => this.actions.onOpenDaily());
    this.element.querySelector('[data-act="endless"]')?.addEventListener('click', () => this.actions.onOpenEndless());
    this.element.querySelector('[data-act="skills"]')?.addEventListener('click', () => this.actions.onOpenSkillTree());
    this.element.querySelector('[data-act="workshop"]')?.addEventListener('click', () => this.actions.onOpenWorkshop());
    this.element.querySelector('[data-act="leaderboard"]')?.addEventListener('click', () => this.actions.onOpenLeaderboard());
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
