"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { categories, clubs, membershipTypes, type Club } from "@/lib/clubs";
import { majorTaxonomy } from "@/lib/taxonomy";
import { loadMyApplicationStatuses, loadMySavedClubs, loadPublicClubDirectory, removeSavedClubForCurrentUser, saveClubForCurrentUser, saveClubNoteForCurrentUser } from "@/lib/quad-queries";

const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDeadline(value: string) {
  const date = new Date(value);
  return `Due ${date.toLocaleDateString("en-US", { month: "short", day: "numeric" })} · ${date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}

function applicationStatusLabel(club: Club) {
  if (club.membershipType === "open") return "Open membership";
  const status = club.applicationStatus;
  if (status === "open") return "Open now";
  if (status === "opening_soon" && club.applicationOpensAt) return `Opens ${new Date(club.applicationOpensAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
  if (status === "opening_soon") return "Opening soon";
  if (status === "rolling") return "Rolling";
  if (status === "closed") return "Closed";
  return "Application info not published";
}

export default function Home() {
  const [category, setCategory] = useState("All clubs");
  const [memberType, setMemberType] = useState("All membership types");
  const [majorFilter, setMajorFilter] = useState("All majors");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("Deadline soonest");
  const [statusFilter, setStatusFilter] = useState("All application statuses");
  const [timeFilter, setTimeFilter] = useState("Any time commitment");
  const [firstYearFilter, setFirstYearFilter] = useState("All students");
  const [experienceFilter, setExperienceFilter] = useState("Any experience level");
  const [tracked, setTracked] = useState<string[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [applicationStatuses, setApplicationStatuses] = useState<Record<string, string>>({});
  const [listLoaded, setListLoaded] = useState(false);
  const [calendarView, setCalendarView] = useState<"list" | "month">("list");
  const [calendarMonth, setCalendarMonth] = useState<Date | null>(null);
  const [syncMessage, setSyncMessage] = useState("");
  const [directoryClubs, setDirectoryClubs] = useState<Club[]>(clubs);
  const [accountEmail, setAccountEmail] = useState("");
  const [now, setNow] = useState(0);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const today = new Date();
      setCalendarMonth(new Date(today.getFullYear(), today.getMonth(), 1));
      setNow(today.getTime());
      try {
        const saved = window.localStorage.getItem("quad:saved-clubs");
        if (saved) {
          const parsed: unknown = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.every((id) => typeof id === "string")) setTracked(parsed);
        }
        const savedNotes = window.localStorage.getItem("quad:club-notes");
        if (savedNotes) {
          const parsedNotes: unknown = JSON.parse(savedNotes);
          if (parsedNotes && typeof parsedNotes === "object" && !Array.isArray(parsedNotes)) setNotes(parsedNotes as Record<string, string>);
        }
        const savedStatuses = window.localStorage.getItem("quad:application-statuses");
        if (savedStatuses) {
          const parsedStatuses: unknown = JSON.parse(savedStatuses);
          if (parsedStatuses && typeof parsedStatuses === "object" && !Array.isArray(parsedStatuses)) setApplicationStatuses(parsedStatuses as Record<string, string>);
        }
      } catch { /* Keep the page usable if browser storage is unavailable or malformed. */ }
      setListLoaded(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    let active = true;
    createSupabaseBrowserClient()?.auth.getUser().then(({ data }) => { if (active) setAccountEmail(data.user?.email ?? ""); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    loadPublicClubDirectory().then((rows) => {
      if (active && rows?.length) setDirectoryClubs(rows);
    }).catch(() => {
      if (active) setSyncMessage("The live club directory is unavailable. Showing the imported club list for now.");
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!listLoaded) return;
    let active = true;
    loadMySavedClubs().then((saved) => {
      if (!active || saved === null) return;
      setTracked(saved.map((item) => item.club_id));
      setNotes(Object.fromEntries(saved.map((item) => [item.club_id, item.note ?? ""])));
      setSyncMessage("Your saved clubs and notes are synced to your Quad account.");
    }).catch(() => {
      if (active) setSyncMessage("Could not sync your saved clubs. They are still saved in this browser.");
    });
    return () => { active = false; };
  }, [listLoaded]);

  useEffect(() => {
    if (!listLoaded) return;
    loadMyApplicationStatuses().then((statuses) => { if (statuses) setApplicationStatuses(statuses); }).catch(() => {});
  }, [listLoaded]);

  useEffect(() => {
    if (listLoaded) window.localStorage.setItem("quad:saved-clubs", JSON.stringify(tracked));
  }, [tracked, listLoaded]);

  useEffect(() => {
    if (listLoaded) window.localStorage.setItem("quad:club-notes", JSON.stringify(notes));
  }, [notes, listLoaded]);

  useEffect(() => {
    if (listLoaded) window.localStorage.setItem("quad:application-statuses", JSON.stringify(applicationStatuses));
  }, [applicationStatuses, listLoaded]);

  const filteredClubs = useMemo(() => {
    const query = search.trim().toLowerCase();

    const results = directoryClubs.filter((club) => {
      const matchesCategory = category === "All clubs" || club.groups.includes(category);
      const majorMapping = majorTaxonomy.find((item) => item.name === majorFilter);
      const matchesMajor = majorFilter === "All majors" || club.majors.includes(majorFilter) || Boolean(majorMapping?.categories.some((item) => club.groups.includes(item)));
      const matchesMemberType = memberType === "All membership types" || club.membershipType === (memberType === "Application" ? "application" : "open");
      const statusValue = statusFilter === "Open now" ? "open" : statusFilter === "Opening soon" ? "opening_soon" : statusFilter === "Rolling" ? "rolling" : statusFilter === "Closed" ? "closed" : null;
      const matchesStatus = !statusValue || club.applicationStatus === statusValue || (statusValue === "open" && club.membershipType === "open");
      const matchesTime = timeFilter === "Any time commitment" || (club.commitment !== null && (timeFilter === "1–3 hrs/week" ? club.commitment <= 3 : timeFilter === "4–6 hrs/week" ? club.commitment >= 4 && club.commitment <= 6 : club.commitment >= 7));
      const matchesFirstYear = firstYearFilter !== "First-year friendly" || club.firstYearFriendly === true;
      const matchesExperience = experienceFilter !== "No experience required" || club.experienceRequired === false;
      const matchesSearch =
        !query ||
        `${club.name} ${club.groups.join(" ")} ${club.categoryTags.join(" ")} ${club.description} ${club.membershipType ?? ""} ${club.applicationType} ${club.applicationStatus ?? ""}`
          .toLowerCase()
          .includes(query);

      return matchesCategory && matchesMajor && matchesMemberType && matchesStatus && matchesTime && matchesFirstYear && matchesExperience && matchesSearch;
    });
    if (sortBy === "Lowest time") return [...results].sort((a, b) => (a.commitment ?? Infinity) - (b.commitment ?? Infinity));
    if (sortBy === "A–Z") return [...results].sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === "Deadline soonest") return [...results].sort((a, b) => (a.applicationDeadline ? new Date(a.applicationDeadline).getTime() : Infinity) - (b.applicationDeadline ? new Date(b.applicationDeadline).getTime() : Infinity));
    return results;
  }, [category, majorFilter, memberType, statusFilter, timeFilter, firstYearFilter, experienceFilter, search, sortBy, directoryClubs]);

  function toggleTracked(id: string) {
    const removing = tracked.includes(id);
    setTracked((current) => removing ? current.filter((clubId) => clubId !== id) : [...current, id]);
    (removing ? removeSavedClubForCurrentUser(id) : saveClubForCurrentUser(id))
      .catch(() => setSyncMessage("Could not sync that change. It is still saved in this browser."));
  }

  const trackedClubs = directoryClubs.filter((club) => tracked.includes(club.id));
  const clubsWithCommitment = trackedClubs.filter((club) => club.commitment !== null);
  const missingCommitments = trackedClubs.length - clubsWithCommitment.length;
  const weeklyHours = clubsWithCommitment.reduce((total, club) => total + (club.commitment ?? 0), 0);
  const quarterHours = weeklyHours * 10;
  const activeFilters = category !== "All clubs" || majorFilter !== "All majors" || memberType !== "All membership types" || statusFilter !== "All application statuses" || timeFilter !== "Any time commitment" || firstYearFilter !== "All students" || experienceFilter !== "Any experience level" || search.trim() !== "";
  const activeFilterLabels = [category !== "All clubs" ? category : "", majorFilter !== "All majors" ? majorFilter : "", memberType !== "All membership types" ? memberType : "", statusFilter !== "All application statuses" ? statusFilter : "", timeFilter !== "Any time commitment" ? timeFilter : "", firstYearFilter !== "All students" ? firstYearFilter : "", experienceFilter !== "Any experience level" ? experienceFilter : "", search.trim() ? `Search: ${search.trim()}` : ""].filter(Boolean);
  const closingSoon = now ? directoryClubs.filter((club) => club.applicationDeadline && new Date(club.applicationDeadline).getTime() >= now && new Date(club.applicationDeadline).getTime() <= now + 7 * 24 * 60 * 60 * 1000).sort((a, b) => new Date(a.applicationDeadline!).getTime() - new Date(b.applicationDeadline!).getTime()).slice(0, 4) : [];
  const relatedClubs = directoryClubs.filter((club) => !tracked.includes(club.id) && trackedClubs.some((saved) =>
    club.groups.some((group) => saved.groups.includes(group)) || club.categoryTags.some((tag) => saved.categoryTags.includes(tag)),
  )).slice(0, 3);
  const calendarEvents = trackedClubs
    .flatMap((club) => [
      ...club.events.map((event) => ({ ...event, club: club.name })),
      ...(club.applicationDeadline ? [{
        date: dateKey(new Date(club.applicationDeadline)),
        time: `${String(new Date(club.applicationDeadline).getHours()).padStart(2, "0")}:${String(new Date(club.applicationDeadline).getMinutes()).padStart(2, "0")}`,
        title: "Application deadline",
        club: club.name,
      }] : []),
    ])
    .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
  const monthDays = useMemo(() => {
    if (!calendarMonth) return [];
    const first = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
    const mondayOffset = (first.getDay() + 6) % 7;
    const gridStart = new Date(first);
    gridStart.setDate(first.getDate() - mondayOffset);
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(gridStart);
      date.setDate(gridStart.getDate() + index);
      return { date, key: dateKey(date), inMonth: date.getMonth() === calendarMonth.getMonth() };
    });
  }, [calendarMonth]);

  function downloadCalendar() {
    const escapeIcs = (value: string) => value.replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/;/g, "\\;").replace(/\n/g, "\\n");
    const entries = calendarEvents.map((event, index) => {
      const start = `${event.date.replaceAll("-", "")}T${event.time.replace(":", "")}00`;
      const endDate = new Date(`${event.date}T${event.time}:00`);
      endDate.setMinutes(endDate.getMinutes() + 30);
      const end = `${endDate.getFullYear()}${String(endDate.getMonth() + 1).padStart(2, "0")}${String(endDate.getDate()).padStart(2, "0")}T${String(endDate.getHours()).padStart(2, "0")}${String(endDate.getMinutes()).padStart(2, "0")}00`;
      const deadlineAlarms = event.title === "Application deadline" ? [
        "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Application deadline in 3 days", "TRIGGER:-P3D", "END:VALARM",
        "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Application deadline tomorrow", "TRIGGER:-P1D", "END:VALARM",
      ] : [];
      return [
        "BEGIN:VEVENT",
        `UID:${event.date}-${event.time}-${index}@quad.local`,
        `DTSTART:${start}`,
        `DTEND:${end}`,
        `SUMMARY:${escapeIcs(event.title)} · ${escapeIcs(event.club)}`,
        ...deadlineAlarms,
        "END:VEVENT",
      ].join("\r\n");
    });
    const content = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Quad//Club Calendar//EN", ...entries, "END:VCALENDAR"].join("\r\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/calendar;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "quad-club-calendar.ics";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <main className="site-shell">
      <header className="topbar">
        <Link href="/" className="wordmark" aria-label="Quad home">quad</Link>
        <nav className="main-nav" aria-label="Main navigation">
          <Link href="/explore">Explore</Link>
          <Link href="/calendar">Calendar</Link>
          <Link href="/saved">My list <span className={`nav-count${trackedClubs.length ? " has-items" : ""}`}>{trackedClubs.length}</span></Link>
        </nav>
        <div className="topbar-actions"><span className="ucla-wordmark">UCLA</span>{accountEmail ? <Link href="/profile" className="profile-link">Profile <span aria-hidden="true">↗</span></Link> : <Link href="/login" className="profile-link">Sign in <span aria-hidden="true">↗</span></Link>}</div>
      </header>

      <section className="explore-section" id="explore">
        <div className="section-heading">
          <div>
            <p className="eyebrow">UCLA / CLUB DIRECTORY</p>
            <h2>Explore clubs</h2>
          </div>
        </div>

        <div className="explore-layout">
          <aside className="filters" aria-label="Club filters">
            <label className="search-label" htmlFor="club-search">Search</label>
            <input
              id="club-search"
              className="search-input"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Club, focus, or category"
            />

            <label htmlFor="category-tag-filter">Organization category</label>
            <select id="category-tag-filter" value={category} onChange={(event) => setCategory(event.target.value)}>
              {categories.map((item) => <option key={item}>{item}</option>)}
            </select>

            <label htmlFor="major-filter">Major</label>
            <select id="major-filter" value={majorFilter} onChange={(event) => setMajorFilter(event.target.value)}>
              <option>All majors</option>{majorTaxonomy.map((item) => <option key={item.name}>{item.name}</option>)}
            </select>

            <label htmlFor="member-type-filter">Membership type</label>
            <select id="member-type-filter" value={memberType} onChange={(event) => setMemberType(event.target.value)}>
              {["All membership types", ...membershipTypes].map((item) => <option key={item}>{item}</option>)}
            </select>
            <label htmlFor="status-filter">Application status</label>
            <select id="status-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              {["All application statuses", "Open now", "Opening soon", "Rolling", "Closed"].map((item) => <option key={item}>{item}</option>)}
            </select>
            <label htmlFor="time-filter">Time commitment</label>
            <select id="time-filter" value={timeFilter} onChange={(event) => setTimeFilter(event.target.value)}>
              {["Any time commitment", "1–3 hrs/week", "4–6 hrs/week", "7+ hrs/week"].map((item) => <option key={item}>{item}</option>)}
            </select>
            <label htmlFor="first-year-filter">First-year friendly</label>
            <select id="first-year-filter" value={firstYearFilter} onChange={(event) => setFirstYearFilter(event.target.value)}>
              {["All students", "First-year friendly"].map((item) => <option key={item}>{item}</option>)}
            </select>
            <label htmlFor="experience-filter">Experience</label>
            <select id="experience-filter" value={experienceFilter} onChange={(event) => setExperienceFilter(event.target.value)}>
              {["Any experience level", "No experience required"].map((item) => <option key={item}>{item}</option>)}
            </select>
            <p className="filter-help">Filter by category, membership, and application status. {!directoryClubs.some((club) => club.membershipType) && "Some club details are still being collected."}</p>
          </aside>

          <div className="results">
            {closingSoon.length > 0 && <section className="closing-soon" aria-label="Application deadlines in the next week"><p className="eyebrow">NEXT 7 DAYS</p><h3>Closing soon</h3>{closingSoon.map((club) => <div className="closing-soon-row" key={club.id}><Link href={`/clubs/${club.id}`}>{club.name}</Link><span>{formatDeadline(club.applicationDeadline!)}</span><button type="button" className={tracked.includes(club.id) ? "is-tracked" : ""} onClick={() => toggleTracked(club.id)}>{tracked.includes(club.id) ? "Added ✓" : "Add to list +"}</button></div>)}</section>}
            <div className="results-meta" aria-live="polite">
              <span>{filteredClubs.length} {filteredClubs.length === 1 ? "club" : "clubs"}</span>
              <label className="sort-control" htmlFor="club-sort">Sort
                <select id="club-sort" value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                  {["Deadline soonest", ...(directoryClubs.some((club) => club.commitment !== null) ? ["Lowest time"] : []), "A–Z"].map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
            </div>
            {activeFilters && <div className="active-filters" aria-label="Active filters">{activeFilterLabels.map((label) => <span className="filter-chip" key={label}>{label}</span>)}<button className="reset-filters" type="button" onClick={() => { setCategory("All clubs"); setMajorFilter("All majors"); setMemberType("All membership types"); setStatusFilter("All application statuses"); setTimeFilter("Any time commitment"); setFirstYearFilter("All students"); setExperienceFilter("Any experience level"); setSearch(""); }}>Clear filters</button></div>}

            {filteredClubs.length > 0 ? (
              <div className="club-grid">
                {filteredClubs.map((club) => (
                  <article className="club-card" key={club.id}>
                    <Link href={`/clubs/${club.id}`} className="club-card-link" aria-label={`View ${club.name} information`}>
                      {club.logoUrl && <Image className="club-logo" src={club.logoUrl} alt={`${club.name} logo`} width={48} height={48} unoptimized />}
                      <span className="club-card-category">{club.groups.join(" · ")}</span>
                      <h3>{club.name}</h3>
                      {club.description && <p className="club-card-description">{club.description}</p>}
                      <div className="club-application-signals">
                        <span className={`application-pill${club.membershipType === "open" ? " status-open" : club.applicationStatus ? ` status-${club.applicationStatus}` : " status-unknown"}`}>{applicationStatusLabel(club)}</span>
                        {club.applicationDeadline && <span className="club-deadline">{formatDeadline(club.applicationDeadline)}</span>}
                        {club.applicationType && <span className="application-type">{club.applicationType}</span>}
                      </div>
                      <div className="club-card-facts">
                        {club.categoryTags.length > 0 && <span>{club.categoryTags.join(" · ")}</span>}
                        {club.membershipType && <span>{club.membershipType === "application" ? "Application" : "Open membership"}</span>}
                        {club.commitment !== null && <span>{club.commitment} hrs / week · {club.commitment * 10} hrs / quarter</span>}
                        {club.firstYearFriendly === true && <span>First-year friendly</span>}
                        {club.experienceRequired === false && <span>No experience required</span>}
                        {club.lastVerifiedAt && <span>Verified {new Date(`${club.lastVerifiedAt}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>}
                      </div>
                      <span className="club-card-open">Details <span aria-hidden="true">→</span></span>
                    </Link>
                    {club.website && <a className="club-card-website" href={club.website} target="_blank" rel="noreferrer">Club website ↗</a>}
                    <button
                      type="button"
                      className={`track-button${tracked.includes(club.id) ? " is-tracked" : ""}`}
                      onClick={() => toggleTracked(club.id)}
                    >
                      {tracked.includes(club.id) ? "Added ✓" : "Add to list +"}
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <p className="empty-state">No clubs match those filters. Try changing a filter or search term.</p>
            )}
          </div>
        </div>
      </section>

      <section className="lower-sections">
        <section id="calendar" className="calendar-section">
          <div className="calendar-heading">
            <div>
              <p className="eyebrow">DATES FOR CLUBS YOU TRACK</p>
              <h2>Calendar</h2>
            </div>
            <div className="calendar-actions">
              <div className="view-switch" aria-label="Calendar view">
                <button type="button" aria-pressed={calendarView === "list"} className={calendarView === "list" ? "selected" : ""} onClick={() => setCalendarView("list")}>Up next</button>
                <button type="button" aria-pressed={calendarView === "month"} className={calendarView === "month" ? "selected" : ""} onClick={() => setCalendarView("month")}>Month</button>
              </div>
              <button type="button" className={`export-button${calendarEvents.length ? " is-ready" : ""}`} onClick={downloadCalendar} disabled={!calendarEvents.length} title={!calendarEvents.length ? "Export will be available when saved clubs have event dates." : "Download saved-club dates for Apple Calendar or Google Calendar."}>Export .ics</button>
            </div>
          </div>
          <p className="calendar-help">{trackedClubs.length ? "Dates will appear here when clubs provide them. Export .ics becomes available once dates are listed." : "Save clubs to see their info sessions and application deadlines here."}</p>
          {calendarView === "list" ? (
            calendarEvents.length ? (
              <div className="event-list">
                {calendarEvents.map((event, index) => (
                  <article className="event-row" key={`${event.club}-${event.title}-${index}`}>
                    <span className="event-day">{new Date(`${event.date}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }).toUpperCase()}</span>
                    <span className="event-time">{new Date(`${event.date}T${event.time}:00`).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span>
                    <div><strong>{event.title}</strong><span>{event.club}</span></div>
                    <span className="event-arrow">↗</span>
                  </article>
                ))}
              </div>
            ) : <p className="empty-list">No dates have been added for your saved clubs yet. Their club pages may include current application details.</p>
          ) : (
            <div className="month-view">
              <div className="month-toolbar">
                <button type="button" aria-label="Previous month" onClick={() => setCalendarMonth((month) => month ? new Date(month.getFullYear(), month.getMonth() - 1, 1) : month)}>←</button>
                <strong>{calendarMonth?.toLocaleDateString("en-US", { month: "long", year: "numeric" }) || "Loading calendar…"}</strong>
                <button type="button" aria-label="Next month" onClick={() => setCalendarMonth((month) => month ? new Date(month.getFullYear(), month.getMonth() + 1, 1) : month)}>→</button>
              </div>
              {!calendarEvents.length && <p className="empty-list">This month is clear. Dates will show here when clubs provide them.</p>}
              <div className="month-grid">
                {weekdayLabels.map((label) => <div className="month-weekday" key={label}>{label}</div>)}
                {monthDays.map((day) => (
                  <div className={`month-day${day.inMonth ? "" : " outside-month"}`} key={day.key}>
                    <span className="month-date">{day.date.getDate()}</span>
                  <div className="month-day-events">
                    {calendarEvents.filter((event) => event.date === day.key).map((event, index) => (
                      <article className="month-event" key={`${event.club}-${event.title}-${index}`} title={`${event.title} — ${event.club}`}>
                        <strong>{event.title}</strong><small>{event.club}</small>
                      </article>
                    ))}
                  </div>
                </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section id="applications" className="applications-section">
          <p className="eyebrow">SAVED CLUBS</p>
          <h2>My list</h2>
          <p className="list-storage-note">{syncMessage || "Your clubs and notes save in this browser."}</p>
          <p className="saved-count" aria-live="polite">{trackedClubs.length} {trackedClubs.length === 1 ? "club" : "clubs"} saved</p>
          {trackedClubs.length > 0 && <div className="load-summary">{clubsWithCommitment.length > 0 ? <><strong>{missingCommitments ? `At least ${weeklyHours} hrs / week` : `${weeklyHours} hrs / week`}</strong><span>{missingCommitments ? `${missingCommitments} saved ${missingCommitments === 1 ? "club does" : "clubs do"} not list weekly hours.` : `About ${quarterHours} hours over a 10-week quarter`}</span>{weeklyHours >= 11 && <p>You have at least {weeklyHours} hours per week across saved clubs. Check that the schedule works for you.</p>}</> : <><strong>Time commitment not listed</strong><span>The club files don’t include weekly hours yet.</span></>}</div>}
          {trackedClubs.length ? (
            <ul className="tracked-list">
              {trackedClubs.map((club) => (
                <li key={club.id}>
                  <div className="saved-club-content">
                    <div className="saved-club-heading"><div><Link href={`/clubs/${club.id}`}>{club.name}</Link><span className="saved-status">{(applicationStatuses[club.id] || "saved").replaceAll("_", " ")}</span></div><button type="button" onClick={() => toggleTracked(club.id)}>Remove</button></div>
                    <div className="saved-club-actions"><Link href={`/applications/${club.id}`}>Open application →</Link>{club.applicationDeadline && <span>{formatDeadline(club.applicationDeadline)}</span>}</div>
                    <label className="note-label" htmlFor={`club-note-${club.id}`}>My note</label>
                    <textarea id={`club-note-${club.id}`} value={notes[club.id] || ""} onChange={(event) => setNotes((current) => ({ ...current, [club.id]: event.target.value }))} onBlur={(event) => saveClubNoteForCurrentUser(club.id, event.target.value).catch(() => setSyncMessage("Could not sync your note. It is still saved in this browser."))} placeholder="Add a reminder or a question for this club" rows={2} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-list">Add clubs from the directory to keep them together here.</p>
          )}
          {relatedClubs.length > 0 && <section className="related-section" aria-label="Related clubs"><h3>Related clubs</h3><p>Based on clubs in your list.</p>{relatedClubs.map((club) => <div className="related-row" key={club.id}><Link href={`/clubs/${club.id}`}>{club.name}</Link><button type="button" onClick={() => toggleTracked(club.id)}>Add +</button></div>)}</section>}
        </section>
      </section>

      <footer className="footer"><span>QUAD</span><span>UCLA · CLUB DIRECTORY</span></footer>
    </main>
  );
}
