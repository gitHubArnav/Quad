"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays, ClipboardList, Compass, KanbanSquare, Pause, Play, ChevronLeft, ChevronRight } from "lucide-react";
import { ApplicationProgress } from "@/components/applications/ApplicationProgress";

const steps = [
  { id: "tour-explore", number: "02", title: "Explore clubs.", body: "Browse application-based clubs and see their details, recruitment information, and next steps.", side: "left" },
  { id: "tour-tracker", number: "03", title: "Track your applications.", body: "Keep deadlines, interviews, and next steps together as you move through each process.", side: "right" },
  { id: "tour-portal", number: "04", title: "Applicant Portal.", body: "Open and manage club applications in one place.", side: "left" },
  { id: "tour-calendar", number: "05", title: "Calendar.", body: "Keep recruitment dates and events easy to find in one calendar.", side: "right" },
] as const;

const demoScreens = ["Dashboard", "Tracker", "Applicant Portal", "Calendar"] as const;

function DashboardVisual() {
  return <div className="landing-demo-dashboard">
    <div className="landing-demo-greeting"><div><small>YOUR QUAD</small><b>Your dashboard</b><span>Applications and upcoming dates</span></div><button type="button">Edit interests</button></div>
    <div className="landing-demo-next"><div><b>Next up</b><span>Open calendar →</span></div><p><CalendarDays size={15} /> Info session <strong>AI Entrepreneurship Society</strong><time>Today · 4:00 PM</time></p></div>
    <div className="landing-demo-applications"><div><b>Applications</b><span>3 active</span></div><div className="landing-demo-progress"><i /></div><div className="landing-demo-mini-cards">{[["AE", "AI Entrepreneurship Society", "Draft"], ["AR", "Art.ificial", "Interview"], ["BQ", "Bruin Quant Traders", "Applied"]].map(([initials, name, status]) => <article key={initials}><span>{initials}</span><b>{name}</b><small>{status}</small></article>)}</div></div>
  </div>;
}

function DashboardScreenshot() {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const reducedMotion = useRef(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => { reducedMotion.current = media.matches; if (media.matches) setPlaying(false); };
    update(); media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!playing || reducedMotion.current) return;
    let frame = 0;
    let started = performance.now();
    const duration = 4800;
    const animate = (now: number) => {
      if (document.visibilityState === "hidden") { started = now; frame = requestAnimationFrame(animate); return; }
      const elapsed = now - started;
      setProgress(Math.min(elapsed / duration, 1));
      if (elapsed >= duration) { started = now; setProgress(0); setActive((current) => (current + 1) % demoScreens.length); }
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [active, playing]);
  const goTo = (index: number) => { setActive((index + demoScreens.length) % demoScreens.length); setProgress(0); };
  const VisualComponent = active === 0 ? DashboardVisual : active === 1 ? TrackerVisual : active === 2 ? PortalVisual : CalendarVisual;
  return <div className="landing-laptop-stage" role="region" aria-label="Interactive Quad product demo">
    <div className="landing-laptop-frame">
      <div className="landing-demo-app">
        <aside className="landing-demo-sidebar"><div className="landing-demo-brand"><span className="quad-mark" aria-hidden="true">Q</span><b>quad</b></div><div className="landing-demo-search">⌕ <span>Search clubs</span><kbd>⌘K</kbd></div><nav aria-label="Product demo screens">{[{ label: "Dashboard", screen: 0, Icon: Compass }, { label: "Tracker", screen: 1, Icon: KanbanSquare }, { label: "Applicant Portal", screen: 2, Icon: ClipboardList }, { label: "Calendar", screen: 3, Icon: CalendarDays }].map(({ label, screen, Icon }) => <button type="button" key={label} className={screen === active ? "selected" : ""} onClick={() => goTo(screen)}><Icon size={14} strokeWidth={1.8} />{label}</button>)}</nav></aside>
        <div className="landing-demo-content">
          <div className="landing-demo-topline"><span>QUAD · UCLA</span><span className="landing-demo-avatar">AT</span></div>
          <div className="landing-demo-screen" key={active}><VisualComponent /></div>
          <div className="landing-demo-controls" aria-label="Product demo controls"><div className="landing-demo-dots">{demoScreens.map((label, index) => <button type="button" key={label} aria-label={`Show ${label}`} aria-pressed={active === index} className={active === index ? "active" : ""} onClick={() => goTo(index)}><span /></button>)}</div><div className="landing-demo-control-actions"><span className="landing-demo-current" aria-live="polite">{demoScreens[active]}</span><button type="button" aria-label="Previous screen" onClick={() => goTo(active - 1)}><ChevronLeft size={15} /></button><button type="button" aria-label={playing ? "Pause demo" : "Play demo"} onClick={() => { setPlaying((value) => !value); setProgress(0); }}>
            {playing ? <Pause size={14} /> : <Play size={14} />}
          </button><button type="button" aria-label="Next screen" onClick={() => goTo(active + 1)}><ChevronRight size={15} /></button></div></div>
          <div className="landing-demo-timeline" aria-hidden="true"><span style={{ transform: `scaleX(${progress})` }} /></div>
        </div>
      </div>
    </div>
    <div className="landing-laptop-base"><span /></div>
  </div>;
}

function ExploreVisual() {
  return <div className="landing-explore-visual" aria-label="A sample of clubs shown in Explore">
    <p className="landing-visual-kicker">APPLICATION-BASED CLUBS</p>
    {[["AE", "AI Entrepreneurship Society at UCLA", "Entrepreneurship"], ["AR", "Art.ificial", "Technology"], ["AC", "AWS Cloud Club at UCLA", "Technology"]].map(([initials, name, category]) => <div key={initials}><span>{initials}</span><b>{name}</b><small>{category}</small></div>)}
    <a href="/explore">Browse clubs <span aria-hidden="true">→</span></a>
  </div>;
}

function TrackerVisual() {
  return <div className="landing-tracker-visual" aria-label="Application tracker overview">
    <div className="landing-tracker-heading"><span>TRACKER</span><b>Applications</b></div>
    <div className="landing-tracker-columns">{[["Saved", "Bruin Quant Traders"], ["Applied", "AI Entrepreneurship Society"], ["Interview", "Art.ificial"]].map(([stage, club], i) => <div key={stage}><p><i className={`stage-${i}`} />{stage}</p><article><b>{club}</b><small>{i === 0 ? "Review application" : i === 1 ? "Next step · Follow up" : "Interview"}</small></article></div>)}</div>
  </div>;
}

function PortalVisual() {
  return <div className="landing-portal-visual" aria-label="Preview of Quad’s Applicant Portal">
    <aside><p>APPLICATION MENU</p><span>Overview</span><span>Tracked clubs</span><b>My applications</b></aside>
    <div className="landing-portal-main">
      <header><ClipboardList size={22} strokeWidth={1.6} /><div><h3>Applicant Portal</h3><p>Your applications, together.</p></div></header>
      <div className="landing-portal-summary"><article><small>IN PROGRESS</small><b>2</b><span>Drafts to continue</span></article><article><small>SUBMITTED</small><b>1</b><span>Sent to clubs</span></article></div>
      <section><p className="landing-portal-section-title">MY APPLICATIONS</p><article className="landing-portal-application"><div><small>ENTREPRENEURSHIP</small><b>AI Entrepreneurship Society at UCLA</b><span>Draft · 2 essay prompts</span></div><ApplicationProgress required={3} completed={2} className="landing-portal-progress" /></article></section>
    </div>
  </div>;
}

function CalendarVisual() {
  const events: Record<number, { title: string; club: string; color: string }> = {
    10: { title: "Info session", club: "AI Entrep.", color: "club-a" },
    25: { title: "Application due", club: "Art.ificial", color: "club-b" },
    32: { title: "Coffee chat", club: "Bruin Quant", color: "club-c" },
    34: { title: "Interview", club: "AWS Cloud", color: "club-d" },
  };
  return <div className="landing-calendar-visual" aria-label="Calendar preview with color-coded dates for four club applications">
    <header><CalendarDays size={20} /><b>Calendar</b><span>4 clubs</span></header>
    <div className="landing-calendar-grid">{["M", "T", "W", "T", "F", "S", "S", ...Array.from({ length: 28 }, (_, i) => String(i + 1))].map((day, i) => { const event = events[i]; return <div key={`${day}-${i}`} className={event ? `has-date ${event.color}` : ""}>{day}{event && <><small>{event.title}</small><span className="landing-calendar-club">{event.club}</span></>}</div>; })}</div>
    <div className="landing-calendar-legend" aria-hidden="true"><span className="club-a">AI Entrepreneurship</span><span className="club-b">Art.ificial</span><span className="club-c">Bruin Quant</span><span className="club-d">AWS Cloud</span></div>
  </div>;
}

function Visual({ step }: { step: number }) {
  if (step === 0) return <ExploreVisual />;
  if (step === 1) return <TrackerVisual />;
  if (step === 2) return <PortalVisual />;
  return <CalendarVisual />;
}

export function LandingTour({ mode }: { mode: "hero" | "story" }) {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [navVisible, setNavVisible] = useState(false);
  useEffect(() => {
    if (mode !== "story") return;
    const elements = root.current?.querySelectorAll<HTMLElement>("[data-tour-step]");
    if (!elements?.length) return;
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) {
        setActive(Number((entry.target as HTMLElement).dataset.tourStep));
        setNavVisible(true);
        entry.target.classList.add("is-visible");
      }
    }, { threshold: 0.28 });
    elements.forEach((el) => io.observe(el));
    const hero = document.querySelector(".landing-hero");
    const heroIo = hero ? new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setNavVisible(false); }, { threshold: .05 }) : null;
    if (hero && heroIo) heroIo.observe(hero);
    const close = document.querySelector(".landing-close");
    const endIo = close ? new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setNavVisible(false); }, { threshold: .08 }) : null;
    if (close && endIo) endIo.observe(close);
    return () => { io.disconnect(); heroIo?.disconnect(); endIo?.disconnect(); };
  }, [mode]);

  if (mode === "hero") return <DashboardScreenshot />;
  return <div className="landing-tour" ref={root}>
    <nav className={`landing-progress-nav ${navVisible ? "visible" : ""}`} aria-label="Quad product areas">{steps.map((step, i) => <a href={`#${step.id}`} key={step.id} aria-label={`${step.number} ${step.title}`} aria-current={active === i ? "step" : undefined}><span /><small>{step.title.replace(".", "")}</small></a>)}</nav>
    {steps.map((step, i) => <section id={step.id} data-tour-step={i} key={step.id} className={`landing-story ${step.side === "left" ? "text-left" : "text-right"}`}>
      <div className="landing-story-visual"><Visual step={i} /></div>
      <div className="landing-story-copy"><p className="landing-kicker"><span>{step.number}</span> / THE QUAD EXPERIENCE</p><h2>{step.title}</h2><p>{step.body}</p>{i === 0 && <a href="/explore" className="landing-story-link">Explore clubs <span aria-hidden="true">→</span></a>}{i === 2 && <a href="/applications" className="landing-story-link">Open Applicant Portal <span aria-hidden="true">→</span></a>}</div>
    </section>)}
  </div>;
}
