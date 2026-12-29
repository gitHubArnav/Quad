import { NotFoundView } from "@/components/quad/NotFoundView";
import { PublicChrome } from "@/components/shell/PublicChrome";

export default function NotFound() {
  return (
    <PublicChrome>
      <NotFoundView title="Page not found" line="It may have moved." />
    </PublicChrome>
  );
}
