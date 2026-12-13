# Sunshine — Google Antigravity handoff

Prepared 13 December 2026 from the current workspace and the conversation history available in this project. Product name is **Sunshine** (older files, function names, and exported copies may still say Daylight).

## Project overview

Sunshine is a responsive, installable to-do web app for quick natural-language task capture, scheduling, reminders, and a calm per-profile task space. The live production domain is `https://sunrise-todo.vercel.app`. The GitHub repository is `nooob-koder/daylight-todo`.

## Architecture and stack

- Single-page app: `index.html`, `styles.css`, and `cloud-app.js`; vanilla JavaScript, no frontend framework or build pipeline.
- PWA: `manifest.webmanifest`, `sw.js`, and the `icons/` directory. The service worker caches the app shell, Supabase SDK, and local task data for offline use after an online sign-in. Local changes are queued and sync after reconnection.
- Hosted configuration endpoint: `api/config.js` reads `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` from Vercel and returns them to the client. The publishable key is public by design; Supabase RLS is the security boundary.
- Cloud backend: Supabase Auth and Postgres with per-profile task data and Row Level Security. SQL setup is in `supabase/schema.sql`, `supabase/seed-admin.sql`, `supabase/push-reminders.sql`, and timestamped migrations.
- Background reminders: `supabase/functions/daylight-push-reminders/` is a Deno Edge Function using `web-push` 3.6.7. It uses server-side Supabase secrets, a database RPC to validate the cron secret, stored VAPID configuration/subscriptions, and Supabase Postgres `pg_cron`, `pg_net`, and Vault. Do not move private keys into browser or Vercel client code.
- Hosting: Vercel serves the static app and Node serverless `/api/config` endpoint. GitHub `main` deploys automatically to Vercel.
- Auth: username plus password/PIN profiles; usernames are mapped to non-deliverable placeholder email addresses. Admin can view/manage users’ data. Do not place any passwords or PINs in this handoff.

## Folder map

| Path | Purpose |
| --- | --- |
| `index.html` | App shell, dialogs, and semantic structure |
| `styles.css` | Responsive layout, themes, task sheets, menus, animations |
| `cloud-app.js` | App state, Supabase auth/data, task parsing, UI interactions, reminders |
| `api/config.js` | Vercel serverless configuration endpoint |
| `icons/` | App/PWA/task/notification artwork; preserve supplied app artwork |
| `manifest.webmanifest` | Install metadata and task/voice home-screen shortcuts |
| `sw.js` | Offline cache and push-notification event handling |
| `supabase/` | Schema, seed, migrations, scheduled push SQL, Edge Function |
| `.agents/skills/` | Antigravity-discoverable Animate, Impeccable, and Motion skills |
| `.claude/skills/`, `.claude/agents/` | Earlier Claude skill and motion-reviewer prompt; retained as source context |
| `.codex/` | Motion MCP config and Impeccable hook setup for Codex |
| `.impeccable/`, `DESIGN.md`, `PRODUCT.md` | Impeccable sidecar, product notes, design system |
| `.codex-attachments/` | Screenshots and one mobile recording from the design/debug conversation; these are user-provided context, not runtime assets |
| `outputs/` | Older Android and cloud-stack export snapshots/ZIPs; not the active source of the live site |
| `README.md` | Original setup notes; some notification notes may be stale (see below) |

`work/` is present but no active app source was found there. The root-level app files are the source of truth; the copies in `outputs/` may not contain later changes.

## Install and run locally

There is no `npm install` or build command for the app itself. Opening `index.html` directly with a `file://` URL is not a full local run because `/api/config` and service-worker/PWA features need a web server.

1. Install Node.js LTS and the Vercel CLI if they are not already available.
2. In a terminal opened at the project root, link this folder to the existing Vercel project (`vercel link`) and download its development variables (`vercel env pull .env.local`).
3. Run `vercel dev` and open the local URL it prints. Keep `.env.local` private; it is gitignored.
4. Supabase cloud auth/data require a configured Supabase project. For local database/function work only, additionally install Supabase CLI and Deno; neither is needed for normal frontend edits.

Required hosted variables:

- Vercel: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`.
- Supabase Edge Function: `SUPABASE_URL`, `SUPABASE_SECRET_KEYS` (only in Supabase’s server-side secret store/runtime).
- Push reminders also need the SQL/RPC/cron configuration and VAPID values stored according to the Supabase setup. See `supabase/push-reminders.sql` and the Edge Function. Do not put the service secret in Vercel’s browser-facing config.

The workspace scan found **no `.env`, `.env.local`, or other `.env.*` file**. Therefore no local dotenv key is populated. The `.env.example` created for this migration has blank placeholders. This scan does not inspect values already stored in Vercel or Supabase dashboards.

`supabase/push-reminders.sql` contains a Supabase project URL and a `sb_publishable_…` key literal for its database-side scheduled request. This key type is public (not a service secret), but it is project-specific; replace both literals if the Supabase project changes. No key value is copied into this handoff.

## Current feature inventory

This inventory reflects the source and the owner’s established product requests; verify behavior in the browser after major migrations.

- Sign in with separate username/password profiles; Admin can manage/view all profiles. Profile display name and icon can be changed in Settings.
- Light, dark, and time-based automatic theme (light 6 AM–6 PM, dark 6 PM–6 AM), plus eight accent choices.
- A floating profile-icon button opens task creation; Settings lets it drift/bounce or remain fixed near the bottom-right. Keep it hidden behind settings and task sheets. Directional icons should face the direction of travel.
- Time-aware greeting, progress, current section, attributed rotating quote, search, category filter, and Important/General/Completed views.
- Important and General are separated into Past/Today/Future groups when nonempty; group headers can expand/collapse. Completed is separate.
- Create/edit/delete/complete tasks, assign date/time, category and emoji, importance, reminder, recurrence, and snooze. Repeat phrasing includes everyday/every weekday/weekday names and intervals; task input supports specific dates/times and relative times such as “in 15 minutes.”
- Voice capture from the task title field, natural-language parsing, and a confirmation/review step before saving voice-created tasks.
- Profile icon choices use the approved playful emoji artwork (including sunflower instead of bunny, lantern instead of crossbow, and no skull); keep the picker selectable and arranged in five columns. Category emoji suggestions are grouped by context.
- Repeating task series should appear as one entry rather than one row for every occurrence; completed occurrences affect the next visible occurrence.
- Mobile task swipes in either direction complete the task with a tick-only action preview and completion animation. Desktop uses checkboxes and click-to-edit.
- Reminder notification actions include snooze and mark complete where supported. Snoozed reminders can be managed in-app; custom snooze delay is available.
- Reminder notifications should use the task title directly; remove the generic “Daylight reminder” heading. Notification artwork is a dedicated monochrome transparent status-bar icon, separate from the installable PWA icon.
- PWA installation prompt for browser visitors, plus “Add a task” and “Add a task by voice” install shortcuts.
- Offline app shell and cached profile/task data after prior online use; pending edits sync on reconnection.

## Important design decisions from the conversation

- Use the actual supplied Sunshine icon artwork as-is, scaled/cropped to fit; never redraw or substitute it. Accent-match only where requested. The app title and in-app mark use the selected accent.
- Dark mode is AMOLED black with neutral contrast and no green cast. Use semantic red/yellow/green section bars regardless of accent.
- Adaptive Calm is the design direction. Premium, minimalist, readable, plenty of whitespace; Manrope headings and DM Sans body/control text.
- Desktop should not look like a stretched mobile page. Maintain desktop sidebar/checkbox behavior and mobile bottom navigation/swipes.
- Keep task metadata plain text. Composer chips are compact and visually consistent; date/time/repeat text must align and fit. Important defaults off.
- Popups use bottom-sheet/flyout motion that tracks touch, has a generous handle hit area, and dismisses cleanly; settings scroll only when needed. Keep menu spacing compact.
- The user requested a mockup of a raised top bar based on the current screenshot. That image was only a preview; **the top bar has not been changed in the app**.

## Work completed and current Git/deployment point

- Recent production commits include the mobile bottom-navigation/viewport correction, settings scroll reset, and “scrollbars only when needed” behavior. Latest code commit at handoff start: `d28d053` (“Show settings scrollbars only when needed”), on `main` via `origin/main`; Vercel reported that deployment READY.
- The production domain was manually changed by the owner to `sunrise-todo.vercel.app`; Supabase Auth Site URL/redirects were also updated for that domain in earlier work.
- Recent changes were published through the established GitHub-to-Vercel flow. The latest raised-top-bar image is not a deployment or source change.

## Historical bug reports and migration checks

These issues were raised in the conversation. Some were later addressed, but their behavior was not re-tested as part of this handoff; confirm them after the Antigravity migration:

- Android installed-PWA notification behavior and system status-bar icon/color have varied by browser/OS. The exact status-bar icon is separate from the installable PWA icon; system status-bar appearance is partly controlled by Chrome/Android and theme-color metadata.
- A prior user report said deleting “this occurrence” on a recurring task removed the series, and another said several reminders at the same time yielded only one notification. Fixes were requested; verify single-occurrence vs series deletion and same-time notification delivery.
- The user reported seeing an “Enable Background Reminders” toast even when background reminders were enabled. Verify that the notice checks the actual per-device state and does not show falsely.
- The installed home-screen app briefly showed the login screen before session restoration, then later began working on its own. Verify session restoration if it recurs.
- Push/background reminders depend on notification permission, Supabase Edge Function deployment, scheduler/cron setup, VAPID config, and OS battery/background policies. A web page closed without configured push cannot guarantee delivery.
- The existing `README.md` states browser notifications need the page running and says there is no push server, while the current tree includes a push Edge Function. Treat that reminder section as potentially stale and reconcile it with the live Supabase configuration.
- The current environment has no local `.env` file, so `vercel dev` needs environment variables pulled or entered before cloud auth/config can work.
- The mobile layout and Settings scrollbar fixes are in the latest production history. If an installed PWA shows old styling, close/reopen it once so the service worker can activate its current cache; verify the deployed stylesheet and worker version before asking the owner to troubleshoot.

## Export and secret safety

- See `MCP_MIGRATION.md` for remote MCP configuration, local hooks, and system requirements.
- `.env.example` contains names and blank placeholders. No local `.env*` file or populated local environment key was found. Vercel/Supabase dashboard secrets were not inspected in this workspace audit.
- A code/archive scan found no common hard-coded private keys, credentialed database URLs, or secret JWT/token patterns. It did find the project-specific public Supabase publishable key and URL in `supabase/push-reminders.sql` described above.
- The latest Git status at audit time showed no unpushed commits (`HEAD` and `origin/main` were aligned). It did show many untracked workspace files, including `.agents/skills`, `.claude`, `.codex`, `.impeccable`, conversation attachments, exports, and migration docs. Save/include the required untracked files in the Antigravity transfer; GitHub export will not contain untracked files until they are added and committed.
- Preserve the attached conversation assets if visual history is needed, but avoid uploading them to a public repository. Do not put credentials from chat history into the handoff or source tree.
