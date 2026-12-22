import { FieldInput } from "./field-input";
import { type Draft, type DraftRow, type Edits, type Field, toDraft } from "./fields";
import { ListInput } from "./list-input";

type Props = {
  fields: Field[];
  // The stored record; a field shows what was typed, or else what is stored.
  row: object;
  edits: Edits;
  onEdit: (name: string, draft: Draft) => void;
};

export function FieldGrid({ fields, row, edits, onEdit }: Props) {
  const stored = row as Record<string, unknown>;

  return (
    <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
      {fields.map((field) => {
        const value = edits[field.name] ?? toDraft(stored[field.name], field);
        const wide = field.kind === "list" || field.kind === "longtext";
        const heading = <span className="text-[13px] font-medium">{field.label}</span>;
        const hint = field.hint && <span className="text-xs text-[var(--color-faint)]">{field.hint}</span>;

        // A list holds several inputs and buttons, so it cannot sit inside one <label>.
        if (field.kind === "list") {
          return (
            <div key={field.name} role="group" aria-label={field.label} className="flex min-w-0 flex-col gap-1.5 sm:col-span-2">
              {heading}
              {hint}
              <ListInput field={field} rows={value as DraftRow[]} onChange={(rows) => onEdit(field.name, rows)} />
            </div>
          );
        }
        return (
          <label key={field.name} className={"flex min-w-0 flex-col gap-1.5 " + (wide ? "sm:col-span-2" : "")}>
            {heading}
            <FieldInput field={field} value={value as string} onChange={(text) => onEdit(field.name, text)} />
            {hint}
          </label>
        );
      })}
    </div>
  );
}
