// The cover: the title, the property and the loan figures.

import { formatMoney, formatRatio } from "@/lib/format";
import { ltvLabel } from "@/lib/loan-words";
import type { ExecutiveSummary, LoanType } from "@/lib/types";

import { Mark, NOT_SET } from "./parts";

const TITLES: Record<LoanType, string> = {
  PURCHASE: "Purchase",
  REFINANCE: "Refinance",
  CONSTRUCTION: "Construction",
  CONSTRUCTION_REFINANCE: "Construction-Refinance",
};

const TINTS = ["bg-deep-blue", "bg-deep-violet", "bg-deep-orange", "bg-deep-green"];

export function Cover({ summary, generatedOn, chips }: { summary: ExecutiveSummary; generatedOn: string; chips: string[] }) {
  const { figures, properties, template } = summary;
  const caseRow = summary.case;

  const cells: { label: string; value: string | null }[] = [];
  if (template === "PURCHASE") {
    const ratio = figures.ltvOfPurchase;
    cells.push({ label: ltvLabel("PURCHASE_PRICE"), value: ratio === null ? null : formatRatio(ratio) });
  }
  cells.push({ label: ltvLabel(figures.valueBasis), value: figures.ltvOfValue === null ? null : formatRatio(figures.ltvOfValue) });
  cells.push({ label: "Type of Mortgage Requested", value: caseRow.mortgageType });
  cells.push({ label: "Requested Loan Amount", value: figures.loanAmount === null ? null : formatMoney(figures.loanAmount) });

  return (
    <section className="flex flex-col">
      <div className="flex items-center justify-between gap-4 border-b border-[var(--color-line)] pb-5 print:pb-3">
        <Mark />
        <p className="text-right text-xs leading-5 text-[var(--color-muted)]">
          <span className="block font-medium text-[var(--color-ink)]">{caseRow.caseName}</span>
          Prepared {generatedOn}
        </p>
      </div>

      <div className="mt-12 print:mt-10">
        <h1 className="summary-title break-words">Request for Financing: {TITLES[template]}</h1>
        {chips.length > 0 && (
          <p className="mt-4 flex flex-wrap gap-1.5">
            {chips.map((label) => (
              <span key={label} className="chip">
                {label}
              </span>
            ))}
          </p>
        )}
      </div>

      <div className="mt-10 print:mt-8">
        <p className="text-xs font-medium tracking-[0.08em] text-[var(--color-muted)] uppercase">
          {properties.length > 1 ? "Properties located at" : "Property located at"}
        </p>
        {properties.length === 0 ? (
          <p className="mt-2 text-lg text-[var(--color-muted)]">{NOT_SET}</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-1">
            {properties.map((property) => (
              <li key={property.propertyId} className="text-xl leading-8 text-[var(--color-ink)] print:text-lg">
                {property.proposedAddress}
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="mt-10 text-2xl font-medium tracking-[-0.02em] print:mt-8">Executive Summary</p>

      <dl
        className={
          "cover-figures mt-10 grid grid-cols-1 border border-[var(--color-frame)] print:mt-6 " +
          (cells.length === 4 ? "sm:grid-cols-4 print:grid-cols-4" : "sm:grid-cols-3 print:grid-cols-3")
        }
      >
        {cells.map((cell, index) => (
          <div key={cell.label} className="key-cell relative min-w-0 px-4 pt-5 pb-4 print:px-3 print:pt-3.5 print:pb-3">
            {/* A thin colour rule on top of each figure. */}
            <span aria-hidden="true" className={"absolute inset-x-0 top-0 h-[3px] " + TINTS[index]} />
            <dt className="text-xs text-[var(--color-muted)]">{cell.label}</dt>
            <dd className="mt-1.5 text-[20px] leading-7 font-semibold tracking-[-0.02em] break-words tabular-nums print:text-base">
              {cell.value ?? <span className="font-normal text-[var(--color-faint)]">{NOT_SET}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
