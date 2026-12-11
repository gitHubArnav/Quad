# Quad — UCLA clubs

Quad helps UCLA students explore student organizations, save clubs, and prepare and track applications. It uses Next.js for the website and Supabase for accounts, Postgres data, and private application files. Club entries come from the supplied directory files; missing descriptions, requirements, and dates are left blank until clubs provide them.

## Run locally

```bash
cd web
cp .env.example .env.local
npm install
npm run dev
```

Open http://localhost:3000. You can browse the imported directory without credentials. Account-specific features need the Supabase setup below.

## Connect Supabase

1. Create a Supabase project and copy its project URL and publishable/anon key into `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
2. In Supabase **SQL Editor**, run these files in order:
   - `supabase/migrations/202611250001_quad.sql`
   - `supabase/seed.sql`
   - `supabase/migrations/202611250002_google_auth_applications.sql`
   - `supabase/migrations/202611280001_campus_ledger_core.sql`
3. Restart the dev server after changing `.env.local`.
4. In Supabase Auth, enable email OTP and Google as providers. Set the site URL and allowed redirects to include `http://localhost:3000` and your deployed site’s `/auth/callback` route. The SQL migration includes an optional Before User Created hook; install it in Supabase Auth Hooks to block non-UCLA accounts at signup. Google OAuth callback also checks the email domain on every login.
5. Allowed accounts are `@g.ucla.edu` and `@ucla.edu`. For email codes, make sure your Supabase email template includes `{{ .Token }}`.

Keep secrets in `.env.local`, never in source control. `SUPABASE_SERVICE_ROLE_KEY` is server-only and must not be prefixed with `NEXT_PUBLIC_`.

## Current routes

- `/` — public landing page
- `/explore` — club directory, filters, details, saved clubs, and the legacy page sections
- `/clubs/[slug]` — club information
- `/login` — UCLA email code or Google sign-in
- `/onboarding` — student profile setup
- `/for-you` — recommendations based on the profile and club fields
- `/saved` — saved club hub
- `/tracker` — application status and notes
- `/applications/[clubId]` — club-specific application workspace
- `/calendar` — saved-club dates in agenda or month view, with `.ics` download
- `/profile`, `/settings`, `/privacy`

## Data and integration notes

The current imported directory has 101 records. The PDF appendix says 102; the source files should be reconciled before another club is added. Application deadlines, club descriptions, prompts, and event dates should only be populated from club-provided or otherwise verified sources. The calendar export works for dates present in the database; live Google Calendar two-way sync and email reminders still require their OAuth/worker configuration. See `docs/redesign-notes.md` for the migration reconciliation notes.
