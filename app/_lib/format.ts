import type { ApplicationData } from "./api";

const wholeDollars = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 });
const withCents = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", minimumFractionDigits: 2 });

export function money(value: number): string {
  const formatted = Number.isInteger(value) ? wholeDollars.format(Math.abs(value)) : withCents.format(Math.abs(value));
  return value < 0 ? `−${formatted}` : formatted;
}

// Compact form for tight spots: $1.2M, $250K.
export function moneyShort(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "−" : "";
  if (abs >= 1_000_000) return `${sign}$${trim(abs / 1_000_000)}M`;
  if (abs >= 1_000) return `${sign}$${trim(abs / 1_000)}K`;
  return `${sign}$${abs}`;
}

function trim(n: number): string {
  return n.toFixed(n >= 100 ? 0 : 1).replace(/\.0$/, "");
}

// "1980-05-14" → "14 May 1980". Parsed by hand so the time zone never shifts the day.
export function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-CA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

export function ageFrom(iso: string, today = new Date()): number {
  const [y, m, d] = iso.split("-").map(Number);
  let age = today.getFullYear() - y;
  if (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)) age--;
  return age;
}

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const ASSET_ITEMS: Record<string, string> = {
  savings: "Savings account",
  rrsp: "RRSP",
  stocks: "Stocks / bonds",
  vehicles: "Vehicle current value",
  accounts_receivable: "Accounts receivable",
  other: "Other assets",
};

const LIABILITY_ITEMS: Record<string, string> = {
  personal_loans: "Personal loan balance",
  credit_cards: "Credit card balance",
};

// Turns a backend input path such as "properties_owned[1].value" into words a broker understands.
export function describeInput(path: string, data?: ApplicationData): string {
  let match = path.match(/^properties_owned\[(\d+)\]\.mortgages\[(\d+)\]\.balance$/);
  if (match) return `Property ${+match[1] + 1}, mortgage ${+match[2] + 1}: balance is unreadable`;

  match = path.match(/^properties_owned\[(\d+)\]\.value$/);
  if (match) {
    const address = data?.properties_owned[+match[1]]?.address;
    return `Property ${+match[1] + 1}${address ? ` (${address})` : ""}: valuation is missing`;
  }

  match = path.match(/^companies\[(\d+)\]\.value$/);
  if (match) {
    const name = data?.companies[+match[1]]?.name;
    return `${name ?? `Company ${+match[1] + 1}`}: value is missing`;
  }

  match = path.match(/^other_(assets|liabilities)\.(\w+)(?:\[(\d+)\])?$/);
  if (match) {
    const labels = match[1] === "assets" ? ASSET_ITEMS : LIABILITY_ITEMS;
    const label = labels[match[2]] ?? match[2].replaceAll("_", " ");
    const row = match[3] !== undefined ? ` ${+match[3] + 1}` : "";
    return `${label}${row}: amount is unreadable`;
  }

  return path;
}
