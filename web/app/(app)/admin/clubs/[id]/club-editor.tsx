"use client";
import { Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { deleteClubPost, deleteCycle, deleteEvent, saveClubPost, saveCycle, saveEvent, saveIdentity, saveLinks, saveMembership, saveProfileFields, uploadLogo } from "@/app/(app)/actions/admin";
import { ClubAvatar } from "@/components/quad/ClubBits";
import { PageHeader } from "@/components/quad/PageHeader";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Combobox } from "@/components/ui/Combobox";
import { Dialog } from "@/components/ui/Dialog";
import { Checkbox, Field, Input, Select, Textarea, Toggle } from "@/components/ui/Field";
import { IconButton } from "@/components/ui/IconButton";
import { useToast } from "@/components/ui/Toast";
import { formatDate, formatRange, fromZonedInputValue, toZonedInputValue } from "@/lib/dates";
import { slugify } from "@/lib/slug";
import { DAY_LABELS, QUAD_CATEGORIES, TAG_LABELS } from "@/lib/taxonomy";
import { EVENT_LABELS } from "@/components/quad/EventRow";
import type { Club, ClubEvent, ClubPost, ClubProject, RecruitmentCycle } from "@/lib/types";

type AdminPost = ClubPost & { isPublished: boolean };
type Data = { club: Club; cycles: RecruitmentCycle[]; events: ClubEvent[]; posts: AdminPost[] } | null;

const SECTIONS = [
  ["identity", "Identity"],
  ["profile", "Profile"],
  ["membership", "Membership"],
  ["links", "Links"],
  ["cycles", "Recruitment cycles"],
  ["events", "Events"],
  ["posts", "Posts"],
] as const;

function Section({ id, title, children, onSave, saving, error }: { id: string; title: string; children: ReactNode; onSave?: () => void; saving?: boolean; error?: string | null }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-20 border-t border-rule py-8 first:border-t-0 first:pt-0">
      <h2 id={`${id}-h`} className="h2 mb-4">
        {title}
      </h2>
      <div className="grid gap-4">{children}</div>
      {onSave && (
        <div className="mt-5 flex items-center gap-3">
          <Button variant="secondary" size="sm" onClick={onSave} loading={saving}>
            Save
          </Button>
          {error && (
            <span role="alert" className="text-[14px] text-danger-700">
              {error}
            </span>
          )}
        </div>
      )}
    </section>
  );
}

const iso = (v: string) => (v ? fromZonedInputValue(v) : null);
const num = (v: string) => (v === "" ? null : Number(v));
const parseLines = (v: string) => v.split("\n").map((line) => line.trim()).filter(Boolean);
const projectsText = (projects: ClubProject[]) => projects.map((p) => `${p.title} | ${p.description}`).join("\n");

export function ClubEditor({ data, majors, suggestion }: { data: Data; majors: string[]; suggestion: { field: string; details: string; sourceUrl: string | null } | null }) {
  const router = useRouter();
  const toast = useToast();
  const c = data?.club;
  const [saving, setSaving] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [id, setId] = useState({
    name: c?.name ?? "",
    slug: c?.slug ?? "",
    slugTouched: Boolean(c),
    category: c?.category ?? "Finance",
    tags: c?.tags ?? [],
    memberType: c?.memberType ?? "undergraduate",
    soleId: c?.soleId ? String(c.soleId) : "",
    contactEmail: c?.contactEmail ?? "",
    advisor: c?.advisor ?? "",
    soleVerified: c?.soleVerified ?? false,
  });
  const [prof, setProf] = useState({ shortDescription: c?.shortDescription ?? "", about: c?.about ?? "", activities: c?.activities ?? [], newActivity: "", memberRoles: c?.memberRoles ?? [], focusAreas: c?.focusAreas ?? [], pastProjects: c?.pastProjects ?? [] });
  const [mem, setMem] = useState({
    commitmentMin: c?.commitmentMin != null ? String(c.commitmentMin) : "",
    commitmentMax: c?.commitmentMax != null ? String(c.commitmentMax) : "",
    meetingDays: c?.meetingDays ?? [],
    meetingTime: c?.meetingTime ?? "",
    meetingFormat: c?.meetingFormat ?? "",
    meetingLocation: c?.meetingLocation ?? "",
    majors: c?.majors ?? [],
  });
  const [links, setLinks] = useState({ websiteUrl: c?.websiteUrl ?? "", instagramUrl: c?.instagramUrl ?? "", linkedinUrl: c?.linkedinUrl ?? "", applyUrl: c?.applyUrl ?? "" });
  const [cycleDraft, setCycleDraft] = useState<RecruitmentCycle | "new" | null>(null);
  const [eventDraft, setEventDraft] = useState<ClubEvent | "new" | null>(null);
  const [postDraft, setPostDraft] = useState<AdminPost | "new" | null>(null);
  const [postForm, setPostForm] = useState({ title: "", body: "", imageUrl: "", linkUrl: "", isPublished: false });

  const run = async (key: string, fn: () => Promise<{ ok: boolean; error?: string }>) => {
    setSaving(key);
    const res = await fn();
    setSaving(null);
    setErrors((e) => ({ ...e, [key]: res.ok ? null : (res.error ?? "Couldn't save.") }));
    if (res.ok) toast({ message: `Saved ${id.name || "club"}` });
    return res;
  };

  const tagOptions = Object.keys(TAG_LABELS);

  return (
    <>
      <PageHeader
        title={c ? c.name : "Add club"}
        meta={c ? <Link href={`/clubs/${c.slug}`} className="text-blue-700 hover:underline">View club page</Link> : undefined}
      />
      {suggestion && (
        <aside className="mb-6 rounded-md border border-rule bg-blue-50 p-4 text-[14px] text-ink-2">
          <p className="eyebrow text-ink-3">Suggestion · {suggestion.field}</p>
          <p className="mt-1 whitespace-pre-line">{suggestion.details}</p>
          {suggestion.sourceUrl && (
            <a href={suggestion.sourceUrl} target="_blank" rel="noreferrer" className="meta mt-1 block text-blue-700 hover:underline">
              {suggestion.sourceUrl}
            </a>
          )}
        </aside>
      )}
      <div className="lg:grid lg:grid-cols-[180px_minmax(0,1fr)] lg:gap-10">
        <nav aria-label="Editor sections" className="hidden lg:block">
          <ul className="sticky top-20 grid gap-1">
            {SECTIONS.map(([k, l]) => (
              <li key={k}>
                <a href={`#${k}`} className="block rounded-sm px-2.5 py-1.5 text-[14px] text-ink-2 hover:bg-hover-tint">
                  {l}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="max-w-[720px]">
          <Section
            id="identity"
            title="Identity"
            saving={saving === "identity"}
            error={errors.identity}
            onSave={async () => {
              const res = await run("identity", () =>
                saveIdentity({
                  id: c?.id,
                  name: id.name,
                  slug: id.slug,
                  category: id.category,
                  tags: id.tags,
                  memberType: id.memberType as "undergraduate",
                  soleId: id.soleId ? Number(id.soleId) : null,
                  contactEmail: id.contactEmail,
                  advisor: id.advisor || null,
                  soleVerified: id.soleVerified,
                }),
              );
              if (res.ok && !c && "data" in res && res.data) router.replace(`/admin/clubs/${(res.data as { id: string }).id}`);
            }}
          >
            <Field label="Name">{({ id: fid }) => <Input id={fid} value={id.name} onChange={(e) => setId({ ...id, name: e.target.value, slug: id.slugTouched ? id.slug : slugify(e.target.value) })} />}</Field>
            <Field label="Slug" hint="Changing it keeps the old link working.">
              {({ id: fid }) => <Input id={fid} value={id.slug} onChange={(e) => setId({ ...id, slug: e.target.value, slugTouched: true })} className="font-mono text-[13px]" />}
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category">
                {({ id: fid }) => (
                  <Select id={fid} value={id.category} onChange={(e) => setId({ ...id, category: e.target.value })}>
                    {QUAD_CATEGORIES.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Member type">
                {({ id: fid }) => (
                  <Select id={fid} value={id.memberType} onChange={(e) => setId({ ...id, memberType: e.target.value as typeof id.memberType })}>
                    <option value="undergraduate">Undergraduate</option>
                    <option value="graduate">Graduate</option>
                    <option value="both">Both</option>
                  </Select>
                )}
              </Field>
            </div>
            <div>
              <p className="label mb-2 text-ink-2">Tags</p>
              <div className="flex flex-wrap gap-2">
                {tagOptions.map((t) => (
                  <Chip key={t} selected={id.tags.includes(t)} onClick={() => setId({ ...id, tags: id.tags.includes(t) ? id.tags.filter((x) => x !== t) : [...id.tags, t] })}>
                    {TAG_LABELS[t]}
                  </Chip>
                ))}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="SOLE id">{({ id: fid }) => <Input id={fid} inputMode="numeric" value={id.soleId} onChange={(e) => setId({ ...id, soleId: e.target.value.replace(/\D/g, "") })} />}</Field>
              <Field label="Contact email">{({ id: fid }) => <Input id={fid} type="email" value={id.contactEmail} onChange={(e) => setId({ ...id, contactEmail: e.target.value })} />}</Field>
            </div>
            <Field label="Advisor">{({ id: fid }) => <Input id={fid} value={id.advisor} onChange={(e) => setId({ ...id, advisor: e.target.value })} />}</Field>
            <label className="flex items-center gap-3 text-[14px] text-ink-2">
              <Toggle label="Matched to the UCLA directory" checked={id.soleVerified} onChange={(v) => setId({ ...id, soleVerified: v })} />
              Matched to the UCLA directory
            </label>
          </Section>

          {c && (
            <>
              <Section
                id="profile"
                title="Profile"
                saving={saving === "profile"}
                error={errors.profile}
                onSave={() => run("profile", () => saveProfileFields({ id: c.id, shortDescription: prof.shortDescription || null, about: prof.about || null, activities: prof.activities, memberRoles: prof.memberRoles, focusAreas: prof.focusAreas, pastProjects: prof.pastProjects }))}
              >
                <Field label="Short description" hint={`${prof.shortDescription.length}/160`}>
                  {({ id: fid }) => <Input id={fid} maxLength={160} value={prof.shortDescription} onChange={(e) => setProf({ ...prof, shortDescription: e.target.value })} />}
                </Field>
                <Field label="About" hint="Paragraphs and lines starting with “- ” for bullets.">
                  {({ id: fid }) => <Textarea id={fid} rows={8} value={prof.about} onChange={(e) => setProf({ ...prof, about: e.target.value })} />}
                </Field>
                <Field label="Member roles" hint="One role per line, for example Analyst or Project lead.">
                  {({ id: fid }) => <Textarea id={fid} rows={3} value={prof.memberRoles.join("\n")} onChange={(e) => setProf({ ...prof, memberRoles: parseLines(e.target.value) })} />}
                </Field>
                <Field label="Focus areas" hint="One area per line.">
                  {({ id: fid }) => <Textarea id={fid} rows={3} value={prof.focusAreas.join("\n")} onChange={(e) => setProf({ ...prof, focusAreas: parseLines(e.target.value) })} />}
                </Field>
                <Field label="Past projects and case studies" hint="One per line: Project title | Short description.">
                  {({ id: fid }) => <Textarea id={fid} rows={4} value={projectsText(prof.pastProjects)} onChange={(e) => setProf({ ...prof, pastProjects: parseLines(e.target.value).map((line) => { const [title, ...description] = line.split("|"); return { title: title.trim(), description: description.join("|").trim() }; }).filter((project) => project.title) })} />}
                </Field>
                <div>
                  <p className="label mb-2 text-ink-2">Activities</p>
                  <ul className="mb-2 grid gap-1">
                    {prof.activities.map((a, i) => (
                      <li key={`${a}-${i}`} className="flex items-center gap-2 text-[14px] text-ink-2">
                        <span className="flex-1">{a}</span>
                        <IconButton label={`Remove ${a}`} size="sm" onClick={() => setProf({ ...prof, activities: prof.activities.filter((_, j) => j !== i) })}>
                          <Trash2 size={14} strokeWidth={1.75} />
                        </IconButton>
                      </li>
                    ))}
                  </ul>
                  <div className="flex gap-2">
                    <label className="sr-only" htmlFor="new-activity">
                      New activity
                    </label>
                    <Input id="new-activity" value={prof.newActivity} onChange={(e) => setProf({ ...prof, newActivity: e.target.value })} placeholder="Weekly stock pitches" />
                    <Button
                      variant="secondary"
                      onClick={() => prof.newActivity.trim() && setProf({ ...prof, activities: [...prof.activities, prof.newActivity.trim()], newActivity: "" })}
                    >
                      Add
                    </Button>
                  </div>
                </div>
                <div>
                  <p className="label mb-2 text-ink-2">Logo</p>
                  <div className="flex items-center gap-3">
                    <ClubAvatar name={c.name} category={c.category} logoUrl={c.logoUrl} size={64} />
                    <input
                      type="file"
                      accept="image/png,image/svg+xml,image/jpeg"
                      aria-label="Upload logo"
                      className="text-[14px] text-ink-2"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const fd = new FormData();
                        fd.set("clubId", c.id);
                        fd.set("file", f);
                        const res = await uploadLogo(fd);
                        toast(res.ok ? { message: "Logo uploaded" } : { message: res.error, tone: "error" });
                      }}
                    />
                  </div>
                  <p className="meta mt-1 text-ink-3">PNG, SVG or JPG, up to 512 KB. Square works best.</p>
                </div>
              </Section>

              <Section
                id="membership"
                title="Membership"
                saving={saving === "membership"}
                error={errors.membership}
                onSave={() =>
                  run("membership", () =>
                    saveMembership({
                      id: c.id,
                      commitmentMin: num(mem.commitmentMin),
                      commitmentMax: num(mem.commitmentMax),
                      meetingDays: mem.meetingDays,
                      meetingTime: mem.meetingTime || null,
                      meetingFormat: (mem.meetingFormat || null) as "online" | null,
                      meetingLocation: mem.meetingLocation || null,
                      majors: mem.majors,
                    }),
                  )
                }
              >
                <div>
                  <p className="label mb-2 text-ink-2">Meeting days</p>
                  <div className="flex flex-wrap gap-2">
                    {DAY_LABELS.map((d, i) => (
                      <Chip key={d} selected={mem.meetingDays.includes(i + 1)} onClick={() => setMem({ ...mem, meetingDays: mem.meetingDays.includes(i + 1) ? mem.meetingDays.filter((x) => x !== i + 1) : [...mem.meetingDays, i + 1].sort() })}>
                        {d}
                      </Chip>
                    ))}
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Meeting time" hint="24-hour, e.g. 19:00-20:00">{({ id: fid }) => <Input id={fid} value={mem.meetingTime} onChange={(e) => setMem({ ...mem, meetingTime: e.target.value })} className="font-mono text-[13px]" />}</Field>
                  <Field label="Format">
                    {({ id: fid }) => (
                      <Select id={fid} value={mem.meetingFormat} onChange={(e) => setMem({ ...mem, meetingFormat: e.target.value as typeof mem.meetingFormat })}>
                        <option value="">Not listed</option>
                        <option value="in_person">In person</option>
                        <option value="hybrid">Hybrid</option>
                        <option value="online">Online</option>
                      </Select>
                    )}
                  </Field>
                </div>
                <Field label="Location">{({ id: fid }) => <Input id={fid} value={mem.meetingLocation} onChange={(e) => setMem({ ...mem, meetingLocation: e.target.value })} />}</Field>
                <Combobox label="Related majors" options={majors} value={mem.majors} onChange={(m) => setMem({ ...mem, majors: m })} placeholder="Search majors" />
              </Section>

              <Section id="links" title="Links" saving={saving === "links"} error={errors.links} onSave={() => run("links", () => saveLinks({ id: c.id, ...links }))}>
                {(
                  [
                    ["websiteUrl", "Website"],
                    ["instagramUrl", "Instagram"],
                    ["linkedinUrl", "LinkedIn"],
                    ["applyUrl", "General apply link"],
                  ] as const
                ).map(([k, l]) => (
                  <Field key={k} label={l}>
                    {({ id: fid }) => <Input id={fid} type="url" placeholder="https://" value={links[k]} onChange={(e) => setLinks({ ...links, [k]: e.target.value })} />}
                  </Field>
                ))}
              </Section>

              <Section id="cycles" title="Recruitment cycles">
                {data!.cycles.length === 0 && <p className="text-[14px] text-ink-3">No cycles yet.</p>}
                {data!.cycles.length > 0 && (
                  <ul className="ledger">
                    {data!.cycles.map((cy) => (
                      <li key={cy.id} className="flex items-center gap-3 px-4 py-3">
                        <button type="button" onClick={() => setCycleDraft(cy)} className="flex-1 text-left">
                          <span className="font-bold capitalize">{`${cy.term} ${cy.year}`}</span>
                          <span className="meta ml-3 text-ink-3">{cy.deadlineAt ? `Due ${formatDate(cy.deadlineAt)}` : "No deadline"}</span>
                        </button>
                        <IconButton
                          label="Delete cycle"
                          size="sm"
                          onClick={async () => {
                            if (!window.confirm("Delete this cycle?")) return;
                            const res = await deleteCycle(cy.id, c.id);
                            if (!res.ok) toast({ message: res.error, tone: "error" });
                          }}
                        >
                          <Trash2 size={14} strokeWidth={1.75} />
                        </IconButton>
                      </li>
                    ))}
                  </ul>
                )}
                <div>
                  <Button variant="secondary" size="sm" icon={<Plus size={14} strokeWidth={1.75} aria-hidden="true" />} onClick={() => setCycleDraft("new")}>
                    Add cycle
                  </Button>
                </div>
              </Section>

              <Section id="events" title="Events">
                {data!.events.length === 0 ? (
                  <p className="text-[14px] text-ink-3">No events yet.</p>
                ) : (
                  <div className="ledger overflow-x-auto">
                    <table className="w-full min-w-[560px] text-[14px]">
                      <thead className="bg-surface-sunken">
                        <tr className="h-9 text-left">
                          {["Event", "Type", "When", "Public", ""].map((h) => (
                            <th key={h} scope="col" className="eyebrow px-3 text-ink-3">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {data!.events.map((ev) => (
                          <tr key={ev.id} className="h-11 border-t border-rule">
                            <td className="px-3">
                              <button type="button" onClick={() => setEventDraft(ev)} className="font-medium text-ink hover:underline">
                                {ev.title}
                              </button>
                            </td>
                            <td className="px-3 text-ink-2">{EVENT_LABELS[ev.type]}</td>
                            <td className="meta px-3 text-ink-2">
                              {formatDate(ev.startsAt)} {ev.allDay ? "" : formatRange(ev.startsAt, ev.endsAt)}
                            </td>
                            <td className="meta px-3 text-ink-3">{ev.isPublic ? "Yes" : "No"}</td>
                            <td className="px-1">
                              <IconButton
                                label="Delete event"
                                size="sm"
                                onClick={async () => {
                                  if (!window.confirm("Delete this event?")) return;
                                  const res = await deleteEvent(ev.id, c.id);
                                  if (!res.ok) toast({ message: res.error, tone: "error" });
                                }}
                              >
                                <Trash2 size={14} strokeWidth={1.75} />
                              </IconButton>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <div>
                  <Button variant="secondary" size="sm" icon={<Plus size={14} strokeWidth={1.75} aria-hidden="true" />} onClick={() => setEventDraft("new")}>
                    Add event
                  </Button>
                </div>
              </Section>

              <Section id="posts" title="Posts and updates">
                <p className="text-[14px] text-ink-3">Published posts appear on this club profile and in the calendar Posts view for applicants tracking this club.</p>
                {data!.posts.length === 0 ? <p className="text-[14px] text-ink-3">No posts yet.</p> : (
                  <ul className="ledger">
                    {data!.posts.map((post) => <li key={post.id} className="flex items-center gap-3 px-4 py-3">
                      <button type="button" onClick={() => { setPostDraft(post); setPostForm({ title: post.title, body: post.body, imageUrl: post.imageUrl ?? "", linkUrl: post.linkUrl ?? "", isPublished: post.isPublished }); }} className="min-w-0 flex-1 text-left">
                        <span className="block truncate font-bold">{post.title}</span><span className="meta text-ink-3">{post.isPublished ? "Published" : "Draft"}</span>
                      </button>
                      <IconButton label="Delete post" size="sm" onClick={async () => { if (window.confirm("Delete this post?")) { const res = await deleteClubPost(post.id, c.id); if (!res.ok) toast({ message: res.error, tone: "error" }); else router.refresh(); } }}><Trash2 size={14} strokeWidth={1.75} /></IconButton>
                    </li>)}
                  </ul>
                )}
                <div><Button variant="secondary" size="sm" icon={<Plus size={14} strokeWidth={1.75} aria-hidden="true" />} onClick={() => { setPostDraft("new"); setPostForm({ title: "", body: "", imageUrl: "", linkUrl: "", isPublished: false }); }}>New post</Button></div>
                {postDraft && <div className="grid gap-4 rounded-md border border-rule bg-surface-sunken p-4">
                  <Field label="Title">{({ id: fid }) => <Input id={fid} maxLength={120} value={postForm.title} onChange={(e) => setPostForm({ ...postForm, title: e.target.value })} />}</Field>
                  <Field label="Post" hint="Up to 4,000 characters.">{({ id: fid }) => <Textarea id={fid} rows={6} maxLength={4000} value={postForm.body} onChange={(e) => setPostForm({ ...postForm, body: e.target.value })} />}</Field>
                  <Field label="Image URL (optional)">{({ id: fid }) => <Input id={fid} type="url" placeholder="https://" value={postForm.imageUrl} onChange={(e) => setPostForm({ ...postForm, imageUrl: e.target.value })} />}</Field>
                  <Field label="Link (optional)">{({ id: fid }) => <Input id={fid} type="url" placeholder="https://" value={postForm.linkUrl} onChange={(e) => setPostForm({ ...postForm, linkUrl: e.target.value })} />}</Field>
                  <Checkbox checked={postForm.isPublished} onChange={(checked) => setPostForm({ ...postForm, isPublished: checked })} label="Publish this post" />
                  <div className="flex gap-2"><Button variant="primary" size="sm" loading={saving === "post"} onClick={async () => { if (!c) return; const res = await run("post", () => saveClubPost({ ...(postDraft === "new" ? {} : { id: postDraft.id }), clubId: c.id, ...postForm })); if (res.ok) { setPostDraft(null); router.refresh(); } }}>Save post</Button><Button variant="ghost" size="sm" onClick={() => setPostDraft(null)}>Cancel</Button></div>
                </div>}
              </Section>

              {cycleDraft && <CycleDialog clubId={c.id} cycle={cycleDraft === "new" ? null : cycleDraft} onClose={() => setCycleDraft(null)} />}
              {eventDraft && <EventEditDialog clubId={c.id} cycles={data!.cycles} event={eventDraft === "new" ? null : eventDraft} onClose={() => setEventDraft(null)} />}
            </>
          )}
        </div>
      </div>
    </>
  );
}

function CycleDialog({ clubId, cycle, onClose }: { clubId: string; cycle: RecruitmentCycle | null; onClose: () => void }) {
  const toast = useToast();
  const [v, setV] = useState({
    term: cycle?.term ?? "fall",
    year: String(cycle?.year ?? new Date().getFullYear()),
    opensAt: toZonedInputValue(cycle?.opensAt),
    deadlineAt: toZonedInputValue(cycle?.deadlineAt),
    decisionsAt: toZonedInputValue(cycle?.decisionsAt),
    applyUrl: cycle?.applyUrl ?? "",
    hasInfoSession: cycle?.hasInfoSession ?? false,
    hasCoffeeChats: cycle?.hasCoffeeChats ?? false,
    hasInterviews: cycle?.hasInterviews ?? false,
    requirements: cycle?.requirements ?? [],
    prompts: (cycle?.prompts ?? []).map((p) => ({ prompt: p.prompt, wordLimit: p.wordLimit ? String(p.wordLimit) : "" })),
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const reqs = ["resume", "cover_letter", "essays", "portfolio", "other"] as const;
  const reqLabel: Record<string, string> = { resume: "Resume", cover_letter: "Cover letter", essays: "Essays", portfolio: "Portfolio", other: "Other" };
  return (
    <Dialog
      open
      onClose={onClose}
      wide
      title={cycle ? "Edit cycle" : "Add cycle"}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            loading={busy}
            onClick={async () => {
              setBusy(true);
              const res = await saveCycle({
                id: cycle?.id,
                clubId,
                term: v.term as "fall",
                year: Number(v.year),
                opensAt: iso(v.opensAt),
                deadlineAt: iso(v.deadlineAt),
                decisionsAt: iso(v.decisionsAt),
                applyUrl: v.applyUrl,
                hasInfoSession: v.hasInfoSession,
                hasCoffeeChats: v.hasCoffeeChats,
                hasInterviews: v.hasInterviews,
                requirements: v.requirements as ("resume" | "other")[],
                prompts: v.prompts.filter((p) => p.prompt.trim()).map((p) => ({ prompt: p.prompt.trim(), wordLimit: p.wordLimit ? Number(p.wordLimit) : null })),
              });
              setBusy(false);
              if (!res.ok) return setError(res.error);
              toast({ message: "Cycle saved" });
              onClose();
            }}
          >
            Save cycle
          </Button>
        </>
      }
    >
      <div className="grid gap-4 pb-2">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Term">
            {({ id }) => (
              <Select id={id} value={v.term} onChange={(e) => setV({ ...v, term: e.target.value as typeof v.term })}>
                <option value="fall">Fall</option>
                <option value="winter">Winter</option>
                <option value="spring">Spring</option>
                <option value="summer">Summer</option>
              </Select>
            )}
          </Field>
          <Field label="Year">{({ id }) => <Input id={id} inputMode="numeric" value={v.year} onChange={(e) => setV({ ...v, year: e.target.value.replace(/\D/g, "") })} />}</Field>
        </div>
        <Field label="Applications open">{({ id }) => <Input id={id} type="datetime-local" value={v.opensAt} onChange={(e) => setV({ ...v, opensAt: e.target.value })} />}</Field>
        <Field label="Deadline">{({ id }) => <Input id={id} type="datetime-local" value={v.deadlineAt} onChange={(e) => setV({ ...v, deadlineAt: e.target.value })} />}</Field>
        <Field label="Decisions">{({ id }) => <Input id={id} type="datetime-local" value={v.decisionsAt} onChange={(e) => setV({ ...v, decisionsAt: e.target.value })} />}</Field>
        <Field label="Cycle apply link">{({ id }) => <Input id={id} type="url" placeholder="https://" value={v.applyUrl} onChange={(e) => setV({ ...v, applyUrl: e.target.value })} />}</Field>
        <div className="grid gap-2">
          <Checkbox checked={v.hasInfoSession} onChange={(x) => setV({ ...v, hasInfoSession: x })} label="Info session" />
          <Checkbox checked={v.hasCoffeeChats} onChange={(x) => setV({ ...v, hasCoffeeChats: x })} label="Coffee chats" />
          <Checkbox checked={v.hasInterviews} onChange={(x) => setV({ ...v, hasInterviews: x })} label="Interviews" />
        </div>
        <div>
          <p className="label mb-2 text-ink-2">Requirements</p>
          <div className="flex flex-wrap gap-2">
            {reqs.map((r) => (
              <Chip key={r} selected={v.requirements.includes(r)} onClick={() => setV({ ...v, requirements: v.requirements.includes(r) ? v.requirements.filter((x) => x !== r) : [...v.requirements, r] })}>
                {reqLabel[r]}
              </Chip>
            ))}
          </div>
        </div>
        <div>
          <p className="label mb-2 text-ink-2">Essay prompts</p>
          <div className="grid gap-3">
            {v.prompts.map((p, i) => (
              <div key={i} className="grid grid-cols-[1fr_96px_auto] items-start gap-2">
                <Textarea aria-label={`Prompt ${i + 1}`} value={p.prompt} onChange={(e) => setV({ ...v, prompts: v.prompts.map((x, j) => (j === i ? { ...x, prompt: e.target.value } : x)) })} />
                <Input aria-label={`Word limit ${i + 1}`} placeholder="Words" inputMode="numeric" value={p.wordLimit} onChange={(e) => setV({ ...v, prompts: v.prompts.map((x, j) => (j === i ? { ...x, wordLimit: e.target.value.replace(/\D/g, "") } : x)) })} />
                <IconButton label={`Remove prompt ${i + 1}`} onClick={() => setV({ ...v, prompts: v.prompts.filter((_, j) => j !== i) })}>
                  <Trash2 size={14} strokeWidth={1.75} />
                </IconButton>
              </div>
            ))}
            <div>
              <Button variant="ghost" size="sm" icon={<Plus size={14} strokeWidth={1.75} aria-hidden="true" />} onClick={() => setV({ ...v, prompts: [...v.prompts, { prompt: "", wordLimit: "" }] })}>
                Add prompt
              </Button>
            </div>
          </div>
        </div>
        {error && (
          <p role="alert" className="text-[14px] text-danger-700">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}

function EventEditDialog({ clubId, cycles, event, onClose }: { clubId: string; cycles: RecruitmentCycle[]; event: ClubEvent | null; onClose: () => void }) {
  const toast = useToast();
  const [v, setV] = useState({
    type: event?.type ?? "info_session",
    title: event?.title ?? "",
    startsAt: toZonedInputValue(event?.startsAt),
    endsAt: toZonedInputValue(event?.endsAt),
    allDay: event?.allDay ?? false,
    location: event?.location ?? "",
    url: event?.url ?? "",
    description: event?.description ?? "",
    cycleId: event?.cycleId ?? "",
    isPublic: event?.isPublic ?? true,
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      open
      onClose={onClose}
      wide
      title={event ? "Edit event" : "Add event"}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            loading={busy}
            onClick={async () => {
              const starts = iso(v.startsAt);
              if (!v.title.trim() || !starts) return setError("Add a title and a start time.");
              setBusy(true);
              const res = await saveEvent({
                id: event?.id,
                clubId,
                cycleId: v.cycleId || null,
                type: v.type as "info_session",
                title: v.title,
                startsAt: starts,
                endsAt: iso(v.endsAt),
                allDay: v.allDay,
                location: v.location || null,
                url: v.url,
                description: v.description || null,
                isPublic: v.isPublic,
              });
              setBusy(false);
              if (!res.ok) return setError(res.error);
              toast({ message: "Event saved" });
              onClose();
            }}
          >
            Save event
          </Button>
        </>
      }
    >
      <div className="grid gap-4 pb-2">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type">
            {({ id }) => (
              <Select id={id} value={v.type} onChange={(e) => setV({ ...v, type: e.target.value as typeof v.type })}>
                {(["info_session", "general_meeting", "coffee_chat", "interview", "deadline", "recruitment_event"] as const).map((t) => (
                  <option key={t} value={t}>
                    {EVENT_LABELS[t]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Cycle">
            {({ id }) => (
              <Select id={id} value={v.cycleId} onChange={(e) => setV({ ...v, cycleId: e.target.value })}>
                <option value="">None</option>
                {cycles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.term} {c.year}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <Field label="Title">{({ id }) => <Input id={id} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start">{({ id }) => <Input id={id} type="datetime-local" value={v.startsAt} onChange={(e) => setV({ ...v, startsAt: e.target.value })} />}</Field>
          <Field label="End">{({ id }) => <Input id={id} type="datetime-local" value={v.endsAt} onChange={(e) => setV({ ...v, endsAt: e.target.value })} />}</Field>
        </div>
        <label className="flex items-center gap-3 text-[14px] text-ink-2">
          <Toggle label="All day" checked={v.allDay} onChange={(x) => setV({ ...v, allDay: x })} />
          All day
        </label>
        <Field label="Location">{({ id }) => <Input id={id} value={v.location} onChange={(e) => setV({ ...v, location: e.target.value })} />}</Field>
        <Field label="Link">{({ id }) => <Input id={id} type="url" placeholder="https://" value={v.url} onChange={(e) => setV({ ...v, url: e.target.value })} />}</Field>
        <Field label="Description">{({ id }) => <Textarea id={id} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />}</Field>
        <label className="flex items-center gap-3 text-[14px] text-ink-2">
          <Toggle label="Public" checked={v.isPublic} onChange={(x) => setV({ ...v, isPublic: x })} />
          Public
        </label>
        {error && (
          <p role="alert" className="text-[14px] text-danger-700">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
