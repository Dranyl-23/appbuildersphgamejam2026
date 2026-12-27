# Game Design Document — Santa's Delivery Nightmare 3D

## Game fantasy
Become Santa's last hope on a chaotic dark-fantasy Christmas night. Pilot a glowing sleigh beneath the Aurora Borealis, drop precision gifts into snow-covered chimneys, harness Filipino Parol wildcard magic, outsmart and banish Krampus, and light up The Christmas Skill Tree.

## Core pillars
1. **Snappy arcade flight & ballistic skill** that feels amazing on both phones and desktop.
2. **Readable chaos** — tall chimney beacons, glowing drop halos, telegraphed wind & Krampus cues.
3. **Rapid, rewarding progression** — unlock Christmas Skill Tree ornaments and sleighs within minutes.
4. **Active threat counterplay** — don't just dodge Krampus; shock and banish him for huge combos.
5. **100% free** — zero microtransactions, pay-to-win, or loot boxes.

## Campaign — Chapter 1: The Lost Christmas (Snowflake Village)
**Jam MVP ships 3 tight, high-impact levels:**
- **Level 1: First Flight** — Crisp aurora sky, calm breeze, learn flight, gift supply gates, ballistic drop halo, and Golden Parol bonus chimneys. (Goal: 6 deliveries, 90s)
- **Level 2: Blizzard Crosswinds** — Heavy snowfall, readable crosswind gusts shifting your drop arc, floating Skull Sky-Mines guarding flight lanes. (Goal: 9 deliveries, 105s)
- **Level 3: Krampus's Hunt** — Supernatural red-purple fog rolls in as Krampus stalks Santa with fireballs and sky-mines. Deliver 10 gifts and banish Krampus with Snow Shield Pulse! (Goal: 10 deliveries, 120s)

**Post-Jam Chapters (2–5):**
- Chapter 2: The Frozen Forest (narrow timber corridors & gusts)
- Chapter 3: The Ice Kingdom (crystal arches & telegraphed magical lightning)
- Chapter 4: Krampus' Territory (multi-phase aerial duel)
- Chapter 5: The Final Christmas Night (campaign climax)

## Endless Nightmare (Leaderboard Mode)
- Continuous loop across Snowflake Village with dynamically escalating speed, wind shifts, blizzard fronts, Skull Sky-Mine waves, Golden Parol streaks, and Krampus hunts every ~45 seconds.
- Runs finish when sleigh Integrity hits 0 (3 hits base, expandable/shieldable) or when the player chooses to cash out / finishes their run.
- Submits validated score + callsign to the Laravel PHP Leaderboard API.

## Gifts & Delivery System
- **3 Iconic Gift Types** (Color + Shape + Label):
  1. 🔴 **Red Star** (Toy Box)
  2. 🟢 **Emerald Ribbon** (Plush & Candy)
  3. 🔵 **Ice Snowflake** (Magic Tome)
- **⭐ Golden Parol (Filipino Christmas Star Wildcard):**
  - Rare glowing pickup / special Noche Buena bonus houses hung with a spinning glowing Parol lantern.
  - Fits ANY chimney for **2x delivery points** and recharges Snow Shield!
- **6-Slot Sleigh Rack** (upgradable to 8): Swoop through glowing aerial **Gift Supply Gates** to refill. Smart-assist automatically highlights the gift matching the chimney under your ballistic drop halo (manual `1-4` override always available).
- **Grades & Scoring:**
  - Perfect Bullseye: `+500`
  - Good: `+300`
  - Near Miss: `+100`
  - Wrong Gift / House: `-150` (resets combo)
  - Krampus Banished: `+1,500`
  - Combo Multipliers: `1x → 1.5x → 2x → 3x → 4x`

## The Christmas Skill Tree (Ornament Upgrades)
Visualized as a pine tree lit up by earned Workshop Coins & Stars:
1. **Rudolph's Radar** (Passive) — Stronger chimney light columns & wider Gold Halo lock hint.
2. **Gift Magnet** (Passive) — Pulls nearby aerial Gift Supply Crates into the sleigh.
3. **Candy-Cane Afterburner** (Active+) — +30% Boost duration & faster recharge.
4. **Snow Shield Pulse** (Active) — Larger Krampus stun blast & shorter cooldown.
5. **Precision Ballistics** (Passive) — Cuts crosswind deflection on dropped gifts by 35%.
6. **Parol Blessing** (Passive) — +50% Golden Parol wildcards & Noche Buena bonus houses.
7. **Reinforced Runners** (Passive) — +1 max sleigh integrity heart.
8. **Aurora Surge** (Capstone) — Reaching 3x combo ignites an Aurora Aura (+25% score & passive shield charge).

## 3D Sleigh Workshop
All sleighs earned purely with Workshop Coins / Stars:
- **Classic Crimson** (Starter — balanced)
- **Frostbite Runner** (250 coins — steadier in blizzards)
- **Aurora Clockwork** (500 coins — neon aurora trail & extra boost tank)
- **Shadow Stalker** (750 coins — agile turn rate & faster shield pulse)
- **Parol Star Sleigh** (1,000 coins or 6 Stars — glowing Philippine star-lantern motifs & bonus Golden Parol score!)

## Economy & Fairness
- **XP:** Raises Santa Level (`Lv 1..20+`) and unlocks milestone titles.
- **Workshop Coins:** Earned from every run (deliveries + stars + Krampus banishes), spent in the Christmas Skill Tree and Sleigh Workshop.
- **Stars:** 1–3 per campaign level; unlock milestone sleighs and future chapters.
- Never require paid actions, loot boxes, or punishing grind.
