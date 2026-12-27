import { getSleighById, SLEIGHS, type SleighDefinition, type SleighId } from '../data/sleighs';
import type { ProgressionStore } from '../progression/ProgressionStore';

/**
 * 3D Sleigh Workshop docked neatly on the right so the live rotating 3D sleigh
 * turntable shines unobstructed on the left/center stage!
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
      // Restore equipped sleigh on exit if player was only previewing a locked one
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
      const badge = eq
        ? `<span style="color:#38f2d4;font-size:0.74rem;font-weight:800;">EQUIPPED</span>`
        : owned
          ? `<span style="color:#ffe28a;font-size:0.74rem;font-weight:700;">OWNED</span>`
          : `<span style="color:#ffbe3b;font-size:0.74rem;font-weight:700;">🪙 ${s.costCoins}${
              s.unlockStars ? ` or ⭐${s.unlockStars}` : ''
            }</span>`;

      return `
        <div class="sleigh-item ${active ? 'active' : ''}" data-sleigh="${s.id}">
          <div class="sleigh-item-top">
            <strong style="color:${s.accentHex};">${s.hasParolCrest ? '✦ ' : ''}${s.name}</strong>
            ${badge}
          </div>
          <div style="font-size:0.75rem;color:#9eb3d8;margin-top:3px;">${s.tagline}</div>
        </div>
      `;
    }).join('');

    const pct = (val: number, max: number) => Math.min(100, Math.round((val / max) * 100));

    this.element.innerHTML = `
      <div class="top-profile-bar">
        <div class="profile-pill glass">
          <span class="stat-chip">🛠️ 3D Sleigh Workshop</span>
          <span class="stat-chip coins">🪙 ${p.coins}</span>
          <span class="stat-chip stars">⭐ ${totalStars}/9</span>
        </div>
        <button class="btn glass" data-act="back">← Main Menu</button>
      </div>

      <div class="workshop-dock glass-gold">
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${listHtml}
        </div>

        <div style="padding:12px;border-radius:14px;background:rgba(8,14,34,0.8);border:1px solid rgba(255,255,255,0.12);display:flex;flex-direction:column;gap:6px;">
          <div style="font-weight:800;font-size:0.92rem;color:${selected.accentHex};">${selected.name} Specs</div>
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
              ? `<div style="font-size:0.76rem;color:#ffe28a;font-weight:700;margin-top:2px;">✦ +${Math.round(
                  selected.stats.parolScoreBonus * 100
                )}% Bonus Golden Parol Magic!</div>`
              : ''
          }
        </div>

        <button class="btn ${isEquipped ? 'btn-aurora' : 'btn-gold'}" data-act="action" ${
          isEquipped || (!isOwned && !canBuy) ? 'disabled' : ''
        }>
          ${
            isEquipped
              ? '✓ Currently Equipped'
              : isOwned
                ? `Equip ${selected.name}`
                : freeByStars
                  ? `Claim Free (${selected.unlockStars}★ Unlocked!)`
                  : `Unlock Sleigh • 🪙 ${selected.costCoins}`
          }
        </button>
      </div>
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
