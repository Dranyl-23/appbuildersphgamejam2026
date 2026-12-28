import type { RogueliteUpgradeCard, RogueliteUpgradeId } from '../data/rogueliteUpgrades';
import { icon, panelFiligreeCorners } from './icons';

/**
 * Mid-Run Vampire Survivors / Hades-style Roguelite Upgrade Draft Modal.
 * Freezes flight action on Spirit Level-Up and presents 3 juicy Filipino Christmas power-up cards!
 */
export class UpgradeDraftModalUI {
  readonly element: HTMLDivElement;
  private currentChoices: RogueliteUpgradeCard[] = [];
  private onPickCallback: ((id: RogueliteUpgradeId) => void) | null = null;

  constructor() {
    this.element = document.createElement('div');
    this.element.className = 'ui-layer';
    this.element.style.display = 'none';
    this.element.style.zIndex = '60';
  }

  get isOpen(): boolean {
    return this.element.style.display !== 'none';
  }

  show(
    spiritLevel: number,
    choices: RogueliteUpgradeCard[],
    ranks: Partial<Record<RogueliteUpgradeId, number>>,
    onPick: (id: RogueliteUpgradeId) => void
  ): void {
    this.currentChoices = choices;
    this.onPickCallback = onPick;
    this.element.style.display = 'block';

    const cardsHtml = choices
      .map((card, idx) => {
        const curRank = ranks[card.id] ?? 0;
        const nextRank = curRank + 1;
        return `
          <button type="button" class="draft-card ${card.accent}" data-pick="${card.id}">
            <div class="draft-card-top">
              <span class="draft-tag">${card.tag}</span>
              <span class="keycap-badge">KEY ${idx + 1}</span>
            </div>
            <div class="draft-icon-wrap ${card.accent}">
              ${icon(card.icon, 28)}
            </div>
            <h3 class="draft-name">${card.name}</h3>
            <div class="draft-rank-pill">LV.${curRank} → <strong>LV.${nextRank}</strong> / ${card.maxRank}</div>
            <p class="draft-summary">${card.summary}</p>
            <div class="draft-flavor">${card.flavor}</div>
            <div class="draft-select-cta">EQUIP BLESSING</div>
          </button>
        `;
      })
      .join('');

    this.element.innerHTML = `
      <div class="screen-overlay" style="background:radial-gradient(circle at 50% 35%, rgba(28, 22, 62, 0.72), rgba(4, 8, 20, 0.92));">
        <div class="panel-shell folio-panel draft-shell" role="dialog" aria-modal="true" aria-labelledby="draft-title">
          ${panelFiligreeCorners()}
          <div class="draft-header">
            <div class="panel-eyebrow">${icon('parol', 14)} Bayanihan Spirit Level ${spiritLevel}</div>
            <h2 class="panel-title" id="draft-title">${icon('sparkle', 22)} Choose a Mid-Run Holiday Blessing</h2>
            <div class="panel-subtitle">Action paused — click a card or press <strong>1</strong>, <strong>2</strong>, or <strong>3</strong> to power up immediately!</div>
          </div>

          <div class="draft-cards-grid">
            ${cardsHtml}
          </div>
        </div>
      </div>
    `;

    this.element.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.pick as RogueliteUpgradeId;
        this.pick(id);
      });
    });
  }

  pickByIndex(idx: number): boolean {
    if (!this.isOpen || idx < 0 || idx >= this.currentChoices.length) return false;
    this.pick(this.currentChoices[idx].id);
    return true;
  }

  private pick(id: RogueliteUpgradeId): void {
    const cb = this.onPickCallback;
    this.hide();
    cb?.(id);
  }

  hide(): void {
    this.element.style.display = 'none';
    this.currentChoices = [];
    this.onPickCallback = null;
  }
}
