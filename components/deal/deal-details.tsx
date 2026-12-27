"use client";

// "Deal details": every value of the case, its properties and applicants that the loan type uses.

import { useState } from "react";

import { errorMessage, updateApplication, updateCase, updateProperty, writeDealStory } from "@/lib/api";
import { loanTypeOf } from "@/lib/format";
import type { Application, Case, Property } from "@/lib/types";

import { goToSection, sectionClick } from "../case-sections";
import { DocArt, type DocKind } from "../landing-art";
import { useToast } from "../toast-provider";
import { FieldGrid, filledCount } from "./field-grid";
import {
  APPLICANT_FIELDS,
  ASSIGNMENT_ROLE_FIELD,
  CASE_GROUPS,
  changedValues,
  type Draft,
  type Edits,
  type Field,
  fieldsFor,
  HAS_MORTGAGES,
  PROPERTY_GROUPS,
} from "./fields";

type Props = {
  caseRow: Case;
  properties: Property[];
  applications: Application[];
  onCaseSaved: (caseRow: Case) => void;
  onPropertySaved: (property: Property) => void;
  onApplicationSaved: (application: Application) => void;
  // Starts the section ids, when the form shows twice on the page (in the broker's window too).
  idPrefix?: string;
  // Where "Go to the appraisal" leads. Left out: the appraisal on the Documents page.
  onAppraisal?: () => void;
  // The documents are being read: the purpose and exit texts cannot be asked for meanwhile.
  documentsRunning: boolean;
};

const STORY_FIELDS = ["purpose", "useOfFunds", "exitStrategy"];

export function DealDetails({
  caseRow,
  properties,
  applications,
  onCaseSaved,
  onPropertySaved,
  onApplicationSaved,
  idPrefix = "",
  onAppraisal,
  documentsRunning,
}: Props) {
  const toast = useToast();
  // Only what was typed, per record id. Everything else shows the stored value.
  const [edits, setEdits] = useState<Record<string, Edits>>({});
  const [saving, setSaving] = useState(false);
  const loanType = loanTypeOf(caseRow);

  const caseFields = fieldsFor(CASE_GROUPS.flatMap((group) => group.fields), loanType);

  // Mortgages also show on a loan type that does not use them when the property already has some:
  // they count in the LTV, so they must stay correctable.
  function propertyGroups(property: Property) {
    const groups: { title: string; fields: Field[] }[] = [];
    for (const group of PROPERTY_GROUPS) {
      const fields = fieldsFor(group.fields, loanType);
      const unused = group.title === "Existing mortgages" && !HAS_MORTGAGES.includes(loanType);
      if (unused && !property.existingMortgages?.length) continue;
      if (fields.length > 0) groups.push({ title: group.title, fields });
    }
    return groups;
  }

  const caseChanges = changedValues(caseFields, caseRow, edits[caseRow.caseId]);
  const propertyChanges = properties.map((property) => {
    const fields = propertyGroups(property).flatMap((group) => group.fields);
    return { id: property.propertyId, changes: changedValues(fields, property, edits[property.propertyId]) };
  });
  // An assignment also names who assigns the contract and who takes it over.
  const applicantFields = caseRow.purchaseType === "ASSIGNMENT" ? [ASSIGNMENT_ROLE_FIELD, ...APPLICANT_FIELDS] : APPLICANT_FIELDS;
  const applicantChanges = applications.map((application) => ({
    id: application.applicationId,
    changes: changedValues(applicantFields, application, edits[application.applicationId]),
  }));

  let changed = Object.keys(caseChanges).length;
  for (const item of [...propertyChanges, ...applicantChanges]) changed += Object.keys(item.changes).length;

  function edit(id: string, name: string, draft: Draft) {
    setEdits((current) => ({ ...current, [id]: { ...current[id], [name]: draft } }));
  }

  function forget(id: string) {
    setEdits((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  // A story box typed in and emptied again is no change. Kept as one, it would hide a text the
  // server writes later, and wipe it on the next save.
  function editCase(name: string, draft: Draft) {
    const stored = (caseRow as Record<string, unknown>)[name];
    if (STORY_FIELDS.includes(name) && !stored && String(draft).trim() === "") {
      setEdits((current) => {
        const caseEdits = { ...current[caseRow.caseId] };
        delete caseEdits[name];
        return { ...current, [caseRow.caseId]: caseEdits };
      });
      return;
    }
    edit(caseRow.caseId, name, draft);
  }

  // One record at a time, so a failure keeps only what was not saved.
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (saving || changed === 0) return;
    setSaving(true);
    try {
      if (Object.keys(caseChanges).length > 0) {
        onCaseSaved(await updateCase(caseRow.caseId, caseChanges));
        forget(caseRow.caseId);
      }
      for (const { id, changes } of propertyChanges) {
        if (Object.keys(changes).length === 0) continue;
        onPropertySaved(await updateProperty(id, changes));
        forget(id);
      }
      // Cleared roles go first: the server refuses a change that puts every applicant on one side.
      const cleared = applicantChanges.filter((item) => item.changes.assignmentRole === null);
      const others = applicantChanges.filter((item) => item.changes.assignmentRole !== null);
      for (const { id, changes } of [...cleared, ...others]) {
        if (Object.keys(changes).length === 0) continue;
        onApplicationSaved(await updateApplication(id, changes));
        forget(id);
      }
      toast.showSuccess("Deal details saved.");
    } catch (error) {
      toast.showError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  const state = saving ? "saving" : changed > 0 ? "unsaved" : "saved";
  const progress = (fields: Field[], row: object, id: string) => ({ filled: filledCount(fields, row, edits[id]), total: fields.length });

  return (
    <form onSubmit={save}>
      {/* Locked while saving, so nothing typed meanwhile is thrown away. */}
      <fieldset disabled={saving} className="flex min-w-0 flex-col gap-12">
        {CASE_GROUPS.map((group) => {
          const fields = fieldsFor(group.fields, loanType);
          if (fields.length === 0) return null;
          return (
            <Section
              key={group.title}
              id={idPrefix + "deal-" + group.title.toLowerCase().replace(/\W+/g, "-")}
              title={group.title}
              art={SECTION_ART[group.title]}
              progress={progress(fields, caseRow, caseRow.caseId)}
            >
              {group.title === "Purpose and exit" && (
                <DealStory
                  caseRow={caseRow}
                  hasProperty={properties.length > 0}
                  documentsRunning={documentsRunning}
                  onWritten={onCaseSaved}
                />
              )}
              <FieldGrid
                fields={fields}
                row={caseRow}
                edits={edits[caseRow.caseId] ?? {}}
                onEdit={editCase}
              />
            </Section>
          );
        })}

        {properties.length === 0 && (
          <Section id={idPrefix + "deal-property"} title="Property" art="appraisal" note="Added when the appraisal is read">
            <div className="form-group flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
              <p className="text-sm text-[var(--color-muted)]">Upload the appraisal and its address and values fill in here.</p>
              <a
                href="#doc-appraisal"
                onClick={sectionClick("doc-appraisal", onAppraisal ? () => onAppraisal() : goToSection)}
                className="btn btn-secondary btn-sm"
              >
                Go to the appraisal
              </a>
            </div>
          </Section>
        )}
        {properties.map((property, index) => {
          const groups = propertyGroups(property);
          return (
            <Section
              key={property.propertyId}
              id={idPrefix + "deal-property-" + index}
              title={properties.length > 1 ? "Property " + (index + 1) : "Property"}
              art="appraisal"
              note={property.proposedAddress}
              progress={progress(
                groups.flatMap((group) => group.fields),
                property,
                property.propertyId,
              )}
            >
              {/* One card for the whole property, as for the loan; its groups are bands inside it. */}
              <div className="form-group">
                {groups.map((group) => (
                  <FieldGrid
                    key={group.title}
                    caption={group.title}
                    bare
                    fields={group.fields}
                    row={property}
                    edits={edits[property.propertyId] ?? {}}
                    onEdit={(name, draft) => edit(property.propertyId, name, draft)}
                  />
                ))}
              </div>
            </Section>
          );
        })}

        {applications.length > 0 && (
          <Section
            id={idPrefix + "deal-applicants"}
            title={applications.length === 1 ? "Applicant" : "Applicants"}
            art="pnw"
            note="Net worth is worked out from these only when there is no net worth statement."
            progress={{
              filled: applications.reduce((sum, item) => sum + filledCount(applicantFields, item, edits[item.applicationId]), 0),
              total: applications.length * applicantFields.length,
            }}
          >
            <div className="form-group">
              {applications.map((application) => (
                <FieldGrid
                  key={application.applicationId}
                  caption={application.name}
                  bare
                  fields={applicantFields}
                  row={application}
                  edits={edits[application.applicationId] ?? {}}
                  onEdit={(name, draft) => edit(application.applicationId, name, draft)}
                />
              ))}
            </div>
          </Section>
        )}
      </fieldset>

      {/* At rest it closes the form and says all is saved; with changes it floats at the bottom of
          the screen, over the fields, as on the Documents page. */}
      <div className="save-bar mt-10" data-state={state === "saved" ? "saved" : "unsaved"}>
        <p role="status" className="min-w-0 flex-[1_1_15rem] text-[13px] leading-5 text-[var(--color-muted)]">
          <span key={state} className="swap-in flex items-start gap-2">
            <span className="ask-mark" data-state={state === "saved" ? "saved" : "unsaved"} aria-hidden="true">
              {state === "saved" && (
                <svg viewBox="0 0 16 16" width="9" height="9" fill="none">
                  <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </span>
            <span className="min-w-0">
              <span className="font-medium text-[var(--color-ink)]">{SAVE_TEXT[state].title(changed)}</span> {SAVE_TEXT[state].detail}
            </span>
          </span>
        </p>
        {changed > 0 && (
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <button type="button" onClick={() => setEdits({})} disabled={saving} className="btn btn-ghost btn-sm">
              Discard
            </button>
            <button type="submit" disabled={saving} className="btn btn-primary btn-sm">
              {saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        )}
      </div>
    </form>
  );
}

// Asks the server to write the blank purpose and exit texts, and shows what to check in them.
function DealStory({
  caseRow,
  hasProperty,
  documentsRunning,
  onWritten,
}: {
  caseRow: Case;
  hasProperty: boolean;
  documentsRunning: boolean;
  onWritten: (caseRow: Case) => void;
}) {
  const toast = useToast();
  const [generating, setGenerating] = useState(false);
  const [notes, setNotes] = useState<string[]>([]);
  const blank = !caseRow.purpose || !caseRow.useOfFunds || !caseRow.exitStrategy;

  async function generate() {
    if (generating) return;
    setGenerating(true);
    setNotes([]);
    try {
      const result = await writeDealStory(caseRow.caseId);
      onWritten(result.case);
      setNotes(result.brokerNotes);
      toast.showSuccess("Purpose and exit written. Check them before sending.");
    } catch (error) {
      toast.showError(errorMessage(error));
    } finally {
      setGenerating(false);
    }
  }

  // While generating, the server also reports the case as running, so that comes first.
  let text = "Write these from the case and its documents. Only empty boxes are filled.";
  if (!generating) {
    if (documentsRunning) text = "Wait until the documents are read.";
    else if (!hasProperty) text = "Upload the appraisal first, then these can be written.";
  }

  return (
    <>
      {blank && (
        <div className="form-group flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <p className="text-sm text-[var(--color-muted)]">{text}</p>
          <button
            type="button"
            onClick={generate}
            disabled={generating || documentsRunning || !hasProperty}
            className="btn btn-secondary btn-sm"
          >
            {generating ? "Generating…" : "Generate"}
          </button>
        </div>
      )}
      {notes.length > 0 && (
        <div className="form-group flex flex-col items-start gap-2 px-4 py-3.5">
          <h3 className="text-sm font-medium">Check before sending</h3>
          <ul className="list-disc pl-5 text-sm leading-6 text-[var(--color-muted)]">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
          <button type="button" onClick={() => setNotes([])} className="btn btn-ghost btn-sm">
            Dismiss
          </button>
        </div>
      )}
    </>
  );
}

const SAVE_TEXT: Record<"saved" | "unsaved" | "saving", { title: (changed: number) => string; detail: string }> = {
  saved: { title: () => "All saved.", detail: "Change any value, then save it here." },
  unsaved: {
    title: (changed) => changed + (changed === 1 ? " unsaved change." : " unsaved changes."),
    detail: "Saving works out the loan and LTV again.",
  },
  saving: { title: () => "Saving…", detail: "The loan and LTV update when it is done." },
};

// The drawing beside each part of the deal, from the same set as the documents.
const SECTION_ART: Record<string, DocKind> = {
  Loan: "mortgage",
  "Purpose and exit": "cps",
  Construction: "budget",
  "Builder history": "builder",
};

// A part of the deal: its drawing, title and how much of it is filled in, over one or more cards.
function Section({
  id,
  title,
  art,
  note,
  progress,
  children,
}: {
  id: string;
  title: string;
  art?: DocKind;
  // Under the title, quieter: the address of a property, or what the values are used for.
  note?: string;
  progress?: { filled: number; total: number };
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <div className="flex items-center gap-3">
        {art && (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--color-warm)]" aria-hidden="true">
            <DocArt kind={art} size={24} weight={2.2} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h2 id={id} className="text-[15px] leading-5 font-semibold break-words">
            {title}
          </h2>
          {note && <p className="mt-0.5 text-[13px] leading-5 text-[var(--color-muted)]">{note}</p>}
        </div>
        {progress && <Progress {...progress} />}
      </div>
      <div className="mt-4 flex flex-col gap-5">{children}</div>
    </section>
  );
}

// "3 of 6" with a small ring that fills, and turns green once every value is in.
function Progress({ filled, total }: { filled: number; total: number }) {
  const ring = 2 * Math.PI * 5.5;
  const done = filled === total;
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-[13px] text-[var(--color-muted)] tabular-nums" title={filled + " of " + total + " filled in"}>
      <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true" className="-rotate-90">
        <circle cx="7" cy="7" r="5.5" fill="none" stroke="#e9e7e4" strokeWidth="2" />
        {filled > 0 && <circle
          cx="7"
          cy="7"
          r="5.5"
          fill="none"
          stroke={done ? "#3ba676" : "var(--color-ink)"}
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={ring}
          strokeDashoffset={ring * (1 - filled / Math.max(total, 1))}
          className="progress-ring"
        />}
      </svg>
      {filled} of {total}
      <span className="sr-only"> filled in</span>
    </span>
  );
}
