import { Suspense } from "react";

import { RequestList } from "@/components/request-list";

// RequestList reads its tab from the URL, so it needs a Suspense boundary (cacheComponents).
export default function RequestsPage() {
  return (
    <Suspense fallback={<div className="skeleton h-96 w-full" aria-label="Loading requests" />}>
      <RequestList />
    </Suspense>
  );
}
