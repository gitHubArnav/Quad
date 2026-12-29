// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ClubMetadataRail, ClubProfileHeader } from "@/components/quad/ClubProfile";
import { RecruitmentStatusBadge } from "@/components/quad/ClubBits";
import { Timeline } from "@/components/quad/Timeline";
import type { Club } from "@/lib/types";

vi.mock("@/components/ui/useNow", () => ({ useNow: () => new Date("2027-01-10T20:00:00Z") }));
vi.mock("next/link", () => ({ default: ({ href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => React.createElement("a", { href, ...props }) }));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const club = {
  id: "club-1", slug: "sample-club", name: "A Very Long Club Name for Responsive Profile Layout", category: "Consulting", tags: [], majors: [],
  memberType: "undergraduate", commitmentMin: null, commitmentMax: null, meetingDays: [], shortDescription: "A practical student organization with an unusually long introductory description.",
  logoUrl: null, saveCount: 0, cycles: [], nextEventAt: null, soleId: null, soleVerified: false, advisor: null, contactEmail: null,
  about: null, activities: [], memberRoles: [], focusAreas: [], pastProjects: [], websiteUrl: null, instagramUrl: null, linkedinUrl: null,
  applyUrl: null, meetingTime: null, meetingFormat: null, meetingLocation: null, soleCategory1: null, soleCategory2: null, sourceList: null,
  updatedAt: "2027-01-01T00:00:00Z",
} satisfies Club;

function mount(element: React.ReactNode) {
  const container = document.createElement("div");
  document.body.append(container);
  const root: Root = createRoot(container);
  act(() => root.render(element));
  return { container, unmount: () => act(() => root.unmount()) };
}

beforeEach(() => document.body.replaceChildren());

describe("club profile responsive and empty states", () => {
  it("collapses unscheduled milestones into a muted TBD disclosure when every date is missing", () => {
    const view = mount(React.createElement(Timeline, { stages: [
      { key: "info", label: "Info session", date: null },
      { key: "coffee", label: "Coffee chats", date: null },
      { key: "interview", label: "Interviews", date: null },
    ] }));
    const details = view.container.querySelector("details")!;
    expect(details.open).toBe(false);
    expect(details.querySelector("summary")?.textContent).toContain("3 dates TBD");
    expect(details.textContent).toContain("Info session");
    expect(details.textContent).not.toContain("Date TBA");
    view.unmount();
  });

  it("keeps confirmed dates on the rail and unscheduled milestones in the disclosure", () => {
    const view = mount(React.createElement(Timeline, { stages: [
      { key: "open", label: "Applications open", date: "2027-01-03T08:00:00Z" },
      { key: "info", label: "Info session", date: null },
      { key: "deadline", label: "Application deadline", date: "2027-01-16T07:59:00Z" },
    ] }));
    const rail = view.container.querySelector('[aria-label="Recruitment timeline"]')!;
    expect(rail.textContent).toContain("Applications open");
    expect(rail.textContent).toContain("Application deadline");
    expect(rail.textContent).not.toContain("Info session");
    expect(view.container.querySelector("details")?.textContent).toContain("Info session");
    view.unmount();
  });

  it("wraps a long club name within a two-line heading and omits an empty summary placeholder", () => {
    const view = mount(React.createElement(ClubProfileHeader, { club: { ...club, about: "About information." }, actions: null, mobileStatus: null }));
    const heading = view.container.querySelector("h1")!;
    expect(heading.className).toContain("line-clamp-2");
    expect(heading.className).toContain("max-w-[18ch]");
    expect(view.container.textContent).not.toContain("Details not listed yet");
    expect(view.container.querySelector("button")?.textContent).toBe("Read more");
    view.unmount();
  });

  it("omits the contact row when a club has no email address", () => {
    const view = mount(React.createElement(ClubMetadataRail, { club, recruitmentModel: "Apply on Quad", completeness: 40 }));
    expect(view.container.textContent).not.toContain("Contact");
    expect(view.container.querySelector('[aria-label="Club facts"]')).toBeTruthy();
    view.unmount();
  });

  it("shows distinct open and upcoming application states", () => {
    const cycle = { id: "winter-2027", term: "winter", year: 2027, opensAt: "2027-01-01T00:00:00Z", deadlineAt: "2027-01-16T07:59:00Z", decisionsAt: null } as const;
    const open = mount(React.createElement(RecruitmentStatusBadge, { cycles: [cycle] }));
    expect(open.container.textContent).toContain("Open now");
    open.unmount();
    const upcoming = mount(React.createElement(RecruitmentStatusBadge, { cycles: [{ ...cycle, opensAt: "2027-02-01T18:00:00Z", deadlineAt: "2027-02-10T00:00:00Z" }] }));
    expect(upcoming.container.textContent).toContain("Opens Feb 1");
    upcoming.unmount();
  });
});
