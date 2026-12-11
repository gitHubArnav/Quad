import "server-only";
import { createHmac } from "node:crypto";

/** Signed token for the one-click unsubscribe link in reminder emails. */
export function unsubscribeToken(userId: string): string {
  return createHmac("sha256", process.env.CRON_SECRET ?? "").update(`unsub:${userId}`).digest("base64url");
}
