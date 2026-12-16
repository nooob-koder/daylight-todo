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
