// What is on the case from the mortgage statement, rent schedule, budget and builder history.

import { formatMoney } from "@/lib/format";
import type { BudgetLine, BuilderProject, Case, DocumentType, Property } from "@/lib/types";

const ROW = "row flex justify-between gap-4 border-t border-[var(--color-line)] px-4 py-2.5 first:border-t-0";
const POSITIONS = { FIRST: "1st", SECOND: "2nd", OTHER: "Other" };

function staysWords(staysInPlace: boolean | null): string {
  if (staysInPlace === null) return "not decided";
  return staysInPlace ? "stays in place" : "paid out";
}

// Whether the case already holds something this document would give.
export function hasLoanValues(type: DocumentType, caseRow: Case, properties: Property[]): boolean {
  if (type === "MORTGAGE_STATEMENT") return properties.some((property) => property.existingMortgages.length > 0);
  if (type === "RENT_SCHEDULE") return properties.some((property) => property.monthlyRent !== null || !!property.tenant);
  if (type === "CONSTRUCTION_BUDGET") return caseRow.constructionBudget.length > 0;
  if (type === "BUILDER_BIO") return caseRow.builderProjects.length > 0;
  return false;
}

function Line({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <li className={ROW}>
      <span className="min-w-0 break-words text-[var(--color-muted)]">{label}</span>
      <span className="text-right font-medium tabular-nums">{value}</span>
    </li>
  );
}

export function MortgageLines({ properties }: { properties: Property[] }) {
  return (
    <ul className="flex flex-col text-sm">
      {properties.flatMap((property) =>
        property.existingMortgages.map((mortgage, index) => (
          <Line
            key={property.propertyId + index}
            label={`${POSITIONS[mortgage.position]} · ${mortgage.lender ?? "Lender not set"} · ${staysWords(mortgage.staysInPlace)}`}
            value={mortgage.balance === null ? "—" : formatMoney(mortgage.balance)}
          />
        )),
      )}
    </ul>
  );
}

export function RentLines({ properties }: { properties: Property[] }) {
  return (
    <ul className="flex flex-col text-sm">
      {properties.map((property) => (
        <Line
          key={property.propertyId}
          label={property.proposedAddress + (property.tenant ? " · " + property.tenant : "")}
          value={property.monthlyRent === null ? "—" : formatMoney(property.monthlyRent) + " a month"}
        />
      ))}
    </ul>
  );
}

export function BudgetLines({ lines }: { lines: BudgetLine[] }) {
  return (
    <ul className="flex flex-col text-sm">
      {lines.map((line, index) => (
        <Line key={index} label={line.item} value={formatMoney(line.cost)} />
      ))}
    </ul>
  );
}

export function ProjectLines({ projects }: { projects: BuilderProject[] }) {
  return (
    <ul className="flex flex-col text-sm">
      {projects.map((project, index) => (
        <Line
          key={index}
          label={[project.completed, project.type, project.address].filter(Boolean).join(" · ")}
          value={project.value === null ? "—" : formatMoney(project.value)}
        />
      ))}
    </ul>
  );
}
