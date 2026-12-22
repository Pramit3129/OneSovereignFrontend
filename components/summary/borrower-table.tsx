import { ASSIGNMENT_ROLE_LABELS, formatTaxYear } from "@/lib/format";
import type { ApplicantSummary } from "@/lib/types";

import { buildHouseholds } from "./households";
import { amount, NOT_SET, SectionHeading } from "./parts";

// The template's borrower table: client, credit score, each person's own annual income, and one
// net worth cell spanning everyone on the same statement.
export function BorrowerTable({ applicants }: { applicants: ApplicantSummary[] }) {
  const households = buildHouseholds(applicants);
  const combined = households.some((household) => household.members.length > 1);
  const head = "px-2 py-3 font-medium text-[var(--color-muted)] sm:px-4 print:px-3 print:py-2";
  const cell = "border-t border-[var(--color-frame)] px-2 py-3 sm:px-4 print:px-3 print:py-2";

  return (
    <section className="mt-14 print:mt-8">
      <SectionHeading>Borrower information</SectionHeading>
      {households.length === 0 ? (
        <p className="text-sm text-[var(--color-muted)]">No applicants extracted yet.</p>
      ) : (
        // Four columns fit any width once long names and the headings may wrap, so no scroll wrapper.
        <table className="summary-table w-full border-collapse border border-[var(--color-frame)] text-xs sm:text-sm print:text-xs">
          <thead>
            <tr className="bg-[#f6f5f4]">
              <th className={head + " text-left"}>Client</th>
              <th className={head + " text-right"}>Credit Score</th>
              <th className={head + " text-right"}>Annual Income</th>
              <th className={head + " text-right"}>{combined ? "Combined Net Worth" : "Net Worth"}</th>
            </tr>
          </thead>
          {households.map((household) => (
            <tbody key={household.lead.applicationId} className="break-inside-avoid border-t-2 border-[var(--color-line)]">
              {household.members.map((member, index) => (
                <tr key={member.applicationId}>
                  <td className={cell + " break-words"}>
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
                      className={cell + " border-l bg-[#f9f8f7] text-right align-middle font-medium tabular-nums"}
                    >
                      {amount(household.lead.netWorth)}
                      {household.lead.netWorthSource === "APPLICATION" && (
                        <span className="block text-xs font-normal text-[var(--color-muted)]">From the application</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      )}
      <p className="mt-5 text-sm font-medium print:text-xs">
        A copy of the credit bureau will be provided to lenders registered with Filogix, as per the new guidelines.
      </p>
    </section>
  );
}
