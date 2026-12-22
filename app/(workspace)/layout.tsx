import { NotificationsProvider } from "@/components/notifications";
import { RequireBroker } from "@/components/require-broker";
import { SiteHeader } from "@/components/site-header";

// The case page is an app: on desktop its sidebar carries the logo and the cases, so the top header
// only shows on smaller screens, where there is no sidebar.
export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireBroker>
      <NotificationsProvider>
        <SiteHeader className="lg:hidden" />
        <main className="w-full flex-1">{children}</main>
      </NotificationsProvider>
    </RequireBroker>
  );
}
