/** Allowlist from the selective clubs CSV; also used until the DB migration is applied. */
const APPLICATION_CLUB_NAMES = new Set([
  '180 Degrees Consulting',
  'Ascend at UCLA',
  'Ascend Consulting Group',
  'Bear Consulting at UCLA',
  'Bruin Business',
  'Bruin Catalyst Consulting',
  'Bruin Contemporary Business',
  'Bruin Entrepreneurs',
  'Bruin Health Consulting',
  'Bruin Sports Business Association',
  'Bruin Strategy Network',
  'Bruin Studio Strategies (BSS@UCLA)',
  'Bruin Women in Business at UCLA',
  'Bruins for Business Health at UCLA (BBH)',
  'Clean Consulting',
  'Generational Consulting',
  'Global Research and Consulting Group at UCLA',
  'International Business for Bruins at UCLA',
  'Moneythink at UCLA',
  'Net Impact @ UCLA - Undergraduate',
  'Pacific Consulting Group',
  'Providence Consulting',
  'The Bruin Group',
  'UConsulting LA',
  'Undergraduate Business Society at UCLA',
  'Volunteer Income Tax Assistance',
  'Bruin Algorithmic Traders',
  'Bruin Alpha Investment',
  'Bruin Asset Management',
  'Bruin Biotech Investing',
  'Bruin Capital Advisory',
  'Bruin Crypto Investment',
  'Bruin Finance Society',
  'Bruin Financial Literacy',
  'Bruin Hedge Fund',
  'Bruin Microfinance',
  'Bruin Private Equity',
  'Bruin Quant Traders',
  'Bruin Real Estate Association',
  'Bruin Ventures',
  'Financial Investment and Technology at UCLA',
  'Girls Into VC at UCLA',
  'Global Equity Management @ UCLA',
  'Bruin Value Investing (BVI)',
  'The Bruin Investment and Trading Group',
  'Undergraduate Economics Society',
  'VEST at UCLA',
  'Bruin Reserve Bank',
  'Bruins in Finance and Banking',
  'Scholars of Finance',
  'AI Safety at UCLA',
  'Art.ificial',
  'AWS Cloud Club at UCLA',
  'Bruin Auto Club',
  'Bruin Earth Solutions',
  'Bruin Formula Racing at UCLA',
  'Bruin Machine Learning & Analytics',
  'Bruin Racing',
  'Bruin Racing Baja SAE',
  'Bruin Software Engineers',
  'Bruin Sports Analytics',
  'Bruin Supermileage',
  'Creative Labs at UCLA',
  'CruX @ UCLA',
  'Design Build Fly at UCLA',
  'DevX',
  'Hack at UCLA',
  'Illuminate',
  'Quantum Computing Student Association at UCLA',
  'Quad Team',
  'Student Members of the American Chemical Society, UCLA Chapter',
  'Undergraduate Mathematics Students Association',
  'Bruin Special Situations',
  'Rho Epsilon Iota (REI)',
]);

export function isApplicationClubName(name: string | null | undefined): boolean {
  return !!name && APPLICATION_CLUB_NAMES.has(name.trim());
}

/** Clubs listed in Explore that take applications outside Quad's applicant portal. */
const EXTERNAL_APPLICATION_CLUB_NAMES = new Set([
  "180 Degrees Consulting",
  "Volunteer Income Tax Assistance",
  "Volunteer Income Tax Assistance (VITA)",
]);

export type ApplicationChannel = "quad" | "external" | "not_listed";

export function applicationChannelForClub(name: string | null | undefined): ApplicationChannel {
  const normalized = name?.trim();
  if (!normalized) return "not_listed";
  if (EXTERNAL_APPLICATION_CLUB_NAMES.has(normalized)) return "external";
  return APPLICATION_CLUB_NAMES.has(normalized) ? "quad" : "not_listed";
}

export function usesQuadApplicantPortal(name: string | null | undefined): boolean {
  return applicationChannelForClub(name) === "quad";
}
