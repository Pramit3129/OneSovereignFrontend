import { RequireBroker } from "@/components/require-broker";
import { SiteHeader } from "@/components/site-header";

// The landing page and the executive summary: the top header and a centred page.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireBroker>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 pt-10 pb-24 print:max-w-none print:p-0">{children}</main>
    </RequireBroker>
  );
}
