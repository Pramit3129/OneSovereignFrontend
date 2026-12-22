// General information: the same for every loan type.

import { formatRatio, formatUtcDateLong, formatValuation } from "@/lib/format";
import { ltvBasis } from "@/lib/loan-words";
import type { ExecutiveSummary, LoanFigures, SummaryProperty } from "@/lib/types";

import { buildHouseholds, clientFigures, joinNames } from "./households";
import { amount, InfoRow, InfoTable, NOT_SET, PerProperty, SectionHeading, Statement } from "./parts";
import { builtPurpose } from "./purpose";

// "66.9% of appraised value", saying so when mortgages that stay are part of it.
function combinedLtv(figures: LoanFigures): string {
  if (figures.ltvOfValue === null) return NOT_SET;
  const text = `${formatRatio(figures.ltvOfValue)} of ${ltvBasis(figures.valueBasis)}`;
  if (Number(figures.stayingMortgages ?? 0) > 0) return text + ", including the mortgages that stay in place";
  return text;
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

export function General({ summary }: { summary: ExecutiveSummary }) {
  const { figures, properties, applicants, template } = summary;
  const caseRow = summary.case;
  const households = buildHouseholds(applicants);
  const construction = template === "CONSTRUCTION" || template === "CONSTRUCTION_REFINANCE";

  // Borrowers are listed household by household, like the borrower table.
  const names = households.flatMap((household) => household.members.map((member) => member.name));
  const isAssignment = caseRow.purchaseType === "ASSIGNMENT";
  const assignors = applicants.filter((applicant) => applicant.assignmentRole === "ASSIGNOR").map((applicant) => applicant.name);
  const assignees = applicants.filter((applicant) => applicant.assignmentRole === "ASSIGNEE").map((applicant) => applicant.name);
  const relative = relativeToToday(caseRow.completionDate);

  // Construction figures use the value without GST, so both are shown when it was included.
  function asCompleted(property: SummaryProperty): string {
    const value = amount(property.asCompletedValue);
    if (construction && property.asCompletedIncludesGst && property.asCompletedValue !== null) {
      return `${value} including GST · ${amount(property.asCompletedExGst)} excluding GST`;
    }
    return value;
  }

  return (
    <section className="mt-16 print:mt-10">
      <SectionHeading>General information</SectionHeading>

      <Statement label="Purpose">{caseRow.purpose || builtPurpose(summary) || NOT_SET}</Statement>
      <Statement label="Use of funds">{caseRow.useOfFunds || NOT_SET}</Statement>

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

      <Statement label="Exit strategy">{caseRow.exitStrategy || NOT_SET}</Statement>

      <div className="mt-8">
        <InfoTable>
          <InfoRow label="Property Located At">
            <PerProperty properties={properties} read={(property) => property.proposedAddress} />
          </InfoRow>
          <InfoRow label="Legal Address">
            <PerProperty properties={properties} read={(property) => property.legalAddress ?? NOT_SET} />
          </InfoRow>
          <InfoRow label="Valuation As Is">
            <PerProperty
              properties={properties}
              read={(property) => (property.valuation === "TBC" ? formatValuation(property.valuation) : amount(property.valuation))}
            />
          </InfoRow>
          <InfoRow label="Valuation As Completed">
            <PerProperty properties={properties} read={asCompleted} />
          </InfoRow>
          <InfoRow label="Valuation Method">
            <PerProperty properties={properties} read={(property) => (property.appraiser ? "Appraisal by " + property.appraiser : NOT_SET)} />
          </InfoRow>
          <InfoRow label="Company Name">{caseRow.companyName || NOT_SET}</InfoRow>
          <InfoRow label="Borrowers">{names.length === 0 ? NOT_SET : joinNames(names)}</InfoRow>
          {isAssignment && (
            <>
              <InfoRow label="Assignor">{assignors.length === 0 ? NOT_SET : joinNames(assignors)}</InfoRow>
              <InfoRow label="Assignee">{assignees.length === 0 ? NOT_SET : joinNames(assignees)}</InfoRow>
            </>
          )}
          <InfoRow label="Requested Loan Amount">{amount(figures.loanAmount)}</InfoRow>
          <InfoRow label="Combined LTV">{combinedLtv(figures)}</InfoRow>
          <InfoRow label="Closing Date">
            {caseRow.completionDate ? formatUtcDateLong(caseRow.completionDate) : NOT_SET}
            {relative && <span className="ml-2 text-[var(--color-muted)] print:hidden">{relative}</span>}
          </InfoRow>
        </InfoTable>
      </div>
    </section>
  );
}
