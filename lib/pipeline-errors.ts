// What a failed pipeline step means for the broker. The backend's `error` says what happened;
// here its `errorCode` gets the kind of problem and what to do about it.
import { ERROR_HINTS } from "./api";
import { DOCUMENT_TYPE_LABELS } from "./format";
import type { PipelineStep } from "./types";

const AI_SERVICE = "AI service problem";
const AI_READING = "The AI could not read this document";
const DOCUMENT = "Problem in the document";
const NEEDS_OTHER = "Another document is needed first";
const SYSTEM = "System problem";

type Explanation = { title: string; fix: string };

const EXPLANATIONS: Record<string, Explanation> = {
  ai_key_invalid: {
    title: AI_SERVICE,
    fix: "The document is fine. Set a valid OPENAI_API_KEY in the backend .env, restart the backend, then run the pipeline again.",
  },
  ai_quota_exceeded: {
    title: AI_SERVICE,
    fix: "The document is fine. Add credit to the OpenAI account, then run the pipeline again.",
  },
  ai_busy: { title: AI_SERVICE, fix: "The document is fine. Wait a minute, then run the pipeline again." },
  ai_unreachable: {
    title: AI_SERVICE,
    fix: "The document is fine. Check the server's internet connection, then run the pipeline again.",
  },
  ai_model_unavailable: {
    title: AI_SERVICE,
    fix: "The document is fine. Give the OpenAI key access to this model, or set another key in the backend .env and restart it, then run the pipeline again.",
  },
  ai_unavailable: {
    title: AI_SERVICE,
    fix: "The document is fine. " + ERROR_HINTS.ai_unavailable + " Restart it, then run the pipeline again.",
  },

  ai_request_rejected: {
    title: AI_READING,
    fix: "Check that the files open normally, or replace them with smaller or clearer copies, then run again.",
  },
  ai_refused: { title: AI_READING, fix: "Check that these are the right files for this group, then run again." },
  ai_answer_incomplete: { title: AI_READING, fix: "Run again. If it stops again, use fewer or smaller files." },
  ai_answer_invalid: { title: AI_READING, fix: "Run again. If it keeps happening, add a clearer copy of the file." },
  unreadable_file: {
    title: AI_READING,
    fix: "Delete that file, add an undamaged copy without a password, then run again.",
  },
  unsupported_file: { title: AI_READING, fix: "Delete that file, add it as a PDF, PNG or JPEG, then run again." },
  too_many_pages: {
    title: AI_READING,
    fix: "All files in this group are counted together. Keep only the pages that are needed, then run again.",
  },
  files_too_large: {
    title: AI_READING,
    fix: "All files in this group are sent together. Compress them or remove extra ones, then run again.",
  },

  applicant_count_mismatch: {
    title: DOCUMENT,
    fix: "Each applicant needs their own application form (a spouse named on another form is not counted). Add missing forms or remove ones that do not belong, then run again.",
  },
  assignment_roles_missing: { title: DOCUMENT, fix: ERROR_HINTS.assignment_roles_missing + " Add both here, then run again." },
  applicant_not_found: {
    title: DOCUMENT,
    fix: "Check that the file belongs to someone on this case. If it does, check that their mortgage application was added and read.",
  },
  applicant_ambiguous: {
    title: DOCUMENT,
    fix: "Two applicants have names too alike to tell apart. Compare the names on their applications with this document.",
  },
  duplicate_applicant: {
    title: DOCUMENT,
    fix: "Keep only the latest report or statement for each person in this group, then run again.",
  },
  no_credit_score_found: {
    title: DOCUMENT,
    fix: "Check that this group has the credit bureau report and that the score is visible, then run again.",
  },
  invalid_credit_score: {
    title: DOCUMENT,
    fix: "Check the score on the report, add a clearer copy if it is hard to read, then run again.",
  },
  no_income_found: {
    title: DOCUMENT,
    fix: "Add a T1 return or Notice of Assessment that shows total income (line 15000), then run again.",
  },
  invalid_annual_income: {
    title: DOCUMENT,
    fix: "Check the total income on the T1 / NOA, add a clearer copy if it is hard to read, then run again.",
  },
  no_net_worth_found: {
    title: DOCUMENT,
    fix: "Check that this group has a personal net worth statement showing the net worth, then run again.",
  },
  invalid_statement: {
    title: DOCUMENT,
    fix: "Check that each statement names who it covers: one person, or everyone on a combined statement.",
  },
  no_address_found: {
    title: DOCUMENT,
    fix: "Check that this group has the appraisal report, including the page with the property address.",
  },
  no_purchase_price_found: {
    title: DOCUMENT,
    fix: "Check that this group has the purchase contract, including the page with the price, then run again.",
  },
  no_mortgage_found: {
    title: DOCUMENT,
    fix: "Check that this group has the mortgage statement showing the balance, then run again.",
  },
  no_rent_found: {
    title: DOCUMENT,
    fix: "Check that this group has the rent schedule or lease showing the monthly rent, then run again.",
  },
  no_construction_costs_found: {
    title: DOCUMENT,
    fix: "Check that this group has the construction budget with its costs, then run again.",
  },
  no_projects_found: {
    title: DOCUMENT,
    fix: "Check that this group has the builder's history listing past projects, then run again.",
  },
  unknown_property: {
    title: DOCUMENT,
    fix: "Check that the contract is for the property in the appraisal. Remove contracts for other properties.",
  },
  duplicate_property: { title: DOCUMENT, fix: "Keep one contract for each property in this group, then run again." },
  invalid_deposit: {
    title: DOCUMENT,
    fix: "Check the deposits and price in the contract and its addenda, then run again.",
  },
  invalid_completion_date: {
    title: DOCUMENT,
    fix: "Check that the completion date in the contract is a real, readable date, then run again.",
  },

  no_applicants: { title: NEEDS_OTHER, fix: ERROR_HINTS.no_applicants + " Then run the pipeline again." },
  no_properties: { title: NEEDS_OTHER, fix: ERROR_HINTS.no_properties + " Then run the pipeline again." },

  file_not_loaded: { title: SYSTEM, fix: "Run again. If it fails again, delete the file and add it once more." },
  storage_unavailable: { title: SYSTEM, fix: ERROR_HINTS.storage_unavailable + " Then run the pipeline again." },
  server_restarted: { title: SYSTEM, fix: "Nothing is wrong with the document." },
  unexpected_error: { title: SYSTEM, fix: "Run again. If it fails again, check the server log." },
};

const UNKNOWN: Explanation = { title: "Could not be read", fix: "Run again." };

export function explainError(errorCode: string | null): Explanation {
  if (errorCode && EXPLANATIONS[errorCode]) return EXPLANATIONS[errorCode];
  return UNKNOWN;
}

// True when the step only failed because the step it depends on failed in the same run.
function failedBecauseOfEarlier(step: PipelineStep, steps: PipelineStep[]): boolean {
  let neededType = null;
  if (step.errorCode === "no_applicants") neededType = "APPLICATION";
  if (step.errorCode === "no_properties") neededType = "APPRAISAL";
  return steps.some((other) => other.type === neededType && other.status === "FAILED");
}

// One message per problem, naming the documents it stopped. An AI service problem is one
// problem, even when its wording differs between steps.
export function failureMessages(steps: PipelineStep[]): string[] {
  const groups: { key: string; labels: string[]; error: string }[] = [];
  for (const step of steps) {
    if (step.status !== "FAILED" || failedBecauseOfEarlier(step, steps)) continue;
    const error = step.error ?? "";
    const isAiService = explainError(step.errorCode).title === AI_SERVICE;
    const key = isAiService ? AI_SERVICE : error;
    const label = DOCUMENT_TYPE_LABELS[step.type];

    const group = groups.find((item) => item.key === key);
    if (group) group.labels.push(label);
    else groups.push({ key, labels: [label], error });
  }
  return groups.map((group) => `Could not read ${group.labels.join(", ")}. ${group.error}`);
}
