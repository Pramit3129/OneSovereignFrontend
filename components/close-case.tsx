"use client";

import { useState } from "react";

import { errorMessage, updateCase } from "@/lib/api";
import type { Case } from "@/lib/types";

import { useToast } from "./toast-provider";

/*
 * The case header's Close / Reopen button, beside Delete. Every case starts open; closing marks it as
 * done, and reopening undoes that, so it saves at once without asking first.
 */
export function CloseCaseButton({
  caseRow,
  disabled = false,
  onSaved,
}: {
  caseRow: Case;
  disabled?: boolean;
  onSaved: (caseRow: Case) => void;
}) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const closed = caseRow.status === "CLOSED";

  async function toggle() {
    if (saving) return;
    setSaving(true);
    try {
      onSaved(await updateCase(caseRow.caseId, { status: closed ? "OPEN" : "CLOSED" }));
      toast.showSuccess(closed ? "Case reopened." : "Case closed.");
    } catch (error) {
      toast.showError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {closed && (
        <span className="status-pill" data-status="CLOSED">
          <span aria-hidden="true" className="status-pill-dot" />
          Closed
        </span>
      )}
      <button type="button" onClick={toggle} disabled={disabled || saving} className="btn btn-secondary">
        {closed ? <ReopenIcon /> : <CheckIcon />}
        {closed ? "Reopen" : "Close case"}
      </button>
    </>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.4" />
      <path d="m5.5 8.2 1.7 1.7 3.3-3.6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ReopenIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
      <path d="M3 8a5 5 0 1 0 1.5-3.6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M3.2 2.5v2.4h2.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
