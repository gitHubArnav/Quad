"use client";

import { useState, useTransition } from "react";
import { addClubOfficer, removeClubOfficer, removeClubOfficerInvite } from "./officer-actions";

type Officer = { id: string; email: string; name: string };
type PendingInvite = { email: string };
type Club = { id: string; name: string; officers: Officer[]; invites: PendingInvite[] };

export function OfficerAccess({ clubs, currentUserId }: { clubs: Club[]; currentUserId: string }) {
  const [pending, startTransition] = useTransition();
  const [emailByClub, setEmailByClub] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ clubId: string; text: string; error: boolean } | null>(null);

  return <section className="grid gap-4">
    {clubs.map((club) => <article key={club.id} className="rounded-md border border-rule bg-surface p-5">
      <h2 className="text-base font-bold text-ink">{club.name} · login access</h2>
      <p className="mt-1 text-sm text-ink-3">Everyone listed here can sign in at Club sign in and review this club&apos;s submitted applications.</p>
      <div className="mt-4 grid gap-2">
        {club.officers.map((officer) => <div key={officer.id} className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-rule px-3 py-2 text-sm">
          <span className="font-medium text-ink">{officer.name} <span className="font-normal text-ink-3">{officer.email}</span></span>
          {officer.id !== currentUserId && <button type="button" disabled={pending} className="text-sm font-semibold text-danger-700 hover:underline disabled:opacity-50" onClick={() => startTransition(async () => {
            const result = await removeClubOfficer(club.id, officer.id);
            setMessage({ clubId: club.id, text: result.ok ? `Removed ${officer.email}.` : result.error, error: !result.ok });
            if (result.ok) window.location.reload();
          })}>Remove access</button>}
        </div>)}
        {club.invites.map((invite) => <div key={invite.email} className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-rule px-3 py-2 text-sm">
          <span className="text-ink-2">Invite pending · {invite.email}</span>
          <button type="button" disabled={pending} className="text-sm font-semibold text-ink-3 hover:underline disabled:opacity-50" onClick={() => startTransition(async () => {
            const result = await removeClubOfficerInvite(club.id, invite.email);
            setMessage({ clubId: club.id, text: result.ok ? `Cancelled the invite for ${invite.email}.` : result.error, error: !result.ok });
            if (result.ok) window.location.reload();
          })}>Cancel invite</button>
        </div>)}
        {!club.officers.length && <p className="text-sm text-ink-3">No officer accounts assigned yet.</p>}
      </div>
      <form className="mt-4 flex flex-wrap gap-2" onSubmit={(event) => {
        event.preventDefault();
        const email = emailByClub[club.id]?.trim() ?? "";
        startTransition(async () => {
          const result = await addClubOfficer(club.id, email);
          setMessage({ clubId: club.id, text: result.ok ? (result.data.invited ? `Invite created for ${email}. They can use Club sign in with this email to activate access.` : `${email} can now sign in to this club.`) : result.error, error: !result.ok });
          if (result.ok) window.location.reload();
        });
      }}>
        <label htmlFor={`officer-email-${club.id}`} className="sr-only">Officer email address</label>
        <input id={`officer-email-${club.id}`} type="email" autoComplete="email" required value={emailByClub[club.id] ?? ""} onChange={(event) => setEmailByClub((current) => ({ ...current, [club.id]: event.target.value }))} placeholder="officer@example.com" className="min-w-[220px] flex-1 rounded-sm border border-rule-strong bg-surface px-3 py-2.5 text-sm text-ink" />
        <button type="submit" disabled={pending} className="rounded-sm bg-ink px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Add officer</button>
      </form>
      {message?.clubId === club.id && <p role="status" className={`mt-3 text-sm ${message.error ? "text-danger-700" : "text-ink-2"}`}>{message.text}</p>}
    </article>)}
  </section>;
}
