import { getSleighById, type SleighId } from '../data/sleighs';
import type { LeaderboardProvider } from '../services/types';
import { icon, ornamentDivider, panelFiligreeCorners } from './icons';

export interface HomePageCallbacks {
  onEnterGame: (autoMode?: 'endless') => Promise<void>;
}

/**
 * Instant-paint (<0.3s) Nocturne Brass & Winter Velvet Studio Home Page.
 * Keeps Babylon.js completely out of the initial bundle while preloading the 3D engine
 * quietly in the background so clicking "PLAY 3D GAME" enters Snowflake Village seamlessly!
 */
export class HomePageUI {
  readonly element: HTMLDivElement;
  private engineReady = false;
  private launching = false;
  private hasEnteredOnce = false;

  constructor(
    private readonly leaderboard: LeaderboardProvider,
    private readonly callbacks: HomePageCallbacks
  ) {
    this.element = document.createElement('div');
    this.element.className = 'home-shell';
    this.render();
    void this.hydrateLiveFeed();
  }

  markEngineReady(): void {
    this.engineReady = true;
    const badge = this.element.querySelector('#home-engine-badge');
    if (badge) {
      badge.innerHTML = `<span class="home-ready-dot"></span> 3D Engine Preloaded · Instant Launch`;
    }
  }

  setVisible(visible: boolean): void {
    if (visible) {
      this.element.classList.remove('hidden');
      this.element.scrollTop = 0;
      const playLabel = this.element.querySelector('#home-play-label');
      if (playLabel && this.hasEnteredOnce) {
        playLabel.textContent = 'RETURN TO 3D GAME';
      }
      void this.hydrateLiveFeed();
    } else {
      this.element.classList.add('hidden');
    }
  }

  private async triggerLaunch(autoMode?: 'endless'): Promise<void> {
    if (this.launching) return;
    this.launching = true;
    const playBtn = this.element.querySelector<HTMLButtonElement>('#home-play-btn');
    const playLabel = this.element.querySelector('#home-play-label');
    if (playBtn) playBtn.disabled = true;
    if (playLabel && !this.engineReady) {
      playLabel.textContent = 'IGNITING SLEIGH 3D...';
    }
    try {
      await this.callbacks.onEnterGame(autoMode);
      this.hasEnteredOnce = true;
      this.setVisible(false);
    } finally {
      this.launching = false;
      if (playBtn) playBtn.disabled = false;
      if (playLabel) {
        playLabel.textContent = this.hasEnteredOnce ? 'RETURN TO 3D GAME' : 'PLAY 3D GAME';
      }
    }
  }

  private render(): void {
    this.element.innerHTML = `
      <!-- Sticky Minimalist Brass-Trimmed Top Navigation -->
      <header class="home-nav">
        <div class="home-nav-inner">
          <a href="#home-hero" class="home-brand" aria-label="Santa's Delivery Nightmare 3D Home">
            <span class="home-brand-emblem">${icon('parol', 18)}</span>
            <span class="home-brand-text">SANTA'S DELIVERY <strong>NIGHTMARE 3D</strong></span>
          </a>

          <nav class="home-nav-links" aria-label="Home Page Sections">
            <a href="#how-to-play">How to Play</a>
            <a href="#features">Features</a>
            <a href="#leaderboard">Leaderboard</a>
            <a href="#tech-stack">Built With</a>
          </nav>

          <button type="button" class="btn btn-crimson btn-sm" data-launch="menu">
            ${icon('play', 13)} Play 3D
          </button>
        </div>
      </header>

      <!-- Full-Bleed Painted Key-Art Hero (100% Viewport — Instant Play Above the Fold!) -->
      <section id="home-hero" class="home-hero">
        <div class="home-hero-art" aria-hidden="true"></div>
        <div class="home-hero-scrim" aria-hidden="true"></div>
        <div class="home-snow-layer" aria-hidden="true"></div>

        <div class="home-hero-content">
          <div class="home-jam-pill">
            ${icon('parol', 14)}
            <span>App Builders PH Holiday Game Jam 2026 · 100% Free Browser 3D</span>
          </div>

          <p class="home-super-title">SANTA'S DELIVERY</p>
          <div class="home-title-row">
            <h1 class="home-hero-title">NIGHTMARE</h1>
            <span class="home-3d-badge">3D</span>
          </div>

          <p class="home-story-quote">One night. Endless chaos. Every gift matters.</p>

          <p class="home-hero-lead">
            Pilot Santa's sleigh beneath the Aurora, read winter crosswinds with a live ballistic Drop Halo,
            catch <strong>Filipino Golden Parol 2x</strong> cottages, and banish Krampus with Frost Nova —
            instantly on desktop or mobile with zero download.
          </p>

          <div class="home-hero-actions">
            <button type="button" id="home-play-btn" class="home-cta-primary" data-launch="menu">
              <span class="home-cta-icon">${icon('sleigh', 22)}</span>
              <span class="home-cta-text">
                <span id="home-play-label">PLAY 3D GAME</span>
                <small>Free Instant Play · Desktop &amp; Mobile</small>
              </span>
              <span class="home-cta-arrow">${icon('arrowRight', 20)}</span>
            </button>

            <button type="button" class="btn btn-aurora home-cta-secondary" data-launch="endless">
              ${icon('flame', 17)} Endless Nightmare
            </button>

            <a href="#how-to-play" class="btn btn-ghost home-cta-secondary">
              ${icon('compass', 16)} How to Play
            </a>
          </div>

          <div class="home-status-row">
            <span id="home-engine-badge" class="home-engine-badge">
              <span class="home-ready-dot pulsing"></span> Preloading 3D Snowflake Village...
            </span>
            <span id="home-live-stats" class="home-live-stats" style="display:none;"></span>
          </div>
        </div>

        <a href="#how-to-play" class="home-scroll-cue" aria-label="Scroll to How to Play">
          <span>Explore Features &amp; Leaderboard</span>
          <span class="home-scroll-chevron">↓</span>
        </a>
      </section>

      <!-- Section 2: 3-Step Visual How to Play -->
      <section id="how-to-play" class="home-section">
        <div class="home-container">
          <div class="home-section-head">
            <div class="panel-eyebrow">Master the Night Sky in 10 Seconds</div>
            <h2 class="home-section-title">How to Play</h2>
            ${ornamentDivider(true)}
          </div>

          <div class="home-steps-grid">
            <article class="home-step-card folio-panel">
              ${panelFiligreeCorners()}
              <div class="home-step-num">01</div>
              <div class="home-step-icon">${icon('sleigh', 24)}</div>
              <h3>Steer &amp; Collect Gifts</h3>
              <p>
                Fly with <span class="keycap-badge">WASD</span> / <span class="keycap-badge">Arrows</span> (or thumb joystick on mobile).
                Swoop through striped holiday Gift Balloons to keep your sleigh cargo stocked.
              </p>
            </article>

            <article class="home-step-card folio-panel">
              ${panelFiligreeCorners()}
              <div class="home-step-num">02</div>
              <div class="home-step-icon">${icon('target', 24)}</div>
              <h3>Snap the Gold Drop Halo</h3>
              <p>
                Lead crosswinds until the ballistic Drop Halo snaps bright gold over a matching chimney or
                <strong>Golden Parol 2x</strong> cottage, then tap <span class="keycap-badge">Space</span> or Click!
              </p>
            </article>

            <article class="home-step-card folio-panel">
              ${panelFiligreeCorners()}
              <div class="home-step-num">03</div>
              <div class="home-step-icon">${icon('shield', 24)}</div>
              <h3>Banish Krampus &amp; Upgrade</h3>
              <p>
                When crimson fog rolls in, fire <strong>Snow Shield</strong> <span class="keycap-badge">E</span> to banish Krampus for
                <strong>+1,500</strong>, then light ornaments on The Christmas Skill Tree.
              </p>
            </article>
          </div>
        </div>
      </section>

      <!-- Section 3: Signature Features Showcase -->
      <section id="features" class="home-section home-section-alt">
        <div class="home-container">
          <div class="home-section-head">
            <div class="panel-eyebrow">100% Free · Zero Pay-to-Win</div>
            <h2 class="home-section-title">Crafted for Holiday Chaos</h2>
            ${ornamentDivider(true)}
          </div>

          <div class="home-features-grid">
            <article class="home-feature-card">
              <div class="home-feature-ico gold">${icon('parol', 24)}</div>
              <div>
                <h3>Filipino Golden Parol Tribute</h3>
                <p>
                  Spot glowing 8-point Capiz star lanterns atop Noche Buena cottages for 2x points and earn the
                  <strong>Parol Star Sleigh</strong> completely free at 6 Campaign Stars.
                </p>
              </div>
            </article>

            <article class="home-feature-card">
              <div class="home-feature-ico crimson">${icon('krampus', 24)}</div>
              <div>
                <h3>Krampus Boss Hunts &amp; Counterplay</h3>
                <p>
                  Don't just dodge shadow fireballs and skull sky-mines — time your radial Frost Nova shockwave
                  to shatter mines and banish Krampus right out of the sky.
                </p>
              </div>
            </article>

            <article class="home-feature-card">
              <div class="home-feature-ico aurora">${icon('tree', 24)}</div>
              <div>
                <h3>The Christmas Skill Tree</h3>
                <p>
                  Spend earned Workshop Coins to light 8 hanging glass-bauble upgrades — Rudolph's Radar,
                  Gift Magnet, Candy-Cane Afterburner, Precision Ballistics, and Aurora Surge.
                </p>
              </div>
            </article>

            <article class="home-feature-card">
              <div class="home-feature-ico brass">${icon('wrench', 24)}</div>
              <div>
                <h3>3D Workshop &amp; Nightly Report Card</h3>
                <p>
                  Inspect 5 earnable 3D PBR sleighs on a 360° drag-to-spin turntable and export a custom
                  1200×630 PNG Report Card ready to challenge friends in Facebook comments.
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <!-- Section 4: Live Top-5 App Builders PH Leaderboard -->
      <section id="leaderboard" class="home-section">
        <div class="home-container">
          <div class="home-lb-panel folio-panel">
            ${panelFiligreeCorners()}
            <div class="home-lb-header">
              <div>
                <div class="panel-eyebrow">Competitive Jam Mode · Anti-Cheat Verified</div>
                <h2 class="panel-title">${icon('trophy', 22)} Endless Nightmare Hall of Fame</h2>
                <div class="panel-subtitle">Can you claim #1 in App Builders PH before December 30, 5:00 PM?</div>
              </div>
              <button type="button" class="btn btn-crimson" data-launch="endless">
                ${icon('flame', 16)} Challenge #1 Now
              </button>
            </div>

            <div id="home-lb-body" class="home-lb-body">
              <div style="padding:20px;text-align:center;color:var(--text-muted);font-size:0.86rem;">
                Loading live leaderboard scores...
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Section 5: Builder Tech Stack & Closing CTA -->
      <section id="tech-stack" class="home-section home-section-footer">
        <div class="home-container">
          <div class="home-section-head">
            <div class="panel-eyebrow">Under the Hood</div>
            <h2 class="home-section-title">Full-Stack WebGL Engineering</h2>
          </div>

          <div class="home-stack-pills">
            <span class="home-stack-pill">${icon('sparkle', 14)} Babylon.js 7 PBR + 360° IBL</span>
            <span class="home-stack-pill">${icon('compass', 14)} Vite 6 + TypeScript</span>
            <span class="home-stack-pill">${icon('cloudCheck', 14)} Laravel 13 PHP + Sanctum</span>
            <span class="home-stack-pill">${icon('volumeOn', 14)} 0-MB Procedural Web Audio</span>
            <span class="home-stack-pill">${icon('sleigh', 14)} 100% Procedural 3D &amp; Textures</span>
          </div>

          <div class="home-final-cta">
            <button type="button" class="btn btn-brass" style="min-height:48px;padding:12px 28px;font-size:1rem;" data-launch="menu">
              ${icon('sleigh', 18)} Enter Snowflake Village 3D
            </button>
          </div>

          <footer class="home-footer-note">
            Built for <strong>#appbuildersphgamejam2026</strong> · 100% Free to Play · Guest Mode + Optional Laravel Cloud Save
          </footer>
        </div>
      </section>
    `;

    this.element.querySelectorAll<HTMLButtonElement>('[data-launch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.launch === 'endless' ? 'endless' : undefined;
        void this.triggerLaunch(mode);
      });
    });

    this.element.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', (e) => {
        const id = link.getAttribute('href')?.slice(1);
        if (!id) return;
        const target = this.element.querySelector(`#${id}`);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });
  }

  private async hydrateLiveFeed(): Promise<void> {
    const [board, stats] = await Promise.all([
      this.leaderboard.fetchTop(5, 'endless'),
      this.leaderboard.fetchStats()
    ]);

    const statsEl = this.element.querySelector<HTMLElement>('#home-live-stats');
    if (statsEl && stats && stats.totalRuns > 0) {
      statsEl.style.display = 'inline-flex';
      statsEl.innerHTML = `${icon('gift', 14)} <strong>${stats.totalDeliveries.toLocaleString()}</strong> Gifts Delivered · ${icon('shield', 14)} <strong>${stats.totalKrampusBanishes.toLocaleString()}</strong> Krampus Banished`;
    }

    const lbBody = this.element.querySelector('#home-lb-body');
    if (!lbBody) return;

    if (board.entries.length === 0) {
      lbBody.innerHTML = `
        <div style="padding:24px 12px;text-align:center;color:var(--text-muted);font-size:0.86rem;">
          No Endless Nightmare runs posted yet — launch now and claim <strong>#1</strong>!
        </div>
      `;
      return;
    }

    const rows = board.entries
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
            <td style="color:${sleigh.accentHex};font-size:0.78rem;font-weight:600;">${escapeHtml(sleigh.name)}</td>
          </tr>
        `;
      })
      .join('');

    lbBody.innerHTML = `
      <div style="overflow-x:auto;">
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
      </div>
      <div style="margin-top:8px;font-size:0.72rem;color:var(--text-muted);">${escapeHtml(board.note ?? '')}</div>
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
