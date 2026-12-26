// What was read from each document, shown under its upload on the case page.

import type { CSSProperties } from "react";

import { ASSIGNMENT_ROLE_LABELS, formatCad, formatMoney, formatUtcDate, formatValuation } from "@/lib/format";
import type { Application, FinancialRecord, Property } from "@/lib/types";

import { ART } from "./landing-art";

function delay(index: number): CSSProperties {
  return { "--i": index } as CSSProperties;
}

// Each applicant keeps one colour everywhere on the case page.
const PEOPLE = [ART.blue, ART.coral, ART.green, ART.yellow, ART.purple, ART.orange];
export function personColor(index: number) {
  return PEOPLE[index % PEOPLE.length];
}

// "ANDRES EDUARDO VARHOLA TROYA" -> "AT".
export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0].charAt(0);
  const last = words.length > 1 ? words[words.length - 1].charAt(0) : "";
  return (first + last).toUpperCase();
}

export function PersonDot({ name, index, size = 24 }: { name: string; index: number; size?: number }) {
  return (
    <span
      title={name}
      className="flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-white"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38), background: personColor(index) }}
    >
      {initials(name)}
    </span>
  );
}

// One white sheet: a warm header strip, then the fields.
export function ExtractedPanel({
  label = "Extracted",
  action,
  children,
}: {
  label?: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="results rise-in">
      <div className="flex h-10 items-center justify-between gap-2 border-b border-[var(--color-frame)] bg-[var(--color-warm-2)] px-4">
        <p className="flex items-center gap-2 text-xs font-medium text-[var(--color-muted)]">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: ART.green }} aria-hidden="true" />
          {label}
        </p>
        {action}
      </div>
      <div className="results-body">{children}</div>
    </div>
  );
}

// Step 1: applicant names, and on an assignment who is the assignor and the assignee.
// On an assignment each applicant shows their role. One without a role says so, with onSetRole as
// the way to set it (once the applications are read: a placeholder has nothing to set yet).
export function ApplicantNames({
  applications,
  showRoles = false,
  onSetRole,
}: {
  applications: Application[];
  showRoles?: boolean;
  onSetRole?: () => void;
}) {
  return (
    <ol className="stagger flex flex-col text-sm">
      {applications.map((application, index) => (
        <li
          key={application.applicationId}
          style={delay(index)}
          className="row flex items-center gap-3 border-t border-[var(--color-line)] px-4 py-2.5 first:border-t-0"
        >
          <PersonDot name={application.name} index={index} />
          <span className="min-w-0 flex-1 truncate font-medium">{application.name}</span>
          {showRoles && application.assignmentRole && (
            <span className="chip">{ASSIGNMENT_ROLE_LABELS[application.assignmentRole]}</span>
          )}
          {showRoles && !application.assignmentRole && onSetRole && (
            <span className="flex shrink-0 items-center gap-2">
              <span className="chip">
                <span className="h-1.5 w-1.5 rounded-full bg-[#f2994a]" aria-hidden="true" />
                No role
              </span>
              <button type="button" onClick={onSetRole} className="link text-[13px]" aria-label={"Set the assignment role of " + application.name}>
                Set it
              </button>
            </span>
          )}
          <span className="text-xs text-[var(--color-faint)] tabular-nums">Applicant {index + 1}</span>
        </li>
      ))}
    </ol>
  );
}

const TH = "pt-3 pb-2 text-xs font-medium text-[var(--color-muted)]";
const ROW = "border-t border-[var(--color-line)]";

// Personal net worth (optional): one row per statement.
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
            <td className="py-3 pr-2">
              <div className="font-medium">{record.applicantName}</div>
              {record.secondaryApplicants.map((applicant) => (
                <div key={applicant.applicationId} className="mt-0.5 text-[var(--color-muted)]">
                  + {applicant.name}
                </div>
              ))}
            </td>
            <td className="py-3 pr-2">
              <span className="chip">{record.netWorthType === "COMBINED" ? "Combined" : "Individual"}</span>
            </td>
            <td className="py-3 text-right font-medium whitespace-nowrap tabular-nums">{formatCad(record.netWorth)}</td>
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
            <td className="py-2.5 pr-2">
              <span className="flex items-center gap-3">
                <PersonDot name={application.name} index={index} size={20} />
                <span className="font-medium">{application.name}</span>
              </span>
            </td>
            <td className="py-2.5">
              <div className="flex items-center justify-end gap-3">
                {application.creditScore !== null && (
                  <span className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-[var(--color-sand)] sm:block" aria-hidden="true">
                    <span
                      className="bar-grow block h-full rounded-full bg-[var(--color-ink)]"
                      style={{
                        ...delay(index),
                        width: `${Math.max(0, Math.min(100, ((application.creditScore - 300) / 600) * 100))}%`,
                      }}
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

// Application form: the assets and liabilities, where it gave them.
export function AssetFields({ applications }: { applications: Application[] }) {
  const known = applications.filter((application) => application.totalAssets !== null || application.totalLiabilities !== null);
  return known.map((application) => (
    <div key={application.applicationId} className={"flex flex-col gap-1.5 px-4 py-2.5 text-sm " + ROW}>
      <Field label={application.name + ", total assets"} value={formatCad(application.totalAssets)} />
      <Field label="Total liabilities" value={formatCad(application.totalLiabilities)} />
    </div>
  ));
}

// What else an appraisal gives; only what was found is listed.
function propertyDetails(property: Property): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  const money: [string, string | null][] = [
    ["As completed", property.asCompletedValue],
    ["Land only", property.landValue],
    ["Monthly rent", property.monthlyRent],
  ];
  for (const [label, value] of money) {
    if (value !== null) rows.push({ label, value: formatMoney(value) });
  }
  const other: [string, string | number | null][] = [
    ["Appraiser", property.appraiser],
    ["Lot size (sq ft)", property.lotSize],
    ["Living space (sq ft)", property.livingSpace],
    ["Year built", property.yearBuilt],
    ["Bedrooms", property.bedrooms],
    ["Bathrooms", property.bathrooms],
  ];
  for (const [label, value] of other) {
    if (value !== null && value !== "") rows.push({ label, value: String(value) });
  }
  return rows;
}

// Appraisal: property addresses and the valuation ("TBC" when the report has none).
export function AppraisalFields({ properties }: { properties: Property[] }) {
  return (
    <ul className="stagger flex flex-col text-sm">
      {properties.map((property, index) => (
        <li key={property.propertyId} style={delay(index)} className={"row flex flex-col gap-2 px-4 py-3.5 first:border-t-0 " + ROW}>
          <Field label="Proposed address" value={property.proposedAddress} />
          <Field label="Legal address" value={property.legalAddress ?? "—"} />
          <Field label="Valuation" value={formatValuation(property.valuation)} />
          {propertyDetails(property).map((row) => (
            <Field key={row.label} label={row.label} value={row.value} />
          ))}
        </li>
      ))}
    </ul>
  );
}

// CPS: purchase price and deposit per property (the completion date is passed in as `completionDate`).
export function CpsFields({
  properties,
  completionDate,
  subjectRemovalDate,
  companyName,
}: {
  properties: Property[];
  completionDate: React.ReactNode;
  subjectRemovalDate: string | null;
  companyName: string | null;
}) {
  return (
    <div className="flex flex-col text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <span className="text-[var(--color-muted)]">Completion date</span>
        {completionDate}
      </div>
      {(subjectRemovalDate || companyName) && (
        <div className={"flex flex-col gap-2 px-4 py-3 " + ROW}>
          {subjectRemovalDate && <Field label="Subject removal" value={formatUtcDate(subjectRemovalDate)} />}
          {companyName && <Field label="Buying company" value={companyName} />}
        </div>
      )}
      <ul className="stagger flex flex-col">
        {properties.map((property, index) => (
          <li key={property.propertyId} style={delay(index)} className={"row flex flex-col gap-2 px-4 py-3.5 " + ROW}>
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
