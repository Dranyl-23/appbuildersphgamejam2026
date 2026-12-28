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
  private readonly comboBarWrapEl: HTMLElement;
  private readonly comboBarFillEl: HTMLElement;
  private readonly goalEl: HTMLElement;
  private readonly timerWrapEl: HTMLElement;
  private readonly timerEl: HTMLElement;
  private readonly heartsEl: HTMLElement;
  private readonly windEl: HTMLElement;
  private readonly lowPassBadgeEl: HTMLElement;
  private readonly bossBarEl: HTMLElement;
  private readonly bossTitleEl: HTMLElement;
  private readonly bossSubEl: HTMLElement;
  private readonly bossHpFillEl: HTMLElement;
  private readonly reticleEl: HTMLElement;
  private readonly reticleLabelEl: HTMLElement;
  private readonly spiritLevelEl: HTMLElement;
  private readonly spiritFillEl: HTMLElement;
  private readonly radarCanvas: HTMLCanvasElement;
  private readonly radarCtx: CanvasRenderingContext2D | null;
  private readonly lockPillEl: HTMLElement;
  private readonly giftRackEl: HTMLElement;
  private readonly boostFillEl: HTMLElement;
  private readonly shieldFillEl: HTMLElement;
  private readonly shieldLabelEl: HTMLElement;
  private readonly shieldCardEl: HTMLElement;
  private readonly feverFillEl: HTMLElement;
  private readonly feverLabelEl: HTMLElement;
  private readonly feverCardEl: HTMLElement;
  private readonly rollFillEl: HTMLElement;
  private readonly toastFeedEl: HTMLElement;
  private readonly pauseOverlayEl: HTMLElement;
  private readonly fxBlizzardEl: HTMLElement;
  private readonly fxKrampusEl: HTMLElement;
  private readonly fxBoostEl: HTMLElement;
  private readonly fxSpeedlinesEl: HTMLElement;
  private readonly fxComboEl: HTMLElement;
  private readonly fxFeverEl: HTMLElement;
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
      <div class="fx-vignette fever" id="fx-fever"></div>

      <!-- Star Fox Forward Combat Lock-On Reticle -->
      <div class="hud-reticle" id="hud-reticle" aria-hidden="true">
        <div class="reticle-diamond"></div>
        <span class="reticle-tag" id="hud-reticle-tag"></span>
      </div>

      <div class="hud-top">
        <div class="hud-telemetry-card velvet-bar">
          <div class="hud-score-col">
            <div class="hud-score-block">
              <span class="hud-score-label">Score</span>
              <span class="hud-score" id="hud-score">0</span>
              <span class="combo-badge" id="hud-combo" style="display:none;">1.5x</span>
            </div>
            <div class="combo-decay-track" id="hud-combo-bar-wrap" style="display:none;">
              <div class="combo-decay-fill" id="hud-combo-bar-fill" style="width:100%"></div>
            </div>
          </div>
          <span class="strip-sep" aria-hidden="true"></span>
          <span class="hud-metric-inline" title="Deliveries">
            ${icon('gift', 16)}
            <span id="hud-goal">0 / 10</span>
          </span>
          <span class="strip-sep" aria-hidden="true"></span>
          <span class="hud-metric-inline" id="hud-timer-wrap" title="Time">
            ${icon('clock', 15)}
            <span id="hud-timer">95s</span>
          </span>
        </div>

        <div class="hud-telemetry-card velvet-bar">
          <span class="lowpass-badge" id="hud-lowpass-pill" style="display:none;">LOW-PASS 1.5x</span>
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

      <!-- Bayanihan Spirit XP Bar (Charges Mid-Run Roguelite Draft Cards!) -->
      <div class="spirit-xp-strip velvet-bar">
        <span class="spirit-xp-label" id="hud-spirit-label">${icon('parol', 13)} SPIRIT LV.1</span>
        <div class="spirit-xp-track">
          <div class="spirit-xp-fill" id="hud-spirit-fill" style="width:0%"></div>
        </div>
        <span class="spirit-xp-next">NEXT BLESSING</span>
      </div>

      <!-- 360-Degree Barrio Plaza Mini-Radar -->
      <div class="hud-radar-shell velvet-bar" aria-label="360 Degree Barrio Radar">
        <canvas id="hud-radar" width="128" height="128"></canvas>
        <span class="hud-radar-label">BARRIO RADAR</span>
      </div>

      <!-- Multi-Phase Krampus Boss Health Bar -->
      <div class="boss-hp-banner" id="hud-boss-bar" role="alert">
        <div class="boss-hp-head">
          <span class="boss-hp-title" id="hud-boss-title">${icon('krampus', 16)} KRAMPUS · PHASE I</span>
          <span class="boss-hp-sub" id="hud-boss-sub">BLAST [CLICK/F] · PARRY FIREBALLS [R-CLICK]</span>
        </div>
        <div class="boss-hp-track">
          <div class="boss-hp-fill" id="hud-boss-hp-fill" style="width:100%"></div>
          <span class="boss-hp-tick" style="left:35%"></span>
          <span class="boss-hp-tick" style="left:68%"></span>
        </div>
      </div>

      <div class="toast-feed" id="hud-toasts" aria-live="polite"></div>

      <div class="target-lock-pill" id="hud-target-lock"></div>

      <div class="controls-hint" id="hud-controls-hint">
        A/D: 360° Steer · W/S: Climb/Dive · Click/F: Star Blaster · Space: Drop · Q/Scroll: Match Gift · R-Click: Barrel Roll · E: Shield
      </div>

      <div class="hud-bottom">
        <div class="gift-rack velvet-bar" id="hud-gift-rack" role="group" aria-label="Sleigh Gift Cargo"></div>
        <div class="ability-bar">
          <div class="ability-pill compact velvet-bar" id="hud-fever-card">
            <div class="ability-head">
              <span class="ability-title" id="hud-fever-label">${icon('sparkle', 14)} FEVER</span>
              <span class="keycap-badge">2X</span>
            </div>
            <div class="ability-meter">
              <div class="ability-meter-fill fever" id="hud-fever-fill" style="width:0%"></div>
            </div>
          </div>
          <div class="ability-pill compact velvet-bar">
            <div class="ability-head">
              <span class="ability-title">${icon('wind', 14)} ROLL</span>
              <span class="keycap-badge">R-CLICK</span>
            </div>
            <div class="ability-meter">
              <div class="ability-meter-fill roll" id="hud-roll-fill" style="width:100%"></div>
            </div>
          </div>
          <div class="ability-pill compact velvet-bar">
            <div class="ability-head">
              <span class="ability-title">${icon('flame', 14)} BOOST</span>
              <span class="keycap-badge">SHIFT</span>
            </div>
            <div class="ability-meter">
              <div class="ability-meter-fill" id="hud-boost-fill" style="width:100%"></div>
            </div>
          </div>
          <button class="ability-pill compact velvet-bar" id="hud-shield-btn" type="button" aria-label="Trigger Snow Shield Pulse">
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
    this.comboBarWrapEl = this.element.querySelector('#hud-combo-bar-wrap')!;
    this.comboBarFillEl = this.element.querySelector('#hud-combo-bar-fill')!;
    this.goalEl = this.element.querySelector('#hud-goal')!;
    this.timerWrapEl = this.element.querySelector('#hud-timer-wrap')!;
    this.timerEl = this.element.querySelector('#hud-timer')!;
    this.heartsEl = this.element.querySelector('#hud-hearts')!;
    this.windEl = this.element.querySelector('#hud-wind')!;
    this.lowPassBadgeEl = this.element.querySelector('#hud-lowpass-pill')!;
    this.bossBarEl = this.element.querySelector('#hud-boss-bar')!;
    this.bossTitleEl = this.element.querySelector('#hud-boss-title')!;
    this.bossSubEl = this.element.querySelector('#hud-boss-sub')!;
    this.bossHpFillEl = this.element.querySelector('#hud-boss-hp-fill')!;
    this.reticleEl = this.element.querySelector('#hud-reticle')!;
    this.reticleLabelEl = this.element.querySelector('#hud-reticle-tag')!;
    this.spiritLevelEl = this.element.querySelector('#hud-spirit-label')!;
    this.spiritFillEl = this.element.querySelector('#hud-spirit-fill')!;
    this.radarCanvas = this.element.querySelector<HTMLCanvasElement>('#hud-radar')!;
    this.radarCtx = this.radarCanvas.getContext('2d');
    this.lockPillEl = this.element.querySelector('#hud-target-lock')!;
    this.giftRackEl = this.element.querySelector('#hud-gift-rack')!;
    this.boostFillEl = this.element.querySelector('#hud-boost-fill')!;
    this.shieldFillEl = this.element.querySelector('#hud-shield-fill')!;
    this.shieldLabelEl = this.element.querySelector('#hud-shield-label')!;
    this.shieldCardEl = this.element.querySelector('#hud-shield-btn')!;
    this.feverFillEl = this.element.querySelector('#hud-fever-fill')!;
    this.feverLabelEl = this.element.querySelector('#hud-fever-label')!;
    this.feverCardEl = this.element.querySelector('#hud-fever-card')!;
    this.rollFillEl = this.element.querySelector('#hud-roll-fill')!;
    this.toastFeedEl = this.element.querySelector('#hud-toasts')!;
    this.pauseOverlayEl = this.element.querySelector('#hud-pause-overlay')!;
    this.fxBlizzardEl = this.element.querySelector('#fx-blizzard')!;
    this.fxKrampusEl = this.element.querySelector('#fx-krampus')!;
    this.fxBoostEl = this.element.querySelector('#fx-boost')!;
    this.fxSpeedlinesEl = this.element.querySelector('#fx-speedlines')!;
    this.fxComboEl = this.element.querySelector('#fx-combo')!;
    this.fxFeverEl = this.element.querySelector('#fx-fever')!;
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
      this.fxFeverEl.classList.remove('active');
      this.lockPillEl.classList.remove('visible');
      this.bossBarEl.classList.remove('visible');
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

    if (snap.combo > 0) {
      this.comboEl.style.display = 'inline-block';
      this.comboEl.textContent = snap.comboMult > 1 ? `${snap.combo}x · ${snap.comboMult}x` : `${snap.combo} Streak`;
      this.comboBarWrapEl.style.display = 'block';
      this.comboBarFillEl.style.width = `${Math.round(snap.comboTimerRatio * 100)}%`;
      this.comboBarFillEl.classList.toggle('urgent', snap.comboTimerRatio < 0.28);
    } else {
      this.comboEl.style.display = 'none';
      this.comboBarWrapEl.style.display = 'none';
    }

    this.goalEl.textContent = snap.isEndless
      ? `W${snap.wave} · ${snap.deliveries}`
      : `${snap.deliveries} / ${snap.targetDeliveries}`;

    const secs = snap.isEndless ? Math.floor(snap.elapsedSec) : Math.ceil(snap.timeRemainingSec);
    this.timerEl.textContent = `${secs}s`;
    this.timerWrapEl.classList.toggle('urgent', !snap.isEndless && secs <= 15);

    this.lowPassBadgeEl.style.display = snap.lowAltitudeDare ? 'inline-flex' : 'none';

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

    // Star Fox Forward Aiming Reticle lock state
    this.reticleEl.classList.toggle('locked', snap.reticleLocked);
    this.reticleEl.classList.toggle('fever', snap.feverActive);
    this.reticleLabelEl.textContent = snap.reticleTargetLabel ?? '';

    // Atmospheric screen vignettes
    this.fxBlizzardEl.classList.toggle('active', snap.weatherLabel === 'Blizzard');
    this.fxKrampusEl.classList.toggle('active', snap.krampusThreatRatio > 0.2);
    this.fxBoostEl.classList.toggle('active', snap.boostActive);
    this.fxSpeedlinesEl.classList.toggle('active', snap.boostActive || snap.feverActive);
    this.fxComboEl.classList.toggle('active', snap.comboMult >= 3.0);
    this.fxFeverEl.classList.toggle('active', snap.feverActive);

    // Bayanihan Spirit XP Bar & Live 360° Mini-Radar
    this.spiritLevelEl.innerHTML = `${icon('parol', 13)} SPIRIT LV.${snap.spiritLevel}${snap.activeUpgradesCount > 0 ? ` · ${snap.activeUpgradesCount} BLESSINGS` : ''}`;
    this.spiritFillEl.style.width = `${Math.round(snap.spiritXpRatio * 100)}%`;
    this.drawRadar(snap);

    // Chimney & Noche Buena Jeepney Lock-On Reticle Banner (with exact manual slot hint!)
    if (snap.lockedTargetExpress) {
      this.lockPillEl.className = 'target-lock-pill visible match';
      this.lockPillEl.innerHTML = `${icon('sparkle', 16)} NOCHE BUENA JEEPNEY — DROP ANY GIFT (+1,200)!`;
    } else if (snap.lockedTargetKind) {
      const targetDef = GIFTS[snap.lockedTargetKind];
      const activeGift = snap.inventory[snap.selectedSlot];
      const isMatch = Boolean(activeGift && giftMatchesRequest(activeGift, snap.lockedTargetKind));
      if (snap.lockedTargetFrozen) {
        this.lockPillEl.className = 'target-lock-pill visible frozen';
        this.lockPillEl.innerHTML = `${icon('target', 16)} FROZEN CHIMNEY — BLAST ICE [CLICK / F] FIRST!`;
      } else if (snap.lockedTargetIsParol && isMatch) {
        this.lockPillEl.className = 'target-lock-pill visible match';
        this.lockPillEl.innerHTML = `${icon('parol', 16)} NOCHE BUENA PAROL 2X — DROP [SPACE]`;
      } else if (isMatch) {
        this.lockPillEl.className = 'target-lock-pill visible match';
        this.lockPillEl.innerHTML = snap.lockedTargetUrgent
          ? `${icon('target', 16)} URGENT +400: ${targetDef.name.toUpperCase()} — DROP NOW!`
          : `${icon('target', 16)} LOCKED: ${targetDef.name.toUpperCase()} — DROP [SPACE]`;
      } else {
        const matchIdx = snap.inventory.findIndex((g) => giftMatchesRequest(g, snap.lockedTargetKind!));
        const slotHint = matchIdx >= 0 ? `PRESS [${matchIdx + 1}] OR [Q]` : 'GRAB GIFT BALLOON';
        this.lockPillEl.className = 'target-lock-pill visible mismatch';
        this.lockPillEl.innerHTML = `${icon(GIFT_ICONS[snap.lockedTargetKind], 15)} NEEDS ${targetDef.name.toUpperCase()} — ${slotHint}`;
      }
    } else {
      this.lockPillEl.className = 'target-lock-pill';
    }

    // Multi-Phase Krampus Boss Health Bar
    if (
      snap.krampusState === 'foreshadow' ||
      snap.krampusState === 'warning' ||
      snap.krampusState === 'chasing' ||
      snap.krampusState === 'staggered'
    ) {
      this.bossBarEl.classList.add('visible');
      this.bossBarEl.classList.toggle('staggered', snap.krampusState === 'staggered' || snap.canBanishKrampus);
      const roman = snap.krampusPhaseNum === 3 ? 'III' : snap.krampusPhaseNum === 2 ? 'II' : 'I';
      this.bossTitleEl.innerHTML =
        snap.krampusState === 'staggered'
          ? `${icon('krampus', 15)} KRAMPUS STAGGERED!`
          : `${icon('krampus', 15)} KRAMPUS · PHASE ${roman}`;
      this.bossSubEl.textContent = snap.canBanishKrampus
        ? 'PRESS SNOW SHIELD [E] NOW — BANISH FINISHER (+2,000)!'
        : snap.krampusBeamWarning
          ? 'HELLFIRE BEAM SWEEP — DIVE [S] / CLIMB [W] OR ROLL!'
          : 'BLAST [CLICK/F] · BARREL ROLL FIREBALLS TO PARRY!';
      this.bossHpFillEl.style.width = `${Math.round(snap.krampusHpRatio * 100)}%`;
    } else {
      this.bossBarEl.classList.remove('visible');
    }

    // Ability Gauges: Fever, Barrel Roll, Boost, Snow Shield
    this.feverFillEl.style.width = `${Math.round(snap.feverCharge * 100)}%`;
    this.feverCardEl.classList.toggle('ready', snap.feverActive);
    this.feverLabelEl.innerHTML = snap.feverActive
      ? `${icon('sparkle', 14)} OVERDRIVE!`
      : `${icon('sparkle', 14)} FEVER`;

    const rollReadyRatio = 1 - snap.barrelRollCooldownRatio;
    this.rollFillEl.style.width = `${Math.round(rollReadyRatio * 100)}%`;

    this.boostFillEl.style.width = `${Math.round(snap.boostCharge * 100)}%`;

    const shieldReadyRatio = 1 - snap.shieldCooldownRatio;
    const shieldReady = snap.shieldCooldownRatio <= 0.01;
    this.shieldFillEl.style.width = `${Math.round(shieldReadyRatio * 100)}%`;
    this.shieldCardEl.classList.toggle('ready', shieldReady || snap.shieldActive);
    this.shieldLabelEl.innerHTML = snap.shieldActive
      ? `${icon('shield', 14)} ACTIVE`
      : shieldReady
        ? `${icon('shield', 14)} READY`
        : `${icon('shield', 14)} CHARGE`;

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

  private drawRadar(snap: HudSnapshot): void {
    const ctx = this.radarCtx;
    if (!ctx) return;
    const w = this.radarCanvas.width;
    const h = this.radarCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const r = cx - 6;

    ctx.clearRect(0, 0, w, h);

    // Subtle brass compass rings & crosshairs
    ctx.fillStyle = 'rgba(6, 12, 26, 0.72)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(212, 157, 61, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2);
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r, cy);
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx, cy + r);
    ctx.stroke();

    // Forward field-of-view cone
    ctx.fillStyle = 'rgba(242, 207, 126, 0.08)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();

    // Draw all 360° barrio blips (heading-up: +ry is UP -> -y on canvas)
    for (const blip of snap.radarBlips) {
      const px = cx + blip.rx * (r - 6);
      const py = cy - blip.ry * (r - 6);
      if (blip.kind === 'krampus') {
        ctx.fillStyle = '#ff3b5c';
        ctx.beginPath();
        ctx.arc(px, py, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff0f4';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (blip.kind === 'jeepney') {
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(px - 4, py - 4, 8, 8);
      } else if (blip.kind === 'bat') {
        ctx.fillStyle = '#ff6b81';
        ctx.beginPath();
        ctx.arc(px, py, 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (blip.kind === 'ring') {
        ctx.strokeStyle = '#4ef5e2';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(px, py, 3.6, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle =
          blip.kind === 'house_parol'
            ? '#ffd43b'
            : blip.kind === 'house_frozen'
              ? '#c084fc'
              : blip.kind === 'house_red'
                ? '#ff5268'
                : blip.kind === 'house_green'
                  ? '#34d38a'
                  : '#4dabf7';
        ctx.beginPath();
        ctx.arc(px, py, blip.kind === 'house_parol' ? 4.2 : 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Center Santa Sleigh Heading Arrow
    ctx.fillStyle = '#fff8dc';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx + 4.5, cy + 5);
    ctx.lineTo(cx, cy + 2.5);
    ctx.lineTo(cx - 4.5, cy + 5);
    ctx.closePath();
    ctx.fill();
  }
}
