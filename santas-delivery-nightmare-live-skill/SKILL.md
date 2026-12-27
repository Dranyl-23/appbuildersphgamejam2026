---
name: santas-delivery-nightmare-3d
description: End-to-end product, game design, engineering, Laravel PHP backend, live-operations, QA, and release skill for Santa's Delivery Nightmare 3D, a completely free browser-based 3D Christmas adventure built with Babylon.js, Vite, TypeScript, and Laravel PHP. Use for all work on this project.
---

# Santa's Delivery Nightmare 3D — Complete Engineering Skill

## 1. Product vision

**Title:** Santa's Delivery Nightmare 3D  
**Tagline:** One night. Endless chaos. Every gift matters.

Build a polished, fast-loading, browser-based 3D Christmas adventure where players pilot Santa's sleigh over a glowing winter village, collect gifts, drop them through chimneys using a wind-affected ballistic drop halo, survive blizzards and sky-mines, outsmart and banish Krampus, light up **The Christmas Skill Tree**, customize sleighs in a 3D Workshop, and compete on an Endless Nightmare leaderboard.

Built in two clear horizons:
1. **App Builders PH Holiday Game Jam 2026 MVP (Ship by Dec 28–29 ahead of Dec 30 5:00 PM count):** Zero-friction instant play on mobile & desktop, stylized procedural 3D, Chapter 1 (3 levels), Endless Nightmare, Christmas Skill Tree, 3D Sleigh Workshop (including the **Parol Star Sleigh** & **Golden Parol** bonus houses), procedural Web Audio, Shareable Nightly Report Card, and a clean Laravel PHP Leaderboard API contract.
2. **Post-Jam Live-Service Adventure:** Full 5-chapter campaign, **Laravel Sanctum** player accounts with cloud save & safe guest migration, server-authoritative progression & coin ledger, Daily/Weekly quests via **Laravel Scheduler**, Seasonal Events, and **Filament** Admin Live-Ops.

### Free reward model — non-negotiable
- No paid currency, microtransactions, loot boxes, paid passes, or pay-to-win.
- All gameplay-affecting content, abilities, sleighs, and cosmetics are earned purely through play.

## 2. Product principles

1. **Play first (<3s to fun):** Guest play starts immediately with zero login wall.
2. **Mobile-first & desktop-crisp:** Must play smoothly inside Facebook's mobile in-app browser (Android/iOS) as well as desktop Chrome/Edge.
3. **Skill matters:** Abilities enhance playstyles without replacing steering, wind reading, and delivery timing.
4. **Fair progression:** All rewards earned through gameplay; transparent costs and milestones.
5. **Stylized procedural 3D first:** Cohesive low-poly procedural Babylon.js meshes + emissive glow + aurora sky beat slow, mismatched GLB packs; optional GLB swap-ins can arrive post-jam.
6. **Clean backend boundary:** Simulation never couples directly to HTTP/Laravel; clean service interfaces allow instant offline/local play and seamless Laravel PHP integration.
7. **Server-authoritative progression (live backend):** Once connected to Laravel, the PHP backend validates run bounds, XP, coins, unlocks, and leaderboard submissions.
8. **Content quality over volume:** Ship 3 unforgettable, replayable levels + Endless Nightmare rather than 15 half-finished levels.

## 3. Locked technology direction

| Layer | Technology |
|---|---|
| 3D engine | Babylon.js (tree-shaken ES6 subpath imports from `@babylonjs/core`) |
| Build tool | Vite |
| Language (Frontend) | TypeScript |
| UI | HTML, CSS, TypeScript (no React) |
| Physics | Deterministic custom ballistic model (no heavy Havok WASM bundle) |
| 3D Assets (Jam MVP) | Procedural stylized low-poly Babylon.js meshes + Canvas textures + GlowLayer + ThinInstances |
| 3D Assets (Post-Jam) | Optional optimized GLB / glTF from Blender |
| Audio | Procedural Web Audio API synthesizer (zero-MB download, DMCA-free) |
| Backend Framework | **Laravel (PHP 8.3+)** |
| Authentication (Post-Jam) | **Laravel Sanctum** (token / SPA cookie auth) |
| Database | PostgreSQL or MySQL via **Laravel Eloquent ORM & Migrations** |
| Server Logic & Security | Laravel Controllers, Form Requests, Policies/Gates, DB Transactions, `RateLimiter` |
| Scheduled Live-Ops | **Laravel Scheduler & Queues** (Daily Challenge seeds, Weekly Quest resets) |
| Admin Dashboard (Post-Jam) | **Filament PHP** (role-restricted Live-Ops & leaderboard moderation) |
| Local Cache / Guest Save | LocalStorage (schema-versioned) |
| Frontend Hosting | Vercel |
| Backend Hosting | Laravel Cloud / Forge / Railway / Render / VPS |

Do not introduce React, a second game engine, Havok WASM, or unnecessary heavy dependencies. Use HTML/CSS overlays for HUD, menus, Christmas Skill Tree, and Workshop controls, layered cleanly over the Babylon.js canvas.

## 4. Player access and account journey

### Guest mode (Jam MVP & always available)
- Player launches immediately into a live 3D Aurora Village main menu and plays with one tap.
- Progress (XP, Santa Level, Stars, Coins, unlocked levels, Christmas Skill Tree nodes, equipped sleigh, callsign) saves automatically to versioned LocalStorage.
- For the Endless Nightmare Global Leaderboard, guests only enter a **Santa Callsign** (display nickname) — zero signup friction.

### Registered account (Post-Jam Laravel Sanctum)
- Email/password (and optional Laravel Socialite Google login).
- Email verification, password reset, logout, and account deletion endpoint.
- Cloud save sync across devices.

### Account linking & conflict resolution (Post-Jam)
When a guest registers or signs in to Laravel:
1. Send local guest snapshot with an idempotency key to `POST /api/v1/account/migrate-guest`.
2. Laravel authenticates the user via Sanctum.
3. If server progress is empty, validate bounds and hydrate server tables transactionally.
4. If both exist, return a safe merge preview (keeping max stars, unlocked levels, and union of non-duplicate unlocks) or prompt the user cleanly.
5. Never silently overwrite higher progress.

### Player profile (data minimization)
- `id`, `callsign` (display name), `avatar_id`, `equipped_sleigh_id`, timestamps.
- Never expose `email` in public leaderboard or profile responses.

## 5. Game modes

### Campaign — Chapter 1: The Lost Christmas (Snowflake Village)
**Jam MVP ships 3 handcrafted, escalating levels:**
1. **Level 1 — First Night Out:** Crisp starry aurora, gentle wind, learn arcade sleigh flight, gift gates, ballistic drop halo, and Golden Parol bonuses. (Target: 6 deliveries)
2. **Level 2 — Blizzard Crosswinds:** Swirling snowstorms, strong readable crosswinds shifting the drop arc, floating Skull Sky-Mines over rooftops. (Target: 9 deliveries)
3. **Level 3 — Krampus's Hunt:** Full supernatural night! Krampus stalks Santa with warning telegraphs, shadow-fireballs, and sky-mines — deliver gifts and stun/banish Krampus with Snow Shield Pulse or Boost Flash! (Target: 10 deliveries + survive/banish Krampus)

**Post-Jam Campaign Expansion:**
- Chapter 2: The Frozen Forest
- Chapter 3: The Ice Kingdom
- Chapter 4: Krampus' Territory
- Chapter 5: The Final Christmas Night

### Endless Nightmare (Primary Replay & Leaderboard Mode)
- Available from the start (or immediately alongside Chapter 1) for instant Jam replayability.
- Escalating speed, wind shifts, blizzard waves, sky-mine clusters, Golden Parol streaks, and recurring Krampus hunts.
- Submits validated runs to the **Laravel Leaderboard API** (`POST /api/v1/leaderboard`) with automatic graceful local fallback when offline.

### Daily Challenge & Seasonal Events (Post-Jam)
- Deterministic daily seed generated by Laravel Scheduler; seasonal event manifests with UTC start/end times and safe offline fallback.

## 6. Core gameplay loop & arcade delivery feel

1. Launch directly into the **Live 3D Aurora Main Menu** (camera gently orbiting Santa's sleigh above Snowflake Village).
2. Pick **Campaign Level**, **Endless Nightmare**, **Christmas Skill Tree**, or **Sleigh Workshop**.
3. **Arcade Forward-Cruising Flight:** Sleigh cruises smoothly forward; player steers left/right with banking, climbs/dives within safe altitude lanes, activates **Boost** (`Shift` / button) or **Brake/Stabilize** (`Space` or `S`/button), and triggers **Snow Shield Pulse** (`E` / button).
4. **Gift Collection (3 Bold Types + 1 Wildcard):**
   - 🔴 **Red Star** (Toy Box)
   - 🟢 **Emerald Ribbon** (Candy & Plush)
   - 🔵 **Ice Snowflake** (Magic Book)
   - ⭐ **Golden Parol** (Filipino Christmas star wildcard — fits ANY chimney for **2x points** + restores shield!)
   - Swoop through glowing aerial **Gift Supply Gates** to refill your 6-slot sleigh rack.
5. **Ground-Projected Ballistic Drop Halo:**
   - A live glowing parabolic arc + rooftop landing ring projects ahead of the sleigh using the **exact same ballistic + wind physics** as the dropped gift.
   - Chimneys emit tall vertical color+shape light beacons so players spot targets 100m ahead.
   - When the drop halo overlaps a matching chimney, the ring snaps bright **GOLD** (auto-suggesting the matching gift in your rack, with manual override via `1/2/3` or tap!).
   - Press **Drop Gift** (`Click` / `Space` / big mobile Throw button) to release manually!
6. **Scoring & Combos:**
   - **Perfect Bullseye:** `+500`
   - **Good Delivery:** `+300`
   - **Near Miss:** `+100`
   - **Golden Parol / Noche Buena Bonus House:** `2x` multiplier!
   - **Wrong Gift / Wrong House:** `-150` & resets combo
   - **Krampus Banished (Stun Counterplay):** `+1,500`
   - Consecutive accurate deliveries ramp combo multipliers (`1.5x`, `2x`, `3x`, `4x`) with rising musical chime feedback!
7. **Results & Viral Sharing:**
   - Show Stars (1–3), XP & Santa Level progress, Workshop Coins earned, Callsign Leaderboard rank, and a **Shareable Nightly Report Card** (downloadable PNG + one-click Copy Score text for `#appbuildersphgamejam2026` comments!).

## 7. Krampus & supernatural threats

Krampus phases:
1. **Foreshadow:** Sky shifts crimson-purple, wind howls, chains rattle, Rudolph's red nose pulses rapidly.
2. **Warning:** Clear HUD alert banner + directional indicator.
3. **Chase & Attack:** Krampus swoops alongside/behind the sleigh casting telegraphed shadow projectiles and spawning **Skull Sky-Mines**.
4. **Active Counterplay (Stun / Banish):** Trigger **Snow Shield Pulse** near Krampus OR **Boost-Flash** through a lantern/star ring to shock and banish Krampus for **+1,500 bonus** and a clean recovery window!
5. **Escape:** Relief window with normal aurora sky restored.

All hazards are telegraphed, fair, and non-gory dark fantasy.

## 8. Progression: The Christmas Skill Tree & 3D Sleigh Workshop

### The Christmas Skill Tree (Signature Visual UI)
Displayed as a **glowing Christmas pine tree** where unlockable skills are **ornaments linked by golden garlands**:
- **Rudolph's Radar (Passive):** Brighter chimney beacons & wider Golden Drop Halo snap cues.
- **Candy-Cane Afterburner (Active/Passive):** Longer Boost duration & faster recharge.
- **Gift Magnet (Passive):** Wider pickup radius for aerial Gift Supply Gates.
- **Snow Shield Pulse (Active):** Blocks 1 hit AND emits an ice shockwave that stuns/banishes Krampus and clears nearby Sky-Mines.
- **Precision Ballistics (Passive):** Tighter drop spread & reduced crosswind drift.
- **Golden Parol Blessing (Passive):** Increases Golden Parol wildcards & Noche Buena bonus spawns.
- **Sleigh Capacity+ (Passive):** Expands sleigh gift rack from 6 to 8 slots.
- **Aurora Surge (Ultimate/Passive):** 3+ combo triggers glowing Aurora Speed Aura (+20% score & shield recharge).

Players earn **Workshop Coins** and **Stars** rapidly enough to unlock 2–3 ornaments and a new sleigh within their first 5 minutes of play!

### 3D Sleigh Workshop (Live Turntable Preview)
5 earnable stylized sleighs (zero paid items):
1. **Classic Crimson Sleigh** (Starter — balanced handling & boost)
2. **Frostbite Runner** (Improved blizzard stability & crosswind resistance)
3. **Aurora Clockwork** (Neon aurora glow trails & extended boost charge)
4. **Shadow Stalker** (Sharp banking agility & faster Snow Shield cooldown)
5. **Parol Star Sleigh** (Filipino holiday tribute with spinning glowing capiz-star lantern crests & bonus Parol score aura!)

## 9. Laravel PHP Backend Architecture & Security

### Jam MVP Endpoints (`/api/v1`)
- `GET /api/v1/health` — Backend health check.
- `GET /api/v1/leaderboard?mode=endless&limit=50` — Top validated Endless Nightmare runs (public, returns `callsign`, `score`, `max_combo`, `perfect_deliveries`, `sleigh_id`, `created_at`).
- `POST /api/v1/leaderboard` — Submits a completed run with `callsign`, `mode`, `score`, `duration_sec`, `deliveries`, `perfects`, `max_combo`, `krampus_banishes`, `sleigh_id`, `client_version`. Laravel Form Request + Service validates plausibility bounds (score-per-second ceiling, max possible score from deliveries/bonuses, minimum duration, sanitized callsign, IP rate limiting via `RateLimiter::for('leaderboard')`).

### Post-Jam Laravel Endpoints & Security
- `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/me` (Sanctum).
- `POST /api/v1/account/migrate-guest` (idempotent transactional migration).
- `POST /api/v1/runs/complete` (server-authoritative XP, stars, coins, `coin_ledger` append-only insert).
- `POST /api/v1/skills/unlock` & `POST /api/v1/workshop/unlock` (server verifies coin balance & prerequisites inside `DB::transaction` with `lockForUpdate()`).
- `GET /api/v1/content/manifest` (cached content version, daily seed, active seasonal event in UTC).
- Security rules: Never trust client-supplied XP/coin deltas; use Laravel Form Requests + Policies; strict CORS allowing only the Vercel frontend domain; `Idempotency-Key` header on reward endpoints; never expose `.env` secrets or emails.

## 10. Controls & Accessibility

**Desktop:**
- `A/D` or `Left/Right`: Steer & bank sleigh
- `W/S` or `Up/Down`: Climb / Dive (bounded safe altitude)
- `Space` or `Left Click`: Drop Gift at Ballistic Halo
- `Shift`: Magical Boost
- `E` or `Right Click`: Snow Shield Pulse (blocks hits / banishes Krampus!)
- `1/2/3/4` or `Q`: Optional manual gift slot override (auto-highlights matching chimney gift by default)
- `Esc`: Pause

**Mobile / Touch:**
- Left half floating thumb-pad / virtual joystick: Steer & altitude
- Right-side large ergonomic **DROP GIFT** button (pulses gold when aligned over a matching chimney!)
- Compact **BOOST** and **SHIELD** action buttons with cooldown radial rings
- `touch-action: none` strictly scoped to the game canvas & touch controls

**Accessibility:**
- Every gift type uses distinct **Color + Shape Icon + Text Label** (Star / Ribbon / Snowflake / Parol).
- Quality preset toggle (**Low / Medium / High**) + Mute Audio toggle + Reduced Camera Shake toggle.

## 11. Performance Rules

- Target 60 FPS desktop / 30–60 FPS mid-range Android Chrome.
- Tree-shaken `@babylonjs/core` imports only.
- `ThinInstances` for pine trees, decorative props, and snow clusters; object pooling for gifts, sky-mines, and confetti bursts.
- Clamp `dt <= 0.05` on tab wake; pause simulation cleanly when `document.hidden`.
- Dispose meshes, particle systems, materials, and observers cleanly on scene/run teardown.

## 12. Definition of Done

- Works end to end in desktop & mobile browsers with zero blocking console errors.
- `npm run typecheck`, `npm test`, and `npm run build` all pass.
- No inert UI buttons, no fake/hardcoded broken flows.
- Clean offline/local fallback when Laravel API URL is unconfigured, and validated live sync when connected.
- Jam submission post includes live Vercel URL, short gameplay trailer/screenshots, and `#appbuildersphgamejam2026`.
