# Kinetiqo — core

WebXR VR app on IWSDK (Meta Immersive Web SDK) 1.1.0, Vite + TypeScript. Currently = IWSDK starter scaffold (robot, welcome panel, 3 interaction stations: grab / select / spin); no git commits yet.

## Authoritative docs in repo (read before deep work)
- `AGENTS.md` (root) — non-standard Vite behavior, silent-failure traps table, verification rules. Imported by `CLAUDE.md`.
- `.claude/rules/*.md` — path-scoped rules: `ecs-api.md` (src/**/*.ts), `assets-and-manifest.md`, `scene-json.md` (public/scenes), `uikitml.md` (public/ui). Nested `AGENTS.md` in `src/`, `public/scenes/`, `public/ui/` mirror them.
- `.claude/skills/iwsdk-*` — project skills; `iwsdk-dev` is the mandatory entry point for any build/fix work.

## Source map
- `iwsdk.config.json` — project authority: active scene, asset/component modules, XR mode (`vr`, handTracking), render camera, features (locomotion w/ worker, grabbing on, physics off, spatialUI kit `horizon` dark), emulator `metaQuest3`.
- `src/index.ts` — `World.create(container, virtual:iwsdk-project)` then explicit `world.registerSystem(...)` for every system.
- `src/assets.ts` — `defineAssets()` manifest: procedural scene-assets, remote GLTF (stock CDN base, overridable via env `VITE_IWSDK_EXAMPLE_ASSET_BASE_URL`), UIKitML panels via `uikitml()` helper.
- `src/components.ts` — `defineComponents([...])` manifest; component declarations live in separate system-free files (`*-component.ts`).
- `src/<feature>.ts` — systems (`robot.ts` RobotSystem, `panel.ts` PanelSystem).
- `src/scene-assets/*.scene-asset.ts` — procedural parentless Object3D factories (studio, decor).
- `public/scenes/main.iwsdk.scene.json` — composition only (node ids reference manifest asset ids).
- `public/ui/*.uikitml` — spatial UI panels; `public/audio/` — sounds.

## Related memories
- Stack, versions, dedupe quirks: `mem:tech_stack`
- Dev/CLI commands and Windows shell notes: `mem:suggested_commands`
- Code patterns (ECS systems, manifests, naming): `mem:conventions`
- Done-checklist (typecheck + runtime verification): `mem:task_completion`
