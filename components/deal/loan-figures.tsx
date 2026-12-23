// The calculated loan and LTV, with how they were worked out in words.

import { formatMoney, formatRatio } from "@/lib/format";
import { ltvBasis, ltvLabel } from "@/lib/loan-words";
import type { ExecutiveSummary } from "@/lib/types";

// The backend adds up the as-completed values without GST; say so when a value included it.
function gstWords(summary: ExecutiveSummary): string {
  return summary.properties.some((property) => property.asCompletedIncludesGst) ? " excluding GST" : "";
}

// How the backend arrived at the loan amount.
function loanWords(summary: ExecutiveSummary): string {
  const { figures, template } = summary;
  const caseRow = summary.case;
  if (figures.loanSource === "ENTERED") {
    return "The requested loan amount typed on the case, because it could not be calculated from the percentages.";
  }
  if (figures.loanSource === "LAND_AND_COST") {
    return `${caseRow.landLtv}% of the land-only value (${formatMoney(figures.combinedLandValue)}) plus ${caseRow.costLtv}% of the construction costs (${formatMoney(figures.totalConstructionCosts)}).`;
  }
  if (figures.loanSource === "TARGET_LTV") {
    if (template === "PURCHASE") {
      return `${caseRow.targetLtv}% (target LTV) of the purchase price (${formatMoney(figures.combinedPurchasePrice)}).`;
    }
    if (template === "REFINANCE") {
      return `For each property, ${caseRow.targetLtv}% (target LTV) of the appraised value less the mortgages that stay in place, never below zero, then added up.`;
    }
    return `${caseRow.targetLtv}% (target LTV) of the as-completed value (${formatMoney(figures.combinedAsCompleted)}${gstWords(summary)}).`;
  }
  return "Not calculated yet.";
}

// "(loan $750,000 + staying mortgages $0) ÷ appraised value $1,100,000".
function ltvWords(summary: ExecutiveSummary, whole: string | null): string {
  const { loanAmount, stayingMortgages } = summary.figures;
  let loan = `loan ${formatMoney(loanAmount)}`;
  if (stayingMortgages !== null && Number(stayingMortgages) > 0) {
    loan = `(${loan} + mortgages that stay ${formatMoney(stayingMortgages)})`;
  }
  return `${loan} ÷ ${formatMoney(whole)}`;
}

export function LoanFigures({ summary }: { summary: ExecutiveSummary }) {
  const { figures, template, properties } = summary;
  const value = figures.valueBasis === "AS_COMPLETED" ? figures.combinedAsCompleted : figures.combinedAppraised;

  return (
    <section aria-label="Calculated loan and LTV" className="rounded-[16px] bg-[var(--color-warm-2)] p-5 sm:p-6">
      <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-3">
        <Figure label="Loan amount" value={figures.loanAmount === null ? null : formatMoney(figures.loanAmount)}>
          {loanWords(summary)}
          {template === "REFINANCE" &&
            properties.length > 1 &&
            properties.map((property) =>
              property.loanAmount === null ? null : (
                <span key={property.propertyId} className="block">
                  {property.proposedAddress}: {formatMoney(property.loanAmount)}
                </span>
              ),
            )}
        </Figure>
        {template === "PURCHASE" && (
          <Figure label={ltvLabel("PURCHASE_PRICE")} value={figures.ltvOfPurchase === null ? null : formatRatio(figures.ltvOfPurchase)}>
            {figures.ltvOfPurchase !== null && ltvWords(summary, figures.combinedPurchasePrice)}
          </Figure>
        )}
        <Figure label={ltvLabel(figures.valueBasis)} value={figures.ltvOfValue === null ? null : formatRatio(figures.ltvOfValue)}>
          {figures.ltvOfValue !== null && `${ltvWords(summary, value)} (${ltvBasis(figures.valueBasis)}${figures.valueBasis === "AS_COMPLETED" ? gstWords(summary) : ""})`}
        </Figure>
      </dl>
      {figures.missing.length > 0 && (
        <p className="mt-5 border-t border-[var(--color-line)] pt-4 text-sm">
          <span className="font-medium">Still needed: </span>
          {figures.missing.join(", ")}.
        </p>
      )}
    </section>
  );
}

function Figure({ label, value, children }: { label: string; value: string | null; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-[var(--color-muted)]">{label}</dt>
      <dd className="mt-1 text-[22px] leading-tight font-semibold tracking-[-0.02em] tabular-nums">
        {value ?? <span className="font-normal text-[var(--color-faint)]">Not set</span>}
      </dd>
      <dd className="mt-1 text-xs leading-5 break-words text-[var(--color-muted)]">{children}</dd>
    </div>
  );
}
