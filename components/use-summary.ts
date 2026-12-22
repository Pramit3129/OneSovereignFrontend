"use client";

import { useEffect, useState } from "react";

import { errorMessage, getExecutiveSummary } from "@/lib/api";
import type { Application, Case, ExecutiveSummary, Property } from "@/lib/types";

// The backend's calculations for a case, read again whenever something they are built from changes.
export function useSummary(caseId: string, caseRow: Case | null, properties: Property[], applications: Application[]) {
  const [summary, setSummary] = useState<ExecutiveSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!caseRow) return;
    // An answer to an older question is dropped.
    let cancelled = false;
    getExecutiveSummary(caseId)
      .then((result) => {
        if (cancelled) return;
        setSummary(result);
        setError(null);
      })
      .catch((problem) => {
        if (!cancelled) setError(errorMessage(problem));
      });
    return () => {
      cancelled = true;
    };
  }, [caseId, caseRow, properties, applications]);

  return { summary, error };
}
