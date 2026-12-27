import type { GiftKind } from '../data/gifts';
import type { MissionId } from '../data/missions';

export type DeliveryGrade = 'perfect' | 'good' | 'near_miss' | 'wrong' | 'miss' | 'blocked_ice';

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
  score: number;
  combo: number;
  comboMult: number;
  comboTimerRatio: number; // 0..1 depleting urgency bar
  deliveries: number;
  targetDeliveries: number;
  timeRemainingSec: number;
  elapsedSec: number;
  hearts: number;
  maxHearts: number;
  boostCharge: number; // 0..1
  boostActive: boolean;
  shieldCooldownRatio: number; // 0 = ready, 1 = full cooldown
  shieldActive: boolean;
  barrelRollCooldownRatio: number; // 0 = ready, 1 = full cooldown
  barrelRollActive: boolean;
  feverCharge: number; // 0..1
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
  krampusThreatRatio: number; // 0..1
  krampusHpRatio: number; // 0..1
  krampusPhaseNum: 1 | 2 | 3;
  krampusBeamWarning: boolean;
  canBanishKrampus: boolean;
}

export interface GameEvents {
  'hud:update': HudSnapshot;
  'feedback:toast': { text: string; subtext?: string; tone: 'gold' | 'ice' | 'crimson' | 'emerald' };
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
