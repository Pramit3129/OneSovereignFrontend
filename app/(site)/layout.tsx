import { DashboardShell } from "@/components/dashboard-shell";
import { RequireBroker } from "@/components/require-broker";

// The broker dashboard: overview, cases, requests and account, all inside the sidebar shell.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireBroker>
      <DashboardShell>{children}</DashboardShell>
    </RequireBroker>
  );
}
