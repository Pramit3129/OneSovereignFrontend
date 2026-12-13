"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { SummaryBanner } from "@/components/illustrations";
import { ApiError, errorMessage, getExecutiveSummary } from "@/lib/api";
import { formatCad, formatTaxYear, formatUtcDateLong } from "@/lib/format";
import type { ApplicantSummary, ExecutiveSummary, Property } from "@/lib/types";

// Whole-dollar amounts drop the ".00"; anything with cents keeps them.
function money(value: string | number | null | undefined): string {
  return formatCad(value).replace(/\.00$/, "");
}

// Decorative tints, after the Notion guide: colour sits in artwork and tiles, text stays ink.
// Each household keeps one colour for its applicants' initials.
const HOUSEHOLD_TINTS = ["bg-[#d9e8fb]", "bg-[#fde3cb]", "bg-[#e6defa]", "bg-[#d3eee0]", "bg-[#fbeab8]"];

function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase();
}

// A primary or individual applicant, plus everyone their net worth statement covers.
type Household = {
  lead: ApplicantSummary;
  members: ApplicantSummary[];
};

function buildHouseholds(applicants: ApplicantSummary[]): Household[] {
  const households: Household[] = [];
  const placed: string[] = [];

  for (const applicant of applicants) {
    if (applicant.role === "SECONDARY") continue;
    const members = [applicant];
    placed.push(applicant.applicationId);
    for (const ref of applicant.secondaryApplicants) {
      const secondary = applicants.find((item) => item.applicationId === ref.applicationId);
      if (!secondary) continue;
      members.push(secondary);
      placed.push(secondary.applicationId);
    }
    households.push({ lead: applicant, members });
  }

  // A secondary whose primary is missing still gets shown, on its own.
  for (const applicant of applicants) {
    if (!placed.includes(applicant.applicationId)) {
      households.push({ lead: applicant, members: [applicant] });
    }
  }
  return households;
}

// Adds decimal strings; null when every value is null.
function sum(values: (string | null)[]): number | null {
  let total: number | null = null;
  for (const value of values) {
    if (value === null) continue;
    total = (total ?? 0) + Number(value);
  }
  return total;
}

function roleLabel(applicant: ApplicantSummary): string {
  if (applicant.role === "PRIMARY") return "Primary";
  if (applicant.role === "SECONDARY") return "Co-applicant";
  return "Individual";
}

function statementLabel(household: Household): string {
  const record = household.lead.financialRecord;
  if (!record) return "No net worth statement";
  return record.netWorthType === "COMBINED" ? "Combined net worth statement" : "Individual net worth statement";
}

// "in 3 months" / "2 years ago" / "today", counted in whole UTC days.
function relativeToToday(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((date.getTime() - today) / 86_400_000);
  const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (Math.abs(days) < 45) return format.format(days, "day");
  if (Math.abs(days) < 540) return format.format(Math.round(days / 30), "month");
  return format.format(Math.round(days / 365), "year");
}

export function CaseSummary() {
  const params = useParams<{ caseId: string }>();
  const caseId = params.caseId;

  const [summary, setSummary] = useState<ExecutiveSummary | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getExecutiveSummary(caseId)
      .then((result) => {
        if (!cancelled) setSummary(result);
      })
      .catch((error) => {
        if (cancelled) return;
        if (error instanceof ApiError && (error.code === "case_not_found" || error.code === "invalid_id")) {
          setLoadError("Case not found.");
        } else {
          setLoadError(errorMessage(error));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [caseId]);

  // The browser uses the page title as the default PDF file name.
  useEffect(() => {
    if (!summary) return;
    const previous = document.title;
    document.title = `${summary.case.caseName} - Executive summary`;
    return () => {
      document.title = previous;
    };
  }, [summary]);

  if (loadError) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-red-700">{loadError}</p>
        <Link href="/" className="btn btn-secondary">
          Back to cases
        </Link>
      </div>
    );
  }

  if (!summary) {
    return <div className="skeleton mx-auto h-96 w-full max-w-4xl" aria-label="Loading summary" />;
  }

  const caseRow = summary.case;
  const applicants = summary.applicants;
  const households = buildHouseholds(applicants);

  // Guarantors are listed household by household, like the borrower table.
  const guarantors: string[] = [];
  for (const household of households) {
    for (const member of household.members) guarantors.push(member.name);
  }

  const totalIncome = sum(applicants.map((applicant) => applicant.annualIncome));
  const totalNetWorth = sum(applicants.map((applicant) => applicant.financialRecord?.netWorth ?? null));
  const totalPrice = sum(summary.properties.map((property) => property.purchasePrice));
  const totalDeposit = sum(summary.properties.map((property) => property.depositGiven));
  const statementCount = households.filter((household) => household.lead.financialRecord !== null).length;

  let depositShare: string | null = null;
  if (totalPrice && totalDeposit !== null) {
    depositShare = ((totalDeposit / totalPrice) * 100).toFixed(1) + "% of purchase price";
  }

  const taxYears: number[] = [];
  for (const applicant of applicants) {
    if (applicant.taxYear !== null && !taxYears.includes(applicant.taxYear)) taxYears.push(applicant.taxYear);
  }
  taxYears.sort();

  const generatedOn = new Date().toLocaleDateString("en-CA", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // One block per property; with none yet, one block with blanks.
  const propertyRows: (Property | null)[] = summary.properties.length > 0 ? summary.properties : [null];
  const severalProperties = propertyRows.length > 1;

  // With a single tax year it is named once in the column heading, not on every row.
  const sharedTaxYear = taxYears.length === 1 ? taxYears[0] : null;

  const statementTypes = Array.from(new Set(households.map(statementLabel)));
  const sharedStatement = statementTypes.length === 1 ? statementTypes[0] : null;

  const relative = relativeToToday(caseRow.completionDate);
  const addresses = summary.properties.map((property) => property.proposedAddress).join(" · ");

  // Styled after notion.com (see ../notion.com.md): one white sheet, neutral ink, two type sizes
  // apart (the title, then 12-18px), and air instead of boxes.
  return (
    <div className="rise-in mx-auto flex w-full max-w-4xl flex-col print:max-w-none">
      <div className="flex items-center justify-between print:hidden">
        <Link href={"/cases/" + caseId} className="btn btn-ghost -ml-3 !rounded-none text-[var(--color-muted)]">
          ← Back to documents
        </Link>
        <button type="button" onClick={() => window.print()} className="btn btn-primary !rounded-none">
          Download PDF
        </button>
      </div>

      <article className="mt-8 flex flex-col gap-16 print:mt-0 print:gap-4">
        <header>
          <div className="mb-12 overflow-hidden border border-[var(--color-frame)] print:mb-3">
            <SummaryBanner className="block h-56 w-full print:h-36" />
          </div>
          <h1 className="display break-words">{caseRow.caseName}</h1>
          {addresses && <p className="mt-4 text-lg leading-7">{addresses}</p>}
          <p className="text-lg leading-7 text-[var(--color-muted)]">Executive summary, prepared {generatedOn}</p>

          <dl className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4 print:mt-5 print:grid-cols-4">
            <KeyFigure tint="bg-[#e7f1fb]" label="Purchase price" value={money(totalPrice)} />
            <KeyFigure tint="bg-[#fdeedd]" label="Deposit paid" value={money(totalDeposit)} note={depositShare} />
            <KeyFigure tint="bg-[#e3f3ea]" label="Annual income" value={money(totalIncome)} note={`${applicants.length} of ${caseRow.noOfApplicant} applicants`} />
            <KeyFigure
              tint="bg-[#efeafc]"
              label="Net worth"
              value={money(totalNetWorth)}
              note={`${statementCount} statement${statementCount === 1 ? "" : "s"}`}
            />
          </dl>
        </header>

        {/* Every extracted field is listed, with "Not set" where there is none. */}
        <section className="break-inside-avoid">
          <SectionTitle>Transaction</SectionTitle>
          <div className="flex flex-col">
            {propertyRows.map((property, index) => (
              <dl key={property?.propertyId ?? index} className="break-inside-avoid">
                <Detail label={severalProperties ? `Property ${index + 1}` : "Property address"}>
                  {property?.proposedAddress ?? "Not set"}
                </Detail>
                <Detail label="Legal description">{property?.legalAddress ?? "Not set"}</Detail>
                <Detail label="Purchase price">{amount(property?.purchasePrice)}</Detail>
                <Detail label="Deposit paid">{amount(property?.depositGiven)}</Detail>
              </dl>
            ))}
            <dl>
              <Detail label="Completion date">
                {caseRow.completionDate ? formatUtcDateLong(caseRow.completionDate) : "Not set"}
                {relative && <span className="ml-2 text-[var(--color-muted)] print:hidden">{relative}</span>}
              </Detail>
              <Detail label="Requested loan">{amount(caseRow.requestedLoanAmount)}</Detail>
              <Detail label="Servicing cost">{amount(caseRow.serviceCost)}</Detail>
              <Detail label="Applicants">
                {applicants.length} of {caseRow.noOfApplicant}, in {households.length} household
                {households.length === 1 ? "" : "s"}
              </Detail>
              <Detail label="Personal guarantors">
                {guarantors.length === 0 ? (
                  "Not set"
                ) : (
                  <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2 print:grid-cols-2">
                    {guarantors.map((name) => (
                      <li key={name}>{name}</li>
                    ))}
                  </ul>
                )}
              </Detail>
            </dl>
          </div>
        </section>

        <section className="break-inside-avoid">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <SectionTitle>Borrowers</SectionTitle>
            <p className="mb-3 text-sm text-[var(--color-muted)] print:text-xs">
              {[
                sharedStatement && sharedStatement + (households.length > 1 ? "s" : ""),
                sharedTaxYear !== null ? "Annual income from " + formatTaxYear(sharedTaxYear) : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          {households.length === 0 ? (
            <p className="text-sm text-[var(--color-muted)]">No applicants extracted yet.</p>
          ) : (
            <BorrowerTable
              households={households}
              taxYear={sharedTaxYear}
              showStatement={sharedStatement === null}
              totalIncome={totalIncome}
              totalNetWorth={totalNetWorth}
            />
          )}
        </section>

        <footer className="text-sm text-[var(--color-muted)] print:text-xs">
          Figures extracted from the uploaded documents. Annual income is line 15000 total income from the T1 / NOA.
        </footer>
      </article>
    </div>
  );
}

function amount(value: string | null | undefined): string {
  return value === null || value === undefined ? "Not set" : money(value);
}

function KeyFigure({ tint, label, value, note }: { tint: string; label: string; value: string; note?: string | null }) {
  return (
    <div className={"p-4 print:p-3 " + tint}>
      <dt className="text-sm text-[var(--color-muted)]">{label}</dt>
      <dd className="mt-1 text-lg leading-7 font-medium tabular-nums">{value}</dd>
      {note && <dd className="text-sm text-[var(--color-muted)] print:text-xs">{note}</dd>}
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3 text-base font-medium">{children}</h2>;
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(7rem,11rem)_1fr] gap-4 border-b border-[var(--color-line)] py-3 text-sm leading-5 print:py-2">
      <dt className="text-[var(--color-muted)]">{label}</dt>
      <dd className="min-w-0 break-words tabular-nums">{children}</dd>
    </div>
  );
}

// One row per applicant, grouped by household. Combined income and net worth have their own
// columns, spanning everyone on the same statement. Square frame, warm hairline border,
// warm header and totals, no shadow.
function BorrowerTable({
  households,
  taxYear,
  showStatement,
  totalIncome,
  totalNetWorth,
}: {
  households: Household[];
  taxYear: number | null;
  showStatement: boolean;
  totalIncome: number | null;
  totalNetWorth: number | null;
}) {
  const head = "px-2.5 py-3 font-medium whitespace-nowrap text-[var(--color-muted)] first:pl-5 last:pr-5 print:px-2 print:first:pl-3 print:last:pr-3";
  const cell = "px-2.5 py-3 print:px-2 print:py-2";
  const leftEdge = " pl-5 print:pl-3";
  const rightEdge = " pr-5 print:pr-3";
  const number = cell + " text-right whitespace-nowrap tabular-nums";
  const spanned = number + " border-t border-[var(--color-frame)] bg-[#f9f8f7] align-middle text-[15px] font-medium print:text-xs";

  return (
    <div className="border border-[var(--color-frame)]">
      {/* Narrow screens scroll the table sideways rather than shrink it. */}
      <div className="overflow-x-auto print:overflow-visible">
        <table className="w-full min-w-[48rem] border-collapse text-sm print:min-w-0 print:text-xs">
          <thead>
            <tr className="bg-[#f6f5f4]">
              <th className={head + " text-left"}>Applicant</th>
              <th className={head + " text-left"}>Role</th>
              <th className={head + " text-right"}>Credit</th>
              <th className={head + " text-right"}>Annual income</th>
              <th className={head + " text-right"}>Combined income</th>
              <th className={head + " text-right"}>Net worth</th>
            </tr>
          </thead>
          {households.map((household, householdIndex) => {
            const tint = HOUSEHOLD_TINTS[householdIndex % HOUSEHOLD_TINTS.length];
            return (
              <tbody key={household.lead.applicationId} className="break-inside-avoid border-t-2 border-[var(--color-line)]">
                {household.members.map((member, index) => (
                  <tr key={member.applicationId}>
                    <td className={cell + leftEdge + " border-t border-[var(--color-frame)]"}>
                      <span className="flex items-center gap-3">
                        <span
                          aria-hidden="true"
                          className={
                            "flex h-8 w-8 shrink-0 items-center justify-center text-[11px] font-medium print:hidden " +
                            tint
                          }
                        >
                          {initials(member.name)}
                        </span>
                        <span className="font-medium whitespace-nowrap print:whitespace-normal">{member.name}</span>
                      </span>
                    </td>
                    <td className={cell + " border-t border-[var(--color-frame)] whitespace-nowrap text-[var(--color-muted)]"}>
                      {roleLabel(member)}
                    </td>
                    <td className={number + " border-t border-[var(--color-frame)]"}>{member.creditScore ?? "—"}</td>
                    <td className={number + " border-t border-[var(--color-frame)]"}>
                      {money(member.annualIncome)}
                      {taxYear === null && member.taxYear !== null && (
                        <span className="block text-[var(--color-muted)]">{formatTaxYear(member.taxYear)}</span>
                      )}
                    </td>
                    {index === 0 && (
                      <>
                        <td rowSpan={household.members.length} className={spanned}>
                          {money(household.lead.combinedAnnualIncome)}
                        </td>
                        <td rowSpan={household.members.length} className={spanned + rightEdge}>
                          {money(household.lead.financialRecord?.netWorth)}
                          {showStatement && (
                            <span className="block text-sm font-normal text-[var(--color-muted)] print:text-xs">
                              {statementLabel(household)}
                            </span>
                          )}
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            );
          })}
          <tfoot>
            <tr className="border-t border-[var(--color-line)] bg-[#f6f5f4] font-medium">
              <td className={cell + leftEdge + " py-4"} colSpan={4}>
                Total
              </td>
              <td className={number + " py-4 text-[15px] print:text-xs"}>{money(totalIncome)}</td>
              <td className={number + rightEdge + " py-4 text-[15px] print:text-xs"}>{money(totalNetWorth)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
