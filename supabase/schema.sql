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
  with check (id = (select auth.uid()) and role = 'user');

drop policy if exists "profiles_update_self_as_user" on public.profiles;
create policy "profiles_update_self_as_user" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) and role = 'user')
  with check (id = (select auth.uid()) and role = 'user');

drop policy if exists "profiles_admin_update" on public.profiles;
create policy "profiles_admin_update" on public.profiles
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "profiles_admin_delete" on public.profiles;
create policy "profiles_admin_delete" on public.profiles
  for delete to authenticated
  using ((select public.is_admin()) and role <> 'admin');

drop policy if exists "tasks_read_self_or_admin" on public.tasks;
create policy "tasks_read_self_or_admin" on public.tasks
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "tasks_create_self_or_admin" on public.tasks;
create policy "tasks_create_self_or_admin" on public.tasks
  for insert to authenticated
  with check (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "tasks_update_self_or_admin" on public.tasks;
create policy "tasks_update_self_or_admin" on public.tasks
  for update to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()))
  with check (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "tasks_delete_self_or_admin" on public.tasks;
create policy "tasks_delete_self_or_admin" on public.tasks
  for delete to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;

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
alter table public.tasks add column if not exists reminder_snoozed_until timestamptz;
create index if not exists tasks_snoozed_reminders_idx on public.tasks (reminder_snoozed_until) where reminder_snoozed_until is not null and reminder = true and done = false;
