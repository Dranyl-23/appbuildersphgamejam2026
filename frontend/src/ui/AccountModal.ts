import type { ProgressionStore } from '../progression/ProgressionStore';
import type { CloudAuthService } from '../services/CloudAuthService';
import { icon, panelFiligreeCorners } from './icons';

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
          <div class="panel-shell folio-panel" style="max-width:460px;">
            ${panelFiligreeCorners()}
            <div class="panel-header">
              <div>
                <div class="panel-eyebrow">Laravel Sanctum Ledger</div>
                <h2 class="panel-title">${icon('cloudCheck', 21)} Cloud Save Active</h2>
              </div>
              <button class="btn btn-ghost btn-icon-only" data-act="close" aria-label="Close Cloud Save">${icon('close', 16)}</button>
            </div>

            <div class="status-banner aurora">
              Signed in as <strong style="color:var(--brass-bright);">${escapeHtml(p.callsign)}</strong>.<br/>
              Runs, Skill Tree ornaments, Sleighs, and Bounties sync automatically to the verified coin ledger.
            </div>

            <div class="results-stats">
              <div class="result-metric"><div class="label">Santa Level</div><div class="val">Lv.${p.level}</div></div>
              <div class="result-metric"><div class="label">Workshop Coins</div><div class="val">${icon('coin', 16)} ${p.coins}</div></div>
              <div class="result-metric"><div class="label">Stars Earned</div><div class="val">${icon('star', 16)} ${this.progression.getTotalStars()}/9</div></div>
              <div class="result-metric"><div class="label">Ornaments Lit</div><div class="val">${icon('tree', 16)} ${p.unlockedSkills.length}/8</div></div>
            </div>

            ${this.statusMsg ? `<div style="font-size:0.82rem;color:var(--aurora-bright);">${escapeHtml(this.statusMsg)}</div>` : ''}

            <div style="display:flex;gap:10px;">
              <button class="btn btn-aurora" style="flex:1;" data-act="sync" ${this.busy ? 'disabled' : ''}>${icon('sync', 15)} Refresh Save</button>
              <button class="btn btn-ghost" data-act="logout" ${this.busy ? 'disabled' : ''}>Sign Out</button>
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
        <div class="panel-shell folio-panel" style="max-width:460px;">
          ${panelFiligreeCorners()}
          <div class="panel-header">
            <div>
              <div class="panel-eyebrow">Cross-Device Sync</div>
              <h2 class="panel-title">${icon('cloud', 21)} Optional Cloud Save</h2>
            </div>
            <button class="btn btn-ghost btn-icon-only" data-act="close" aria-label="Close Cloud Save">${icon('close', 16)}</button>
          </div>

          <div style="font-size:0.83rem;color:var(--text-frost);line-height:1.5;">
            Guests play everything <strong>100% free</strong> without an account. Link a free Laravel Cloud Account anytime to keep Stars, Coins, Ornaments, and Sleighs across devices.
          </div>

          ${
            !remoteReady
              ? `<div class="status-banner brass">
                  Offline Guest Mode — set <code>VITE_API_BASE_URL</code> to connect your Laravel PHP server.
                </div>`
              : ''
          }

          <div class="tab-switcher" role="tablist">
            <button type="button" role="tab" aria-selected="${isReg}" class="tab-btn ${isReg ? 'active' : ''}" data-tab="register">Create &amp; Migrate Guest</button>
            <button type="button" role="tab" aria-selected="${!isReg}" class="tab-btn ${!isReg ? 'active' : ''}" data-tab="login">Sign In</button>
          </div>

          <form id="acct-form" style="display:flex;flex-direction:column;gap:11px;">
            ${
              isReg
                ? `<div class="field-group">
                    <label class="field-label" for="acct-callsign">Santa Callsign</label>
                    <input class="input-field" id="acct-callsign" type="text" maxlength="20" required value="${escapeHtml(p.callsign)}" placeholder="2–20 characters" />
                  </div>`
                : ''
            }
            <div class="field-group">
              <label class="field-label" for="acct-email">Email Address</label>
              <input class="input-field" id="acct-email" type="email" required placeholder="santa@northpole.ph" />
            </div>
            <div class="field-group">
              <label class="field-label" for="acct-password">Password</label>
              <input class="input-field" id="acct-password" type="password" minlength="8" required placeholder="Minimum 8 characters" />
            </div>
            ${
              this.statusMsg
                ? `<div class="status-banner error">${escapeHtml(this.statusMsg)}</div>`
                : ''
            }
            <button class="btn btn-crimson" type="submit" ${this.busy || !remoteReady ? 'disabled' : ''}>
              ${this.busy ? 'Connecting...' : isReg ? `${icon('sparkle', 15)} Link Guest Progress & Create Account` : `${icon('key', 15)} Sign In & Load Save`}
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
