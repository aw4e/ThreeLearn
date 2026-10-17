# ThreeLearn Survivors

A medieval 2.5D survivor game in the browser: three heroes (knight, wizard, archer), 18 weapons with
perks and awakenings, three stages with bosses. Built with React, react-three-fiber and three.js.

## Scripts

- `npm run dev` starts the game.
- `npm run build` type-checks and builds for production.
- `npm test` runs the unit tests and the weapon balance simulation.
- `npm run typecheck`, `npm run lint`, `npm run format` / `npm run format:check`.

## Controls

Move with WASD or the arrow keys, Esc pauses, M mutes, F3 shows the performance overlay
(fps, slowest frame, draw calls, triangles).

## Structure

```
src/
  main.tsx          entry point
  types.ts          every shared type and interface
  app/              root component and input/pause wiring
  config/           tuning constants
  data/             classes, enemies, stages, upgrades tables
  game/             store, world state, combat, systems, weapons, upgrades (+ tests)
  platform/         audio, music, input, gamepad, quality, perf, preload
  lib/              math, rng, motion presets, screen projection, asset urls
  components/
    scene/          react-three-fiber layers (models, ground, ambient, effects)
    hud/            in-run overlays
    screens/        menu, cards, settings
    ui/             shared widgets
  web3/             wagmi config (Monad Testnet), provider, contract ABI and address
  styles/           CSS split by feature, imported from index.css
smartcontract/      Foundry project: on-chain leaderboard contract, tests, deploy script
tools/blender/      scripts that export the 3D models and ground/effect textures
tools/ui/           draws the pixel art interface frames into src/assets/ui
```

## Art

Models are loaded as GLB from `public/models`. The game animates limbs in its own vertex shader from
part names such as `swing|p|82|0|-1|3`, and reads colors from vertices.

- `tools/blender/convert_kaykit.py` converts [KayKit](https://kaylousberg.itch.io) characters (CC0) into game
  models: `blender -b -P tools/blender/convert_kaykit.py -- Knight.glb Rig_Medium_General.glb public/models/knight.glb 1.9 [r,g,b]`; the optional color multiplies every
  vertex color, which is how the bosses are recolored from the hero characters.
  Used for `knight`, `wizard`, `archer`, `cultist`, `brute`, `runner`, `grunt`, `elite`, `ghoul` and `wraith`.
- `tools/blender/convert_prop.py` converts static KayKit and Quaternius models (props, gems, chests, creatures) the same
  way: `blender -b -P tools/blender/convert_prop.py -- tree.gltf public/models/prop-meadow-tree.glb 2.35 [r,g,b] [turn]`.
  Used for most `prop-*`, `gem-*`, `chest`, `crate`, `slime`, `bat`, `frog`, `whelp`, `boss-dragon` and `swarmer`.
- The `bull` is a KayKit Barbarian painted in one brown tone (the trailing `m`) with a bull's muzzle, horns and ears from `tools/blender/extras.py`:
  `convert_kaykit.py -- Barbarian.glb Rig_Medium_General.glb public/models/bull.glb 1.5 1.7,0.95,0.55m bull`.
- `wolf` and `frostwolf` come from the Quaternius wolf (CC0, poly.pizza/m/P1gU3Qkr9r), reshaped to the chibi look
  (big head, thick body, short legs), smoothed and split into swinging legs by `tools/blender/convert_animal.py`:
  `blender -b -P tools/blender/convert_animal.py -- Wolf.glb public/models/wolf.glb 2.4 wolf` (or `frostwolf`).
- `tools/blender/make_props.py` builds what no free pack has (chest, snowman, mushroom, haystack, spikes, braziers,
  gargoyle, imp, wisp, the bare ember, grave and swamp trees, swamp reeds) in the same low poly style: `blender -b -P tools/blender/make_props.py -- public/models`.
  Creature limbs are parts named `swing|side|pivot|0|depth|index` so the game animates them.
- `tools/blender/projectiles.py` builds the flying arrow, sword, orb, pulse crystal and the falling meteor (`fx-*` models).
- `tools/blender/icons.py` renders the card icons from the same low poly models and parts the game uses
  (`tools/blender/parts`, `shapes.py`): `blender -b -P tools/blender/icons.py -- --out build/icons --size 1024`. Then
  `python tools/blender/outline.py build/icons public/icons 256` (needs Pillow) crops, fills the frame and adds the
  outline. `tools/blender/tiles.py` makes the ground and effect textures.
- `tools/ui/make_ui.py` draws the pixel art 9-slice frames (panels, buttons, slots, bars, tags) the CSS paints with
  `border-image`: `python tools/ui/make_ui.py` (needs Pillow). Fonts are Jersey 10 for titles and Pixelify Sans for text.
- `tools/blender/lod.py` writes lighter copies (about half the triangles) of the detailed character models into
  `public/models/lod`, used on the low quality tier: `blender -b -P tools/blender/lod.py -- public/models public/models/lod`.
  New entries need adding to `LOD_MODELS` in `src/components/scene/shared.ts`.
- `tools/blender/audit.py` checks every model for open edges, inside out parts and degenerate faces and renders it
  from three angles: `blender -b -P tools/blender/audit.py -- public/models build/audit`.
- `tools/blender/portrait.py` renders a hero portrait from a model into `public/sprites`.

## Performance

- The simulation runs 60 fixed steps a second and the renderer interpolates between them.
- Every shader is compiled once when the scene loads (`Warmup` in `rigs.tsx`) and instanced meshes get their color
  buffer up front, so nothing compiles mid run.
- Crowd separation and prop collision use spatial grids; colors are parsed once and cached.
- Quality (Options) is Auto, Low, Medium or High. Auto starts high and steps down after two seconds under 40 fps.
  Low uses the light models from `public/models/lod`, fewer particles and ambient effects and no prop shadows.
- F3 shows fps, worst frame, draw calls, triangles and shader count.
