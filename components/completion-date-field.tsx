"use client";

import { useState } from "react";

import { errorMessage, updateCompletionDate } from "@/lib/api";
import { formatUtcDate, toDateInputValue } from "@/lib/format";
import type { Case } from "@/lib/types";

import { useToast } from "./toast-provider";

type Props = {
  caseRow: Case;
  onSaved: (caseRow: Case) => void;
};

export function CompletionDateField({ caseRow, onSaved }: Props) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);

  function startEditing() {
    setValue(toDateInputValue(caseRow.completionDate));
    setEditing(true);
  }

  async function save() {
    if (saving) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      toast.showError("Pick a completion date.");
      return;
    }
    setSaving(true);
    try {
      const updated = await updateCompletionDate(caseRow.caseId, value);
      onSaved(updated);
      setEditing(false);
      toast.showSuccess("Completion date saved.");
    } catch (error) {
      toast.showError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    return (
      <div className="flex items-center gap-2">
        <span className="font-medium tabular-nums">{formatUtcDate(caseRow.completionDate)}</span>
        <button type="button" onClick={startEditing} className="btn btn-ghost btn-sm">
          Edit
        </button>
      </div>
    );
  }

  return (
    <div className="rise-in flex items-center gap-1.5">
      <input
        type="date"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        className="input input-sm w-auto"
      />
      <button
        type="button"
        onClick={save}
        disabled={saving}
        className="btn btn-primary btn-sm"
      >
        {saving ? "Saving…" : "Save"}
      </button>
      <button
        type="button"
        onClick={() => setEditing(false)}
        disabled={saving}
        className="btn btn-ghost btn-sm"
      >
        Cancel
      </button>
    </div>
  );
}
