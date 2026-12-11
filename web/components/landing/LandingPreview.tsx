"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { clubs } from "@/lib/clubs";

export function LandingPreview() {
  const [query, setQuery] = useState("");
  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    return clubs.filter((club) => !term || `${club.name} ${club.groups.join(" ")} ${club.categoryTags.join(" ")} ${club.description}`.toLowerCase().includes(term)).slice(0, 5);
  }, [query]);

  return (
    <section className="live-preview" aria-label="Club directory preview">
      <label htmlFor="preview-search">Club preview</label>
      <input id="preview-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try: consulting, quant, robotics" />
      <div className="preview-rows" aria-live="polite">
        {rows.map((club) => <Link href={`/clubs/${club.id}`} className="preview-row" key={club.id}><span><strong>{club.name}</strong><small>{club.groups.join(" · ")}</small></span><span aria-hidden="true">↗</span></Link>)}
        {!rows.length && <p className="preview-empty">No clubs match that search.</p>}
      </div>
      <p className="preview-note">Showing clubs from the supplied UCLA organization list.</p>
    </section>
  );
}
