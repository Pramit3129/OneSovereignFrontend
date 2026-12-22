import { formatMoney } from "@/lib/format";
import type { ExecutiveSummary } from "@/lib/types";

import { type Column, DataTable, NOT_SET } from "./parts";

const POSITIONS = { FIRST: "1st", SECOND: "2nd", OTHER: "Other" };

function staysWords(staysInPlace: boolean | null): string {
  if (staysInPlace === null) return "Not decided";
  return staysInPlace ? "Stays in place" : "Paid out";
}

export function ExistingLoans({ summary }: { summary: ExecutiveSummary }) {
  const several = summary.properties.length > 1;

  const columns: Column[] = [{ label: "Lender" }, { label: "Position" }, { label: "Balance", right: true }, { label: "Stays or paid out" }];
  if (several) columns.unshift({ label: "Property" });

  const rows: React.ReactNode[][] = [];
  for (const property of summary.properties) {
    for (const mortgage of property.existingMortgages) {
      const row: React.ReactNode[] = [
        mortgage.lender ?? NOT_SET,
        POSITIONS[mortgage.position],
        mortgage.balance === null ? NOT_SET : formatMoney(mortgage.balance),
        staysWords(mortgage.staysInPlace),
      ];
      if (several) row.unshift(property.proposedAddress);
      rows.push(row);
    }
  }

  return <DataTable title="Existing loans" columns={columns} rows={rows} />;
}
