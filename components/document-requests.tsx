"use client";

import { useState } from "react";

import { errorMessage } from "@/lib/api";
import { DOCUMENT_TYPE_LABELS } from "@/lib/format";
import type { CaseDocuments, DocumentRequest, DocumentType } from "@/lib/types";

import { useToast } from "./toast-provider";

function draftKey(caseId: string) {
  return "os.broker.requests." + caseId;
}

// The unsaved choice kept in this browser, or null when there is none.
function readDraft(caseId: string): DocumentRequest[] | null {
  try {
    const stored = JSON.parse(window.localStorage.getItem(draftKey(caseId)) ?? "null");
    return Array.isArray(stored) ? stored : null;
  } catch {
    return null;
  }
}

function statusText(count: number, unsaved: boolean, saved: boolean) {
  if (count === 0) return "Tick at least one document.";
  if (unsaved) return "Unsaved changes, kept in this browser. The borrower sees them after you save.";
  if (saved) return "Saved.";
  return "This is the default list. Save it, or change it first.";
}

// Which documents the borrower is asked for, and which of them are required.
export function DocumentRequests({
  data,
  onSave,
}: {
  data: CaseDocuments;
  onSave: (requests: DocumentRequest[]) => Promise<void>;
}) {
  const toast = useToast();
  // Only rendered after the documents load, so localStorage is always there.
  const [draft, setDraft] = useState<DocumentRequest[] | null>(() => readDraft(data.caseId));
  const [saving, setSaving] = useState(false);

  // The steps leave out the purchase contract on a refinance.
  const types: DocumentType[] = [...data.steps.map((step) => step.type), "OTHER"];
  const chosen = (draft ?? data.requests).filter((request) => types.includes(request.type));
  const canSave = !saving && chosen.length > 0 && (draft !== null || !data.requestsSaved);

  function keep(next: DocumentRequest[]) {
    setDraft(next);
    window.localStorage.setItem(draftKey(data.caseId), JSON.stringify(next));
  }

  function toggle(type: DocumentType, ticked: boolean) {
    if (ticked) keep([...chosen, { type, required: false }]);
    else keep(chosen.filter((request) => request.type !== type));
  }

  function setRequired(type: DocumentType, required: boolean) {
    keep(chosen.map((request) => (request.type === type ? { type, required } : request)));
  }

  async function save() {
    if (!canSave) return;
    setSaving(true);
    try {
      await onSave(chosen);
      window.localStorage.removeItem(draftKey(data.caseId));
      setDraft(null);
      toast.showSuccess("Saved. The borrower now sees this list.");
    } catch (error) {
      toast.showError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="requests-title" className="mt-12">
      <h2 id="requests-title" className="text-[26px] leading-tight font-medium tracking-[-0.025em]">
        Documents to ask for
      </h2>
      <p className="mt-1.5 text-sm text-[var(--color-muted)]">Tick what the borrower should upload.</p>

      <div className="frame mt-4">
        <ul className="divide-y divide-[var(--color-frame)]">
          {types.map((type) => {
            const request = chosen.find((item) => item.type === type);
            return (
              <li key={type} className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 sm:px-5">
                <label className="flex cursor-pointer items-center gap-3 text-[15px]">
                  <input
                    type="checkbox"
                    checked={!!request}
                    disabled={saving}
                    onChange={(event) => toggle(type, event.target.checked)}
                    className="h-4 w-4 accent-black"
                  />
                  {DOCUMENT_TYPE_LABELS[type]}
                </label>
                {request && (
                  // .input is full width, so the wrapper sets the width.
                  <div className="w-32">
                    <select
                      value={request.required ? "required" : "optional"}
                      disabled={saving}
                      onChange={(event) => setRequired(type, event.target.value === "required")}
                      aria-label={DOCUMENT_TYPE_LABELS[type] + ": required or optional"}
                      className="input input-sm select"
                    >
                      <option value="required">Required</option>
                      <option value="optional">Optional</option>
                    </select>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--color-frame)] px-4 py-3 sm:px-5">
          <button type="button" onClick={save} disabled={!canSave} className="btn btn-primary btn-sm">
            {saving ? "Saving…" : "Save for borrower"}
          </button>
          <p role="status" className="min-w-0 flex-1 text-xs text-[var(--color-muted)]">
            {statusText(chosen.length, draft !== null, data.requestsSaved)}
          </p>
        </div>
      </div>
    </section>
  );
}
