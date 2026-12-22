import type { ExecutiveSummary } from "@/lib/types";

import { ConstructionRows } from "./construction-rows";
import { BudgetTable, ProjectsTable } from "./construction-tables";
import { InfoTable, SectionHeading } from "./parts";

export function ConstructionDetails({ summary }: { summary: ExecutiveSummary }) {
  return (
    <section className="mt-14 print:mt-8">
      <SectionHeading>Construction details</SectionHeading>
      <InfoTable>
        <ConstructionRows summary={summary} />
      </InfoTable>
      <BudgetTable caseRow={summary.case} />
      <ProjectsTable caseRow={summary.case} />
    </section>
  );
}
