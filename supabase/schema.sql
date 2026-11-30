-- Daylight cloud schema. Run this in the Supabase SQL Editor.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_]{3,24}$'),
  icon text not null default '🌿',
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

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
  created_at timestamptz not null default now(),
  scheduled_at timestamptz,
  reminder_sent_at timestamptz,
  task_group text not null default 'general' check (task_group in ('important','general')),
  category text not null default 'General' check (char_length(category) between 1 and 40),
  category_emoji text not null default '📌' check (char_length(category_emoji) between 1 and 8)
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



create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null,
  subscription jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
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
create index if not exists tasks_due_reminders_idx
  on public.tasks (scheduled_at)
  where reminder = true and done = false and reminder_sent_at is null;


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
