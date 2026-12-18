"use client";
import { Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { completeOnboardingStep } from "@/app/(app)/actions/profile";
import { QuadLockup } from "@/components/brand/QuadMark";
import { ClubCard } from "@/components/quad/ClubRow";
import { Button, buttonClass } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/Bits";
import { Chip } from "@/components/ui/Chip";
import { Combobox } from "@/components/ui/Combobox";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Tooltip } from "@/components/ui/Tooltip";
import { AppearanceView } from "@/app/(app)/appearance/appearance-view";
import { cn } from "@/lib/cn";
import { DEFAULT_APPEARANCE } from "@/lib/appearance";
import type { Recommendation } from "@/lib/recommendations";
import { CLUB_TYPES, DAY_LABELS, GOALS, HOURS_BUCKETS, INTEREST_GROUPS, YEARS } from "@/lib/taxonomy";
import type { Profile } from "@/lib/types";

type Values = {
  year: string | null;
  majors: string[];
  minors: string[];
  undeclared: boolean;
  interests: string[];
  goals: string[];
  hoursBucket: string | null;
  clubTypePref: "application" | "open" | "both";
  availableDays: number[];
};

const QUESTIONS = ["What year are you?", "What are you studying?", "What are you into?", "What do you want from clubs?", "How much time do you have?", "Make Quad yours"];

export function firstNameFrom(displayName: string | null, email: string): string | null {
  if (displayName) return displayName.split(" ")[0];
  const local = email.split("@")[0] ?? "";
  const token = local.split(/[._-]/)[0]?.replace(/\d+/g, "");
  if (!token || token.length < 2) return null;
  return token[0].toUpperCase() + token.slice(1).toLowerCase();
}

function OptionRow({ selected, onClick, children, multi = false }: { selected: boolean; onClick: () => void; children: ReactNode; multi?: boolean }) {
  return (
    <button
      type="button"
      role={multi ? "checkbox" : "radio"}
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        "flex h-14 w-full items-center justify-between rounded-md border px-4 text-left text-[15px] font-medium transition-colors duration-[var(--dur-fast)]",
        selected ? "border-rule bg-blue-50 text-ink shadow-[inset_2px_0_0_var(--blue-600)]" : "border-rule bg-surface text-ink-2 hover:border-ink-3",
      )}
    >
      {children}
      {selected && <Check size={16} strokeWidth={2} className="text-blue-600" aria-hidden="true" />}
    </button>
  );
}

export function OnboardingFlow({
  profile,
  email,
  majors,
  welcome,
  edit,
  recs,
}: {
  profile: Profile;
  email: string;
  majors: string[];
  welcome: boolean;
  edit: boolean;
  recs: Recommendation[];
}) {
  const router = useRouter();
  const totalSteps = edit ? 5 : 6;
  const startStep = edit ? 1 : Math.min(Math.max(profile.onboardingStep, 1), totalSteps);
  const [step, setStep] = useState(startStep);
  const [values, setValues] = useState<Values>({
    year: profile.year,
    majors: profile.majors,
    minors: profile.minors,
    undeclared: profile.undeclared,
    interests: profile.interests,
    goals: profile.goals,
    hoursBucket: profile.hoursBucket,
    clubTypePref: profile.clubTypePref,
    availableDays: profile.availableDays.length ? profile.availableDays : [1, 2, 3, 4, 5, 6, 7],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [overLimit, setOverLimit] = useState(false);
  const [stuck, setStuck] = useState(false);

  const valid = step === 6 ? true : [
    Boolean(values.year),
    values.undeclared || values.majors.length > 0,
    values.interests.length >= 3 && values.interests.length <= 8,
    values.goals.length >= 1,
    Boolean(values.hoursBucket),
  ][step - 1];

  const stepValues = (s: number) =>
    [
      { year: values.year ?? undefined },
      { majors: values.undeclared ? [] : values.majors, minors: values.minors, undeclared: values.undeclared },
      { interests: values.interests },
      { goals: values.goals },
      { hoursBucket: values.hoursBucket ?? undefined, clubTypePref: values.clubTypePref, availableDays: values.availableDays },
    ][s - 1] as Record<string, unknown>;

  const next = async () => {
    if (!valid || saving) return;
    setSaving(true);
    setError(false);
    const dataStep = step === 6 ? 5 : step;
    const completes = step === 6 || (edit && step === 5);
    const res = await completeOnboardingStep({ step: dataStep, values: stepValues(dataStep), complete: completes });
    setSaving(false);
    if (!res.ok) {
      setError(true);
      return;
    }
    if (completes) {
      router.replace("/onboarding?welcome=1");
      router.refresh();
    } else setStep(step + 1);
  };

  const saveAndExit = async () => {
    if (step <= 5 && valid) await completeOnboardingStep({ step, values: stepValues(step) });
    router.push("/for-you");
  };

  useEffect(() => {
    const onScroll = () => setStuck(document.documentElement.scrollHeight - window.innerHeight - window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [step]);

  if (welcome) {
    const name = firstNameFrom(profile.displayName, email);
    return (
      <>
        <header className="flex h-14 items-center border-b border-rule px-4 md:px-6">
          <QuadLockup mark={24} />
        </header>
        <main id="main" className="mx-auto max-w-[960px] px-4 pb-16 pt-16">
          <h1 className="display-l" tabIndex={-1}>
            {name ? `You're set, ${name}.` : "You're set."}
          </h1>
          {recs.length > 0 && (
            <div className="mt-10 grid gap-3 md:grid-cols-3">
              {recs.map((r) => (
                <ClubCard key={r.club.id} club={r.club} reasons={r.reasons} tier={r.tier} from="For You" />
              ))}
            </div>
          )}
          <div className="mt-10 flex items-center gap-4">
            <Link href="/for-you" className={buttonClass("primary", "lg")}>
              Go to For You
            </Link>
            <Link href="/onboarding?edit=1" className="text-[14px] font-medium text-blue-700 hover:underline">
              Edit answers
            </Link>
          </div>
        </main>
      </>
    );
  }

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  return (
    <div
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.target as HTMLElement).tagName !== "INPUT" && (e.target as HTMLElement).tagName !== "BUTTON") void next();
      }}
    >
      <header className="sticky top-0 z-10 bg-paper">
        <div className="flex h-14 items-center gap-4 px-4 md:px-6">
          <QuadLockup mark={24} />
          <span className="meta ml-auto text-ink-3">
            Step {step} of {totalSteps}
          </span>
          <Button variant="ghost" size="sm" onClick={saveAndExit}>
            Save and exit
          </Button>
        </div>
        <ProgressBar value={(step / totalSteps) * 100} label="Onboarding progress" className="rounded-none" />
      </header>

      <main id="main" className="mx-auto max-w-[560px] px-4 pb-40 pt-16">
        <div key={step} className="anim-step">
          <h1 className="display-l" tabIndex={-1}>
            {QUESTIONS[step - 1]}
          </h1>
          <div className="mt-8">
            {step === 1 && (
              <div role="radiogroup" aria-label={QUESTIONS[0]} className="grid gap-2">
                {YEARS.map((y) => (
                  <OptionRow key={y.key} selected={values.year === y.key} onClick={() => setValues({ ...values, year: y.key })}>
                    {y.label}
                  </OptionRow>
                ))}
              </div>
            )}
            {step === 2 && (
              <div className="grid gap-5">
                {!values.undeclared && (
                  <Combobox label="Major" options={majors} value={values.majors} onChange={(v) => setValues({ ...values, majors: v })} max={2} placeholder="Search majors" />
                )}
                <div>
                  <Chip selected={values.undeclared} onClick={() => setValues({ ...values, undeclared: !values.undeclared, majors: [] })}>
                    Undeclared
                  </Chip>
                </div>
                <Combobox label="Minor (optional)" options={majors} value={values.minors} onChange={(v) => setValues({ ...values, minors: v })} max={2} placeholder="Search minors" />
                <p className="meta text-ink-3">You can change this anytime.</p>
              </div>
            )}
            {step === 3 && (
              <div>
                <p className={cn("meta mb-4 text-right", overLimit ? "text-danger-700" : "text-ink-3")} aria-live="polite">
                  {values.interests.length} of 3–8 selected{overLimit && ". Pick up to 8."}
                </p>
                <div className="grid gap-6">
                  {INTEREST_GROUPS.map((g) => (
                    <fieldset key={g.key}>
                      <legend className="eyebrow mb-2 text-ink-3">{g.label.toUpperCase()}</legend>
                      <div className="flex flex-wrap gap-2">
                        {g.items.map((i) => (
                          <Chip
                            key={i.key}
                            selected={values.interests.includes(i.key)}
                            onClick={() => {
                              const has = values.interests.includes(i.key);
                              if (!has && values.interests.length >= 8) {
                                setOverLimit(true);
                                return;
                              }
                              setOverLimit(false);
                              setValues({ ...values, interests: toggle(values.interests, i.key) });
                            }}
                          >
                            {i.label}
                          </Chip>
                        ))}
                      </div>
                    </fieldset>
                  ))}
                </div>
              </div>
            )}
            {step === 4 && (
              <div role="group" aria-label={QUESTIONS[3]} className="grid gap-2">
                {GOALS.map((g) => (
                  <OptionRow key={g.key} multi selected={values.goals.includes(g.key)} onClick={() => setValues({ ...values, goals: toggle(values.goals, g.key) })}>
                    {g.label}
                  </OptionRow>
                ))}
              </div>
            )}
            {step === 5 && (
              <div className="grid gap-8">
                <div>
                  <p className="label mb-2 text-ink-2">Weekly hours across all clubs</p>
                  <SegmentedControl
                    label="Weekly hours"
                    size="lg"
                    className="flex w-full"
                    value={values.hoursBucket ?? ""}
                    onChange={(v) => setValues({ ...values, hoursBucket: v })}
                    options={HOURS_BUCKETS.map((b) => ({ value: b.key, label: b.label }))}
                  />
                </div>
                <div>
                  <p className="label mb-2 text-ink-2">Club type</p>
                  <div role="radiogroup" aria-label="Club type" className="grid gap-2">
                    {CLUB_TYPES.map((t) => (
                      <OptionRow key={t.key} selected={values.clubTypePref === t.key} onClick={() => setValues({ ...values, clubTypePref: t.key })}>
                        {t.label}
                      </OptionRow>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="label mb-2 text-ink-2">Which days work?</p>
                  <div className="flex flex-wrap gap-2">
                    {DAY_LABELS.map((d, i) => (
                      <Chip key={d} selected={values.availableDays.includes(i + 1)} onClick={() => setValues({ ...values, availableDays: toggle(values.availableDays, i + 1).sort() })}>
                        {d}
                      </Chip>
                    ))}
                  </div>
                </div>
              </div>
            )}
            {step === 6 && <AppearanceView initial={DEFAULT_APPEARANCE} />}
          </div>
        </div>
      </main>

      <div className={cn("fixed inset-x-0 bottom-0 bg-paper safe-bottom", stuck && "border-t border-rule")}>
        <div className="mx-auto max-w-[560px] px-4 pb-6 pt-3">
          {error && (
            <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-md bg-danger-100 px-3 py-2 text-[14px] text-danger-700">
              Couldn&apos;t save. Check your connection and try again.
              <Button variant="danger-ghost" size="sm" onClick={next}>
                Retry
              </Button>
            </div>
          )}
          <div className="flex items-center justify-between">
            <Button variant="ghost" onClick={() => setStep(Math.max(1, step - 1))} disabled={step === 1}>
              Back
            </Button>
            {step === 3 && !valid ? (
              <Tooltip label="Pick at least 3">
                <span tabIndex={0}>
                  <Button variant="primary" size="lg" disabled>
                    Continue
                  </Button>
                </span>
              </Tooltip>
            ) : (
              <Button variant="primary" size="lg" onClick={next} disabled={!valid} loading={saving}>
                {step === 6 ? "Finish setup" : edit && step === 5 ? "See my clubs" : "Continue"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
