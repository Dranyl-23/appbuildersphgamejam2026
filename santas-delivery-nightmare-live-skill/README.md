# Santa's Delivery Nightmare 3D — Complete Live-Service Skill Pack

This package defines the product and engineering direction for a free browser-based 3D Christmas adventure with campaign progression, a rapid **App Builders PH Holiday Game Jam 2026** MVP track, and a long-term **Laravel PHP** live-service backend.

## Direction locked

- **Completely free reward model:** no premium currency, microtransactions, loot boxes, paid passes, or pay-to-win.
- **Game Jam MVP first (App Builders PH Holiday Game Jam 2026 — Dec 30, 5:00 PM cutoff):**
  - Stylized procedural low-poly 3D in **Babylon.js** (instant <2s load, mobile-first, no mandatory GLB asset pack).
  - **Live 3D Main Menu** orbiting Aurora-lit Snowflake Village.
  - **Chapter 1: Snowflake Village (3 tight levels)** + **Endless Nightmare** mode.
  - Arcade sleigh flight with **ground-projected ballistic drop halo**, 3 high-contrast gift types + **Golden Parol** Filipino holiday wildcard.
  - **Krampus dynamic chase with active stun/banish counterplay** + floating Skull Sky-Mines + Blizzard/Crosswind weather.
  - **The Christmas Skill Tree** (interactive ornament upgrade tree) + **3D Sleigh Workshop** (Classic, Frostbite, Aurora Neon, Shadow, and **Parol Star Sleigh**).
  - **Shareable Nightly Report Card** (downloadable PNG + copy score) & local-first save wired to a **Laravel PHP** Global Leaderboard API contract.
- **Long-term live-service evolution (Post-Jam):**
  - 5 Campaign chapters, Daily Challenges, Weekly Quests, Seasonal Events.
  - Guest play plus optional **Laravel Sanctum** registration, safe guest-to-account migration, and cloud save.
  - Server-authoritative progression, append-only coin ledger, Laravel Scheduler/Queues, and **Filament** Admin Live-Ops panel.
- **Locked stack:** Babylon.js + Vite + TypeScript + HTML/CSS UI + **Laravel (PHP)** + PostgreSQL/MySQL + Vercel (frontend).

## Package contents

- `SKILL.md` — Main project skill and complete engineering/product requirements.
- `references/GAME_DESIGN.md` — Campaign, levels, arcade delivery, Krampus counterplay, Christmas Skill Tree, Parol bonuses, economy, modes.
- `references/ART_BIBLE.md` — Stylized procedural 3D art direction, palette, Aurora/Snowflake Village, characters, UI.
- `references/TECHNICAL_ARCHITECTURE.md` — Babylon.js + Vite + TS frontend, clean service interfaces, Laravel PHP API/Sanctum/Eloquent/Scheduler architecture, security, deployment.
- `references/LIVE_OPS_AND_CONTENT.md` — Events, content manifests, Laravel Scheduler rotations, Filament Live-Ops operations.
- `references/QA_AND_RELEASE.md` — Gameplay, mobile in-app browser, account, Laravel security, live-ops, release QA.
- `references/AGENT_TASKS.md` — Agent coordination, jam critical path, and scope control.

## Implementation guidance

Build in phases. First deliver the polished **Game Jam MVP** with clean service interfaces and local-first storage plus a ready-to-connect **Laravel PHP API client & contract** (`docs/LARAVEL_API_CONTRACT.md`); then connect the live Laravel leaderboard; post-jam expand into Laravel Sanctum accounts, server-authoritative progression, Chapters 2–5, and Filament Live-Ops.
