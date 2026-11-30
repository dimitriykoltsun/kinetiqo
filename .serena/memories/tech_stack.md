# Tech stack

- TypeScript ^5.5 strict, `moduleResolution: Bundler`, ESM (`"type": "module"`), `noEmit`; only `src/**/*.ts` is typechecked.
- Vite ^7 with `@iwsdk/vite-plugin-dev` (dev server port 8081, host 0.0.0.0, `base: './'`).
- `@iwsdk/core` / `@iwsdk/cli` / `@iwsdk/reference` / `@iwsdk/vite-plugin-dev` pinned exactly to 1.1.0 — keep them in lockstep.
- Three.js = `npm:super-three@0.185.0` (aliased + overridden in package.json and pnpm-workspace.yaml). Import Three only via `@iwsdk/core` re-exports.
- Spatial UI: `@pmndrs/uikit` + `-horizon` + `-lucide` ^1.0.74, authored as UIKitML.
- `vite.config.ts` `resolve.dedupe` + `optimizeDeps.include` for three/uikit are load-bearing: duplicates break uikit `instanceof` ("Only pmndrs/uikit components can be added as children"). Don't remove.
- Node: `.nvmrc` 22.12.0 (engines: 20.19+/22.12+/24+).
- Package manager: npm in practice (`package-lock.json`, no pnpm lockfile); `pnpm-workspace.yaml` exists only for build-script allow-lists/overrides.
- MCP servers (`.mcp.json`): `iwsdk-runtime` (CLI bridge), `iwsdk-reference` (API docs), `metavr` (emulator) — all run from `node_modules`, need `npm install` first.
- Physics engine deps present (`@babylonjs/havok`, `@dimforge`) but `features.physics: false`.
