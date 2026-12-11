import { PublicChrome } from "@/components/shell/PublicChrome";
import { env } from "@/lib/env";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <PublicChrome contactEmail={env.contactEmail}>{children}</PublicChrome>;
}
