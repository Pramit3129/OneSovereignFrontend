import type { ExecutiveSummary } from "@/lib/types";

import { ExistingLoans } from "./existing-loans";
import { amount, InfoRow, InfoTable, PerProperty, SectionHeading } from "./parts";
import { RentRows } from "./rent-rows";

export function RefinanceDetails({ summary }: { summary: ExecutiveSummary }) {
  const { properties } = summary;
  // The loan per property only exists when it was calculated from the target LTV.
  const perPropertyLoan = properties.length > 1 && properties.some((property) => property.loanAmount !== null);

  return (
    <section className="mt-14 print:mt-8">
      <SectionHeading>Refinance details</SectionHeading>
      <InfoTable>
        <RentRows summary={summary} />
        {perPropertyLoan && (
          <InfoRow label="Loan per Property">
            <PerProperty properties={properties} read={(property) => amount(property.loanAmount)} />
          </InfoRow>
        )}
      </InfoTable>
      <ExistingLoans summary={summary} />
    </section>
  );
}
