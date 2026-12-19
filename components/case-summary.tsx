"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { CaseSidebar } from "@/components/case-outline";
import { ApiError, errorMessage, getExecutiveSummary } from "@/lib/api";
import {
  ASSIGNMENT_ROLE_LABELS,
  DEAL_TYPE_LABELS,
  PURCHASE_TYPE_LABELS,
  TRANSACTION_TYPE_LABELS,
  formatCad,
  formatTaxYear,
  formatUtcDateLong,
  formatValuation,
  sumAmounts,
  valuationAmount,
} from "@/lib/format";
import type { ApplicantSummary, ExecutiveSummary, Property } from "@/lib/types";
import summaryPhoto from "@/public/images/summary-home-evening.jpg";

// The page follows the broker's Word template for an executive summary: a cover page (the request,
// the property and three loan figures), then General information, Property details and Borrower
// information. A field the case data does not hold yet reads "Not set".

const NOT_SET = "Not set";

// Whole-dollar amounts drop the ".00"; anything with cents keeps them.
function money(value: string | number | null | undefined): string {
  return formatCad(value).replace(/\.00$/, "");
}

function amount(value: string | null | undefined): string {
  return value === null || value === undefined ? NOT_SET : money(value);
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

// ["A"] -> "A", ["A", "B"] -> "A and B", ["A", "B", "C"] -> "A, B and C".
function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
}

// The template's client line: "They have a combined annual income of … and a combined net worth of …".
function clientFigures(household: Household): string {
  const combined = household.members.length > 1 ? "combined " : "";
  const income = household.lead.combinedAnnualIncome;
  const netWorth = household.lead.financialRecord?.netWorth ?? null;
  const incomeText = income === null ? `${combined}annual income not set` : `${combined}annual income of ${money(income)}`;
  const worthText = netWorth === null ? `${combined}net worth not set` : `${combined}net worth of ${money(netWorth)}`;
  const text = `${incomeText} and ${worthText}.`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// 0.4545 -> "45.5%", 0.45 -> "45%".
function percent(ratio: number): string {
  return Number((ratio * 100).toFixed(1)) + "%";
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
  const properties = summary.properties;
  const households = buildHouseholds(applicants);
  // A refinance has no purchase contract, so no price or deposit to show.
  const isRefinance = caseRow.transactionType === "REFINANCE";

  // Personal guarantors are listed household by household, like the borrower table.
  const guarantors = households.flatMap((household) => household.members.map((member) => member.name));

  // Loan to value: the requested loan against the valuation. Only when every property has a
  // valuation: a TBC property would make the ratio look lower than it is.
  const valuations = properties.map((property) => valuationAmount(property.valuation));
  const totalValuation = valuations.includes(null) ? null : sumAmounts(valuations.map((value) => String(value)));
  const requestedLoan = caseRow.requestedLoanAmount === null ? null : Number(caseRow.requestedLoanAmount);
  const ltv = requestedLoan !== null && totalValuation ? percent(requestedLoan / totalValuation) + " of valuation" : null;

  // On an assignment, who hands the contract over and who takes it.
  const isAssignment = caseRow.purchaseType === "ASSIGNMENT";
  const assignors = applicants.filter((applicant) => applicant.assignmentRole === "ASSIGNOR").map((applicant) => applicant.name);
  const assignees = applicants.filter((applicant) => applicant.assignmentRole === "ASSIGNEE").map((applicant) => applicant.name);

  const taxYears = Array.from(new Set(applicants.flatMap((applicant) => (applicant.taxYear === null ? [] : [applicant.taxYear])))).sort();

  const transaction = caseRow.transactionType ? TRANSACTION_TYPE_LABELS[caseRow.transactionType] : null;
  const dealChips: string[] = [];
  if (caseRow.dealType) dealChips.push(DEAL_TYPE_LABELS[caseRow.dealType]);
  if (caseRow.purchaseType === "ASSIGNMENT") dealChips.push(PURCHASE_TYPE_LABELS.ASSIGNMENT);

  const generatedOn = new Date().toLocaleDateString("en-CA", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const relative = relativeToToday(caseRow.completionDate);

  // One value per property; with several, each line names its property.
  function perProperty(read: (property: Property) => React.ReactNode): React.ReactNode {
    if (properties.length === 0) return NOT_SET;
    if (properties.length === 1) return read(properties[0]);
    return (
      <ul className="flex flex-col gap-1">
        {properties.map((property, index) => (
          <li key={property.propertyId}>
            <span className="text-[var(--color-muted)]">Property {index + 1}: </span>
            {read(property)}
          </li>
        ))}
      </ul>
    );
  }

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

      <article className="paper rise-in mx-auto flex max-w-[52rem] flex-col px-6 pt-8 pb-10 sm:px-14 sm:pt-12 sm:pb-12">
        {/* ---------- Cover: the request, the property and the three loan figures. In the PDF the
            general information follows straight on, so the first page is not left half empty. ---------- */}
        <section className="flex flex-col">
          <div className="flex items-center justify-between gap-4 border-b border-[var(--color-line)] pb-5 print:pb-3">
            <Mark />
            <p className="text-right text-xs leading-5 text-[var(--color-muted)]">
              <span className="block font-medium text-[var(--color-ink)]">{caseRow.caseName}</span>
              Prepared {generatedOn}
            </p>
          </div>

          <div className="mt-12 print:mt-10">
            <h1 className="summary-title break-words">Request for Financing{transaction ? ": " + transaction : ""}</h1>
            {dealChips.length > 0 && (
              <p className="mt-4 flex flex-wrap gap-1.5">
                {dealChips.map((label) => (
                  <span key={label} className="chip">
                    {label}
                  </span>
                ))}
              </p>
            )}
          </div>

          <div className="mt-10 print:mt-8">
            <p className="text-xs font-medium tracking-[0.08em] text-[var(--color-muted)] uppercase">
              {properties.length > 1 ? "Properties located at" : "Property located at"}
            </p>
            {properties.length === 0 ? (
              <p className="mt-2 text-lg text-[var(--color-muted)]">{NOT_SET}</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-1">
                {properties.map((property) => (
                  <li key={property.propertyId} className="text-xl leading-8 text-[var(--color-ink)] print:text-lg">
                    {property.proposedAddress}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="mt-10 text-2xl font-medium tracking-[-0.02em] print:mt-8">Executive Summary</p>

          <dl className="cover-figures mt-10 grid grid-cols-1 border border-[var(--color-frame)] sm:grid-cols-3 print:mt-6 print:grid-cols-3">
            <CoverFigure tint="bg-deep-blue" label="LTV" value={ltv} />
            <CoverFigure tint="bg-deep-orange" label="Type of Mortgage Requested" value={null} />
            <CoverFigure tint="bg-deep-green" label="Requested Loan Amount" value={requestedLoan === null ? null : money(requestedLoan)} />
          </dl>
        </section>

        {/* ---------- General information ---------- */}
        <section className="mt-16 print:mt-10">
          <SectionHeading>General information</SectionHeading>

          <Statement label="Purpose">{NOT_SET}</Statement>

          <div className="mt-6 break-inside-avoid">
            <h3 className="text-sm font-semibold">Clients</h3>
            {households.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--color-muted)]">No applicants extracted yet.</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-3 text-sm leading-6">
                {households.map((household) => (
                  <li key={household.lead.applicationId}>
                    <span className="font-medium">{joinNames(household.members.map((member) => member.name))}.</span>{" "}
                    {clientFigures(household)}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Statement label="Exit strategy">{NOT_SET}</Statement>

          <table className="summary-table mt-8 w-full border-collapse border border-[var(--color-frame)] text-sm print:text-xs">
            <tbody>
              <InfoRow label="Property Located At">{perProperty((property) => property.proposedAddress)}</InfoRow>
              <InfoRow label="Legal Address">{perProperty((property) => property.legalAddress ?? NOT_SET)}</InfoRow>
              <InfoRow label="Borrower Company">{NOT_SET}</InfoRow>
              <InfoRow label="Corporate Guarantors">{NOT_SET}</InfoRow>
              <InfoRow label="Personal Guarantors">
                {guarantors.length === 0 ? (
                  NOT_SET
                ) : (
                  <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2 print:grid-cols-2 print:gap-y-0.5">
                    {guarantors.map((name) => (
                      <li key={name}>{name}</li>
                    ))}
                  </ul>
                )}
              </InfoRow>
              {isAssignment && (
                <>
                  <InfoRow label="Assignor">{assignors.length === 0 ? NOT_SET : joinNames(assignors)}</InfoRow>
                  <InfoRow label="Assignee">{assignees.length === 0 ? NOT_SET : joinNames(assignees)}</InfoRow>
                </>
              )}
              {!isRefinance && (
                <>
                  <InfoRow label="Purchase Price">{perProperty((property) => amount(property.purchasePrice))}</InfoRow>
                  <InfoRow label="Deposit Paid">{perProperty((property) => amount(property.depositGiven))}</InfoRow>
                </>
              )}
              <InfoRow label="Expected Valuation">
                {perProperty((property) =>
                  valuationAmount(property.valuation) === null
                    ? formatValuation(property.valuation)
                    : formatValuation(property.valuation) + " (appraised value)",
                )}
              </InfoRow>
              <InfoRow label="Valuation Method">{NOT_SET}</InfoRow>
              <InfoRow label="Servicing Cost">{amount(caseRow.serviceCost)}</InfoRow>
              <InfoRow label="Requested Loan Amount">{amount(caseRow.requestedLoanAmount)}</InfoRow>
              <InfoRow label="LTV of Proposed Loan">{ltv ?? NOT_SET}</InfoRow>
              <InfoRow label="Completion Date">
                {caseRow.completionDate ? formatUtcDateLong(caseRow.completionDate) : NOT_SET}
                {relative && <span className="ml-2 text-[var(--color-muted)] print:hidden">{relative}</span>}
              </InfoRow>
            </tbody>
          </table>
        </section>

        {/* ---------- Property details ---------- */}
        <section className="mt-14 break-inside-avoid print:mt-8">
          <SectionHeading>Property details</SectionHeading>
          <div className="flex flex-col gap-5">
            {(properties.length > 0 ? properties : [null]).map((property, index) => (
              <dl key={property?.propertyId ?? index} className="text-sm print:text-xs">
                {properties.length > 1 && <p className="mb-1 font-medium">Property {index + 1}</p>}
                <Detail label="Property Address">{property?.proposedAddress ?? NOT_SET}</Detail>
                <Detail label="Size of Property">{NOT_SET}</Detail>
                <Detail label="Zoning">{NOT_SET}</Detail>
              </dl>
            ))}
          </div>
        </section>

        {/* ---------- Borrower information ---------- */}
        <section className="mt-14 print:mt-8">
          <SectionHeading>Borrower information</SectionHeading>
          {households.length === 0 ? (
            <p className="text-sm text-[var(--color-muted)]">No applicants extracted yet.</p>
          ) : (
            <BorrowerTable households={households} />
          )}
          <p className="mt-5 text-sm font-medium print:text-xs">
            A copy of the credit bureau will be provided to lenders registered with Filogix, as per the new guidelines.
          </p>
        </section>

        <section className="mt-10 break-inside-avoid text-sm print:mt-6 print:text-xs">
          <p className="font-medium">
            Link to attachments: <span className="font-normal text-[var(--color-muted)]">{NOT_SET}</span>
          </p>
          <ul className="mt-2 flex flex-col gap-1 text-[var(--color-ink-2)]">
            <li>Client Specific Details – Applications, ID, PNW and Notice of Assessments</li>
            <li>Company Details – Incorporation Documents and Org Chart</li>
            <li>Property Details – Contract of Purchase and Sale with Addendums</li>
          </ul>
        </section>

        <footer className="mt-12 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-t border-[var(--color-line)] pt-5 text-xs leading-5 text-[var(--color-muted)] print:mt-8 print:pt-3">
          <div className="max-w-md">
            <p className="print:hidden">
              <span className="font-medium text-[var(--color-ink-2)]">CONFIDENTIAL INFORMATION.</span> This transmission and any
              associated attachments are only for the use of the intended individuals.
            </p>
            <p className="mt-1 print:mt-0">
              Figures extracted from the uploaded documents. Annual income is line 15000 total income from the
              {taxYears.length === 1 ? " " + formatTaxYear(taxYears[0]) : " T1 / NOA"}.
            </p>
          </div>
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

// A cover-page figure: a thin colour rule on top, then label and value.
function CoverFigure({ tint, label, value }: { tint: string; label: string; value: string | null }) {
  return (
    <div className="key-cell relative px-4 pt-5 pb-4 print:px-3 print:pt-3.5 print:pb-3">
      <span aria-hidden="true" className={"absolute inset-x-0 top-0 h-[3px] " + tint} />
      <dt className="text-xs text-[var(--color-muted)]">{label}</dt>
      <dd className="mt-1.5 text-[20px] leading-7 font-semibold tracking-[-0.02em] tabular-nums print:text-base">
        {value ?? <span className="font-normal text-[var(--color-faint)]">{NOT_SET}</span>}
      </dd>
    </div>
  );
}

// "GENERAL INFORMATION", as the template's section headings.
function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-4 border-b border-[var(--color-ink)] pb-2 text-sm font-semibold tracking-[0.08em] uppercase print:mb-3 print:text-xs print:break-after-avoid">
      {children}
    </h2>
  );
}

// A labelled paragraph of the general information ("Purpose", "Exit strategy").
function Statement({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mt-6 text-sm leading-6 break-inside-avoid first:mt-0">
      <h3 className="font-semibold">{label}</h3>
      <p className="mt-1 text-[var(--color-muted)]">{children}</p>
    </div>
  );
}

// One row of the general information table: the label in a warm cell, the value beside it.
// In the PDF the table may split across pages, but never inside a row.
function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <tr className="border-t border-[var(--color-frame)] break-inside-avoid first:border-t-0">
      <th
        scope="row"
        className="w-[11rem] bg-[#f9f8f7] px-4 py-3 text-left align-top font-medium whitespace-nowrap text-[var(--color-ink-2)] print:w-[9.5rem] print:px-3 print:py-[5px]"
      >
        {label}:
      </th>
      <td className="px-4 py-3 align-top break-words tabular-nums print:px-3 print:py-[5px]">{children}</td>
    </tr>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(7rem,11rem)_1fr] gap-4 border-b border-[var(--color-line)] py-2.5 leading-5 print:py-[5px]">
      <dt className="text-[var(--color-muted)]">{label}:</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

// The template's borrower table: client, credit score, each person's own annual income, and one
// combined net worth cell spanning everyone on the same statement.
function BorrowerTable({ households }: { households: Household[] }) {
  const head = "px-4 py-3 font-medium text-[var(--color-muted)] print:px-3 print:py-2";
  const cell = "border-t border-[var(--color-frame)] px-4 py-3 print:px-3 print:py-2";

  return (
    // Four columns fit any width once long names and the headings may wrap, so no scroll wrapper.
    <table className="summary-table w-full border-collapse border border-[var(--color-frame)] text-sm print:text-xs">
      <thead>
        <tr className="bg-[#f6f5f4]">
          <th className={head + " text-left"}>Client</th>
          <th className={head + " text-right"}>Credit Score</th>
          <th className={head + " text-right"}>Annual Income</th>
          <th className={head + " text-right"}>Combined Net Worth</th>
        </tr>
      </thead>
      {households.map((household) => (
        <tbody key={household.lead.applicationId} className="break-inside-avoid border-t-2 border-[var(--color-line)]">
          {household.members.map((member, index) => (
            <tr key={member.applicationId}>
              <td className={cell}>
                <span className="font-medium">{member.name}</span>
                {member.assignmentRole && (
                  <span className="chip ml-2 align-middle">{ASSIGNMENT_ROLE_LABELS[member.assignmentRole]}</span>
                )}
              </td>
              <td className={cell + " text-right tabular-nums"}>{member.creditScore ?? NOT_SET}</td>
              <td className={cell + " text-right tabular-nums"}>
                {amount(member.annualIncome)}
                {member.annualIncome !== null && member.taxYear !== null && (
                  <span className="block text-xs text-[var(--color-muted)]">{formatTaxYear(member.taxYear)}</span>
                )}
              </td>
              {index === 0 && (
                <td
                  rowSpan={household.members.length}
                  className={cell + " border-l bg-[#f9f8f7] text-right align-middle font-medium whitespace-nowrap tabular-nums"}
                >
                  {amount(household.lead.financialRecord?.netWorth)}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      ))}
    </table>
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
