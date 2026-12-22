import { DashboardShell } from "@/components/dashboard-shell";
import { NotificationsProvider } from "@/components/notifications";
import { RequireBroker } from "@/components/require-broker";

// The broker dashboard: overview, cases, requests and account, all inside the sidebar shell.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireBroker>
      <NotificationsProvider>
        <DashboardShell>{children}</DashboardShell>
      </NotificationsProvider>
    </RequireBroker>
  );
}
