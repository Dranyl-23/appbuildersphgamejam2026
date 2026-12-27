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

/**
 * "The Christmas Skill Tree" — unlockable Santa upgrades displayed as glowing
 * glass-bauble ornaments connected by golden garlands on an illustrated evergreen tree.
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

    // Curved golden garland SVG strands connecting parent & child ornaments
    const linesSvg = SKILL_TREE_NODES.flatMap((node) =>
      node.requires.map((reqId) => {
        const parent = getSkillById(reqId);
        const lit = p.unlockedSkills.includes(node.id) && p.unlockedSkills.includes(parent.id);
        const halfLit = p.unlockedSkills.includes(parent.id);
        const stroke = lit ? '#f2cf7e' : halfLit ? '#33cfb9' : 'rgba(205, 219, 240, 0.2)';
        const width = lit ? 1.15 : 0.75;
        const midX = (parent.x + node.x) / 2;
        const midY = (parent.y + node.y) / 2 + 2.2;
        return `<path d="M ${parent.x} ${parent.y} Q ${midX} ${midY} ${node.x} ${node.y}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-dasharray="${lit ? 'none' : '1.8 1.5'}" />`;
      })
    ).join('');

    const nodesHtml = SKILL_TREE_NODES.map((node) => {
      const unlocked = p.unlockedSkills.includes(node.id);
      const avail = canUnlockSkill(node.id, p.unlockedSkills, p.coins);
      const cls = unlocked ? 'unlocked' : avail ? 'available' : 'locked';
      const selCls = node.id === this.selectedSkillId ? 'selected' : '';
      return `
        <button
          class="ornament-node ${cls} ${selCls}"
          style="left:${node.x}%;top:${node.y}%;"
          data-skill="${node.id}"
          title="${node.name}"
          aria-label="${node.name} (${unlocked ? 'Lit' : avail ? 'Ready to light' : 'Locked'})"
        >
          ${icon(SKILL_ICONS[node.id], 22)}
        </button>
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
              <div class="panel-subtitle">Light glowing glass ornaments with Workshop Coins — every upgrade boosts flight immediately.</div>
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
              <svg class="pine-tree-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  <linearGradient id="pineTier1" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#215e4b" />
                    <stop offset="100%" stop-color="#0f352b" />
                  </linearGradient>
                  <linearGradient id="pineTier2" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#1a503f" />
                    <stop offset="100%" stop-color="#0b2a22" />
                  </linearGradient>
                  <linearGradient id="pineTier3" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#144033" />
                    <stop offset="100%" stop-color="#081f1a" />
                  </linearGradient>
                </defs>
                <!-- Soft falling starlight specks -->
                <circle cx="14" cy="18" r="0.6" fill="#fff1cc" opacity="0.55" />
                <circle cx="84" cy="14" r="0.7" fill="#8ef5e7" opacity="0.5" />
                <circle cx="22" cy="36" r="0.45" fill="#fff1cc" opacity="0.45" />
                <circle cx="79" cy="40" r="0.55" fill="#fff1cc" opacity="0.45" />
                <circle cx="11" cy="72" r="0.5" fill="#8ef5e7" opacity="0.4" />
                <circle cx="90" cy="68" r="0.55" fill="#fff1cc" opacity="0.45" />

                <!-- Illustrated layered evergreen boughs with subtle snowy rim highlights -->
                <path d="M50 8 L72 37 Q61 34 50 37 Q39 34 28 37 Z" fill="url(#pineTier1)" stroke="rgba(220,238,255,0.28)" stroke-width="0.45" />
                <path d="M50 25 L81 63 Q65 59 50 63 Q35 59 19 63 Z" fill="url(#pineTier2)" stroke="rgba(220,238,255,0.25)" stroke-width="0.45" />
                <path d="M50 45 L90 89 Q70 85 50 89 Q30 85 10 89 Z" fill="url(#pineTier3)" stroke="rgba(220,238,255,0.22)" stroke-width="0.45" />
                <rect x="45.5" y="88.5" width="9" height="8.5" rx="1.2" fill="#4f2f19" stroke="rgba(242,207,126,0.3)" stroke-width="0.4" />
                <ellipse cx="50" cy="97.5" rx="18" ry="1.8" fill="rgba(242,207,126,0.16)" />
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

              <p style="margin:0;color:var(--text-frost);font-size:0.88rem;line-height:1.5;">${selected.summary}</p>

              <div class="skill-effect-card">
                <span style="color:var(--aurora-bright);margin-top:1px;">${icon('sparkle', 16)}</span>
                <span>${selected.effectText}</span>
              </div>

              ${
                missingReqs.length > 0
                  ? `<div class="status-banner error" style="font-size:0.79rem;">Requires: ${missingReqs
                      .map((id) => getSkillById(id).name)
                      .join(', ')}</div>`
                  : ''
              }

              <div style="margin-top:auto;display:flex;flex-direction:column;gap:9px;">
                ${
                  isUnlocked
                    ? `<div class="skill-lit-banner">${icon('check', 16)} Ornament Lit &amp; Active</div>`
                    : `<button class="btn btn-brass" data-act="unlock" ${canBuy ? '' : 'disabled'}>
                        ${icon('coin', 16)} Light Ornament · ${selected.costCoins} Coins
                      </button>`
                }
                <div style="font-size:0.74rem;color:var(--text-muted);text-align:center;">
                  Lit Ornaments: ${p.unlockedSkills.length} / ${SKILL_TREE_NODES.length} · 100% Earned via Play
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
