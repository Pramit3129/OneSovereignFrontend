import type { ExecutiveSummary } from "@/lib/types";

import { constructionRows } from "./construction-rows";
import { BudgetTable, hasConstructionTables, ProjectsTable } from "./construction-tables";
import { useEditing } from "./editable";
import { InfoTable, SectionHeading, useShownRows } from "./parts";

export function ConstructionDetails({ summary }: { summary: ExecutiveSummary }) {
  const editing = useEditing();
  const rows = useShownRows(constructionRows(summary));

  if (!editing && rows.length === 0 && !hasConstructionTables(summary.case)) return null;

  return (
    <section className="mt-14 print:mt-8">
      <SectionHeading>Construction details</SectionHeading>
      <InfoTable rows={rows} />
      <BudgetTable caseRow={summary.case} />
      <ProjectsTable caseRow={summary.case} />
    </section>
  );
}
