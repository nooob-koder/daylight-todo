# Sunshine project instructions

These are the product and workflow instructions gathered from the owner’s requests and the current project documentation. Follow the current user request first when it gives a newer or more specific direction.

## Working with the owner

- The owner is a beginner and does not want to write code or perform complicated setup. Handle implementation, installation, and verification yourself when possible. Explain only unavoidable manual steps in plain language.
- Make the requested change in the actual working app, not just a mockup. When the owner asks for a mockup or says not to change the app, keep it preview-only.
- Keep scope tight. Do not alter unrelated parts of the product or replace user-supplied artwork without being asked.
- Ask concise, visible questions when a decision materially affects the result. The owner has previously been frustrated when questions were not shown or work stopped unnecessarily; make reasonable assumptions and continue independent work.
- Be candid about what was changed, what was verified, what is deployed, and what still needs attention. Do not say a change is live until the production deployment is verified.
- The owner has authorized production publishing in earlier work. For a new request, follow any current publishing instruction and verify the deployment before reporting completion.

## Product and visual direction

- The product name is **Sunshine**. Its direction is **Adaptive Calm**: minimal and calm in both light and AMOLED dark themes, with the selected accent and supplied logo providing personality.
- Preserve the exact user-provided app icon artwork. Do not redraw, reinterpret, or substitute it. Crop or scale it to fit. Recolor only when explicitly requested for accent matching. Keep notification/status-bar artwork separate from the installable app icon.
- Keep the app title and in-app mark in the selected accent. Dark canvas and surfaces should be true black, without green-tinted neutrals. Light surfaces should remain neutral white/paper. Use the eight existing accent choices (Sage, Ocean, Plum, Clay, Rose, Amber, Teal, White).
- Keep Important, General, and Completed identifiers semantic red, yellow, and green, regardless of selected accent. In dark mode the selected bottom tab is AMOLED black; inactive tabs have no highlight. Keep the bottom bar visually raised and seamless, without side borders.
- Keep the desktop layout intentionally distinct from mobile. Desktop uses the left navigation pane and checkbox completion; do not apply mobile swipe gestures on desktop. Mobile uses the bottom section bar and may use task swipe gestures.
- Desktop header/navigation positioning and mobile compact top bar should remain aligned and uncluttered. A raised top-bar style has only been shown as a mockup; do not implement it unless the owner approves it.
- Use Manrope for display/headings and DM Sans for body/control text, with safe sans-serif fallbacks. Keep functional text readable (at least 11px; supporting text at least 12px), comfortable spacing, and ample whitespace.
- Keep task rows quiet and information-first. Task metadata (date/time, reminder status, category) is plain text, not decorative chips. Task composer controls use a shared slim, equal-height chip style with an AMOLED-black dark surface and centered compact labels.
- Keep the task composer compact: no redundant “Task” field heading or “Give your next step…” subtitle. Keep category label on the left and the text field plus emoji control aligned to the right. The emoji picker should open upward when needed and remain inside the viewport.
- Popup sheets should enter and exit smoothly without flashing. Support drag-follow dismissal with a large touch target around the existing handle, a visible close affordance where specified, and reduced-motion preferences. Keep routine task interactions restrained. Avoid large empty gaps, cropped controls, repeated taps to close, and scrollbars unless content actually overflows.
- For settings/appearance/snooze, use the partial-width app pane and the relevant separate popup. Keep profile identity at the top (not a “Profile” label or profile switcher), settings/appearance/snooze entries grouped naturally, background-reminder controls in the pane, and sign-out toward its bottom.
- Use named, properly attributed quotations. Keep the salutation time-aware with the agreed morning/evening/night emojis; keep the greeting text neutral and the user name in the selected accent.

## Task behavior and interaction

- A profile has its own tasks; Admin can access/manage all profiles. Sign-in uses username and password/PIN, with selectable profile icons. Users can change their display name and profile icon in settings.
- Support adding, editing, deleting, completing, scheduling, categorizing, prioritizing, reminding, repeating, and snoozing tasks.
- Natural-language text and voice entry should parse the task title, date, time, repeat frequency, category, and importance where provided. Relative times such as “in 15 minutes,” specific dates/times, everyday/every weekday/every Saturday, and period-of-day phrases should be understood. If a specified time has passed, use the next valid date. Voice-created tasks require a review/confirmation step before saving. Keep voice entry in the main task textbox; the microphone glow is visible only while listening.
- Important should be unchecked by default for a newly created task. Use a manual category field with context-relevant emoji suggestions; choosing an emoji may fill the category name.
- Recurrence supports daily, weekly, fortnightly, monthly, and yearly patterns plus natural-language equivalents. Show one recurring task/series entry instead of creating a separate visible row for every future occurrence. When deleting a recurring task, clearly distinguish deleting one occurrence from deleting the series; do not show occurrence choices for a non-recurring task.
- Important and General have their own Past, Today, and Future groups. Hide empty groups; visible group headers expand/collapse with a smooth animation. Completed does not use those groups. Category filtering should normalize case so e.g. “Study” and “study” form one filter; search covers tasks and categories.
- Mobile swipes in either direction complete a task, with a subtle initial resistance, action preview, and completion animation. The preview should be a tick only (no “Complete” text). Desktop keeps the original checkbox and supports tapping a task to edit it. Completion must not automatically switch tabs.
- Keep snooze management in-app, support 30-minute/1-hour and custom-minute snoozes, and expose Snooze/Mark Complete actions in notifications where the platform supports them. Multiple reminders due at the same time should not silently collapse into one task notification.
- Keep PWA install prompt visible in browser use; if the browser cannot install, show the accent-matched “Please try this action with Google Chrome” message. The manifest includes home-screen task and voice shortcuts.
- The app should work responsively across major mobile and desktop browsers, with offline viewing and queued task edits after a prior online sign-in. Notification delivery still depends on browser/OS permission and background-push setup.

## Design and motion skill workflow

- Use `.agents/skills/impeccable/SKILL.md` for design/system work and the relevant `.agents/skills/motion-*` skill for animation work. Keep `DESIGN.md` and `PRODUCT.md` aligned when a lasting design or product decision changes.
- The Motion MCP is configured in `.mcp.json` and `.codex/config.toml`. It is a remote HTTP server; see `MCP_MIGRATION.md` before recreating it in another agent environment.
- `.codex/hooks.json` wires the Impeccable hook scripts. Those hooks are Codex-specific; Antigravity may need an equivalent setup. The optional `.claude/agents/motion-reviewer.md` contains a specialized animation-audit reporting format; preserve it if migrating that workflow.
- Prefer small, verifiable edits. Run appropriate syntax/behavior checks for implementation changes and report their results. Respect `prefers-reduced-motion`.

## Secrets and external services

- Never commit real credentials, PINs, service-role keys, private keys, cron secrets, or populated local `.env` files. `.env.example` must contain blank placeholders only.
- `SUPABASE_PUBLISHABLE_KEY` is intended for browser bootstrap and is safe only with the project’s Row Level Security policies. Never expose a Supabase secret/service-role key to browser code or Vercel static assets.
- Set Vercel and Supabase secrets in their respective dashboards/secret stores. Do not put user passwords or chat-shared credentials in project docs.
- For Supabase Auth, the application’s username-derived placeholder email addresses are non-deliverable. Email confirmation must be configured consistently; password recovery may require the Supabase project owner.

