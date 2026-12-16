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
