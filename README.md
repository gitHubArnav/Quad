# Quad

Quad helps UCLA students discover student organizations, follow recruitment dates, track applications, and manage application materials. Clubs can manage applicant questions and review submissions through the club portal.

The Next.js application is in `web/`. It uses Next.js 16, React 19, Tailwind CSS 4, and Supabase.

## Features

- Explore clubs by category and search, and view recruitment information.
- Track clubs and application stages with reminders and calendar integration.
- Create an applicant account, maintain a profile, and complete club applications in the Applicant Portal.
- Clubs can add and edit essay prompts, optional instructions, word limits, and an optional requested-document label such as “Resume”. Requested documents are PDF uploads stored in the private `application-resumes` Supabase Storage bucket. The current application form supports one requested document per application.
- Club staff can review applications and manage decisions in the club portal.
- The landing page includes an interactive product demo.

## Requirements

- Node.js and npm
- A Supabase project with email authentication enabled
- Google Cloud OAuth credentials for Google Calendar integration (optional)
- Resend credentials for reminder email (optional)

## Configuration

Create `web/.env.local` and set the values used by the features you want enabled:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public Supabase client key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side administrative operations. Keep secret. |
| `NEXT_PUBLIC_SITE_URL` | App origin used for redirects and links. Use `http://localhost:3000` locally. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Google Calendar OAuth |
| `TOKEN_ENCRYPTION_KEY` | Base64-encoded 32-byte key for encrypted OAuth tokens. Generate with `openssl rand -base64 32`. |
| `RESEND_API_KEY`, `REMINDER_FROM_EMAIL` | Reminder email delivery |
| `CRON_SECRET` | Authorization for scheduled endpoints |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Optional contact address |
| `NEXT_PUBLIC_UCLA_MARK_ENABLED` | Set to `true` only when approved UCLA brand artwork is installed. |

Supabase email sign-in uses email verification codes. Configure the Supabase Auth email template and SMTP provider to deliver the expected code format, and add local and production origins to the allowed redirect URLs. Email, Google Calendar, and other integrations require their corresponding credentials.

## Run locally

```bash
cd web
npm install
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Apply all migrations in `web/supabase/migrations/` to the linked project before using the latest features. The migrations create the application tables, access policies, storage bucket, and fields used by application instructions and requested documents.

To make an account a Quad administrator, update its profile role in Supabase after signing in:

```sql
update public.profiles
set role = 'admin'
where email = 'your-email@example.com';
```

Admin access is sensitive. Only grant it to trusted maintainers.

## Development commands

Run these from `web/`:

```bash
npm run dev
npm run lint
npm run typecheck
npm run test
npm run build
```

The scheduled endpoints are configured in `web/vercel.json`. Calendar sync and reminder delivery also depend on the required integrations being configured.
