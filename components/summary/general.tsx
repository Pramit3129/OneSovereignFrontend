// General information: the same for every loan type.

import { formatRatio, formatUtcDateLong, formatValuation } from "@/lib/format";
import { ltvBasis } from "@/lib/loan-words";
import type { ExecutiveSummary, LoanFigures, SummaryProperty } from "@/lib/types";

import { Editable, useEditing } from "./editable";
import { buildHouseholds, clientFigures, joinNames } from "./households";
import { LoanValue } from "./loan-value";
import { amount, InfoTable, isEmpty, NOT_SET, propertyRow, type Row, SectionHeading, Statement, useShownRows } from "./parts";
import { builtPurpose } from "./purpose";
import { caseRecord, isConstructionTemplate, propertyRecord } from "./records";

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
  const editing = useEditing();
  const households = buildHouseholds(applicants);
  const construction = isConstructionTemplate(template);
  const purpose = caseRow.purpose || builtPurpose(summary);

  // Borrowers are listed household by household, like the borrower table.
  const names = households.flatMap((household) => household.members.map((member) => member.name));
  const isAssignment = caseRow.purchaseType === "ASSIGNMENT";
  const assignors = applicants.filter((applicant) => applicant.assignmentRole === "ASSIGNOR").map((applicant) => applicant.name);
  const assignees = applicants.filter((applicant) => applicant.assignmentRole === "ASSIGNEE").map((applicant) => applicant.name);
  const relative = relativeToToday(caseRow.completionDate);

  // Construction figures use the value without GST, so both are shown when it was included.
  function asCompleted(property: SummaryProperty): React.ReactNode {
    let value = amount(property.asCompletedValue);
    if (construction && property.asCompletedIncludesGst && property.asCompletedValue !== null) {
      value = `${value} including GST`;
      if (property.asCompletedExGst !== null) value += ` · ${amount(property.asCompletedExGst)} excluding GST`;
    }
    const names = construction ? ["asCompletedValue", "asCompletedIncludesGst"] : ["asCompletedValue"];
    return (
      <Editable record={propertyRecord(property)} names={names}>
        {value}
      </Editable>
    );
  }

  // One value of one property, clickable in edit mode.
  function ofProperty(property: SummaryProperty, name: string, value: React.ReactNode) {
    return (
      <Editable record={propertyRecord(property)} names={[name]}>
        {value}
      </Editable>
    );
  }

  function ofCase(name: string, value: React.ReactNode) {
    return (
      <Editable record={caseRecord(caseRow)} names={[name]}>
        {value}
      </Editable>
    );
  }

  const allRows: Row[] = [
    propertyRow(
      "Property Located At",
      properties,
      (property) => property.proposedAddress,
      (property) => ofProperty(property, "proposedAddress", property.proposedAddress),
    ),
    propertyRow(
      "Legal Address",
      properties,
      (property) => property.legalAddress,
      (property) => ofProperty(property, "legalAddress", property.legalAddress ?? NOT_SET),
    ),
    // "TBC" is a statement ("to be confirmed"), so it counts as set.
    propertyRow(
      "Valuation As Is",
      properties,
      (property) => property.valuation,
      (property) =>
        ofProperty(property, "valuation", property.valuation === "TBC" ? formatValuation(property.valuation) : amount(property.valuation)),
    ),
    propertyRow("Valuation As Completed", properties, (property) => property.asCompletedValue, asCompleted),
    propertyRow(
      "Valuation Method",
      properties,
      (property) => property.appraiser,
      (property) => ofProperty(property, "appraiser", property.appraiser ? "Appraisal by " + property.appraiser : NOT_SET),
    ),
    { label: "Company Name", empty: isEmpty(caseRow.companyName), content: ofCase("companyName", caseRow.companyName || NOT_SET) },
    { label: "Borrowers", empty: isEmpty(names), content: names.length === 0 ? NOT_SET : joinNames(names) },
  ];
  if (isAssignment) {
    allRows.push(
      { label: "Assignor", empty: isEmpty(assignors), content: assignors.length === 0 ? NOT_SET : joinNames(assignors) },
      { label: "Assignee", empty: isEmpty(assignees), content: assignees.length === 0 ? NOT_SET : joinNames(assignees) },
    );
  }
  allRows.push(
    {
      label: "Requested Loan Amount",
      empty: isEmpty(figures.loanAmount),
      content: <LoanValue summary={summary}>{amount(figures.loanAmount)}</LoanValue>,
    },
    {
      label: "Combined LTV",
      empty: isEmpty(figures.ltvOfValue),
      content: <LoanValue summary={summary}>{combinedLtv(figures)}</LoanValue>,
    },
    {
      label: "Closing Date",
      empty: isEmpty(caseRow.completionDate),
      content: (
        <Editable record={caseRecord(caseRow)} names={["completionDate"]}>
          {caseRow.completionDate ? formatUtcDateLong(caseRow.completionDate) : NOT_SET}
          {relative && <span className="ml-2 text-[var(--color-muted)] print:hidden">{relative}</span>}
        </Editable>
      ),
    },
  );
  const rows = useShownRows(allRows);

  const hasText = !isEmpty(purpose) || !isEmpty(caseRow.useOfFunds) || !isEmpty(caseRow.exitStrategy);
  if (!editing && !hasText && households.length === 0 && rows.length === 0) return null;

  return (
    <section className="mt-16 print:mt-10">
      <SectionHeading>General information</SectionHeading>

      <Statement label="Purpose" empty={isEmpty(purpose)}>
        <Editable record={caseRecord(caseRow, { purpose })} names={["purpose"]}>
          {purpose || NOT_SET}
        </Editable>
      </Statement>
      <Statement label="Use of funds" empty={isEmpty(caseRow.useOfFunds)}>
        {ofCase("useOfFunds", caseRow.useOfFunds || NOT_SET)}
      </Statement>

      {(editing || households.length > 0) && (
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
      )}

      <Statement label="Exit strategy" empty={isEmpty(caseRow.exitStrategy)}>
        {ofCase("exitStrategy", caseRow.exitStrategy || NOT_SET)}
      </Statement>

      {rows.length > 0 && (
        <div className="mt-8 [h2+&]:mt-0">
          <InfoTable rows={rows} />
        </div>
      )}
    </section>
  );
}
