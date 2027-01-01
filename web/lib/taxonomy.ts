// Interest, tag, major and category taxonomy (spec Appendix B and C, Part 10.4).

export const QUAD_CATEGORIES = [
  "Investing & Markets",
  "Consulting",
  "Venture Capital & Entrepreneurship",
  "Industry-Specific",
  "General Business & Econ",
  "Social Impact & Financial Literacy",
] as const;

export const AFFINITY_TAGS = ["women", "cultural", "religious", "lgbtq", "international", "first_gen"] as const;

export type InterestKey =
  | "finance" | "consulting" | "technology" | "product" | "data" | "pre_med" | "pre_law"
  | "engineering" | "research" | "entrepreneurship" | "design" | "marketing"
  | "cultural" | "religious" | "service" | "lgbtq" | "international" | "first_gen"
  | "sports" | "dance" | "music" | "gaming" | "outdoors" | "food" | "film";

export const INTEREST_GROUPS: { key: string; label: string; items: { key: InterestKey; label: string }[] }[] = [
  {
    key: "career",
    label: "Career",
    items: [
      { key: "finance", label: "Finance" },
      { key: "consulting", label: "Consulting" },
      { key: "technology", label: "Technology" },
      { key: "product", label: "Product" },
      { key: "data", label: "Data" },
      { key: "pre_med", label: "Pre-Med" },
      { key: "pre_law", label: "Pre-Law" },
      { key: "engineering", label: "Engineering" },
      { key: "research", label: "Research" },
      { key: "entrepreneurship", label: "Entrepreneurship" },
      { key: "design", label: "Design" },
      { key: "marketing", label: "Marketing" },
    ],
  },
];

export function hasRequiredInterests(interests: string[]): boolean {
  return interests.length <= 8 && INTEREST_GROUPS[0].items.some((item) => interests.includes(item.key));
}

export function supportedInterests(interests: string[]): string[] {
  const supported = new Set<string>(INTEREST_GROUPS.flatMap((group) => group.items.map((item) => item.key)));
  return [...new Set(interests)].filter((interest) => supported.has(interest));
}

const LEGACY_GOAL_KEYS: Record<string, string> = {
  career: "career_development",
  friends: "making_friends",
  community: "community",
  giving_back: "giving_back",
  hobbies: "exploring_hobbies",
};

export const INTEREST_LABELS: Record<string, string> = Object.fromEntries(
  INTEREST_GROUPS.flatMap((g) => g.items.map((i) => [i.key, i.label])),
);

/** Interest → club category (+3 each). */
export const INTEREST_CATEGORIES: Partial<Record<InterestKey, string[]>> = {
  finance: ["Finance"],
  consulting: ["Consulting"],
  technology: ["Technology"],
  product: ["Technology", "Entrepreneurship"],
  data: ["Technology", "Science & Math"],
  engineering: ["Engineering"],
  research: ["Science & Math"],
  entrepreneurship: ["Entrepreneurship", "Business"],
  marketing: ["Business"],
  design: ["Technology"],
};

/** Tag → interests it matches (+2 each, capped). */
export const TAG_INTERESTS: Record<string, InterestKey[]> = {
  finance: ["finance"],
  quant: ["finance", "data"],
  investing: ["finance"],
  venture: ["entrepreneurship", "finance"],
  real_estate: ["finance"],
  economics: ["finance", "research"],
  consulting: ["consulting"],
  marketing: ["marketing"],
  business: ["entrepreneurship", "marketing"],
  entrepreneurship: ["entrepreneurship", "product"],
  data: ["data"],
  ai: ["technology", "data"],
  software: ["technology", "product"],
  cyber: ["technology"],
  robotics: ["engineering"],
  aerospace: ["engineering"],
  hardware: ["engineering"],
  sustainability: ["engineering", "service"],
  research: ["research"],
  health: ["pre_med"],
  pre_law: ["pre_law"],
  policy: ["pre_law"],
  service: ["service"],
  women: [],
  cultural: ["cultural"],
  international: ["international"],
  faith: ["religious"],
  sports: ["sports"],
  media: ["film"],
  design: ["design"],
  music: ["music"],
};

export const TAG_LABELS: Record<string, string> = {
  finance: "Finance", quant: "Quant", investing: "Investing", venture: "Venture", real_estate: "Real estate",
  economics: "Economics", consulting: "Consulting", marketing: "Marketing", business: "Business",
  entrepreneurship: "Entrepreneurship", data: "Data", ai: "AI", software: "Software", cyber: "Cyber",
  robotics: "Robotics", aerospace: "Aerospace", hardware: "Hardware", sustainability: "Sustainability",
  research: "Research", health: "Health", pre_law: "Pre-Law", policy: "Policy", service: "Service",
  women: "Women", cultural: "Cultural", international: "International", faith: "Faith", sports: "Sports",
  media: "Media", design: "Design", music: "Music", technology: "Technology", engineering: "Engineering",
  science: "Science & Math", lgbtq: "LGBTQ+", first_gen: "First-generation",
};

/** Primary and additional Explore categories derived from club names and onboarding tags. */
export function exploreCategories(name: string, organizationCategories: string[], categoryTags: string[]): string[] {
  const hints = [...organizationCategories, ...categoryTags, name].join(" ").toLowerCase();
  const categories = new Set<string>();
  if (/consult/.test(hints)) categories.add("Consulting");
  if (/finance|invest|quant|trading|asset|equity|hedge|capital/.test(hints)) categories.add("Investing & Markets");
  if (/venture|\bvc\b|entrepreneur|startup/.test(hints)) categories.add("Venture Capital & Entrepreneurship");
  if (/sports|entertainment|media|film|healthcare|medical|biotech/.test(hints)) categories.add("Industry-Specific");
  if (/business|econom|accounting|marketing/.test(hints)) categories.add("General Business & Econ");
  if (/social impact|community service|financial literacy|microfinance|service|nonprofit|sustainab/.test(hints)) categories.add("Social Impact & Financial Literacy");
  if (!categories.size) categories.add("General Business & Econ");
  return QUAD_CATEGORIES.filter((category) => categories.has(category));
}

/** Category → its own tag key (the seed adds this tag to every club). */
export const CATEGORY_TAG: Record<string, string> = {
  Finance: "finance",
  Consulting: "consulting",
  Business: "business",
  Entrepreneurship: "entrepreneurship",
  Technology: "technology",
  Engineering: "engineering",
  "Science & Math": "science",
};

type TagRule = { tag: string; name?: RegExp; sole?: RegExp };

/** Appendix C tag derivation rules. Applied to the club name and SOLE categories. */
export const TAG_RULES: TagRule[] = [
  { tag: "quant", name: /quant|algorithmic|actuarial|trading/i },
  { tag: "investing", name: /invest|capital|fund|asset|equity|hedge/i },
  { tag: "venture", name: /venture|\bvc\b|startup/i },
  { tag: "real_estate", name: /real estate/i },
  { tag: "economics", name: /econom|reserve bank/i },
  { tag: "consulting", name: /consult/i },
  { tag: "marketing", name: /marketing|advertising/i },
  { tag: "business", name: /business/i },
  { tag: "entrepreneurship", name: /entrepreneur|startup/i },
  { tag: "data", name: /data|analytics|machine learning|statistics/i },
  { tag: "ai", name: /\bAI\b|artificial|machine learning/ },
  { tag: "software", name: /software|devx|hack|cloud|\bACM\b|creative labs/i },
  { tag: "cyber", name: /cyber/i },
  { tag: "robotics", name: /robot|racing|formula|baja|supermileage|rocket|design build fly/i },
  { tag: "aerospace", name: /rocket|aerospace|design build fly/i },
  { tag: "hardware", name: /\bIEEE\b|radio|\b3D/i },
  { tag: "sustainability", name: /clean|earth|energy|environmental|illuminate/i, sole: /environmental/i },
  { tag: "research", name: /quantum|astronom|chemical society|mathematics|neuro|crux/i },
  { tag: "health", name: /health|medical|biotech/i, sole: /medical/i },
  { tag: "pre_law", name: /\blaw\b/i, sole: /^law$/i },
  { tag: "policy", name: /political|policy/i, sole: /political/i },
  {
    tag: "service",
    name: /engineers without borders|moneythink|\bVITA\b|financial literacy|microfinance/i,
    sole: /service/i,
  },
  { tag: "women", name: /women|girls|\bWIE\b|\bSWE\b/ },
  { tag: "lgbtq", name: /lgbtq|queer|pride/i },
  { tag: "first_gen", name: /first.?gen/i },
  { tag: "cultural", name: /black|latin|korean/i, sole: /african american|asian|latino|latina|cultural/i },
  { tag: "international", name: /international|global/i },
  { tag: "faith", sole: /^religious/i },
  { tag: "sports", name: /sports/i, sole: /^sports$/i },
  { tag: "media", name: /entertainment|media|studio|film/i, sole: /^media$/i },
  { tag: "design", name: /design|art\.ificial|creative/i },
  { tag: "music", name: /records|music/i },
];

export function deriveTags(input: { name: string; category: string; sole1?: string | null; sole2?: string | null }): string[] {
  const tags = new Set<string>();
  const categoryTag = CATEGORY_TAG[input.category];
  if (categoryTag) tags.add(categoryTag);
  const soles = [input.sole1, input.sole2].filter((s): s is string => Boolean(s));
  for (const rule of TAG_RULES) {
    if (rule.name && rule.name.test(input.name)) tags.add(rule.tag);
    if (rule.sole && soles.some((s) => rule.sole!.test(s))) tags.add(rule.tag);
  }
  return [...tags].sort();
}

export type MajorMapping = { name: string; categories: string[]; tags: string[] };

/** Appendix B. Mirrors the `majors` table seed. */
export const MAJORS: MajorMapping[] = [
  { name: "Statistics and Data Science", categories: ["Technology", "Finance", "Science & Math"], tags: ["data", "quant", "ai"] },
  { name: "Economics", categories: ["Finance", "Consulting", "Business"], tags: ["economics", "policy"] },
  { name: "Business Economics", categories: ["Finance", "Consulting", "Business", "Entrepreneurship"], tags: ["economics"] },
  { name: "Mathematics", categories: ["Science & Math", "Finance", "Technology"], tags: ["quant", "data"] },
  { name: "Mathematics/Economics", categories: ["Finance", "Science & Math"], tags: ["quant", "economics"] },
  { name: "Mathematics of Computation", categories: ["Technology", "Science & Math"], tags: ["data", "ai"] },
  { name: "Computer Science", categories: ["Technology", "Engineering", "Entrepreneurship"], tags: ["ai", "data", "software"] },
  { name: "Computer Science and Engineering", categories: ["Technology", "Engineering"], tags: ["ai", "software", "hardware"] },
  { name: "Computer Engineering", categories: ["Engineering", "Technology"], tags: ["hardware"] },
  { name: "Electrical Engineering", categories: ["Engineering", "Technology"], tags: ["hardware"] },
  { name: "Mechanical Engineering", categories: ["Engineering"], tags: ["robotics", "aerospace"] },
  { name: "Aerospace Engineering", categories: ["Engineering"], tags: ["aerospace"] },
  { name: "Civil Engineering", categories: ["Engineering"], tags: ["sustainability"] },
  { name: "Chemical Engineering", categories: ["Engineering", "Science & Math"], tags: ["sustainability"] },
  { name: "Bioengineering", categories: ["Engineering", "Science & Math"], tags: ["health"] },
  { name: "Materials Engineering", categories: ["Engineering"], tags: ["hardware"] },
  { name: "Cognitive Science", categories: ["Technology", "Science & Math"], tags: ["ai", "data", "design"] },
  { name: "Psychology", categories: ["Science & Math", "Business"], tags: ["health"] },
  { name: "Political Science", categories: ["Business", "Consulting"], tags: ["policy", "pre_law"] },
  { name: "Communication", categories: ["Business"], tags: ["marketing", "media"] },
  { name: "Global Studies", categories: ["Business", "Consulting"], tags: ["policy", "international"] },
  { name: "Public Affairs", categories: ["Consulting"], tags: ["policy", "service"] },
  { name: "Sociology", categories: ["Consulting"], tags: ["service"] },
  { name: "History", categories: ["Other"], tags: ["policy", "pre_law"] },
  { name: "English", categories: ["Other"], tags: ["media", "pre_law"] },
  { name: "Physics", categories: ["Science & Math", "Engineering"], tags: ["research"] },
  { name: "Astrophysics", categories: ["Science & Math"], tags: ["research"] },
  { name: "Chemistry", categories: ["Science & Math"], tags: ["research"] },
  { name: "Biology", categories: ["Science & Math"], tags: ["research", "health"] },
  { name: "Molecular, Cell, and Developmental Biology", categories: ["Science & Math"], tags: ["research", "health"] },
  { name: "Neuroscience", categories: ["Science & Math"], tags: ["research", "health"] },
  { name: "Psychobiology", categories: ["Science & Math"], tags: ["research", "health"] },
  { name: "Nursing", categories: ["Other"], tags: ["health"] },
  { name: "Design Media Arts", categories: ["Technology"], tags: ["design", "media"] },
  { name: "Film and Television", categories: ["Other"], tags: ["media"] },
  { name: "Undeclared", categories: [], tags: [] },
];
// spec-extension: Appendix B writes "pre-law" as a major tag; the tag key used everywhere
// else is "pre_law", so the mapping uses the key form.

export const MAJOR_BY_NAME = new Map(MAJORS.map((m) => [m.name, m]));

export const GOALS = [
  { key: "hands_on_projects", label: "Hands-on projects" },
  { key: "investing_trading", label: "Investing & trading" },
  { key: "case_competitions", label: "Case competitions" },
  { key: "networking_recruiting", label: "Networking & recruiting" },
  { key: "mentorship", label: "Mentorship" },
  { key: "professional_development", label: "Professional development" },
  { key: "social_community", label: "Social & community" },
  { key: "career_development", label: "Career development" },
  { key: "making_friends", label: "Making friends" },
  { key: "community", label: "Community" },
  { key: "giving_back", label: "Giving back" },
  { key: "exploring_hobbies", label: "Exploring hobbies" },
] as const;

export function supportedGoals(goals: string[]): string[] {
  const supported = new Set<string>(GOALS.map((goal) => goal.key));
  return [...new Set(goals.map((goal) => LEGACY_GOAL_KEYS[goal] ?? goal))].filter((goal) => supported.has(goal));
}

export const YEARS = [
  { key: "first", label: "First-year" },
  { key: "second", label: "Second-year" },
  { key: "third", label: "Third-year" },
  { key: "fourth_plus", label: "Fourth-year or above" },
  { key: "transfer", label: "Transfer student" },
  { key: "graduate", label: "Graduate student" },
] as const;

export const HOURS_BUCKETS = [
  { key: "lt3", label: "Under 3 hrs", min: 0, max: 3 },
  { key: "3to5", label: "3–5 hrs", min: 3, max: 5 },
  { key: "6to10", label: "6–10 hrs", min: 6, max: 10 },
  { key: "10plus", label: "10+ hrs", min: 10, max: 40 },
] as const;

export const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
