import { describe, expect, it, vi } from "vitest";
import { backoffMs, processItem, type GoogleCtx, type SyncItemRow } from "@/lib/google/sync";
import type { SyncableItem } from "@/lib/data/calendar";

const row = (o: Partial<SyncItemRow>): SyncItemRow => ({ id: "r", user_id: "u", source_type: "club_event", source_id: "s", google_event_id: null, desired_state: "present", attempts: 0, last_synced_at: null, ...o });
const item: SyncableItem = { key: "k", kind: "club_event", sourceId: "s", type: "info_session", title: "Info session", startsAt: "2027-01-08T00:00:00Z", endsAt: null, allDay: false, location: null, url: null, description: null, clubId: "c", clubName: "Club", clubSlug: "club", updatedAt: "2027-01-02T00:00:00Z" };
const ctx = (f: typeof fetch, getToken = vi.fn(async () => "t")): GoogleCtx => ({ fetch: f, calendarId: "cal", getToken, siteUrl: "https://quad.test" });
const res = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });

describe("processItem", () => {
  it("creates", async () => {
    const f = vi.fn(async () => res(200, { id: "g1" }));
    expect(await processItem(row({}), item, ctx(f as unknown as typeof fetch))).toEqual({ ok: true, googleEventId: "g1" });
    expect((f.mock.calls[0] as unknown[])[1]).toMatchObject({ method: "POST" });
  });
  it("patches changed items", async () => {
    const f = vi.fn(async () => res(200, {}));
    await processItem(row({ google_event_id: "g1", last_synced_at: "2027-01-01T00:00:00Z" }), item, ctx(f as unknown as typeof fetch));
    expect((f.mock.calls[0] as unknown[])[1]).toMatchObject({ method: "PATCH" });
  });
  it("delete 404 counts as success", async () => {
    const f = vi.fn(async () => res(404));
    expect(await processItem(row({ desired_state: "absent", google_event_id: "g1" }), undefined, ctx(f as unknown as typeof fetch))).toEqual({ ok: true, googleEventId: null });
  });
  it("401 refreshes and retries once", async () => {
    const f = vi.fn().mockResolvedValueOnce(res(401)).mockResolvedValueOnce(res(200, { id: "g2" }));
    const getToken = vi.fn(async () => "t");
    expect(await processItem(row({}), item, ctx(f as unknown as typeof fetch, getToken))).toEqual({ ok: true, googleEventId: "g2" });
    expect(getToken).toHaveBeenLastCalledWith(true);
  });
  it("429 is retryable", async () => {
    const f = vi.fn(async () => res(429));
    expect(await processItem(row({}), item, ctx(f as unknown as typeof fetch))).toMatchObject({ ok: false, retry: true });
  });
  it("404 on create signals calendar recreation", async () => {
    const f = vi.fn(async () => res(404));
    expect(await processItem(row({}), item, ctx(f as unknown as typeof fetch))).toMatchObject({ calendarMissing: true });
  });
  it("backoff doubles and caps at 6 hours", () => {
    expect(backoffMs(1)).toBe(120_000);
    expect(backoffMs(20)).toBe(6 * 3600_000);
  });
});
