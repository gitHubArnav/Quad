import type { Metadata } from "next";
import { PageContainer, PageHeader } from "@/components/quad/PageHeader";
import { DEFAULT_APPEARANCE } from "@/lib/appearance";
import { AppearanceView } from "./appearance-view";

export const metadata: Metadata = { title: "Appearance" };

export default function AppearancePage() {
  return (
    <PageContainer className="max-w-[800px]!">
      <PageHeader title="Appearance" meta="Choose how Quad looks and reads on this device." />
      <AppearanceView initial={DEFAULT_APPEARANCE} />
    </PageContainer>
  );
}
