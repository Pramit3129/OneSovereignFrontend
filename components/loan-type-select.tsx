"use client";

import { useState } from "react";

import { errorMessage, updateCase } from "@/lib/api";
import { LOAN_TYPE_LABELS, loanTypeFields, loanTypeOf } from "@/lib/format";
import type { Case, LoanType } from "@/lib/types";

import { useToast } from "./toast-provider";

const LOAN_TYPES = Object.keys(LOAN_TYPE_LABELS) as LoanType[];

// Changing the loan type changes the fields, documents and summary of the case. Saved at once.
export function LoanTypeSelect({
  caseRow,
  disabled,
  onSaved,
}: {
  caseRow: Case;
  disabled: boolean;
  onSaved: (caseRow: Case) => void;
}) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);

  async function change(loanType: LoanType) {
    setSaving(true);
    try {
      onSaved(await updateCase(caseRow.caseId, loanTypeFields(loanType)));
      toast.showSuccess("Loan type saved.");
    } catch (error) {
      toast.showError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  // .input is full width, so the wrapper sets the width.
  return (
    <div className="w-56 max-w-full">
      <select
        value={loanTypeOf(caseRow)}
        disabled={disabled || saving}
        onChange={(event) => change(event.target.value as LoanType)}
        aria-label="Loan type"
        className="input input-sm select"
      >
        {LOAN_TYPES.map((value) => (
          <option key={value} value={value}>
            {LOAN_TYPE_LABELS[value]}
          </option>
        ))}
      </select>
    </div>
  );
}
