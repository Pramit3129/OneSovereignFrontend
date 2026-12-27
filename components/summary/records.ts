// The records behind the values on the summary, ready for <Editable>.
import { createFinancialRecord, updateApplication, updateCase, updateFinancialRecord, updateProperty } from "@/lib/api";
import type { ApplicantSummary, Case, LoanType, Property } from "@/lib/types";

import { APPLICANT_SUMMARY_FIELDS, ASSIGNMENT_ROLE_FIELD, CASE_GROUPS, CASE_NAME_FIELD, NET_WORTH_FIELD, PROPERTY_GROUPS } from "../deal/fields";
import type { EditRecord } from "./editable";

const CASE_FIELDS = [CASE_NAME_FIELD, ...CASE_GROUPS.flatMap((group) => group.fields)];
const PROPERTY_FIELDS = PROPERTY_GROUPS.flatMap((group) => group.fields);
const APPLICANT_FIELDS = [...APPLICANT_SUMMARY_FIELDS, ASSIGNMENT_ROLE_FIELD];

export function isConstructionTemplate(template: LoanType): boolean {
  return template === "CONSTRUCTION" || template === "CONSTRUCTION_REFINANCE";
}

// `row` is given when the paper shows more than what is stored (the built purpose).
export function caseRecord(caseRow: Case, row: object = caseRow): EditRecord {
  return { row, fields: CASE_FIELDS, save: (changes) => updateCase(caseRow.caseId, changes) };
}

export function propertyRecord(property: Property): EditRecord {
  return {
    row: property,
    fields: PROPERTY_FIELDS,
    about: property.proposedAddress,
    save: (changes) => updateProperty(property.propertyId, changes),
  };
}

export function applicantRecord(applicant: ApplicantSummary): EditRecord {
  return {
    row: applicant,
    fields: APPLICANT_FIELDS,
    about: applicant.name,
    save: (changes) => updateApplication(applicant.applicationId, changes),
  };
}

// The net worth of a household, kept on its lead applicant. Without a statement one is made.
export function netWorthRecord(lead: ApplicantSummary): EditRecord {
  return {
    row: { netWorth: lead.netWorth },
    fields: [NET_WORTH_FIELD],
    about: lead.name,
    save: (changes) => {
      const netWorth = changes.netWorth as number | null;
      if (lead.financialRecord) return updateFinancialRecord(lead.financialRecord.financialRecordId, { netWorth });
      return createFinancialRecord({ applicationId: lead.applicationId, netWorthType: "INDIVIDUAL", netWorth });
    },
  };
}
