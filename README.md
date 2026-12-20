# Canyon Comet — Sunset Air Rally

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/linshaoo/canyon-comet-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/linshaoo/canyon-comet-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/linshaoo/canyon-comet-flight/blob/main/LICENSE)

A complete, original flight game that runs in a desktop browser from static
files — no build step, no network requests, no external assets.

The sun is going down over a red-rock canyon and you are flying the last
rally of the day in a teal-and-cream bush plane. Thread **six glowing
checkpoint rings** strung over mesas, a carved river and a sky full of
hot-air balloons, **ride golden thermals** for free lift, **drop a supply
crate** to a stranded balloon crew, then **grease the landing** on the
mesa-top strip before dark.

## Play

Serve the folder and open the game:

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` through any static file server.

## Controls

| Input | Action |
| --- | --- |
| `W` / `S` or `↑` / `↓` | Pitch (climb / descend) |
| `A` / `D` or `←` / `→` | Bank and turn |
| `Shift` / `Ctrl` | Throttle up / down |
| Mouse | Steer by position; wheel trims throttle |
| `Space` | Drop the supply crate (after ring 3, over the green zone) |
| `C` | Chase / cockpit camera |
| `P` | Pause · `R` restart · `M` mute |

## The rally

- **Six named rings** — Ember Gate, Mesa Arch, River Bend, Balloon Alley,
  Comet Peak, Homeward Ring — each worth 1,000+ points (faster through pays
  more) and a splash of fuel.
- **Flight that bites back**: climbing bleeds speed, slow flight stalls and
  drops the nose, banked turns need throttle discipline, desert gusts shove
  you sideways, and fuel drains faster at full power.
- **Thermals**: golden rising columns over the canyon floor give free lift —
  the smart line between rings runs through them.
- **The drop**: after ring 3, a green target zone appears below Balloon
  Alley. The crate falls under a parachute with your momentum — lead the
  target or miss.
- **A real landing**: aligned, gentle and slow on the lit mesa strip after
  all six rings, or the Comet ends up bent. Rolling take-offs work if you
  touch down early.
- **Instruments**: compass ribbon, speed and altitude tapes, throttle /
  fuel / hull gauges, objective arrow with distance, and a live canyon
  minimap showing river, mesas, rings, thermals and the strip. The cockpit
  view adds six working gauges, an attitude ball and a yoke that moves with
  your bank.
- **The world**: a projected height-field of stratified mesas at sunset —
  sand, rust scrub, red rock and mesa tops — with a turquoise river, cacti,
  a lit runway with edge lights, adobe houses, nine striped balloons and a
  low western sun.
- **Sound**: procedural WebAudio engine hum tied to the throttle and ring
  chimes. No audio files.

## Structure

- `game/index.html` — the page; everything it loads lives under `game/`.
- `game/src/main.js` — terrain height field, flight model, projected
  renderer, aircraft and cockpit, HUD, minimap, screens and sound.
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes
  the dossier with the vendored make.fun library).
- `screenshots/` — four real renders of the game (race, title, cockpit,
  landing approach).

MIT licensed. Built for the make.fun "best flight game" bounty.
