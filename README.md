# Santa's Delivery Nightmare 3D

**One night. Endless chaos. Every gift matters.**  
Built for **App Builders PH Holiday Game Jam 2026** (`#appbuildersphgamejam2026`).

A 100% free, mobile-first 3D browser Christmas adventure powered by **Babylon.js + Vite + TypeScript + Laravel PHP**.

## Features Included (Game Jam MVP)
- **Live 3D Aurora Snowflake Village** — animated Aurora Borealis sky, snow-draped lit cottages, glowing chimney beacons, **Golden Parol** Filipino holiday 2x bonus houses, ThinInstanced snowy pines, and dynamic snow/blizzard/Krampus weather.
- **Arcade Sleigh Flight & Ballistic Drop Halo** — responsive desktop (`WASD/Arrows + Space/Click + Shift + E`) and mobile touch joystick + pulsing Gold Drop button with deterministic wind-affected trajectory preview.
- **Chapter 1 (3 Handcrafted Levels) + Endless Nightmare** — First Night Out, Blizzard Crosswinds, Krampus's Hunt, and infinite escalating Endless Nightmare.
- **Active Krampus Counterplay** — fire **Snow Shield Pulse (`E`)** when Krampus closes in to stun & banish him for `+1,500` bonus points and clear Skull Sky-Mines!
- **The Christmas Skill Tree** — 8 glowing ornament upgrades connected by golden garlands.
- **3D Sleigh Workshop** — live rotating 3D turntable showcasing 5 earnable sleighs: *Classic Crimson*, *Frostbite Runner*, *Aurora Clockwork*, *Shadow Stalker*, and the **Parol Star Sleigh**.
- **Procedural Web Audio Engine** — zero-MB sleigh bells, combo chimes, Krampus horns, and festive dark-fantasy BGM (DMCA-free for Facebook gameplay videos!).
- **Shareable Nightly Report Card & Laravel PHP Leaderboard** — downloadable 1200x630 PNG score card, one-click Copy Score for Facebook comments, local fallback board, and plug-and-play **Laravel PHP** REST integration.

## Quick Start
```bash
npm install
npm run dev
```

## Verification & Production Build
```bash
npm run typecheck
npm test
npm run build
```

## Connecting Your Laravel PHP Backend
See [docs/LARAVEL_API_CONTRACT.md](docs/LARAVEL_API_CONTRACT.md) for the ready-to-paste Laravel migration, Form Request, Controller, routes, and CORS configuration.

Set `VITE_API_BASE_URL` in `.env.local` (or Vercel Environment Variables):
```env
VITE_API_BASE_URL=https://your-laravel-api.example.com
```
Without `VITE_API_BASE_URL`, the game runs seamlessly offline with a clearly labeled local device leaderboard.
