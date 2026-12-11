"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { deleteAccount, rotateIcsToken, signOut, updateProfileSection } from "@/app/(app)/actions/profile";
import { PageHeader } from "@/components/quad/PageHeader";
import { SettingsSection } from "@/components/quad/SettingsSection";
import { Button, ButtonLink, buttonClass } from "@/components/ui/Button";
import { ConfirmDialog, Dialog } from "@/components/ui/Dialog";
import { Checkbox, Field, Input, Toggle } from "@/components/ui/Field";
import { Badge } from "@/components/ui/Status";
import { useToast } from "@/components/ui/Toast";
import { useNow } from "@/components/ui/useNow";
import { relativeTime } from "@/lib/dates";
import type { Profile } from "@/lib/types";
import Link from "next/link";

const GOOGLE_ERRORS: Record<string, string> = {
  access_denied: "Google access wasn't granted.",
  workspace: "Your UCLA Google account doesn't allow this app. Connect a personal Google account instead.",
  unverified: "This app is still in testing with Google. Ask the Quad team to add your email as a tester.",
  not_configured: "Google Calendar isn't configured on this server.",
  error: "Couldn't connect Google Calendar. Try again.",
};

function hasLegacyData() {
  try {
    return Boolean(window.localStorage.getItem("quad:saved-clubs") || window.localStorage.getItem("quad:club-notes"));
  } catch {
    return false;
  }
}

export function SettingsView({
  profile,
  email,
  google,
  feedBase,
  capabilities,
}: {
  profile: Profile;
  email: string;
  google: { connected: boolean; status: string | null; lastSyncedAt: string | null; email: string | null; lastError: string | null };
  feedBase: string;
  capabilities: { google: boolean; email: boolean; deleteAccount: boolean };
}) {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const now = useNow();
  const [token, setToken] = useState(profile.icsToken);
  const [prefs, setPrefs] = useState({
    autoAddTrackedEvents: profile.autoAddTrackedEvents,
    googleIncludeReminders: profile.googleIncludeReminders,
    emailReminders: profile.emailReminders,
    dailyDigest: profile.dailyDigest,
  });
  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const [deleteCal, setDeleteCal] = useState(true);
  const [rotateOpen, setRotateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [legacy, setLegacy] = useState(false);
  const toasted = useRef(false);
  const feedUrl = `${feedBase}${token}.ics`;

  useEffect(() => {
    const t = setTimeout(() => setLegacy(hasLegacyData()), 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (toasted.current) return;
    const g = params.get("google");
    if (g === "connected") toast({ message: "Google Calendar connected" });
    if (g === "error") toast({ message: GOOGLE_ERRORS[params.get("reason") ?? "error"] ?? GOOGLE_ERRORS.error, tone: "error" });
    if (g) {
      toasted.current = true;
      window.history.replaceState(null, "", "/settings#calendar");
    }
  }, [params, toast]);

  const setPref = async (key: keyof typeof prefs, value: boolean) => {
    const before = prefs[key];
    setPrefs((p) => ({ ...p, [key]: value }));
    const res = await updateProfileSection({ [key]: value });
    if (!res.ok) {
      setPrefs((p) => ({ ...p, [key]: before }));
      toast({ message: "Couldn't save the setting. Try again.", tone: "error" });
    }
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ message: "Copied" });
    } catch {
      (document.getElementById("feed-url") as HTMLInputElement | null)?.select();
    }
  };

  const syncNow = async () => {
    setBusy("sync");
    const res = await fetch("/api/google/sync", { method: "POST" }).then((r) => r.json()).catch(() => null);
    setBusy(null);
    if (!res || res.error) return toast({ message: "Couldn't sync. Try again.", tone: "error" });
    toast({ message: res.failed ? `Sync finished with ${res.failed} issues` : `Synced ${res.synced} events` });
    router.refresh();
  };

  const disconnect = async () => {
    setBusy("disconnect");
    const res = await fetch("/api/google/disconnect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ deleteCalendar: deleteCal }) });
    setBusy(null);
    setDisconnectOpen(false);
    if (!res.ok) return toast({ message: "Couldn't disconnect. Try again.", tone: "error" });
    toast({ message: "Google Calendar disconnected" });
    router.refresh();
  };

  const reauth = google.status === "error" && google.lastError === "reauth";

  return (
    <>
      <PageHeader title="Settings" />

      <SettingsSection id="account" title="Account">
        <Field label="Email">{({ id }) => <Input id={id} value={email} readOnly className="bg-surface-sunken" />}</Field>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={async () => {
              await signOut("local");
              window.location.assign("/");
            }}
          >
            Sign out
          </Button>
          <Button
            variant="ghost"
            onClick={async () => {
              await signOut("global");
              window.location.assign("/");
            }}
          >
            Sign out of all devices
          </Button>
        </div>
      </SettingsSection>

      <SettingsSection id="calendar" title="Calendar">
        <div className="grid gap-6">
          {!google.connected ? (
            <div>
              <p className="text-[14px] leading-5 text-ink-2">Add club events and reminders to a Quad calendar in your Google account. Quad only manages the calendar it creates.</p>
              <div className="mt-3">
                {capabilities.google ? (
                  <a href="/api/google/connect" className={buttonClass("primary")}>
                    Connect Google Calendar
                  </a>
                ) : (
                  <span className="flex flex-wrap items-center gap-3">
                    <Button variant="primary" disabled>
                      Connect Google Calendar
                    </Button>
                    <span className="meta text-ink-3">Not configured on this server.</span>
                  </span>
                )}
              </div>
              {/* While the Google consent screen is in Testing mode, only listed test users (max 100) can connect. */}
            </div>
          ) : (
            <div>
              {(reauth || google.status === "error") && (
                <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md bg-danger-100 px-3 py-2 text-[14px] text-danger-700">
                  {reauth ? "Google access expired. Reconnect to keep syncing." : "Some events couldn't sync. Quad will retry."}
                  {reauth && (
                    <a href="/api/google/connect" className={buttonClass("danger", "sm")}>
                      Reconnect
                    </a>
                  )}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-[15px] font-medium text-ink">{google.email}</span>
                <Badge tone="success">Connected</Badge>
                <span className="meta text-ink-3">{google.lastSyncedAt && now ? `Last synced ${relativeTime(google.lastSyncedAt, now)}` : "Not synced yet"}</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" loading={busy === "sync"} onClick={syncNow}>
                  Sync now
                </Button>
                <Button variant="danger-ghost" size="sm" onClick={() => setDisconnectOpen(true)}>
                  Disconnect
                </Button>
              </div>
              <p className="meta mt-3 text-ink-3">Edits made in Google to Quad events are replaced on the next sync.</p>
            </div>
          )}

          <label className="flex items-center justify-between gap-4 text-[14px] text-ink-2">
            Add events of clubs I track automatically
            <Toggle label="Add events of clubs I track automatically" checked={prefs.autoAddTrackedEvents} onChange={(v) => setPref("autoAddTrackedEvents", v)} />
          </label>
          {google.connected && (
            <label className="flex items-center justify-between gap-4 text-[14px] text-ink-2">
              Include reminders in Google Calendar
              <Toggle label="Include reminders in Google Calendar" checked={prefs.googleIncludeReminders} onChange={(v) => setPref("googleIncludeReminders", v)} />
            </label>
          )}

          <div>
            <Field label="Calendar feed (Apple Calendar, Outlook)">
              {({ id }) => (
                <div className="flex gap-2">
                  <Input id={id === "feed-url" ? id : "feed-url"} value={feedUrl} readOnly onFocus={(e) => e.currentTarget.select()} className="font-mono text-[12px]" />
                  <Button variant="secondary" onClick={() => copy(feedUrl)}>
                    Copy
                  </Button>
                </div>
              )}
            </Field>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="ghost" size="sm" onClick={() => setRotateOpen(true)}>
                Reset link
              </Button>
              <ButtonLink href="/api/calendar/download" variant="secondary" size="sm">
                Download .ics
              </ButtonLink>
            </div>
          </div>
        </div>
      </SettingsSection>

      <SettingsSection id="notifications" title="Notifications">
        {capabilities.email ? (
          <div className="grid gap-4">
            <label className="flex items-center justify-between gap-4 text-[14px] text-ink-2">
              Email reminders
              <Toggle label="Email reminders" checked={prefs.emailReminders} onChange={(v) => setPref("emailReminders", v)} />
            </label>
            <label className="flex items-center justify-between gap-4 text-[14px] text-ink-2">
              Daily digest at 8 AM
              <Toggle label="Daily digest at 8 AM" checked={prefs.dailyDigest} onChange={(v) => setPref("dailyDigest", v)} />
            </label>
          </div>
        ) : (
          <p className="meta text-ink-3">Email reminders aren&apos;t available yet.</p>
        )}
      </SettingsSection>

      <SettingsSection id="data" title="Data">
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/api/export" variant="secondary">
            Export my data
          </ButtonLink>
          {legacy && (
            <ButtonLink href="/saved" variant="ghost">
              Import from this browser
            </ButtonLink>
          )}
        </div>
      </SettingsSection>

      <SettingsSection id="danger" title="Danger zone">
        <Button variant="danger" onClick={() => setDeleteOpen(true)} disabled={!capabilities.deleteAccount}>
          Delete account
        </Button>
        {!capabilities.deleteAccount && <p className="meta mt-2 text-ink-3">Not configured on this server.</p>}
      </SettingsSection>

      <p className="meta border-t border-rule pt-6 text-ink-3">
        Independent student project. Not affiliated with or endorsed by UCLA.{" "}
        <Link href="/privacy" className="underline underline-offset-[3px] hover:text-ink">
          Privacy
        </Link>
      </p>

      <ConfirmDialog open={disconnectOpen} onClose={() => setDisconnectOpen(false)} title="Disconnect Google Calendar?" confirmLabel="Disconnect" danger loading={busy === "disconnect"} onConfirm={disconnect}>
        <Checkbox className="mt-1" checked={deleteCal} onChange={setDeleteCal} label="Also delete the Quad calendar from Google" />
      </ConfirmDialog>
      <ConfirmDialog
        open={rotateOpen}
        onClose={() => setRotateOpen(false)}
        title="Reset feed link?"
        body="Old links will stop working."
        confirmLabel="Reset link"
        onConfirm={async () => {
          setRotateOpen(false);
          const res = await rotateIcsToken();
          if (res.ok) {
            setToken(res.data.token);
            toast({ message: "Feed link reset" });
          } else toast({ message: "Couldn't reset the link. Try again.", tone: "error" });
        }}
      />
      <Dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete account?"
        actions={
          <>
            <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={confirmText.trim().toLowerCase() !== "delete"}
              loading={busy === "delete"}
              onClick={async () => {
                setBusy("delete");
                const res = await deleteAccount(confirmText);
                setBusy(null);
                if (!res.ok) return toast({ message: res.error, tone: "error" });
                window.location.assign("/?deleted=1");
              }}
            >
              Delete account
            </Button>
          </>
        }
      >
        <p className="text-[15px] leading-[23px] text-ink-2">This deletes your profile, saved and tracked clubs, notes, reminders, events and Google connection. It can&apos;t be undone.</p>
        <Field label='Type "delete" to confirm' className="mt-4">
          {({ id }) => <Input id={id} value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" />}
        </Field>
      </Dialog>
    </>
  );
}
