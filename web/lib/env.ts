// Capability flags derived from environment variables. Code degrades honestly when any
// are missing (spec Part 0.3): the related control is hidden or shows "Not configured".

export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "",
  uclaMarkEnabled: process.env.NEXT_PUBLIC_UCLA_MARK_ENABLED === "true",
};

export function isSupabaseConfigured(): boolean {
  return Boolean(env.supabaseUrl && env.supabaseAnonKey);
}

/** Server-only checks. Read lazily so client bundles never reference secrets. */
export function isServiceRoleConfigured(): boolean {
  return Boolean(env.supabaseUrl && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function isGoogleConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GOOGLE_REDIRECT_URI &&
      process.env.TOKEN_ENCRYPTION_KEY &&
      isServiceRoleConfigured(),
  );
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.REMINDER_FROM_EMAIL && isServiceRoleConfigured());
}

// Any email can sign in (owner decision, Dec 2026): students may use personal addresses.
export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
