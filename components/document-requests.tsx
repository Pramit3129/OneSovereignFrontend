"use client";

import { useMemo, useState, useSyncExternalStore } from "react";

import { errorMessage } from "@/lib/api";
import { DOCUMENT_TYPE_LABELS } from "@/lib/format";
import type { CaseDocuments, DocumentRequest, DocumentType } from "@/lib/types";

import { DocArt, type DocKind } from "./landing-art";
import { useToast } from "./toast-provider";

function draftKey(caseId: string) {
  return "os.broker.requests." + caseId;
}

/*
 * The unsaved choice is kept in this browser until it is saved. Other parts of the case page follow
 * it as the broker ticks (the borrower panel says when there are unsaved changes), so it is read
 * through a small store: writing it tells every reader, in this tab and in other tabs.
 */
const DRAFT_EVENT = "case:requests-draft";

function subscribeDraft(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(DRAFT_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(DRAFT_EVENT, onChange);
  };
}

function readRaw(caseId: string): string | null {
  try {
    return window.localStorage.getItem(draftKey(caseId));
  } catch {
    return null;
  }
}

function writeDraft(caseId: string, draft: DocumentRequest[] | null) {
  try {
    if (draft) window.localStorage.setItem(draftKey(caseId), JSON.stringify(draft));
    else window.localStorage.removeItem(draftKey(caseId));
  } catch {
    // Storage is blocked: the choice is not kept.
  }
  window.dispatchEvent(new Event(DRAFT_EVENT));
}

// The unsaved choice kept in this browser, or null when there is none. Null on the server.
export function useRequestDraft(caseId: string): DocumentRequest[] | null {
  const raw = useSyncExternalStore(
    subscribeDraft,
    () => readRaw(caseId),
    () => null,
  );
  return useMemo(() => {
    try {
      const stored = JSON.parse(raw ?? "null");
      return Array.isArray(stored) ? stored : null;
    } catch {
      return null;
    }
  }, [raw]);
}

// The broker gets these once the borrower's documents are in: the credit report with the signed
// consent, the appraisal from the appraiser. The borrower is never asked for them.
export const BROKER_ONLY_TYPES: DocumentType[] = ["CREDIT_BUREAU", "APPRAISAL"];

// The documents a choice can name: the steps of the case (no purchase contract on a refinance) and
// "Other", less the ones the broker adds.
function typesOf(data: CaseDocuments): DocumentType[] {
  const types: DocumentType[] = [...data.steps.map((step) => step.type), "OTHER"];
  return types.filter((type) => !BROKER_ONLY_TYPES.includes(type));
}

// What the borrower is asked for right now: the unsaved choice when there is one, else the saved list.
export function chosenRequests(data: CaseDocuments, draft: DocumentRequest[] | null): DocumentRequest[] {
  const types = typesOf(data);
  return (draft ?? data.requests).filter((request) => types.includes(request.type));
}


// The same documents, each as required or not, in any order.
function sameRequests(a: DocumentRequest[], b: DocumentRequest[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((request) => b.some((other) => other.type === request.type && other.required === request.required));
}

// The overview's drawing for each document, so a row reads the same here as there.
export const DOCUMENT_KIND: Partial<Record<DocumentType, DocKind>> = {
  APPLICATION: "applications",
  CREDIT_BUREAU: "credit",
  ANNUAL_INCOME: "income",
  NET_WORTH: "pnw",
  APPRAISAL: "appraisal",
  PURCHASE_CONTRACT: "cps",
  MORTGAGE_STATEMENT: "mortgage",
  RENT_SCHEDULE: "rent",
  CONSTRUCTION_BUDGET: "budget",
  BUILDER_BIO: "builder",
  OTHER: "other",
};

// What each document is, in a few words, so the broker knows what the borrower will be asked for.
const HINTS: Partial<Record<DocumentType, string>> = {
  APPLICATION: "The filled-in application form",
  CREDIT_BUREAU: "A recent Equifax or TransUnion report",
  ANNUAL_INCOME: "Latest T1 return or Notice of Assessment",
  NET_WORTH: "What they own and what they owe",
  APPRAISAL: "An appraiser's report on the property",
  PURCHASE_CONTRACT: "The signed agreement to buy, with amendments",
  MORTGAGE_STATEMENT: "Latest statement for each mortgage",
  RENT_SCHEDULE: "A rent roll or the lease agreements",
  CONSTRUCTION_BUDGET: "Cost summary or the builder's quote",
  BUILDER_BIO: "The builder's past projects",
  OTHER: "Anything else that supports the file",
};

type SaveState = "empty" | "unsaved" | "saved" | "default";

const SAVE_TEXT: Record<SaveState, { title: string; detail: string }> = {
  empty: { title: "Nothing ticked.", detail: "Tick at least one document." },
  unsaved: { title: "Unsaved changes.", detail: "Kept in this browser. The borrower sees them after you save." },
  saved: { title: "Saved.", detail: "The borrower sees this list." },
  default: { title: "Not sent yet.", detail: "This is the default list. Save it as is, or change it first." },
};

// Which documents the borrower is asked for, and which of them are required.
export function DocumentRequests({
  data,
  onSave,
}: {
  data: CaseDocuments;
  onSave: (requests: DocumentRequest[]) => Promise<void>;
}) {
  const toast = useToast();
  const draft = useRequestDraft(data.caseId);
  const [saving, setSaving] = useState(false);

  const types = typesOf(data);
  const chosen = chosenRequests(data, draft);
  const requiredCount = chosen.filter((request) => request.required).length;
  const state: SaveState = chosen.length === 0 ? "empty" : draft !== null ? "unsaved" : data.requestsSaved ? "saved" : "default";
  const canSave = !saving && chosen.length > 0 && (draft !== null || !data.requestsSaved);

  // Files already in, by type, so a ticked document shows that the borrower has sent it.
  const fileCounts = new Map<DocumentType, number>();
  for (const document of data.documents) fileCounts.set(document.type, (fileCounts.get(document.type) ?? 0) + 1);

  // A change that lands back on the saved list is no change: the draft goes, and so does "Unsaved".
  function keep(next: DocumentRequest[]) {
    const saved = chosenRequests(data, null);
    writeDraft(data.caseId, sameRequests(next, saved) ? null : next);
  }

  function toggle(type: DocumentType, ticked: boolean) {
    if (ticked) keep([...chosen, { type, required: false }]);
    else keep(chosen.filter((request) => request.type !== type));
  }

  function setRequired(type: DocumentType, required: boolean) {
    keep(chosen.map((request) => (request.type === type ? { type, required } : request)));
  }

  function discard() {
    writeDraft(data.caseId, null);
  }

  async function save() {
    if (!canSave) return;
    setSaving(true);
    try {
      await onSave(chosen);
      writeDraft(data.caseId, null);
      toast.showSuccess("Saved. The borrower now sees this list.");
    } catch (error) {
      toast.showError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="requests-title" className="mt-12">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="requests-title" className="text-[15px] font-semibold">
          Documents to ask for
        </h2>
        <p className="text-sm text-[var(--color-muted)] tabular-nums">
          {chosen.length} asked
          <span className="mx-1.5 text-[var(--color-faint)]" aria-hidden="true">
            ·
          </span>
          {requiredCount} required
        </p>
      </div>
      <p className="mt-1 text-sm text-[var(--color-muted)]">
        Tick what the borrower should upload. Switch on the ones they must provide. The credit bureau and the appraisal are not on
        the list: you add them once the required documents are in.
      </p>

      <div className="list-rule mt-3 flex items-center justify-between pb-2 text-xs font-medium text-[var(--color-muted)]" aria-hidden="true">
        <span>Document</span>
        <span>Required</span>
      </div>
      <ul className="pt-1">
        {types.map((type) => {
          const request = chosen.find((item) => item.type === type);
          const label = DOCUMENT_TYPE_LABELS[type];
          const files = fileCounts.get(type) ?? 0;
          const kind = DOCUMENT_KIND[type];
          return (
            <li key={type} className="list-row ask-row" data-on={request ? true : undefined}>
              <label className="ask-main">
                <input
                  type="checkbox"
                  checked={!!request}
                  disabled={saving}
                  onChange={(event) => toggle(type, event.target.checked)}
                  className="ask-check"
                />
                {kind && (
                  <span className="list-art" aria-hidden="true">
                    <DocArt kind={kind} size={28} weight={2.2} />
                  </span>
                )}
                <span className="min-w-0">
                  <span className="ask-title">{label}</span>
                  {HINTS[type] && <span className="ask-hint">{HINTS[type]}</span>}
                </span>
              </label>
              {files > 0 && (
                <span className="tag shrink-0 gap-1 tabular-nums" title={files + (files === 1 ? " file" : " files") + " uploaded"}>
                  <svg viewBox="0 0 16 16" width="10" height="10" fill="none" aria-hidden="true">
                    <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {files} {files === 1 ? "file" : "files"}
                </span>
              )}
              <button
                type="button"
                role="switch"
                aria-checked={!!request?.required}
                aria-label={label + " required"}
                // Unticked, the document is not asked for at all: nothing to make required.
                disabled={!request || saving}
                tabIndex={request ? undefined : -1}
                onClick={() => request && setRequired(type, !request.required)}
                className="ask-switch"
              >
                <span className="ask-switch-thumb" />
              </button>
            </li>
          );
        })}
      </ul>

      {/* With unsaved changes it stays in view while the list scrolls, then settles under it. */}
      <div className="save-bar" data-state={state}>
        <p role="status" className="min-w-0 flex-[1_1_15rem] text-[13px] leading-5 text-[var(--color-muted)]">
          <span key={state} className="swap-in flex items-start gap-2">
            <StatusMark state={state} />
            <span className="min-w-0">
              <span className="font-medium text-[var(--color-ink)]">{SAVE_TEXT[state].title}</span> {SAVE_TEXT[state].detail}
            </span>
          </span>
        </p>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {draft !== null && (
            <button type="button" onClick={discard} disabled={saving} className="btn btn-ghost btn-sm">
              Discard
            </button>
          )}
          {state !== "saved" && (
            <button type="button" onClick={save} disabled={!canSave} className="btn btn-primary btn-sm">
              {saving ? "Saving…" : "Save for borrower"}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

// The save state at a glance: a tick once saved, a filled dot for changes waiting, a ring otherwise.
function StatusMark({ state }: { state: SaveState }) {
  if (state === "saved") {
    return (
      <span className="ask-mark" data-state={state} aria-hidden="true">
        <svg viewBox="0 0 16 16" width="9" height="9" fill="none">
          <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }
  return <span className="ask-mark" data-state={state} aria-hidden="true" />;
}
