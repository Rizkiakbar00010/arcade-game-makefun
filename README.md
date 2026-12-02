[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/competitions/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Rizkiakbar00010/arcade-game-makefun/rank.svg)](https://make.fun/competitions/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Rizkiakbar00010/arcade-game-makefun/reward.svg)](https://make.fun/competitions/best-arcade-game-20261201-2000)

# Beaconkeeper II: Stormlight

Keep the light burning. Burn the dark back — with a bow.

You are **Aria, the Royal Archer** — silver-violet hair, a golden circlet,
a deep-blue robe with gold trim, and an ornate golden bow — sworn archer of
the last lighthouse. She is drawn large and shaded volumetrically — layered
gradients, rim light, a drop shadow — a 3D look from plain 2D canvas, with
detailed anime eyes, hair strands and a glowing nocked arrow. Driftshades crawl in from the dark — some hunt the
lighthouse, some hunt **you**. Move to dodge, stand still and your bow fires
on its own, clear the wave, then pick **1 of 3 upgrades**: multishot, fire
arrows, frost arrows, deadly crits, swift boots, and more. Kills close to the
lighthouse pay more, chained kills raise a combo multiplier, and every third
wave is a **storm surge**: rain, faster spawns, and points worth half again.
Every wave the shades grow stronger — more health, more speed, harder hits —
and a skull rides beside the wave number once the waves turn dangerous. Every
10th wave brings a **miniboss: the Dark Queen**, a corrupted royal in crown
and cape with a visible health bar, radial bursts and summoned drifters; beat
her for a heart, a flare, a big score bonus and a bonus upgrade pick. Every
50th wave brings **THE STORM KING**: a storm emperor with a health bar across
the top of the screen, radial bursts, aimed volleys, summoned shade waves,
and an enrage below 30% health; beat him for a large score bonus, a full
heal, and a rare **STORM CROWN** upgrade pick — the only way to earn it.
Walk over drifting pickups to collect them: **heart** heals, **flare**
refills a charge, **shield** blocks the next hit. Watch for the **stalker** —
it creeps, flashes white, then lunges — and the **spitter**, which holds its
distance and shoots slow bolts you must dodge.

## The cast

Every shade is a little character, not plain geometry — same shapes, same
hitboxes, same behaviour, only the look is new:

- **Shadow Blob** (drifter) — a violet blob with little horns
- **Shadow Imp** (darter) — a quick green imp with curved horns
- **Dark Knight** (splitter) — an orange knight in a visored helm
- **Cursed Shard** (shard) — a rose shard with a bright core
- **Armored Golem** (hulk) — a red golem in riveted plate
- **Cursed Wisp** (stalker) — a violet wisp with trailing tails
- **Venom Spitter** (spitter) — a lime spitter, mid-spit
- **Golden Wisp** (wisp) — a golden wisp worth 300 points
- **The Dark Queen** (miniboss, every 10th wave) — crown, cape, health bar
- **The Storm King** (big boss, every 50th wave) — lightning crown, storm aura

The look is royal throughout: violet-and-gold dusk, a pennant on the
lighthouse, bold serif display type with gold gradients and dark outlines on
every title, banner and score — drawn with system fonts only, so the game
never makes a network request.

## How to play

- **WASD / arrow keys or drag** — move Aria. **Stand still** — the bow auto-fires at the nearest shade.
- **Space** (or right-click) — flare blast: a shockwave that burns everything close.
- **1 / 2 / 3 or click a card** — pick an upgrade between waves.
- **P** — pause. **M** — mute. **R** — restart.
- A shade that touches the lighthouse costs a lantern; a hit on you costs a heart. Three lanterns — or five hearts — then dark.
- Golden wisps are worth 300 points and heal a heart.

## Play it

Serve `game/` with any static server and open `index.html` in desktop
Chrome — no network requests, no build step:

```
node serve.ts
# open http://localhost:8080
```

## Files

- `game/` — the game itself: `index.html` plus ES modules (`main.js`,
  `render.js`, `entities.js`, `waves.js`, `upgrades.js`, `config.js`,
  `random.js`, `input.js`, `audio.js`, `shots.js`) and `style.css`.
- `game/shots.js` — deterministic screenshot scenes (`?shot=play|upgrade|boss|surge|over`).
- `screenshots/` — four real renders of the game's own code.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged.

## Entry

Built for the make.fun competition
[best-arcade-game-20261201-2000](https://make.fun/competitions/best-arcade-game-20261201-2000)
— "Make the best arcade game".
