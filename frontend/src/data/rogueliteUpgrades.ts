import type { IconName } from '../ui/icons';

export type RogueliteUpgradeId =
  | 'parol_drones'
  | 'lantaka_spread'
  | 'bibingka_lightning'
  | 'aguinaldo_missiles'
  | 'jose_mari_aura'
  | 'ninong_mode'
  | 'kalesa_inferno'
  | 'simbang_supernova';

export interface RogueliteUpgradeCard {
  id: RogueliteUpgradeId;
  name: string;
  tag: string;
  accent: 'gold' | 'aurora' | 'crimson';
  icon: IconName;
  maxRank: number;
  summary: string;
  flavor: string;
}

export const ROGUELITE_UPGRADES: RogueliteUpgradeCard[] = [
  {
    id: 'parol_drones',
    name: 'San Fernando Parol Drones',
    tag: 'ORBITAL ESCORT',
    accent: 'gold',
    icon: 'parol',
    maxRank: 2,
    summary: 'Summons glowing orbiting Capiz Parol lanterns that auto-zap nearby Shadow Bats, Sky-Mines & Frozen Ice.',
    flavor: '“Pampanga’s finest — now with automated laser beams.”'
  },
  {
    id: 'lantaka_spread',
    name: 'Lantaka Peppermint Cannon',
    tag: 'WEAPON SPREAD',
    accent: 'crimson',
    icon: 'target',
    maxRank: 3,
    summary: 'Upgrades Star Blaster to 3-way → 5-way rapid-fire festive plasma spread (+22% fire rate per rank).',
    flavor: '“Loud enough to wake the whole barangay on Media Noche!”'
  },
  {
    id: 'bibingka_lightning',
    name: 'Bibingka Chain Lightning',
    tag: 'ARC SHOCK',
    accent: 'aurora',
    icon: 'sparkle',
    maxRank: 3,
    summary: 'Star Blaster hits arc crackling aurora lightning across nearby Shadow Bats, Mines & Krampus.',
    flavor: '“Fresh off the clay pot — piping hot & high voltage.”'
  },
  {
    id: 'aguinaldo_missiles',
    name: 'Homing Aguinaldo Missiles',
    tag: 'SEEKER VOLLEY',
    accent: 'gold',
    icon: 'flame',
    maxRank: 3,
    summary: 'Every 3rd blaster shot launches seeking golden star rockets straight at Shadow Bats & Krampus.',
    flavor: '“Crisp ₱1,000 bills couldn’t track targets this fast.”'
  },
  {
    id: 'jose_mari_aura',
    name: 'Jose Mari Chan Fever Aura',
    tag: 'CROWD CONTROL',
    accent: 'gold',
    icon: 'volumeOn',
    maxRank: 3,
    summary: 'Periodic golden melody pulse slows nearby enemies, damages bats & magnetizes XP Stars from afar!',
    flavor: '“Whenever I see girls and boys... Krampus starts running.”'
  },
  {
    id: 'ninong_mode',
    name: 'Ninong Mode: Double Aguinaldo',
    tag: 'SCORE & LOOT',
    accent: 'gold',
    icon: 'gift',
    maxRank: 3,
    summary: '+35% all score multipliers & immediately grants +2 Golden Parol wildcard gifts to your sleigh!',
    flavor: '“Mano po, Ninong! No hiding behind the Christmas tree tonight.”'
  },
  {
    id: 'kalesa_inferno',
    name: 'Kalesa Turbo Inferno',
    tag: 'SPEED & FIRE',
    accent: 'crimson',
    icon: 'sleigh',
    maxRank: 3,
    summary: '+16% flight agility & boosting leaves a blazing Noche Buena fire wake that incinerates chasing bats!',
    flavor: '“Barya lang po sa umaga — turbo boost na sa gabi!”'
  },
  {
    id: 'simbang_supernova',
    name: 'Simbang Gabi Supernova',
    tag: 'HEAL & SHIELD',
    accent: 'aurora',
    icon: 'shield',
    maxRank: 3,
    summary: 'Restores +1 Sleigh Heart & supercharges Snow Shield [E] to shatter ALL nearby Frozen Chimneys!',
    flavor: '“Complete all 9 dawns and nothing in the night sky can touch you.”'
  }
];

export function getRogueliteUpgradeById(id: RogueliteUpgradeId): RogueliteUpgradeCard {
  const found = ROGUELITE_UPGRADES.find((u) => u.id === id);
  if (!found) throw new Error(`Unknown roguelite upgrade: ${id}`);
  return found;
}

export function pickThreeDraftChoices(ranks: Partial<Record<RogueliteUpgradeId, number>>): RogueliteUpgradeCard[] {
  const pool = ROGUELITE_UPGRADES.filter((u) => (ranks[u.id] ?? 0) < u.maxRank);
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, 3);
}
