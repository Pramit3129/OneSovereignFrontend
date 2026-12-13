"use client";

import { useState } from "react";

import { errorMessage, updateApplication } from "@/lib/api";
import { formatCad, formatTaxYear } from "@/lib/format";
import type { Application, ApplicationUpdate } from "@/lib/types";

import { useToast } from "./toast-provider";

type Props = {
  applications: Application[];
  onSaved: (application: Application) => void;
};

// Annual income and tax year per applicant (from the T1 / NOA), editable by hand.
export function IncomeTable({ applications, onSaved }: Props) {
  return (
    <table className="w-full text-left text-sm">
      <thead className="whitespace-nowrap text-xs text-[var(--color-muted)]">
        <tr>
          <th className="pt-3 pb-2 font-medium">Applicant</th>
          <th className="pt-3 pb-2 font-medium">Annual income</th>
          <th className="pt-3 pb-2 font-medium">Tax year</th>
          <th className="pt-3 pb-2" />
        </tr>
      </thead>
      <tbody>
        {applications.map((application) => (
          <IncomeRow key={application.applicationId} application={application} onSaved={onSaved} />
        ))}
      </tbody>
    </table>
  );
}

function IncomeRow({
  application,
  onSaved,
}: {
  application: Application;
  onSaved: (application: Application) => void;
}) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [income, setIncome] = useState("");
  const [taxYear, setTaxYear] = useState("");
  const [saving, setSaving] = useState(false);

  function startEditing() {
    setIncome(application.annualIncome ?? "");
    setTaxYear(application.taxYear === null ? "" : String(application.taxYear));
    setEditing(true);
  }

  async function save() {
    if (saving) return;

    // Both fields are optional; a blank field is left unchanged.
    const update: ApplicationUpdate = {};
    if (income.trim() !== "") {
      const amount = Number(income);
      if (Number.isNaN(amount) || amount < 0) {
        toast.showError("Annual income must be a positive number.");
        return;
      }
      update.annualIncome = amount;
    }
    if (taxYear.trim() !== "") {
      const year = Number(taxYear);
      if (!Number.isInteger(year)) {
        toast.showError("Tax year must be a whole number, e.g. 2024.");
        return;
      }
      update.taxYear = year;
    }
    if (update.annualIncome === undefined && update.taxYear === undefined) {
      toast.showError("Enter an annual income or a tax year.");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateApplication(application.applicationId, update);
      onSaved(updated);
      setEditing(false);
      toast.showSuccess(`Saved ${updated.name}.`);
    } catch (error) {
      toast.showError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  if (editing) {
    return (
      <tr className="border-t border-[var(--color-line)] align-middle">
        <td className="py-2.5 pr-2 font-medium">{application.name}</td>
        <td className="py-2.5 pr-2">
          <input
            type="number"
            min={0}
            step="0.01"
            value={income}
            onChange={(event) => setIncome(event.target.value)}
            placeholder="85000"
            aria-label="Annual income"
            className="input input-sm w-28"
          />
        </td>
        <td className="py-2.5 pr-2">
          <input
            type="number"
            step={1}
            value={taxYear}
            onChange={(event) => setTaxYear(event.target.value)}
            placeholder="2024"
            aria-label="Tax year"
            className="input input-sm w-20"
          />
        </td>
        <td className="py-2.5 text-right whitespace-nowrap">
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
            className="btn btn-ghost btn-sm ml-1"
          >
            Cancel
          </button>
        </td>
      </tr>
    );
  }

  return (
    <tr className="border-t border-[var(--color-line)] align-middle">
      <td className="py-2.5 pr-2 font-medium">{application.name}</td>
      <td className="py-2.5 pr-2 font-medium tabular-nums">{formatCad(application.annualIncome)}</td>
      <td className="py-2.5 pr-2 whitespace-nowrap">{application.taxYear === null ? <span className="text-[var(--color-faint)]">—</span> : <span className="chip">{formatTaxYear(application.taxYear)}</span>}</td>
      <td className="py-2.5 text-right">
        <button type="button" onClick={startEditing} className="btn btn-ghost btn-sm">
          Edit
        </button>
      </td>
    </tr>
  );
}
