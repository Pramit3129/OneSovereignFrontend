import { Suspense } from "react";

import { CasesTable } from "@/components/case-list";

// CasesTable reads its filters from the URL, so it needs a Suspense boundary (cacheComponents).
export default function CasesPage() {
  return (
    <Suspense fallback={<div className="skeleton h-96 w-full" aria-label="Loading cases" />}>
      <CasesTable />
    </Suspense>
  );
}
