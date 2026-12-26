// The values read from one type of document: shown on the case page and beside a preview.

import type { Application, Case, DocumentType, FinancialRecord, Property } from "@/lib/types";

import { CompletionDateField } from "./completion-date-field";
import {
  ApplicantNames,
  AppraisalFields,
  AssetFields,
  CpsFields,
  CreditScoreFields,
  ExtractedPanel,
  NetWorthFields,
} from "./extracted-panels";
import { IncomeTable } from "./income-table";
import { BudgetLines, hasLoanValues, MortgageLines, ProjectLines, RentLines } from "./loan-extracted-values";

export type CaseValues = {
  caseRow: Case;
  applications: Application[];
  // False while the applicants are only placeholders, not read from an application.
  applicationsDone: boolean;
  // False while the property values only come from the borrower's chat, not from a document.
  appraisalDone: boolean;
  cpsDone: boolean;
  financialRecords: FinancialRecord[];
  properties: Property[];
  onApplicationSaved: (application: Application) => void;
  onCaseSaved: (caseRow: Case) => void;
  // Opens the deal details where an applicant's assignment role is set.
  onSetRoles?: () => void;
};

// Null when there is nothing to show for the type.
export function ExtractedValues({ type, values }: { type: DocumentType; values: CaseValues }) {
  const { caseRow, applications, financialRecords, properties } = values;

  if (type === "APPLICATION" && applications.length > 0) {
    return (
      <ExtractedPanel label={values.applicationsDone ? "Extracted" : "On the case, not read from an application yet"}>
        <ApplicantNames
          applications={applications}
          showRoles={caseRow.purchaseType === "ASSIGNMENT"}
          onSetRole={values.applicationsDone ? values.onSetRoles : undefined}
        />
        <AssetFields applications={applications} />
      </ExtractedPanel>
    );
  }
  if (type === "CREDIT_BUREAU" && applications.some((application) => application.creditScore !== null)) {
    return (
      <ExtractedPanel>
        <CreditScoreFields applications={applications} />
      </ExtractedPanel>
    );
  }
  if (type === "ANNUAL_INCOME" && applications.length > 0) {
    const read = applications.some((application) => application.annualIncome !== null);
    return (
      <ExtractedPanel label={read ? "Extracted" : "Enter by hand or upload"}>
        <IncomeTable applications={applications} onSaved={values.onApplicationSaved} />
      </ExtractedPanel>
    );
  }
  if (type === "NET_WORTH" && financialRecords.length > 0) {
    return (
      <ExtractedPanel>
        <NetWorthFields records={financialRecords} />
      </ExtractedPanel>
    );
  }
  if (type === "APPRAISAL" && properties.length > 0) {
    return (
      <ExtractedPanel label={values.appraisalDone ? "Extracted" : "From the borrower's chat, not read from an appraisal yet"}>
        <AppraisalFields properties={properties} />
      </ExtractedPanel>
    );
  }
  if (type === "PURCHASE_CONTRACT") {
    return (
      <ExtractedPanel label={values.cpsDone ? "Extracted" : "Enter by hand or upload"}>
        <CpsFields
          properties={properties}
          completionDate={<CompletionDateField caseRow={caseRow} onSaved={values.onCaseSaved} />}
          subjectRemovalDate={caseRow.subjectRemovalDate}
          companyName={caseRow.companyName}
        />
      </ExtractedPanel>
    );
  }
  if (hasLoanValues(type, caseRow, properties)) {
    return (
      <ExtractedPanel label="On the case">
        {type === "MORTGAGE_STATEMENT" && <MortgageLines properties={properties} />}
        {type === "RENT_SCHEDULE" && <RentLines properties={properties} />}
        {type === "CONSTRUCTION_BUDGET" && <BudgetLines lines={caseRow.constructionBudget} />}
        {type === "BUILDER_BIO" && <ProjectLines projects={caseRow.builderProjects} />}
      </ExtractedPanel>
    );
  }
  return null;
}
