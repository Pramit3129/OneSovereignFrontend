import type { ExecutiveSummary } from "@/lib/types";

import { Editable } from "./editable";
import { amount, NOT_SET, propertyRow, type Row } from "./parts";
import { propertyRecord } from "./records";

// Rental income, for the purchase and refinance summaries.
export function rentRows({ properties, figures }: ExecutiveSummary): Row[] {
  return [
    propertyRow(
      "Monthly Rental Income",
      properties,
      (property) => property.monthlyRent,
      (property) => (
        <Editable record={propertyRecord(property)} names={["monthlyRent"]}>
          {amount(property.monthlyRent)}
        </Editable>
      ),
      figures.combinedMonthlyRent,
    ),
    propertyRow(
      "Yearly Rental Income",
      properties,
      (property) => property.yearlyRent,
      (property) => amount(property.yearlyRent),
      figures.combinedYearlyRent,
    ),
    propertyRow(
      "Tenant",
      properties,
      (property) => property.tenant,
      (property) => (
        <Editable record={propertyRecord(property)} names={["tenant"]}>
          {property.tenant || NOT_SET}
        </Editable>
      ),
    ),
  ];
}
