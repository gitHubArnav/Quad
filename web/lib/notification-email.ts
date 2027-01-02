import "server-only";
import { isEmailConfigured } from "@/lib/env";

export async function sendNotificationEmail(to: string, subject: string, text: string): Promise<boolean> {
  if (!isEmailConfigured()) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.REMINDER_FROM_EMAIL, to: [to], subject, text }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
