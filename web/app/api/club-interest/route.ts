import { NextResponse } from "next/server";
import { z } from "zod";

const inquirySchema = z.object({
  clubName: z.string().trim().min(2).max(120),
  officerName: z.string().trim().min(2).max(100),
  officerEmail: z.string().trim().email().max(254),
  clubLink: z.string().trim().max(500).optional().default(""),
  interest: z.enum(["information", "applications", "both", "not_sure"]),
  details: z.string().trim().max(1500).optional().default(""),
  company: z.string().max(200).optional().default(""),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Please check the form and try again." }, { status: 400 });
  }

  const parsed = inquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Please fill in the required fields with valid information." }, { status: 400 });
  }

  // Quietly accept bot submissions without emailing the team.
  if (parsed.data.company) return NextResponse.json({ ok: true });

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.REMINDER_FROM_EMAIL;
  if (!apiKey || !from) {
    return NextResponse.json({ ok: false, error: "The club inquiry form is temporarily unavailable. Please email quad.ucla@gmail.com instead." }, { status: 503 });
  }

  const { clubName, officerName, officerEmail, clubLink, interest, details } = parsed.data;
  const interestLabel = {
    information: "Information Listing",
    applications: "Application Portal",
    both: "Both options",
    not_sure: "Not sure yet",
  }[interest];
  const text = [
    "New club inquiry from the Quad landing page",
    "",
    `Club: ${clubName}`,
    `Officer: ${officerName}`,
    `Officer email: ${officerEmail}`,
    `Club website or Instagram: ${clubLink || "Not provided"}`,
    `Interested in: ${interestLabel}`,
    "",
    "Additional details:",
    details || "None provided",
  ].join("\n");

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: ["quad.ucla@gmail.com"],
        reply_to: officerEmail,
        subject: `New club inquiry: ${clubName.replace(/[\r\n]/g, " ")}`,
        text,
      }),
    });
    if (!response.ok) throw new Error(`Resend responded ${response.status}`);
  } catch (error) {
    console.error("Club inquiry email failed", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ ok: false, error: "We couldn’t send your request right now. Please email quad.ucla@gmail.com instead." }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
