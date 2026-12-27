# Santa's Delivery Nightmare 3D

**One night. Endless chaos. Every gift matters.**  
Built for **App Builders PH Holiday Game Jam 2026** (`#appbuildersphgamejam2026`).

A 100% free, mobile-first 3D browser Christmas adventure organized with a clean separation between **frontend** (`frontend/` — Babylon.js + Vite + TypeScript) and **backend** (`backend/` — Laravel 13 PHP API).

## Project Structure
```text
├── frontend/                              # Vite + TypeScript + Babylon.js 3D game
│   ├── src/
│   ├── tests/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   └── vercel.json
├── backend/                               # Laravel 13 PHP Leaderboard & Live-Ops API
│   ├── app/
│   ├── config/
│   ├── database/
│   ├── routes/
│   └── tests/
├── docs/                                  # API contract & architecture notes
└── santas-delivery-nightmare-live-skill/  # Engineering & design skill pack
```

## Features Included (Game Jam MVP)
- **Live 3D Aurora Snowflake Village** — animated Aurora Borealis sky, snow-draped lit cottages, wind-drifting chimney smoke, glowing Victorian street lamps, giant illuminated plaza Christmas trees, **✦ Golden Parol** Filipino holiday 2x bonus houses, ThinInstanced snowy pines, and dynamic snow/blizzard/Krampus weather.
- **Arcade Sleigh Flight & Ballistic Drop Halo** — responsive desktop (`WASD/Arrows + Space/Click + Shift + E`) and mobile touch joystick + pulsing Gold Drop button with deterministic wind-affected trajectory preview, sparkle runner trails, and live chimney lock-on cues.
- **Chapter 1 (3 Handcrafted Levels) + Endless Nightmare** — First Night Out, Blizzard Crosswinds, Krampus's Hunt, and infinite escalating Endless Nightmare.
- **Active Krampus Counterplay** — fire **Snow Shield Pulse (`E`)** when Krampus closes in to unleash an expanding 3D Frost Nova ring, banish him for `+1,500`, and clear Skull Sky-Mines!
- **The Christmas Skill Tree** — 8 glowing ornament upgrades connected by golden garlands.
- **3D Sleigh Workshop** — live rotating 3D turntable showcasing 5 earnable sleighs: *Classic Crimson*, *Frostbite Runner*, *Aurora Clockwork*, *Shadow Stalker*, and the **Parol Star Sleigh**.
- **Procedural Web Audio Engine** — zero-MB sleigh bells, combo chimes, Krampus horns, and festive dark-fantasy BGM (DMCA-free for Facebook gameplay videos!).
- **Shareable Nightly Report Card & Laravel PHP Global Leaderboard** — downloadable 1200x630 PNG score card, one-click Copy Score for Facebook comments, local fallback board, and validated **Laravel 13 PHP** REST API (`backend/`).

## Local Development

### 1. Frontend (`frontend/` — Vite + Babylon.js)
```bash
cd frontend
npm install
npm run dev
```
Create `frontend/.env.local` to connect Vite to your local Laravel API:
```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```
*(Without `VITE_API_BASE_URL`, the game runs cleanly offline with a local device leaderboard.)*

### 2. Backend (`backend/` — Laravel 13 PHP API)
```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate
php artisan serve --port=8000
```

## Verification & Tests
```bash
# Frontend typecheck, Vitest unit tests, and production build
cd frontend
npm run typecheck
npm test
npm run build

# Laravel PHPUnit feature tests (anti-cheat, validation, ranking, stats)
cd ../backend
php vendor/bin/phpunit
```

## Production Deployment
- **Frontend (Vercel):** Import this repo on Vercel, set **Root Directory** to `frontend`, and set `VITE_API_BASE_URL=https://your-laravel-api.example.com`.
- **Backend (Laravel Cloud / Railway / Render / VPS):** Deploy `backend/`, run `php artisan migrate --force`, and set `FRONTEND_ALLOWED_ORIGINS=https://your-game.vercel.app` in `backend/.env`. See [docs/LARAVEL_API_CONTRACT.md](docs/LARAVEL_API_CONTRACT.md) for full endpoint specs.
