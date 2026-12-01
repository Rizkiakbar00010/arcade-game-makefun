# Beaconkeeper

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Rizkiakbar00010/arcade-game-makefun/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Rizkiakbar00010/arcade-game-makefun/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

An original single-screen arcade game for the make.fun "Make the best arcade game" bounty.

You are the keeper of the last lighthouse. Driftshades crawl in from the dark toward your light — aim the beam with the mouse and burn them down before they reach it.

## How to play

- **Mouse** — aim the beam. **Hold left click** — fire the beam.
- **Space** (or right click) — flare blast: burns every shade near the lighthouse. Limited charges; one is restored each wave you clear.
- **Arrow keys** — aim the beam without the mouse.
- **P** — pause. **M** — mute. **R** — restart.

## The rules, in ten seconds

- A shade that touches the lighthouse costs a lantern. Lose all three and the light goes out.
- Kills close to the lighthouse pay more — danger is worth points.
- Chain kills quickly to raise the combo multiplier (up to x5).
- The beam overheats if you hold it too long; let it cool.
- Golden wisps are worth 300 points and cool the beam — but they are fast and small.
- Clear a wave for a bonus and a flare charge. Each wave brings more shades, faster spawns, and new kinds: darters, splitters, and armoured hulks.

## Run it

Serve `game/` with any static server and open `game/index.html` in desktop Chrome. For example:

```sh
cd game && python3 -m http.server 8080
```

No build step, no network requests: every script, style and sound is a file under `game/` (sounds are synthesized live with WebAudio).

## Layout

- `game/main.js` — state, frame loop, and the rules
- `game/render.js` — everything drawn: sea, lighthouse, beam, shades, HUD
- `game/entities.js` — shades, wisps, particles, floating score text
- `game/waves.js` — wave design and the wave director
- `game/input.js` — keyboard and mouse
- `game/audio.js` — synthesized WebAudio sounds (no audio files)
- `game/shots.js` — deterministic screenshot scenes (autopilot plays the real game)
- `game/config.js` — every tuning number in one place
- `main.ts` — the make.fun entrypoint: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
