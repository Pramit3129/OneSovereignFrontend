import { Suspense } from "react";

import { CaseSummary } from "@/components/case-summary";

// useParams needs a Suspense boundary with cacheComponents (the id is only known at request time).
export default function CaseSummaryPage() {
  return (
    <Suspense fallback={<div className="skeleton mx-auto h-96 w-full max-w-3xl" aria-label="Loading summary" />}>
      <CaseSummary />
    </Suspense>
  );
}
