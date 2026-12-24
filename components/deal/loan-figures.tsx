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
    return "The requested amount typed on the case. The percentages cannot work it out yet.";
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

// "Loan $750,000 ÷ purchase price $1,000,000", or with mortgages that stay:
// "(Loan $750,000 + mortgages that stay $200,000) ÷ appraised value $1,100,000".
function ltvWords(summary: ExecutiveSummary, whole: string | null, of: string): string {
  const { loanAmount, stayingMortgages } = summary.figures;
  // No-break spaces keep a name with its amount, so a line breaks at the "÷" or the "+".
  const keep = (text: string) => text.replace(/ /g, "\u00a0");
  let loan = keep(`Loan ${formatMoney(loanAmount)}`);
  if (stayingMortgages !== null && Number(stayingMortgages) > 0) {
    loan = `(${loan} + ${keep(`mortgages that stay ${formatMoney(stayingMortgages)}`)})`;
  }
  return `${loan} ÷ ${keep(`${of} ${formatMoney(whole)}`)}`;
}

export function LoanFigures({ summary }: { summary: ExecutiveSummary }) {
  const { figures, template, properties } = summary;
  const value = figures.valueBasis === "AS_COMPLETED" ? figures.combinedAsCompleted : figures.combinedAppraised;
  const purchase = template === "PURCHASE";

  // An empty figure names what it waits for when that is one value; else it points at the list.
  const waitingFor = (basis: string) =>
    figures.missing.includes(basis) ? "Needs the " + basis + "." : "Worked out once the values below are in.";

  return (
    <section aria-label="Calculated loan and LTV" className="overflow-hidden rounded-[16px] bg-[var(--color-warm-2)]">
      <dl className={"grid " + (purchase ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
        <Figure
          label="Loan amount"
          value={figures.loanAmount === null ? null : formatMoney(figures.loanAmount)}
          note={figures.loanAmount === null ? waitingFor("loan amount") : loanWords(summary)}
        >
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
        {purchase && (
          <Figure
            label={ltvLabel("PURCHASE_PRICE")}
            value={figures.ltvOfPurchase === null ? null : formatRatio(figures.ltvOfPurchase)}
            note={
              figures.ltvOfPurchase === null
                ? waitingFor(ltvBasis("PURCHASE_PRICE"))
                : ltvWords(summary, figures.combinedPurchasePrice, ltvBasis("PURCHASE_PRICE"))
            }
          />
        )}
        <Figure
          label={ltvLabel(figures.valueBasis)}
          value={figures.ltvOfValue === null ? null : formatRatio(figures.ltvOfValue)}
          note={
            figures.ltvOfValue === null
              ? waitingFor(ltvBasis(figures.valueBasis))
              : ltvWords(summary, value, ltvBasis(figures.valueBasis)) + (figures.valueBasis === "AS_COMPLETED" ? gstWords(summary) : "")
          }
        />
      </dl>
      {figures.missing.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[var(--color-line)] px-5 py-3.5 sm:px-6">
          <span className="flex items-center gap-2 text-[13px] leading-5 font-medium text-[var(--color-ink-2)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#f2994a]" aria-hidden="true" />
            Still needed
          </span>
          <ul className="flex flex-wrap gap-1.5">
            {figures.missing.map((item) => (
              <li key={item} className="tag" style={{ background: "#fff", boxShadow: "inset 0 0 0 1px var(--color-frame)" }}>
                {item.charAt(0).toUpperCase() + item.slice(1)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

// One figure: a quiet label, the number, and in a line or two how it was worked out. Every column
// keeps the same three steps of type, so the row reads level even when a figure is missing.
function Figure({ label, value, note, children }: { label: string; value: string | null; note: string; children?: React.ReactNode }) {
  return (
    <div className="loan-figure min-w-0 px-5 py-5 sm:px-6">
      <dt className="text-[13px] leading-5 text-[var(--color-muted)]">{label}</dt>
      <dd className="mt-1.5 text-[26px] leading-8 font-semibold tracking-[-0.025em] tabular-nums">
        {value ?? <span className="font-normal text-[#c9c7c2]">—</span>}
      </dd>
      <dd className="mt-2 max-w-[19rem] text-xs leading-[1.125rem] text-pretty break-words text-[var(--color-muted)]">
        {note}
        {children}
      </dd>
    </div>
  );
}
