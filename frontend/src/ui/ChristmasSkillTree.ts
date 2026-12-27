import { canUnlockSkill, getSkillById, SKILL_TREE_NODES, type SkillId } from '../data/skills';
import type { ProgressionStore } from '../progression/ProgressionStore';

/**
 * Signature Visual Feature (inspired by visuals/UI/Screenshot 205700):
 * "The Christmas Skill Tree" — unlockable Santa upgrades displayed as glowing ornaments
 * connected by golden garlands on a festive pine tree!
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

    // Build SVG golden garland lines between prerequisites and children
    const linesSvg = SKILL_TREE_NODES.flatMap((node) =>
      node.requires.map((reqId) => {
        const parent = getSkillById(reqId);
        const lit = p.unlockedSkills.includes(node.id) && p.unlockedSkills.includes(parent.id);
        const halfLit = p.unlockedSkills.includes(parent.id);
        const stroke = lit ? '#ffbe3b' : halfLit ? '#38f2d4' : 'rgba(255,255,255,0.22)';
        const width = lit ? 3.5 : 2.2;
        return `<line x1="${parent.x}%" y1="${parent.y}%" x2="${node.x}%" y2="${node.y}%" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" />`;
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
        >
          <span>${node.icon}</span>
        </button>
      `;
    }).join('');

    this.element.innerHTML = `
      <div class="screen-overlay">
        <div class="panel-shell glass-gold">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">🎄 The Christmas Skill Tree</h2>
              <div style="font-size:0.82rem;color:#9eb3d8;">Light up glowing ornaments with Workshop Coins — every upgrade boosts gameplay immediately!</div>
            </div>
            <div style="display:flex;align-items:center;gap:12px;">
              <span class="stat-chip coins" style="font-size:1rem;">🪙 ${p.coins} Coins</span>
              <button class="btn" data-act="back">← Main Menu</button>
            </div>
          </div>

          <div class="skill-tree-layout">
            <div class="pine-tree-stage">
              <svg class="pine-tree-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
                <!-- Stylized layered snowy evergreen tree silhouette -->
                <polygon points="50,6 26,38 74,38" fill="rgba(22, 92, 68, 0.72)" stroke="rgba(124,232,255,0.25)" stroke-width="0.6" />
                <polygon points="50,24 18,64 82,64" fill="rgba(18, 78, 58, 0.78)" stroke="rgba(124,232,255,0.25)" stroke-width="0.6" />
                <polygon points="50,45 10,89 90,89" fill="rgba(14, 62, 48, 0.84)" stroke="rgba(124,232,255,0.25)" stroke-width="0.6" />
                <rect x="45" y="89" width="10" height="9" rx="1.5" fill="#4f311c" />
                ${linesSvg}
              </svg>
              ${nodesHtml}
            </div>

            <div class="skill-inspector">
              <div style="display:flex;align-items:center;gap:12px;">
                <div style="width:52px;height:52px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:1.7rem;background:rgba(255,190,59,0.16);border:2px solid ${selected.color};">
                  ${selected.icon}
                </div>
                <div>
                  <div style="font-size:0.72rem;text-transform:uppercase;color:${selected.color};font-weight:800;">
                    ${selected.branch} Ornament
                  </div>
                  <h3 style="margin:2px 0 0;font-size:1.18rem;">${selected.name}</h3>
                </div>
              </div>

              <p style="margin:0;color:#cbd8f0;font-size:0.88rem;line-height:1.45;">${selected.summary}</p>

              <div style="padding:12px;border-radius:12px;background:rgba(56,242,212,0.1);border:1px solid rgba(56,242,212,0.3);color:#9bf8e8;font-weight:700;font-size:0.86rem;">
                ✨ ${selected.effectText}
              </div>

              ${
                missingReqs.length > 0
                  ? `<div style="font-size:0.8rem;color:#ff99a4;">Requires: ${missingReqs
                      .map((id) => getSkillById(id).name)
                      .join(', ')}</div>`
                  : ''
              }

              <div style="margin-top:auto;display:flex;flex-direction:column;gap:8px;">
                ${
                  isUnlocked
                    ? `<div class="btn btn-aurora" style="cursor:default;color:#04201e;font-weight:800;">✓ Ornament Lit &amp; Active</div>`
                    : `<button class="btn btn-gold" data-act="unlock" ${canBuy ? '' : 'disabled'}>
                        Light Ornament • ${selected.costCoins} Coins
                      </button>`
                }
                <div style="font-size:0.75rem;color:#9eb3d8;text-align:center;">
                  Lit Ornaments: ${p.unlockedSkills.length} / ${SKILL_TREE_NODES.length} (100% Earned via Play)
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
