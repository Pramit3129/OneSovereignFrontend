import { formatUtcDateLong } from "@/lib/format";
import type { ExecutiveSummary } from "@/lib/types";

import { amount, InfoRow, InfoTable, NOT_SET, PerProperty, SectionHeading } from "./parts";
import { RentRows } from "./rent-rows";

export function PurchaseDetails({ summary }: { summary: ExecutiveSummary }) {
  const { properties } = summary;
  const removal = summary.case.subjectRemovalDate;

  return (
    <section className="mt-14 print:mt-8">
      <SectionHeading>Purchase details</SectionHeading>
      <InfoTable>
        <InfoRow label="Purchase Price">
          <PerProperty properties={properties} read={(property) => amount(property.purchasePrice)} />
        </InfoRow>
        <InfoRow label="Deposit Paid">
          <PerProperty properties={properties} read={(property) => amount(property.depositGiven)} />
        </InfoRow>
        <InfoRow label="Subject Removal Date">{removal ? formatUtcDateLong(removal) : NOT_SET}</InfoRow>
        <RentRows summary={summary} />
      </InfoTable>
    </section>
  );
}
