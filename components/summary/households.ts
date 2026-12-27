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

// The template's client line: "Combined annual income of … and combined net worth of …." Only what is
// known is said, so it can be empty.
export function clientFigures(household: Household): string {
  const combined = household.members.length > 1 ? "combined " : "";
  const income = household.lead.combinedAnnualIncome;
  const netWorth = household.lead.netWorth;
  const source = household.lead.netWorthSource === "APPLICATION" ? " (from the application)" : "";

  const parts: string[] = [];
  if (income !== null) parts.push(`${combined}annual income of ${formatMoney(income)}`);
  if (netWorth !== null) parts.push(`${combined}net worth of ${formatMoney(netWorth)}${source}`);
  if (parts.length === 0) return "";
  const text = parts.join(" and ") + ".";
  return text.charAt(0).toUpperCase() + text.slice(1);
}
