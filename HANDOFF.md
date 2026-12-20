# Sunshine (`daylight-todo`) — Handoff

**Latest commit:** `ae22487` on `main` (`nooob-koder/daylight-todo`)  
**Service Worker / Assets:** `sunshine-shell-v76` ([sw.js](file:///c:/Users/Parth/AntiGravity/Sunshine-AG/daylight-todo/sw.js)), `styles.css?v=68` ([index.html](file:///c:/Users/Parth/AntiGravity/Sunshine-AG/daylight-todo/index.html))

---

## What Was Built
1. **Calendar View (`#calendarViewToggle` / `#calendarView`):**
   * Header toggle in `.section-tools` ([index.html](file:///c:/Users/Parth/AntiGravity/Sunshine-AG/daylight-todo/index.html)); `#calendarToggle` ("All active tasks") preserved as-is.
   * Split layout on desktop (`>900px`: Month Grid left, Selected-Day Agenda right) and stacked on mobile (`<=900px`), with `#mobileSectionNav` hidden while Calendar is open.
   * Month grid with centered `.calendar-month-nav`, semantic dots (Important/General/Completed), **Overdue (N)** chip, and **Past** section above **Today** in Today's agenda.
   * Projected repeating tasks via `repeatDateForSequence()` in [cloud-app.js](file:///c:/Users/Parth/AntiGravity/Sunshine-AG/daylight-todo/cloud-app.js), swipeable to complete on mobile (`<=900px`) and draggable to reschedule on desktop (`>900px`).
   * `+ Add task` in the agenda and `#floatingTaskButton` pre-fill `#taskDate` with `calendarSelectedDate`.
2. **Search Category Filter:**
   * Moved `#filterToggle` and `#categoryFilterPanel` inside `#searchPanel`; `categoryFilter` resets when search is closed or cleared.
3. **Settings → Calendar Toggles (`#settingsPopup`):**
   * **Show completed tasks** (`#showCompletedInCalendarToggle`, default: off).
   * **Show repeating events** (`#showRepeatingInCalendarToggle`, default: on).
   * Both persisted in `localStorage` (`daylight.appearance`).
4. **Combined "Remind me" + Custom Reminder Date/Time Chip (`#reminderChip`):**
   * `#reminderTimeToggle` displays `At task time` (or formatted custom date/time) alongside `#taskReminder`; `#taskReminderAt` stays visually hidden and opens via `showPicker()`/`click()`.
5. **UI & PWA Fixes:**
   * Hidden `#mobileSectionNav` whenever any `.modal-backdrop` is open (`02d0379`).
   * Added 600ms `location.reload()` fallback to the app-update **Refresh** toast (`c9c8217`).
   * Removed literal `\n` text nodes in `index.html` (`ae22487`).

---

## Current Decisions
* Calendar shows all scheduled tasks (Important + General, plus Completed if enabled in Settings) regardless of the active sidebar tab.
* Local preferences (`showCompletedInCalendar`, `showRepeatingInCalendar`) live in `daylight.appearance` (`localStorage`), matching `#floatingMotionToggle` without requiring Supabase schema changes.
* Always bump `CACHE_NAME` in [sw.js](file:///c:/Users/Parth/AntiGravity/Sunshine-AG/daylight-todo/sw.js) (and `styles.css?v=...` when CSS changes) before pushing so deployed PWAs pick up updates.

---

## Open Bugs / Notes
* None reported after `ae22487`.
* *Reminder:* `vercel.ps1` is blocked by PowerShell execution policy in this environment, so Vercel deployments are verified via GitHub `main` pushes / Vercel dashboard.

---

## Exact Next Steps
1. Verify `ae22487` in the live Vercel deployment (confirm no `/n` flash on load and test the **Refresh** toast on update).
2. If you want `HANDOFF.md` tracked in git, run:
   ```powershell
   git add HANDOFF.md
   git commit -m "Update HANDOFF.md"
   git push
   ```
