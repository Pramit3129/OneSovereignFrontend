import type { ExecutiveSummary } from "@/lib/types";

import { ConstructionRows } from "./construction-rows";
import { BudgetTable, ProjectsTable } from "./construction-tables";
import { ExistingLoans } from "./existing-loans";
import { InfoTable, SectionHeading } from "./parts";

export function ConstructionRefinanceDetails({ summary }: { summary: ExecutiveSummary }) {
  return (
    <section className="mt-14 print:mt-8">
      <SectionHeading>Construction and refinance details</SectionHeading>
      <InfoTable>
        <ConstructionRows summary={summary} />
      </InfoTable>
      <ExistingLoans summary={summary} />
      <BudgetTable caseRow={summary.case} />
      <ProjectsTable caseRow={summary.case} />
    </section>
  );
}
