import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { computeUserCalendar, type SyncableItem } from "@/lib/data/calendar";
import { summaryFor } from "@/lib/ics";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { decrypt, encrypt } from "./crypto";
import { OAuthError, refreshAccessToken } from "./oauth";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const API = "https://www.googleapis.com/calendar/v3";
const SYNC_WINDOW_PAST_DAYS = 30;
const SYNC_WINDOW_FUTURE_DAYS = 365;
const MAX_ATTEMPTS = 8;

export type SyncSource = "club_event" | "deadline" | "personal_event" | "reminder";
export type SyncItemRow = {
  id: string;
  user_id: string;
  source_type: SyncSource;
  source_id: string;
  google_event_id: string | null;
  desired_state: "present" | "absent";
  attempts: number;
  last_synced_at: string | null;
};

export type SyncResult = { synced: number; failed: number; remaining: number };

/** Exponential backoff: 2^attempts minutes, max 6 hours. */
export function backoffMs(attempts: number): number {
  return Math.min(2 ** attempts * 60_000, 6 * 60 * 60_000);
}

/** Google event body for a calendar item (Part 11.6). */
export function eventBody(item: SyncableItem, siteUrl: string) {
  const clubUrl = item.clubSlug ? `${siteUrl}/clubs/${item.clubSlug}` : siteUrl;
  const description = [clubUrl, item.url].filter(Boolean).join("\n");
  const tz = "America/Los_Angeles";
  let start: Row;
  let end: Row;
  if (item.allDay) {
    const d = new Date(item.startsAt);
    const key = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
    const next = new Date(Date.parse(`${key}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
    start = { date: key };
    end = { date: next };
  } else if (item.kind === "deadline") {
    const e = new Date(item.startsAt);
    start = { dateTime: new Date(e.getTime() - 30 * 60_000).toISOString(), timeZone: tz };
    end = { dateTime: e.toISOString(), timeZone: tz };
  } else {
    const s = new Date(item.startsAt);
    const fallback = item.kind === "reminder" ? 15 : 30;
    const e = item.endsAt ? new Date(item.endsAt) : new Date(s.getTime() + fallback * 60_000);
    start = { dateTime: s.toISOString(), timeZone: tz };
    end = { dateTime: e.toISOString(), timeZone: tz };
  }
  const popup = item.kind === "reminder" ? 0 : (item.reminderMinutes ?? 30);
  return {
    summary: summaryFor(item),
    description,
    location: item.location ?? undefined,
    start,
    end,
    reminders: { useDefault: false, overrides: [{ method: "popup", minutes: popup }] },
    source: { title: "Quad", url: clubUrl },
    extendedProperties: { private: { quadSourceType: item.kind, quadSourceId: item.sourceId } },
  };
}

export type GoogleCtx = {
  fetch: typeof fetch;
  calendarId: string;
  getToken: (forceRefresh?: boolean) => Promise<string>;
  siteUrl: string;
};

export type ItemOutcome =
  | { ok: true; googleEventId: string | null }
  | { ok: false; retry: boolean; error: string; calendarMissing?: boolean };

async function call(ctx: GoogleCtx, method: string, path: string, body?: unknown): Promise<Response> {
  const send = async (token: string) =>
    ctx.fetch(`${API}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  let res = await send(await ctx.getToken());
  if (res.status === 401) res = await send(await ctx.getToken(true));
  return res;
}

/** Apply one sync item to Google. Pure apart from ctx.fetch. */
export async function processItem(row: SyncItemRow, item: SyncableItem | undefined, ctx: GoogleCtx): Promise<ItemOutcome> {
  const cal = encodeURIComponent(ctx.calendarId);
  const wantPresent = row.desired_state === "present" && item;

  if (!wantPresent) {
    if (!row.google_event_id) return { ok: true, googleEventId: null };
    const res = await call(ctx, "DELETE", `/calendars/${cal}/events/${encodeURIComponent(row.google_event_id)}`);
    if (res.ok || res.status === 404 || res.status === 410) return { ok: true, googleEventId: null };
    return failure(res);
  }

  const body = eventBody(item, ctx.siteUrl);
  if (!row.google_event_id) {
    const res = await call(ctx, "POST", `/calendars/${cal}/events`, body);
    if (res.status === 404) return { ok: false, retry: true, error: "calendar_missing", calendarMissing: true };
    if (!res.ok) return failure(res);
    const json = (await res.json()) as { id: string };
    return { ok: true, googleEventId: json.id };
  }

  const changed = !row.last_synced_at || !item.updatedAt || new Date(item.updatedAt) > new Date(row.last_synced_at);
  if (!changed) return { ok: true, googleEventId: row.google_event_id };
  const res = await call(ctx, "PATCH", `/calendars/${cal}/events/${encodeURIComponent(row.google_event_id)}`, body);
  if (res.status === 404 || res.status === 410) {
    // Event or calendar gone: recreate the event.
    const created = await call(ctx, "POST", `/calendars/${cal}/events`, body);
    if (created.status === 404) return { ok: false, retry: true, error: "calendar_missing", calendarMissing: true };
    if (!created.ok) return failure(created);
    return { ok: true, googleEventId: ((await created.json()) as { id: string }).id };
  }
  if (!res.ok) return failure(res);
  return { ok: true, googleEventId: row.google_event_id };
}

async function failure(res: Response): Promise<ItemOutcome> {
  const text = await res.text().catch(() => "");
  const rateLimited = res.status === 429 || (res.status === 403 && /rate|quota/i.test(text));
  return { ok: false, retry: rateLimited || res.status >= 500, error: `${res.status} ${text.slice(0, 200)}` };
}

/** Recompute desired state for a user's calendar and upsert dirty sync items. */
export async function markCalendarDirty(userId: string, db: SupabaseClient | null = createAdminClient()): Promise<void> {
  if (!db) return;
  const { data: conn } = await db.from("google_connections").select("user_id, status").eq("user_id", userId).maybeSingle();
  if (!conn) return;
  const { data: profile } = await db.from("profiles").select("google_include_reminders").eq("id", userId).maybeSingle();
  const now = Date.now();
  const items = await computeUserCalendar(
    db,
    userId,
    new Date(now - SYNC_WINDOW_PAST_DAYS * 86_400_000),
    new Date(now + SYNC_WINDOW_FUTURE_DAYS * 86_400_000),
    { includeReminders: profile?.google_include_reminders ?? true },
  );
  const desired = new Map(items.map((i) => [`${i.kind}:${i.sourceId}`, i]));
  const { data: existing } = await db.from("calendar_sync_items").select("*").eq("user_id", userId);
  const nowIso = new Date().toISOString();
  const upserts: Row[] = [];
  for (const row of (existing ?? []) as SyncItemRow[]) {
    const key = `${row.source_type}:${row.source_id}`;
    const item = desired.get(key);
    desired.delete(key);
    const state = item ? "present" : "absent";
    const stale = item && (!row.last_synced_at || (item as SyncableItem).updatedAt! > row.last_synced_at);
    if (row.desired_state !== state || stale) {
      upserts.push({ ...row, desired_state: state, dirty: true, next_attempt_at: nowIso, attempts: 0 });
    }
  }
  for (const item of desired.values()) {
    upserts.push({ user_id: userId, source_type: item.kind, source_id: item.sourceId, desired_state: "present", dirty: true, next_attempt_at: nowIso });
  }
  if (upserts.length) await db.from("calendar_sync_items").upsert(upserts, { onConflict: "user_id,source_type,source_id" });
}

/** Mark every user whose calendar includes a club (tracked or explicitly added events) dirty. Used after admin edits. */
export async function markClubDirtyForAllUsers(clubId: string): Promise<void> {
  const db = createAdminClient();
  if (!db) return;
  const [tracked, explicit] = await Promise.all([
    db.from("tracker_entries").select("user_id").eq("club_id", clubId),
    db.from("calendar_inclusions").select("user_id, club_events!inner(club_id)").eq("club_events.club_id", clubId),
  ]);
  const users = new Set<string>([...(tracked.data ?? []), ...(explicit.data ?? [])].map((r: Row) => r.user_id));
  const { data: connected } = await db.from("google_connections").select("user_id").in("user_id", [...users]);
  for (const r of connected ?? []) await markCalendarDirty(r.user_id, db);
}

async function createQuadCalendar(ctx: Omit<GoogleCtx, "calendarId">): Promise<string> {
  const res = await ctx.fetch(`${API}/calendars`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await ctx.getToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ summary: "Quad", timeZone: "America/Los_Angeles", description: "Club events and reminders from Quad" }),
  });
  if (!res.ok) throw new Error(`create calendar failed: ${res.status}`);
  return ((await res.json()) as { id: string }).id;
}

/** Token provider backed by google_connections, refreshing within 60s of expiry. */
export function tokenProvider(db: SupabaseClient, conn: Row, fetchImpl: typeof fetch = fetch) {
  let accessToken: string | null = conn.access_token_enc ? safeDecrypt(conn.access_token_enc) : null;
  let expiresAt = conn.access_token_expires_at ? new Date(conn.access_token_expires_at).getTime() : 0;
  return async (forceRefresh = false) => {
    if (!forceRefresh && accessToken && expiresAt - Date.now() > 60_000) return accessToken;
    try {
      const t = await refreshAccessToken(decrypt(conn.refresh_token_enc), fetchImpl);
      accessToken = t.access_token;
      expiresAt = Date.now() + t.expires_in * 1000;
      await db
        .from("google_connections")
        .update({ access_token_enc: encrypt(t.access_token), access_token_expires_at: new Date(expiresAt).toISOString(), status: "active", last_error: null })
        .eq("user_id", conn.user_id);
      return accessToken;
    } catch (e) {
      if (e instanceof OAuthError && e.code === "invalid_grant") {
        await db.from("google_connections").update({ status: "error", last_error: "reauth" }).eq("user_id", conn.user_id);
      }
      throw e;
    }
  };
}

function safeDecrypt(v: string): string | null {
  try {
    return decrypt(v);
  } catch {
    return null;
  }
}

/** Process a user's dirty sync items within a time budget. */
export async function syncUser(userId: string, opts: { budgetMs: number; fetchImpl?: typeof fetch } = { budgetMs: 2500 }): Promise<SyncResult> {
  const db = createAdminClient();
  const fetchImpl = opts.fetchImpl ?? fetch;
  if (!db) return { synced: 0, failed: 0, remaining: 0 };
  const started = Date.now();
  const { data: conn } = await db.from("google_connections").select("*").eq("user_id", userId).maybeSingle();
  if (!conn || conn.status === "revoked" || (conn.status === "error" && conn.last_error === "reauth")) {
    return { synced: 0, failed: 0, remaining: 0 };
  }
  const getToken = tokenProvider(db, conn, fetchImpl);
  let calendarId: string = conn.quad_calendar_id;
  if (!calendarId) {
    calendarId = await createQuadCalendar({ fetch: fetchImpl, getToken, siteUrl: env.siteUrl });
    await db.from("google_connections").update({ quad_calendar_id: calendarId }).eq("user_id", userId);
  }

  const { data: rows } = await db
    .from("calendar_sync_items")
    .select("*")
    .eq("user_id", userId)
    .eq("dirty", true)
    .lte("next_attempt_at", new Date().toISOString())
    .order("next_attempt_at")
    .limit(500);
  const pending = (rows ?? []) as SyncItemRow[];
  if (!pending.length) return { synced: 0, failed: 0, remaining: 0 };

  const now = Date.now();
  const { data: profile } = await db.from("profiles").select("google_include_reminders").eq("id", userId).maybeSingle();
  const items = await computeUserCalendar(db, userId, new Date(now - SYNC_WINDOW_PAST_DAYS * 86_400_000), new Date(now + SYNC_WINDOW_FUTURE_DAYS * 86_400_000), {
    includeReminders: profile?.google_include_reminders ?? true,
  });
  const byKey = new Map(items.map((i) => [`${i.kind}:${i.sourceId}`, i as SyncableItem]));

  let ctx: GoogleCtx = { fetch: fetchImpl, calendarId, getToken, siteUrl: env.siteUrl };
  let synced = 0;
  let failed = 0;
  let recreated = false;
  let index = 0;
  for (; index < pending.length; index++) {
    if (Date.now() - started > opts.budgetMs) break;
    const row = pending[index];
    const item = byKey.get(`${row.source_type}:${row.source_id}`);
    let outcome: ItemOutcome;
    try {
      outcome = await processItem(row, row.desired_state === "present" ? item : undefined, ctx);
    } catch (e) {
      outcome = { ok: false, retry: true, error: e instanceof Error ? e.message : "error" };
    }
    if (!outcome.ok && outcome.calendarMissing && !recreated) {
      // The user deleted the Quad calendar in Google: recreate it and resync everything.
      recreated = true;
      calendarId = await createQuadCalendar(ctx);
      ctx = { ...ctx, calendarId };
      await db.from("google_connections").update({ quad_calendar_id: calendarId }).eq("user_id", userId);
      await db.from("calendar_sync_items").update({ google_event_id: null, dirty: true, next_attempt_at: new Date().toISOString() }).eq("user_id", userId);
      for (const p of pending) p.google_event_id = null;
      index--;
      continue;
    }
    if (outcome.ok) {
      synced++;
      await db
        .from("calendar_sync_items")
        .update({ google_event_id: outcome.googleEventId, dirty: false, attempts: 0, last_error: null, last_synced_at: new Date().toISOString() })
        .eq("id", row.id);
    } else {
      failed++;
      const attempts = row.attempts + 1;
      await db
        .from("calendar_sync_items")
        .update({
          attempts,
          last_error: attempts >= MAX_ATTEMPTS ? outcome.error : null,
          dirty: attempts < MAX_ATTEMPTS,
          next_attempt_at: new Date(Date.now() + backoffMs(attempts)).toISOString(),
        })
        .eq("id", row.id);
    }
  }
  if (synced > 0) await db.from("google_connections").update({ last_synced_at: new Date().toISOString() }).eq("user_id", userId);
  return { synced, failed, remaining: pending.length - index };
}

/** Mark dirty and sync quickly. Call inside after() so responses aren't blocked. */
export async function syncAfterMutation(userId: string): Promise<void> {
  try {
    await markCalendarDirty(userId);
    await syncUser(userId, { budgetMs: 2500 });
  } catch (e) {
    console.error("google sync", e);
  }
}
