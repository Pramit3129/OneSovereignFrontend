import { RequireRole } from "@/components/require-role";
import { SiteHeader } from "@/components/site-header";

// The landing page and the executive summary: the top header and a centred page. Brokers only
// (mock auth): signed-out visitors go to /login, borrowers to their chat.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole role="broker">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 pt-10 pb-24 print:max-w-none print:p-0">{children}</main>
    </RequireRole>
  );
}
