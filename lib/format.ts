const cadFormatter = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
});

// Decimal strings from the API ("85000.5") or numbers -> "$85,000.50". Null -> "—".
export function formatCad(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const amount = Number(value);
  if (Number.isNaN(amount)) return "—";
  return cadFormatter.format(amount);
}

const cadWholeFormatter = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
  maximumFractionDigits: 0,
});

// 2700000 -> "$2,700,000": for overviews, where cents are noise.
export function formatCadWhole(amount: number): string {
  return cadWholeFormatter.format(amount);
}

// Adds up decimal strings from the API, skipping blanks. Null when there is nothing to add.
export function sumAmounts(values: (string | null | undefined)[]): number | null {
  let total = 0;
  let any = false;
  for (const value of values) {
    if (value === null || value === undefined || value === "") continue;
    const amount = Number(value);
    if (Number.isNaN(amount)) continue;
    total += amount;
    any = true;
  }
  return any ? total : null;
}

// "2027-03-15T00:00:00.000Z" -> "2027-03-15".
// The backend stores dates at midnight UTC, so read the UTC date: local time in
// Canada is behind UTC and would show the day before.
export function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

// "2027-03-15T00:00:00.000Z" -> "Mar 15, 2027", formatted in UTC for the same reason.
export function formatUtcDate(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-CA", {
    timeZone: "UTC",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// "2027-03-15T00:00:00.000Z" -> "March 15, 2027" (UTC, see above).
export function formatUtcDateLong(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-CA", {
    timeZone: "UTC",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function formatTaxYear(taxYear: number | null): string {
  if (taxYear === null) return "—";
  return `${taxYear} T1/NOA`;
}
