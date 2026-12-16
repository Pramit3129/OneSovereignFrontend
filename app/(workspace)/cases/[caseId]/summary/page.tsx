import { Suspense } from "react";

import { CaseSummary } from "@/components/case-summary";

// Gated by the mock auth: RequireRole (in the layout) renders this page only in the browser, once it
// knows who is signed in, so instant-navigation validation can't see it. Remove with real auth.
export const instant = false;

// useParams needs a Suspense boundary with cacheComponents (the id is only known at request time).
export default function CaseSummaryPage() {
  return (
    <Suspense
      fallback={
        <div className="lg:grid lg:min-h-screen lg:grid-cols-[16.5rem_minmax(0,1fr)]">
          <div className="hidden border-r border-[var(--color-frame)] bg-[var(--color-warm-2)] lg:block" />
          <div className="summary-desk px-4 pt-10 sm:px-8 lg:pt-14">
            <div className="paper mx-auto h-[70vh] max-w-[52rem]" aria-label="Loading summary" />
          </div>
        </div>
      }
    >
      <CaseSummary />
    </Suspense>
  );
}
