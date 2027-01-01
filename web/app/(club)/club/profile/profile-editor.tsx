"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveClubPublicProfile } from "@/app/(club)/actions/profile";
import { Button } from "@/components/ui/Button";
import { controlClass, Field, Input, Textarea } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";

export type ClubProfileDraft = {
  id: string; name: string; slug: string; shortDescription: string; about: string;
  websiteUrl: string; instagramUrl: string; linkedinUrl: string;
};

export function ClubProfileEditor({ clubs }: { clubs: ClubProfileDraft[] }) {
  const router = useRouter();
  const toast = useToast();
  const [clubId, setClubId] = useState(clubs[0]?.id ?? "");
  const [drafts, setDrafts] = useState(clubs);
  const [saving, setSaving] = useState(false);
  const club = drafts.find((item) => item.id === clubId);
  function update<K extends keyof ClubProfileDraft>(key: K, value: ClubProfileDraft[K]) {
    setDrafts((current) => current.map((item) => item.id === clubId ? { ...item, [key]: value } : item));
  }
  async function save() {
    if (!club || saving) return;
    setSaving(true);
    const result = await saveClubPublicProfile(club);
    setSaving(false);
    if (!result.ok) { toast({ message: result.error, tone: "error" }); return; }
    router.refresh();
    toast({ message: "Club profile updated", tone: "success" });
  }
  if (!club) return <p className="rounded-md border border-rule bg-surface p-5 text-ink-3">No club profile is assigned to this account.</p>;
  return <section className="rounded-md border border-rule bg-surface p-5 md:p-6">
    {drafts.length > 1 && <Field label="Club">{({ id }) => <select id={id} className={controlClass()} value={clubId} onChange={(event) => setClubId(event.target.value)}>{drafts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>}</Field>}
    <p className="mb-5 text-[13px] text-ink-3">Changes appear on the public Explore profile. <a href={`/clubs/${club.slug}`} target="_blank" rel="noreferrer" className="font-medium text-blue-700 hover:underline">Preview profile</a></p>
    <div className="grid gap-4">
      <Field label="Short description" hint={`${club.shortDescription.length}/160`}>{({ id }) => <Input id={id} maxLength={160} value={club.shortDescription} onChange={(event) => update("shortDescription", event.target.value)} />}</Field>
      <Field label="About" hint="This text appears in the About section on Explore.">{({ id }) => <Textarea id={id} rows={10} maxLength={8000} value={club.about} onChange={(event) => update("about", event.target.value)} />}</Field>
      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Website URL">{({ id }) => <Input id={id} type="url" placeholder="https://…" value={club.websiteUrl} onChange={(event) => update("websiteUrl", event.target.value)} />}</Field>
        <Field label="Instagram URL">{({ id }) => <Input id={id} type="url" placeholder="https://instagram.com/…" value={club.instagramUrl} onChange={(event) => update("instagramUrl", event.target.value)} />}</Field>
        <Field label="LinkedIn URL">{({ id }) => <Input id={id} type="url" placeholder="https://linkedin.com/…" value={club.linkedinUrl} onChange={(event) => update("linkedinUrl", event.target.value)} />}</Field>
      </div>
    </div>
    <div className="mt-5"><Button variant="primary" onClick={save} loading={saving}>Save public profile</Button></div>
  </section>;
}
