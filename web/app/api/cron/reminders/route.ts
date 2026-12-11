import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { env, isEmailConfigured } from "@/lib/env";
import { formatDate, formatDeadline, formatTime } from "@/lib/dates";
import { unsubscribeToken } from "@/lib/email";

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/**
 * Cron: one email per opted-in user listing reminders due in 24h and tracked deadlines in 72h.
 * No-op when Resend isn't configured.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!isEmailConfigured()) return NextResponse.json({ skipped: "not configured" });
  const db = createAdminClient()!;
  const now = new Date();
  const in24 = new Date(now.getTime() + 86_400_000).toISOString();
  const in72 = new Date(now.getTime() + 3 * 86_400_000).toISOString();
  const { data: users } = await db.from("profiles").select("id, email, display_name").eq("email_reminders", true);
  let sent = 0;
  for (const u of users ?? []) {
    const [{ data: reminders }, { data: entries }] = await Promise.all([
      db.from("reminders").select("id, text, remind_at").eq("user_id", u.id).eq("done", false).is("emailed_at", null).gte("remind_at", now.toISOString()).lte("remind_at", in24),
      db.from("tracker_entries").select("club_id, clubs(name)").eq("user_id", u.id).eq("pipeline", "application"),
    ]);
    const clubIds = (entries ?? []).map((e) => e.club_id);
    const { data: cycles } = clubIds.length
      ? await db.from("recruitment_cycles").select("club_id, deadline_at").in("club_id", clubIds).gte("deadline_at", now.toISOString()).lte("deadline_at", in72)
      : { data: [] as { club_id: string; deadline_at: string }[] };
    if (!reminders?.length && !cycles?.length) continue;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const nameOf = (id: string) => ((entries ?? []).find((e) => e.club_id === id) as any)?.clubs?.name ?? "Club";
    const items = [
      ...(reminders ?? []).map((r) => `<li>${escapeHtml(r.text)} · ${formatDate(r.remind_at)}, ${formatTime(r.remind_at)}</li>`),
      ...(cycles ?? []).map((c) => `<li>${escapeHtml(nameOf(c.club_id))}: ${formatDeadline(c.deadline_at)}</li>`),
    ];
    const unsub = `${env.siteUrl}/api/email/unsubscribe?u=${u.id}&t=${unsubscribeToken(u.id)}`;
    const html = `<div style="font-family:system-ui,sans-serif;color:#131B2C;max-width:520px">
<p style="font-weight:700;font-size:18px;letter-spacing:-0.04em">quad</p>
<p>Coming up:</p><ul>${items.join("")}</ul>
<p><a href="${env.siteUrl}/for-you">Open Quad</a></p>
<p style="font-size:12px;color:#646B7A"><a href="${unsub}">Turn off email reminders</a></p></div>`;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.REMINDER_FROM_EMAIL, to: u.email, subject: "Your Quad reminders", html }),
    });
    if (res.ok) {
      sent++;
      if (reminders?.length) await db.from("reminders").update({ emailed_at: now.toISOString() }).in("id", reminders.map((r) => r.id));
    }
  }
  return NextResponse.json({ sent });
}
