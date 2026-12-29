import { PublicChrome } from "@/components/shell/PublicChrome";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <PublicChrome>{children}</PublicChrome>;
}
