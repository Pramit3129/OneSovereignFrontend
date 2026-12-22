// The words for an LTV: always say what it is a percentage of.

export type LtvBasis = "PURCHASE_PRICE" | "APPRAISED" | "AS_COMPLETED";

const BASIS_WORDS: Record<LtvBasis, string> = {
  PURCHASE_PRICE: "purchase price",
  APPRAISED: "appraised value",
  AS_COMPLETED: "as-completed value",
};

export function ltvBasis(basis: LtvBasis): string {
  return BASIS_WORDS[basis];
}

export function ltvLabel(basis: LtvBasis): string {
  return "LTV of " + BASIS_WORDS[basis];
}
