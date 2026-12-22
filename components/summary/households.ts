import { formatMoney } from "@/lib/format";
import type { ApplicantSummary } from "@/lib/types";

// A primary or individual applicant, plus everyone their net worth statement covers.
export type Household = {
  lead: ApplicantSummary;
  members: ApplicantSummary[];
};

export function buildHouseholds(applicants: ApplicantSummary[]): Household[] {
  const households: Household[] = [];
  const placed: string[] = [];

  for (const applicant of applicants) {
    if (applicant.role === "SECONDARY") continue;
    const members = [applicant];
    placed.push(applicant.applicationId);
    for (const ref of applicant.secondaryApplicants) {
      const secondary = applicants.find((item) => item.applicationId === ref.applicationId);
      if (!secondary) continue;
      members.push(secondary);
      placed.push(secondary.applicationId);
    }
    households.push({ lead: applicant, members });
  }

  // A secondary whose primary is missing still gets shown, on its own.
  for (const applicant of applicants) {
    if (!placed.includes(applicant.applicationId)) {
      households.push({ lead: applicant, members: [applicant] });
    }
  }
  return households;
}

// ["A"] -> "A", ["A", "B"] -> "A and B", ["A", "B", "C"] -> "A, B and C".
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
}

// The template's client line: "They have a combined annual income of … and a combined net worth of …".
export function clientFigures(household: Household): string {
  const combined = household.members.length > 1 ? "combined " : "";
  const income = household.lead.combinedAnnualIncome;
  const netWorth = household.lead.netWorth;
  const source = household.lead.netWorthSource === "APPLICATION" ? " (from the application)" : "";
  const incomeText = income === null ? `${combined}annual income not set` : `${combined}annual income of ${formatMoney(income)}`;
  const worthText = netWorth === null ? `${combined}net worth not set` : `${combined}net worth of ${formatMoney(netWorth)}${source}`;
  const text = `${incomeText} and ${worthText}.`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}
