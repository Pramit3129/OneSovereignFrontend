import type { ExecutiveSummary } from "@/lib/types";

import { constructionRows } from "./construction-rows";
import { BudgetTable, hasConstructionTables, ProjectsTable } from "./construction-tables";
import { useEditing } from "./editable";
import { ExistingLoans, hasExistingLoans } from "./existing-loans";
import { InfoTable, SectionHeading, useShownRows } from "./parts";

export function ConstructionRefinanceDetails({ summary }: { summary: ExecutiveSummary }) {
  const editing = useEditing();
  const rows = useShownRows(constructionRows(summary));
  const hasTables = hasExistingLoans(summary.properties) || hasConstructionTables(summary.case);

  if (!editing && rows.length === 0 && !hasTables) return null;

  return (
    <section className="mt-14 print:mt-8">
      <SectionHeading>Construction and refinance details</SectionHeading>
      <InfoTable rows={rows} />
      <ExistingLoans summary={summary} />
      <BudgetTable caseRow={summary.case} />
      <ProjectsTable caseRow={summary.case} />
    </section>
  );
}
