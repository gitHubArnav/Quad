// Domain types mapped from the database schema (supabase/migrations).
// Regenerate lib/database.types.ts with `npm run db:types` once the Supabase CLI is set up.

export type MemberType = "undergraduate" | "graduate" | "both";
export type MeetingFormat = "in_person" | "hybrid" | "online";
export type Term = "fall" | "winter" | "spring" | "summer";
export type ClubEventType =
  | "info_session"
  | "general_meeting"
  | "coffee_chat"
  | "interview"
  | "deadline"
  | "recruitment_event";
export type PersonalEventType = ClubEventType | "personal";
export type Pipeline = "application" | "open";
export type TrackerStatus = "interested" | "applied" | "coffee_chat" | "interview" | "result" | "attended" | "member";
export type ResultOutcome = "accepted" | "waitlisted" | "rejected" | "withdrawn";

/** Lightweight club record used by Explore, the palette, the landing preview and recommendations. */
export type ClubSummary = {
  id: string;
  slug: string;
  name: string;
  category: string;
  categories?: string[];
  tags: string[];
  majors: string[];
  memberType: MemberType;
  commitmentMin: number | null;
  commitmentMax: number | null;
  meetingDays: number[];
  shortDescription: string | null;
  logoUrl: string | null;
  brandColors?: string[];
  saveCount: number;
  /** Derived per request from cycles (see lib/recruitment.ts). */
  cycles: CycleSummary[];
  /** Club officer override for whether applications are accepting submissions. Null follows cycle dates. */
  applicationsOpenOverride?: boolean | null;
  nextEventAt: string | null;
};

export type CycleSummary = {
  id: string;
  term: Term;
  year: number;
  opensAt: string | null;
  deadlineAt: string | null;
  decisionsAt: string | null;
};

export type Club = Omit<ClubSummary, "cycles" | "nextEventAt"> & {
  soleId: number | null;
  soleVerified: boolean;
  advisor: string | null;
  contactEmail: string | null;
  about: string | null;
  activities: string[];
  memberRoles: string[];
  focusAreas: string[];
  pastProjects: ClubProject[];
  websiteUrl: string | null;
  instagramUrl: string | null;
  linkedinUrl: string | null;
  applyUrl: string | null;
  meetingTime: string | null;
  meetingFormat: MeetingFormat | null;
  meetingLocation: string | null;
  soleCategory1: string | null;
  soleCategory2: string | null;
  sourceList: string | null;
  recruitingWindow?: string | null;
  applicationDetails?: string | null;
  foundedYear?: number | null;
  memberCount?: number | null;
  updatedAt: string;
};

export type ClubProject = { title: string; description: string };
export type ClubPost = { id: string; clubId: string; title: string; body: string; imageUrl: string | null; linkUrl: string | null; publishedAt: string; eventAt?: string | null; expiresAt?: string | null; isFeatured?: boolean; status?: "draft" | "published" };
export type TrackedClubPost = ClubPost & { clubName: string; clubSlug: string; clubLogoUrl?: string | null; clubCategory?: string };

export type RecruitmentCycle = CycleSummary & {
  clubId: string;
  applyUrl: string | null;
  hasInfoSession: boolean;
  hasCoffeeChats: boolean;
  hasInterviews: boolean;
  requirements: string[];
  prompts: EssayPrompt[];
};

export type EssayPrompt = { id: string; position: number; prompt: string; wordLimit: number | null; charLimit: number | null };

export type ClubEvent = {
  id: string;
  clubId: string;
  cycleId: string | null;
  type: ClubEventType;
  title: string;
  startsAt: string;
  endsAt: string | null;
  allDay: boolean;
  location: string | null;
  url: string | null;
  description: string | null;
  isPublic: boolean;
};

export type Profile = {
  id: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  role: "student" | "admin";
  year: string | null;
  majors: string[];
  minors: string[];
  undeclared: boolean;
  interests: string[];
  goals: string[];
  hoursBucket: "lt3" | "3to5" | "6to10" | "10plus" | null;
  availableDays: number[];
  autoAddTrackedEvents: boolean;
  googleIncludeReminders: boolean;
  emailReminders: boolean;
  dailyDigest: boolean;
  preferences: Record<string, unknown>;
  onboardingStep: number;
  onboardingCompletedAt: string | null;
  icsToken: string;
};

export type UserClub = { clubId: string; saved: boolean; savedAt: string | null; dismissed: boolean };

export type TrackerEntry = {
  id: string;
  clubId: string;
  pipeline: Pipeline;
  applicationSubmitted: boolean;
  trackNames?: string[];
  status: TrackerStatus;
  resultOutcome: ResultOutcome | null;
  coffeeChatAt: string | null;
  interviewAt: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
};

export type StatusHistory = {
  id: string;
  entryId: string;
  fromStatus: TrackerStatus | null;
  toStatus: TrackerStatus;
  outcome: ResultOutcome | null;
  changedAt: string;
  source: "student" | "application" | "club";
};

export type Reminder = {
  id: string;
  entryId: string | null;
  personalEventId: string | null;
  text: string;
  remindAt: string;
  relativeTo: "deadline" | null;
  offsetMinutes: number | null;
  done: boolean;
};

export type PersonalEvent = {
  id: string;
  clubId: string | null;
  entryId: string | null;
  type: PersonalEventType;
  title: string;
  startsAt: string;
  endsAt: string | null;
  allDay: boolean;
  location: string | null;
  notes: string | null;
  reminderMinutes: number | null;
};

export type CalendarItemKind = "club_event" | "deadline" | "personal_event" | "reminder";

/** One item on a user's calendar (Part 10.5). */
export type CalendarItem = {
  key: string;
  kind: CalendarItemKind;
  sourceId: string;
  type: ClubEventType | "personal" | "reminder";
  title: string;
  startsAt: string;
  endsAt: string | null;
  allDay: boolean;
  location: string | null;
  url: string | null;
  description: string | null;
  clubId: string | null;
  clubName: string | null;
  clubSlug: string | null;
  /** club events: "auto" (tracked) or "explicit" (calendar_inclusions) */
  inclusion?: "auto" | "explicit";
  /** label for Next up, e.g. "Saved · not tracking" */
  note?: string;
};

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string };
