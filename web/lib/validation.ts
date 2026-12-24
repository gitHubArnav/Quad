import { z } from "zod";
import { GOALS, hasRequiredInterests, supportedInterests } from "@/lib/taxonomy";

export const uuid = z.uuid();
// The connected UCLA directory uses text slugs/IDs for clubs; user-owned rows
// store those IDs as text too. Tracker entry IDs themselves remain UUIDs.
const clubRef = z.string().trim().min(1).max(120).regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, "Invalid club.");
const isoDate = z.iso.datetime({ offset: true });
const httpsUrl = z
  .url()
  .refine((u) => u.startsWith("https://"), "Use an https:// link.");
const optionalHttpsUrl = z.union([httpsUrl, z.literal("")]).optional().transform((v) => v || null);

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address.");

export const otpSchema = z.object({ email: emailSchema, token: z.string().regex(/^\d{8}$/, "That code didn't work. Check it or resend.") });

export const clubIdSchema = z.object({ clubId: clubRef });

export const trackSchema = z.object({ clubId: clubRef });

export const trackerStatusSchema = z.enum(["interested", "applied", "coffee_chat", "interview", "result", "attended", "member"]);
export const outcomeSchema = z.enum(["accepted", "waitlisted", "rejected", "withdrawn"]);

export const setStatusSchema = z
  .object({ entryId: uuid, status: trackerStatusSchema, outcome: outcomeSchema.nullable().optional() })
  .refine((v) => (v.status === "result") === Boolean(v.outcome), "Pick a result.");

export const reorderSchema = z.object({ entryId: uuid, position: z.number().finite() });
export const keyDateSchema = z.object({
  entryId: uuid,
  field: z.enum(["coffee_chat_at", "interview_at"]),
  value: isoDate.nullable(),
});

export const reminderSchema = z.object({
  entryId: uuid.nullable().optional(),
  personalEventId: uuid.nullable().optional(),
  text: z.string().trim().min(1, "Add a note for the reminder.").max(200),
  remindAt: isoDate,
  relativeTo: z.literal("deadline").nullable().optional(),
  offsetMinutes: z.number().int().nullable().optional(),
});
export const reminderUpdateSchema = z.object({ id: uuid, text: z.string().trim().min(1).max(200).optional(), remindAt: isoDate.optional() });

export const personalEventTypes = ["personal", "coffee_chat", "interview", "info_session", "general_meeting", "recruitment_event", "deadline"] as const;
export const personalEventSchema = z
  .object({
    id: uuid.optional(),
    title: z.string().trim().min(1, "Add a title.").max(200),
    type: z.enum(personalEventTypes),
    clubId: uuid.nullable().optional(),
    startsAt: isoDate,
    endsAt: isoDate.nullable().optional(),
    allDay: z.boolean(),
    location: z.string().trim().max(300).nullable().optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
    reminderMinutes: z.number().int().min(0).max(10080).nullable().optional(),
  })
  .refine((v) => !v.endsAt || v.allDay || new Date(v.endsAt) > new Date(v.startsAt), {
    message: "End time must be after the start.",
    path: ["endsAt"],
  });

export const profileSectionSchema = z.object({
  displayName: z.string().trim().min(1).max(60).optional(),
  year: z.enum(["first", "second", "third", "fourth_plus", "transfer", "graduate"]).optional(),
  majors: z.array(z.string().max(120)).max(2).optional(),
  minors: z.array(z.string().max(120)).max(2).optional(),
  undeclared: z.boolean().optional(),
  interests: z.array(z.string().max(40)).max(8, "Pick up to 8.")
    .refine((items) => supportedInterests(items).length === items.length && hasRequiredInterests(items), {
      message: "Pick at least one Career interest.",
    }).optional(),
  goals: z.array(z.string().max(40)).min(1).max(GOALS.length).refine((items) => items.every((goal) => GOALS.some((option) => option.key === goal)), "Choose from the listed club goals.").optional(),
  hoursBucket: z.enum(["lt3", "3to5", "6to10", "10plus"]).optional(),
  availableDays: z.array(z.number().int().min(1).max(7)).max(7).optional(),
  autoAddTrackedEvents: z.boolean().optional(),
  googleIncludeReminders: z.boolean().optional(),
  emailReminders: z.boolean().optional(),
  dailyDigest: z.boolean().optional(),
});

export const onboardingStepSchema = z.object({ step: z.number().int().min(1).max(5), values: profileSectionSchema, complete: z.boolean().optional() });

export const suggestionFields = ["Recruitment dates", "Essay prompts", "Meeting time", "Description", "Links", "Other"] as const;
export const suggestionSchema = z.object({
  clubId: uuid,
  field: z.enum(suggestionFields),
  details: z.string().trim().min(1, "Add the details.").max(1000, "Keep it under 1000 characters."),
  sourceUrl: z.union([z.url("Enter a valid link."), z.literal("")]).optional().transform((v) => v || null),
});

export const feedbackSchema = z.object({
  type: z.enum(["bug", "idea", "question"]),
  message: z.string().trim().min(1, "Add a message.").max(2000),
  page: z.string().max(300).optional(),
});

// Admin
export const adminIdentitySchema = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(1, "Add a name.").max(200),
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes."),
  category: z.string().trim().min(1),
  tags: z.array(z.string()).max(30),
  memberType: z.enum(["undergraduate", "graduate", "both"]),
  soleId: z.number().int().positive().nullable(),
  contactEmail: z.union([z.email(), z.literal("")]).transform((v) => v || null),
  advisor: z.string().trim().max(200).nullable(),
  soleVerified: z.boolean(),
});
export const adminProfileSchema = z.object({
  id: uuid,
  shortDescription: z.string().trim().max(160, "Keep it under 160 characters.").nullable(),
  about: z.string().trim().max(8000).nullable(),
  activities: z.array(z.string().trim().min(1).max(200)).max(20),
  memberRoles: z.array(z.string().trim().min(1).max(120)).max(20),
  focusAreas: z.array(z.string().trim().min(1).max(120)).max(20),
  pastProjects: z.array(z.object({ title: z.string().trim().min(1).max(120), description: z.string().trim().max(500) })).max(20),
});
export const adminPostSchema = z.object({
  id: uuid.optional(),
  clubId: clubRef,
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(4000),
  imageUrl: optionalHttpsUrl,
  linkUrl: optionalHttpsUrl,
  isPublished: z.boolean(),
});
export const adminMembershipSchema = z
  .object({
    id: uuid,
    commitmentMin: z.number().int().min(0).max(40).nullable(),
    commitmentMax: z.number().int().min(0).max(40).nullable(),
    meetingDays: z.array(z.number().int().min(1).max(7)),
    meetingTime: z.string().trim().regex(/^\d{2}:\d{2}(-\d{2}:\d{2})?$/, "Use 19:00-20:00.").nullable().or(z.literal("").transform(() => null)),
    meetingFormat: z.enum(["in_person", "hybrid", "online"]).nullable(),
    meetingLocation: z.string().trim().max(300).nullable(),
    majors: z.array(z.string()).max(40),
  })
  .refine((v) => v.commitmentMin === null || v.commitmentMax === null || v.commitmentMax >= v.commitmentMin, {
    message: "Max hours must be at least the min.",
    path: ["commitmentMax"],
  });
export const adminLinksSchema = z.object({
  id: uuid,
  websiteUrl: optionalHttpsUrl,
  instagramUrl: optionalHttpsUrl,
  linkedinUrl: optionalHttpsUrl,
  applyUrl: optionalHttpsUrl,
});
export const adminCycleSchema = z.object({
  id: uuid.optional(),
  clubId: uuid,
  term: z.enum(["fall", "winter", "spring", "summer"]),
  year: z.number().int().min(2020).max(2100),
  opensAt: isoDate.nullable(),
  deadlineAt: isoDate.nullable(),
  decisionsAt: isoDate.nullable(),
  applyUrl: optionalHttpsUrl,
  hasInfoSession: z.boolean(),
  hasCoffeeChats: z.boolean(),
  hasInterviews: z.boolean(),
  requirements: z.array(z.enum(["resume", "cover_letter", "essays", "portfolio", "other"])),
  prompts: z.array(z.object({ prompt: z.string().trim().min(1).max(2000), wordLimit: z.number().int().positive().nullable() })).max(20),
});
export const adminEventSchema = z
  .object({
    id: uuid.optional(),
    clubId: uuid,
    cycleId: uuid.nullable(),
    type: z.enum(["info_session", "general_meeting", "coffee_chat", "interview", "deadline", "recruitment_event"]),
    title: z.string().trim().min(1, "Add a title.").max(200),
    startsAt: isoDate,
    endsAt: isoDate.nullable(),
    allDay: z.boolean(),
    location: z.string().trim().max(300).nullable(),
    url: optionalHttpsUrl,
    description: z.string().trim().max(4000).nullable(),
    isPublic: z.boolean(),
  })
  .refine((v) => !v.endsAt || new Date(v.endsAt) > new Date(v.startsAt), { message: "End time must be after the start.", path: ["endsAt"] });

export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Check the form and try again.";
}
