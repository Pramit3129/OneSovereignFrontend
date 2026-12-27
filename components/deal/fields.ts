// What the broker can edit: which fields each loan type uses, and how a stored value turns into
// form text and back.

import { toDateInputValue, VALUATION_TBC } from "@/lib/format";
import type { LoanType } from "@/lib/types";

export type FieldKind = "text" | "longtext" | "money" | "percent" | "decimal" | "integer" | "date" | "choice" | "list";

export type Choice = { value: string; label: string };

export type Field = {
  name: string;
  label: string;
  kind: FieldKind;
  // Left out: every loan type uses it.
  types?: LoanType[];
  hint?: string;
  required?: boolean;
  // For money that can be below zero.
  signed?: boolean;
  choices?: Choice[];
  // For a list: the fields of one row, and the text of its add button.
  columns?: Field[];
  addLabel?: string;
};

export type FieldGroup = { title: string; fields: Field[] };

// What is typed in the form: text, or for a list one record of texts per row.
export type DraftRow = Record<string, string>;
export type Draft = string | DraftRow[];
export type Edits = Record<string, Draft>;

const PURCHASE_BASED: LoanType[] = ["PURCHASE", "CONSTRUCTION"];
const HAS_PRICE: LoanType[] = ["PURCHASE", "CONSTRUCTION", "CONSTRUCTION_REFINANCE"];
const CONSTRUCTION: LoanType[] = ["CONSTRUCTION", "CONSTRUCTION_REFINANCE"];
const HAS_RENT: LoanType[] = ["PURCHASE", "REFINANCE"];
export const HAS_MORTGAGES: LoanType[] = ["REFINANCE", "CONSTRUCTION_REFINANCE"];

export const CASE_GROUPS: FieldGroup[] = [
  {
    title: "Loan",
    fields: [
      { name: "mortgageType", label: "Type of mortgage", kind: "text" },
      { name: "requestedLoanAmount", label: "Requested loan amount", kind: "money", hint: "Used when the loan cannot be calculated." },
      { name: "targetLtv", label: "Target LTV", kind: "percent" },
      { name: "landLtv", label: "Land LTV", kind: "percent", types: CONSTRUCTION, hint: "With cost LTV, replaces the target LTV." },
      { name: "costLtv", label: "Construction cost LTV", kind: "percent", types: CONSTRUCTION },
      { name: "completionDate", label: "Closing date", kind: "date" },
      { name: "subjectRemovalDate", label: "Subject removal date", kind: "date", types: PURCHASE_BASED },
      { name: "companyName", label: "Company name", kind: "text" },
    ],
  },
  {
    title: "Purpose and exit",
    fields: [
      { name: "purpose", label: "Purpose", kind: "longtext", hint: "Left empty, the summary writes one from the known facts." },
      { name: "useOfFunds", label: "Use of funds", kind: "longtext" },
      { name: "exitStrategy", label: "Exit strategy", kind: "longtext" },
    ],
  },
  {
    title: "Construction",
    fields: [
      { name: "constructionCost", label: "Total construction cost", kind: "money", types: CONSTRUCTION, hint: "Left empty, the budget lines are added up." },
      { name: "serviceCost", label: "Cost to complete servicing", kind: "money", types: CONSTRUCTION },
      { name: "equityInPlace", label: "Equity in place", kind: "money", types: CONSTRUCTION },
      { name: "assignmentFee", label: "Assignment fee", kind: "money", types: CONSTRUCTION },
      { name: "constructionTimeline", label: "Construction timeline", kind: "text", types: CONSTRUCTION },
      {
        name: "constructionBudget",
        label: "Construction budget",
        kind: "list",
        types: CONSTRUCTION,
        addLabel: "Add budget line",
        columns: [
          { name: "item", label: "Item", kind: "text", required: true },
          { name: "cost", label: "Cost", kind: "money", required: true },
        ],
      },
    ],
  },
  {
    title: "Builder history",
    fields: [
      {
        name: "builderProjects",
        label: "Past projects",
        kind: "list",
        types: CONSTRUCTION,
        addLabel: "Add project",
        columns: [
          { name: "completed", label: "Completed", kind: "text" },
          { name: "type", label: "Type", kind: "text" },
          { name: "address", label: "Address", kind: "text" },
          { name: "value", label: "Value", kind: "money" },
        ],
      },
    ],
  },
];

const MORTGAGES: Field = {
  name: "existingMortgages",
  label: "Mortgages on this property",
  kind: "list",
  addLabel: "Add mortgage",
  hint: "A mortgage that stays in place counts in the LTV.",
  columns: [
    {
      name: "position",
      label: "Position",
      kind: "choice",
      choices: [
        { value: "FIRST", label: "1st" },
        { value: "SECOND", label: "2nd" },
        { value: "OTHER", label: "Other" },
      ],
    },
    { name: "lender", label: "Lender", kind: "text" },
    { name: "balance", label: "Balance", kind: "money" },
    {
      name: "staysInPlace",
      label: "Stays or paid out",
      kind: "choice",
      choices: [
        { value: "", label: "Not decided" },
        { value: "yes", label: "Stays in place" },
        { value: "no", label: "Paid out" },
      ],
    },
  ],
};

// A property's values in small groups, so a long list reads in parts: where it is, what it is
// worth, what it costs, and the building itself.
export const PROPERTY_GROUPS: FieldGroup[] = [
  {
    title: "Address",
    fields: [
      { name: "proposedAddress", label: "Property address", kind: "text", required: true },
      { name: "legalAddress", label: "Legal address", kind: "text" },
    ],
  },
  {
    title: "Valuation",
    fields: [
      { name: "appraiser", label: "Appraiser (valuation method)", kind: "text" },
      { name: "valuation", label: "Valuation as is", kind: "money" },
      { name: "asCompletedValue", label: "Valuation as completed", kind: "money" },
      {
        name: "asCompletedIncludesGst",
        label: "As-completed value includes GST",
        kind: "choice",
        types: CONSTRUCTION,
        choices: [
          { value: "", label: "Not set" },
          { value: "yes", label: "Yes" },
          { value: "no", label: "No" },
        ],
      },
      { name: "landValue", label: "Land-only value", kind: "money", types: CONSTRUCTION },
    ],
  },
  {
    title: "Purchase",
    fields: [
      { name: "purchasePrice", label: "Purchase price", kind: "money", types: HAS_PRICE },
      { name: "depositGiven", label: "Deposit given", kind: "money", types: HAS_PRICE },
    ],
  },
  {
    title: "The building",
    fields: [
      { name: "lotSize", label: "Lot size (sq ft)", kind: "decimal" },
      { name: "livingSpace", label: "Living space (sq ft)", kind: "decimal" },
      { name: "yearBuilt", label: "Year built", kind: "integer" },
      { name: "bedrooms", label: "Bedrooms", kind: "integer" },
      { name: "bathrooms", label: "Bathrooms", kind: "decimal" },
      { name: "description", label: "Description", kind: "longtext" },
    ],
  },
  {
    title: "Rent",
    fields: [
      { name: "monthlyRent", label: "Monthly rent", kind: "money", types: HAS_RENT },
      { name: "tenant", label: "Tenant", kind: "text", types: HAS_RENT },
    ],
  },
  { title: "Existing mortgages", fields: [MORTGAGES] },
];

export const APPLICANT_FIELDS: Field[] = [
  { name: "totalAssets", label: "Total assets", kind: "money" },
  { name: "totalLiabilities", label: "Total liabilities", kind: "money" },
];

// On an assignment: read from the assignment agreement with the contract, or set here.
export const ASSIGNMENT_ROLE_FIELD: Field = {
  name: "assignmentRole",
  label: "Assignment role",
  kind: "choice",
  hint: "Read from the assignment agreement, with the contract.",
  choices: [
    { value: "", label: "No role" },
    { value: "ASSIGNOR", label: "Assignor" },
    { value: "ASSIGNEE", label: "Assignee" },
  ],
};

// Changed on the summary itself only, so they are not part of the Deal details form.
export const CASE_NAME_FIELD: Field = { name: "caseName", label: "Case name", kind: "text", required: true };
export const APPLICANT_SUMMARY_FIELDS: Field[] = [
  { name: "name", label: "Client name", kind: "text", required: true },
  { name: "creditScore", label: "Credit score", kind: "integer" },
  { name: "annualIncome", label: "Annual income", kind: "money" },
  { name: "taxYear", label: "Tax year", kind: "integer" },
];
export const NET_WORTH_FIELD: Field = { name: "netWorth", label: "Net worth", kind: "money", signed: true };
export const CAPTION_FIELD: Field = { name: "caption", label: "Caption", kind: "text" };

export function fieldsFor(fields: Field[], loanType: LoanType): Field[] {
  return fields.filter((field) => !field.types || field.types.includes(loanType));
}

// A stored value as the text of its input.
export function toText(value: unknown, kind: FieldKind): string {
  if (value === null || value === undefined || value === VALUATION_TBC) return "";
  if (value === true) return "yes";
  if (value === false) return "no";
  if (kind === "date") return toDateInputValue(String(value));
  return String(value);
}

export function toDraft(value: unknown, field: Field): Draft {
  if (field.kind !== "list") return toText(value, field.kind);
  const rows = (value ?? []) as Record<string, unknown>[];
  return rows.map((row) => {
    const draft: DraftRow = {};
    for (const column of field.columns!) draft[column.name] = toText(row[column.name], column.kind);
    return draft;
  });
}

// The text of an input as the value to send. Empty clears to null. Only a choice turns "yes" and
// "no" into true and false: a tenant called "no" stays text.
function toValue(text: string, kind: FieldKind): unknown {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  if (kind === "money" || kind === "percent" || kind === "decimal" || kind === "integer") return Number(trimmed);
  if (kind === "choice" && trimmed === "yes") return true;
  if (kind === "choice" && trimmed === "no") return false;
  return trimmed;
}

function fromDraft(draft: Draft, field: Field): unknown {
  if (typeof draft === "string") return toValue(draft, field.kind);
  return draft.map((row) => {
    const value: Record<string, unknown> = {};
    for (const column of field.columns!) value[column.name] = toValue(row[column.name], column.kind);
    return value;
  });
}

// Only what the broker really changed, ready to send. Lists are sent whole.
export function changedValues(fields: Field[], row: object, edits: Edits = {}): Record<string, unknown> {
  const stored = row as Record<string, unknown>;
  const changes: Record<string, unknown> = {};
  for (const field of fields) {
    const edit = edits[field.name];
    if (edit === undefined) continue;
    if (JSON.stringify(edit) === JSON.stringify(toDraft(stored[field.name], field))) continue;
    changes[field.name] = fromDraft(edit, field);
  }
  return changes;
}
