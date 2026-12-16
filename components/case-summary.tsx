"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { CaseSidebar } from "@/components/case-outline";
import { ApiError, errorMessage, getExecutiveSummary } from "@/lib/api";
import { formatCad, formatTaxYear, formatUtcDateLong } from "@/lib/format";
import type { ApplicantSummary, ExecutiveSummary, Property } from "@/lib/types";
import summaryPhoto from "@/public/images/summary-home-evening.jpg";

// Whole-dollar amounts drop the ".00"; anything with cents keeps them.
function money(value: string | number | null | undefined): string {
  return formatCad(value).replace(/\.00$/, "");
}

// Each household keeps one deep colour for its applicants' initials.
const HOUSEHOLD_TINTS = ["bg-deep-blue", "bg-deep-orange", "bg-deep-violet", "bg-deep-green", "bg-deep-crimson"];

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
      <Desk caseId={caseId}>
        <div className="paper mx-auto flex max-w-[52rem] flex-col items-start gap-4 px-6 py-10 sm:px-14">
          <p className="text-red-700">{loadError}</p>
          <Link href="/#cases" className="btn btn-secondary btn-sm">
            Back to cases
          </Link>
        </div>
      </Desk>
    );
  }

  if (!summary) {
    return (
      <Desk caseId={caseId}>
        <PaperSkeleton />
      </Desk>
    );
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

  // Two layers. The paper in the middle is the document: it is exactly what prints, so it holds
  // only the figures and the OneSovereign mark. Everything around it (sidebar, toolbar, cover photo,
  // the desk) is the app, and is hidden from the PDF.
  return (
    <Desk caseId={caseId} caseName={caseRow.caseName} cover>
      <div className="summary-toolbar sticky top-14 z-20 -mx-4 mb-8 flex items-center gap-3 lg:mb-14 px-4 py-2.5 sm:-mx-8 sm:px-8 lg:top-0 print:hidden">
        <Link
          href={"/cases/" + caseId}
          className="group flex min-w-0 items-center gap-2 rounded-full py-1.5 pr-3 pl-2 text-sm text-[var(--color-ink-2)] transition-colors hover:bg-black/5"
        >
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true" className="shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5">
            <path d="M10 3.5 5.5 8l4.5 4.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="truncate font-medium">{caseRow.caseName}</span>
          <span className="hidden text-[var(--color-faint)] sm:inline">/ Executive summary</span>
        </Link>
        <span className="ml-auto hidden text-xs text-[var(--color-muted)] sm:inline">A4 PDF · what you see below</span>
        <button type="button" onClick={() => window.print()} className="btn btn-primary btn-sm group ml-auto shrink-0 sm:ml-0">
          <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true" className="transition-transform duration-200 group-hover:translate-y-px">
            <path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Download PDF
        </button>
      </div>

      <article className="paper rise-in mx-auto flex max-w-[52rem] flex-col gap-12 px-6 pt-8 pb-10 sm:px-14 sm:pt-12 sm:pb-12 print:gap-4">
        {/* Letterhead */}
        <div className="flex items-center justify-between gap-4 border-b border-[var(--color-line)] pb-5 print:pb-3">
          <Mark />
          <p className="text-right text-xs leading-5 text-[var(--color-muted)]">
            <span className="block font-medium text-[var(--color-ink)]">Executive summary</span>
            Prepared {generatedOn}
          </p>
        </div>

        <header className="-mt-2 print:-mt-1">
          <h1 className="summary-title break-words">{caseRow.caseName}</h1>
          {addresses && <p className="mt-3 text-lg leading-7 text-[var(--color-ink-2)] print:text-base">{addresses}</p>}

          <dl className="mt-8 grid grid-cols-2 border border-[var(--color-frame)] sm:grid-cols-4 print:mt-4 print:grid-cols-4">
            <KeyFigure tint="bg-deep-blue" label="Purchase price" value={money(totalPrice)} />
            <KeyFigure tint="bg-deep-orange" label="Deposit paid" value={money(totalDeposit)} note={depositShare} />
            <KeyFigure
              tint="bg-deep-green"
              label="Annual income"
              value={money(totalIncome)}
              note={`${applicants.length} of ${caseRow.noOfApplicant} applicants`}
            />
            <KeyFigure
              tint="bg-deep-violet"
              label="Net worth"
              value={money(totalNetWorth)}
              note={`${statementCount} statement${statementCount === 1 ? "" : "s"}`}
            />
          </dl>
        </header>

        {/* Every extracted field is listed, with "Not set" where there is none. */}
        <section className="break-inside-avoid">
          <SectionTitle number={1}>Transaction</SectionTitle>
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
                  <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2 print:grid-cols-2 print:gap-y-0.5">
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
            <SectionTitle number={2}>Borrowers</SectionTitle>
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

        <footer className="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-t border-[var(--color-line)] pt-5 text-xs leading-5 text-[var(--color-muted)] print:mt-0 print:pt-3">
          <p className="max-w-md">
            Figures extracted from the uploaded documents. Annual income is line 15000 total income from the T1 / NOA.
          </p>
          <span className="flex items-center gap-1.5 text-[var(--color-ink-2)]">
            Prepared with <Mark small />
          </span>
        </footer>
      </article>

      <p className="mt-5 flex items-center justify-center gap-2 text-xs text-[var(--color-muted)] print:hidden">
        <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
          <path d="M4 1.75h5.5L12.5 4.75v9.5h-8.5z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M9.25 1.75v3.25h3.25" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
        </svg>
        The sheet above is exactly what the PDF contains.
      </p>
    </Desk>
  );
}

// The app around the paper: the cases sidebar, a warm desk and, on screen only, the cover photo.
function Desk({
  caseId,
  caseName,
  cover = false,
  children,
}: {
  caseId: string;
  caseName?: string;
  cover?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="lg:grid lg:min-h-screen lg:grid-cols-[16.5rem_minmax(0,1fr)] print:block">
      <CaseSidebar caseId={caseId} caseName={caseName} />
      <div className="summary-desk relative min-w-0 px-4 pb-24 sm:px-8 print:bg-none print:p-0">
        {cover && (
          <div aria-hidden="true" className="summary-cover pointer-events-none absolute inset-x-0 top-0 h-96 overflow-hidden print:hidden">
            <Image src={summaryPhoto} alt="" fill loading="eager" placeholder="blur" sizes="(min-width: 1024px) 80vw, 100vw" className="object-cover object-[50%_58%]" />
          </div>
        )}
        <div className={"relative " + (cover ? "" : "pt-10 lg:pt-14 print:pt-0")}>{children}</div>
      </div>
    </div>
  );
}

function PaperSkeleton() {
  return (
    <div className="paper mx-auto flex max-w-[52rem] flex-col gap-6 px-6 py-10 sm:px-14" aria-label="Loading summary">
      <div className="flex justify-between border-b border-[var(--color-line)] pb-5">
        <span className="skeleton h-6 w-32" />
        <span className="skeleton h-6 w-24" />
      </div>
      <span className="skeleton h-12 w-64" />
      <span className="skeleton h-5 w-80" />
      <span className="skeleton h-24 w-full" />
      <span className="skeleton h-64 w-full" />
    </div>
  );
}

// The OneSovereign mark: it stays on the paper, so it is in every PDF.
function Mark({ small = false }: { small?: boolean }) {
  return (
    <span className={"flex items-center font-semibold tracking-[-0.01em] text-[var(--color-ink)] " + (small ? "gap-1.5 text-xs" : "gap-2 text-[15px]")}>
      <span
        aria-hidden="true"
        className={
          "flex items-center justify-center bg-black font-semibold text-white " +
          (small ? "h-4 w-4 rounded-[4px] text-[9px]" : "h-6 w-6 rounded-[7px] text-[11px]")
        }
      >
        O
      </span>
      OneSovereign
    </span>
  );
}

function amount(value: string | null | undefined): string {
  return value === null || value === undefined ? "Not set" : money(value);
}

// A figure cell: a thin household-style colour rule on top, then label, value and note.
function KeyFigure({ tint, label, value, note }: { tint: string; label: string; value: string; note?: string | null }) {
  return (
    <div className="key-cell relative px-4 pt-5 pb-4 print:px-3 print:pt-3.5 print:pb-3">
      <span aria-hidden="true" className={"absolute inset-x-0 top-0 h-[3px] " + tint} />
      <dt className="text-xs text-[var(--color-muted)]">{label}</dt>
      <dd className="mt-1.5 text-[22px] leading-7 font-semibold tracking-[-0.02em] tabular-nums print:text-lg">{value}</dd>
      {note && <dd className="mt-0.5 text-xs text-[var(--color-muted)]">{note}</dd>}
    </div>
  );
}

function SectionTitle({ number, children }: { number: number; children: React.ReactNode }) {
  return (
    <h2 className="mb-3 flex items-baseline gap-2.5 text-base font-medium">
      <span className="text-xs text-[var(--color-faint)] tabular-nums">{String(number).padStart(2, "0")}</span>
      {children}
    </h2>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(7rem,11rem)_1fr] gap-4 border-b border-[var(--color-line)] py-3 text-sm leading-5 print:py-[5px] print:text-xs">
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
        <table className="w-full min-w-[40rem] border-collapse text-sm print:min-w-0 print:text-xs">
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
                            "flex h-8 w-8 shrink-0 items-center justify-center text-[11px] font-medium text-white print:hidden " +
                            tint
                          }
                        >
                          {initials(member.name)}
                        </span>
                        <span className="font-medium">{member.name}</span>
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
