# QA and Release Checklist

## Core Gameplay (Jam MVP)
- [ ] Live 3D Main Menu loads in <3s with orbiting Aurora Snowflake Village.
- [ ] Chapter 1 (Levels 1–3) and Endless Nightmare launch cleanly and retry cleanly.
- [ ] Arcade sleigh controls feel responsive on desktop (WASD/Arrows/Space/Shift/E) and mobile touch.
- [ ] Ground-projected Ballistic Drop Halo accurately predicts gift landing under wind.
- [ ] Gift types are distinguishable by Color + Shape + Label (Red Star, Green Ribbon, Blue Snowflake, Golden Parol).
- [ ] Chimneys resolve each dropped gift once with Perfect / Good / Near Miss / Wrong / Parol 2x feedback.
- [ ] Krampus foreshadow, chase, Sky-Mines, and Snow Shield stun/banish counterplay work fairly.
- [ ] Procedural Web Audio starts cleanly after user gesture and respects Mute toggle.
- [ ] The Christmas Skill Tree unlocks ornaments and applies real gameplay upgrades immediately.
- [ ] 3D Sleigh Workshop previews and equips Classic, Frostbite, Aurora Clockwork, Shadow, and Parol Star sleighs.
- [ ] Results Screen generates downloadable Nightly Report Card PNG and Copy Score button.

## Mobile & Browser QA
- [ ] Desktop Chrome / Edge (60 FPS).
- [ ] Mobile Android Chrome & Facebook in-app browser (smooth 30+ FPS, touch controls never scroll page).
- [ ] Responsive resize and portrait/landscape orientation handling.
- [ ] Quality toggle (Low / Medium / High) reduces load cleanly on older phones.
- [ ] Tab visibility pause prevents huge `dt` jumps.

## Persistence & Laravel PHP Backend
- [ ] Guest local progress persists safely across reloads with schema validation.
- [ ] Leaderboard works gracefully offline/local when `VITE_API_BASE_URL` is unset.
- [ ] When Laravel API is connected: `GET /api/v1/leaderboard` and `POST /api/v1/leaderboard` pass CORS, rate limiting, and score-bound anti-cheat checks.
- [ ] Post-Jam Sanctum Auth: guest migration is idempotent, coin ledger uses `DB::transaction` + `lockForUpdate()`, emails never leak publicly.

## Release & Jam Entry
- [ ] `npm run typecheck`, `npm test`, and `npm run build` pass with zero errors.
- [ ] Zero blocking console errors across full menu → play → results → skill tree → workshop loop.
- [ ] Deployed live on Vercel and verified on a real phone.
- [ ] Gameplay clip (25–35s) recorded showing Aurora flight, chimney combo, Krampus banish, and Christmas Skill Tree.
- [ ] Posted in App Builders PH group with playable link + `#appbuildersphgamejam2026` well before Dec 30 5:00 PM!
