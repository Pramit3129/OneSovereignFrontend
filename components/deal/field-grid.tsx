"use client";

import { useId } from "react";

import { FieldInput } from "./field-input";
import { type Draft, type DraftRow, type Edits, type Field, toDraft } from "./fields";
import { ListInput } from "./list-input";

type Props = {
  fields: Field[];
  // The stored record; a field shows what was typed, or else what is stored.
  row: object;
  edits: Edits;
  onEdit: (name: string, draft: Draft) => void;
  // The group's name ("Valuation", an applicant), when a card holds more than one group.
  caption?: string;
  // Rows only, for a card that holds several groups: the caption becomes a band inside it.
  bare?: boolean;
};

function isFilled(draft: Draft): boolean {
  return typeof draft === "string" ? draft.trim() !== "" : draft.length > 0;
}

// How many of the fields hold a value, counting what was typed but not saved.
export function filledCount(fields: Field[], row: object, edits: Edits = {}): number {
  const stored = row as Record<string, unknown>;
  return fields.filter((field) => isFilled(edits[field.name] ?? toDraft(stored[field.name], field))).length;
}

/*
 * One group of values as a grouped list, as in the Settings app: a single hairline card, a row per
 * value with its label (and what it is for) on the left and a soft filled input on the right. Long
 * text and lists take the full width under their label. A value typed but not saved gets a dot.
 * On a phone every label sits above its input.
 */
export function FieldGrid({ fields, row, edits, onEdit, caption, bare = false }: Props) {
  const stored = row as Record<string, unknown>;
  const captionId = useId();

  const rows = fields.map((field) => {
    const saved = toDraft(stored[field.name], field);
    const edit = edits[field.name];
    const changed = edit !== undefined && JSON.stringify(edit) !== JSON.stringify(saved);
    return <FieldRow key={field.name} field={field} value={edit ?? saved} changed={changed} onEdit={onEdit} />;
  });

  return (
    <div role={caption ? "group" : undefined} aria-labelledby={caption ? captionId : undefined} className={bare ? "form-subgroup" : undefined}>
      {caption && (
        <h3 id={captionId} className={bare ? "form-subhead" : "form-caption"}>
          {caption}
        </h3>
      )}
      {bare ? rows : <div className="form-group">{rows}</div>}
    </div>
  );
}

function FieldRow({
  field,
  value,
  changed,
  onEdit,
}: {
  field: Field;
  value: Draft;
  changed: boolean;
  onEdit: (name: string, draft: Draft) => void;
}) {
  const id = useId();
  const hintId = id + "-hint";
  const stacked = field.kind === "list" || field.kind === "longtext";
  const unsaved = changed && <span className="sr-only"> (not saved)</span>;
  const hint = field.hint && (
    <p id={hintId} className="form-hint">
      {field.hint}
    </p>
  );

  // A list holds several inputs and buttons, so it cannot sit inside one <label>.
  if (field.kind === "list") {
    return (
      <div role="group" aria-labelledby={id} className="form-row form-row-stack" data-changed={changed}>
        <div className="min-w-0">
          <span id={id} className="form-label">
            {field.label}
            {unsaved}
          </span>
          {hint}
        </div>
        <ListInput field={field} rows={value as DraftRow[]} onChange={(rows) => onEdit(field.name, rows)} />
      </div>
    );
  }
  return (
    <div className={"form-row" + (stacked ? " form-row-stack" : "")} data-changed={changed}>
      <div className="min-w-0">
        <label htmlFor={id} className="form-label">
          {field.label}
          {unsaved}
        </label>
        {hint}
      </div>
      <FieldInput
        field={field}
        value={value as string}
        onChange={(text) => onEdit(field.name, text)}
        id={id}
        describedBy={field.hint ? hintId : undefined}
        plain
      />
    </div>
  );
}
