import type { ExecutiveSummary } from "@/lib/types";

import { amount, InfoRow, NOT_SET, PerProperty } from "./parts";

// Rental income, for the purchase and refinance summaries.
export function RentRows({ summary }: { summary: ExecutiveSummary }) {
  const { properties, figures } = summary;
  return (
    <>
      <InfoRow label="Monthly Rental Income">
        <PerProperty properties={properties} read={(property) => amount(property.monthlyRent)} />
        {properties.length > 1 && <p className="mt-1 font-medium">Total: {amount(figures.combinedMonthlyRent)}</p>}
      </InfoRow>
      <InfoRow label="Yearly Rental Income">
        <PerProperty properties={properties} read={(property) => amount(property.yearlyRent)} />
        {properties.length > 1 && <p className="mt-1 font-medium">Total: {amount(figures.combinedYearlyRent)}</p>}
      </InfoRow>
      <InfoRow label="Tenant">
        <PerProperty properties={properties} read={(property) => property.tenant || NOT_SET} />
      </InfoRow>
    </>
  );
}
