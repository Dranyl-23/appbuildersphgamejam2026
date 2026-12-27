import { buildFallbackDailyManifest, type DailyManifest } from '../data/bounties';
import type { MissionId } from '../data/missions';
import type { SkillId } from '../data/skills';
import type { SleighId } from '../data/sleighs';
import type { LevelRecord, PlayerProfileState } from './types';

const TOKEN_STORAGE_KEY = 'sdn3d_sanctum_token_v1';

export interface CloudProfilePayload {
  callsign: string;
  xp: number;
  level: number;
  coins: number;
  equipped_sleigh: SleighId;
  unlocked_sleighs: SleighId[];
  unlocked_skills: SkillId[];
  level_records: Partial<Record<MissionId, LevelRecord>>;
}

export interface AuthResponse {
  ok: boolean;
  profile?: CloudProfilePayload;
  claimedBounties?: string[];
  message?: string;
  fieldErrors?: Record<string, string>;
}

/**
 * Laravel Sanctum client for optional Cloud Accounts, Guest Migration,
 * Server-Authoritative Run Sync / Unlocks, and UTC Daily Live-Ops Manifest.
 */
export class CloudAuthService {
  private readonly baseUrl: string;
  private token: string | null = null;

  constructor(baseUrl?: string) {
    const envUrl =
      baseUrl ??
      (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
        ? String(import.meta.env.VITE_API_BASE_URL)
        : '');
    this.baseUrl = envUrl.trim().replace(/\/+$/, '');
    this.token = this.loadStoredToken();
  }

  get isRemoteConfigured(): boolean {
    return this.baseUrl.length > 0;
  }

  get isAuthenticated(): boolean {
    return this.isRemoteConfigured && Boolean(this.token);
  }

  private loadStoredToken(): string | null {
    try {
      return window.localStorage.getItem(TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  }

  private setToken(token: string | null): void {
    this.token = token;
    try {
      if (token) window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
      else window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  private authHeaders(extra?: Record<string, string>): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      ...(extra ?? {})
    };
  }

  async register(params: {
    callsign: string;
    email: string;
    password: string;
    guestProfile: Readonly<PlayerProfileState>;
  }): Promise<AuthResponse> {
    if (!this.isRemoteConfigured) {
      return { ok: false, message: 'Set VITE_API_BASE_URL to connect your Laravel API for Cloud Save.' };
    }
    try {
      const res = await fetch(`${this.baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: this.authHeaders(),
        body: JSON.stringify({
          callsign: params.callsign,
          email: params.email,
          password: params.password,
          guest_snapshot: {
            xp: params.guestProfile.xp,
            coins: params.guestProfile.coins,
            unlocked_skills: params.guestProfile.unlockedSkills,
            unlocked_sleighs: params.guestProfile.unlockedSleighs,
            equipped_sleigh: params.guestProfile.equippedSleigh,
            level_records: params.guestProfile.levelRecords
          }
        })
      });
      const json = (await res.json().catch(() => ({}))) as {
        token?: string;
        profile?: CloudProfilePayload;
        claimed_bounties?: string[];
        message?: string;
        errors?: Record<string, string[]>;
      };
      if (!res.ok || !json.token || !json.profile) {
        const fieldErrors = extractFieldErrors(json.errors);
        return {
          ok: false,
          message: json.message ?? `Registration failed (HTTP ${res.status})`,
          fieldErrors
        };
      }
      this.setToken(json.token);
      return {
        ok: true,
        profile: json.profile,
        claimedBounties: json.claimed_bounties ?? [],
        message: 'Cloud account created & guest progress migrated!'
      };
    } catch {
      return { ok: false, message: 'Cannot reach the Laravel API server right now — continuing in Guest Mode.' };
    }
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    if (!this.isRemoteConfigured) {
      return { ok: false, message: 'Set VITE_API_BASE_URL to connect your Laravel API for Cloud Save.' };
    }
    try {
      const res = await fetch(`${this.baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: this.authHeaders(),
        body: JSON.stringify({ email, password })
      });
      const json = (await res.json().catch(() => ({}))) as {
        token?: string;
        profile?: CloudProfilePayload;
        claimed_bounties?: string[];
        message?: string;
        errors?: Record<string, string[]>;
      };
      if (!res.ok || !json.token || !json.profile) {
        const fieldErrors = extractFieldErrors(json.errors);
        return {
          ok: false,
          message: json.message ?? 'Invalid email or password.',
          fieldErrors
        };
      }
      this.setToken(json.token);
      return {
        ok: true,
        profile: json.profile,
        claimedBounties: json.claimed_bounties ?? [],
        message: 'Signed in & cloud save loaded!'
      };
    } catch {
      return { ok: false, message: 'Cannot reach the Laravel API server right now — continuing in Guest Mode.' };
    }
  }

  async fetchMe(): Promise<AuthResponse> {
    if (!this.isAuthenticated) return { ok: false };
    try {
      const res = await fetch(`${this.baseUrl}/api/v1/auth/me`, {
        headers: this.authHeaders()
      });
      if (res.status === 401) {
        this.setToken(null);
        return { ok: false, message: 'Session expired — switched to Guest Mode.' };
      }
      const json = (await res.json().catch(() => ({}))) as {
        profile?: CloudProfilePayload;
        claimed_bounties?: string[];
      };
      if (!res.ok || !json.profile) return { ok: false };
      return { ok: true, profile: json.profile, claimedBounties: json.claimed_bounties ?? [] };
    } catch {
      return { ok: false };
    }
  }

  async logout(): Promise<void> {
    if (this.isAuthenticated) {
      try {
        await fetch(`${this.baseUrl}/api/v1/auth/logout`, {
          method: 'POST',
          headers: this.authHeaders()
        });
      } catch {
        // Ignore network failure on logout
      }
    }
    this.setToken(null);
  }

  async syncRun(payload: {
    missionId: MissionId;
    victory: boolean;
    score: number;
    durationSec: number;
    deliveries: number;
    perfects: number;
    maxCombo: number;
    krampusBanishes: number;
  }): Promise<CloudProfilePayload | null> {
    if (!this.isAuthenticated) return null;
    const idemKey = `run_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    try {
      const res = await fetch(`${this.baseUrl}/api/v1/progression/sync-run`, {
        method: 'POST',
        headers: this.authHeaders({ 'Idempotency-Key': idemKey }),
        body: JSON.stringify({
          mission_id: payload.missionId,
          victory: payload.victory,
          score: payload.score,
          duration_sec: Math.max(5, Math.round(payload.durationSec)),
          deliveries: payload.deliveries,
          perfects: payload.perfects,
          max_combo: payload.maxCombo,
          krampus_banishes: payload.krampusBanishes
        })
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { profile?: CloudProfilePayload };
      return json.profile ?? null;
    } catch {
      return null;
    }
  }

  async unlockSkillCloud(skillId: SkillId): Promise<CloudProfilePayload | null> {
    if (!this.isAuthenticated) return null;
    try {
      const res = await fetch(`${this.baseUrl}/api/v1/progression/unlock-skill`, {
        method: 'POST',
        headers: this.authHeaders(),
        body: JSON.stringify({ skill_id: skillId })
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { profile?: CloudProfilePayload };
      return json.profile ?? null;
    } catch {
      return null;
    }
  }

  async sleighActionCloud(sleighId: SleighId): Promise<CloudProfilePayload | null> {
    if (!this.isAuthenticated) return null;
    try {
      const res = await fetch(`${this.baseUrl}/api/v1/progression/sleigh`, {
        method: 'POST',
        headers: this.authHeaders(),
        body: JSON.stringify({ sleigh_id: sleighId })
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { profile?: CloudProfilePayload };
      return json.profile ?? null;
    } catch {
      return null;
    }
  }

  async fetchDailyManifest(): Promise<DailyManifest> {
    if (!this.isRemoteConfigured) {
      return buildFallbackDailyManifest();
    }
    try {
      const res = await fetch(`${this.baseUrl}/api/v1/live/daily`, {
        headers: { Accept: 'application/json' }
      });
      if (!res.ok) return buildFallbackDailyManifest();
      const json = (await res.json()) as { data?: DailyManifest };
      return json.data ?? buildFallbackDailyManifest();
    } catch {
      return buildFallbackDailyManifest();
    }
  }

  async claimBountyCloud(bountyId: string): Promise<CloudProfilePayload | null> {
    if (!this.isAuthenticated) return null;
    try {
      const res = await fetch(`${this.baseUrl}/api/v1/live/bounties/claim`, {
        method: 'POST',
        headers: this.authHeaders(),
        body: JSON.stringify({ bounty_id: bountyId })
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { profile?: CloudProfilePayload };
      return json.profile ?? null;
    } catch {
      return null;
    }
  }
}

function extractFieldErrors(errors?: Record<string, string[]>): Record<string, string> | undefined {
  if (!errors || typeof errors !== 'object') return undefined;
  const out: Record<string, string> = {};
  for (const [key, msgs] of Object.entries(errors)) {
    if (Array.isArray(msgs) && msgs.length > 0 && typeof msgs[0] === 'string') {
      out[key] = msgs[0];
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}
