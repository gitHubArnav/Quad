# Redesign notes

Implemented against the master spec (Parts 0–17) on branch `redesign`.

## Verified
- `npx tsc --noEmit`: clean. `npm run lint`: 0 errors (7 warnings: full-page navigations after sign-out/download).
- `npm run test`: 47 unit tests pass (recruitment, recommendations, dates/DST, ICS, slugs + seed, token crypto, Google sync paths, zod schemas, avatar initials).
- `next build` passes (fonts mocked in the sandbox because fonts.googleapis.com is blocked there; real builds fetch them normally).
- Smoke test of the production server: `/`, `/explore`, `/login`, `/privacy`, `/clubs/uig` return 200; `/for-you` redirects to login when signed out; an invalid feed token returns 404.

## Deviations
- **Sign-in is open to any email** (owner decision, Dec 2026), replacing Part 11.2's UCLA-only rule. The domain trigger is dropped in the migration; client and server only check for a valid email.
- `lib/database.types.ts` is not generated (needs the Supabase CLI + Docker). Data access maps rows to `lib/types.ts`.
- Recommendations are computed per request instead of cached under `recs:<userId>`; the inputs (club index, save signals) are cached.
- The Google `calendar.app.created` scope was checked against Google's docs: it allows creating the Quad calendar and managing its events.
- Not done yet: Playwright e2e/axe suites, Testing Library component tests, `/dev/ui` page, Lighthouse budgets, the visual QA pass at every width.
- Meta Astryx UI was not added: Part 14.3 forbids UI kits, and its API couldn't be verified here.
