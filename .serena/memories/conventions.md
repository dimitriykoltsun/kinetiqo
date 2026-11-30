# Conventions

## Files / modules
- Relative imports use `.js` extension (`./robot.js`) even for `.ts` sources.
- Component declarations: `src/<name>-component.ts`, `createComponent('Name', {schema})`, no system/DOM/renderer imports; registered in `src/components.ts` `defineComponents([...])` (otherwise not authorable in editor).
- Systems: `src/<name>.ts`, `class XSystem extends createSystem({ queryName: { required: [Comp, ...] } })`; registered explicitly in `src/index.ts` after `World.create`.
- Procedural assets: `src/scene-assets/<name>.scene-asset.ts` exporting `createX()` factories that return parentless Object3D; materials via `createSceneMaterial({ id, model, ... })`; wired into `src/assets.ts` under kebab-case asset ids.
- `src/assets.ts` runs in two realms (app + editor): deterministic, side-effect free.
- Scene JSON references manifest ids only — no URLs/geometry/materials. Node `id`s kebab-case; systems look up nodes by id (`world.getSceneObject<UIKitMLAsset>('welcome-panel')`).
- No barrel `index.ts` files. MIT/Meta copyright header on scaffold files.

## ECS patterns (seen in RobotSystem / PanelSystem)
- Scratch `Vector3` etc. as class properties; zero allocation in `update()`.
- React to state via `this.queries.q.subscribe('qualify', cb)` (e.g. `Pressed` tag for clicks) instead of polling.
- Every listener/signal subscription teardown pushed into `this.cleanupFuncs`.
- UIKitML elements: `panel.getElementById(id)`, `setProperties({...})`, `addEventListener('click', ...)`.
- XR entry/exit: `world.launchXR()` / `world.exitXR()`; mode via `world.visibilityState` signal (`VisibilityState.NonImmersive` = 2D).
- Head pose via `this.player.head` (call `updateWorldMatrix` before reading `matrixWorld`).
- Full API rules: `.claude/rules/ecs-api.md`.
