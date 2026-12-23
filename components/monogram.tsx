// The borrower as a contact monogram: their initials on a soft grey disc, as Apple's Contacts draws
// someone without a photo. Neutral, so a page's one colour stays its own.
export function Monogram({ name, size, className = "" }: { name: string; size: "lg" | "md" | "sm"; className?: string }) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase() || "B";
  return (
    <span aria-hidden="true" className={"monogram monogram-" + size + " " + className}>
      {initials}
    </span>
  );
}
