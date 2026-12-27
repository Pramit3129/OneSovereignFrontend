"use client";

import { useEffect, useRef, useState } from "react";

import type { Field, FieldKind } from "./fields";

type Props = {
  field: Field;
  value: string;
  onChange: (value: string) => void;
  // Set inside a list row, where the column heading is not enough for a screen reader.
  label?: string;
  // For the <label> beside it in a form row, and the hint under that label.
  id?: string;
  describedBy?: string;
  // A form row's input: a soft filled box that says "Not set" while empty. Without it, a hairline
  // boxed input (the rows of a list).
  plain?: boolean;
};

// Percentages take cents; sizes and counts of bathrooms take any decimal.
const STEPS: Partial<Record<FieldKind, string>> = { percent: "0.01", integer: "1", decimal: "any" };

// "6000000" → "6,000,000". Anything that is not a plain number is left as typed.
function groupDigits(text: string): string {
  const match = /^(\d+)(\.\d*)?$/.exec(text);
  if (!match) return text;
  return match[1].replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (match[2] ?? "");
}

// One input, shaped by the kind of its field.
export function FieldInput({ field, value, onChange, label, id, describedBy, plain = false }: Props) {
  const box = plain ? "prop-input" : "input input-sm";
  const placeholder = plain ? "Not set" : undefined;
  const empty = value === "";

  if (field.kind === "choice") {
    return (
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        aria-describedby={describedBy}
        data-empty={empty}
        className={box + " select"}
      >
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
        id={id}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        aria-describedby={describedBy}
        rows={3}
        // .input fixes a height and no vertical padding, and it beats the utility classes.
        style={plain ? undefined : { height: "auto", padding: "0.5rem 0.625rem" }}
        className={box + " leading-5"}
      />
    );
  }
  if (field.kind === "text" || field.kind === "date") {
    return (
      <input
        id={id}
        type={field.kind}
        value={value}
        placeholder={field.kind === "text" ? placeholder : undefined}
        required={field.required}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        aria-describedby={describedBy}
        data-empty={empty}
        className={box}
      />
    );
  }
  return <NumberInput field={field} value={value} onChange={onChange} label={label} id={id} describedBy={describedBy} plain={plain} />;
}

/*
 * Money is typed as text, so a figure can read "6,000,000" at rest; while typing it shows the plain
 * digits. Other numbers keep the number input. "$" and "%" stay out of an empty form-row input, so
 * "Not set" lines up with the other rows.
 */
function NumberInput({ field, value, onChange, label, id, describedBy, plain }: Props & { plain: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const money = field.kind === "money";
  const box = plain ? "prop-input" : "input input-sm";

  let min = 0;
  if (field.kind === "percent" || field.name === "valuation") min = 0.01;
  if (field.name === "yearBuilt") min = 1;

  // A text input has no min: a valuation of zero is refused here, as the number input did.
  useEffect(() => {
    if (!money || !input.current) return;
    const tooLow = !field.signed && value !== "" && Number(value) < min;
    input.current.setCustomValidity(tooLow ? "Enter an amount above zero." : "");
  }, [money, value, min, field.signed]);

  const affix = plain ? "prop-affix" : "pointer-events-none absolute top-1/2 -translate-y-1/2 text-sm text-[var(--color-faint)]";

  return (
    <span className={"relative block " + (plain ? "prop-number" : "")} data-empty={value === ""} data-money={money || undefined} data-percent={field.kind === "percent" || undefined}>
      {money && (
        <span aria-hidden="true" className={affix + (plain ? " prop-affix-start" : " left-2.5")}>
          $
        </span>
      )}
      <input
        ref={input}
        id={id}
        type={money ? "text" : "number"}
        inputMode="decimal"
        pattern={money ? (field.signed ? "-?" : "") + "[0-9,]*(\\.[0-9]{0,2})?" : undefined}
        title={money ? "An amount, like 750000 or 750,000.50" : undefined}
        min={money ? undefined : min}
        max={field.kind === "percent" ? 100 : undefined}
        step={money ? undefined : STEPS[field.kind]}
        value={money && !focused ? groupDigits(value) : value}
        placeholder={plain ? "Not set" : undefined}
        required={field.required}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(event) => onChange(money ? event.target.value.replace(/[$,\s]/g, "") : event.target.value)}
        // Scrolling the page must not change a figure.
        onWheel={money ? undefined : (event) => event.currentTarget.blur()}
        aria-label={label}
        aria-describedby={describedBy}
        // Room for the "$"; a padding class would lose to .input.
        style={money && !plain ? { paddingLeft: "1.5rem" } : undefined}
        className={box + " tabular-nums"}
      />
      {field.kind === "percent" && (
        <span aria-hidden="true" className={affix + (plain ? " prop-affix-end" : " right-2.5")}>
          %
        </span>
      )}
    </span>
  );
}
