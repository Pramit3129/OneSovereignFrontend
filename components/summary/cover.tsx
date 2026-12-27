// The cover: the title, the property and the loan figures.

import { formatMoney, formatRatio } from "@/lib/format";
import { ltvLabel } from "@/lib/loan-words";
import type { ExecutiveSummary, LoanType } from "@/lib/types";

import { Editable, useEditing } from "./editable";
import { LoanValue } from "./loan-value";
import { isEmpty, Mark, NOT_SET } from "./parts";
import { caseRecord, propertyRecord } from "./records";

const TITLES: Record<LoanType, string> = {
  PURCHASE: "Purchase",
  REFINANCE: "Refinance",
  CONSTRUCTION: "Construction",
  CONSTRUCTION_REFINANCE: "Construction-Refinance",
};

const TINTS = ["bg-deep-blue", "bg-deep-violet", "bg-deep-orange", "bg-deep-green"];

// The figures grid fills the width, however many figures are set. Whole class names, for Tailwind.
const FIGURE_COLUMNS: Record<number, string> = {
  1: "",
  2: "sm:grid-cols-2 print:grid-cols-2",
  3: "sm:grid-cols-3 print:grid-cols-3",
  4: "sm:grid-cols-4 print:grid-cols-4",
};

export function Cover({ summary, generatedOn, chips }: { summary: ExecutiveSummary; generatedOn: string; chips: string[] }) {
  const { figures, properties, template } = summary;
  const caseRow = summary.case;
  const editing = useEditing();

  function orNotSet(value: string | null) {
    return value ?? <span className="font-normal text-[var(--color-faint)]">{NOT_SET}</span>;
  }

  function loanCell(value: string | null) {
    return <LoanValue summary={summary}>{orNotSet(value)}</LoanValue>;
  }

  const ltvOfValue = figures.ltvOfValue === null ? null : formatRatio(figures.ltvOfValue);
  const loanAmount = figures.loanAmount === null ? null : formatMoney(figures.loanAmount);

  const allCells: { label: string; value: string | null; content: React.ReactNode }[] = [];
  if (template === "PURCHASE") {
    const ratio = figures.ltvOfPurchase === null ? null : formatRatio(figures.ltvOfPurchase);
    allCells.push({ label: ltvLabel("PURCHASE_PRICE"), value: ratio, content: loanCell(ratio) });
  }
  allCells.push({ label: ltvLabel(figures.valueBasis), value: ltvOfValue, content: loanCell(ltvOfValue) });
  allCells.push({
    label: "Type of Mortgage Requested",
    value: caseRow.mortgageType,
    content: (
      <Editable record={caseRecord(caseRow)} names={["mortgageType"]}>
        {orNotSet(caseRow.mortgageType)}
      </Editable>
    ),
  });
  allCells.push({ label: "Requested Loan Amount", value: loanAmount, content: loanCell(loanAmount) });
  const cells = editing ? allCells : allCells.filter((cell) => !isEmpty(cell.value));

  return (
    <section className="flex flex-col">
      <div className="flex items-center justify-between gap-4 border-b border-[var(--color-line)] pb-5 print:pb-3">
        <Mark />
        <div className="text-right text-xs leading-5 text-[var(--color-muted)]">
          <span className="block font-medium text-[var(--color-ink)]">
            <Editable record={caseRecord(caseRow)} names={["caseName"]}>
              {caseRow.caseName}
            </Editable>
          </span>
          Prepared {generatedOn}
        </div>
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

      {(editing || properties.length > 0) && (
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
                  <Editable record={propertyRecord(property)} names={["proposedAddress"]}>
                    {property.proposedAddress}
                  </Editable>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <p className="mt-10 text-2xl font-medium tracking-[-0.02em] print:mt-8">Executive Summary</p>

      {cells.length > 0 && (
        <dl
          className={"cover-figures mt-10 grid grid-cols-1 border border-[var(--color-frame)] print:mt-6 " + FIGURE_COLUMNS[cells.length]}
        >
          {cells.map((cell, index) => (
            <div key={cell.label} className="key-cell relative min-w-0 px-4 pt-5 pb-4 print:px-3 print:pt-3.5 print:pb-3">
              {/* A thin colour rule on top of each figure. */}
              <span aria-hidden="true" className={"absolute inset-x-0 top-0 h-[3px] " + TINTS[index]} />
              <dt className="text-xs text-[var(--color-muted)]">{cell.label}</dt>
              <dd className="mt-1.5 text-[20px] leading-7 font-semibold tracking-[-0.02em] break-words tabular-nums print:text-base">
                {cell.content}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
