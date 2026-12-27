import type { HudSnapshot } from '../core/EventBus';
import { GIFTS } from '../data/gifts';

export interface HudActions {
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onQuitToMenu: () => void;
  onSelectSlot: (idx: number) => void;
  onTriggerShield: () => void;
}

export class GameHUD {
  readonly element: HTMLDivElement;
  private readonly scoreEl: HTMLElement;
  private readonly comboEl: HTMLElement;
  private readonly goalEl: HTMLElement;
  private readonly timerEl: HTMLElement;
  private readonly heartsEl: HTMLElement;
  private readonly windEl: HTMLElement;
  private readonly krampusAlertEl: HTMLElement;
  private readonly giftRackEl: HTMLElement;
  private readonly boostFillEl: HTMLElement;
  private readonly shieldFillEl: HTMLElement;
  private readonly shieldLabelEl: HTMLElement;
  private readonly toastFeedEl: HTMLElement;
  private readonly pauseOverlayEl: HTMLElement;

  constructor(private readonly actions: HudActions) {
    this.element = document.createElement('div');
    this.element.className = 'ui-layer';
    this.element.style.display = 'none';

    this.element.innerHTML = `
      <div class="hud-top">
        <div class="hud-cluster">
          <div class="hud-pill glass">
            <span class="hud-score" id="hud-score">0</span>
            <span class="combo-badge" id="hud-combo" style="display:none;">1.5x</span>
          </div>
          <div class="hud-pill glass" id="hud-goal">🎁 0 / 6</div>
          <div class="hud-pill glass" id="hud-timer">⏱ 90s</div>
        </div>

        <div class="hud-cluster">
          <div class="hud-pill glass" id="hud-wind">🍃 Calm</div>
          <div class="hud-pill glass" id="hud-hearts">❤️❤️❤️</div>
          <button class="btn btn-sm glass" id="hud-pause-btn">⏸ Pause</button>
        </div>
      </div>

      <div class="krampus-alert-bar" id="hud-krampus-alert">
        ⚠ KRAMPUS HUNTING — PRESS [E] SNOW SHIELD TO BANISH!
      </div>

      <div class="toast-feed" id="hud-toasts"></div>

      <div class="controls-hint">
        WASD / Arrows: Fly • Space / Click: Drop Gift • Shift: Boost • E / Right-Click: Snow Shield Pulse
      </div>

      <div class="hud-bottom">
        <div class="gift-rack glass" id="hud-gift-rack"></div>
        <div class="ability-bar">
          <div class="ability-pill glass">
            <div style="display:flex;justify-content:space-between;font-size:0.72rem;font-weight:800;">
              <span>🔥 BOOST</span><span style="color:#7ce8ff;">SHIFT</span>
            </div>
            <div class="ability-meter"><div class="ability-meter-fill" id="hud-boost-fill" style="width:100%"></div></div>
          </div>
          <div class="ability-pill glass" id="hud-shield-btn">
            <div style="display:flex;justify-content:space-between;font-size:0.72rem;font-weight:800;">
              <span id="hud-shield-label">🛡️ READY</span><span style="color:#ffe28a;">E</span>
            </div>
            <div class="ability-meter"><div class="ability-meter-fill" id="hud-shield-fill" style="width:100%;background:linear-gradient(90deg,#38c8ff,#ffbe3b);"></div></div>
          </div>
        </div>
      </div>

      <div class="screen-overlay" id="hud-pause-overlay" style="display:none;z-index:40;">
        <div class="panel-shell glass-gold" style="max-width:380px;text-align:center;">
          <h2 class="panel-title">⏸ Flight Paused</h2>
          <div style="display:flex;flex-direction:column;gap:10px;">
            <button class="btn btn-primary" data-pause="resume">▶ Resume Delivery</button>
            <button class="btn btn-gold" data-pause="restart">↻ Restart Mission</button>
            <button class="btn" data-pause="menu">🏠 Return to Main Menu</button>
          </div>
        </div>
      </div>
    `;

    this.scoreEl = this.element.querySelector('#hud-score')!;
    this.comboEl = this.element.querySelector('#hud-combo')!;
    this.goalEl = this.element.querySelector('#hud-goal')!;
    this.timerEl = this.element.querySelector('#hud-timer')!;
    this.heartsEl = this.element.querySelector('#hud-hearts')!;
    this.windEl = this.element.querySelector('#hud-wind')!;
    this.krampusAlertEl = this.element.querySelector('#hud-krampus-alert')!;
    this.giftRackEl = this.element.querySelector('#hud-gift-rack')!;
    this.boostFillEl = this.element.querySelector('#hud-boost-fill')!;
    this.shieldFillEl = this.element.querySelector('#hud-shield-fill')!;
    this.shieldLabelEl = this.element.querySelector('#hud-shield-label')!;
    this.toastFeedEl = this.element.querySelector('#hud-toasts')!;
    this.pauseOverlayEl = this.element.querySelector('#hud-pause-overlay')!;

    this.element.querySelector('#hud-pause-btn')?.addEventListener('click', () => this.actions.onPause());
    this.element.querySelector('#hud-shield-btn')?.addEventListener('click', () => this.actions.onTriggerShield());
    this.element.querySelector('[data-pause="resume"]')?.addEventListener('click', () => this.actions.onResume());
    this.element.querySelector('[data-pause="restart"]')?.addEventListener('click', () => this.actions.onRestart());
    this.element.querySelector('[data-pause="menu"]')?.addEventListener('click', () => this.actions.onQuitToMenu());
  }

  setVisible(visible: boolean): void {
    this.element.style.display = visible ? 'block' : 'none';
    if (!visible) {
      this.setPaused(false);
      this.toastFeedEl.innerHTML = '';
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
      this.comboEl.textContent = `${snap.combo} STREAK • ${snap.comboMult}x`;
    } else {
      this.comboEl.style.display = 'none';
    }

    this.goalEl.textContent = snap.isEndless
      ? `🎁 ${snap.deliveries} Delivered`
      : `🎁 ${snap.deliveries} / ${snap.targetDeliveries}`;

    this.timerEl.textContent = snap.isEndless
      ? `⏱ ${Math.floor(snap.elapsedSec)}s`
      : `⏱ ${Math.ceil(snap.timeRemainingSec)}s`;

    this.heartsEl.textContent = '❤️'.repeat(snap.hearts) + '🖤'.repeat(Math.max(0, snap.maxHearts - snap.hearts));

    const windAbs = Math.abs(snap.windX);
    if (windAbs < 1.2) {
      this.windEl.textContent = `✨ ${snap.weatherLabel}`;
    } else {
      const arrow = snap.windX > 0 ? '→' : '←';
      this.windEl.textContent = `💨 ${arrow} ${windAbs.toFixed(0)} ${snap.weatherLabel}`;
    }

    // Krampus banner
    if (snap.krampusState === 'foreshadow' || snap.krampusState === 'warning' || snap.krampusState === 'chasing') {
      this.krampusAlertEl.classList.add('visible');
      this.krampusAlertEl.textContent = snap.canBanishKrampus
        ? '⚡ KRAMPUS IN RANGE — FIRE SNOW SHIELD [E] TO BANISH (+1,500)!'
        : '⚠ KRAMPUS STALKING — DODGE SHADOW ORBS & CHARGE SHIELD!';
    } else {
      this.krampusAlertEl.classList.remove('visible');
    }

    // Abilities
    this.boostFillEl.style.width = `${Math.round(snap.boostCharge * 100)}%`;
    const shieldReadyRatio = 1 - snap.shieldCooldownRatio;
    this.shieldFillEl.style.width = `${Math.round(shieldReadyRatio * 100)}%`;
    this.shieldLabelEl.textContent = snap.shieldActive
      ? '🛡️ ACTIVE!'
      : snap.shieldCooldownRatio <= 0.01
        ? '🛡️ READY'
        : '🛡️ CHARGING';

    // Gift Rack slots (Color + Shape Symbol + Label for accessibility!)
    if (snap.inventory.length === 0) {
      this.giftRackEl.innerHTML = `<div style="padding:6px 12px;font-size:0.8rem;color:#ff99a4;font-weight:700;">Empty! Fly through a Gift Gate!</div>`;
    } else {
      this.giftRackEl.innerHTML = snap.inventory
        .map((kind, idx) => {
          const def = GIFTS[kind];
          const isSel = idx === snap.selectedSlot;
          return `
            <button
              class="gift-slot ${isSel ? 'selected' : ''}"
              data-slot="${idx}"
              style="background:linear-gradient(155deg,${def.hex}dd,${def.hex}55);"
              title="${def.name}"
            >
              <span>${def.symbol}</span>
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
