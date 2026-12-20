# Emberwing Aurora Ferry

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/peter616616/emberwing-aurora-ferry-20261220/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/peter616616/emberwing-aurora-ferry-20261220/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

A dusk flight over a snowbound fjord: thread the aurora rings, drop lantern
oil to the barge waiting in the ice, and put a little biplane down on an ice
runway before the northern lights fade. One sortie, three different jobs,
and a fuel gauge that makes every detour a decision.

![Threading an aurora ring over the fjord](screenshots/1-aurora-ring.jpg)

## The sortie

1. **Aurora rings** — fly the lit ring sequence up the fjord, past the shore
   villages and the lighthouse. Centred passes pay more; clipping a rim
   dents the hull. Wind-shear pockets between the peaks push the aircraft
   sideways and are warned about on the HUD before you reach them.
2. **Lantern drop** — come in low and slow over the lantern barge and release
   a crate of lamp oil with Space. The crate keeps your speed and drifts, so
   the release point is the skill. Three crates; a bullseye on deck pays best.
3. **Ice landing** — line up on the runway lanterns heading north, flaps
   down, and touch down slow, gentle and centred. Roll to a stop to finish.
   Touch-and-go is allowed if you keep the power on.

Score comes from rings, the drop, the landing, time, and how much hull and
fuel you bring home. Each next sortie adds rings, tightens them, and
strengthens the shear. Fly too slowly for the nose you are holding and the
Emberwing buffets, then stalls until speed returns; run the tank dry and
you glide.

## Controls

| Input | Does |
| --- | --- |
| W / S (or Shift / Ctrl) | Throttle up / down |
| Arrow keys, or A D + I K | Bank and pitch |
| Q / E | Rudder |
| Mouse move | Steer toward the pointer |
| Mouse wheel | Throttle |
| Space | Drop lantern oil |
| G or F | Flaps |
| B | Wheel/ski brake in the air (speed brake) |
| P or Esc | Pause |
| M | Mute |
| R | Restart the sortie |
| Enter / click | Start, next sortie |

The HUD carries a compass tape with heading, altitude and speed tapes, an
artificial horizon, throttle/fuel/hull gauges, a target pointer, and stall,
shear and low-fuel warnings.

## Run it

No build step and no network: the game is plain static files under `game/`.

```sh
node serve.ts          # then open http://localhost:8080
```

Any static file server pointed at `game/` works the same. Screenshot poses
are built in for capture: append `?shot=1` to `?shot=4` to the page address.

## How it is built

Canvas 2D with a small pseudo-3D projection — no engine, no libraries, no
assets. The fjord is a height function (a curving water channel between
snow mountains) meshed each frame in camera space; villages, pines, ice
floes, lantern buoys, the lighthouse and the barge are vector shapes drawn
in depth order under aurora ribbons. Sound is synthesised with WebAudio:
engine note follows the throttle, wind rises with speed.

- `game/src/world.js` — terrain height and colour, landmarks, wind zones
- `game/src/flight-model.js` — throttle/pitch/bank energy model, stall,
  fuel, hull, ground contact, falling crates
- `game/src/missions.js` — sortie phases, ring/drop/landing scoring
- `game/src/renderer.js` — sky, aurora, terrain mesh, objects, the biplane
- `game/src/hud.js` — compass, tapes, gauges, warnings, title and end cards
- `game/src/input.js` — keyboard and mouse intent
- `game/src/audio.js` — synthesised engine, wind and chimes
- `game/src/shots.js` — deterministic screenshot poses
- `game/src/main.js` — boot and the game loop

Design trade-offs: a chase view keeps the aircraft, terrain and next target
in one readable frame; the flight model favours energy discipline (speed
traded for height, bank costing speed) over aerobatics; and the three
phases ask for three different kinds of flying — precision threading, a
timed low pass, and a disciplined approach — inside one short sortie.

## Verification

- Played in headless Chrome from `node serve.ts`: title, all three phases
  and the four `?shot=` poses render with live altitude/speed/heading, and
  simulated key input changes throttle, bank and heading.
- Screenshots in `screenshots/` are real 1280×720 browser captures of the
  `?shot=1..4` poses, each checked for aircraft, terrain, target ring or
  runway, and HUD.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` run twice produces byte-identical
  output, including `dossier.json`.
- `game/` contains no external references; every script and style is local.

## License

MIT — see `LICENSE`.
