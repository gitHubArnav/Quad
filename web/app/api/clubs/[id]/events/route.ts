import { NextResponse, type NextRequest } from "next/server";
import { getClubEvents } from "@/lib/data/clubs";
import { uuid } from "@/lib/validation";

// spec-extension: Saved's "Add all events to calendar" needs a club's upcoming event ids
// without loading every club's events into the Saved page. Public data only.
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/clubs/[id]/events">) {
  const { id } = await ctx.params;
  if (!uuid.safeParse(id).success) return NextResponse.json({ ids: [] }, { status: 400 });
  const events = await getClubEvents(id);
  const now = Date.now();
  return NextResponse.json({ ids: events.filter((e) => new Date(e.endsAt ?? e.startsAt).getTime() >= now).map((e) => e.id) });
}
