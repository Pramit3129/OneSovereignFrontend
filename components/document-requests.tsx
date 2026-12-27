"use client";

import { useMemo, useState, useSyncExternalStore } from "react";

import { errorMessage } from "@/lib/api";
import { DOCUMENT_TYPE_LABELS } from "@/lib/format";
import type { CaseDocument, CaseDocuments, CustomRequestDraft, DocumentRequest, DocumentType } from "@/lib/types";

import { DocArt, type DocKind } from "./landing-art";
import { useToast } from "./toast-provider";

const MAX_CUSTOM_FIELDS = 20;
const MAX_LABEL_LENGTH = 80;

// The unsaved choice. customRequests null: the broker's own fields are unchanged.
type RequestDraft = { requests: DocumentRequest[]; customRequests: CustomRequestDraft[] | null };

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

function writeDraft(caseId: string, draft: RequestDraft | null) {
  try {
    if (draft) window.localStorage.setItem(draftKey(caseId), JSON.stringify(draft));
    else window.localStorage.removeItem(draftKey(caseId));
  } catch {
    // Storage is blocked: the choice is not kept.
  }
  window.dispatchEvent(new Event(DRAFT_EVENT));
}

// The unsaved choice kept in this browser, or null when there is none. Null on the server.
export function useRequestDraft(caseId: string): RequestDraft | null {
  const raw = useSyncExternalStore(
    subscribeDraft,
    () => readRaw(caseId),
    () => null,
  );
  return useMemo(() => {
    try {
      const stored = JSON.parse(raw ?? "null");
      // A draft kept before the broker's own fields existed is the bare list of documents.
      if (Array.isArray(stored)) return { requests: stored, customRequests: null };
      return Array.isArray(stored?.requests) ? stored : null;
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
// "Other" is always asked.
export function chosenRequests(data: CaseDocuments, draft: RequestDraft | null): DocumentRequest[] {
  const types = typesOf(data);
  const requests = (draft?.requests ?? data.requests).filter((request) => types.includes(request.type));
  if (!requests.some((request) => request.type === "OTHER")) requests.push({ type: "OTHER", required: false });
  return requests;
}

// The same for the broker's own fields. One in the draft that has since been deleted is dropped: the
// backend refuses to save an id it does not know.
function chosenCustomRequests(data: CaseDocuments, draft: RequestDraft | null): CustomRequestDraft[] {
  if (!draft?.customRequests) return data.customRequests;
  return draft.customRequests.filter((field) => !field.id || data.customRequests.some((saved) => saved.id === field.id));
}

// Everything on the saved list, and whether a file is in for it.
export function askedDocuments(data: CaseDocuments): { required: boolean; hasFile: boolean }[] {
  const asked = [];
  for (const request of chosenRequests(data, null)) {
    // A file in one of the broker's own fields does not fill plain "Other".
    const hasFile = data.documents.some((document) => document.type === request.type && !document.customRequestId);
    asked.push({ required: request.required, hasFile });
  }
  for (const field of data.customRequests) {
    const hasFile = data.documents.some((document) => document.customRequestId === field.id);
    asked.push({ required: field.required, hasFile });
  }
  return asked;
}

// The name of the broker's own field a file was sent to, or null.
export function customLabel(data: CaseDocuments, document: CaseDocument): string | null {
  const field = data.customRequests.find((item) => item.id === document.customRequestId);
  return field ? field.label : null;
}

// The same documents, each as required or not, in any order.
function sameRequests(a: DocumentRequest[], b: DocumentRequest[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((request) => b.some((other) => other.type === request.type && other.required === request.required));
}

function sameCustomRequests(a: CustomRequestDraft[], b: CustomRequestDraft[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((field) => b.some((other) => other.id === field.id && other.label === field.label && other.required === field.required));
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
  OTHER: "Anything else that supports the file. Always asked.",
};

type SaveState = "unsaved" | "saved" | "default";

const SAVE_TEXT: Record<SaveState, { title: string; detail: string }> = {
  unsaved: { title: "Unsaved changes.", detail: "Kept in this browser. The borrower sees them after you save." },
  saved: { title: "Saved.", detail: "The borrower sees this list." },
  default: { title: "Default list.", detail: "The borrower is asked for this until you save your own." },
};

// Which documents the borrower is asked for, and which of them are required.
export function DocumentRequests({
  data,
  onSave,
}: {
  data: CaseDocuments;
  onSave: (requests: DocumentRequest[], customRequests?: CustomRequestDraft[]) => Promise<void>;
}) {
  const toast = useToast();
  const draft = useRequestDraft(data.caseId);
  const [saving, setSaving] = useState(false);

  const types = typesOf(data);
  const chosen = chosenRequests(data, draft);
  const customFields = chosenCustomRequests(data, draft);
  const askedCount = chosen.length + customFields.length;
  const requiredCount = chosen.filter((request) => request.required).length + customFields.filter((field) => field.required).length;
  const state: SaveState = draft !== null ? "unsaved" : data.requestsSaved ? "saved" : "default";
  const canSave = !saving && (draft !== null || !data.requestsSaved);

  // Files already in, so an asked document shows that the borrower has sent it. A file in one of the
  // broker's own fields counts for that field, not for "Other".
  const fileCounts = new Map<DocumentType, number>();
  const customFileCounts = new Map<string, number>();
  for (const document of data.documents) {
    if (document.customRequestId) {
      customFileCounts.set(document.customRequestId, (customFileCounts.get(document.customRequestId) ?? 0) + 1);
    } else {
      fileCounts.set(document.type, (fileCounts.get(document.type) ?? 0) + 1);
    }
  }

  // A change that lands back on the saved list is no change: the draft goes, and so does "Unsaved".
  function keep(requests: DocumentRequest[], fields: CustomRequestDraft[]) {
    const sameFields = sameCustomRequests(fields, data.customRequests);
    if (sameFields && sameRequests(requests, chosenRequests(data, null))) writeDraft(data.caseId, null);
    else writeDraft(data.caseId, { requests, customRequests: sameFields ? null : fields });
  }

  function toggle(type: DocumentType, ticked: boolean) {
    if (ticked) keep([...chosen, { type, required: false }], customFields);
    else keep(chosen.filter((request) => request.type !== type), customFields);
  }

  function setRequired(type: DocumentType, required: boolean) {
    const requests = chosen.map((request) => (request.type === type ? { type, required } : request));
    keep(requests, customFields);
  }

  // Returns false when the name cannot be used.
  function addField(label: string): boolean {
    const lower = label.toLowerCase();
    if (customFields.some((field) => field.label.toLowerCase() === lower)) {
      toast.showError("There is already a field with this name.");
      return false;
    }
    // Adding back a removed field takes the saved one, so its files stay with it.
    const saved = data.customRequests.find((field) => field.label.toLowerCase() === lower);
    keep(chosen, [...customFields, saved ?? { label, required: false }]);
    return true;
  }

  // Labels are unique, so they name a field whether it is saved or not.
  function setFieldRequired(label: string, required: boolean) {
    const fields = customFields.map((field) => (field.label === label ? { ...field, required } : field));
    keep(chosen, fields);
  }

  function removeField(label: string) {
    keep(chosen, customFields.filter((field) => field.label !== label));
  }

  function discard() {
    writeDraft(data.caseId, null);
  }

  async function save() {
    if (!canSave) return;
    setSaving(true);
    try {
      await onSave(chosen, draft?.customRequests ? customFields : undefined);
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
          {askedCount} asked
          <span className="mx-1.5 text-[var(--color-faint)]" aria-hidden="true">
            ·
          </span>
          {requiredCount} required
        </p>
      </div>
      <p className="mt-1 text-sm text-[var(--color-muted)]">
        Tick what the borrower should upload, or add a field of your own below. Switch on the ones they must provide. The credit
        bureau and the appraisal are not on the list: you add them once the required documents are in.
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
                  // "Other" is always asked.
                  disabled={saving || type === "OTHER"}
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
              <FileCount count={files} />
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
        {customFields.map((field) => (
          <CustomFieldRow
            key={field.id ?? field.label}
            field={field}
            files={field.id ? (customFileCounts.get(field.id) ?? 0) : 0}
            disabled={saving}
            onRequired={(required) => setFieldRequired(field.label, required)}
            onRemove={() => removeField(field.label)}
          />
        ))}
      </ul>
      <AddField full={customFields.length >= MAX_CUSTOM_FIELDS} disabled={saving} onAdd={addField} />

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

// How many files are in for a row. Nothing when there are none.
function FileCount({ count }: { count: number }) {
  if (count === 0) return null;
  const text = count + (count === 1 ? " file" : " files");
  return (
    <span className="tag shrink-0 gap-1 tabular-nums" title={text + " uploaded"}>
      <svg viewBox="0 0 16 16" width="10" height="10" fill="none" aria-hidden="true">
        <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {text}
    </span>
  );
}

// One of the broker's own fields. It is always asked, so there is no tick box: it is removed instead.
function CustomFieldRow({
  field,
  files,
  disabled,
  onRequired,
  onRemove,
}: {
  field: CustomRequestDraft;
  files: number;
  disabled: boolean;
  onRequired: (required: boolean) => void;
  onRemove: () => void;
}) {
  const [asking, setAsking] = useState(false);

  // Removing a field with files asks first, to say where they end up.
  function remove() {
    if (files > 0) setAsking(true);
    else onRemove();
  }

  return (
    <li className="list-row ask-row flex-wrap" data-on>
      <div className="ask-main" style={{ cursor: "default" }}>
        {/* Holds the tick box's place, so the rows line up. */}
        <span className="w-[1.125rem] shrink-0" />
        <span className="list-art" aria-hidden="true">
          <DocArt kind="other" size={28} weight={2.2} />
        </span>
        <span className="min-w-0">
          <span className="ask-title break-words">{field.label}</span>
          <span className="ask-hint">Your own field</span>
        </span>
      </div>
      <FileCount count={files} />
      {!asking && (
        <button type="button" onClick={remove} disabled={disabled} aria-label={"Remove " + field.label} className="btn btn-ghost btn-sm">
          Remove
        </button>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={field.required}
        aria-label={field.label + " required"}
        disabled={disabled}
        onClick={() => onRequired(!field.required)}
        className="ask-switch"
      >
        <span className="ask-switch-thumb" />
      </button>
      {asking && (
        <div
          role="group"
          aria-label={"Confirm removing " + field.label}
          onKeyDown={(event) => event.key === "Escape" && setAsking(false)}
          className="pop-in flex w-full flex-wrap items-center justify-end gap-1 pb-2 text-[13px] text-[#8f1e18]"
        >
          Remove? {files === 1 ? "Its file stays" : "Its files stay"} under Other.
          <button type="button" autoFocus onClick={() => setAsking(false)} className="btn btn-ghost btn-sm">
            Cancel
          </button>
          <button type="button" onClick={onRemove} disabled={disabled} className="btn btn-sm bg-[#b3261e] text-white hover:bg-[#8f1e18]">
            Remove
          </button>
        </div>
      )}
    </li>
  );
}

// The name of a new field, and Add.
function AddField({ full, disabled, onAdd }: { full: boolean; disabled: boolean; onAdd: (label: string) => boolean }) {
  const [name, setName] = useState("");
  const label = name.trim();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!label || full || disabled) return;
    if (onAdd(label)) setName("");
  }

  if (full) {
    return <p className="mt-3 text-[13px] text-[var(--color-muted)]">You have added the most fields a case can have ({MAX_CUSTOM_FIELDS}).</p>;
  }

  return (
    <form onSubmit={submit} className="mt-3 flex items-center gap-2">
      <input
        type="text"
        value={name}
        maxLength={MAX_LABEL_LENGTH}
        disabled={disabled}
        onChange={(event) => setName(event.target.value)}
        aria-label="Name of a new upload field"
        placeholder="Add your own field, e.g. Driving licence"
        className="input input-sm min-w-0 flex-1"
      />
      <button type="submit" disabled={!label || disabled} className="btn btn-secondary btn-sm shrink-0">
        Add
      </button>
    </form>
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
