// Shapes returned by the backend (/api/v1/extract).
// Prisma Decimal columns arrive as decimal strings (e.g. "85000.5"), never numbers.

export type DecimalString = string;

export type DealType = "LAND" | "HOUSE";
export type TransactionType = "PURCHASE" | "REFINANCE";
// ASSIGNMENT: the original buyer (assignor) hands the purchase contract to a new buyer (assignee).
export type PurchaseType = "INDIVIDUAL" | "ASSIGNMENT";
export type AssignmentRole = "ASSIGNOR" | "ASSIGNEE";

export type Case = {
  caseId: string;
  caseName: string;
  noOfApplicant: number;
  dealType: DealType;
  transactionType: TransactionType;
  purchaseType: PurchaseType;
  // ISO string at midnight UTC, e.g. "2027-03-15T00:00:00.000Z".
  completionDate: string | null;
  serviceCost: DecimalString | null;
  requestedLoanAmount: DecimalString | null;
  aiCost: DecimalString;
};

export type Application = {
  applicationId: string;
  name: string;
  creditScore: number | null;
  annualIncome: DecimalString | null;
  taxYear: number | null;
  // Null unless the case is an ASSIGNMENT.
  assignmentRole: AssignmentRole | null;
  caseId: string;
};

export type ApplicantRef = { applicationId: string; name: string };

export type FinancialRecord = {
  financialRecordId: string;
  applicationId: string;
  applicantName: string;
  netWorthType: "INDIVIDUAL" | "COMBINED";
  netWorth: DecimalString | null;
  secondaryApplicants: ApplicantRef[];
};

export type Property = {
  propertyId: string;
  proposedAddress: string;
  legalAddress: string | null;
  purchasePrice: DecimalString | null;
  depositGiven: DecimalString | null;
  // Market value from the appraisal report, as text: a plain dollar amount ("850000", no "$" or
  // commas), or "TBC" when the report has none. Never null.
  valuation: string;
  caseId: string;
};

// One item per applicant the T1/NOA upload updated.
export type AnnualIncomeResult = {
  applicationId: string;
  name: string;
  annualIncome: DecimalString | null;
  taxYear: number | null;
};

// GET /api/v1/executive-summary/:caseId
// PRIMARY: first person on a combined net worth statement. SECONDARY: covered by
// someone else's statement (primaryApplicantId points to them). INDIVIDUAL: on their own.
export type SummaryRole = "PRIMARY" | "SECONDARY" | "INDIVIDUAL";

export type ApplicantSummary = {
  applicationId: string;
  name: string;
  creditScore: number | null;
  annualIncome: DecimalString | null;
  taxYear: number | null;
  role: SummaryRole;
  assignmentRole: AssignmentRole | null;
  primaryApplicantId: string | null;
  secondaryApplicants: ApplicantRef[];
  financialRecord: {
    financialRecordId: string;
    netWorthType: "INDIVIDUAL" | "COMBINED";
    netWorth: DecimalString | null;
  } | null;
  // Own income for INDIVIDUAL, primary + secondaries for PRIMARY, null for SECONDARY.
  combinedAnnualIncome: DecimalString | null;
};

export type ExecutiveSummary = {
  case: Case;
  applicants: ApplicantSummary[];
  properties: Property[];
};

export type NewCase = {
  caseName: string;
  // Real applicants only, not a spouse who is only named on the form.
  noOfApplicant: number;
  dealType: DealType;
  transactionType: TransactionType;
  purchaseType: PurchaseType;
};

export type ApplicationUpdate = {
  annualIncome?: number;
  taxYear?: number;
};
