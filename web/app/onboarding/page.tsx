"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { AppFrame } from "@/components/workspace/AppFrame";
import { clubs } from "@/lib/clubs";

const interests = ["Business & Finance", "STEM", "Consulting", "Design", "Community service", "Arts & media", "Entrepreneurship"];
const majors = [...new Set(clubs.flatMap((club) => club.majors))].sort();

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [fullName, setFullName] = useState("");
  const [year, setYear] = useState("");
  const [major, setMajor] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [hours, setHours] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { const sb = createSupabaseBrowserClient(); if (!sb) return; void sb.auth.getUser().then(async ({ data }) => { if (!data.user) { router.replace("/login?next=/onboarding"); return; } const { data: p } = await sb.from("profiles").select("display_name,year,majors,interests,hours_bucket,onboarding_step").eq("id", data.user.id).maybeSingle(); if (!p) return; setFullName(p.display_name ?? ""); setYear(p.year ?? ""); setMajor(p.majors?.[0] ?? ""); setPicked(p.interests ?? []); setHours(p.hours_bucket ?? ""); setStep(Math.min(5, Math.max(1, p.onboarding_step ?? 1))); }); }, [router]);
  async function save(nextStep: number) { setBusy(true); setNotice(""); const sb = createSupabaseBrowserClient(); if (!sb) { setNotice("Connect Supabase to save your profile."); setBusy(false); return; } const { data: { user } } = await sb.auth.getUser(); if (!user) { router.push("/login?next=/onboarding"); return; }
    const { error } = await sb.from("profiles").update({ display_name: fullName, full_name: fullName, year: year || null, major: major || null, majors: major ? [major] : [], interests: picked, hours_bucket: hours || null, onboarding_step: nextStep, onboarding_completed_at: nextStep > 5 ? new Date().toISOString() : null }).eq("id", user.id);
    if (error) setNotice(error.message); else if (nextStep > 5) router.push("/for-you"); else setStep(nextStep); setBusy(false); }
  return <AppFrame title="Profile setup"><div className="onboarding-wrap"><p className="eyebrow">SET UP YOUR PROFILE · STEP {step} OF 5</p><div className="onboarding-progress"><span style={{ width: `${step * 20}%` }} /></div><h1>{["A few basics.", "What do you study?", "What are you curious about?", "How much time do you have?", "Your profile is ready."][step - 1]}</h1><p className="onboarding-copy">{["This helps Quad keep your club search in one place.", "Your major helps explain why a club may be relevant.", "Pick any areas you want to explore.", "We'll use this to help you compare commitments when clubs share them.", "You can update these details any time."][step - 1]}</p>
    {step === 1 && <div className="onboarding-fields"><label className="workspace-field">Full name<input value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" /></label><label className="workspace-field">Class year<select value={year} onChange={(e) => setYear(e.target.value)}><option value="">Choose a year</option>{[["first","First year"],["second","Second year"],["third","Third year"],["fourth_plus","Fourth year or later"],["transfer","Transfer"],["graduate","Graduate"]].map(([v,l]) => <option value={v} key={v}>{l}</option>)}</select></label></div>}
    {step === 2 && <label className="workspace-field">Major<select value={major} onChange={(e) => setMajor(e.target.value)}><option value="">Choose a major</option>{majors.map((m) => <option key={m}>{m}</option>)}</select></label>}
    {step === 3 && <div className="interest-choices">{interests.map((item) => <button type="button" aria-pressed={picked.includes(item)} className={picked.includes(item) ? "chosen" : ""} onClick={() => setPicked((all) => all.includes(item) ? all.filter((x) => x !== item) : [...all, item])} key={item}>{item}</button>)}</div>}
    {step === 4 && <div className="interest-choices">{[["lt3","Under 3 hours a week"],["3to5","3–5 hours a week"],["6to10","6–10 hours a week"],["10plus","More than 10 hours a week"]].map(([v,l]) => <button type="button" aria-pressed={hours === v} className={hours === v ? "chosen" : ""} onClick={() => setHours(v)} key={v}>{l}</button>)}</div>}
    {step === 5 && <div className="onboarding-finish"><p>{fullName ? `Welcome, ${fullName}.` : "You can now save clubs and track applications."}</p><Link href="/profile">Add reusable application details →</Link></div>}
    {notice && <p className="workspace-notice" role="alert">{notice}</p>}<div className="onboarding-actions">{step > 1 && <button className="workspace-secondary" onClick={() => setStep(step - 1)}>Back</button>}{step < 5 ? <button className="workspace-primary" disabled={busy} onClick={() => void save(step + 1)}>{busy ? "Saving…" : "Continue →"}</button> : <button className="workspace-primary" disabled={busy} onClick={() => void save(6)}>Go to recommendations →</button>}</div></div></AppFrame>;
}
