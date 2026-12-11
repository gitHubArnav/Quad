"use client";
import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { resetDismissals, updateProfileSection } from "@/app/(app)/actions/profile";
import { SettingsSection } from "@/components/quad/SettingsSection";
import { Avatar } from "@/components/ui/Bits";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Combobox } from "@/components/ui/Combobox";
import { Field, Input, Select, Toggle } from "@/components/ui/Field";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { CLUB_TYPES, DAY_LABELS, GOALS, HOURS_BUCKETS, INTEREST_GROUPS, YEARS } from "@/lib/taxonomy";
import type { Profile } from "@/lib/types";

type SectionKey = "basics" | "interests" | "goals" | "availability" | "recs";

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

export function ProfileView({ profile, email, majors, hiddenCount }: { profile: Profile; email: string; majors: string[]; hiddenCount: number }) {
  const router = useRouter();
  const toast = useToast();
  const initial = {
    displayName: profile.displayName ?? "",
    year: profile.year ?? "",
    majors: profile.majors,
    minors: profile.minors,
    undeclared: profile.undeclared,
    interests: profile.interests,
    goals: profile.goals,
    hoursBucket: profile.hoursBucket ?? "",
    availableDays: profile.availableDays,
    clubTypePref: profile.clubTypePref,
    includeGradClubs: profile.includeGradClubs,
  };
  const [v, setV] = useState(initial);
  const [base, setBase] = useState(initial);
  const [saving, setSaving] = useState<SectionKey | null>(null);
  const [saved, setSaved] = useState<SectionKey | null>(null);
  const [interestError, setInterestError] = useState<string | null>(null);
  const [hidden, setHidden] = useState(hiddenCount);

  const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const dirty: Record<SectionKey, boolean> = {
    basics: !eq([v.displayName, v.year, v.majors, v.minors, v.undeclared], [base.displayName, base.year, base.majors, base.minors, base.undeclared]),
    interests: !eq(v.interests, base.interests),
    goals: !eq(v.goals, base.goals),
    availability: !eq([v.hoursBucket, v.availableDays, v.clubTypePref], [base.hoursBucket, base.availableDays, base.clubTypePref]),
    recs: v.includeGradClubs !== base.includeGradClubs,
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

  const yearLabel = YEARS.find((y) => y.key === profile.year)?.label;
  return (
    <>
      <header className="mb-8 flex items-center gap-4">
        <Avatar name={v.displayName || null} email={email} size={40} />
        <div className="min-w-0">
          <h1 className="display-m truncate" tabIndex={-1}>
            {base.displayName || email}
          </h1>
          <p className="meta text-ink-3">{email}</p>
          <p className="meta text-ink-3">{[yearLabel, profile.undeclared ? "Undeclared" : profile.majors.join(", ")].filter(Boolean).join(" · ")}</p>
        </div>
      </header>

      <SettingsSection id="basics" title="Basics" footer={<SaveRow dirty={dirty.basics} saving={saving === "basics"} saved={saved === "basics"} onSave={() => save("basics", { displayName: v.displayName.trim() || undefined, year: (v.year || undefined) as never, majors: v.undeclared ? [] : v.majors, minors: v.minors, undeclared: v.undeclared })} />}>
        <div className="grid gap-4">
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
          {!v.undeclared && <Combobox label="Majors" options={majors} value={v.majors} onChange={(m) => setV({ ...v, majors: m })} max={2} placeholder="Search majors" />}
          <Combobox label="Minors" options={majors} value={v.minors} onChange={(m) => setV({ ...v, minors: m })} max={2} placeholder="Search minors" />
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
              if (v.interests.length < 3) return setInterestError("Pick at least 3.");
              void save("interests", { interests: v.interests });
            }}
          />
        }
      >
        <p className={cn("meta mb-4", interestError ? "text-danger-700" : "text-ink-3")} aria-live="polite">
          {v.interests.length} of 3–8 selected{interestError ? `. ${interestError}` : ""}
        </p>
        <div className="grid gap-5">
          {INTEREST_GROUPS.map((g) => (
            <fieldset key={g.key}>
              <legend className="eyebrow mb-2 text-ink-3">{g.label.toUpperCase()}</legend>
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

      <SettingsSection id="goals" title="Goals" footer={<SaveRow dirty={dirty.goals} saving={saving === "goals"} saved={saved === "goals"} onSave={() => v.goals.length && save("goals", { goals: v.goals })} />}>
        <div className="flex flex-wrap gap-2">
          {GOALS.map((g) => (
            <Chip key={g.key} selected={v.goals.includes(g.key)} onClick={() => setV({ ...v, goals: toggle(v.goals, g.key) })}>
              {g.label}
            </Chip>
          ))}
        </div>
      </SettingsSection>

      <SettingsSection
        id="availability"
        title="Availability"
        footer={
          <SaveRow
            dirty={dirty.availability}
            saving={saving === "availability"}
            saved={saved === "availability"}
            onSave={() => save("availability", { hoursBucket: (v.hoursBucket || undefined) as never, availableDays: v.availableDays, clubTypePref: v.clubTypePref })}
          />
        }
      >
        <div className="grid gap-6">
          <div>
            <p className="label mb-2 text-ink-2">Weekly hours</p>
            <SegmentedControl label="Weekly hours" value={v.hoursBucket} onChange={(h) => setV({ ...v, hoursBucket: h })} options={HOURS_BUCKETS.map((b) => ({ value: b.key, label: b.label }))} />
          </div>
          <div>
            <p className="label mb-2 text-ink-2">Meeting days</p>
            <div className="flex flex-wrap gap-2">
              {DAY_LABELS.map((d, i) => (
                <Chip key={d} selected={v.availableDays.includes(i + 1)} onClick={() => setV({ ...v, availableDays: toggle(v.availableDays, i + 1).sort() })}>
                  {d}
                </Chip>
              ))}
            </div>
          </div>
          <div role="radiogroup" aria-label="Club type" className="grid gap-2">
            <p className="label text-ink-2">Club type</p>
            {CLUB_TYPES.map((t) => (
              <button
                key={t.key}
                type="button"
                role="radio"
                aria-checked={v.clubTypePref === t.key}
                onClick={() => setV({ ...v, clubTypePref: t.key })}
                className={cn(
                  "flex h-12 items-center justify-between rounded-md border border-rule px-4 text-left text-[15px]",
                  v.clubTypePref === t.key ? "bg-blue-50 font-medium text-ink shadow-[inset_2px_0_0_var(--blue-600)]" : "bg-surface text-ink-2 hover:border-ink-3",
                )}
              >
                {t.label}
                {v.clubTypePref === t.key && <Check size={16} strokeWidth={2} className="text-blue-600" aria-hidden="true" />}
              </button>
            ))}
          </div>
        </div>
      </SettingsSection>

      <SettingsSection id="recommendations" title="Recommendations" footer={<SaveRow dirty={dirty.recs} saving={saving === "recs"} saved={saved === "recs"} onSave={() => save("recs", { includeGradClubs: v.includeGradClubs })} />}>
        <div className="grid gap-4">
          <label className="flex items-center gap-3 text-[14px] text-ink-2">
            <Toggle label="Include graduate-only clubs" checked={v.includeGradClubs} onChange={(g) => setV({ ...v, includeGradClubs: g })} />
            Include graduate-only clubs
          </label>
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
    availability: ["hoursBucket", "availableDays", "clubTypePref"],
    recs: ["includeGradClubs"],
  };
  return Object.fromEntries(map[key].map((k) => [k, v[k]]));
}
