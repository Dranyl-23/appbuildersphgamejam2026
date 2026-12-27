# Technical Architecture — Babylon.js + TypeScript + Laravel PHP

## Stack
- **Frontend:** Babylon.js (tree-shaken `@babylonjs/core`), Vite, TypeScript, HTML/CSS UI, Procedural Web Audio API, LocalStorage, hosted on **Vercel**.
- **Backend:** **Laravel (PHP 8.3+)** REST API, **Laravel Sanctum** (post-jam auth), **Eloquent ORM** + PostgreSQL/MySQL, **Laravel Scheduler & Queues**, **Filament PHP** (post-jam Live-Ops admin).

## Separation of concerns
The 3D simulation never imports HTTP or Laravel specifics directly. All persistence and network calls go through clean interfaces:
- `ProgressionRepository` (LocalStorage guest implementation now; Laravel-synced implementation post-jam).
- `LeaderboardProvider` (`LaravelLeaderboardProvider` hitting `VITE_API_BASE_URL` with automatic offline/local fallback if unconfigured or unreachable).
- `AuthProvider` (Post-jam Sanctum adapter).
- `LiveContentProvider` (Static versioned TypeScript definitions now; cached Laravel `/api/v1/content/manifest` post-jam).

## State machine
`BOOT → MENU → CAMPAIGN_MAP | SKILL_TREE | WORKSHOP | PLAYING → PAUSED | RESULTS`
- Live 3D Snowflake Village renders behind `MENU` (orbiting camera) and switches seamlessly to sleigh gameplay on `PLAYING` with zero page reload.
- Only `PLAYING` advances gameplay simulation; `dt` is clamped to `<= 0.05s`.

## Frontend repository layout

```text
src/
  app/
    main.ts
    Game.ts
    GameConfig.ts
  core/
    EventBus.ts
    GameState.ts
    Clock.ts
  data/
    gifts.ts
    missions.ts
    sleighs.ts
    skills.ts
  audio/
    SoundEngine.ts
  environment/
    SnowflakeVillage.ts
  player/
    SleighBuilder.ts
    FlightController.ts
    CameraController.ts
  gameplay/
    Ballistics.ts
    GiftSystem.ts
    DeliverySystem.ts
    HazardSystem.ts
    RunManager.ts
  enemies/
    KrampusAI.ts
  progression/
    ProgressionStore.ts
  services/
    types.ts
    LocalStorageProgression.ts
    LaravelApiClient.ts
  ui/
    MainMenu.ts
    CampaignMap.ts
    ChristmasSkillTree.ts
    WorkshopUI.ts
    GameHUD.ts
    MobileControls.ts
    ResultsScreen.ts
    ScoreCardGenerator.ts
  styles/
    main.css
docs/
  LARAVEL_API_CONTRACT.md
```

## Ballistic physics (Shared Preview & Projectile)
Deterministic Euler integration shared between `TrajectoryPreview` and dropped gift projectiles:
- `pos += vel * dt`
- `vel += (gravity + windVec) * dt`
- No Havok WASM overhead; guarantees 100% match between the ground-projected Drop Halo and the actual gift landing point.

## Laravel PHP Backend Design

### Phase A — Jam MVP Leaderboard API (Deployable in 15 mins)
Minimal, secure Laravel 11+ API routes (`routes/api.php`):
- `GET /api/v1/health`
- `GET /api/v1/leaderboard` (returns top 50 validated Endless runs, cached 10s via `Cache::remember`)
- `POST /api/v1/leaderboard` (validated by `SubmitLeaderboardRequest` + `LeaderboardValidationService`)

**Server-side anti-cheat checks in Laravel:**
- `callsign`: trimmed, `regex:/^[A-Za-z0-9 _-]{2,20}$/`, profanity filter.
- `duration_sec`: `>= 10` and `<= 3600`.
- `score`: integer `>= 0` and `<= maxPlausibleScore(deliveries, perfects, max_combo, krampus_banishes, duration_sec)`.
- Rate limit: `RateLimiter::for('leaderboard', fn ($req) => Limit::perMinute(10)->by($req->ip()))`.
- Strict CORS in `config/cors.php` whitelisting the Vercel production URL and `http://localhost:5173`.

### Phase B — Post-Jam Live-Service Laravel Schema (Incremental)
- **Identity:** `users` (Laravel default + Sanctum `personal_access_tokens`), `player_profiles` (`user_id`, `callsign`, `avatar_id`, `equipped_sleigh_id`).
- **Progression:** `player_progress` (`santa_level`, `xp_total`, `coin_balance`), `level_completions`, `player_skills`, `player_sleighs`, `player_quests`, `player_achievements`.
- **Economy (Server-Authoritative):** `coin_ledger` (append-only `amount_delta`, `reason`, `reference_id`, `idempotency_key`), `reward_claims` (unique idempotency constraint). All writes wrapped in `DB::transaction()` with `lockForUpdate()`.
- **Competitive & Live-Ops:** `leaderboard_entries`, `content_manifests`, `seasonal_events`.
- **Admin:** Filament PHP panel behind `admin` policy/role with audit log.

## Performance & Deployment
- Tree-shaken `@babylonjs/core` imports; `ThinInstances` for trees & village props; pooled projectiles & snow.
- Quality presets (`Low` / `Medium` / `High`) scaling hardware scaling level & GlowLayer/particle counts.
- Frontend deployed on **Vercel** (`VITE_API_BASE_URL` pointing to Laravel API).
- Laravel deployed on Laravel Cloud / Railway / Render / VPS with HTTPS, PostgreSQL/MySQL, and environment-managed `APP_KEY` / DB credentials.
