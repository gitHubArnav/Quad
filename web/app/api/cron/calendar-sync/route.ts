import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({ skipped: "Calendar connection is no longer available." }, { status: 410 });
}
