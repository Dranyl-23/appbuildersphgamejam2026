export type AppScreen =
  | 'MENU'
  | 'CAMPAIGN_MAP'
  | 'SKILL_TREE'
  | 'WORKSHOP'
  | 'PLAYING'
  | 'PAUSED'
  | 'RESULTS';

export type QualityLevel = 'low' | 'medium' | 'high';

export class GameStateMachine {
  private current: AppScreen = 'MENU';
  private listeners = new Set<(next: AppScreen, prev: AppScreen) => void>();

  get screen(): AppScreen {
    return this.current;
  }

  transition(next: AppScreen): void {
    if (next === this.current) return;
    const prev = this.current;
    this.current = next;
    for (const fn of this.listeners) {
      fn(next, prev);
    }
  }

  onChange(fn: (next: AppScreen, prev: AppScreen) => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
}
