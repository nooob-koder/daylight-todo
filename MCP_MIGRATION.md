# MCP and local tooling migration

## MCP servers configured in this workspace

| Name | Transport / URL | Command and args | Environment variables |
| --- | --- | --- | --- |
| `motion` | Remote HTTP: `https://mcp.motion.dev` | None; this is not a local stdio server. | None are declared in project config. The destination agent may require its own authorization/connection. |

The same Motion server is declared in `.mcp.json` and `.codex/config.toml`. Configure it once in Google Antigravity as a remote HTTP MCP server if Antigravity supports that transport. Do not add credentials to this repository.

Codex also used connected GitHub, Supabase, and Vercel account integrations during prior work. Those OAuth connections are not configured in this repository and do not migrate with its files; reconnect those accounts in Antigravity if needed. No other project MCP servers were found in `.mcp.json` or `.codex/config.toml`.

## Local hooks and skills

- `.codex/hooks.json` runs `.agents/skills/impeccable/scripts/impeccable` (`.cmd` on Windows) after edits and on stop. These are Codex hook conventions, not MCP servers; Antigravity may not execute them automatically.
- The Impeccable hook uses the bundled Node.js scripts. Optional internal variables used by its wrapper are listed in `.env.example`; they are normally injected by the tool and are not app configuration.
- `.agents/skills` contains `animate`, `impeccable`, `motion`, `motion-add-component`, `motion-animate`, `motion-css-spring`, `motion-docs`, `motion-modal`, `motion-performance-audit`, `motion-transition-preview`, and `motion-upgrade`.
- `.claude/skills/motion/SKILL.md` is byte-for-byte identical to `.agents/skills/motion/SKILL.md`. No `.codex/skills` directory was found. The existing Antigravity-native skill folders are already in place; no duplicate copy was necessary.

## System requirements and dependencies

- **Node.js:** needed to run Vercel CLI locally and the Impeccable helper scripts. No Node version is pinned in this repository; use a current Node.js LTS release.
- **Vercel CLI:** optional for local full-stack preview (`vercel dev`) and deployment diagnostics. The app itself has no npm build step.
- **Supabase:** hosted Postgres/Auth/Functions project required for cloud sign-in and sync. No local database is bundled.
- **Deno / Supabase CLI:** only needed if developing or deploying the `daylight-push-reminders` Edge Function locally. Supabase-hosted Edge Functions run in Supabase’s Deno runtime. The function imports `web-push` 3.6.7 via `npm:` in `supabase/functions/daylight-push-reminders/deno.json`.
- Background scheduling also relies on Supabase-managed Postgres extensions `pg_cron`, `pg_net`, and Vault; `supabase/push-reminders.sql` enables/configures the cron/network extensions and reads VAPID/cron secrets from Vault.
- **Git:** needed to fetch/publish the repository.
- No `package.json`, Dockerfile, Docker Compose file, Python requirements, local database, or app build script was found. The main application is static HTML/CSS/vanilla JavaScript; `/api/config.js` is a Vercel Node serverless function.
- Runtime external resources: Supabase JavaScript SDK is loaded/cached from jsDelivr; Manrope and DM Sans are loaded from Google Fonts. These require network access on first use, with the service worker caching the SDK and app shell for offline use.

## Environment variables

See `.env.example` for every environment variable reference found in application source and bundled Impeccable scripts. App settings are `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in Vercel. The push Edge Function reads `SUPABASE_URL` and `SUPABASE_SECRET_KEYS` in its Supabase runtime. Keep secret keys server-side. The Impeccable variables and `NODE_ENV` are optional tooling/documentation references, not required to run Sunshine.

