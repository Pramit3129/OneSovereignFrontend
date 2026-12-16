import { Suspense } from "react";

import { CaseView } from "@/components/case-view";

// Gated by the mock auth: RequireRole (in the layout) renders this page only in the browser, once it
// knows who is signed in, so instant-navigation validation can't see it. Remove with real auth.
export const instant = false;

// The case id is only known at request time, so with cacheComponents the
// client component that reads it (useParams) must sit inside Suspense.
export default function CasePage() {
  return (
    <Suspense
      fallback={
        <div className="lg:grid lg:min-h-screen lg:grid-cols-[16.5rem_minmax(0,1fr)]" aria-label="Loading case">
          <div className="hidden border-r border-[var(--color-frame)] bg-[var(--color-warm-2)] lg:block" />
          <div className="px-6 pt-10 lg:px-12 lg:pt-14">
            <div className="skeleton mx-auto h-96 w-full max-w-[54rem]" />
          </div>
        </div>
      }
    >
      <CaseView />
    </Suspense>
  );
}
