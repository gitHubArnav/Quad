import sourceClubs from "@/data/clubs.json";

export type Club = {
  id: string;
  organizationId: string | null;
  name: string;
  groups: string[];
  categoryTags: string[];
  membershipType: "application" | "open" | null;
  applicationStatus: "open" | "opening_soon" | "rolling" | "closed" | null;
  applicationOpensAt: string | null;
  applicationDeadline: string | null;
  applicationType: string;
  applyUrl: string;
  firstYearFriendly: boolean | null;
  experienceRequired: boolean | null;
  lastVerifiedAt: string | null;
  description: string;
  logoUrl: string;
  website: string;
  majors: string[];
  commitment: number | null;
  selectivity: string | null;
  recruitingWindow: string;
  application: string;
  events: { date: string; time: string; title: string }[];
};

// Source records supplied by the user: UCLA organizations in Finance & Business and STEM.
// Missing values are kept empty; no dates or club details are invented.
export const clubs = sourceClubs.map((club) => ({
  ...club,
  applicationStatus: null,
  applicationOpensAt: null,
  applicationDeadline: null,
  applicationType: "",
  applyUrl: "",
  firstYearFriendly: null,
  experienceRequired: null,
  lastVerifiedAt: null,
})) as Club[];

export const categories = ["All clubs", "Business & Finance", "STEM"];

export const membershipTypes = ["Application", "Open membership"] as const;
