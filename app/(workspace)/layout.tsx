import { RequireRole } from "@/components/require-role";
import { SiteHeader } from "@/components/site-header";

// The case page is an app: on desktop its sidebar carries the logo and the cases, so the top header
// only shows on smaller screens, where there is no sidebar. Brokers only (mock auth).
export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole role="broker">
      <SiteHeader className="lg:hidden" />
      <main className="w-full flex-1">{children}</main>
    </RequireRole>
  );
}
