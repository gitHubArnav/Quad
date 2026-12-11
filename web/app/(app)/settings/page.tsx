import type { Metadata } from "next";
import { Suspense } from "react";
import { PageContainer } from "@/components/quad/PageHeader";
import { Skeleton } from "@/components/ui/Bits";
import { getGoogleStatus } from "@/lib/data/shell";
import { getViewer } from "@/lib/data/user";
import { env, isEmailConfigured, isGoogleConfigured, isServiceRoleConfigured } from "@/lib/env";
import { SettingsView } from "./settings-view";

export const metadata: Metadata = { title: "Settings" };

async function SettingsData() {
  const viewer = await getViewer();
  if (!viewer?.profile) return null;
  const google = await getGoogleStatus(viewer.userId);
  return (
    <SettingsView
      profile={viewer.profile}
      email={viewer.email}
      google={google}
      feedBase={`${env.siteUrl}/api/calendar/feed/`}
      capabilities={{ google: isGoogleConfigured(), email: isEmailConfigured(), deleteAccount: isServiceRoleConfigured() }}
    />
  );
}

export default function SettingsPage() {
  return (
    <PageContainer className="max-w-[720px]!">
      <Suspense
        fallback={
          <div aria-busy="true">
            <Skeleton className="h-9 w-40" />
            <Skeleton className="mt-8 h-64 w-full" />
          </div>
        }
      >
        <SettingsData />
      </Suspense>
    </PageContainer>
  );
}
