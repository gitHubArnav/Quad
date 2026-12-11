# Quad redesign reconciliation

## Repository checks

- The application is the existing Next.js 16.4.6 App Router project under `web/`; keep its Next, React, TypeScript, Tailwind v4, and Turbopack setup.
- The repository already has a 101-record `data/clubs.json`, a directory page, club detail route, Supabase browser client, two database migrations, profile/application routes, and a club applicant dashboard. These are partial implementations and must be preserved or migrated deliberately.
- The supplied master spec's Appendix A says 102 records and includes a Beta Alpha Psi restoration; the current JSON has 101. Reconcile the discrepancy against the supplied CSVs before seeding; never infer a club row.
- Current SQL uses text IDs (`org-3983`), `saved_clubs`, `club_applications`, and `club_admin` roles. The master spec uses UUID clubs, `user_clubs`, `tracker_entries`, and an `admin` role. Preserve public slug routes and existing saved/application data when designing the additive migration.
- Sign-in now offers UCLA email OTP and Google OAuth. Both enforce the exact `@g.ucla.edu` or `@ucla.edu` email domain; Google Calendar OAuth is separate.
- Existing app is a single client-rendered directory with hash navigation. Replace it incrementally with route-based public and signed-in layouts; preserve search, filtering, saved data, notes, calendar export, and club details during the transition.

## Implementation status

- Added the Campus Ledger visual foundation, Google Sans UI and editorial display type, Quad mark, public landing page, and signed-in responsive navigation.
- Added additive Supabase data structures and backfill from the current saved-club and application tables.
- Added UCLA email OTP alongside Google sign-in, with server callback domain enforcement.
- Added onboarding, For you, My list, Applications, Calendar, Settings, and Privacy routes.
- Existing club details and application workspace remain available. Deadlines and descriptions are not invented.
- Still requires Supabase owner setup and credentials for live accounts. Full Google Calendar API synchronization and scheduled reminder delivery require server integration and credentials; `.ics` export is available for verified events.
- The PDF requests 102 organizations while supplied data currently contains 101. Keep the discrepancy unresolved until the source records are confirmed.

## Owner configuration

- A Supabase project and Google OAuth/Calendar credentials are required for live auth and sync.
- Resend credentials are optional for email reminders.
- Google Calendar sync and UCLA logo display must remain clearly not configured until credentials and approved brand assets are supplied.
