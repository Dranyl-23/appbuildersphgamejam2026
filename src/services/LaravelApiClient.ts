import type {
  LeaderboardEntry,
  LeaderboardProvider,
  LeaderboardResult,
  LeaderboardSubmission
} from './types';
import type { SleighId } from '../data/sleighs';

const LOCAL_BOARD_KEY = 'sdn3d_local_leaderboard_v1';

interface LaravelLeaderboardRow {
  id: string | number;
  callsign: string;
  score: number;
  deliveries: number;
  perfects: number;
  max_combo: number;
  krampus_banishes: number;
  sleigh_id: SleighId;
  created_at: string;
}

export function sanitizeCallsign(input: string): string {
  const cleaned = input.replace(/[^A-Za-z0-9 _-]/g, '').trim().slice(0, 20);
  return cleaned.length >= 2 ? cleaned : 'SantaPH';
}

export function computeMaxPlausibleScore(sub: LeaderboardSubmission): number {
  const deliveryCap = Math.max(1, sub.deliveries) * 500 * 4 * 2.5 + 1500;
  const banishCap = Math.max(0, sub.krampusBanishes) * 2000;
  const timeCap = Math.max(30, sub.durationSec) * 450;
  return Math.min(deliveryCap + banishCap, timeCap + banishCap);
}

/**
 * Connects cleanly to the Laravel PHP API (`VITE_API_BASE_URL/api/v1/leaderboard`)
 * and gracefully falls back to a clearly-labeled Local Device Leaderboard when
 * the Laravel API URL is not yet configured or unreachable.
 */
export class LaravelApiClient implements LeaderboardProvider {
  private readonly baseUrl: string;

  constructor(baseUrl?: string) {
    const envUrl =
      baseUrl ??
      (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
        ? String(import.meta.env.VITE_API_BASE_URL)
        : '');
    this.baseUrl = envUrl.trim().replace(/\/+$/, '');
  }

  get isRemoteConfigured(): boolean {
    return this.baseUrl.length > 0;
  }

  private loadLocalEntries(): LeaderboardEntry[] {
    try {
      const raw = window.localStorage.getItem(LOCAL_BOARD_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as LeaderboardEntry[]) : [];
    } catch {
      return [];
    }
  }

  private saveLocalEntry(sub: LeaderboardSubmission): void {
    const entries = this.loadLocalEntries();
    const entry: LeaderboardEntry = {
      id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      callsign: sanitizeCallsign(sub.callsign),
      score: Math.max(0, Math.floor(sub.score)),
      deliveries: Math.max(0, Math.floor(sub.deliveries)),
      perfects: Math.max(0, Math.floor(sub.perfects)),
      maxCombo: Math.max(0, Math.floor(sub.maxCombo)),
      krampusBanishes: Math.max(0, Math.floor(sub.krampusBanishes)),
      sleighId: sub.sleighId,
      createdAt: new Date().toISOString(),
      source: 'local'
    };
    entries.push(entry);
    entries.sort((a, b) => b.score - a.score);
    try {
      window.localStorage.setItem(LOCAL_BOARD_KEY, JSON.stringify(entries.slice(0, 30)));
    } catch {
      // Ignore storage quota errors
    }
  }

  async fetchTop(limit = 20): Promise<LeaderboardResult> {
    if (!this.isRemoteConfigured) {
      return {
        entries: this.loadLocalEntries().slice(0, limit),
        mode: 'local',
        note: 'Device Board (Set VITE_API_BASE_URL to connect your Laravel PHP Global Leaderboard)'
      };
    }

    try {
      const res = await fetch(
        `${this.baseUrl}/api/v1/leaderboard?mode=endless&limit=${encodeURIComponent(limit)}`,
        {
          headers: { Accept: 'application/json' }
        }
      );
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const payload = (await res.json()) as { data?: LaravelLeaderboardRow[] };
      const rows = Array.isArray(payload.data) ? payload.data : [];
      const entries: LeaderboardEntry[] = rows.map((row) => ({
        id: String(row.id),
        callsign: row.callsign,
        score: Number(row.score),
        deliveries: Number(row.deliveries),
        perfects: Number(row.perfects),
        maxCombo: Number(row.max_combo),
        krampusBanishes: Number(row.krampus_banishes),
        sleighId: row.sleigh_id,
        createdAt: row.created_at,
        source: 'laravel'
      }));
      return {
        entries,
        mode: 'laravel',
        note: 'Live Laravel PHP Global Leaderboard'
      };
    } catch {
      return {
        entries: this.loadLocalEntries().slice(0, limit),
        mode: 'local',
        note: 'Offline Fallback — showing local device scores'
      };
    }
  }

  async submitRun(
    submission: LeaderboardSubmission
  ): Promise<{ accepted: boolean; mode: 'laravel' | 'local'; message?: string }> {
    const cleanSub: LeaderboardSubmission = {
      ...submission,
      callsign: sanitizeCallsign(submission.callsign),
      score: Math.max(0, Math.floor(submission.score)),
      durationSec: Math.max(1, Math.round(submission.durationSec))
    };

    // Always mirror locally so the player never loses their personal best
    this.saveLocalEntry(cleanSub);

    if (!this.isRemoteConfigured) {
      return {
        accepted: true,
        mode: 'local',
        message: 'Saved to local device board'
      };
    }

    try {
      const res = await fetch(`${this.baseUrl}/api/v1/leaderboard`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({
          callsign: cleanSub.callsign,
          mode: cleanSub.mode,
          score: cleanSub.score,
          duration_sec: cleanSub.durationSec,
          deliveries: cleanSub.deliveries,
          perfects: cleanSub.perfects,
          max_combo: cleanSub.maxCombo,
          krampus_banishes: cleanSub.krampusBanishes,
          sleigh_id: cleanSub.sleighId,
          client_version: cleanSub.clientVersion
        })
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { message?: string };
        return {
          accepted: false,
          mode: 'local',
          message: err.message ?? `Server rejected submission (HTTP ${res.status}); saved locally.`
        };
      }
      return {
        accepted: true,
        mode: 'laravel',
        message: 'Score verified & posted to Global Leaderboard!'
      };
    } catch {
      return {
        accepted: true,
        mode: 'local',
        message: 'Laravel API unreachable — saved locally!'
      };
    }
  }
}
