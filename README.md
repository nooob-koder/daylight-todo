# Sunshine — online version

This folder contains the static Sunshine app, a small Vercel configuration endpoint, and the Supabase database setup. Supabase Auth stores password hashes and sessions; the app does not store PINs. Usernames are mapped to non-deliverable `@users.example.com` addresses so people can sign in without entering email addresses.

## One-time setup

### 1. Create the Supabase project

Create a Supabase project. In **Authentication settings**, turn off email confirmation because profiles use usernames rather than real email addresses.

In the Supabase **SQL Editor**, paste and run `supabase/schema.sql`. This creates the profiles and task tables, row-level security rules, and the Admin-only profile deletion function.

In **Authentication → Users**, create the initial Admin Auth user with email `admin@users.example.com` and the requested initial password. Then paste and run `supabase/seed-admin.sql` in the SQL Editor. That assigns the Admin role to the account. The Admin can switch between profiles, view their tasks, and delete profiles.

New users create their own profile from the sign-in screen. Their PIN must be 6–12 digits, and they choose one of the built-in icons. Admin can change the Admin password from **Appearance → Change password**. Since the internal email addresses cannot receive mail, forgotten PINs must be handled by the Supabase project owner in the Dashboard.

### 2. Put the project in GitHub

Create a **private** GitHub repository and upload the files and folders in this project. Keep the `api` and `supabase` folders in place. There is no build step or package installation.

### 3. Deploy from GitHub to Vercel

Import the GitHub repository in Vercel. Add these two environment variables before deploying:

- `SUPABASE_URL` — the Project URL from Supabase.
- `SUPABASE_PUBLISHABLE_KEY` — the publishable key from Supabase (the older `anon` public key also works).

Do **not** add a Supabase `service_role` or secret key to the website. The publishable key is returned to the browser; it is safe only because the tables use the included row-level security rules. Vercel deploys the static files and `api/config.js`.

After deployment, open the Vercel URL and sign in as `Admin`. Change the initial password before sharing the URL. Anyone who knows the initial Admin password could otherwise access every profile. The app's task data stays in Supabase and follows the signed-in profile across devices.

## Notes

- Use the same username and PIN on each device to reach the same cloud profile.
- There is no email-based PIN recovery because users do not provide real email addresses. A Supabase project owner can reset an account from the Dashboard.
- Browser reminders require notification permission and the page to be running or resumed. This app does not use a push-notification server to schedule reminders while the browser is fully closed.
- Supabase's free project may pause after inactivity; check its current plan details when creating the project.

## Offline use

Open Sunshine online once in the browser and sign in. The app shell and your profile/task data are then saved on that device. The next time you open it without a connection, you can view the saved tasks and add, edit, complete, and delete tasks. Changes are queued on that device and uploaded automatically after the connection returns; the app displays a status message while offline or while changes are waiting.

Offline access requires a previously signed-in session on the same browser and device. First-time sign-in, creating profiles, and getting tasks from another device still require internet. Keep the browser storage intact until pending changes sync.

Each profile can change its visible name in **Settings & appearance → Your display name**. The sign-in username does not change.

