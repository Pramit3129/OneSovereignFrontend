import type { AssignmentRole, Case, CaseStatus, DealType, DocumentType, IntakeDecision, IntakeOutcome, LoanType, PurchaseType, TransactionType } from "./types";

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
export const LOAN_TYPE_LABELS: Record<LoanType, string> = {
  PURCHASE: "Purchase",
  REFINANCE: "Refinance",
  CONSTRUCTION: "Construction",
  CONSTRUCTION_REFINANCE: "Construction refinance",
};

export function loanTypeOf(caseRow: Pick<Case, "isConstruction" | "transactionType">): LoanType {
  const refinance = caseRow.transactionType === "REFINANCE";
  if (caseRow.isConstruction) return refinance ? "CONSTRUCTION_REFINANCE" : "CONSTRUCTION";
  return refinance ? "REFINANCE" : "PURCHASE";
}

// What the backend stores for a loan type.
export function loanTypeFields(loanType: LoanType): { isConstruction: boolean; transactionType: TransactionType } {
  const isConstruction = loanType === "CONSTRUCTION" || loanType === "CONSTRUCTION_REFINANCE";
  const refinance = loanType === "REFINANCE" || loanType === "CONSTRUCTION_REFINANCE";
  return { isConstruction, transactionType: refinance ? "REFINANCE" : "PURCHASE" };
}

export const PURCHASE_TYPE_LABELS: Record<PurchaseType, string> = { INDIVIDUAL: "Individual", ASSIGNMENT: "Assignment" };
export const ASSIGNMENT_ROLE_LABELS: Record<AssignmentRole, string> = { ASSIGNOR: "Assignor", ASSIGNEE: "Assignee" };

// ["House", "Purchase", "Assignment"]: the deal in a few words. The purchase type is only named for
// an assignment. A field the backend did not send is left out.
export function dealLabels(caseRow: Pick<Case, "dealType" | "transactionType" | "purchaseType" | "isConstruction">): string[] {
  const labels: string[] = [];
  if (caseRow.dealType) labels.push(DEAL_TYPE_LABELS[caseRow.dealType]);
  if (caseRow.transactionType) labels.push(LOAN_TYPE_LABELS[loanTypeOf(caseRow)]);
  if (caseRow.purchaseType === "ASSIGNMENT") labels.push(PURCHASE_TYPE_LABELS.ASSIGNMENT);
  return labels;
}

export const CASE_STATUS_LABELS: Record<CaseStatus, string> = { OPEN: "Open", CLOSED: "Closed" };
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

// Money with whole-dollar amounts left without ".00".
export function formatMoney(value: string | number | null | undefined): string {
  return formatCad(value).replace(/\.00$/, "");
}

// A ratio from the backend: "0.6694" -> "66.9%".
export function formatRatio(ratio: string): string {
  return Number((Number(ratio) * 100).toFixed(1)) + "%";
}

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

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  APPLICATION: "Mortgage applications",
  CREDIT_BUREAU: "Credit bureau",
  ANNUAL_INCOME: "T1 / NOA",
  NET_WORTH: "Personal net worth",
  APPRAISAL: "Appraisal",
  PURCHASE_CONTRACT: "Purchase contract",
  MORTGAGE_STATEMENT: "Mortgage statement",
  RENT_SCHEDULE: "Rent schedule",
  CONSTRUCTION_BUDGET: "Construction budget",
  BUILDER_BIO: "Builder history",
  CONSENT: "Consent",
  OTHER: "Other",
};

// A real moment in time (an upload, a notification): shown in the reader's own time zone.
export function formatLocalDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" });
}

// The same, with the time: "Dec 24, 2026, 12:18 p.m.".
export function formatLocalDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" });
}

// "just now", "5 min ago", "3 h ago", "2 d ago", then the date.
export function formatTimeAgo(iso: string): string {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return minutes + " min ago";
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + " h ago";
  const days = Math.floor(hours / 24);
  if (days < 7) return days + " d ago";
  return formatLocalDate(iso);
}
