import { RequireRole } from "@/components/require-role";

// The borrower's side of the app (mock auth): signed-out visitors go to /login, brokers to /.
export default function BorrowerLayout({ children }: { children: React.ReactNode }) {
  return <RequireRole role="borrower">{children}</RequireRole>;
}
