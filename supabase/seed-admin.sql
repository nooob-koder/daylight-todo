-- First create the Admin Auth user in Supabase using this internal email:
-- admin@users.example.com
-- Set its initial password privately in the Supabase Dashboard.
-- Then run this once to give that account the Admin role.
insert into public.profiles (id, username, icon, role)
select id, 'Admin', '🛡️', 'admin'
from auth.users
where lower(email) = 'admin@users.example.com'
on conflict (id) do update
set username = excluded.username,
    icon = excluded.icon,
    role = 'admin';

