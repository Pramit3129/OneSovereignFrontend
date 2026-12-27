import type { ExecutiveSummary } from "@/lib/types";

import { Editable } from "./editable";
import { caseRecord, isConstructionTemplate } from "./records";

// Why a typed amount may not change the loan on the paper.
const NOTES = {
  TARGET_LTV: "The loan is worked out from the target LTV. A requested amount is only used when that percentage is cleared.",
  LAND_AND_COST:
    "The loan is worked out from the land and construction cost LTV. A requested amount is only used when they and the target LTV are cleared.",
  ENTERED: "This is the requested amount: the percentages cannot work out the loan yet.",
};

// A loan amount or LTV on the paper: it is calculated, so what it is calculated from is edited.
export function LoanValue({ summary, children }: { summary: ExecutiveSummary; children: React.ReactNode }) {
  const names = ["requestedLoanAmount", "targetLtv"];
  if (isConstructionTemplate(summary.template)) names.push("landLtv", "costLtv");
  const source = summary.figures.loanSource;

  return (
    <Editable record={caseRecord(summary.case)} names={names} note={source ? NOTES[source] : undefined}>
      {children}
    </Editable>
  );
}
