"use client";
import { AlertCircle, ArrowUpRight, Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { createPersonalEvent, deletePersonalEvent, hideAutoEvent, removeClubEventFromCalendar, updatePersonalEvent } from "@/app/(app)/actions/calendar";
import { ClubAvatar } from "@/components/quad/ClubBits";
import { EVENT_COLORS, EVENT_LABELS } from "@/components/quad/EventRow";
import { useUserState } from "@/components/quad/UserState";
import { useClubIndex } from "@/components/shell/ClubIndex";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field, Input, Select, Textarea, Toggle } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { dayKey, formatDate, formatDeadline, formatRange, fromZonedInputValue, toZonedInputValue } from "@/lib/dates";
import type { CalendarItem, PersonalEvent, PersonalEventType } from "@/lib/types";

export type EventDraft = Partial<PersonalEvent> & { startsAt?: string; endsAt?: string | null; allDay?: boolean };

const ADDRESS_RE = /\d+\s+\w+.*(st|street|ave|avenue|blvd|boulevard|dr|drive|rd|road|way|pl|place|ln|lane)\b/i;

/** Read-only event drawer (?event=…). Pacific Time throughout. */
export function EventDrawer({
  item,
  personal,
  googleConnected,
  onClose,
  onEdit,
}: {
  item: CalendarItem;
  personal?: PersonalEvent;
  googleConnected: boolean;
  onClose: () => void;
  onEdit: (p: PersonalEvent) => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [, startTransition] = useTransition();
  const typeKey = item.kind === "reminder" ? "reminder" : item.type;
  const color = EVENT_COLORS[typeKey] ?? EVENT_COLORS.personal;
  const when = item.allDay ? "All day" : item.kind === "deadline" ? formatDeadline(item.startsAt) : formatRange(item.startsAt, item.endsAt);
  const [hiddenState, setHiddenState] = useState(false);

  const removeExplicit = () =>
    startTransition(async () => {
      const res = await removeClubEventFromCalendar(item.sourceId);
      if (!res.ok) toast({ message: "Couldn't update your calendar. Try again.", tone: "error" });
      else {
        toast({ message: "Removed from your calendar" });
        onClose();
      }
    });

  const toggleHide = (hide: boolean) => {
    setHiddenState(hide);
    startTransition(async () => {
      const res = await hideAutoEvent(item.sourceId, hide);
      if (!res.ok) {
        setHiddenState(!hide);
        toast({ message: "Couldn't update your calendar. Try again.", tone: "error" });
      }
    });
  };

  const deleteEvent = () => {
    onClose();
    // Delayed commit for Undo (Part 9.2).
    let undone = false;
    toast({
      message: `Deleted ${item.title}`,
      action: { label: "Undo", onClick: () => (undone = true) },
      onExpire: () => {
        if (undone) return;
        startTransition(async () => {
          const res = await deletePersonalEvent(item.sourceId);
          if (!res.ok) toast({ message: "Couldn't delete the event. Try again.", tone: "error" });
          router.refresh();
        });
      },
    });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      variant="drawer"
      title={
        <p className="eyebrow flex items-center gap-2 text-ink-3">
          <span aria-hidden="true" className="size-1.5 rounded-[999px]" style={{ backgroundColor: color }} />
          {EVENT_LABELS[typeKey]}
        </p>
      }
      actions={
        item.kind === "personal_event" && personal ? (
          <>
            <Button variant="secondary" onClick={() => onEdit(personal)}>
              Edit
            </Button>
            <Button variant="danger-ghost" onClick={deleteEvent}>
              Delete
            </Button>
          </>
        ) : item.kind === "club_event" && item.inclusion === "explicit" ? (
          <Button variant="secondary" onClick={removeExplicit}>
            Remove from my calendar
          </Button>
        ) : item.kind === "club_event" ? (
          <label className="flex items-center gap-3 text-[14px] text-ink-2">
            <Toggle label="Hide this event" checked={hiddenState} onChange={toggleHide} />
            Hide this event
          </label>
        ) : null
      }
    >
      <h2 tabIndex={-1} className="display-s outline-none">
        {item.title}
      </h2>
      <p className="mt-2 text-[15px] text-ink">
        {formatDate(item.startsAt)} · {when}
      </p>
      <p className="meta text-ink-3">Pacific Time</p>
      {item.location && (
        <p className="mt-4 text-[15px] text-ink-2">
          {ADDRESS_RE.test(item.location) ? (
            <a href={`https://maps.google.com/?q=${encodeURIComponent(item.location)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-700 hover:underline">
              {item.location}
              <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
            </a>
          ) : (
            item.location
          )}
        </p>
      )}
      {item.clubSlug && item.clubName && (
        <Link href={`/clubs/${item.clubSlug}?from=Calendar`} className="mt-4 flex items-center gap-2 text-[14px] font-medium text-ink hover:underline">
          <ClubAvatar name={item.clubName} category="" size={24} />
          {item.clubName}
        </Link>
      )}
      {item.description && <p className="prose-quad mt-4 whitespace-pre-line text-[15px] leading-[23px] text-ink-2">{item.description}</p>}
      {item.url && (
        <a href={item.url} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1 text-[14px] font-medium text-blue-700 hover:underline">
          Event link
          <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
        </a>
      )}
      {googleConnected && (
        <p className="meta mt-6 flex items-center gap-1.5 border-t border-rule pt-4 text-ink-3">
          {item.kind === "reminder" ? (
            <>
              <AlertCircle size={14} strokeWidth={1.75} aria-hidden="true" /> Reminders follow your Google setting
            </>
          ) : (
            <>
              <Check size={14} strokeWidth={2} className="text-success-700" aria-hidden="true" /> In your Google Calendar
            </>
          )}
        </p>
      )}
    </Dialog>
  );
}

const TYPE_OPTIONS: { value: PersonalEventType; label: string }[] = [
  { value: "personal", label: "Personal" },
  { value: "coffee_chat", label: "Coffee chat" },
  { value: "interview", label: "Interview" },
  { value: "info_session", label: "Info session" },
  { value: "general_meeting", label: "General meeting" },
  { value: "recruitment_event", label: "Recruitment event" },
  { value: "deadline", label: "Deadline" },
];

const REMINDER_OPTIONS = [
  { value: "", label: "None" },
  { value: "0", label: "At time" },
  { value: "15", label: "15 min before" },
  { value: "60", label: "1 hour before" },
  { value: "1440", label: "1 day before" },
];

function timeOf(iso: string | null | undefined) {
  return iso ? toZonedInputValue(iso).slice(11, 16) : "";
}

/** Add / edit personal event (Part 8.10). */
export function EventDialog({ open, draft, onClose }: { open: boolean; draft: EventDraft | null; onClose: () => void }) {
  const toast = useToast();
  const user = useUserState();
  const index = useClubIndex();
  const [, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<{ title?: string; end?: string; form?: string }>({});
  const [title, setTitle] = useState("");
  const [type, setType] = useState<PersonalEventType>("personal");
  const [clubId, setClubId] = useState("");
  const [date, setDate] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [allDay, setAllDay] = useState(false);
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [reminder, setReminder] = useState("");

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      const d = draft ?? {};
      const startsAt = d.startsAt ?? new Date(Math.ceil(Date.now() / 3_600_000) * 3_600_000).toISOString();
      setTitle(d.title ?? "");
      setType((d.type as PersonalEventType) ?? "personal");
      setClubId(d.clubId ?? "");
      setDate(dayKey(startsAt));
      setAllDay(Boolean(d.allDay));
      setStart(d.allDay ? "" : timeOf(startsAt));
      setEnd(d.allDay ? "" : timeOf(d.endsAt ?? new Date(new Date(startsAt).getTime() + 3_600_000).toISOString()));
      setLocation(d.location ?? "");
      setNotes(d.notes ?? "");
      setReminder(d.reminderMinutes != null ? String(d.reminderMinutes) : "");
      setErrors({});
    }, 0);
    return () => clearTimeout(t);
  }, [open, draft]);

  const linkable = useMemo(() => index.filter((c) => user.saved.has(c.id) || user.tracked.has(c.id)), [index, user.saved, user.tracked]);

  const save = async () => {
    const errs: typeof errors = {};
    if (!title.trim()) errs.title = "Add a title.";
    const startsAt = fromZonedInputValue(allDay ? date : `${date}T${start || "00:00"}`);
    const endsAt = allDay || !end ? null : fromZonedInputValue(`${date}T${end}`);
    if (!allDay && startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) errs.end = "End time must be after the start.";
    setErrors(errs);
    if (Object.keys(errs).length || !startsAt) return;
    setBusy(true);
    const payload = {
      id: draft?.id,
      title: title.trim(),
      type,
      clubId: clubId || null,
      startsAt,
      endsAt,
      allDay,
      location: location || null,
      notes: notes || null,
      reminderMinutes: reminder === "" ? null : Number(reminder),
    };
    const res = draft?.id ? await updatePersonalEvent(payload) : await createPersonalEvent(payload);
    setBusy(false);
    if (!res.ok) {
      setErrors({ form: res.error });
      return;
    }
    onClose();
    startTransition(() => toast({ message: draft?.id ? "Event updated" : `Added ${title.trim()}` }));
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={draft?.id ? "Edit event" : "Add event"}
      wide
      dirty={Boolean(title.trim()) && !draft?.id}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save} loading={busy}>
            Save event
          </Button>
        </>
      }
    >
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Field label="Title" error={errors.title}>
          {({ id, describedBy }) => (
            <Input id={id} aria-describedby={describedBy} invalid={Boolean(errors.title)} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} onBlur={() => !title.trim() && setErrors((x) => ({ ...x, title: "Add a title." }))} />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type">
            {({ id }) => (
              <Select id={id} value={type} onChange={(e) => setType(e.target.value as PersonalEventType)}>
                {TYPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Linked club (optional)">
            {({ id }) => (
              <Select id={id} value={clubId} onChange={(e) => setClubId(e.target.value)}>
                <option value="">None</option>
                {linkable.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <Field label="Date">{({ id }) => <Input id={id} type="date" value={date} onChange={(e) => setDate(e.target.value)} required />}</Field>
          <label className="flex h-10 items-center gap-2 text-[14px] text-ink-2">
            <Toggle label="All day" checked={allDay} onChange={setAllDay} />
            All day
          </label>
        </div>
        {!allDay && (
          <div className="grid grid-cols-2 gap-4">
            <Field label="Start">{({ id }) => <Input id={id} type="time" value={start} onChange={(e) => setStart(e.target.value)} />}</Field>
            <Field label="End" error={errors.end}>
              {({ id, describedBy }) => <Input id={id} type="time" aria-describedby={describedBy} invalid={Boolean(errors.end)} value={end} onChange={(e) => setEnd(e.target.value)} />}
            </Field>
          </div>
        )}
        <Field label="Location">{({ id }) => <Input id={id} value={location} maxLength={300} onChange={(e) => setLocation(e.target.value)} />}</Field>
        <Field label="Notes">{({ id }) => <Textarea id={id} value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />}</Field>
        <Field label="Reminder">
          {({ id }) => (
            <Select id={id} value={reminder} onChange={(e) => setReminder(e.target.value)}>
              {REMINDER_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {errors.form && (
          <p role="alert" className="text-[14px] text-danger-700">
            {errors.form}
          </p>
        )}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
