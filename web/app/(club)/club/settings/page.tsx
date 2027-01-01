import { redirect } from "next/navigation";
import Link from "next/link";
import { PageContainer, PageHeader } from "@/components/quad/PageHeader";
import { getClubPortalSession } from "@/lib/data/club-portal";

export const metadata = { title: "Club settings" };

export default async function ClubSettingsPage() {
  const portal = await getClubPortalSession();
  if (!portal) redirect("/club-login");
  if (portal.assignmentError || !portal.clubIds.length) redirect("/for-you");
  return <PageContainer className="max-w-[760px]"><PageHeader title="Club settings" meta="Manage your club workspace." />
    <section className="grid gap-3">
      <article className="rounded-md border border-rule bg-surface p-5"><h2 className="text-base font-bold text-ink">Club account</h2><p className="mt-1 text-sm text-ink-3">Signed in as {portal.user.email ?? "club officer"}.</p></article>
      <Link href="/club/profile" className="rounded-md border border-rule bg-surface p-5 hover:bg-surface-hover"><h2 className="text-base font-bold text-ink">Public club profile</h2><p className="mt-1 text-sm text-ink-3">Update the description, About section, and links shown on Explore.</p></Link>
      <Link href="/club/appearance" className="rounded-md border border-rule bg-surface p-5 hover:bg-surface-hover"><h2 className="text-base font-bold text-ink">Appearance</h2><p className="mt-1 text-sm text-ink-3">Set the theme, font, and text size for this device.</p></Link>
    </section>
  </PageContainer>;
}
