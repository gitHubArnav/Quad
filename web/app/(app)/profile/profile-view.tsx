"use client";
import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { resetDismissals, saveProfilePhoto, updateProfileSection } from "@/app/(app)/actions/profile";
import { SettingsSection } from "@/components/quad/SettingsSection";
import { Avatar } from "@/components/ui/Bits";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Combobox } from "@/components/ui/Combobox";
import { Field, Input, Select, Toggle } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/cn";
import { GOALS, hasRequiredInterests, INTEREST_GROUPS, supportedGoals, supportedInterests, YEARS } from "@/lib/taxonomy";
import type { Profile } from "@/lib/types";
import { UCLA_MAJORS, UCLA_MINORS } from "@/lib/ucla-programs";

type SectionKey = "basics" | "interests" | "goals";

function SaveRow({ dirty, saving, saved, onSave }: { dirty: boolean; saving: boolean; saved: boolean; onSave: () => void }) {
  return (
    <>
      <Button variant="secondary" size="sm" disabled={!dirty} loading={saving} onClick={onSave}>
        Save
      </Button>
      {saved && (
        <span className="meta flex items-center gap-1 text-ink-3" role="status">
          <Check size={12} strokeWidth={2} aria-hidden="true" /> Saved
        </span>
      )}
    </>
  );
}

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export function ProfileView({ profile, email, hiddenCount }: { profile: Profile; email: string; hiddenCount: number }) {
  const router = useRouter();
  const toast = useToast();
  const initial = {
    displayName: profile.displayName ?? "",
    year: profile.year ?? "",
    majors: profile.majors,
    minors: profile.minors,
    undeclared: profile.undeclared,
    interests: supportedInterests(profile.interests),
    goals: supportedGoals(profile.goals),
  };
  const [v, setV] = useState(initial);
  const [base, setBase] = useState(initial);
  const [saving, setSaving] = useState<SectionKey | null>(null);
  const [saved, setSaved] = useState<SectionKey | null>(null);
  const [interestError, setInterestError] = useState<string | null>(null);
  const [hidden, setHidden] = useState(hiddenCount);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const dirty: Record<SectionKey, boolean> = {
    basics: !eq([v.displayName, v.year, v.majors, v.minors, v.undeclared], [base.displayName, base.year, base.majors, base.minors, base.undeclared]),
    interests: !eq(v.interests, base.interests),
    goals: !eq(v.goals, base.goals),
  };
  const anyDirty = Object.values(dirty).some(Boolean);

  useEffect(() => {
    if (!anyDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [anyDirty]);

  const save = async (key: SectionKey, values: Parameters<typeof updateProfileSection>[0], affectsMatches = true) => {
    setSaving(key);
    const res = await updateProfileSection(values);
    setSaving(null);
    if (!res.ok) {
      toast({ message: `Couldn't save your profile. Try again.`, tone: "error" });
      return;
    }
    setBase((b) => ({ ...b, ...pick(v, key) }));
    setSaved(key);
    setTimeout(() => setSaved((s) => (s === key ? null : s)), 2000);
    if (affectsMatches) toast({ message: "Profile saved. Your matches are updated.", action: { label: "View matches", onClick: () => router.push("/for-you") } });
  };

  const uploadPhoto = async (file: File | undefined) => {
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const extensions: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
      const extension = extensions[file.type];
      if (!extension) {
        toast({ message: "Upload a JPG, PNG, or WebP image.", tone: "error" });
        return;
      }
      if (file.size === 0) {
        toast({ message: "Choose a photo to upload.", tone: "error" });
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast({ message: "Choose an image under 5 MB.", tone: "error" });
        return;
      }
      const supabase = createClient();
      if (!supabase) {
        toast({ message: "Photo uploads are unavailable right now. Try again later.", tone: "error" });
        return;
      }
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        toast({ message: "Sign in again before uploading a photo.", tone: "error" });
        return;
      }
      const path = `${user.id}/avatar.${extension}`;
      const { error: uploadError } = await supabase.storage.from("profile-avatars").upload(path, file, {
        contentType: file.type,
        upsert: true,
      });
      if (uploadError) {
        toast({ message: "Couldn't upload your photo. Try again.", tone: "error" });
        return;
      }
      const result = await saveProfilePhoto(extension);
      if (!result.ok) {
        toast({ message: result.error, tone: "error" });
        return;
      }
      setAvatarUrl(result.data.url);
      toast({ message: "Profile photo updated." });
    } catch {
      toast({ message: "Couldn't upload your photo. Try again.", tone: "error" });
    } finally {
      setUploadingPhoto(false);
    }
  };

  return (
    <>
      <header className="mb-8 flex items-center gap-4">
        <Avatar name={v.displayName || null} email={email} src={avatarUrl} size={40} />
        <div className="min-w-0">
          <h1 className="display-m truncate" tabIndex={-1}>
            {base.displayName || email}
          </h1>
          <p className="meta text-ink-3">{email}</p>
        </div>
      </header>

      <SettingsSection id="basics" title="Basics" footer={<SaveRow dirty={dirty.basics} saving={saving === "basics"} saved={saved === "basics"} onSave={() => save("basics", { displayName: v.displayName.trim() || undefined, year: (v.year || undefined) as never, majors: v.undeclared ? [] : v.majors, minors: v.minors, undeclared: v.undeclared })} />}>
        <div className="grid gap-4">
          <div className="flex items-center gap-3">
            <Avatar name={v.displayName || null} email={email} src={avatarUrl} size={40} />
            <label className="cursor-pointer text-[14px] font-medium text-blue-700 hover:underline">
              {uploadingPhoto ? "Uploading…" : avatarUrl ? "Change profile photo" : "Upload profile photo"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={uploadingPhoto}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  void uploadPhoto(file);
                }}
              />
              <span className="mt-1 block text-[12px] font-normal text-ink-3">JPG, PNG, or WebP · up to 5 MB</span>
            </label>
          </div>
          <Field label="Display name">{({ id }) => <Input id={id} value={v.displayName} maxLength={60} onChange={(e) => setV({ ...v, displayName: e.target.value })} />}</Field>
          <Field label="Year">
            {({ id }) => (
              <Select id={id} value={v.year} onChange={(e) => setV({ ...v, year: e.target.value })}>
                <option value="" disabled>
                  Choose
                </option>
                {YEARS.map((y) => (
                  <option key={y.key} value={y.key}>
                    {y.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {!v.undeclared && <Combobox label="Majors" options={UCLA_MAJORS} value={v.majors} onChange={(m) => setV({ ...v, majors: m })} max={2} placeholder="Search majors" />}
          <Combobox label="Minors (optional)" options={UCLA_MINORS} value={v.minors} onChange={(m) => setV({ ...v, minors: m })} max={2} placeholder="Search minors" />
          <label className="flex items-center gap-3 text-[14px] text-ink-2">
            <Toggle label="Undeclared" checked={v.undeclared} onChange={(u) => setV({ ...v, undeclared: u })} />
            Undeclared
          </label>
        </div>
      </SettingsSection>

      <SettingsSection
        id="interests"
        title="Interests"
        footer={
          <SaveRow
            dirty={dirty.interests}
            saving={saving === "interests"}
            saved={saved === "interests"}
            onSave={() => {
              if (!hasRequiredInterests(v.interests)) return setInterestError("Pick at least one Career interest.");
              void save("interests", { interests: v.interests });
            }}
          />
        }
      >
        <p className={cn("meta mb-4", interestError ? "text-danger-700" : "text-ink-3")} aria-live="polite">
          {v.interests.length} of 8 selected{interestError ? `. ${interestError}` : ""}
        </p>
        <div className="grid gap-5">
          {INTEREST_GROUPS.map((g) => (
            <fieldset key={g.key}>
              <legend className="eyebrow mb-2 text-ink-3">{g.label.toUpperCase()} · {g.key === "career" ? "Pick at least one" : "Optional"}</legend>
              <div className="flex flex-wrap gap-2">
                {g.items.map((i) => (
                  <Chip
                    key={i.key}
                    selected={v.interests.includes(i.key)}
                    onClick={() => {
                      if (!v.interests.includes(i.key) && v.interests.length >= 8) return setInterestError("Pick up to 8.");
                      setInterestError(null);
                      setV({ ...v, interests: toggle(v.interests, i.key) });
                    }}
                  >
                    {i.label}
                  </Chip>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </SettingsSection>

      <SettingsSection id="goals" title="What you want from a club" footer={<SaveRow dirty={dirty.goals} saving={saving === "goals"} saved={saved === "goals"} onSave={() => v.goals.length && save("goals", { goals: v.goals })} />}>
        <div className="flex flex-wrap gap-2">
          {GOALS.map((g) => (
            <Chip key={g.key} selected={v.goals.includes(g.key)} onClick={() => setV({ ...v, goals: toggle(v.goals, g.key) })}>
              {g.label}
            </Chip>
          ))}
        </div>
      </SettingsSection>

      <SettingsSection id="recommendations" title="Recommendations">
        <div className="grid gap-4">
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              size="sm"
              disabled={hidden === 0}
              onClick={async () => {
                const res = await resetDismissals();
                if (res.ok) {
                  setHidden(0);
                  toast({ message: `Restored ${res.data.count} hidden clubs` });
                } else toast({ message: "Couldn't reset hidden clubs. Try again.", tone: "error" });
              }}
            >
              Reset hidden clubs
            </Button>
            <span className="meta text-ink-3">{hidden} hidden</span>
          </div>
        </div>
      </SettingsSection>
    </>
  );
}

function pick(v: Record<string, unknown>, key: SectionKey): Record<string, unknown> {
  const map: Record<SectionKey, string[]> = {
    basics: ["displayName", "year", "majors", "minors", "undeclared"],
    interests: ["interests"],
    goals: ["goals"],
  };
  return Object.fromEntries(map[key].map((k) => [k, v[k]]));
}
