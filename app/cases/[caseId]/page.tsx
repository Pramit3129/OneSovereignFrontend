import { Suspense } from "react";

import { CaseView } from "@/components/case-view";

// The case id is only known at request time, so with cacheComponents the
// client component that reads it (useParams) must sit inside Suspense.
export default function CasePage() {
  return (
    <Suspense fallback={<div className="skeleton mx-auto h-96 w-full max-w-4xl" aria-label="Loading case" />}>
      <CaseView />
    </Suspense>
  );
}
