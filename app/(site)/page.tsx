import { CaseList } from "@/components/case-list";

// Gated by the mock auth: RequireRole (in the layout) renders this page only in the browser, once it
// knows who is signed in, so instant-navigation validation can't see it. Remove with real auth.
export const instant = false;

export default function Home() {
  return <CaseList />;
}
