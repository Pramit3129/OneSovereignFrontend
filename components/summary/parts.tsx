// The building blocks of the summary paper, shared by every loan type.
//
// What is not set only shows in edit mode. The view paper, which is also what prints, leaves it out.

import { formatMoney } from "@/lib/format";
import type { DecimalString, SummaryProperty } from "@/lib/types";

import { useEditing } from "./editable";

export const NOT_SET = "Not set";
// A blank cell among filled ones.
export const DASH = "—";

// 0 and false are real values.
export function isEmpty(value: unknown): boolean {
  if (Array.isArray(value)) return value.length === 0;
  return value === null || value === undefined || value === "";
}

export function amount(value: string | number | null | undefined): string {
  return value === null || value === undefined ? NOT_SET : formatMoney(value);
}

// One value per property; with several, each line names its property.
function PerProperty({
  properties,
  value,
  read,
}: {
  properties: SummaryProperty[];
  value: (property: SummaryProperty) => unknown;
  read: (property: SummaryProperty) => React.ReactNode;
}) {
  const editing = useEditing();
  if (properties.length === 0) return NOT_SET;
  if (properties.length === 1) return read(properties[0]);
  return (
    <ul className="flex flex-col gap-1">
      {properties.map((property, index) => {
        // Left out here, not filtered first, so each property keeps its number.
        if (!editing && isEmpty(value(property))) return null;
        return (
          <li key={property.propertyId}>
            <span className="text-[var(--color-muted)]">Property {index + 1}: </span>
            {read(property)}
          </li>
        );
      })}
    </ul>
  );
}

function TotalLine({ total }: { total: DecimalString | null }) {
  const editing = useEditing();
  if (!editing && total === null) return null;
  return <p className="mt-1 font-medium">Total: {amount(total)}</p>;
}

// One row of an InfoTable. `empty`: nothing is set, so only edit mode shows it.
export type Row = { label: string; empty: boolean; content: React.ReactNode };

export function useShownRows(rows: Row[]): Row[] {
  const editing = useEditing();
  return editing ? rows : rows.filter((row) => !row.empty);
}

// A row with one value per property. `total` is added up under them when there are several.
export function propertyRow(
  label: string,
  properties: SummaryProperty[],
  value: (property: SummaryProperty) => unknown,
  read: (property: SummaryProperty) => React.ReactNode,
  total?: DecimalString | null,
): Row {
  return {
    label,
    empty: properties.every((property) => isEmpty(value(property))),
    content: (
      <>
        <PerProperty properties={properties} value={value} read={read} />
        {properties.length > 1 && total !== undefined && <TotalLine total={total} />}
      </>
    ),
  };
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
export function Statement({ label, empty, children }: { label: string; empty: boolean; children: React.ReactNode }) {
  const editing = useEditing();
  if (empty && !editing) return null;

  return (
    <div className="mt-6 text-sm leading-6 break-inside-avoid first:mt-0">
      <h3 className="font-semibold">{label}</h3>
      <div className="mt-1 break-words whitespace-pre-line text-[var(--color-ink-2)]">{children}</div>
    </div>
  );
}

export function InfoTable({ rows }: { rows: Row[] }) {
  if (rows.length === 0) return null;
  return (
    <table className="summary-table w-full border-collapse border border-[var(--color-frame)] text-sm print:text-xs">
      <tbody>
        {rows.map((row) => (
          <InfoRow key={row.label} label={row.label}>
            {row.content}
          </InfoRow>
        ))}
      </tbody>
    </table>
  );
}

// One row: the label in a warm cell, the value beside it. In the PDF a table may split across pages,
// but never inside a row.
function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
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

// A table with column headings (existing loans, construction budget, builder history). A blank cell
// is null. The view paper leaves out blank rows and columns, and the whole table when nothing is left.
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
  const editing = useEditing();
  let shownRows = rows;
  if (!editing) shownRows = rows.filter((row) => row.some((value) => !isEmpty(value)));
  if (!editing && shownRows.length === 0) return null;

  // The positions of the columns to show.
  const shown: number[] = [];
  for (let at = 0; at < columns.length; at++) {
    if (editing || total || shownRows.some((row) => !isEmpty(row[at]))) shown.push(at);
  }
  const blank = editing ? NOT_SET : DASH;

  const cell = "border-t border-[var(--color-frame)] px-2 py-2.5 align-top break-words sm:px-4 print:px-3 print:py-[5px]";

  return (
    <div className="mt-8 print:mt-5 [h2+&]:mt-0">
      <h3 className="mb-2 text-sm font-semibold print:break-after-avoid">{title}</h3>
      {shownRows.length === 0 ? (
        <p className="text-sm text-[var(--color-muted)] print:text-xs">{NOT_SET}</p>
      ) : (
        <div className="overflow-x-auto print:overflow-visible">
          <table className="summary-table w-full border-collapse border border-[var(--color-frame)] text-xs sm:text-sm print:text-xs">
            <thead>
              <tr className="bg-[#f6f5f4]">
                {shown.map((at) => (
                  <th
                    key={columns[at].label}
                    className={"px-2 py-2.5 font-medium text-[var(--color-muted)] sm:px-4 print:px-3 print:py-2 " + (columns[at].right ? "text-right" : "text-left")}
                  >
                    {columns[at].label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shownRows.map((row, index) => (
                <tr key={index} className="break-inside-avoid">
                  {shown.map((at) => (
                    <td key={at} className={cell + (columns[at].right ? " text-right tabular-nums" : "")}>
                      {isEmpty(row[at]) ? blank : row[at]}
                    </td>
                  ))}
                </tr>
              ))}
              {total && (
                <tr className="break-inside-avoid bg-[#f9f8f7] font-semibold">
                  <td className={cell} colSpan={shown.length - 1}>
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
