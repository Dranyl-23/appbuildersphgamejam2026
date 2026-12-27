export type SkillId =
  | 'rudolph_radar'
  | 'gift_magnet'
  | 'afterburner'
  | 'snow_shield_pulse'
  | 'precision_ballistics'
  | 'parol_blessing'
  | 'reinforced_runners'
  | 'aurora_surge';

export interface SkillNodeDefinition {
  id: SkillId;
  name: string;
  branch: 'pilot' | 'giftmaster' | 'guardian' | 'capstone';
  icon: string;
  color: string;
  costCoins: number;
  requires: SkillId[];
  /** Percentage coordinates inside the Christmas Tree SVG/overlay (0..100) */
  x: number;
  y: number;
  summary: string;
  effectText: string;
}

export const SKILL_TREE_NODES: SkillNodeDefinition[] = [
  {
    id: 'rudolph_radar',
    name: "Rudolph's Radar",
    branch: 'giftmaster',
    icon: '🔴',
    color: '#ff4757',
    costCoins: 80,
    requires: [],
    x: 50,
    y: 84,
    summary: 'Rudolph’s glowing nose illuminates chimney drop zones.',
    effectText: '+28% Gold Halo lock radius & brighter chimney beacons'
  },
  {
    id: 'gift_magnet',
    name: 'Gift Magnet',
    branch: 'giftmaster',
    icon: '🧲',
    color: '#22d97b',
    costCoins: 140,
    requires: ['rudolph_radar'],
    x: 27,
    y: 67,
    summary: 'Pulls nearby aerial Gift Supply Crates directly into your sled.',
    effectText: '+60% Gift Gate pickup radius & +2 gift slots (8 max)'
  },
  {
    id: 'afterburner',
    name: 'Candy-Cane Afterburner',
    branch: 'pilot',
    icon: '🔥',
    color: '#ff9f43',
    costCoins: 140,
    requires: ['rudolph_radar'],
    x: 73,
    y: 67,
    summary: 'Supercharges your sleigh boosters with peppermint magic.',
    effectText: '+35% Boost duration & +30% faster recharge'
  },
  {
    id: 'snow_shield_pulse',
    name: 'Frost Nova Pulse',
    branch: 'guardian',
    icon: '🛡️',
    color: '#38c8ff',
    costCoins: 180,
    requires: ['rudolph_radar'],
    x: 50,
    y: 58,
    summary: 'Expands Snow Shield into a radial pulse that shocks Krampus.',
    effectText: '-25% Shield cooldown & +40% Krampus stun shockwave radius'
  },
  {
    id: 'precision_ballistics',
    name: 'Precision Ballistics',
    branch: 'giftmaster',
    icon: '🎯',
    color: '#38f2d4',
    costCoins: 240,
    requires: ['gift_magnet'],
    x: 32,
    y: 44,
    summary: 'Weighted magical ribbons cut clean through freezing crosswinds.',
    effectText: '-40% crosswind deflection on dropped gifts'
  },
  {
    id: 'parol_blessing',
    name: 'Parol Blessing',
    branch: 'pilot',
    icon: '✦',
    color: '#ffbe3b',
    costCoins: 240,
    requires: ['afterburner'],
    x: 68,
    y: 44,
    summary: 'Festive Filipino star lanterns bless your night route.',
    effectText: '+60% Golden Parol wildcards & Noche Buena 2x houses'
  },
  {
    id: 'reinforced_runners',
    name: 'Reinforced Runners',
    branch: 'guardian',
    icon: '❤️',
    color: '#ff5277',
    costCoins: 280,
    requires: ['snow_shield_pulse'],
    x: 50,
    y: 34,
    summary: 'Enchanted steel runners absorb an extra supernatural collision.',
    effectText: '+1 Max Sleigh Heart (4 Hearts total)'
  },
  {
    id: 'aurora_surge',
    name: 'Aurora Star Capstone',
    branch: 'capstone',
    icon: '⭐',
    color: '#ffe066',
    costCoins: 420,
    requires: ['precision_ballistics', 'parol_blessing', 'reinforced_runners'],
    x: 50,
    y: 16,
    summary: 'Crown the tree! Reaching 3x combo ignites an Aurora Aura.',
    effectText: '+25% all delivery score at 3x+ combo & faster Shield recharge'
  }
];

export function getSkillById(id: SkillId): SkillNodeDefinition {
  const found = SKILL_TREE_NODES.find((n) => n.id === id);
  if (!found) {
    throw new Error(`Unknown skill id: ${id}`);
  }
  return found;
}

export function canUnlockSkill(skillId: SkillId, unlocked: SkillId[], coins: number): boolean {
  if (unlocked.includes(skillId)) return false;
  const node = getSkillById(skillId);
  if (coins < node.costCoins) return false;
  return node.requires.every((req) => unlocked.includes(req));
}
