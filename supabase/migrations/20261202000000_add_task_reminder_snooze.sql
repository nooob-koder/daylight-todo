alter table public.tasks add column if not exists reminder_snoozed_until timestamptz;
create index if not exists tasks_snoozed_reminders_idx on public.tasks (reminder_snoozed_until) where reminder_snoozed_until is not null and reminder = true and done = false;
