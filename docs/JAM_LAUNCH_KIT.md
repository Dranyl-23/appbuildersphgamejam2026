# App Builders PH Holiday Game Jam 2026 — Launch Kit

**Deadline to remember:** Reactions on your original post in the App Builders PH Facebook group are counted on **December 30 at 5:00 PM PHT**.
**Rule to maximize:** *"Post as early as you can. Posting earlier gives you more time to collect reactions."*

---

## 1. 10-Minute Production Deploy Guide

### Step A — Push Your Local Commits to GitHub
```bash
git push
```
*(You currently have Phases 2, 3, 4, and 5 ready locally on `main`.)*

### Step B — Deploy Backend (`backend/` — Laravel 13 PHP API)
Works out of the box on **Railway**, **Render**, **Fly.io**, or **Coolify** using `backend/Dockerfile` or `backend/nixpacks.toml`:
1. Create a new Web Service pointing to your GitHub repo (`Dranyl-23/appbuildersphgamejam2026`) with **Root Directory = `backend`**.
2. Set these Environment Variables:
   - `APP_NAME="Santa's Delivery Nightmare API"`
   - `APP_ENV=production`
   - `APP_DEBUG=false`
   - `APP_KEY=` *(generate via `php artisan key:generate --show`)*
   - `APP_URL=https://<your-backend-domain>`
   - `DB_CONNECTION=sqlite` *(or attach Railway/Render Postgres and set `DB_CONNECTION=pgsql` + `DB_URL=...`)*
   - `FRONTEND_ALLOWED_ORIGINS=https://<your-game>.vercel.app`
3. Verify live backend health:
   - Open `https://<your-backend-domain>/api/v1/health` → expect `{"status":"ok",...}`
   - Open `https://<your-backend-domain>/api/v1/live/daily` → expect today's UTC Daily Challenge JSON.

### Step C — Deploy Frontend (`frontend/` — Vite + Babylon.js on Vercel)
1. Go to Vercel → **Add New Project** → import `Dranyl-23/appbuildersphgamejam2026`.
2. Set **Root Directory** to `frontend`.
3. Add Environment Variable:
   - `VITE_API_BASE_URL=https://<your-backend-domain>` *(optional — even without it, the game works instantly offline with local device leaderboard!)*
4. Deploy! Test the live Vercel URL on **both desktop Chrome and your phone (inside the Facebook mobile app)**!

---

## 2. 30-Second "Scroll-Stopper" Gameplay Trailer Shot List

Record at **1080p / 60 FPS** (Windows `Win + Alt + R` Xbox Game Bar or OBS) — **vertical or 16:9**, keep total length **25–35 seconds** with in-game audio ON (zero DMCA risk because all music & SFX are 100% procedural Web Audio!):

| Timestamp | Scene to Capture | Why It Hooks Builders |
|---|---|---|
| **0:00–0:04** | **Live 3D Main Menu** orbiting Aurora Snowflake Village → click `🔥 ENDLESS NIGHTMARE` | Immediately proves it's a real 3D WebGL game running in a browser! |
| **0:04–0:11** | **Boost (`Shift`)** with glittering sparkle trails → align **Gold Drop Halo** over a **✦ Golden Parol** cottage → hit `Space` for `+2,000 NOCHE BUENA PAROL!` gold confetti burst! | Instant visual thrill + Filipino Parol surprise! |
| **0:11–0:18** | **Krampus Chase** (sky shifts crimson-violet, shadow orbs flying) → press **`E` Snow Shield Pulse** → expanding 3D **Frost Nova Ring** banishes Krampus (`+1,500 KRAMPUS BANISHED!`) | Best highlight reel moment! |
| **0:18–0:23** | Quick cut to **🎄 The Christmas Skill Tree** — click to light a glowing ornament on the pine tree | Super shareable, memorable UI hook! |
| **0:23–0:27** | Quick cut to **🛠️ 3D Sleigh Workshop** — spin the **✦ Parol Star Sleigh** & **Aurora Clockwork** | Shows craft & progression depth! |
| **0:27–0:32** | **Nightly Report Card** + Global Leaderboard `#1` + text overlay *"Play Free in Browser (Mobile + PC) — Can you beat my score?"* | Calls people directly to play & comment their score cards! |

---

## 3. Ready-to-Post Facebook Captions (App Builders PH)

### Option A — Builder Story + Score Challenge (Recommended!)
> 🎅🛷 **I built a 3D browser Christmas adventure with Babylon.js + Laravel 13 PHP for the Holiday Game Jam!**
>
> Meet **Santa's Delivery Nightmare 3D** — *"One night. Endless chaos. Every gift matters."*
>
> ✨ **Play free right in your browser (Mobile & Desktop, zero login needed):**
> 👉 [YOUR-VERCEL-LINK]
>
> What's inside:
> 🌌 **Live 3D Aurora Snowflake Village** (100% procedural WebGL — loads in ~410 KB gzip!)
> ✦ **Filipino Golden Parol 2x Bonus Houses** & an unlockable **Parol Star Sleigh** (free at 6 Stars!)
> 👹 **Krampus Boss Chases** — don't just dodge, fire **Snow Shield (`E`)** to banish him for `+1,500`!
> 🎄 **The Christmas Skill Tree** — light up glowing ornaments to upgrade Rudolph's Radar, Gift Magnet, and Frost Nova
> 🔥 **Endless Nightmare + Daily Challenge** backed by a **Laravel 13 PHP** anti-cheat Global Leaderboard & optional Sanctum Cloud Save
>
> **How to play:** Steer (`WASD`/Arrows or touch joystick) → line up the glowing **Gold Drop Halo** on a matching chimney → hit `Space` / Tap to drop!
>
> 🏆 **Drop your Nightly Report Card PNG in the comments — can anyone beat my Endless score before Dec 30 5 PM?**
>
> #appbuildersphgamejam2026

### Option B — Ultra-Short Punchy Challenge
> 🎅 **Can you survive Krampus & beat my Endless Nightmare score in 3D?**
>
> Built **Santa's Delivery Nightmare 3D** completely free for the browser (Babylon.js + TypeScript + Laravel 13 PHP) — works on mobile & desktop with zero signup!
>
> 👉 Play here: [YOUR-VERCEL-LINK]
>
> Catch **✦ Golden Parol** bonus houses for 2x points, fire **Snow Shield (`E`)** to banish Krampus, light up **The Christmas Skill Tree**, and unlock the **Parol Star Sleigh**!
>
> Drop your Report Card screenshot below 👇
> #appbuildersphgamejam2026

---

## 4. Final Pre-Post Checklist
- [ ] Push commits (`git push`) and confirm Vercel deploy succeeds with Root Directory = `frontend`.
- [ ] Check Facebook Link Preview Debugger (`https://developers.facebook.com/tools/debug/`) so `og-image.jpg` renders cleanly!
- [ ] Open your live Vercel URL on your own phone to verify mobile touch joystick & load speed.
- [ ] Post your **30s gameplay clip** + live link + **`#appbuildersphgamejam2026`** in App Builders PH ASAP!
- [ ] Set your own legit benchmark score on the live Endless Leaderboard so builders immediately have a target to beat!
