"use client";

// "Deal details": every value of the case, its properties and applicants that the loan type uses.

import { useState } from "react";

import { errorMessage, updateApplication, updateCase, updateProperty } from "@/lib/api";
import { LOAN_TYPE_LABELS, loanTypeOf } from "@/lib/format";
import type { Application, Case, Property } from "@/lib/types";

import { useToast } from "../toast-provider";
import { FieldGrid } from "./field-grid";
import {
  APPLICANT_FIELDS,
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
};

export function DealDetails({ caseRow, properties, applications, onCaseSaved, onPropertySaved, onApplicationSaved }: Props) {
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
  const applicantChanges = applications.map((application) => ({
    id: application.applicationId,
    changes: changedValues(APPLICANT_FIELDS, application, edits[application.applicationId]),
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
      for (const { id, changes } of applicantChanges) {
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

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      {/* Locked while saving, so nothing typed meanwhile is thrown away. */}
      <fieldset disabled={saving} className="flex min-w-0 flex-col gap-4">
        <p className="text-sm text-[var(--color-muted)]">Fields for a {LOAN_TYPE_LABELS[loanType].toLowerCase()} loan.</p>
        {CASE_GROUPS.map((group) => {
          const fields = fieldsFor(group.fields, loanType);
          if (fields.length === 0) return null;
          return (
            <Card key={group.title} title={group.title}>
              <FieldGrid
                fields={fields}
                row={caseRow}
                edits={edits[caseRow.caseId] ?? {}}
                onEdit={(name, draft) => edit(caseRow.caseId, name, draft)}
              />
            </Card>
          );
        })}

        {properties.length === 0 && (
          <Card title="Property">
            <p className="text-sm text-[var(--color-muted)]">Read the appraisal first to add the property.</p>
          </Card>
        )}
        {properties.map((property) => (
          <Card key={property.propertyId} title={property.proposedAddress}>
            {propertyGroups(property).map((group) => (
              <div key={group.title} className="mt-6 first:mt-0">
                <h4 className="eyebrow mb-3 uppercase">{group.title}</h4>
                <FieldGrid
                  fields={group.fields}
                  row={property}
                  edits={edits[property.propertyId] ?? {}}
                  onEdit={(name, draft) => edit(property.propertyId, name, draft)}
                />
              </div>
            ))}
          </Card>
        ))}

        {applications.length > 0 && (
          <Card title="Applicant assets and liabilities">
            <p className="mb-4 text-xs text-[var(--color-faint)]">
              Net worth is worked out from these only when there is no net worth statement.
            </p>
            {applications.map((application) => (
              <div key={application.applicationId} className="mt-4 first:mt-0">
                <h4 className="mb-2 text-sm font-medium">{application.name}</h4>
                <FieldGrid
                  fields={APPLICANT_FIELDS}
                  row={application}
                  edits={edits[application.applicationId] ?? {}}
                  onEdit={(name, draft) => edit(application.applicationId, name, draft)}
                />
              </div>
            ))}
          </Card>
        )}
      </fieldset>

      {/* At rest the bar closes the form; with unsaved changes it floats at the bottom of the screen. */}
      <div
        className={
          "frame z-20 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 " +
          (changed > 0 ? "sticky bottom-3 shadow-[var(--shadow-float)]" : "")
        }
      >
        <button type="submit" disabled={saving || changed === 0} className="btn btn-primary btn-sm">
          {saving ? "Saving…" : "Save changes"}
        </button>
        <button type="button" onClick={() => setEdits({})} disabled={saving || changed === 0} className="btn btn-ghost btn-sm">
          Discard
        </button>
        <p role="status" className="text-xs text-[var(--color-muted)]">
          {changed === 0 ? "No unsaved changes." : `${changed} unsaved change${changed === 1 ? "" : "s"}.`}
        </p>
      </div>
    </form>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="frame p-4 sm:p-5">
      <h3 className="mb-4 text-[15px] font-semibold break-words">{title}</h3>
      {children}
    </section>
  );
}
