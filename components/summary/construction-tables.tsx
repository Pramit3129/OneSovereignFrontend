import { formatMoney } from "@/lib/format";
import type { Case } from "@/lib/types";

import { DataTable, NOT_SET } from "./parts";

export function BudgetTable({ caseRow }: { caseRow: Case }) {
  let total = 0;
  for (const line of caseRow.constructionBudget) total += line.cost;

  return (
    <DataTable
      title="Construction budget"
      columns={[{ label: "Item" }, { label: "Cost", right: true }]}
      rows={caseRow.constructionBudget.map((line) => [line.item, formatMoney(line.cost)])}
      total={["Total", formatMoney(total)]}
    />
  );
}

export function ProjectsTable({ caseRow }: { caseRow: Case }) {
  return (
    <DataTable
      title="Builder project history"
      columns={[{ label: "Completed" }, { label: "Type" }, { label: "Address" }, { label: "Value", right: true }]}
      rows={caseRow.builderProjects.map((project) => [
        project.completed ?? NOT_SET,
        project.type ?? NOT_SET,
        project.address ?? NOT_SET,
        project.value === null ? NOT_SET : formatMoney(project.value),
      ])}
    />
  );
}
