import type { QualityLevel } from '../core/GameState';
import type { ProgressionStore } from '../progression/ProgressionStore';
import { icon, panelFiligreeCorners } from './icons';

export interface SettingsCallbacks {
  onMutedChange: (muted: boolean) => void;
  onMusicVolumeChange: (vol: number) => void;
  onSfxVolumeChange: (vol: number, preview?: boolean) => void;
  onQualityChange: (quality: QualityLevel) => void;
  onReducedShakeChange: (reduced: boolean) => void;
  onShowControlsHintChange: (show: boolean) => void;
  onCallsignSaved: () => void;
  onResetLocalProgress: () => void;
}

/**
 * Full Nocturne Brass & Winter Velvet Game Settings Folio.
 * Accessible from both the Main Menu and mid-flight Pause overlay with instant live updates.
 */
export class SettingsModalUI {
  readonly element: HTMLDivElement;
  private confirmReset = false;
  private feedbackMsg = '';

  constructor(
    private readonly progression: ProgressionStore,
    private readonly callbacks: SettingsCallbacks
  ) {
    this.element = document.createElement('div');
    this.element.className = 'ui-layer';
    this.element.style.display = 'none';
    this.element.style.zIndex = '55';
  }

  get isOpen(): boolean {
    return this.element.style.display !== 'none';
  }

  open(): void {
    this.confirmReset = false;
    this.feedbackMsg = '';
    this.element.style.display = 'block';
    this.render();
  }

  close(): void {
    this.confirmReset = false;
    this.element.style.display = 'none';
  }

  private render(): void {
    const p = this.progression.profile;
    const sensPct = Math.round(p.steerSensitivity * 100);

    this.element.innerHTML = `
      <div class="screen-overlay" data-backdrop="true">
        <div class="panel-shell folio-panel settings-shell" role="dialog" aria-modal="true" aria-labelledby="settings-title">
          ${panelFiligreeCorners()}
          <div class="panel-header" style="padding-bottom:10px;">
            <div>
              <div class="panel-eyebrow">Sleigh &amp; Flight Preferences</div>
              <h2 class="panel-title" id="settings-title">${icon('settings', 21)} Game Settings</h2>
              <div class="panel-subtitle">Changes apply immediately and save automatically to your device.</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" class="btn btn-brass btn-sm" data-act="close">${icon('check', 14)} Done</button>
              <button class="btn btn-ghost btn-icon-only" data-act="close" aria-label="Close Game Settings">${icon('close', 16)}</button>
            </div>
          </div>

          <div class="settings-grid">
            <!-- LEFT COLUMN: AUDIO + GRAPHICS -->
            <div style="display:flex;flex-direction:column;gap:14px;">
              <section class="settings-card">
                <h3 class="settings-section-title">${icon(p.muted ? 'volumeOff' : 'volumeOn', 15)} Audio Mix</h3>

                <div class="setting-row">
                  <div>
                    <div class="setting-name">Master Audio</div>
                    <div class="setting-desc">Mute or unmute all music and holiday SFX</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked="${!p.muted}"
                    class="toggle-switch ${!p.muted ? 'on' : ''}"
                    data-toggle="mute"
                  >
                    <span class="toggle-knob"></span>
                  </button>
                </div>

                <div class="setting-slider-row">
                  <div class="setting-slider-head">
                    <label class="setting-name" for="set-music-vol">Music Volume</label>
                    <span class="setting-val" id="set-music-val">${p.musicVolume}%</span>
                  </div>
                  <input
                    id="set-music-vol"
                    class="brass-slider"
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value="${p.musicVolume}"
                    ${p.muted ? 'disabled' : ''}
                  />
                </div>

                <div class="setting-slider-row">
                  <div class="setting-slider-head">
                    <label class="setting-name" for="set-sfx-vol">Effects Volume</label>
                    <span class="setting-val" id="set-sfx-val">${p.sfxVolume}%</span>
                  </div>
                  <input
                    id="set-sfx-vol"
                    class="brass-slider"
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value="${p.sfxVolume}"
                    ${p.muted ? 'disabled' : ''}
                  />
                </div>
              </section>

              <section class="settings-card">
                <h3 class="settings-section-title">${icon('sparkle', 15)} Graphics &amp; Display</h3>

                <div>
                  <div class="setting-name" style="margin-bottom:7px;">3D Visual Quality</div>
                  <div class="lb-mode-tabs" role="radiogroup" aria-label="Graphics Quality">
                    <button type="button" class="tab-btn ${p.quality === 'low' ? 'active' : ''}" data-quality="low">Fast</button>
                    <button type="button" class="tab-btn ${p.quality === 'medium' ? 'active' : ''}" data-quality="medium">Balanced</button>
                    <button type="button" class="tab-btn ${p.quality === 'high' ? 'active' : ''}" data-quality="high">Ultra</button>
                  </div>
                </div>

                <div class="setting-row">
                  <div>
                    <div class="setting-name">Calm Camera</div>
                    <div class="setting-desc">Disable camera shake &amp; impact FOV punches</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked="${p.reducedShake}"
                    class="toggle-switch ${p.reducedShake ? 'on' : ''}"
                    data-toggle="shake"
                  >
                    <span class="toggle-knob"></span>
                  </button>
                </div>

                <div class="setting-row">
                  <div>
                    <div class="setting-name">Flight Controls Bar</div>
                    <div class="setting-desc">Show bottom control hints while flying</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked="${p.showControlsHint}"
                    class="toggle-switch ${p.showControlsHint ? 'on' : ''}"
                    data-toggle="hints"
                  >
                    <span class="toggle-knob"></span>
                  </button>
                </div>
              </section>
            </div>

            <!-- RIGHT COLUMN: CONTROLS + PILOT DATA -->
            <div style="display:flex;flex-direction:column;gap:14px;">
              <section class="settings-card">
                <h3 class="settings-section-title">${icon('sleigh', 15)} Flight Controls</h3>

                <div class="setting-row">
                  <div>
                    <div class="setting-name">Invert Vertical Pitch</div>
                    <div class="setting-desc">Swap W/Up &amp; S/Down climb and dive</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked="${p.invertY}"
                    class="toggle-switch ${p.invertY ? 'on' : ''}"
                    data-toggle="invertY"
                  >
                    <span class="toggle-knob"></span>
                  </button>
                </div>

                <div class="setting-slider-row">
                  <div class="setting-slider-head">
                    <label class="setting-name" for="set-steer-sens">Steering Sensitivity</label>
                    <span class="setting-val" id="set-sens-val">${sensPct}%</span>
                  </div>
                  <input
                    id="set-steer-sens"
                    class="brass-slider"
                    type="range"
                    min="70"
                    max="140"
                    step="5"
                    value="${sensPct}"
                  />
                </div>

                <div class="keybind-grid">
                  <div class="keybind-row"><span>360° Steer &amp; Altitude</span><span class="keycap-badge">WASD / Arrows</span></div>
                  <div class="keybind-row"><span>Star Blaster</span><span class="keycap-badge">Click / F</span></div>
                  <div class="keybind-row"><span>Drop Gift</span><span class="keycap-badge">Space</span></div>
                  <div class="keybind-row"><span>Barrel Roll</span><span class="keycap-badge">R-Click / Ctrl</span></div>
                  <div class="keybind-row"><span>Switch Gift / Draft</span><span class="keycap-badge">Q / Scroll / 1–3</span></div>
                  <div class="keybind-row"><span>Boost / Shield</span><span class="keycap-badge">Shift / E</span></div>
                </div>
              </section>

              <section class="settings-card">
                <h3 class="settings-section-title">${icon('user', 15)} Pilot Profile &amp; Save Data</h3>

                <div class="field-group">
                  <label class="field-label" for="set-callsign">Santa Callsign</label>
                  <div class="callsign-row">
                    <input
                      id="set-callsign"
                      class="input-field"
                      type="text"
                      maxlength="20"
                      value="${escapeHtml(p.callsign)}"
                      placeholder="SantaPH"
                    />
                    <button type="button" class="btn btn-brass btn-sm" data-act="save-callsign">Save</button>
                  </div>
                </div>

                ${
                  this.feedbackMsg
                    ? `<div style="font-size:0.78rem;color:var(--aurora-bright);font-weight:600;">${escapeHtml(this.feedbackMsg)}</div>`
                    : ''
                }

                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-top:6px;border-top:1px solid rgba(212,157,61,0.16);">
                  <span style="font-size:0.75rem;color:var(--text-muted);">
                    ${this.confirmReset ? 'Click again to erase local stars, coins & unlocks.' : 'Clear local device progress (keeps settings).'}
                  </span>
                  <button
                    type="button"
                    class="btn btn-sm ${this.confirmReset ? 'btn-crimson' : 'btn-ghost'}"
                    style="white-space:nowrap;flex-shrink:0;"
                    data-act="reset-save"
                  >
                    ${icon('trash', 14)} ${this.confirmReset ? 'Confirm Reset' : 'Reset Save'}
                  </button>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    `;

    const overlay = this.element.querySelector<HTMLElement>('[data-backdrop="true"]');
    overlay?.addEventListener('click', (e) => {
      if (e.target === overlay) this.close();
    });

    this.element.querySelectorAll('[data-act="close"]').forEach((btn) => {
      btn.addEventListener('click', () => this.close());
    });

    this.element.querySelector('[data-toggle="mute"]')?.addEventListener('click', () => {
      const next = !this.progression.profile.muted;
      this.progression.setMuted(next);
      this.callbacks.onMutedChange(next);
      this.render();
    });

    this.element.querySelector('[data-toggle="shake"]')?.addEventListener('click', () => {
      const next = !this.progression.profile.reducedShake;
      this.progression.setReducedShake(next);
      this.callbacks.onReducedShakeChange(next);
      this.render();
    });

    this.element.querySelector('[data-toggle="hints"]')?.addEventListener('click', () => {
      const next = !this.progression.profile.showControlsHint;
      this.progression.setShowControlsHint(next);
      this.callbacks.onShowControlsHintChange(next);
      this.render();
    });

    this.element.querySelector('[data-toggle="invertY"]')?.addEventListener('click', () => {
      const next = !this.progression.profile.invertY;
      this.progression.setInvertY(next);
      this.render();
    });

    const musicInput = this.element.querySelector<HTMLInputElement>('#set-music-vol');
    const musicVal = this.element.querySelector('#set-music-val');
    musicInput?.addEventListener('input', () => {
      const val = Number(musicInput.value);
      if (musicVal) musicVal.textContent = `${val}%`;
      this.progression.setMusicVolume(val);
      this.callbacks.onMusicVolumeChange(val);
    });

    const sfxInput = this.element.querySelector<HTMLInputElement>('#set-sfx-vol');
    const sfxVal = this.element.querySelector('#set-sfx-val');
    sfxInput?.addEventListener('input', () => {
      const val = Number(sfxInput.value);
      if (sfxVal) sfxVal.textContent = `${val}%`;
      this.progression.setSfxVolume(val);
      this.callbacks.onSfxVolumeChange(val, false);
    });
    sfxInput?.addEventListener('change', () => {
      this.callbacks.onSfxVolumeChange(Number(sfxInput.value), true);
    });

    const sensInput = this.element.querySelector<HTMLInputElement>('#set-steer-sens');
    const sensVal = this.element.querySelector('#set-sens-val');
    sensInput?.addEventListener('input', () => {
      const pct = Number(sensInput.value);
      if (sensVal) sensVal.textContent = `${pct}%`;
      this.progression.setSteerSensitivity(pct / 100);
    });

    this.element.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.dataset.quality as QualityLevel;
        this.progression.setQuality(q);
        this.callbacks.onQualityChange(q);
        this.render();
      });
    });

    this.element.querySelector('[data-act="save-callsign"]')?.addEventListener('click', () => {
      const input = this.element.querySelector<HTMLInputElement>('#set-callsign');
      if (!input) return;
      this.progression.setCallsign(input.value);
      this.feedbackMsg = `Callsign updated to ${this.progression.profile.callsign}!`;
      this.callbacks.onCallsignSaved();
      this.render();
    });

    this.element.querySelector('[data-act="reset-save"]')?.addEventListener('click', () => {
      if (!this.confirmReset) {
        this.confirmReset = true;
        this.render();
        return;
      }
      this.confirmReset = false;
      this.progression.resetLocalProgress();
      this.feedbackMsg = 'Local progress reset to fresh Santa profile.';
      this.callbacks.onResetLocalProgress();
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
