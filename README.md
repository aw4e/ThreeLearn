# ThreeLearn Survivors

A medieval 2.5D survivor game in the browser: three heroes (knight, wizard, archer), 18 weapons with
perks and awakenings, three stages with bosses. Built with React, react-three-fiber and three.js.

- `npm run dev` runs the game, `npm test` runs the unit tests and the weapon balance simulation.
- Move with WASD or the arrow keys, Esc pauses, M mutes, F3 shows the performance overlay
  (fps, slowest frame, draw calls, triangles) for measuring on a real device.
- Art is made in Blender: `blender -b -P tools/blender/sprites.py -- --glb public/models` exports the
  3D models, `--out public/sprites` renders icons, and `tools/blender/tiles.py` makes the ground
  and effect textures.

# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
