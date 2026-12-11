import { NotFoundView } from "@/components/quad/NotFoundView";
import { PublicChrome } from "@/components/shell/PublicChrome";
import { env } from "@/lib/env";

export default function NotFound() {
  return (
    <PublicChrome contactEmail={env.contactEmail}>
      <NotFoundView title="Page not found" line="It may have moved." />
    </PublicChrome>
  );
}
