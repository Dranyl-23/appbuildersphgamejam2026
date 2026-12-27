import { computeLevelFromXp, type ProgressionStore } from '../progression/ProgressionStore';
import type { CloudAuthService } from '../services/CloudAuthService';
import { icon, panelFiligreeCorners } from './icons';

/**
 * Optional Laravel Sanctum Cloud Account, Sign In, and Guest-Migration Modal.
 * Preserves form inputs across validation errors, supports password visibility toggling,
 * confirms passwords on registration, surfaces per-field Laravel 422 errors, and closes on backdrop/Esc.
 */
export class AccountModalUI {
  readonly element: HTMLDivElement;
  private mode: 'register' | 'login' = 'register';
  private statusMsg = '';
  private statusTone: 'error' | 'aurora' = 'error';
  private fieldErrors: Record<string, string> = {};
  private busy = false;
  private showPassword = false;

  // Preserved draft inputs so errors or password toggles never wipe user typing
  private draftCallsign = '';
  private draftEmail = '';
  private draftPassword = '';
  private draftConfirm = '';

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

  get isOpen(): boolean {
    return this.element.style.display !== 'none';
  }

  open(initialMode: 'register' | 'login' = 'register'): void {
    this.mode = initialMode;
    this.statusMsg = '';
    this.fieldErrors = {};
    this.showPassword = false;
    this.draftCallsign = this.progression.profile.callsign;
    this.draftPassword = '';
    this.draftConfirm = '';
    this.element.style.display = 'block';
    this.render();
    // Focus the first relevant input for immediate keyboard entry
    const targetId = this.auth.isAuthenticated ? null : this.mode === 'register' ? '#acct-email' : '#acct-email';
    if (targetId) {
      this.element.querySelector<HTMLInputElement>(targetId)?.focus();
    }
  }

  close(): void {
    this.element.style.display = 'none';
  }

  private captureDraftFromDom(): void {
    const c = this.element.querySelector<HTMLInputElement>('#acct-callsign');
    const e = this.element.querySelector<HTMLInputElement>('#acct-email');
    const pw = this.element.querySelector<HTMLInputElement>('#acct-password');
    const cf = this.element.querySelector<HTMLInputElement>('#acct-confirm');
    if (c) this.draftCallsign = c.value;
    if (e) this.draftEmail = e.value;
    if (pw) this.draftPassword = pw.value;
    if (cf) this.draftConfirm = cf.value;
  }

  private render(): void {
    const p = this.progression.profile;
    const lv = computeLevelFromXp(p.xp);
    const totalStars = this.progression.getTotalStars();
    const loggedIn = this.auth.isAuthenticated;

    if (loggedIn) {
      this.element.innerHTML = `
        <div class="screen-overlay" data-backdrop="true">
          <div class="panel-shell folio-panel" style="max-width:470px;" role="dialog" aria-modal="true" aria-labelledby="acct-dialog-title">
            ${panelFiligreeCorners()}
            <div class="panel-header">
              <div>
                <div class="panel-eyebrow">Laravel Sanctum Cloud Ledger</div>
                <h2 class="panel-title" id="acct-dialog-title">${icon('cloudCheck', 21)} Account Synced</h2>
              </div>
              <button class="btn btn-ghost btn-icon-only" data-act="close" aria-label="Close Account Dialog">${icon('close', 16)}</button>
            </div>

            <div class="status-banner aurora">
              Signed in as <strong style="color:var(--brass-bright);">${escapeHtml(p.callsign)}</strong>.<br/>
              Runs, Christmas Skill Tree ornaments, Sleighs, and Bounties sync automatically to your verified cloud ledger.
            </div>

            <div class="results-stats">
              <div class="result-metric"><div class="label">Santa Level</div><div class="val">Lv.${lv.level}</div></div>
              <div class="result-metric"><div class="label">Workshop Coins</div><div class="val">${icon('coin', 16)} ${p.coins}</div></div>
              <div class="result-metric"><div class="label">Stars Earned</div><div class="val">${icon('star', 16)} ${totalStars}/9</div></div>
              <div class="result-metric"><div class="label">Ornaments Lit</div><div class="val">${icon('tree', 16)} ${p.unlockedSkills.length}/8</div></div>
            </div>

            ${
              this.statusMsg
                ? `<div class="status-banner ${this.statusTone === 'aurora' ? 'aurora' : 'error'}" role="status">${escapeHtml(this.statusMsg)}</div>`
                : ''
            }

            <div style="display:flex;gap:10px;">
              <button class="btn btn-aurora" style="flex:1;" data-act="sync" ${this.busy ? 'disabled' : ''}>
                ${icon('sync', 15)} ${this.busy ? 'Syncing...' : 'Refresh Cloud Save'}
              </button>
              <button class="btn btn-ghost" data-act="logout" ${this.busy ? 'disabled' : ''}>
                ${icon('logout', 15)} Sign Out
              </button>
            </div>
          </div>
        </div>
      `;

      this.bindBackdropClose();
      this.element.querySelector('[data-act="close"]')?.addEventListener('click', () => this.close());
      this.element.querySelector('[data-act="sync"]')?.addEventListener('click', async () => {
        this.busy = true;
        this.statusMsg = '';
        this.render();
        const res = await this.auth.fetchMe();
        this.busy = false;
        if (res.ok && res.profile) {
          this.progression.applyCloudSnapshot(res.profile, res.claimedBounties);
          this.statusTone = 'aurora';
          this.statusMsg = 'Cloud profile synchronized!';
          this.onProfileUpdated();
        } else {
          this.statusTone = 'error';
          this.statusMsg = res.message ?? 'Could not refresh cloud save right now.';
        }
        this.render();
      });
      this.element.querySelector('[data-act="logout"]')?.addEventListener('click', async () => {
        this.busy = true;
        this.render();
        await this.auth.logout();
        this.busy = false;
        this.statusTone = 'aurora';
        this.statusMsg = 'Signed out cleanly — continuing in Guest Mode.';
        this.draftEmail = '';
        this.draftPassword = '';
        this.draftConfirm = '';
        this.onProfileUpdated();
        this.render();
      });
      return;
    }

    const isReg = this.mode === 'register';
    const remoteReady = this.auth.isRemoteConfigured;
    const pwType = this.showPassword ? 'text' : 'password';

    const renderFieldErr = (key: string) =>
      this.fieldErrors[key]
        ? `<span class="field-error" role="alert">${escapeHtml(this.fieldErrors[key])}</span>`
        : '';

    this.element.innerHTML = `
      <div class="screen-overlay" data-backdrop="true">
        <div class="panel-shell folio-panel" style="max-width:476px;" role="dialog" aria-modal="true" aria-labelledby="acct-dialog-title">
          ${panelFiligreeCorners()}
          <div class="panel-header">
            <div>
              <div class="panel-eyebrow">Optional Cross-Device Cloud Save</div>
              <h2 class="panel-title" id="acct-dialog-title">${icon('user', 21)} ${isReg ? 'Create Pilot Account' : 'Pilot Sign In'}</h2>
            </div>
            <button class="btn btn-ghost btn-icon-only" data-act="close" aria-label="Close Account Dialog">${icon('close', 16)}</button>
          </div>

          <div class="tab-switcher" role="tablist">
            <button type="button" role="tab" aria-selected="${isReg}" class="tab-btn ${isReg ? 'active' : ''}" data-tab="register">
              Register &amp; Save Guest
            </button>
            <button type="button" role="tab" aria-selected="${!isReg}" class="tab-btn ${!isReg ? 'active' : ''}" data-tab="login">
              Sign In
            </button>
          </div>

          ${
            isReg
              ? `<div class="migration-preview-bar">
                  <div class="migration-preview-title">${icon('cloud', 14)} Guest Progress Ready to Migrate</div>
                  <div class="migration-preview-chips">
                    <span>Lv.${lv.level}</span>
                    <span>${icon('coin', 12)} ${p.coins} Coins</span>
                    <span>${icon('star', 12)} ${totalStars}/9 Stars</span>
                    <span>${icon('tree', 12)} ${p.unlockedSkills.length}/8 Ornaments</span>
                  </div>
                </div>`
              : `<div style="font-size:0.82rem;color:var(--text-frost);line-height:1.48;">
                  Sign in with your existing Laravel Cloud Account to restore your Stars, Coins, Ornaments, and Sleighs on this device.
                </div>`
          }

          ${
            !remoteReady
              ? `<div class="status-banner brass">
                  Offline Guest Mode — configure <code>VITE_API_BASE_URL</code> to enable Laravel Cloud Accounts.
                </div>`
              : ''
          }

          <form id="acct-form" novalidate style="display:flex;flex-direction:column;gap:11px;">
            ${
              isReg
                ? `<div class="field-group">
                    <label class="field-label" for="acct-callsign">Santa Callsign</label>
                    <input
                      class="input-field ${this.fieldErrors.callsign ? 'invalid' : ''}"
                      id="acct-callsign"
                      type="text"
                      maxlength="20"
                      autocomplete="nickname"
                      aria-invalid="${Boolean(this.fieldErrors.callsign)}"
                      value="${escapeHtml(this.draftCallsign || p.callsign)}"
                      placeholder="e.g. SantaPH (2–20 chars)"
                    />
                    ${renderFieldErr('callsign')}
                  </div>`
                : ''
            }

            <div class="field-group">
              <label class="field-label" for="acct-email">Email Address</label>
              <input
                class="input-field ${this.fieldErrors.email ? 'invalid' : ''}"
                id="acct-email"
                type="email"
                autocomplete="email"
                aria-invalid="${Boolean(this.fieldErrors.email)}"
                value="${escapeHtml(this.draftEmail)}"
                placeholder="santa@northpole.ph"
              />
              ${renderFieldErr('email')}
            </div>

            <div class="field-group">
              <label class="field-label" for="acct-password">Password</label>
              <div class="password-input-wrap">
                <input
                  class="input-field ${this.fieldErrors.password ? 'invalid' : ''}"
                  id="acct-password"
                  type="${pwType}"
                  autocomplete="${isReg ? 'new-password' : 'current-password'}"
                  aria-invalid="${Boolean(this.fieldErrors.password)}"
                  value="${escapeHtml(this.draftPassword)}"
                  placeholder="${isReg ? 'At least 8 characters' : 'Enter your password'}"
                />
                <button
                  type="button"
                  class="password-toggle-btn"
                  data-act="toggle-pw"
                  aria-label="${this.showPassword ? 'Hide password' : 'Show password'}"
                >
                  ${icon(this.showPassword ? 'eyeOff' : 'eye', 16)}
                </button>
              </div>
              ${renderFieldErr('password')}
            </div>

            ${
              isReg
                ? `<div class="field-group">
                    <label class="field-label" for="acct-confirm">Confirm Password</label>
                    <input
                      class="input-field ${this.fieldErrors.confirm ? 'invalid' : ''}"
                      id="acct-confirm"
                      type="${pwType}"
                      autocomplete="new-password"
                      aria-invalid="${Boolean(this.fieldErrors.confirm)}"
                      value="${escapeHtml(this.draftConfirm)}"
                      placeholder="Re-enter your password"
                    />
                    ${renderFieldErr('confirm')}
                  </div>`
                : ''
            }

            ${
              this.statusMsg
                ? `<div class="status-banner ${this.statusTone === 'aurora' ? 'aurora' : 'error'}" role="alert">${escapeHtml(this.statusMsg)}</div>`
                : ''
            }

            <button class="btn btn-crimson" type="submit" ${this.busy || !remoteReady ? 'disabled' : ''}>
              ${
                this.busy
                  ? 'Connecting...'
                  : isReg
                    ? `${icon('sparkle', 15)} Create Account & Migrate Progress`
                    : `${icon('key', 15)} Sign In & Load Cloud Save`
              }
            </button>

            <div style="font-size:0.74rem;color:var(--text-muted);text-align:center;">
              100% optional &amp; free — guests can always play every level without signing up.
            </div>
          </form>
        </div>
      </div>
    `;

    this.bindBackdropClose();
    this.element.querySelector('[data-act="close"]')?.addEventListener('click', () => this.close());
    this.element.querySelector('[data-act="toggle-pw"]')?.addEventListener('click', () => {
      this.captureDraftFromDom();
      this.showPassword = !this.showPassword;
      this.render();
    });
    this.element.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        this.captureDraftFromDom();
        this.mode = b.dataset.tab as 'register' | 'login';
        this.statusMsg = '';
        this.fieldErrors = {};
        this.render();
      });
    });

    this.element.querySelector('#acct-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (this.busy) return;
      this.captureDraftFromDom();
      this.fieldErrors = {};
      this.statusMsg = '';

      const email = this.draftEmail.trim();
      const password = this.draftPassword;
      const callsign = (this.draftCallsign || p.callsign).trim();

      // Immediate client-side validation with clear inline field errors
      if (isReg) {
        if (callsign.length < 2 || callsign.length > 20 || !/^[A-Za-z0-9 _-]+$/.test(callsign)) {
          this.fieldErrors.callsign = 'Use 2–20 letters, numbers, spaces, hyphens, or underscores.';
        }
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        this.fieldErrors.email = 'Please enter a valid email address.';
      }
      if (password.length < 8) {
        this.fieldErrors.password = 'Password must be at least 8 characters.';
      }
      if (isReg && password !== this.draftConfirm) {
        this.fieldErrors.confirm = 'Passwords do not match.';
      }

      if (Object.keys(this.fieldErrors).length > 0) {
        this.render();
        return;
      }

      this.busy = true;
      this.render();

      const res = isReg
        ? await this.auth.register({ callsign, email, password, guestProfile: this.progression.profile })
        : await this.auth.login(email, password);

      this.busy = false;
      if (res.ok && res.profile) {
        this.progression.applyCloudSnapshot(res.profile, res.claimedBounties);
        this.statusTone = 'aurora';
        this.statusMsg = res.message ?? 'Connected!';
        this.fieldErrors = {};
        this.draftPassword = '';
        this.draftConfirm = '';
        this.onProfileUpdated();
      } else {
        this.statusTone = 'error';
        this.fieldErrors = res.fieldErrors ?? {};
        // Avoid duplicating identical message when already shown inline on a single field
        const singleFieldVal = Object.values(this.fieldErrors)[0];
        this.statusMsg = res.message && res.message !== singleFieldVal ? res.message : '';
        if (!this.statusMsg && Object.keys(this.fieldErrors).length === 0) {
          this.statusMsg = 'Authentication failed. Please check your details.';
        }
      }
      this.render();
    });
  }

  private bindBackdropClose(): void {
    const overlay = this.element.querySelector<HTMLElement>('[data-backdrop="true"]');
    overlay?.addEventListener('click', (e) => {
      if (e.target === overlay) this.close();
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
