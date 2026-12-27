import type { HudSnapshot } from '../core/EventBus';
import { GIFTS, giftMatchesRequest, type GiftKind } from '../data/gifts';
import { icon, panelFiligreeCorners, type IconName } from './icons';

export interface HudActions {
  onPause: () => void;
  onResume: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onQuitToMenu: () => void;
  onSelectSlot: (idx: number) => void;
  onTriggerShield: () => void;
}

const GIFT_ICONS: Record<GiftKind, IconName> = {
  red_star: 'star',
  green_ribbon: 'ribbon',
  blue_snowflake: 'snowflake',
  golden_parol: 'parol'
};

export class GameHUD {
  readonly element: HTMLDivElement;
  private readonly scoreEl: HTMLElement;
  private readonly comboEl: HTMLElement;
  private readonly goalEl: HTMLElement;
  private readonly timerWrapEl: HTMLElement;
  private readonly timerEl: HTMLElement;
  private readonly heartsEl: HTMLElement;
  private readonly windEl: HTMLElement;
  private readonly krampusAlertEl: HTMLElement;
  private readonly krampusAlertTextEl: HTMLElement;
  private readonly lockPillEl: HTMLElement;
  private readonly giftRackEl: HTMLElement;
  private readonly boostFillEl: HTMLElement;
  private readonly shieldFillEl: HTMLElement;
  private readonly shieldLabelEl: HTMLElement;
  private readonly shieldCardEl: HTMLElement;
  private readonly toastFeedEl: HTMLElement;
  private readonly pauseOverlayEl: HTMLElement;
  private readonly fxBlizzardEl: HTMLElement;
  private readonly fxKrampusEl: HTMLElement;
  private readonly fxBoostEl: HTMLElement;
  private readonly fxSpeedlinesEl: HTMLElement;
  private readonly fxComboEl: HTMLElement;
  private readonly onboardingHintEl: HTMLElement;

  constructor(private readonly actions: HudActions) {
    this.element = document.createElement('div');
    this.element.className = 'ui-layer';
    this.element.style.display = 'none';

    this.element.innerHTML = `
      <div class="fx-vignette blizzard" id="fx-blizzard"></div>
      <div class="fx-vignette krampus" id="fx-krampus"></div>
      <div class="fx-vignette boost" id="fx-boost"></div>
      <div class="fx-speedlines" id="fx-speedlines"></div>
      <div class="fx-vignette aurora-combo" id="fx-combo"></div>

      <div class="hud-top">
        <div class="hud-telemetry-card velvet-bar">
          <div class="hud-score-block">
            <span class="hud-score-label">Score</span>
            <span class="hud-score" id="hud-score">0</span>
            <span class="combo-badge" id="hud-combo" style="display:none;">1.5x</span>
          </div>
          <span class="strip-sep" aria-hidden="true"></span>
          <span class="hud-metric-inline" title="Deliveries">
            ${icon('gift', 16)}
            <span id="hud-goal">0 / 6</span>
          </span>
          <span class="strip-sep" aria-hidden="true"></span>
          <span class="hud-metric-inline" id="hud-timer-wrap" title="Time">
            ${icon('clock', 15)}
            <span id="hud-timer">90s</span>
          </span>
        </div>

        <div class="hud-telemetry-card velvet-bar">
          <span class="hud-metric-inline" title="Wind & Weather">
            ${icon('wind', 15)}
            <span id="hud-wind">Calm</span>
          </span>
          <span class="strip-sep" aria-hidden="true"></span>
          <div class="hud-hearts-row" id="hud-hearts" aria-label="Sleigh Integrity"></div>
          <span class="strip-sep" aria-hidden="true"></span>
          <button class="util-btn" id="hud-pause-btn" aria-label="Pause Flight">
            ${icon('pause', 14)}
            <span class="util-label">Pause</span>
          </button>
        </div>
      </div>

      <div class="krampus-alert-bar" id="hud-krampus-alert" role="alert">
        ${icon('krampus', 18)}
        <span id="hud-krampus-text">KRAMPUS HUNTING — FIRE SNOW SHIELD [E] TO BANISH</span>
      </div>

      <div class="toast-feed" id="hud-toasts" aria-live="polite"></div>

      <div class="target-lock-pill" id="hud-target-lock"></div>

      <div class="controls-hint" id="hud-controls-hint">
        WASD / Arrows: Fly · Space / Click: Drop · Shift: Boost · E / Right-Click: Snow Shield
      </div>

      <div class="hud-bottom">
        <div class="gift-rack velvet-bar" id="hud-gift-rack" role="group" aria-label="Sleigh Gift Cargo"></div>
        <div class="ability-bar">
          <div class="ability-pill velvet-bar">
            <div class="ability-head">
              <span class="ability-title">${icon('flame', 14)} BOOST</span>
              <span class="keycap-badge">SHIFT</span>
            </div>
            <div class="ability-meter">
              <div class="ability-meter-fill" id="hud-boost-fill" style="width:100%"></div>
            </div>
          </div>
          <button class="ability-pill velvet-bar" id="hud-shield-btn" type="button" aria-label="Trigger Snow Shield Pulse">
            <div class="ability-head">
              <span class="ability-title" id="hud-shield-label">${icon('shield', 14)} READY</span>
              <span class="keycap-badge">E</span>
            </div>
            <div class="ability-meter">
              <div class="ability-meter-fill shield" id="hud-shield-fill" style="width:100%"></div>
            </div>
          </button>
        </div>
      </div>

      <div class="screen-overlay" id="hud-pause-overlay" style="display:none;z-index:40;">
        <div class="panel-shell folio-panel" style="max-width:380px;text-align:center;">
          ${panelFiligreeCorners()}
          <div style="display:flex;flex-direction:column;align-items:center;gap:4px;">
            <div class="panel-eyebrow">Sleigh Autopilot Engaged</div>
            <h2 class="panel-title">${icon('pause', 20)} Flight Paused</h2>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px;margin-top:4px;">
            <button class="btn btn-crimson" data-pause="resume">${icon('play', 15)} Resume Delivery</button>
            <button class="btn btn-aurora" data-pause="settings">${icon('settings', 15)} Game Settings</button>
            <button class="btn btn-brass" data-pause="restart">${icon('restart', 15)} Restart Mission</button>
            <button class="btn btn-ghost" data-pause="menu">${icon('home', 15)} Return to Main Menu</button>
          </div>
        </div>
      </div>
    `;

    this.scoreEl = this.element.querySelector('#hud-score')!;
    this.comboEl = this.element.querySelector('#hud-combo')!;
    this.goalEl = this.element.querySelector('#hud-goal')!;
    this.timerWrapEl = this.element.querySelector('#hud-timer-wrap')!;
    this.timerEl = this.element.querySelector('#hud-timer')!;
    this.heartsEl = this.element.querySelector('#hud-hearts')!;
    this.windEl = this.element.querySelector('#hud-wind')!;
    this.krampusAlertEl = this.element.querySelector('#hud-krampus-alert')!;
    this.krampusAlertTextEl = this.element.querySelector('#hud-krampus-text')!;
    this.lockPillEl = this.element.querySelector('#hud-target-lock')!;
    this.giftRackEl = this.element.querySelector('#hud-gift-rack')!;
    this.boostFillEl = this.element.querySelector('#hud-boost-fill')!;
    this.shieldFillEl = this.element.querySelector('#hud-shield-fill')!;
    this.shieldLabelEl = this.element.querySelector('#hud-shield-label')!;
    this.shieldCardEl = this.element.querySelector('#hud-shield-btn')!;
    this.toastFeedEl = this.element.querySelector('#hud-toasts')!;
    this.pauseOverlayEl = this.element.querySelector('#hud-pause-overlay')!;
    this.fxBlizzardEl = this.element.querySelector('#fx-blizzard')!;
    this.fxKrampusEl = this.element.querySelector('#fx-krampus')!;
    this.fxBoostEl = this.element.querySelector('#fx-boost')!;
    this.fxSpeedlinesEl = this.element.querySelector('#fx-speedlines')!;
    this.fxComboEl = this.element.querySelector('#fx-combo')!;
    this.onboardingHintEl = this.element.querySelector('#hud-controls-hint')!;

    this.element.querySelector('#hud-pause-btn')?.addEventListener('click', () => this.actions.onPause());
    this.shieldCardEl.addEventListener('click', () => this.actions.onTriggerShield());
    this.element.querySelector('[data-pause="resume"]')?.addEventListener('click', () => this.actions.onResume());
    this.element.querySelector('[data-pause="settings"]')?.addEventListener('click', () => this.actions.onOpenSettings());
    this.element.querySelector('[data-pause="restart"]')?.addEventListener('click', () => this.actions.onRestart());
    this.element.querySelector('[data-pause="menu"]')?.addEventListener('click', () => this.actions.onQuitToMenu());
  }

  setShowControlsHint(show: boolean): void {
    this.onboardingHintEl.style.display = show ? '' : 'none';
  }

  setVisible(visible: boolean): void {
    this.element.style.display = visible ? 'block' : 'none';
    if (!visible) {
      this.setPaused(false);
      this.toastFeedEl.innerHTML = '';
      this.fxBlizzardEl.classList.remove('active');
      this.fxKrampusEl.classList.remove('active');
      this.fxBoostEl.classList.remove('active');
      this.fxSpeedlinesEl.classList.remove('active');
      this.fxComboEl.classList.remove('active');
      this.lockPillEl.classList.remove('visible');
    }
  }

  setPaused(paused: boolean): void {
    this.pauseOverlayEl.style.display = paused ? 'flex' : 'none';
  }

  showToast(text: string, subtext: string | undefined, tone: 'gold' | 'ice' | 'crimson' | 'emerald'): void {
    const item = document.createElement('div');
    item.className = `toast-item ${tone}`;
    item.innerHTML = `<div>${text}</div>${subtext ? `<div class="toast-sub">${subtext}</div>` : ''}`;
    this.toastFeedEl.appendChild(item);
    while (this.toastFeedEl.children.length > 3) {
      this.toastFeedEl.firstElementChild?.remove();
    }
    window.setTimeout(() => {
      item.remove();
    }, 1850);
  }

  update(snap: HudSnapshot): void {
    this.scoreEl.textContent = snap.score.toLocaleString();

    if (snap.comboMult > 1) {
      this.comboEl.style.display = 'inline-block';
      this.comboEl.textContent = `${snap.combo}x · ${snap.comboMult}x`;
    } else {
      this.comboEl.style.display = 'none';
    }

    this.goalEl.textContent = snap.isEndless
      ? `${snap.deliveries}`
      : `${snap.deliveries} / ${snap.targetDeliveries}`;

    const secs = snap.isEndless ? Math.floor(snap.elapsedSec) : Math.ceil(snap.timeRemainingSec);
    this.timerEl.textContent = `${secs}s`;
    this.timerWrapEl.classList.toggle('urgent', !snap.isEndless && secs <= 15);

    const heartsMarkup: string[] = [];
    for (let i = 0; i < snap.maxHearts; i++) {
      heartsMarkup.push(
        i < snap.hearts
          ? `<span class="heart-full">${icon('heart', 16)}</span>`
          : `<span class="heart-lost">${icon('heartEmpty', 16)}</span>`
      );
    }
    this.heartsEl.innerHTML = heartsMarkup.join('');

    const windAbs = Math.abs(snap.windX);
    if (windAbs < 1.2) {
      this.windEl.textContent = snap.weatherLabel;
    } else {
      const arrow = snap.windX > 0 ? '→' : '←';
      this.windEl.textContent = `${arrow} ${windAbs.toFixed(0)} ${snap.weatherLabel}`;
    }

    // Atmospheric screen vignettes
    this.fxBlizzardEl.classList.toggle('active', snap.weatherLabel === 'Blizzard');
    this.fxKrampusEl.classList.toggle('active', snap.krampusThreatRatio > 0.2);
    this.fxBoostEl.classList.toggle('active', snap.boostActive);
    this.fxSpeedlinesEl.classList.toggle('active', snap.boostActive);
    this.fxComboEl.classList.toggle('active', snap.comboMult >= 3.0);

    this.onboardingHintEl.textContent =
      snap.deliveries === 0
        ? 'Align the golden Drop Halo over a chimney beacon, then press SPACE or CLICK to drop!'
        : 'WASD / Arrows: Fly · Space / Click: Drop Gift · Shift: Boost · E / Right-Click: Snow Shield';

    // Chimney Lock-On Reticle Banner
    if (snap.lockedTargetKind) {
      const targetDef = GIFTS[snap.lockedTargetKind];
      const activeGift = snap.inventory[snap.selectedSlot];
      const isMatch = Boolean(activeGift && giftMatchesRequest(activeGift, snap.lockedTargetKind));
      this.lockPillEl.className = `target-lock-pill visible ${isMatch ? 'match' : 'mismatch'}`;
      if (snap.lockedTargetIsParol && isMatch) {
        this.lockPillEl.innerHTML = `${icon('parol', 16)} NOCHE BUENA PAROL 2X — DROP NOW`;
      } else if (isMatch) {
        this.lockPillEl.innerHTML = `${icon('target', 16)} LOCKED: ${targetDef.name.toUpperCase()} — DROP NOW`;
      } else {
        this.lockPillEl.innerHTML = `${icon(GIFT_ICONS[snap.lockedTargetKind], 15)} Needs ${targetDef.name} — Fly through a Gift Gate`;
      }
    } else {
      this.lockPillEl.className = 'target-lock-pill';
    }

    // Krampus Threat Banner
    if (snap.krampusState === 'foreshadow' || snap.krampusState === 'warning' || snap.krampusState === 'chasing') {
      this.krampusAlertEl.classList.add('visible');
      this.krampusAlertTextEl.textContent = snap.canBanishKrampus
        ? 'KRAMPUS IN RANGE — FIRE SNOW SHIELD [E] TO BANISH (+1,500)'
        : 'KRAMPUS STALKING — DODGE SHADOW ORBS & CHARGE SHIELD';
    } else {
      this.krampusAlertEl.classList.remove('visible');
    }

    this.boostFillEl.style.width = `${Math.round(snap.boostCharge * 100)}%`;
    const shieldReadyRatio = 1 - snap.shieldCooldownRatio;
    const shieldReady = snap.shieldCooldownRatio <= 0.01;
    this.shieldFillEl.style.width = `${Math.round(shieldReadyRatio * 100)}%`;
    this.shieldCardEl.classList.toggle('ready', shieldReady || snap.shieldActive);
    this.shieldLabelEl.innerHTML = snap.shieldActive
      ? `${icon('shield', 14)} ACTIVE`
      : shieldReady
        ? `${icon('shield', 14)} READY`
        : `${icon('shield', 14)} CHARGING`;

    if (snap.inventory.length === 0) {
      this.giftRackEl.innerHTML = `<div style="padding:6px 14px;font-size:0.8rem;color:#ffb3c1;font-weight:700;">Cargo Empty — Fly through a Gift Gate</div>`;
    } else {
      this.giftRackEl.innerHTML = snap.inventory
        .map((kind, idx) => {
          const def = GIFTS[kind];
          const isSel = idx === snap.selectedSlot;
          return `
            <button
              class="gift-slot ${isSel ? 'selected' : ''}"
              data-slot="${idx}"
              style="background:linear-gradient(155deg,${def.hex}dd,${def.hex}66);"
              title="${def.name}"
              aria-label="Select ${def.name} in slot ${idx + 1}"
            >
              <span class="gift-slot-num">${idx + 1}</span>
              ${icon(GIFT_ICONS[kind], 19)}
              <span class="gift-slot-label">${def.shortLabel}</span>
            </button>
          `;
        })
        .join('');

      this.giftRackEl.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.actions.onSelectSlot(Number(btn.dataset.slot));
        });
      });
    }
  }
}
