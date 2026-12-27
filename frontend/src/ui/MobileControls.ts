import type { HudSnapshot } from '../core/EventBus';
import { icon } from './icons';

export interface MobileTouchState {
  steerX: number;
  steerY: number;
  boostHeld: boolean;
  fireHeld: boolean;
}

/**
 * Responsive mobile touch joystick + ergonomic brass-rimmed Star Blaster (FIRE),
 * 360° Barrel Roll (ROLL), Boost, Snow Shield, and pulsing Gold DROP GIFT controls.
 */
export class MobileControlsUI {
  readonly element: HTMLDivElement;
  readonly state: MobileTouchState = { steerX: 0, steerY: 0, boostHeld: false, fireHeld: false };

  private readonly joyZone: HTMLElement;
  private readonly joyKnob: HTMLElement;
  private readonly dropBtn: HTMLButtonElement;
  private readonly shieldBtn: HTMLButtonElement;
  private readonly rollBtn: HTMLButtonElement;
  private readonly fireBtn: HTMLButtonElement;
  private activeTouchId: number | null = null;
  private readonly isTouchCapable: boolean;

  constructor(
    private readonly onDropGift: () => void,
    private readonly onTriggerShield: () => void,
    private readonly onBarrelRoll?: (dir: number) => void
  ) {
    this.isTouchCapable =
      'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches;

    this.element = document.createElement('div');
    this.element.className = 'mobile-controls';

    this.element.innerHTML = `
      <div class="touch-joystick-zone" id="mc-joy-zone" aria-label="Sleigh Steering Joystick">
        <div class="touch-joystick-knob" id="mc-joy-knob"></div>
      </div>

      <div class="touch-actions">
        <div class="touch-action-row">
          <button class="touch-btn" id="mc-roll" aria-label="Barrel Roll Evade & Parry">
            ${icon('wind', 18)}<span>ROLL</span>
          </button>
          <button class="touch-btn" id="mc-boost" aria-label="Hold to Boost">
            ${icon('flame', 18)}<span>BOOST</span>
          </button>
          <button class="touch-btn" id="mc-shield" aria-label="Trigger Snow Shield">
            ${icon('shield', 18)}<span>SHIELD</span>
          </button>
        </div>
        <div class="touch-action-row">
          <button class="touch-btn touch-btn-fire" id="mc-fire" aria-label="Hold to Fire Star Blaster">
            ${icon('target', 22)}<span>FIRE</span>
          </button>
          <button class="touch-btn touch-btn-drop" id="mc-drop" aria-label="Drop Gift">
            ${icon('gift', 24)}<span>DROP</span>
          </button>
        </div>
      </div>
    `;

    this.joyZone = this.element.querySelector('#mc-joy-zone')!;
    this.joyKnob = this.element.querySelector('#mc-joy-knob')!;
    this.dropBtn = this.element.querySelector('#mc-drop')!;
    this.shieldBtn = this.element.querySelector('#mc-shield')!;
    this.rollBtn = this.element.querySelector('#mc-roll')!;
    this.fireBtn = this.element.querySelector('#mc-fire')!;
    const boostBtn = this.element.querySelector<HTMLButtonElement>('#mc-boost')!;

    this.bindJoystick();

    this.dropBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.onDropGift();
    });

    this.shieldBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.onTriggerShield();
    });

    this.rollBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const dir = this.state.steerX < -0.1 ? -1 : 1;
      this.onBarrelRoll?.(dir);
    });

    this.fireBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.state.fireHeld = true;
    });
    const releaseFire = () => {
      this.state.fireHeld = false;
    };
    this.fireBtn.addEventListener('pointerup', releaseFire);
    this.fireBtn.addEventListener('pointercancel', releaseFire);
    this.fireBtn.addEventListener('pointerleave', releaseFire);

    boostBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.state.boostHeld = true;
    });
    const releaseBoost = () => {
      this.state.boostHeld = false;
    };
    boostBtn.addEventListener('pointerup', releaseBoost);
    boostBtn.addEventListener('pointercancel', releaseBoost);
    boostBtn.addEventListener('pointerleave', releaseBoost);
  }

  private bindJoystick(): void {
    const updateFromClient = (clientX: number, clientY: number) => {
      const rect = this.joyZone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.38;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      this.state.steerX = dx / maxR;
      this.state.steerY = -dy / maxR;
      this.joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    };

    const resetJoy = () => {
      this.activeTouchId = null;
      this.state.steerX = 0;
      this.state.steerY = 0;
      this.joyKnob.style.transform = 'translate(-50%, -50%)';
    };

    this.joyZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.activeTouchId = e.pointerId;
      this.joyZone.setPointerCapture(e.pointerId);
      updateFromClient(e.clientX, e.clientY);
    });

    this.joyZone.addEventListener('pointermove', (e) => {
      if (this.activeTouchId !== e.pointerId) return;
      e.preventDefault();
      updateFromClient(e.clientX, e.clientY);
    });

    this.joyZone.addEventListener('pointerup', (e) => {
      if (this.activeTouchId === e.pointerId) resetJoy();
    });
    this.joyZone.addEventListener('pointercancel', resetJoy);
  }

  setVisible(visible: boolean): void {
    if (visible && this.isTouchCapable) {
      this.element.classList.add('visible');
    } else {
      this.element.classList.remove('visible');
      this.state.steerX = 0;
      this.state.steerY = 0;
      this.state.boostHeld = false;
      this.state.fireHeld = false;
    }
  }

  updateFromHud(snap: HudSnapshot): void {
    if (snap.lockedTargetExpress || (snap.lockedTargetKind && !snap.lockedTargetFrozen)) {
      this.dropBtn.classList.add('locked-gold');
      this.dropBtn.innerHTML = snap.lockedTargetExpress
        ? `${icon('sparkle', 24)}<span>TRAIN!</span>`
        : snap.lockedTargetIsParol
          ? `${icon('parol', 24)}<span>PAROL!</span>`
          : `${icon('target', 24)}<span>DROP!</span>`;
    } else {
      this.dropBtn.classList.remove('locked-gold');
      this.dropBtn.innerHTML = `${icon('gift', 24)}<span>DROP</span>`;
    }
    this.fireBtn.classList.toggle('locked-target', snap.reticleLocked || snap.lockedTargetFrozen);
    this.shieldBtn.style.opacity = snap.shieldCooldownRatio <= 0.01 ? '1' : '0.48';
    this.rollBtn.style.opacity = snap.barrelRollCooldownRatio <= 0.01 ? '1' : '0.48';
  }
}
