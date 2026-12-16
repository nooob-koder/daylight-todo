-- Sunshine cloud schema. Run this in the Supabase SQL Editor.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_]{3,24}$'),
  display_name text not null default '',
  icon text not null default '🦋',
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists display_name text not null default '';
update public.profiles set display_name = username where btrim(display_name) = '';
alter table public.profiles drop constraint if exists profiles_display_name_length_check;
alter table public.profiles add constraint profiles_display_name_length_check
  check (char_length(btrim(display_name)) between 1 and 40);

create or replace function public.profiles_default_display_name()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if btrim(coalesce(new.display_name, '')) = '' then
    new.display_name := new.username;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_default_display_name on public.profiles;
create trigger profiles_default_display_name
  before insert on public.profiles
  for each row
  execute function public.profiles_default_display_name();

create unique index if not exists profiles_username_lower_unique
  on public.profiles (lower(username));

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  task_date date not null,
  task_time time not null,
  reminder boolean not null default true,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists tasks_user_date_idx on public.tasks (user_id, task_date, task_time);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

alter table public.profiles enable row level security;
alter table public.tasks enable row level security;

drop policy if exists "profiles_read_self_or_admin" on public.profiles;
create policy "profiles_read_self_or_admin" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "profiles_create_self_as_user" on public.profiles;
create policy "profiles_create_self_as_user" on public.profiles
  for insert to authenticated
  with check (
    role = 'user'
    and (
      (
        id = (select auth.uid())
        and exists (
          select 1 from public.app_settings s
          where s.id = 1 and s.allow_signups = true
        )
      )
      or (select public.is_admin())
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

drop policy if exists "profiles_admin_delete" on public.profiles;
create policy "profiles_admin_delete" on public.profiles
  for delete to authenticated
  using ((select public.is_admin()) and role <> 'admin');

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

grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;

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

create or replace function public.admin_delete_profile(target_profile uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_admin()) then
    raise exception 'Not authorized';
  end if;
  if target_profile = (select auth.uid()) then
    raise exception 'The current Admin profile cannot be deleted';
  end if;
  if exists (select 1 from public.profiles p where p.id = target_profile and p.role = 'admin') then
    raise exception 'Admin profiles cannot be deleted here';
  end if;
  delete from auth.users where id = target_profile;
end;
$$;

revoke all on function public.admin_delete_profile(uuid) from public, anon;
grant execute on function public.admin_delete_profile(uuid) to authenticated;

create or replace function public.admin_reset_user_pin(target_profile uuid, new_pin text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_admin()) then
    raise exception 'Not authorized';
  end if;
  if target_profile = (select auth.uid()) then
    raise exception 'Use Change password for the Admin account';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = target_profile and p.role = 'user'
  ) then
    raise exception 'User profile not found';
  end if;
  if coalesce(new_pin, '') !~ '^\d{6,12}$' then
    raise exception 'Choose a numeric PIN with 6-12 digits';
  end if;

  update auth.users
  set encrypted_password = extensions.crypt(new_pin, extensions.gen_salt('bf', 10)),
      updated_at = now()
  where id = target_profile;

  delete from auth.refresh_tokens where user_id = target_profile::text;
  delete from auth.sessions where user_id = target_profile;
  delete from public.password_reset_requests where profile_id = target_profile;
end;
$$;

revoke all on function public.admin_reset_user_pin(uuid, text) from public, anon;
grant execute on function public.admin_reset_user_pin(uuid, text) to authenticated;
alter table public.tasks add column if not exists reminder_snoozed_until timestamptz;
create index if not exists tasks_snoozed_reminders_idx on public.tasks (reminder_snoozed_until) where reminder_snoozed_until is not null and reminder = true and done = false;
