# Art Bible — Santa's Delivery Nightmare 3D

## Art direction
Cinematic stylized low-poly 3D Christmas adventure with dark-fantasy tension and glowing magical contrast. Inspired by the workspace reference boards in `visuals/UI` and `visuals/Items`: warm snow-draped villages under dancing Aurora Borealis ribbons, expressive heroic Santa, glowing-nose Rudolph, and ominous non-gory Krampus.

## Palette roles
- **Midnight Navy / Deep Indigo (`#080f24`, `#101d42`):** Night sky, distant snow peaks, translucent HUD glass.
- **Christmas Crimson (`#d92638`, `#ff3b4e`):** Santa's coat, Classic sleigh, red gift beacons.
- **Golden Amber (`#ffbe3b`, `#ffd97d`):** Lit cottage windows, Parol star lanterns, ballistic drop halo lock, Perfect bursts, coins.
- **Aurora Teal / Ice Cyan (`#38f2d4`, `#7ce8ff`):** Aurora Borealis sky ribbons, snow/frost highlights, Frostbite & Aurora sleighs.
- **Supernatural Violet / Crimson (`#a824ff`, `#ff2a6d`):** Krampus aura, warning vignette, Skull Sky-Mine glow.

## Stylized Procedural 3D Pipeline (Jam MVP)
Because the Jam MVP ships without external `.glb` downloads, every 3D prop is composed from clean stylized Babylon.js low-poly geometry with cohesive PBR/Standard emissive materials and a restrained `GlowLayer`:
- **Sleigh:** Curved red-lacquered hull, golden scroll runners, rear gift rack visually showing stocked gift boxes, warm twin front lanterns, and variant accents (Ice crystals for Frostbite, neon gears/rails for Aurora Clockwork, glowing 5-point Philippine Parol crests for Parol Star Sleigh!).
- **Santa:** Bold stylized heroic silhouette with goggles/hat tassel, flowing white beard, red/cream trim coat, animated leaning into turns and arm-toss motion on gift drop.
- **Rudolph & Lead Reindeer:** Clean low-poly galloping reindeer silhouettes with antlers, golden harnesses, reins connecting to the sleigh, and Rudolph's signature emissive red beacon nose (pulses bright red when Krampus approaches!).
- **Snowflake Village:** Snow-blanketed terrain corridor, cozy timber cottages with warm glowing window grids, overhanging snow roofs, brick chimneys with rising smoke particles, tall color+shape chimney target beacons, occasional glowing **Golden Parol** bonus cottages, a grand central village Christmas Tree, street lamps, and ThinInstanced snow-dusted pines.
- **Sky & Atmosphere:** Starfield + crescent moon + animated undulating **Aurora Borealis** curtains + soft depth fog that dynamically shifts indigo → icy cyan (Blizzard) → ominous purple-crimson (Krampus).
- **Krampus:** Tall dark horned silhouette flying on shadowy ember mist with glowing crimson eyes, chain accents, and a blazing dark-amber torch (no gore or skulls).
- **Aerial Hazards:** Floating **Skull Sky-Mines** (dark iron spheres suspended from eerie blue-purple hazard balloons) and glowing **Gift Supply Gates** (floating festive archways/balloons holding colorful gift chests).

## UI Direction (Drawn from `visuals/UI`)
- **Live 3D Main Menu:** Full-bleed live animated 3D camera orbiting Santa over Aurora Snowflake Village, with a clean dark-gold vertical banner menu on the left.
- **The Christmas Skill Tree:** Stylized glowing evergreen tree backdrop where clickable skill nodes are luminous ornaments connected by golden garlands.
- **Campaign Map:** Glowing golden path winding across a moonlit winter backdrop with numbered stage badges and 1–3 star crowns.
- **3D Sleigh Workshop:** Live rotating 3D sleigh showcase beside sleek dark-midnight stat/unlock cards.
- **In-Game HUD:** Minimal translucent midnight-glass pills, gold score/combo counter, clear 6-slot gift tray with icon + color, wind arrow gauge, integrity hearts, and ergonomic thumb-friendly mobile controls.
