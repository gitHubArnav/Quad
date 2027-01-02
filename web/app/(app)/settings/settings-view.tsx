"use client";
import { useEffect, useState } from "react";
import { deleteAccount, signOut, updateProfileSection } from "@/app/(app)/actions/profile";
import { PageHeader } from "@/components/quad/PageHeader";
import { SettingsSection } from "@/components/quad/SettingsSection";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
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
  capabilities,
}: {
  profile: Profile;
  email: string;
  capabilities: { email: boolean; deleteAccount: boolean };
}) {
  const toast = useToast();
  const [prefs, setPrefs] = useState({
    emailReminders: profile.emailReminders,
    dailyDigest: profile.dailyDigest,
  });
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [legacy, setLegacy] = useState(false);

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
