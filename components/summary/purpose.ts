// The purpose paragraph used when the broker wrote none. It only states facts the case holds.

import { formatMoney } from "@/lib/format";
import type { ExecutiveSummary, SummaryProperty } from "@/lib/types";

// 1 -> "1 bedroom", 3 -> "3 bedrooms".
function counted(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function sizeSentence(property: SummaryProperty): string | null {
  const rooms: string[] = [];
  if (property.bedrooms !== null) rooms.push(counted(property.bedrooms, "bedroom"));
  if (property.bathrooms !== null) rooms.push(counted(Number(property.bathrooms), "bathroom"));
  if (property.livingSpace !== null) rooms.push(`${Number(property.livingSpace).toLocaleString("en-CA")} sq ft of living space`);
  if (property.lotSize !== null) rooms.push(`a lot of ${Number(property.lotSize).toLocaleString("en-CA")} sq ft`);
  if (rooms.length === 0) return null;
  return `The property at ${property.proposedAddress} has ${rooms.join(", ")}.`;
}

function rentSentence(property: SummaryProperty): string | null {
  if (property.monthlyRent === null && !property.tenant) return null;
  const tenant = property.tenant ? ` to ${property.tenant}` : "";
  const rent = property.monthlyRent === null ? "" : ` for ${formatMoney(property.monthlyRent)} a month`;
  return `${property.proposedAddress} is rented${tenant}${rent}.`;
}

function withFullStop(text: string): string {
  const trimmed = text.trim();
  return trimmed.endsWith(".") ? trimmed : trimmed + ".";
}

// Null when nothing is known.
export function builtPurpose(summary: ExecutiveSummary): string | null {
  const sentences: string[] = [];
  for (const property of summary.properties) {
    const about = property.description ? `${property.proposedAddress}: ${withFullStop(property.description)}` : sizeSentence(property);
    if (about) sentences.push(about);
    const rent = rentSentence(property);
    if (rent) sentences.push(rent);
  }
  const income = summary.figures.combinedAnnualIncome;
  if (income !== null) sentences.push(`The borrowers' combined annual income is ${formatMoney(income)}.`);
  return sentences.length === 0 ? null : sentences.join(" ");
}
