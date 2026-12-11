# Quad

Find your people. Find your place. Club discovery, recruitment tracking and a self-updating calendar for UCLA students.

The app lives in `web/` (Next.js 16, React 19, Tailwind CSS 4, Supabase).

## Running Quad locally

Prerequisites (the owner sets these up; the code reads them from `web/.env.local` and degrades honestly when any are missing):

1. **Supabase project** with Email auth using a **6-digit OTP code**. Add `http://localhost:3000` and the production URL to the redirect URLs.
   Env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
2. **Google Cloud project** with the Google Calendar API enabled, an OAuth consent screen (External, Testing mode, test users added) and a Web client with redirect URIs `http://localhost:3000/api/google/callback` and `https://<prod-domain>/api/google/callback`.
   Env: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`. While in Testing mode only listed test users (max 100) can connect; Google verification is needed before public launch.
3. `TOKEN_ENCRYPTION_KEY`: 32 random bytes, base64 (`openssl rand -base64 32`).
4. `CRON_SECRET`: a random secret for the cron endpoints.
5. Optional: a Resend account and verified sender: `RESEND_API_KEY`, `REMINDER_FROM_EMAIL`. Without them, email reminders are hidden.
6. `NEXT_PUBLIC_SITE_URL`: the production URL.
7. UCLA logo: only after UCLA Trademarks & Licensing permission, place the official file at `web/public/brand/ucla/ucla-wordmark.svg` and set `NEXT_PUBLIC_UCLA_MARK_ENABLED=true`. Otherwise the plain text "UCLA" is shown.
8. After your first sign-in, make yourself admin in the Supabase SQL editor:
   `update profiles set role = 'admin' where email = '<your email>';`

Then:

```bash
cd web
cp .env.example .env.local      # fill in the values
npm install
# apply the schema: run the files in supabase/migrations/ in order in the SQL editor,
# or with the Supabase CLI: npx supabase link && npx supabase db push
npm run db:seed                 # loads the 102 clubs and the majors list
npm run dev
```

Checks: `npm run lint`, `npx tsc --noEmit`, `npm run test`, `npm run build`.

Crons are defined in `web/vercel.json` (calendar sync every 15 minutes, reminders daily at 15:00 UTC). Vercel Hobby only allows daily crons: there, set calendar-sync to daily; changes still sync immediately after each action.

`npm run db:types` regenerates `lib/database.types.ts` from a local Supabase (needs the Supabase CLI and Docker).
