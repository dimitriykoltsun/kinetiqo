# Commands

Dev server is CLI-managed — never run plain `vite` for normal work.
- `npm run dev` — `iwsdk dev restart --open --foreground` (managed Chromium with Runtime/Editor toggle + MCP bridge).
- `npx @iwsdk/cli dev up [--no-open]` / `npm run dev:down` / `npm run dev:status` — wait for `browserCommandReady: true` before browser-backed commands.
- `npm run typecheck` — `tsc --noEmit`.
- `npm run build` / `npm run preview`.
- `npm run reference:warmup` — needed if `@iwsdk/reference` MCP reports warmup required.
- `npx @iwsdk/cli <domain> --help` — discover actions (scene, ecs, ui, xr, runtime, browser...). CLI and MCP tools are the same surface.
- `npx @iwsdk/cli scene flatten` — required before editing scene JSON that has `imports`.
- `npx @iwsdk/cli xr status` — confirm active XR session before pose/interaction claims.

## Windows notes
- Bash tool = Git Bash: use `/d/Work/VR/Kinetiqo` paths, `/dev/null`. PowerShell is the user's primary shell.
- `.mcp.json` holds absolute Windows paths (`D:\\Work\\VR\\Kinetiqo\\node_modules\\...`) — update if the repo moves.
