import { formatUtcDateLong } from "@/lib/format";
import type { ExecutiveSummary } from "@/lib/types";

import { Editable } from "./editable";
import { amount, InfoTable, isEmpty, NOT_SET, propertyRow, SectionHeading, useShownRows } from "./parts";
import { caseRecord, propertyRecord } from "./records";
import { rentRows } from "./rent-rows";

export function PurchaseDetails({ summary }: { summary: ExecutiveSummary }) {
  const { properties } = summary;
  const removal = summary.case.subjectRemovalDate;

  const rows = useShownRows([
    propertyRow(
      "Purchase Price",
      properties,
      (property) => property.purchasePrice,
      (property) => (
        <Editable record={propertyRecord(property)} names={["purchasePrice"]}>
          {amount(property.purchasePrice)}
        </Editable>
      ),
    ),
    propertyRow(
      "Deposit Paid",
      properties,
      (property) => property.depositGiven,
      (property) => (
        <Editable record={propertyRecord(property)} names={["depositGiven"]}>
          {amount(property.depositGiven)}
        </Editable>
      ),
    ),
    {
      label: "Subject Removal Date",
      empty: isEmpty(removal),
      content: (
        <Editable record={caseRecord(summary.case)} names={["subjectRemovalDate"]}>
          {removal ? formatUtcDateLong(removal) : NOT_SET}
        </Editable>
      ),
    },
    ...rentRows(summary),
  ]);

  if (rows.length === 0) return null;

  return (
    <section className="mt-14 print:mt-8">
      <SectionHeading>Purchase details</SectionHeading>
      <InfoTable rows={rows} />
    </section>
  );
}
