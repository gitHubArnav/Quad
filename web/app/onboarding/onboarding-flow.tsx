"use client";
import { Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { completeOnboardingStep } from "@/app/(app)/actions/profile";
import { QuadLockup } from "@/components/brand/QuadMark";
import { Button, buttonClass } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/Bits";
import { Chip } from "@/components/ui/Chip";
import { Combobox } from "@/components/ui/Combobox";
import { Field, Input } from "@/components/ui/Field";
import { Tooltip } from "@/components/ui/Tooltip";
import { AppearanceView } from "@/app/(app)/appearance/appearance-view";
import { cn } from "@/lib/cn";
import { DEFAULT_APPEARANCE } from "@/lib/appearance";
import { DAY_LABELS, GOALS, hasRequiredInterests, INTEREST_GROUPS, supportedGoals, supportedInterests, YEARS } from "@/lib/taxonomy";
import type { Profile } from "@/lib/types";
import { UCLA_MAJORS, UCLA_MINORS } from "@/lib/ucla-programs";

type Values = {
  displayName: string;
  year: string | null;
  majors: string[];
  minors: string[];
  undeclared: boolean;
  interests: string[];
  goals: string[];
  availableDays: number[];
};

const QUESTIONS = ["What's your name and year?", "What are you studying?", "What are you into?", "What do you want from a club?", "Make Quad yours"];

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
  welcome,
  edit,
  welcomeRecs,
}: {
  profile: Profile;
  email: string;
  welcome: boolean;
  edit: boolean;
  welcomeRecs?: ReactNode;
}) {
  const router = useRouter();
  const totalSteps = edit ? 4 : 5;
  const startStep = edit || !profile.displayName?.trim() ? 1 : Math.min(Math.max(profile.onboardingStep, 1), totalSteps);
  const [step, setStep] = useState(startStep);
  const [values, setValues] = useState<Values>({
    displayName: profile.displayName ?? "",
    year: profile.year,
    majors: profile.majors,
    minors: profile.minors,
    undeclared: profile.undeclared,
    interests: supportedInterests(profile.interests),
    goals: supportedGoals(profile.goals),
    availableDays: profile.availableDays.length ? profile.availableDays : [1, 2, 3, 4, 5, 6, 7],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [overLimit, setOverLimit] = useState(false);
  const [stuck, setStuck] = useState(false);

  const valid = step === 5 ? true : [
    Boolean(values.year && values.displayName.trim()),
    values.undeclared || values.majors.length > 0,
    hasRequiredInterests(values.interests),
    values.goals.length >= 1,
  ][step - 1];

  const stepValues = (s: number) =>
    [
      { displayName: values.displayName.trim(), year: values.year ?? undefined },
      { majors: values.undeclared ? [] : values.majors, minors: values.minors, undeclared: values.undeclared },
      { interests: values.interests },
      { goals: values.goals },
    ][s - 1] as Record<string, unknown>;

  const next = async () => {
    if (!valid || saving) return;
    setSaving(true);
    setError(false);
    const completes = step === 5 || (edit && step === 4);
    try {
      const res = await completeOnboardingStep({ step, values: step === 5 ? {} : stepValues(step), complete: completes });
      if (!res.ok) {
        setError(true);
        return;
      }
      if (completes) router.replace("/onboarding?welcome=1");
      else setStep(step + 1);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  };

  const saveAndExit = async () => {
    if (exiting || saving) return;
    setExiting(true);
    setError(false);
    try {
      if (step <= 4 && valid) {
        const res = await completeOnboardingStep({ step, values: stepValues(step) });
        if (!res.ok) {
          setError(true);
          return;
        }
      }
      router.push("/for-you");
    } catch {
      setError(true);
    } finally {
      setExiting(false);
    }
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
          {welcomeRecs}
          <div className="mt-10 flex items-center gap-4">
            <Link href="/for-you" className={buttonClass("primary", "lg")}>
              Go to Dashboard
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
          <Button variant="ghost" size="sm" onClick={saveAndExit} loading={exiting}>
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
              <div className="grid gap-5">
                <Field label="Your name">{({ id }) => <Input id={id} value={values.displayName} maxLength={60} autoComplete="name" onChange={(e) => setValues({ ...values, displayName: e.target.value })} />}</Field>
                <div role="radiogroup" aria-label="Your year" className="grid gap-2">
                {YEARS.filter((y) => y.key !== "fourth_plus" && y.key !== "graduate").map((y) => (
                  <OptionRow key={y.key} selected={values.year === y.key} onClick={() => setValues({ ...values, year: y.key })}>
                    {y.label}
                  </OptionRow>
                ))}
                </div>
              </div>
            )}
            {step === 2 && (
              <div className="grid gap-5">
                {!values.undeclared && (
                  <Combobox label="Major" options={UCLA_MAJORS} value={values.majors} onChange={(v) => setValues({ ...values, majors: v })} max={2} placeholder="Search majors" />
                )}
                <div>
                  <Chip selected={values.undeclared} onClick={() => setValues({ ...values, undeclared: !values.undeclared, majors: [] })}>
                    Undeclared
                  </Chip>
                </div>
                <Combobox label="Minor (optional)" options={UCLA_MINORS} value={values.minors} onChange={(v) => setValues({ ...values, minors: v })} max={2} placeholder="Search minors" />
                <p className="meta text-ink-3">You can change this anytime.</p>
              </div>
            )}
            {step === 3 && (
              <div>
                <p className={cn("meta mb-4 text-right", overLimit ? "text-danger-700" : "text-ink-3")} aria-live="polite">
                  {values.interests.length} of 8 selected{overLimit && ". Pick up to 8."}
                </p>
                <div className="grid gap-6">
                  {INTEREST_GROUPS.map((g) => (
                    <fieldset key={g.key}>
                      <legend className="eyebrow mb-2 text-ink-3">{g.label.toUpperCase()} · {g.key === "career" ? "Pick at least one" : "Optional"}</legend>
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
            {step === 5 && <AppearanceView initial={DEFAULT_APPEARANCE} />}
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
              <Tooltip label="Pick at least one Career interest">
                <span tabIndex={0}>
                  <Button variant="primary" size="lg" disabled>
                    Continue
                  </Button>
                </span>
              </Tooltip>
            ) : (
              <Button variant="primary" size="lg" onClick={next} disabled={!valid} loading={saving}>
                {step === 5 ? "Finish setup" : edit && step === 4 ? "See my clubs" : "Continue"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
