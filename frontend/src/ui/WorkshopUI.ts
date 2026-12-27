import { getSleighById, SLEIGHS, type SleighDefinition, type SleighId } from '../data/sleighs';
import type { ProgressionStore } from '../progression/ProgressionStore';
import { icon, panelFiligreeCorners } from './icons';

/**
 * 3D Sleigh Workshop docked neatly on the right so the live rotating 3D sleigh
 * turntable shines unobstructed on the left/center stage.
 */
export class WorkshopUI {
  readonly element: HTMLDivElement;
  private previewSleighId: SleighId;

  constructor(
    private readonly progression: ProgressionStore,
    private readonly onPreviewSkin: (skin: SleighDefinition) => void,
    private readonly onSleighAction: (id: SleighId) => void,
    private readonly onBack: () => void
  ) {
    this.element = document.createElement('div');
    this.element.className = 'ui-layer';
    this.element.style.display = 'none';
    this.previewSleighId = progression.profile.equippedSleigh;
  }

  setVisible(visible: boolean): void {
    this.element.style.display = visible ? 'block' : 'none';
    if (visible) {
      this.previewSleighId = this.progression.profile.equippedSleigh;
      this.onPreviewSkin(getSleighById(this.previewSleighId));
      this.render();
    } else {
      this.onPreviewSkin(getSleighById(this.progression.profile.equippedSleigh));
    }
  }

  private render(): void {
    const p = this.progression.profile;
    const totalStars = this.progression.getTotalStars();
    const selected = getSleighById(this.previewSleighId);
    const isOwned = p.unlockedSleighs.includes(selected.id);
    const isEquipped = p.equippedSleigh === selected.id;
    const freeByStars = Boolean(selected.unlockStars && totalStars >= selected.unlockStars);
    const canBuy = !isOwned && (freeByStars || p.coins >= selected.costCoins);

    const listHtml = SLEIGHS.map((s) => {
      const owned = p.unlockedSleighs.includes(s.id);
      const eq = p.equippedSleigh === s.id;
      const active = s.id === this.previewSleighId;
      const rgb = s.bodyRgb.map((c) => Math.round(c * 255)).join(',');
      const badge = eq
        ? `<span class="sleigh-badge equipped">${icon('check', 12)} Equipped</span>`
        : owned
          ? `<span class="sleigh-badge owned">Owned</span>`
          : `<span class="sleigh-badge price">${icon('coin', 12)} ${s.costCoins}${
              s.unlockStars ? ` / ${s.unlockStars}★` : ''
            }</span>`;

      return `
        <button type="button" class="sleigh-item ${active ? 'active' : ''}" data-sleigh="${s.id}" style="width:100%;text-align:left;">
          <span class="sleigh-swatch" style="background:linear-gradient(145deg,rgb(${rgb}),rgba(12,18,36,0.9));color:${s.accentHex};">
            ${icon(s.hasParolCrest ? 'parol' : 'sleigh', 17)}
          </span>
          <span class="sleigh-item-body">
            <span class="sleigh-item-top">
              <strong style="color:${s.accentHex};font-size:0.88rem;">${s.name}</strong>
              ${badge}
            </span>
            <span style="display:block;font-size:0.74rem;color:var(--text-muted);margin-top:2px;">${s.tagline}</span>
          </span>
        </button>
      `;
    }).join('');

    const pct = (val: number, max: number) => Math.min(100, Math.round((val / max) * 100));

    this.element.innerHTML = `
      <header class="top-profile-bar">
        <div class="profile-strip velvet-bar">
          <span class="stat-chip" style="color:var(--brass-bright);padding-left:6px;">
            ${icon('wrench', 15)} 3D Sleigh Workshop
          </span>
          <span class="strip-sep" aria-hidden="true"></span>
          <span class="stat-chip coins">${icon('coin', 15)} ${p.coins}</span>
          <span class="stat-chip stars">${icon('star', 14)} ${totalStars}/9</span>
        </div>
        <button class="btn btn-ghost btn-sm" data-act="back">${icon('arrowLeft', 15)} Main Menu</button>
      </header>

      <div class="workshop-orbit-hint velvet-bar" aria-hidden="true">
        ${icon('sync', 14)} Drag anywhere to spin sleigh 360°
      </div>

      <aside class="workshop-dock folio-panel" aria-label="Sleigh Customization">
        ${panelFiligreeCorners()}
        <div style="display:flex;flex-direction:column;gap:7px;">
          ${listHtml}
        </div>

        <div class="specs-card">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span style="font-family:var(--font-display);font-weight:700;font-size:0.92rem;color:${selected.accentHex};">${selected.name}</span>
            <span style="font-size:0.68rem;letter-spacing:0.1em;text-transform:uppercase;color:var(--text-muted);font-weight:700;">Flight Specs</span>
          </div>
          <div class="stat-bar-row">
            <span>Speed</span>
            <div class="stat-bar-track"><div class="stat-bar-fill" style="width:${pct(selected.stats.speedMult, 1.2)}%"></div></div>
          </div>
          <div class="stat-bar-row">
            <span>Handling</span>
            <div class="stat-bar-track"><div class="stat-bar-fill" style="width:${pct(selected.stats.handlingMult, 1.3)}%"></div></div>
          </div>
          <div class="stat-bar-row">
            <span>Wind Guard</span>
            <div class="stat-bar-track"><div class="stat-bar-fill" style="width:${pct(selected.stats.windResist, 0.4)}%"></div></div>
          </div>
          <div class="stat-bar-row">
            <span>Boost Tank</span>
            <div class="stat-bar-track"><div class="stat-bar-fill" style="width:${pct(selected.stats.boostDurationMult, 1.45)}%"></div></div>
          </div>
          ${
            selected.stats.parolScoreBonus > 0
              ? `<div style="display:flex;align-items:center;gap:6px;font-size:0.76rem;color:var(--brass-bright);font-weight:700;margin-top:2px;">
                  ${icon('parol', 14)} +${Math.round(selected.stats.parolScoreBonus * 100)}% Bonus Golden Parol Magic
                </div>`
              : ''
          }
        </div>

        <button class="btn ${isEquipped ? 'btn-aurora' : 'btn-brass'}" data-act="action" ${
          isEquipped || (!isOwned && !canBuy) ? 'disabled' : ''
        }>
          ${
            isEquipped
              ? `${icon('check', 15)} Currently Equipped`
              : isOwned
                ? `${icon('sleigh', 15)} Equip ${selected.name}`
                : freeByStars
                  ? `${icon('star', 15)} Claim Free (${selected.unlockStars} Stars)`
                  : `${icon('coin', 15)} Unlock Sleigh · ${selected.costCoins} Coins`
          }
        </button>
      </aside>
    `;

    this.element.querySelector('[data-act="back"]')?.addEventListener('click', () => this.onBack());
    this.element.querySelectorAll<HTMLElement>('[data-sleigh]').forEach((el) => {
      el.addEventListener('click', () => {
        this.previewSleighId = el.dataset.sleigh as SleighId;
        this.onPreviewSkin(getSleighById(this.previewSleighId));
        this.render();
      });
    });
    this.element.querySelector('[data-act="action"]')?.addEventListener('click', () => {
      if (this.progression.unlockOrEquipSleigh(this.previewSleighId)) {
        this.onSleighAction(this.previewSleighId);
        this.render();
      }
    });
  }
}
