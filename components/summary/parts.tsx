// The building blocks of the summary paper, shared by every loan type.

import { formatMoney } from "@/lib/format";
import type { SummaryProperty } from "@/lib/types";

export const NOT_SET = "Not set";

export function amount(value: string | number | null | undefined): string {
  return value === null || value === undefined ? NOT_SET : formatMoney(value);
}

// One value per property; with several, each line names its property.
export function PerProperty({
  properties,
  read,
}: {
  properties: SummaryProperty[];
  read: (property: SummaryProperty) => React.ReactNode;
}) {
  if (properties.length === 0) return NOT_SET;
  if (properties.length === 1) return read(properties[0]);
  return (
    <ul className="flex flex-col gap-1">
      {properties.map((property, index) => (
        <li key={property.propertyId}>
          <span className="text-[var(--color-muted)]">Property {index + 1}: </span>
          {read(property)}
        </li>
      ))}
    </ul>
  );
}

// "GENERAL INFORMATION", as the template's section headings.
export function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-4 border-b border-[var(--color-ink)] pb-2 text-sm font-semibold tracking-[0.08em] uppercase print:mb-3 print:text-xs print:break-after-avoid">
      {children}
    </h2>
  );
}

// A labelled paragraph ("Purpose", "Exit strategy"). Line breaks the broker typed are kept.
export function Statement({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mt-6 text-sm leading-6 break-inside-avoid first:mt-0">
      <h3 className="font-semibold">{label}</h3>
      <p className="mt-1 break-words whitespace-pre-line text-[var(--color-ink-2)]">{children}</p>
    </div>
  );
}

export function InfoTable({ children }: { children: React.ReactNode }) {
  return (
    <table className="summary-table w-full border-collapse border border-[var(--color-frame)] text-sm print:text-xs">
      <tbody>{children}</tbody>
    </table>
  );
}

// One row: the label in a warm cell, the value beside it. In the PDF a table may split across pages,
// but never inside a row.
export function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <tr className="break-inside-avoid border-t border-[var(--color-frame)] first:border-t-0">
      <th
        scope="row"
        className="w-[8rem] bg-[#f9f8f7] px-3 py-3 text-left align-top font-medium text-[var(--color-ink-2)] sm:w-[13rem] sm:px-4 print:w-[12rem] print:px-3 print:py-[5px]"
      >
        {label}:
      </th>
      <td className="px-3 py-3 align-top break-words tabular-nums sm:px-4 print:px-3 print:py-[5px]">{children}</td>
    </tr>
  );
}

export type Column = { label: string; right?: boolean };

// A table with column headings (existing loans, construction budget, builder history).
export function DataTable({
  title,
  columns,
  rows,
  total,
}: {
  title: string;
  columns: Column[];
  rows: React.ReactNode[][];
  total?: [string, string];
}) {
  const cell = "border-t border-[var(--color-frame)] px-2 py-2.5 align-top break-words sm:px-4 print:px-3 print:py-[5px]";

  return (
    <div className="mt-8 print:mt-5">
      <h3 className="mb-2 text-sm font-semibold print:break-after-avoid">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-[var(--color-muted)] print:text-xs">{NOT_SET}</p>
      ) : (
        <div className="overflow-x-auto print:overflow-visible">
          <table className="summary-table w-full border-collapse border border-[var(--color-frame)] text-xs sm:text-sm print:text-xs">
            <thead>
              <tr className="bg-[#f6f5f4]">
                {columns.map((column) => (
                  <th
                    key={column.label}
                    className={"px-2 py-2.5 font-medium text-[var(--color-muted)] sm:px-4 print:px-3 print:py-2 " + (column.right ? "text-right" : "text-left")}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index} className="break-inside-avoid">
                  {row.map((value, at) => (
                    <td key={at} className={cell + (columns[at].right ? " text-right tabular-nums" : "")}>
                      {value}
                    </td>
                  ))}
                </tr>
              ))}
              {total && (
                <tr className="break-inside-avoid bg-[#f9f8f7] font-semibold">
                  <td className={cell} colSpan={columns.length - 1}>
                    {total[0]}
                  </td>
                  <td className={cell + " text-right tabular-nums"}>{total[1]}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// The OneSovereign mark: it stays on the paper, so it is in every PDF.
export function Mark({ small = false }: { small?: boolean }) {
  return (
    <span className={"flex items-center font-semibold tracking-[-0.01em] text-[var(--color-ink)] " + (small ? "gap-1.5 text-xs" : "gap-2 text-[15px]")}>
      <span
        aria-hidden="true"
        className={
          "flex items-center justify-center bg-black font-semibold text-white " +
          (small ? "h-4 w-4 rounded-[4px] text-[9px]" : "h-6 w-6 rounded-[7px] text-[11px]")
        }
      >
        O
      </span>
      OneSovereign
    </span>
  );
}
