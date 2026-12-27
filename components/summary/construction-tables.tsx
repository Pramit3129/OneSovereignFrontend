import { formatMoney } from "@/lib/format";
import type { Case } from "@/lib/types";

import { Editable } from "./editable";
import { DataTable, isEmpty } from "./parts";
import { caseRecord } from "./records";

// Whether either table has anything to show on the view paper.
export function hasConstructionTables(caseRow: Case): boolean {
  if (caseRow.constructionBudget.length > 0) return true;
  return caseRow.builderProjects.some((project) =>
    [project.completed, project.type, project.address, project.value].some((value) => !isEmpty(value)),
  );
}

export function BudgetTable({ caseRow }: { caseRow: Case }) {
  let total = 0;
  for (const line of caseRow.constructionBudget) total += line.cost;

  return (
    <>
      <DataTable
        title="Construction budget"
        columns={[{ label: "Item" }, { label: "Cost", right: true }]}
        rows={caseRow.constructionBudget.map((line) => [line.item, formatMoney(line.cost)])}
        total={["Total", formatMoney(total)]}
      />
      <Editable record={caseRecord(caseRow)} names={["constructionBudget"]} button="Edit budget" />
    </>
  );
}

export function ProjectsTable({ caseRow }: { caseRow: Case }) {
  return (
    <>
      <DataTable
        title="Builder project history"
        columns={[{ label: "Completed" }, { label: "Type" }, { label: "Address" }, { label: "Value", right: true }]}
        rows={caseRow.builderProjects.map((project) => [
          project.completed,
          project.type,
          project.address,
          project.value === null ? null : formatMoney(project.value),
        ])}
      />
      <Editable record={caseRecord(caseRow)} names={["builderProjects"]} button="Edit projects" />
    </>
  );
}
