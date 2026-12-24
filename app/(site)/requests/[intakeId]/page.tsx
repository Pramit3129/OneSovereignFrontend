import { Suspense } from "react";

import { RequestDetail } from "@/components/request-detail";

// useParams needs a Suspense boundary with cacheComponents (the id is only known at request time).
export default function RequestDetailPage() {
  return (
    <Suspense fallback={<div className="skeleton h-96 w-full" aria-label="Loading request" />}>
      <RequestDetail />
    </Suspense>
  );
}
