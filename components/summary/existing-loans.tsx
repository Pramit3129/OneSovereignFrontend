import { formatMoney } from "@/lib/format";
import type { ExecutiveSummary, SummaryProperty } from "@/lib/types";

import { Editable, useEditing } from "./editable";
import { type Column, DataTable } from "./parts";
import { propertyRecord } from "./records";

const POSITIONS = { FIRST: "1st", SECOND: "2nd", OTHER: "Other" };

export function hasExistingLoans(properties: SummaryProperty[]): boolean {
  return properties.some((property) => property.existingMortgages.length > 0);
}

// Null is a blank cell. Edit mode says it is still to be decided.
function staysWords(staysInPlace: boolean | null, editing: boolean): string | null {
  if (staysInPlace === null) return editing ? "Not decided" : null;
  return staysInPlace ? "Stays in place" : "Paid out";
}

export function ExistingLoans({ summary }: { summary: ExecutiveSummary }) {
  const several = summary.properties.length > 1;
  const editing = useEditing();

  const columns: Column[] = [{ label: "Lender" }, { label: "Position" }, { label: "Balance", right: true }, { label: "Stays or paid out" }];
  if (several) columns.unshift({ label: "Property" });

  const rows: React.ReactNode[][] = [];
  for (const property of summary.properties) {
    for (const mortgage of property.existingMortgages) {
      const row: React.ReactNode[] = [
        mortgage.lender,
        POSITIONS[mortgage.position],
        mortgage.balance === null ? null : formatMoney(mortgage.balance),
        staysWords(mortgage.staysInPlace, editing),
      ];
      if (several) row.unshift(property.proposedAddress);
      rows.push(row);
    }
  }

  return (
    <>
      <DataTable title="Existing loans" columns={columns} rows={rows} />
      {summary.properties.map((property, index) => (
        <Editable
          key={property.propertyId}
          record={propertyRecord(property)}
          names={["existingMortgages"]}
          button={several ? "Edit loans, property " + (index + 1) : "Edit loans"}
        />
      ))}
    </>
  );
}
