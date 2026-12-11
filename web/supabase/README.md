# Supabase setup for Quad

The directory and calendar read from Supabase when the app has credentials and the tables are populated. Saved clubs and notes are stored per signed-in user. If Supabase is not configured yet, the directory uses `data/clubs.json` and saved clubs stay in that browser.

## Create the database

1. In your Supabase project, open **SQL Editor**.
2. Run `supabase/migrations/202611250001_quad.sql`, then run `supabase/migrations/202611250002_google_auth_applications.sql`.
3. Run `supabase/seed.sql`. It imports the 101 supplied organizations. Their membership type and recruiting dates stay empty because the source files do not include verified application/open classification or deadlines.
4. In Supabase, open **Authentication → Hooks** and enable `public.enforce_quad_ucla_email` as the **Before User Created** hook. It blocks accounts outside `@g.ucla.edu` and `@ucla.edu` when they register.
5. In **Project Settings → API**, copy the Project URL and publishable/anon key. In this app's `web` folder, make a copy of `.env.example` named `.env.local` and paste those values. Restart `npm run dev` after saving it.

## Enable Google login

1. In Google Cloud Console, create a **Web application** OAuth client.
2. Add `http://localhost:3000` under **Authorized JavaScript origins** for local development.
3. In Supabase **Authentication → Providers → Google**, copy the callback URL shown there. Add that URL under the Google OAuth client's **Authorized redirect URIs**, then paste the Google client ID and secret into the Supabase Google provider settings.
4. In Supabase **Authentication → URL Configuration**, add `http://localhost:3000/auth/callback` to the allowed redirect URLs.
5. Use **Sign in with Google** in Quad and enter a UCLA email. The Google chooser redirects back to Quad; Quad verifies the returned email domain and club account role.

Do not use Google's `hd` parameter as the security check: it is only a sign-in hint. Quad checks the email in the OAuth callback, and the Supabase hook checks new account creation on the server. The hook accepts exactly `@g.ucla.edu` and `@ucla.edu`.

The publishable key is intended for browser use. Never put a Supabase `service_role` key in a `NEXT_PUBLIC_` variable or commit it to GitHub.

## Per-user behavior

- `profiles` is created when an auth account is created and always starts with the `student` role.
- Google-created accounts fill the reusable profile once they finish login. Resume/CV uploads are private files in Supabase Storage, limited to PDF/Word and 10 MB.
- `saved_clubs` and `club_applications` are protected by row-level security and use `auth.uid()` so students can access only their own rows.
- `club_application_prompts` and `club_application_requirements` hold club-supplied questions and requirements. They remain empty until clubs provide them; the application page does not invent official prompts or deadlines.
- Students save answers, checklist progress, private files, notes, status, and submission timestamp to their account. The club dashboard can read applicants and their uploaded files only for assigned club IDs.
- Club accounts use the same UCLA email sign-in screen, but only a verified user assigned a club in `club_admins` can use club access. Add club assignments through a trusted Supabase admin workflow; do not let the public app insert those records.
- Club admins can read applications only for assigned club IDs. The database does not create a separate SQL query for each user; the same queries are safely scoped to the signed-in user's ID.
- Calendar events are shared club records. Add actual dates to `club_events`; the app intentionally does not generate sample dates.

The query helpers in `lib/quad-queries.ts` load the directory and events, and read/write the signed-in user's saved clubs and notes. Supabase RLS remains the access-control boundary even if someone changes browser code.
