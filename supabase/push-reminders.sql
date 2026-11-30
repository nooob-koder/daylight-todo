-- Daylight background Web Push reminders.
-- Run once for an existing Supabase project. Keep VAPID and cron values in Vault.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

alter table public.tasks add column if not exists scheduled_at timestamptz;
alter table public.tasks add column if not exists reminder_sent_at timestamptz;

update public.tasks
set scheduled_at = (task_date + task_time) at time zone 'Asia/Kolkata'
where scheduled_at is null;

update public.tasks
set reminder_sent_at = now()
where reminder and not done and reminder_sent_at is null
  and scheduled_at < now() - interval '5 minutes';

create index if not exists tasks_due_reminders_idx
  on public.tasks (scheduled_at)
  where reminder = true and done = false and reminder_sent_at is null;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null,
  subscription jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop index if exists public.push_subscriptions_endpoint_key;
create unique index if not exists push_subscriptions_user_endpoint_unique
  on public.push_subscriptions (user_id, endpoint);
create index if not exists push_subscriptions_user_idx
  on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
drop policy if exists push_subscriptions_read_own on public.push_subscriptions;
create policy push_subscriptions_read_own on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists push_subscriptions_insert_own on public.push_subscriptions;
create policy push_subscriptions_insert_own on public.push_subscriptions
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists push_subscriptions_update_own on public.push_subscriptions;
create policy push_subscriptions_update_own on public.push_subscriptions
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
drop policy if exists push_subscriptions_delete_own on public.push_subscriptions;
create policy push_subscriptions_delete_own on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select, insert, update, delete on public.tasks, public.push_subscriptions to service_role;

create or replace function public.get_daylight_push_config()
returns table(vapid_public_key text, vapid_private_key text, vapid_subject text)
language sql stable security definer set search_path = ''
as $$
  select
    (select decrypted_secret from vault.decrypted_secrets where name = 'daylight_vapid_public_key'),
    (select decrypted_secret from vault.decrypted_secrets where name = 'daylight_vapid_private_key'),
    (select decrypted_secret from vault.decrypted_secrets where name = 'daylight_vapid_subject');
$$;
revoke all on function public.get_daylight_push_config() from public, anon, authenticated;
grant execute on function public.get_daylight_push_config() to service_role;

create or replace function public.verify_daylight_push_cron_secret(candidate text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select candidate is not null
    and candidate = (select decrypted_secret from vault.decrypted_secrets where name = 'daylight_push_cron_secret');
$$;
revoke all on function public.verify_daylight_push_cron_secret(text) from public, anon, authenticated;
grant execute on function public.verify_daylight_push_cron_secret(text) to service_role;

-- The Vault secrets below must exist before this job can run:
-- daylight_vapid_public_key, daylight_vapid_private_key, daylight_vapid_subject,
-- daylight_push_cron_secret.
select cron.unschedule(jobid)
from cron.job
where jobname = 'daylight-push-reminders';

select cron.schedule(
  'daylight-push-reminders',
  '* * * * *',
  $job$
    select net.http_post(
      url := 'https://qqigyqeetzcxyacogdvp.supabase.co/functions/v1/daylight-push-reminders',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', 'sb_publishable_ijmKuokAKZi4StIqvrvAVQ_WBRJ29Ku',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'daylight_push_cron_secret')
      ),
      body := '{}'::jsonb
    ) as request_id;
  $job$
);


alter table public.tasks
  add column if not exists task_group text not null default 'general'
    check (task_group in ('important','general')),
  add column if not exists category text not null default 'General'
    check (char_length(category) between 1 and 40),
  add column if not exists category_emoji text not null default '📌'
    check (char_length(category_emoji) between 1 and 8);


create or replace function public.update_own_profile_icon(p_icon text)
returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  if (select auth.uid()) is null then raise exception 'Not authenticated'; end if;
  if not (p_icon = any(array['🌿','🦊','🐼','🐸','🐻','🦄','🚀','🌟','🐙','🐨','🦋','🐯']::text[])) then
    raise exception 'Icon is not available';
  end if;
  update public.profiles set icon = p_icon where id = (select auth.uid());
  if not found then raise exception 'Profile not found'; end if;
end;
$$;
revoke all on function public.update_own_profile_icon(text) from public, anon;
grant execute on function public.update_own_profile_icon(text) to authenticated;
