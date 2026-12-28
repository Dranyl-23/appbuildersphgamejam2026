import type { GiftKind } from '../data/gifts';
import type { MissionId } from '../data/missions';
import type { RogueliteUpgradeCard, RogueliteUpgradeId } from '../data/rogueliteUpgrades';

export type DeliveryGrade = 'perfect' | 'good' | 'near_miss' | 'wrong' | 'miss' | 'blocked_ice';

export interface RadarBlip {
  /** Normalized -1..1 relative to Santa's forward-up radar frame */
  rx: number;
  ry: number;
  kind: 'house_red' | 'house_green' | 'house_blue' | 'house_parol' | 'house_frozen' | 'jeepney' | 'ring' | 'bat' | 'krampus';
}

export interface RunSummary {
  missionId: MissionId;
  victory: boolean;
  score: number;
  deliveries: number;
  perfects: number;
  parolDeliveries: number;
  maxCombo: number;
  krampusBanishes: number;
  durationSec: number;
  starsEarned: number;
  coinsEarned: number;
  xpEarned: number;
  leveledUp: boolean;
  newLevel: number;
  isNewBest: boolean;
}

export interface HudSnapshot {
  missionTitle: string;
  isEndless: boolean;
  wave: number;
  spiritLevel: number;
  spiritXpRatio: number; // 0..1 progress to next Mid-Run Roguelite Draft!
  activeUpgradesCount: number;
  score: number;
  combo: number;
  comboMult: number;
  comboTimerRatio: number;
  deliveries: number;
  targetDeliveries: number;
  timeRemainingSec: number;
  elapsedSec: number;
  hearts: number;
  maxHearts: number;
  boostCharge: number;
  boostActive: boolean;
  shieldCooldownRatio: number;
  shieldActive: boolean;
  barrelRollCooldownRatio: number;
  barrelRollActive: boolean;
  feverCharge: number;
  feverActive: boolean;
  lowAltitudeDare: boolean;
  reticleLocked: boolean;
  reticleTargetLabel: string | null;
  windX: number;
  weatherLabel: string;
  inventory: GiftKind[];
  selectedSlot: number;
  lockedTargetKind: GiftKind | null;
  lockedTargetIsParol: boolean;
  lockedTargetFrozen: boolean;
  lockedTargetUrgent: boolean;
  lockedTargetExpress: boolean;
  krampusState: 'dormant' | 'foreshadow' | 'warning' | 'chasing' | 'staggered' | 'stunned';
  krampusThreatRatio: number;
  krampusHpRatio: number;
  krampusPhaseNum: 1 | 2 | 3;
  krampusBeamWarning: boolean;
  canBanishKrampus: boolean;
  radarBlips: RadarBlip[];
}

export interface DraftOfferPayload {
  spiritLevel: number;
  choices: RogueliteUpgradeCard[];
  ranks: Partial<Record<RogueliteUpgradeId, number>>;
}

export interface GameEvents {
  'hud:update': HudSnapshot;
  'feedback:toast': { text: string; subtext?: string; tone: 'gold' | 'ice' | 'crimson' | 'emerald' };
  'draft:offer': DraftOfferPayload;
  'run:finished': RunSummary;
  'progression:changed': void;
}

type Handler<T> = (payload: T) => void;

export class EventBus {
  private listeners = new Map<keyof GameEvents, Set<Handler<unknown>>>();

  on<K extends keyof GameEvents>(event: K, handler: Handler<GameEvents[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as Handler<unknown>);
    return () => {
      set?.delete(handler as Handler<unknown>);
    };
  }

  emit<K extends keyof GameEvents>(event: K, payload: GameEvents[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      fn(payload);
    }
  }
}
