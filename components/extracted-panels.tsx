// The "Extracted" panel shown beside each upload card, with the fields read from that document.

import type { CSSProperties } from "react";

import { formatCad } from "@/lib/format";
import type { Application, FinancialRecord, Property } from "@/lib/types";

function delay(index: number): CSSProperties {
  return { "--i": index } as CSSProperties;
}

export function ExtractedPanel({
  empty,
  emptyText,
  action,
  children,
}: {
  empty: boolean;
  emptyText: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex h-full flex-col gap-3 rounded-xl bg-[var(--color-warm-2)] p-5 ring-1 ring-[var(--color-frame)]">
      <div className="flex min-h-8 items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xs font-medium text-[var(--color-muted)]">
          <span
            className={
              "h-1.5 w-1.5 rounded-full transition-colors duration-300 " +
              (empty ? "bg-[rgba(0,0,0,0.2)]" : "bg-[var(--color-art-green)]")
            }
          />
          {empty ? "Waiting for documents" : "Extracted"}
        </h3>
        {action}
      </div>
      {empty ? (
        <div className="flex flex-1 flex-col justify-center gap-2.5 px-1 py-4" aria-label={emptyText}>
          <div className="h-2.5 w-3/4 rounded-full bg-[var(--color-sand)]" />
          <div className="h-2.5 w-1/2 rounded-full bg-[var(--color-sand)]" />
          <div className="h-2.5 w-2/3 rounded-full bg-[var(--color-sand)]" />
          <p className="mt-2 text-sm text-[var(--color-muted)]">{emptyText}</p>
        </div>
      ) : (
        <div className="rise-in rounded-lg bg-white px-4 py-1 ring-1 ring-[var(--color-line)]">{children}</div>
      )}
    </div>
  );
}

// Step 1: applicant names.
export function ApplicantNames({ applications }: { applications: Application[] }) {
  return (
    <ol className="stagger flex flex-col text-sm">
      {applications.map((application, index) => (
        <li
          key={application.applicationId}
          style={delay(index)}
          className="flex items-center gap-3 border-t border-[var(--color-line)] py-2.5 first:border-t-0"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-warm)] text-xs text-[var(--color-muted)] tabular-nums">
            {index + 1}
          </span>
          <span className="font-medium">{application.name}</span>
        </li>
      ))}
    </ol>
  );
}

const TH = "pt-3 pb-2 text-xs font-medium text-[var(--color-muted)]";
const ROW = "border-t border-[var(--color-line)]";

// Step 2: one row per net worth statement.
export function NetWorthFields({ records }: { records: FinancialRecord[] }) {
  return (
    <table className="w-full text-left text-sm">
      <thead>
        <tr>
          <th className={TH}>Applicant(s)</th>
          <th className={TH}>Type</th>
          <th className={TH + " text-right"}>Net worth</th>
        </tr>
      </thead>
      <tbody className="stagger">
        {records.map((record, index) => (
          <tr key={record.financialRecordId} style={delay(index)} className={ROW + " align-top"}>
            <td className="py-2.5 pr-2">
              <div className="font-medium">{record.applicantName}</div>
              {record.secondaryApplicants.map((applicant) => (
                <div key={applicant.applicationId} className="text-[var(--color-muted)]">
                  + {applicant.name}
                </div>
              ))}
            </td>
            <td className="py-2.5 pr-2">
              <span className="chip">{record.netWorthType === "COMBINED" ? "Combined" : "Individual"}</span>
            </td>
            <td className="py-2.5 text-right font-medium whitespace-nowrap tabular-nums">{formatCad(record.netWorth)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Credit bureau: score per applicant, with where it sits on the 300-900 range.
export function CreditScoreFields({ applications }: { applications: Application[] }) {
  return (
    <table className="w-full text-left text-sm">
      <thead>
        <tr>
          <th className={TH}>Applicant</th>
          <th className={TH + " text-right"}>Credit score</th>
        </tr>
      </thead>
      <tbody className="stagger">
        {applications.map((application, index) => (
          <tr key={application.applicationId} style={delay(index)} className={ROW}>
            <td className="py-2.5 pr-2 font-medium">{application.name}</td>
            <td className="py-2.5">
              <div className="flex items-center justify-end gap-3">
                {application.creditScore !== null && (
                  <span className="hidden h-1 w-16 overflow-hidden rounded-full bg-[var(--color-sand)] sm:block">
                    <span
                      className="block h-full rounded-full bg-black"
                      style={{ width: `${Math.max(0, Math.min(100, ((application.creditScore - 300) / 600) * 100))}%` }}
                    />
                  </span>
                )}
                <span className="w-9 text-right font-medium tabular-nums">{application.creditScore ?? "—"}</span>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Appraisal: property addresses.
export function AppraisalFields({ properties }: { properties: Property[] }) {
  return (
    <ul className="stagger flex flex-col text-sm">
      {properties.map((property, index) => (
        <li key={property.propertyId} style={delay(index)} className={"flex flex-col gap-1.5 py-3 first:border-t-0 " + ROW}>
          <Field label="Proposed address" value={property.proposedAddress} />
          <Field label="Legal address" value={property.legalAddress ?? "—"} />
        </li>
      ))}
    </ul>
  );
}

// CPS: purchase price and deposit per property (the completion date is passed in as `completionDate`).
export function CpsFields({
  properties,
  completionDate,
}: {
  properties: Property[];
  completionDate: React.ReactNode;
}) {
  return (
    <div className="flex flex-col text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 py-3">
        <span className="text-[var(--color-muted)]">Completion date</span>
        {completionDate}
      </div>
      <ul className="stagger flex flex-col">
        {properties.map((property, index) => (
          <li key={property.propertyId} style={delay(index)} className={"flex flex-col gap-1.5 py-3 " + ROW}>
            <span className="font-medium">{property.proposedAddress}</span>
            <Field label="Purchase price" value={formatCad(property.purchasePrice)} />
            <Field label="Deposit given" value={formatCad(property.depositGiven)} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="shrink-0 text-[var(--color-muted)]">{label}</span>
      <span className="text-right font-medium tabular-nums">{value}</span>
    </div>
  );
}
