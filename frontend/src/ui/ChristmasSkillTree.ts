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
 * "The Christmas Skill Tree" — illustrated heirloom snowy evergreen adorned with
 * twinkling fairy-light garlands, wrapped presents beneath the boughs, and hand-blown
 * glass bauble ornaments that ignite with warm golden starlight as you unlock them!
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

    // Glowing magical garland conduits connecting parent & child ornaments (mapped to 500x460 SVG)
    const sx = (pct: number) => pct * 5;
    const sy = (pct: number) => pct * 4.6;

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
            <path d="M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}" fill="none" stroke="rgba(242,207,126,0.45)" stroke-width="7" stroke-linecap="round" filter="url(#softGlow)" />
            <path d="M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}" fill="none" stroke="#fff1bf" stroke-width="2.6" stroke-linecap="round" />
          `;
        }
        if (halfLit) {
          return `
            <path d="M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}" fill="none" stroke="rgba(51,207,185,0.34)" stroke-width="5" stroke-linecap="round" filter="url(#softGlow)" />
            <path d="M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}" fill="none" stroke="#6df5e2" stroke-width="2" stroke-dasharray="5 5" stroke-linecap="round" />
          `;
        }
        return `
          <path d="M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}" fill="none" stroke="rgba(180,206,238,0.22)" stroke-width="1.6" stroke-dasharray="4 5" stroke-linecap="round" />
        `;
      })
    ).join('');

    // Scattered warm twinkling fairy lights nested naturally across the evergreen boughs
    const fairyLights: [number, number, string, number][] = [
      [212, 118, '#ffe799', 2.4],
      [288, 122, '#8ef5e7', 2.2],
      [182, 184, '#ff9c78', 2.5],
      [246, 176, '#ffe799', 2.6],
      [318, 186, '#ffe799', 2.3],
      [152, 248, '#8ef5e7', 2.6],
      [215, 252, '#ffe799', 2.4],
      [284, 246, '#ff9c78', 2.4],
      [348, 250, '#ffe799', 2.6],
      [126, 326, '#ffe799', 2.8],
      [194, 336, '#8ef5e7', 2.4],
      [308, 334, '#ff9c78', 2.5],
      [374, 324, '#ffe799', 2.7],
      [104, 384, '#ff9c78', 2.6],
      [172, 386, '#ffe799', 2.5],
      [330, 386, '#8ef5e7', 2.5],
      [396, 382, '#ffe799', 2.6]
    ];
    const fairySvg = fairyLights
      .map(
        ([fx, fy, col, r], idx) => `
          <circle cx="${fx}" cy="${fy}" r="${r * 2.5}" fill="${col}" opacity="0.24" />
          <circle cx="${fx}" cy="${fy}" r="${r}" fill="${col}" class="tree-fairy-bulb" style="animation-delay:${(idx * 0.27).toFixed(2)}s;" />
        `
      )
      .join('');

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

    const coinsShort = Math.max(0, selected.costCoins - p.coins);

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
              <svg class="pine-tree-svg" viewBox="0 0 500 460" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  <filter id="softGlow" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="3.2" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>

                  <!-- Aurora Borealis Night Sky Backdrop -->
                  <radialGradient id="treeSkyGlow" cx="50%" cy="18%" r="65%">
                    <stop offset="0%" stop-color="rgba(51, 207, 185, 0.24)" />
                    <stop offset="48%" stop-color="rgba(22, 54, 98, 0.22)" />
                    <stop offset="100%" stop-color="rgba(6, 12, 28, 0)" />
                  </radialGradient>

                  <radialGradient id="starCrownHalo" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stop-color="rgba(255, 241, 190, 0.45)" />
                    <stop offset="48%" stop-color="rgba(242, 207, 126, 0.14)" />
                    <stop offset="100%" stop-color="rgba(242, 207, 126, 0)" />
                  </radialGradient>

                  <!-- Rich Layered Deep Pine Bough Gradients -->
                  <linearGradient id="boughShadow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#0b2922" />
                    <stop offset="100%" stop-color="#051412" />
                  </linearGradient>
                  <linearGradient id="boughRich1" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#2c7a5f" />
                    <stop offset="55%" stop-color="#174d3d" />
                    <stop offset="100%" stop-color="#0d3028" />
                  </linearGradient>
                  <linearGradient id="boughRich2" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#256d55" />
                    <stop offset="55%" stop-color="#134235" />
                    <stop offset="100%" stop-color="#0a2721" />
                  </linearGradient>
                  <linearGradient id="boughRich3" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#1e5c48" />
                    <stop offset="60%" stop-color="#0f352b" />
                    <stop offset="100%" stop-color="#071e19" />
                  </linearGradient>
                  <linearGradient id="snowCapGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#eef7ff" />
                    <stop offset="100%" stop-color="#9dc3e6" />
                  </linearGradient>
                  <linearGradient id="snowHillGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#1c355e" />
                    <stop offset="100%" stop-color="#0a162d" />
                  </linearGradient>
                  <linearGradient id="trunkWood" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stop-color="#351d0e" />
                    <stop offset="45%" stop-color="#6b3f20" />
                    <stop offset="100%" stop-color="#2b160a" />
                  </linearGradient>
                </defs>

                <!-- 1. Aurora Sky Curtain & Star Crown Halo -->
                <rect width="500" height="460" fill="url(#treeSkyGlow)" />
                <path d="M -20 96 Q 115 36 245 78 T 520 56 L 520 118 Q 375 142 250 112 T -20 132 Z" fill="rgba(51, 207, 185, 0.1)" />
                <path d="M -20 68 Q 145 12 290 54 T 520 28 L 520 74 Q 360 94 235 66 T -20 92 Z" fill="rgba(142, 118, 255, 0.08)" />
                <circle cx="250" cy="72" r="78" fill="url(#starCrownHalo)" />

                <!-- Gentle falling snowflakes across midnight backdrop -->
                <circle cx="48" cy="44" r="1.8" fill="#e8f3ff" opacity="0.6" />
                <circle cx="118" cy="86" r="1.4" fill="#fff1cc" opacity="0.55" />
                <circle cx="412" cy="52" r="2.1" fill="#e8f3ff" opacity="0.6" />
                <circle cx="458" cy="128" r="1.5" fill="#8ef5e7" opacity="0.5" />
                <circle cx="66" cy="186" r="1.6" fill="#e8f3ff" opacity="0.45" />
                <circle cx="436" cy="224" r="1.8" fill="#fff1cc" opacity="0.48" />
                <circle cx="40" cy="304" r="1.5" fill="#e8f3ff" opacity="0.45" />
                <circle cx="464" cy="316" r="2.0" fill="#e8f3ff" opacity="0.45" />

                <!-- 2. Distant Snowy Village Ridge & Foreground Snowdrift Mound -->
                <path d="M 0 402 Q 110 374 240 392 T 500 384 L 500 460 L 0 460 Z" fill="url(#snowHillGrad)" opacity="0.78" />
                <ellipse cx="250" cy="436" rx="195" ry="26" fill="rgba(200, 224, 252, 0.16)" />
                <ellipse cx="250" cy="434" rx="145" ry="14" fill="rgba(242, 207, 126, 0.14)" />

                <!-- 3. Carved Wooden Tree Trunk & Base Snow Mound -->
                <path d="M 226 392 L 274 392 L 280 436 Q 250 444 220 436 Z" fill="url(#trunkWood)" stroke="rgba(242,207,126,0.22)" stroke-width="1" />

                <!-- 4. Lush 5-Tier Scalloped Evergreen Pine Boughs (Back Shadow + Rich Front Foliage + Soft Snow Tips!) -->
                <!-- Tier 5 (Bottom Wide Boughs) -->
                <path d="M 250 260 C 318 308 386 352 444 396 C 406 410 368 400 340 412 C 306 402 276 416 250 410 C 224 416 194 402 160 412 C 132 400 94 410 56 396 C 114 352 182 308 250 260 Z" fill="url(#boughShadow)" />
                <path d="M 250 250 C 312 296 378 340 432 388 C 396 398 364 384 334 398 C 302 384 274 402 250 394 C 226 402 198 384 166 398 C 136 384 104 398 68 388 C 122 340 188 296 250 250 Z" fill="url(#boughRich3)" stroke="rgba(160,210,235,0.2)" stroke-width="1" />
                <path d="M 88 370 Q 108 378 128 366 Q 112 384 82 384 Z M 372 366 Q 392 378 412 370 L 418 384 Q 388 384 372 366 Z" fill="url(#snowCapGrad)" opacity="0.72" />

                <!-- Tier 4 -->
                <path d="M 250 198 C 308 242 362 284 408 330 C 374 342 342 330 314 342 C 288 332 268 346 250 340 C 232 346 212 332 186 342 C 158 330 126 342 92 330 C 138 284 192 242 250 198 Z" fill="url(#boughShadow)" />
                <path d="M 250 190 C 304 234 356 274 398 320 C 366 330 338 318 310 330 C 286 318 268 334 250 326 C 232 334 214 318 190 330 C 162 318 134 330 102 320 C 144 274 196 234 250 190 Z" fill="url(#boughRich2)" stroke="rgba(180,224,248,0.22)" stroke-width="1" />
                <path d="M 118 304 Q 136 312 154 302 Q 138 318 112 317 Z M 346 302 Q 364 312 382 304 L 388 317 Q 362 318 346 302 Z" fill="url(#snowCapGrad)" opacity="0.78" />

                <!-- Tier 3 -->
                <path d="M 250 140 C 296 180 340 218 374 260 C 344 270 318 260 296 270 C 276 262 264 274 250 268 C 236 274 224 262 204 270 C 182 260 156 270 126 260 C 160 218 204 180 250 140 Z" fill="url(#boughShadow)" />
                <path d="M 250 132 C 292 172 334 210 364 250 C 336 260 314 248 292 258 C 274 248 262 262 250 256 C 238 262 226 248 208 258 C 186 248 164 260 136 250 C 166 210 208 172 250 132 Z" fill="url(#boughRich2)" stroke="rgba(195,232,255,0.24)" stroke-width="1" />
                <path d="M 150 236 Q 168 244 184 234 Q 170 250 146 248 Z M 316 234 Q 332 244 350 236 L 354 248 Q 330 250 316 234 Z" fill="url(#snowCapGrad)" opacity="0.8" />

                <!-- Tier 2 -->
                <path d="M 250 86 C 284 122 318 156 340 192 C 316 200 296 190 278 198 C 264 192 258 202 250 198 C 242 202 236 192 222 198 C 204 190 184 200 160 192 C 182 156 216 122 250 86 Z" fill="url(#boughRich1)" stroke="rgba(210,238,255,0.26)" stroke-width="1" />
                <path d="M 172 180 Q 186 187 200 179 Q 188 192 168 191 Z M 300 179 Q 314 187 328 180 L 332 191 Q 312 192 300 179 Z" fill="url(#snowCapGrad)" opacity="0.82" />

                <!-- Tier 1 (Tree Crown Spire) -->
                <path d="M 250 42 C 272 74 294 106 312 134 C 292 142 276 134 264 140 C 256 136 254 143 250 140 C 246 143 244 136 236 140 C 224 134 208 142 188 134 C 206 106 228 74 250 42 Z" fill="url(#boughRich1)" stroke="rgba(225,244,255,0.34)" stroke-width="1" />

                <!-- 5. Draped Golden Tinsel Garland Swags across the Evergreen Boughs -->
                <path d="M 196 128 Q 250 152 304 128" fill="none" stroke="rgba(242, 207, 126, 0.34)" stroke-width="2.2" stroke-linecap="round" />
                <path d="M 166 186 Q 250 220 334 186" fill="none" stroke="rgba(242, 207, 126, 0.34)" stroke-width="2.4" stroke-linecap="round" />
                <path d="M 138 248 Q 250 290 362 248" fill="none" stroke="rgba(242, 207, 126, 0.32)" stroke-width="2.6" stroke-linecap="round" />
                <path d="M 104 318 Q 250 366 396 318" fill="none" stroke="rgba(242, 207, 126, 0.3)" stroke-width="2.8" stroke-linecap="round" />

                <!-- 6. Miniature Wrapped Holiday Presents Nestled Under the Tree! -->
                <!-- Left Crimson Gift -->
                <rect x="164" y="408" width="32" height="24" rx="2.5" fill="#b82032" stroke="rgba(255,241,204,0.38)" stroke-width="1" />
                <rect x="162" y="404" width="36" height="6" rx="1.5" fill="#cf2a3c" />
                <rect x="177" y="404" width="6" height="28" fill="#f2cf7e" />
                <rect x="164" y="417" width="32" height="4" fill="#f2cf7e" />
                <!-- Left Small Gold Gift -->
                <rect x="200" y="415" width="22" height="18" rx="2" fill="#d49d3d" stroke="rgba(255,245,214,0.45)" stroke-width="0.9" />
                <rect x="209" y="415" width="4" height="18" fill="#b82032" />
                <!-- Right Sapphire Gift -->
                <rect x="282" y="410" width="34" height="24" rx="2.5" fill="#1d5fb8" stroke="rgba(220,240,255,0.4)" stroke-width="1" />
                <rect x="280" y="406" width="38" height="6" rx="1.5" fill="#2c75d4" />
                <rect x="296" y="406" width="6" height="28" fill="#e8f3ff" />
                <!-- Right Small Emerald Gift -->
                <rect x="320" y="416" width="22" height="17" rx="2" fill="#1c7a4e" stroke="rgba(255,241,204,0.35)" stroke-width="0.9" />
                <rect x="329" y="416" width="4" height="17" fill="#f2cf7e" />

                <!-- 7. Twinkling Warm Fairy Lights & Magical Prerequisite Garland Conduits -->
                ${fairySvg}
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
