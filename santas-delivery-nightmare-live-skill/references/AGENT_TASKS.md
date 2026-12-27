# Agent Task Playbook

## Coordination
Keep shared contracts (`src/data/`, `src/services/types.ts`, `src/core/EventBus.ts`) cleanly typed and single-sourced. Never couple Babylon.js gameplay modules directly to Laravel HTTP calls or DOM markup.

## Critical Path — App Builders PH Game Jam 2026 MVP (Ship by Dec 28–29)
1. Vite + TypeScript + tree-shaken Babylon.js scaffold.
2. Stylized procedural 3D Snowflake Village (Aurora sky, snow, cottages, chimneys, Golden Parol houses, ThinInstanced pines).
3. Stylized Sleigh (5 skins incl. Parol Star) + Santa + Rudolph + arcade flight & damped camera.
4. Gift Supply Gates + 6-slot rack + deterministic Ballistics & ground-projected Drop Halo + chimney scoring & combos.
5. Blizzard/Crosswind weather + Skull Sky-Mines + Krampus chase with Snow Shield stun/banish counterplay.
6. Procedural Web Audio synthesizer (sleigh bells, chimes, wind, Krampus horn, festive BGM).
7. Live 3D Main Menu, Campaign Map (3 levels + Endless), The Christmas Skill Tree, 3D Sleigh Workshop, Mobile Touch Controls.
8. Results screen with Shareable Nightly Report Card PNG + Laravel API client & contract (`docs/LARAVEL_API_CONTRACT.md`).
9. Typecheck, unit tests, production build, deploy to Vercel + connect Laravel Leaderboard API.

## Post-Jam Critical Path (Laravel Live-Service)
1. Laravel Sanctum Auth + `player_profiles` + safe idempotent guest migration.
2. Server-authoritative run completion, XP curve, append-only `coin_ledger`, and skill/sleigh unlock endpoints.
3. Laravel Scheduler for Daily Challenge seeds & Weekly Quest rotations.
4. Filament Admin Live-Ops dashboard & leaderboard moderation.
5. Campaign Chapters 2–5 & optional Blender GLB model upgrades.

## Scope Control (Jam Priority)
Cut before shipping late:
1. Full Sanctum signup/login UI (use Callsign-only leaderboard for Jam).
2. Chapters 2–5.
3. External GLB model imports.
4. Daily/weekly cron rotations.

Never cut:
- Buttery flight + readable ballistic drop halo.
- Instant mobile + desktop playability.
- Krampus showstopper encounter + counterplay.
- The Christmas Skill Tree + Sleigh Workshop visual hook.
- Shareable score card + clean Laravel API contract.
