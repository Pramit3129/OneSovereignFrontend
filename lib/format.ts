import type { AssignmentRole, Case, CaseStatus, DealType, IntakeDecision, IntakeOutcome, PurchaseType, TransactionType } from "./types";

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

// What the backend stores as a property's valuation when the appraisal has none.
export const VALUATION_TBC = "TBC";

// A property's valuation ("850000" or "TBC") as a number; null when it is TBC or unreadable.
export function valuationAmount(valuation: string | null | undefined): number | null {
  if (!valuation || valuation === VALUATION_TBC) return null;
  const amount = Number(valuation);
  return Number.isNaN(amount) ? null : amount;
}

// "850000" -> "$850,000", "TBC" -> "TBC".
export function formatValuation(valuation: string | null | undefined): string {
  const amount = valuationAmount(valuation);
  if (amount === null) return VALUATION_TBC;
  return formatCad(amount).replace(/\.00$/, "");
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

export const DEAL_TYPE_LABELS: Record<DealType, string> = { LAND: "Land", HOUSE: "House" };
export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = { PURCHASE: "Purchase", REFINANCE: "Refinance" };
export const PURCHASE_TYPE_LABELS: Record<PurchaseType, string> = { INDIVIDUAL: "Individual", ASSIGNMENT: "Assignment" };
export const ASSIGNMENT_ROLE_LABELS: Record<AssignmentRole, string> = { ASSIGNOR: "Assignor", ASSIGNEE: "Assignee" };

// ["House", "Purchase", "Assignment"]: the deal in a few words. The purchase type is only named for
// an assignment. A field the backend did not send is left out.
export function dealLabels(caseRow: Pick<Case, "dealType" | "transactionType" | "purchaseType">): string[] {
  const labels: string[] = [];
  if (caseRow.dealType) labels.push(DEAL_TYPE_LABELS[caseRow.dealType]);
  if (caseRow.transactionType) labels.push(TRANSACTION_TYPE_LABELS[caseRow.transactionType]);
  if (caseRow.purchaseType === "ASSIGNMENT") labels.push(PURCHASE_TYPE_LABELS.ASSIGNMENT);
  return labels;
}

export const CASE_STATUS_LABELS: Record<CaseStatus, string> = { NEW: "New", PROCESSING: "Processing", OLD: "Old" };
export const DECISION_LABELS: Record<IntakeDecision, string> = { PENDING: "Pending", APPROVED: "Approved", REJECTED: "Rejected" };

// Short form, for badges.
export const OUTCOME_SHORT_LABELS: Record<IntakeOutcome, string> = {
  specialist: "Specialist",
  conventional: "Conventional",
  shortfall: "Shortfall",
  declined: "Declined",
};

// The chatbot's suggestion in plain words.
export const OUTCOME_LABELS: Record<IntakeOutcome, string> = {
  specialist: "Fits our guidelines: mortgage specialist",
  conventional: "Conventional lender may fit",
  shortfall: "Down payment / equity short",
  declined: "Outside our guidelines",
};

// "single_family" -> "Single family". Null -> "—".
export function readableLabel(value: string | null): string {
  if (!value) return "—";
  const text = value.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatYesNo(value: boolean | null): string {
  if (value === null) return "—";
  return value ? "Yes" : "No";
}
