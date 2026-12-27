import type { ExecutiveSummary, SummaryProperty } from "@/lib/types";

import { Editable } from "./editable";
import { amount, isEmpty, NOT_SET, propertyRow, type Row } from "./parts";
import { caseRecord, propertyRecord } from "./records";

// The figures of a build, shared by the two construction summaries.
export function constructionRows(summary: ExecutiveSummary): Row[] {
  const { properties, figures } = summary;
  const caseRow = summary.case;
  // The backend adds up the as-completed values without GST.
  const withoutGst = properties.some((property) => property.asCompletedIncludesGst);

  function moneyOfProperty(property: SummaryProperty, name: "purchasePrice" | "depositGiven" | "landValue") {
    return (
      <Editable record={propertyRecord(property)} names={[name]}>
        {amount(property[name])}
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

  // One case value: the row is empty when `value` is not set.
  function caseValueRow(label: string, name: string, value: string | null, shown: string): Row {
    return { label, empty: isEmpty(value), content: ofCase(name, shown) };
  }

  // A figure the backend adds up, so nothing to edit.
  function figureRow(label: string, value: string | null): Row {
    return { label, empty: isEmpty(value), content: amount(value) };
  }

  function moneyRow(label: string, name: "purchasePrice" | "depositGiven" | "landValue", total?: string | null): Row {
    return propertyRow(
      label,
      properties,
      (property) => property[name],
      (property) => moneyOfProperty(property, name),
      total,
    );
  }

  const asCompleted = figureRow("Combined As-Completed Value", figures.combinedAsCompleted);
  if (withoutGst && figures.combinedAsCompleted !== null) {
    asCompleted.content = amount(figures.combinedAsCompleted) + " excluding GST";
  }

  return [
    moneyRow("Purchase Price", "purchasePrice"),
    moneyRow("Deposit Paid", "depositGiven"),
    caseValueRow("Assignment Fee", "assignmentFee", caseRow.assignmentFee, amount(caseRow.assignmentFee)),
    figureRow("Combined Purchase Price", figures.combinedPurchasePrice),
    figureRow("Combined Appraised Values", figures.combinedAppraised),
    moneyRow("Land-Only Value", "landValue", figures.combinedLandValue),
    asCompleted,
    caseValueRow("Total Construction Costs", "constructionCost", figures.totalConstructionCosts, amount(figures.totalConstructionCosts)),
    caseValueRow("Servicing Cost", "serviceCost", caseRow.serviceCost, amount(caseRow.serviceCost)),
    caseValueRow("Construction Timeline", "constructionTimeline", caseRow.constructionTimeline, caseRow.constructionTimeline || NOT_SET),
    caseValueRow("Equity in Place", "equityInPlace", caseRow.equityInPlace, amount(caseRow.equityInPlace)),
  ];
}
