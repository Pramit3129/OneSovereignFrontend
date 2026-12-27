import type { ExecutiveSummary } from "@/lib/types";

import { useEditing } from "./editable";
import { ExistingLoans, hasExistingLoans } from "./existing-loans";
import { amount, InfoTable, propertyRow, SectionHeading, useShownRows } from "./parts";
import { rentRows } from "./rent-rows";

export function RefinanceDetails({ summary }: { summary: ExecutiveSummary }) {
  const { properties } = summary;
  const editing = useEditing();
  // The loan per property only exists when it was calculated from the target LTV.
  const perPropertyLoan = properties.length > 1 && properties.some((property) => property.loanAmount !== null);

  const allRows = rentRows(summary);
  if (perPropertyLoan) {
    allRows.push(
      propertyRow(
        "Loan per Property",
        properties,
        (property) => property.loanAmount,
        (property) => amount(property.loanAmount),
      ),
    );
  }
  const rows = useShownRows(allRows);

  if (!editing && rows.length === 0 && !hasExistingLoans(properties)) return null;

  return (
    <section className="mt-14 print:mt-8">
      <SectionHeading>Refinance details</SectionHeading>
      <InfoTable rows={rows} />
      <ExistingLoans summary={summary} />
    </section>
  );
}
