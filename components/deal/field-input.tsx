import type { Field, FieldKind } from "./fields";

type Props = {
  field: Field;
  value: string;
  onChange: (value: string) => void;
  // Set inside a list row, where the column heading is not enough for a screen reader.
  label?: string;
};

// Money and percentages take cents; sizes and counts of bathrooms take any decimal.
const STEPS: Partial<Record<FieldKind, string>> = { money: "0.01", percent: "0.01", integer: "1", decimal: "any" };

// One input, shaped by the kind of its field.
export function FieldInput({ field, value, onChange, label }: Props) {
  if (field.kind === "choice") {
    return (
      <select value={value} onChange={(event) => onChange(event.target.value)} aria-label={label} className="input input-sm select">
        {field.choices!.map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
          </option>
        ))}
      </select>
    );
  }
  if (field.kind === "longtext") {
    return (
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        rows={3}
        // .input fixes a height and no vertical padding, and it beats the utility classes.
        style={{ height: "auto", padding: "0.5rem 0.625rem" }}
        className="input input-sm leading-5"
      />
    );
  }
  if (field.kind === "text" || field.kind === "date") {
    return (
      <input
        type={field.kind}
        value={value}
        required={field.required}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        className="input input-sm"
      />
    );
  }

  let min = 0;
  if (field.kind === "percent" || field.name === "valuation") min = 0.01;
  if (field.name === "yearBuilt") min = 1;
  return (
    <span className="relative block">
      {field.kind === "money" && (
        <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-[var(--color-faint)]">
          $
        </span>
      )}
      <input
        type="number"
        inputMode="decimal"
        min={min}
        max={field.kind === "percent" ? 100 : undefined}
        step={STEPS[field.kind]}
        value={value}
        required={field.required}
        onChange={(event) => onChange(event.target.value)}
        // Scrolling the page must not change a figure.
        onWheel={(event) => event.currentTarget.blur()}
        aria-label={label}
        // Room for the "$"; a padding class would lose to .input.
        style={field.kind === "money" ? { paddingLeft: "1.5rem" } : undefined}
        className="input input-sm tabular-nums"
      />
      {field.kind === "percent" && (
        <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-sm text-[var(--color-faint)]">
          %
        </span>
      )}
    </span>
  );
}
