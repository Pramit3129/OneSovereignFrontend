// The documents only some loan types use. The backend's `steps` says which a case has; all are optional.

import type { DocKind } from "@/components/landing-art";

import type { DocumentType } from "./types";

export type LoanDocument = {
  type: DocumentType;
  id: string;
  kind: DocKind;
  title: string;
  short: string;
  description: string;
  emptyText: string;
  // Read against the properties, so the appraisal comes first.
  needsProperties: boolean;
};

export const LOAN_DOCUMENTS: LoanDocument[] = [
  {
    type: "MORTGAGE_STATEMENT",
    id: "doc-mortgage",
    kind: "mortgage",
    title: "Mortgage statement",
    short: "Mortgage",
    description: "Reads the existing mortgages: lender, position and balance.",
    emptyText: "Existing mortgages appear here after the upload.",
    needsProperties: true,
  },
  {
    type: "RENT_SCHEDULE",
    id: "doc-rent",
    kind: "rent",
    title: "Rent schedule",
    short: "Rent",
    description: "Reads the monthly rent and the tenant.",
    emptyText: "Rent and tenant appear here after the upload.",
    needsProperties: true,
  },
  {
    type: "CONSTRUCTION_BUDGET",
    id: "doc-budget",
    kind: "budget",
    title: "Construction budget",
    short: "Budget",
    description: "Reads the budget lines and their costs.",
    emptyText: "Budget lines appear here after the upload.",
    needsProperties: false,
  },
  {
    type: "BUILDER_BIO",
    id: "doc-builder",
    kind: "builder",
    title: "Builder history",
    short: "Builder",
    description: "Reads the builder's past projects.",
    emptyText: "Past projects appear here after the upload.",
    needsProperties: false,
  },
];
