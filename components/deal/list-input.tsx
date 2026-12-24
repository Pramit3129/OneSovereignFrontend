import { FieldInput } from "./field-input";
import type { DraftRow, Field } from "./fields";

type Props = {
  field: Field;
  rows: DraftRow[];
  onChange: (rows: DraftRow[]) => void;
};

// A new row starts empty; a choice starts on its first option.
function emptyRow(columns: Field[]): DraftRow {
  const row: DraftRow = {};
  for (const column of columns) row[column.name] = column.choices ? column.choices[0].value : "";
  return row;
}

// Editable rows: mortgages, budget lines and past projects.
export function ListInput({ field, rows, onChange }: Props) {
  const columns = field.columns!;

  function setCell(index: number, name: string, value: string) {
    onChange(rows.map((row, at) => (at === index ? { ...row, [name]: value } : row)));
  }

  return (
    <div className="flex flex-col gap-2">
      {rows.map((row, index) => (
        <div
          key={index}
          className="flex flex-col gap-2 rounded-[10px] bg-[var(--color-warm-2)] p-3 sm:flex-row sm:items-end"
        >
          {columns.map((column) => (
            <label key={column.name} className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-[var(--color-muted)]">
              {column.label}
              <FieldInput
                field={column}
                value={row[column.name]}
                onChange={(value) => setCell(index, column.name, value)}
                label={`${column.label}, row ${index + 1}`}
              />
            </label>
          ))}
          <button
            type="button"
            onClick={() => onChange(rows.filter((_, at) => at !== index))}
            aria-label={`Remove row ${index + 1} of ${field.label}`}
            className="btn btn-danger btn-sm self-end"
          >
            Remove
          </button>
        </div>
      ))}
      {rows.length === 0 && <p className="text-sm text-[var(--color-faint)]">None yet.</p>}
      <button type="button" onClick={() => onChange([...rows, emptyRow(columns)])} className="btn btn-ghost btn-sm -ml-3 self-start">
        <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">
          <path d="M8 3.5v9M3.5 8h9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
        {field.addLabel}
      </button>
    </div>
  );
}
