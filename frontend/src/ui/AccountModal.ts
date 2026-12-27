import type { ProgressionStore } from '../progression/ProgressionStore';
import type { CloudAuthService } from '../services/CloudAuthService';

/**
 * Optional Laravel Sanctum Cloud Save & Guest-Migration Modal.
 * Players can always play 100% free as Guests without ever opening this modal.
 */
export class AccountModalUI {
  readonly element: HTMLDivElement;
  private mode: 'register' | 'login' = 'register';
  private statusMsg = '';
  private busy = false;

  constructor(
    private readonly progression: ProgressionStore,
    private readonly auth: CloudAuthService,
    private readonly onProfileUpdated: () => void
  ) {
    this.element = document.createElement('div');
    this.element.className = 'ui-layer';
    this.element.style.display = 'none';
    this.element.style.zIndex = '50';
  }

  open(): void {
    this.statusMsg = '';
    this.element.style.display = 'block';
    this.render();
  }

  close(): void {
    this.element.style.display = 'none';
  }

  private render(): void {
    const p = this.progression.profile;
    const loggedIn = this.auth.isAuthenticated;

    if (loggedIn) {
      this.element.innerHTML = `
        <div class="screen-overlay">
          <div class="panel-shell glass-gold" style="max-width:460px;">
            <div class="panel-header">
              <h2 class="panel-title">☁️ Cloud Save Active</h2>
              <button class="btn btn-sm" data-act="close">✕</button>
            </div>

            <div style="padding:14px;border-radius:14px;background:rgba(56,242,212,0.1);border:1px solid rgba(56,242,212,0.34);font-size:0.86rem;line-height:1.5;">
              Signed in via <strong>Laravel Sanctum</strong> as <strong style="color:#ffe28a;">${escapeHtml(p.callsign)}</strong>.<br/>
              Runs, Christmas Skill Tree unlocks, Sleighs, and Bounties sync automatically to the server-authoritative coin ledger.
            </div>

            <div class="results-stats">
              <div class="result-metric"><div class="label">Santa Level</div><div class="val">Lv.${p.level}</div></div>
              <div class="result-metric"><div class="label">Workshop Coins</div><div class="val">🪙 ${p.coins}</div></div>
              <div class="result-metric"><div class="label">Stars Earned</div><div class="val">⭐ ${this.progression.getTotalStars()}/9</div></div>
              <div class="result-metric"><div class="label">Ornaments Lit</div><div class="val">🎄 ${p.unlockedSkills.length}/8</div></div>
            </div>

            ${this.statusMsg ? `<div style="font-size:0.82rem;color:#7ce8ff;">${escapeHtml(this.statusMsg)}</div>` : ''}

            <div style="display:flex;gap:10px;">
              <button class="btn btn-aurora" style="flex:1;" data-act="sync" ${this.busy ? 'disabled' : ''}>🔄 Refresh Cloud Save</button>
              <button class="btn" data-act="logout" ${this.busy ? 'disabled' : ''}>Sign Out</button>
            </div>
          </div>
        </div>
      `;

      this.element.querySelector('[data-act="close"]')?.addEventListener('click', () => this.close());
      this.element.querySelector('[data-act="sync"]')?.addEventListener('click', async () => {
        this.busy = true;
        this.render();
        const res = await this.auth.fetchMe();
        this.busy = false;
        if (res.ok && res.profile) {
          this.progression.applyCloudSnapshot(res.profile, res.claimedBounties);
          this.statusMsg = 'Cloud profile synchronized!';
          this.onProfileUpdated();
        } else {
          this.statusMsg = res.message ?? 'Could not refresh cloud save.';
        }
        this.render();
      });
      this.element.querySelector('[data-act="logout"]')?.addEventListener('click', async () => {
        this.busy = true;
        this.render();
        await this.auth.logout();
        this.busy = false;
        this.statusMsg = 'Signed out — continuing in Guest Mode.';
        this.onProfileUpdated();
        this.render();
      });
      return;
    }

    const isReg = this.mode === 'register';
    const remoteReady = this.auth.isRemoteConfigured;

    this.element.innerHTML = `
      <div class="screen-overlay">
        <div class="panel-shell glass-gold" style="max-width:460px;">
          <div class="panel-header">
            <h2 class="panel-title">☁️ Optional Cloud Save</h2>
            <button class="btn btn-sm" data-act="close">✕</button>
          </div>

          <div style="font-size:0.82rem;color:#cbd8f0;line-height:1.45;">
            Guests can play everything <strong>100% free</strong> without an account. Link a free <strong>Laravel Cloud Account</strong> anytime to keep your Stars, Coins, Ornaments, and Sleighs across devices!
          </div>

          ${
            !remoteReady
              ? `<div style="padding:10px 12px;border-radius:10px;background:rgba(255,190,59,0.12);border:1px solid rgba(255,190,59,0.4);font-size:0.78rem;color:#ffe28a;">
                  Offline Guest Mode — set <code>VITE_API_BASE_URL</code> to connect your Laravel PHP server.
                </div>`
              : ''
          }

          <div style="display:flex;gap:8px;">
            <button class="btn btn-sm ${isReg ? 'btn-gold' : ''}" style="flex:1;" data-tab="register">Create Account &amp; Migrate Guest</button>
            <button class="btn btn-sm ${!isReg ? 'btn-gold' : ''}" style="flex:1;" data-tab="login">Sign In</button>
          </div>

          <form id="acct-form" style="display:flex;flex-direction:column;gap:10px;">
            ${
              isReg
                ? `<input class="input-field" id="acct-callsign" type="text" maxlength="20" required value="${escapeHtml(p.callsign)}" placeholder="Santa Callsign (2–20 chars)" />`
                : ''
            }
            <input class="input-field" id="acct-email" type="email" required placeholder="Email address" />
            <input class="input-field" id="acct-password" type="password" minlength="8" required placeholder="Password (min 8 chars)" />
            ${
              this.statusMsg
                ? `<div style="font-size:0.8rem;color:#ff99a4;">${escapeHtml(this.statusMsg)}</div>`
                : ''
            }
            <button class="btn btn-primary" type="submit" ${this.busy || !remoteReady ? 'disabled' : ''}>
              ${this.busy ? 'Connecting...' : isReg ? '✨ Link Guest Progress & Create Account' : '🔑 Sign In & Load Cloud Save'}
            </button>
          </form>
        </div>
      </div>
    `;

    this.element.querySelector('[data-act="close"]')?.addEventListener('click', () => this.close());
    this.element.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        this.mode = b.dataset.tab as 'register' | 'login';
        this.statusMsg = '';
        this.render();
      });
    });

    this.element.querySelector('#acct-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (this.busy) return;
      const email = this.element.querySelector<HTMLInputElement>('#acct-email')?.value ?? '';
      const password = this.element.querySelector<HTMLInputElement>('#acct-password')?.value ?? '';
      const callsign = this.element.querySelector<HTMLInputElement>('#acct-callsign')?.value ?? p.callsign;

      this.busy = true;
      this.statusMsg = '';
      this.render();

      const res = isReg
        ? await this.auth.register({ callsign, email, password, guestProfile: this.progression.profile })
        : await this.auth.login(email, password);

      this.busy = false;
      if (res.ok && res.profile) {
        this.progression.applyCloudSnapshot(res.profile, res.claimedBounties);
        this.statusMsg = res.message ?? 'Connected!';
        this.onProfileUpdated();
      } else {
        this.statusMsg = res.message ?? 'Authentication failed.';
      }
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
