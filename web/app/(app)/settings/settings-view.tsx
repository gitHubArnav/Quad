"use client";
import { useEffect, useState } from "react";
import { deleteAccount, rotateIcsToken, signOut, updateProfileSection } from "@/app/(app)/actions/profile";
import { PageHeader } from "@/components/quad/PageHeader";
import { SettingsSection } from "@/components/quad/SettingsSection";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ConfirmDialog, Dialog } from "@/components/ui/Dialog";
import { HoldToConfirmButton } from "@/components/ui/HoldToConfirmButton";
import { Field, Input, Toggle } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import type { Profile } from "@/lib/types";
import Link from "next/link";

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
  feedBase,
  capabilities,
}: {
  profile: Profile;
  email: string;
  feedBase: string;
  capabilities: { email: boolean; deleteAccount: boolean };
}) {
  const toast = useToast();
  const [token, setToken] = useState(profile.icsToken);
  const [prefs, setPrefs] = useState({
    emailReminders: profile.emailReminders,
    dailyDigest: profile.dailyDigest,
  });
  const [rotateOpen, setRotateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [legacy, setLegacy] = useState(false);
  const feedUrl = `${feedBase}${token}.ics`;

  useEffect(() => {
    const t = setTimeout(() => setLegacy(hasLegacyData()), 0);
    return () => clearTimeout(t);
  }, []);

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
          <p className="text-[14px] leading-5 text-ink-2">Copy the Quad calendar feed into a calendar app, or download the events as an .ics file.</p>

          <div>
            <Field label="Calendar feed">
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
        <Link href="/privacy" className="underline underline-offset-[3px] hover:text-ink">
          Privacy
        </Link>
      </p>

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
            <HoldToConfirmButton
              disabled={confirmText.trim().toLowerCase() !== "delete"}
              loading={busy === "delete"}
              onConfirm={async () => {
                setBusy("delete");
                const res = await deleteAccount(confirmText);
                setBusy(null);
                if (!res.ok) return toast({ message: res.error, tone: "error" });
                window.location.assign("/?deleted=1");
              }}
            >
              Delete account
            </HoldToConfirmButton>
          </>
        }
      >
        <p className="text-[15px] leading-[23px] text-ink-2">This deletes your profile, saved and tracked clubs, notes, reminders, events, applications, answers, resumes and profile photo. Copies a club has already downloaded are not affected. It can&apos;t be undone.</p>
        <Field label='Type "delete" to confirm' className="mt-4">
          {({ id }) => <Input id={id} value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" />}
        </Field>
      </Dialog>
    </>
  );
}
