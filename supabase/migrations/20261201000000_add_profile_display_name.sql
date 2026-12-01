alter table public.profiles add column if not exists display_name text not null default '';
update public.profiles set display_name = username where btrim(display_name) = '';
alter table public.profiles drop constraint if exists profiles_display_name_length_check;
alter table public.profiles add constraint profiles_display_name_length_check
  check (char_length(btrim(display_name)) between 1 and 40);

