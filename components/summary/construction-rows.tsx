import type { ExecutiveSummary } from "@/lib/types";

import { amount, InfoRow, NOT_SET, PerProperty } from "./parts";

// The figures of a build, shared by the two construction summaries.
export function ConstructionRows({ summary }: { summary: ExecutiveSummary }) {
  const { properties, figures } = summary;
  const caseRow = summary.case;
  // The backend adds up the as-completed values without GST.
  const withoutGst = properties.some((property) => property.asCompletedIncludesGst);

  return (
    <>
      <InfoRow label="Purchase Price">
        <PerProperty properties={properties} read={(property) => amount(property.purchasePrice)} />
      </InfoRow>
      <InfoRow label="Deposit Paid">
        <PerProperty properties={properties} read={(property) => amount(property.depositGiven)} />
      </InfoRow>
      <InfoRow label="Assignment Fee">{amount(caseRow.assignmentFee)}</InfoRow>
      <InfoRow label="Combined Purchase Price">{amount(figures.combinedPurchasePrice)}</InfoRow>
      <InfoRow label="Combined Appraised Values">{amount(figures.combinedAppraised)}</InfoRow>
      <InfoRow label="Land-Only Value">
        <PerProperty properties={properties} read={(property) => amount(property.landValue)} />
        {properties.length > 1 && <p className="mt-1 font-medium">Total: {amount(figures.combinedLandValue)}</p>}
      </InfoRow>
      <InfoRow label="Combined As-Completed Value">
        {amount(figures.combinedAsCompleted)}
        {withoutGst && figures.combinedAsCompleted !== null && " excluding GST"}
      </InfoRow>
      <InfoRow label="Total Construction Costs">{amount(figures.totalConstructionCosts)}</InfoRow>
      <InfoRow label="Servicing Cost">{amount(caseRow.serviceCost)}</InfoRow>
      <InfoRow label="Construction Timeline">{caseRow.constructionTimeline || NOT_SET}</InfoRow>
      <InfoRow label="Equity in Place">{amount(caseRow.equityInPlace)}</InfoRow>
    </>
  );
}
