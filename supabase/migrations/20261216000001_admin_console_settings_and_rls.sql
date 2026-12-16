create table if not exists public.app_settings (
  id integer primary key default 1 check (id = 1),
  allow_signups boolean not null default true,
  voice_entry_enabled boolean not null default true,
  reminders_enabled boolean not null default true,
  announcement_text text not null default '' check (char_length(announcement_text) <= 240),
  updated_at timestamptz not null default now()
);

insert into public.app_settings (id) values (1) on conflict (id) do nothing;

alter table public.app_settings enable row level security;

drop policy if exists "app_settings_read_all" on public.app_settings;
create policy "app_settings_read_all" on public.app_settings
  for select to anon, authenticated
  using (true);

drop policy if exists "app_settings_admin_update" on public.app_settings;
create policy "app_settings_admin_update" on public.app_settings
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

grant select on public.app_settings to anon, authenticated;
grant update on public.app_settings to authenticated;

create table if not exists public.password_reset_requests (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  requested_at timestamptz not null default now()
);

alter table public.password_reset_requests enable row level security;

drop policy if exists "password_reset_requests_admin_read" on public.password_reset_requests;
create policy "password_reset_requests_admin_read" on public.password_reset_requests
  for select to authenticated
  using ((select public.is_admin()));

drop policy if exists "password_reset_requests_admin_delete" on public.password_reset_requests;
create policy "password_reset_requests_admin_delete" on public.password_reset_requests
  for delete to authenticated
  using ((select public.is_admin()));

grant select, delete on public.password_reset_requests to authenticated;

create or replace function public.request_password_reset(p_username text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_username text := btrim(coalesce(p_username, ''));
  v_profile_id uuid;
begin
  if v_username !~ '^[A-Za-z0-9_]{3,24}$' then
    raise exception 'Enter a valid username (3-24 letters, numbers, or underscores).';
  end if;

  select p.id into v_profile_id
  from public.profiles p
  where lower(p.username) = lower(v_username)
    and p.role = 'user'
  limit 1;

  if v_profile_id is not null then
    insert into public.password_reset_requests (profile_id, requested_at)
    values (v_profile_id, now())
    on conflict (profile_id) do update
      set requested_at = excluded.requested_at;
  end if;
end;
$$;

revoke all on function public.request_password_reset(text) from public;
grant execute on function public.request_password_reset(text) to anon, authenticated;

create or replace function public.get_admin_app_stats()
returns table (
  total_users bigint,
  pending_resets bigint,
  active_push_devices bigint,
  cron_active boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select public.is_admin()) then
    raise exception 'Not authorized';
  end if;

  return query
  select
    (select count(*) from public.profiles p where p.role = 'user'),
    (select count(*) from public.password_reset_requests),
    (select count(*) from public.push_subscriptions),
    coalesce((select exists (select 1 from cron.job where active = true)), false);
end;
$$;

revoke all on function public.get_admin_app_stats() from public, anon;
grant execute on function public.get_admin_app_stats() to authenticated;

drop policy if exists "profiles_create_self_as_user" on public.profiles;
create policy "profiles_create_self_as_user" on public.profiles
  for insert to authenticated
  with check (
    id = (select auth.uid())
    and role = 'user'
    and exists (
      select 1 from public.app_settings s
      where s.id = 1 and s.allow_signups = true
    )
  );

drop policy if exists "profiles_update_self_as_user" on public.profiles;
drop policy if exists "profiles_admin_update" on public.profiles;
drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (
    id = (select auth.uid())
    and (
      (not (select public.is_admin()) and role = 'user')
      or ((select public.is_admin()) and role = 'admin')
    )
  );

drop policy if exists "tasks_read_self_or_admin" on public.tasks;
drop policy if exists "tasks_read_self" on public.tasks;
create policy "tasks_read_self" on public.tasks
  for select to authenticated
  using (user_id = (select auth.uid()) and not (select public.is_admin()));

drop policy if exists "tasks_create_self_or_admin" on public.tasks;
drop policy if exists "tasks_create_self" on public.tasks;
create policy "tasks_create_self" on public.tasks
  for insert to authenticated
  with check (user_id = (select auth.uid()) and not (select public.is_admin()));

drop policy if exists "tasks_update_self_or_admin" on public.tasks;
drop policy if exists "tasks_update_self" on public.tasks;
create policy "tasks_update_self" on public.tasks
  for update to authenticated
  using (user_id = (select auth.uid()) and not (select public.is_admin()))
  with check (user_id = (select auth.uid()) and not (select public.is_admin()));

drop policy if exists "tasks_delete_self_or_admin" on public.tasks;
drop policy if exists "tasks_delete_self" on public.tasks;
create policy "tasks_delete_self" on public.tasks
  for delete to authenticated
  using (user_id = (select auth.uid()) and not (select public.is_admin()));
