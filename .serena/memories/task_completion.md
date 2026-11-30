# Task completion checklist

1. `npm run typecheck` must pass — type errors can silently stop systems from initialising in the browser.
2. If new system/component: confirm registration in `src/index.ts` and `src/components.ts`.
3. Runtime verification, choose by what changed:
   - scene/editor composition → `scene_get_state` (+ `scene_screenshot` for editor view);
   - anything driven by a system → `browser_screenshot` (runtime); editor render does NOT run systems;
   - XR pose/controller/interaction → active XR session (`npx @iwsdk/cli xr status`) + iwsdk-grab / iwsdk-ray skills;
   - server readiness → `npm run dev:status`.
4. Missing entity with clean console: `browser_get_console_logs` with only `count` (no level filter), then `ecs_find_entities`.
5. Optional review: `iwsdk-project-code-reviewer` agent (`.claude/agents/`).
No linter, formatter or test runner is configured in this project.
