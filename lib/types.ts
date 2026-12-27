// Shapes returned by the backend (/api/v1/extract).
// Prisma Decimal columns arrive as decimal strings (e.g. "85000.5"), never numbers.

export type DecimalString = string;

export type DealType = "LAND" | "HOUSE";
export type TransactionType = "PURCHASE" | "REFINANCE";
// ASSIGNMENT: the original buyer (assignor) hands the purchase contract to a new buyer (assignee).
export type PurchaseType = "INDIVIDUAL" | "ASSIGNMENT";
export type AssignmentRole = "ASSIGNOR" | "ASSIGNEE";

// The four kinds of loan: each has its own executive summary.
export type LoanType = "PURCHASE" | "REFINANCE" | "CONSTRUCTION" | "CONSTRUCTION_REFINANCE";

export type MortgagePosition = "FIRST" | "SECOND" | "OTHER";

// An existing mortgage on a property. staysInPlace null: not decided yet.
export type Mortgage = {
  position: MortgagePosition;
  lender: string | null;
  balance: number | null;
  staysInPlace: boolean | null;
};

export type BudgetLine = { item: string; cost: number };

export type BuilderProject = {
  completed: string | null;
  type: string | null;
  address: string | null;
  value: number | null;
};

// OPEN: still being worked on (every case starts here). CLOSED: the broker is done with it.
export type CaseStatus = "OPEN" | "CLOSED";

export type Case = {
  caseId: string;
  status: CaseStatus;
  // Set when the case came from the borrower chatbot.
  borrowerId: string | null;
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
  // With transactionType, this gives the loan type.
  isConstruction: boolean;
  mortgageType: string | null;
  purpose: string | null;
  useOfFunds: string | null;
  exitStrategy: string | null;
  companyName: string | null;
  constructionTimeline: string | null;
  subjectRemovalDate: string | null;
  equityInPlace: DecimalString | null;
  assignmentFee: DecimalString | null;
  constructionCost: DecimalString | null;
  // Percentages: "65" means 65%.
  targetLtv: DecimalString | null;
  landLtv: DecimalString | null;
  costLtv: DecimalString | null;
  constructionBudget: BudgetLine[];
  builderProjects: BuilderProject[];
};

// brokerNotes: what to check before the written texts are sent.
export type DealStoryResult = { case: Case; brokerNotes: string[] };

export type Application = {
  applicationId: string;
  name: string;
  creditScore: number | null;
  annualIncome: DecimalString | null;
  taxYear: number | null;
  // Null unless the case is an ASSIGNMENT.
  assignmentRole: AssignmentRole | null;
  caseId: string;
  totalAssets: DecimalString | null;
  totalLiabilities: DecimalString | null;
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
  asCompletedValue: DecimalString | null;
  asCompletedIncludesGst: boolean | null;
  landValue: DecimalString | null;
  monthlyRent: DecimalString | null;
  appraiser: string | null;
  tenant: string | null;
  description: string | null;
  // Square feet.
  lotSize: DecimalString | null;
  livingSpace: DecimalString | null;
  yearBuilt: number | null;
  bedrooms: number | null;
  bathrooms: DecimalString | null;
  existingMortgages: Mortgage[];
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
  netWorth: DecimalString | null;
  netWorthSource: "PNW" | "APPLICATION" | null;
};

// What the backend calculates for the loan. Money and ratios are strings: "0.6694" is 66.94%.
export type LoanFigures = {
  loanAmount: DecimalString | null;
  loanSource: "TARGET_LTV" | "LAND_AND_COST" | "ENTERED" | null;
  ltvOfPurchase: DecimalString | null;
  ltvOfValue: DecimalString | null;
  valueBasis: "APPRAISED" | "AS_COMPLETED";
  combinedPurchasePrice: DecimalString | null;
  combinedAppraised: DecimalString | null;
  combinedAsCompleted: DecimalString | null;
  combinedLandValue: DecimalString | null;
  totalConstructionCosts: DecimalString | null;
  stayingMortgages: DecimalString | null;
  combinedAnnualIncome: DecimalString | null;
  combinedMonthlyRent: DecimalString | null;
  combinedYearlyRent: DecimalString | null;
  // What would complete the loan and LTV, in plain words.
  missing: string[];
};

export type SummaryProperty = Property & {
  // Refinance with a target LTV only.
  loanAmount: DecimalString | null;
  age: number | null;
  yearlyRent: DecimalString | null;
  asCompletedExGst: DecimalString | null;
};

export type ExecutiveSummary = {
  case: Case;
  applicants: ApplicantSummary[];
  properties: SummaryProperty[];
  template: LoanType;
  figures: LoanFigures;
};

export type NewCase = {
  caseName: string;
  // Real applicants only, not a spouse who is only named on the form.
  noOfApplicant: number;
  dealType: DealType;
  transactionType: TransactionType;
  purchaseType: PurchaseType;
  isConstruction: boolean;
};

export type ApplicationUpdate = {
  name?: string;
  creditScore?: number | null;
  annualIncome?: number | null;
  taxYear?: number | null;
  assignmentRole?: AssignmentRole | null;
  totalAssets?: number | null;
  totalLiabilities?: number | null;
};

// PATCH bodies: only the fields that changed. Money and percentages are numbers, null clears.
export type CaseUpdate = Record<string, unknown>;
export type PropertyUpdate = Record<string, unknown>;

// Broker login and the borrower requests (what the chatbot collected).

export type IntakeDecision = "PENDING" | "APPROVED" | "REJECTED";
export type IntakeOutcome = "specialist" | "conventional" | "shortfall" | "declined";

export type IntakeMortgage = {
  position: number | null;
  balance: number | null;
  interestRate: number | null;
  lender: string | null;
};

export type IntakeOtherProperty = {
  address: string | null;
  value: number | null;
  mortgageBalances: number[];
};

export type IntakeBorrower = {
  borrowerId: string;
  username: string;
  firstName: string;
  lastName: string;
  // The address they sign in with.
  email: string | null;
  // The address emails really go to: the login email until an email change is accepted.
  notificationEmail: string;
  phone: string | null;
  createdAt: string;
};

// Every fact may be null: the borrower has not said it.
export type Intake = {
  intakeId: string;
  // The case made when the broker approved it. Null while pending, and stays null when rejected.
  caseId: string | null;
  // The name the case gets (or got) on approval.
  caseName: string;
  borrowerId: string;
  decision: IntakeDecision;
  decidedAt: string | null;
  // The consent-link email, saved by the server: the last send (when, and to which address) and how
  // many were sent in all. A count of 0 means it was never emailed.
  consentEmailedAt: string | null;
  consentEmailedTo: string | null;
  consentEmailCount: number;
  createdAt: string;
  updatedAt: string;
  situation: string | null;
  referralSource: string | null;
  transactionType: "purchase" | "refinance" | null;
  propertyCity: string | null;
  propertyProvince: string | null;
  propertyType: string | null;
  propertyValue: DecimalString | null;
  valuationSource: string | null;
  downPayment: DecimalString | null;
  hasPurchaseContract: boolean | null;
  subjectRemovalDate: string | null;
  lookingDuration: string | null;
  mortgages: IntakeMortgage[] | null;
  refinanceReason: string | null;
  paymentsUpToDate: boolean | null;
  spokeToBankOrBroker: boolean | null;
  bankFeedback: string | null;
  canAddFunds: boolean | null;
  additionalFunds: DecimalString | null;
  additionalFundsSource: string | null;
  hasOtherProperties: boolean | null;
  otherProperties: IntakeOtherProperty[] | null;
  fullName: string | null;
  phone: string | null;
  email: string | null;
  notes: string | null;
  outcome: IntakeOutcome | null;
  outcomeReason: string | null;
  borrower: IntakeBorrower;
  case: { caseId: string; caseName: string; status: CaseStatus } | null;
};

// emailError: why the consent link could not be emailed on approval. Null: it was sent.
export type ApproveResult = { intake: Intake; applied: string[]; emailError: string | null };

// The borrower was emailed the consent link of their case.
export type ConsentEmailResult = { sentTo: string; sentAt: string; sentCount: number; link: string; emailId: string };

// Stored documents, the pipeline that reads them, and notifications.

// What a document is for, not its file format. CONSENT and OTHER are never read.
export type DocumentType =
  | "APPLICATION"
  | "CREDIT_BUREAU"
  | "ANNUAL_INCOME"
  | "NET_WORTH"
  | "APPRAISAL"
  | "PURCHASE_CONTRACT"
  | "MORTGAGE_STATEMENT"
  | "RENT_SCHEDULE"
  | "CONSTRUCTION_BUDGET"
  | "BUILDER_BIO"
  | "CONSENT"
  | "OTHER";

export type CaseDocument = {
  documentId: string;
  caseId: string;
  type: DocumentType;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: "BORROWER" | "BROKER";
  uploadedAt: string;
  // Set on a file sent to one of the broker's own upload fields. Its type is then OTHER.
  customRequestId: string | null;
};

export type DocumentRequest = { type: DocumentType; required: boolean };

// An upload field the broker named ("Driving licence"), asked beside the default documents.
export type CustomRequest = { id: string; label: string; required: boolean };

// As sent when saving: a field not saved yet has no id.
export type CustomRequestDraft = { id?: string; label: string; required: boolean };

export type StepStatus = "RUNNING" | "DONE" | "FAILED";

export type PipelineStep = {
  type: DocumentType;
  // Null: never run.
  status: StepStatus | null;
  error: string | null;
  // Says what kind of failure `error` is. Null on steps saved before codes existed.
  errorCode: string | null;
  finishedAt: string | null;
  // Has documents that have not all been read successfully.
  needsRun: boolean;
};

export type PipelineMode = "pending" | "all" | "one";

export type CaseDocuments = {
  caseId: string;
  // Null: the broker made this case.
  borrower: { firstName: string; lastName: string; email: string | null; notificationEmail: string } | null;
  decision: IntakeDecision | null;
  consent: CaseDocument | null;
  requests: DocumentRequest[];
  requestsSaved: boolean;
  // Oldest first.
  customRequests: CustomRequest[];
  documents: CaseDocument[];
  steps: PipelineStep[];
  running: boolean;
};

export type DocumentPreview = { url: string; mimeType: string; filename: string };

// Checked again by the server on every load. False: that part changed after signing. pdf is null
// when storage could not be read.
export type ConsentChecks = { form: boolean; signature: boolean; record: boolean; pdf: boolean | null; seal: boolean };

// One signature the borrower made on the consent page, with its full signing record.
export type ConsentRecord = {
  consentId: string;
  // The case's PDF of it. Null once that document was deleted; the record stays.
  documentId: string | null;
  caseName: string;
  formVersion: string;
  formSha256: string;
  acceptedStatements: string[];
  // The name the borrower typed, and the account they were signed in to.
  signerName: string;
  accountName: string;
  accountEmail: string;
  accountPhone: string;
  signatureMethod: "DRAWN" | "TYPED";
  signatureSha256: string;
  signedAt: string;
  ipAddress: string | null;
  userAgent: string | null;
  timeZone: string | null;
  // The code emailed to the account and entered to sign. Null on signatures made before codes.
  emailCheck: { sentTo: string; sentAt: string; messageId: string } | null;
  // Each email of the signed PDF to the borrower, oldest first. messageId is null when it failed.
  copies: { sentTo: string; sentAt: string; messageId: string | null; error: string | null }[];
  recordSha256: string;
  pdfSha256: string;
  verified: boolean;
  checks: ConsentChecks;
};

export type ConsentRecords = { caseId: string; records: ConsentRecord[] };

// The borrower asked the chatbot to send their emails somewhere else. Nothing changes until the broker accepts.
export type EmailChange = {
  emailChangeId: string;
  borrowerId: string;
  oldEmail: string;
  newEmail: string;
  decision: IntakeDecision;
  decidedAt: string | null;
  createdAt: string;
  borrower: IntakeBorrower;
};

// One per approved open case that was sent the consent link after accepting. error null: it was sent.
export type EmailResult = { intakeId: string; caseName: string; sentTo: string; error: string | null };

export type AcceptEmailChangeResult = { emailChange: EmailChange; emails: EmailResult[] };

export type Notification = {
  notificationId: string;
  // Null when it is not about a case (an email change request).
  caseId: string | null;
  caseName: string | null;
  kind: "CONSENT_UPLOADED" | "DOCUMENT_UPLOADED" | "REQUIRED_DOCUMENTS_READY" | "PIPELINE_FINISHED" | "EMAIL_CHANGE_REQUESTED";
  message: string;
  readAt: string | null;
  createdAt: string;
};

export type Notifications = { unread: number; items: Notification[] };

// A picture of the summary. position null: kept, but not shown on the summary. url is a signed link
// that lasts 10 minutes.
export type SummaryPicture = {
  pictureId: string;
  source: "APPRAISAL" | "BROKER";
  caption: string | null;
  position: number | null;
  url: string;
};
