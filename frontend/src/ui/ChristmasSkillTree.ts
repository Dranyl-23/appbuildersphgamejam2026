import { canUnlockSkill, getSkillById, SKILL_TREE_NODES, type SkillId } from '../data/skills';
import type { ProgressionStore } from '../progression/ProgressionStore';
import { icon, ornamentDivider, panelFiligreeCorners, type IconName } from './icons';

const SKILL_ICONS: Record<SkillId, IconName> = {
  rudolph_radar: 'radar',
  gift_magnet: 'magnet',
  afterburner: 'flame',
  snow_shield_pulse: 'shield',
  precision_ballistics: 'target',
  parol_blessing: 'parol',
  reinforced_runners: 'heart',
  aurora_surge: 'sparkle'
};

const SKILL_SHORT_LABELS: Record<SkillId, string> = {
  rudolph_radar: "Rudolph's Radar",
  gift_magnet: 'Gift Magnet',
  afterburner: 'Afterburner',
  snow_shield_pulse: 'Frost Nova',
  precision_ballistics: 'Ballistics',
  parol_blessing: 'Parol Blessing',
  reinforced_runners: 'Runners +1',
  aurora_surge: 'Aurora Star'
};

/**
 * "The Christmas Skill Tree" — 3D-rendered snow-laden Nordic spruce adorned with
 * glowing magical garland conduits, live drifting snowfall, and hand-blown 3D glass
 * bauble ornaments hanging directly on the real snow-dusted evergreen branches!
 */
export class ChristmasSkillTreeUI {
  readonly element: HTMLDivElement;
  private selectedSkillId: SkillId = 'rudolph_radar';

  constructor(
    private readonly progression: ProgressionStore,
    private readonly onUnlockSkill: (id: SkillId) => void,
    private readonly onBack: () => void
  ) {
    this.element = document.createElement('div');
    this.element.className = 'ui-layer';
    this.element.style.display = 'none';
  }

  setVisible(visible: boolean): void {
    this.element.style.display = visible ? 'block' : 'none';
    if (visible) this.render();
  }

  private render(): void {
    const p = this.progression.profile;
    const selected = getSkillById(this.selectedSkillId);
    const isUnlocked = p.unlockedSkills.includes(selected.id);
    const canBuy = canUnlockSkill(selected.id, p.unlockedSkills, p.coins);
    const missingReqs = selected.requires.filter((r) => !p.unlockedSkills.includes(r));
    const litPct = Math.round((p.unlockedSkills.length / SKILL_TREE_NODES.length) * 100);
    const coinsShort = Math.max(0, selected.costCoins - p.coins);

    // Glowing magical garland conduits aligned 1:1 to ornament branch coordinates (viewBox 600x450 = 4:3)
    const sx = (pct: number) => pct * 6;
    const sy = (pct: number) => pct * 4.5;

    const linesSvg = SKILL_TREE_NODES.flatMap((node) =>
      node.requires.map((reqId) => {
        const parent = getSkillById(reqId);
        const lit = p.unlockedSkills.includes(node.id) && p.unlockedSkills.includes(parent.id);
        const halfLit = p.unlockedSkills.includes(parent.id);
        const x1 = sx(parent.x);
        const y1 = sy(parent.y);
        const x2 = sx(node.x);
        const y2 = sy(node.y);
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2 + 12;

        if (lit) {
          return `
            <path d="M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}" fill="none" stroke="rgba(255,216,112,0.62)" stroke-width="8" stroke-linecap="round" filter="url(#garlandGlow)" />
            <path d="M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}" fill="none" stroke="#fff7d6" stroke-width="2.6" stroke-linecap="round" />
          `;
        }
        if (halfLit) {
          return `
            <path d="M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}" fill="none" stroke="rgba(51,207,185,0.48)" stroke-width="6" stroke-linecap="round" filter="url(#garlandGlow)" />
            <path d="M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}" fill="none" stroke="#8ef5e7" stroke-width="2.1" stroke-dasharray="5 5" stroke-linecap="round" />
          `;
        }
        return `
          <path d="M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}" fill="none" stroke="rgba(220,236,255,0.28)" stroke-width="1.6" stroke-dasharray="4 5" stroke-linecap="round" />
        `;
      })
    ).join('');

    const nodesHtml = SKILL_TREE_NODES.map((node) => {
      const unlocked = p.unlockedSkills.includes(node.id);
      const avail = canUnlockSkill(node.id, p.unlockedSkills, p.coins);
      const isCapstone = node.branch === 'capstone';
      const cls = unlocked ? 'unlocked' : avail ? 'available' : 'locked';
      const selCls = node.id === this.selectedSkillId ? 'selected' : '';
      return `
        <div class="ornament-anchor" style="left:${node.x}%;top:${node.y}%;">
          <button
            class="ornament-node ${cls} ${selCls} ${isCapstone ? 'capstone' : ''}"
            style="--orb-tint:${node.color};"
            data-skill="${node.id}"
            title="${node.name}"
            aria-label="${node.name} (${unlocked ? 'Lit' : avail ? 'Ready to light' : 'Locked'})"
          >
            ${icon(SKILL_ICONS[node.id], isCapstone ? 24 : 20)}
            ${avail ? `<span class="ornament-cost-pip">${node.costCoins}</span>` : ''}
          </button>
          <span class="ornament-label ${unlocked ? 'lit' : avail ? 'avail' : ''}">${SKILL_SHORT_LABELS[node.id]}</span>
        </div>
      `;
    }).join('');

    this.element.innerHTML = `
      <div class="screen-overlay">
        <div class="panel-shell folio-panel">
          ${panelFiligreeCorners()}
          <div class="panel-header">
            <div>
              <div class="panel-eyebrow">Workshop Enchantments</div>
              <h2 class="panel-title">${icon('tree', 22)} The Christmas Skill Tree</h2>
              <div class="panel-subtitle">Light hand-blown glass ornaments with Workshop Coins — every upgrade boosts flight immediately.</div>
            </div>
            <div style="display:flex;align-items:center;gap:12px;">
              <span class="velvet-bar stat-chip coins" style="padding:7px 12px;border-radius:9px;font-size:0.92rem;">
                ${icon('coin', 16)} ${p.coins} Coins
              </span>
              <button class="btn btn-ghost btn-sm" data-act="back">${icon('arrowLeft', 15)} Main Menu</button>
            </div>
          </div>

          <div class="skill-tree-layout">
            <div class="pine-tree-stage">
              <div class="tree-backdrop-art" aria-hidden="true"></div>
              <div class="tree-vignette-scrim" aria-hidden="true"></div>
              <div class="tree-live-snow" aria-hidden="true"></div>

              <svg class="pine-tree-svg" viewBox="0 0 600 450" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  <filter id="garlandGlow" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="3.4" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                ${linesSvg}
              </svg>
              ${nodesHtml}
            </div>

            <div class="skill-inspector">
              <div style="display:flex;align-items:center;gap:14px;">
                <div class="skill-medallion" style="border-color:${selected.color};color:${selected.color};">
                  ${icon(SKILL_ICONS[selected.id], 26)}
                </div>
                <div>
                  <div style="font-size:0.7rem;text-transform:uppercase;letter-spacing:0.12em;color:${selected.color};font-weight:800;">
                    ${selected.branch} Ornament
                  </div>
                  <h3 style="margin:3px 0 0;font-family:var(--font-display);font-size:1.18rem;color:var(--text-warm);">${selected.name}</h3>
                </div>
              </div>

              ${ornamentDivider(true)}

              <p style="margin:0;color:var(--text-frost);font-size:0.88rem;line-height:1.52;">${selected.summary}</p>

              <div class="skill-effect-card">
                <span style="color:var(--aurora-bright);margin-top:1px;">${icon('sparkle', 16)}</span>
                <span>${selected.effectText}</span>
              </div>

              ${
                missingReqs.length > 0
                  ? `<div class="status-banner error" style="font-size:0.79rem;">Requires: ${missingReqs
                      .map((id) => getSkillById(id).name)
                      .join(', ')}</div>`
                  : !isUnlocked && coinsShort > 0
                    ? `<div class="status-banner brass" style="font-size:0.79rem;">Earn <strong>${coinsShort}</strong> more Workshop Coins to light this ornament.</div>`
                    : ''
              }

              <div style="margin-top:auto;display:flex;flex-direction:column;gap:10px;">
                ${
                  isUnlocked
                    ? `<div class="skill-lit-banner">${icon('check', 16)} Ornament Lit &amp; Active</div>`
                    : `<button class="btn btn-brass" data-act="unlock" ${canBuy ? '' : 'disabled'}>
                        ${icon('coin', 16)} Light Ornament · ${selected.costCoins} Coins
                      </button>`
                }

                <div style="display:flex;flex-direction:column;gap:5px;">
                  <div style="display:flex;justify-content:space-between;font-size:0.73rem;color:var(--text-muted);font-weight:600;">
                    <span>Tree Illumination</span>
                    <span style="color:var(--brass-light);font-weight:800;">${p.unlockedSkills.length} / ${SKILL_TREE_NODES.length} Lit</span>
                  </div>
                  <div class="stat-bar-track"><div class="stat-bar-fill" style="width:${litPct}%"></div></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.element.querySelector('[data-act="back"]')?.addEventListener('click', () => this.onBack());
    this.element.querySelectorAll<HTMLButtonElement>('[data-skill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedSkillId = btn.dataset.skill as SkillId;
        this.render();
      });
    });
    this.element.querySelector('[data-act="unlock"]')?.addEventListener('click', () => {
      if (this.progression.unlockSkill(this.selectedSkillId)) {
        this.onUnlockSkill(this.selectedSkillId);
        this.render();
      }
    });
  }
}
