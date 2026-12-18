import type { Metadata } from "next";
import { cookies } from "next/headers";
import { PageContainer, PageHeader } from "@/components/quad/PageHeader";
import { SettingsSection } from "@/components/quad/SettingsSection";
import { APPEARANCE_COOKIE, parseAppearance } from "@/lib/appearance";
import { AppearanceView } from "./appearance-view";

export const metadata: Metadata = { title: "Appearance" };

export default async function AppearancePage() {
  const initial = parseAppearance((await cookies()).get(APPEARANCE_COOKIE)?.value);
  return (
    <PageContainer className="max-w-[800px]!">
      <PageHeader title="Appearance" meta="Choose how Quad looks and reads on this device." />
      <AppearanceView initial={initial} />
    </PageContainer>
  );
}
