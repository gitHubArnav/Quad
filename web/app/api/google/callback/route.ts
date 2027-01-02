import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({ error: "Calendar connection is no longer available." }, { status: 410 });
}
