"use client";

// Editing a value where it stands on the summary. With edit mode off, only the value is rendered.
// In print only the value shows, even with edit mode on.
import { createContext, useContext, useEffect, useId, useRef, useState } from "react";

import { errorMessage } from "@/lib/api";

import { FieldInput } from "../deal/field-input";
import { changedValues, type Draft, type DraftRow, type Edits, type Field, toDraft } from "../deal/fields";
import { ListInput } from "../deal/list-input";
import { useToast } from "../toast-provider";

// What an editor changes: the stored values, their field definitions and how to save them.
export type EditRecord = {
  row: object;
  fields: Field[];
  // Whose values these are (an applicant, an address), for screen readers.
  about?: string;
  save: (changes: Record<string, unknown>) => Promise<unknown>;
};

type EditState = {
  editing: boolean;
  // Only one editor is open at a time.
  openId: string | null;
  setOpenId: (id: string | null) => void;
  // Reads the summary again, so every calculated figure follows.
  reload: () => Promise<void>;
};

const EditContext = createContext<EditState>({ editing: false, openId: null, setOpenId: () => {}, reload: async () => {} });

export function useEditing(): boolean {
  return useContext(EditContext).editing;
}

export function EditProvider({ editing, reload, children }: { editing: boolean; reload: () => Promise<void>; children: React.ReactNode }) {
  const [openId, setOpenId] = useState<string | null>(null);
  // Leaving edit mode closes the editor, so it is not open again next time.
  if (!editing && openId !== null) setOpenId(null);

  return <EditContext value={{ editing, openId, setOpenId, reload }}>{children}</EditContext>;
}

// When an editor inside `area` has unsaved changes, focus goes to it and this is true.
export function focusUnsaved(area: Element | null): boolean {
  const form = area?.querySelector('form[data-unsaved="true"]');
  if (!form) return false;
  form.querySelector<HTMLElement>("input, select, textarea, button")?.focus();
  return true;
}

export const UNSAVED_MESSAGE = "Save or cancel the open change first.";

type Props = {
  record: EditRecord;
  // The fields of the record that this place edits.
  names: string[];
  // The value as the paper shows it.
  children?: React.ReactNode;
  // Edit mode only: what to click when the paper shows nothing here.
  placeholder?: string;
  // Edit mode only: a plain button with this text, for a whole list.
  button?: string;
  // Said in the editor, above the inputs.
  note?: string;
};

export function Editable({ record, names, children, placeholder, button, note }: Props) {
  const { editing, openId, setOpenId } = useContext(EditContext);
  const toast = useToast();
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const open = editing && openId === id;

  // Back to the button when its editor closes.
  useEffect(() => {
    if (wasOpen.current && !open && document.activeElement === document.body) trigger.current?.focus();
    wasOpen.current = open;
  }, [open]);

  if (!editing) return children;

  const fields = record.fields.filter((field) => names.includes(field.name));
  const labels = fields.map((field) => field.label).join(", ");
  const about = record.about ? labels + " of " + record.about : labels;

  function start(event: React.MouseEvent<HTMLButtonElement>) {
    if (focusUnsaved(event.currentTarget.closest(".paper, [data-edit-area]"))) {
      toast.showError(UNSAVED_MESSAGE);
      return;
    }
    setOpenId(id);
  }

  let control;
  if (open) {
    control = <Editor record={record} fields={fields} about={about} note={note} onClose={() => setOpenId(null)} />;
  } else if (button) {
    // The wrapper hides it in print: .btn sets its own display.
    control = (
      <span className="mt-2 mr-2 inline-block print:hidden">
        <button ref={trigger} type="button" onClick={start} aria-label={button + (record.about ? " of " + record.about : "")} className="btn btn-secondary btn-sm">
          {button}
        </button>
      </span>
    );
  } else {
    control = (
      <span className="print:hidden">
        <button ref={trigger} type="button" onClick={start} className="edit-value">
          {children || <span className="text-[var(--color-faint)]">{placeholder}</span>}
          <span className="sr-only">, edit {about}</span>
        </button>
      </span>
    );
  }

  return (
    <>
      <span className="hidden print:contents">{children}</span>
      {control}
    </>
  );
}

function Editor({
  record,
  fields,
  about,
  note,
  onClose,
}: {
  record: EditRecord;
  fields: Field[];
  about: string;
  note?: string;
  onClose: () => void;
}) {
  const { reload } = useContext(EditContext);
  const toast = useToast();
  const form = useRef<HTMLFormElement>(null);
  const [edits, setEdits] = useState<Edits>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stored = record.row as Record<string, unknown>;
  const changes = changedValues(fields, record.row, edits);
  const unsaved = Object.keys(changes).length > 0;

  useEffect(() => {
    form.current?.querySelector<HTMLElement>("input, select, textarea, button")?.focus();
  }, []);

  function edit(name: string, draft: Draft) {
    setEdits((current) => ({ ...current, [name]: draft }));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (!unsaved) {
      onClose();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await record.save(changes);
    } catch (problem) {
      setError(errorMessage(problem));
      setSaving(false);
      return;
    }
    try {
      await reload();
    } catch (problem) {
      toast.showError("Saved, but the summary could not be loaded again: " + errorMessage(problem));
    }
    onClose();
  }

  // Enter in an input submits by itself and in a long text makes a new line; a list of choices
  // needs help.
  function handleKey(event: React.KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      if (!saving) onClose();
    }
    if (event.key === "Enter" && event.target instanceof HTMLSelectElement) {
      event.preventDefault();
      form.current?.requestSubmit();
    }
  }

  return (
    <form ref={form} onSubmit={save} onKeyDown={handleKey} aria-label={"Edit " + about} data-unsaved={unsaved} className="editor my-1 flex flex-col gap-2 print:hidden">
      {note && <p className="text-xs leading-[1.125rem] text-[var(--color-muted)]">{note}</p>}
      <fieldset disabled={saving} className="flex min-w-0 flex-col gap-2">
        {fields.map((field) => {
          const value = edits[field.name] ?? toDraft(stored[field.name], field);
          if (field.kind === "list") {
            return (
              <div key={field.name} role="group" aria-label={field.label} className="flex flex-col gap-1">
                <span className="font-medium">{field.label}</span>
                <ListInput field={field} rows={value as DraftRow[]} onChange={(rows) => edit(field.name, rows)} />
                {field.hint && <span className="text-xs text-[var(--color-muted)]">{field.hint}</span>}
              </div>
            );
          }
          return (
            <label key={field.name} className="flex min-w-0 flex-col gap-1">
              <span className="font-medium">{field.label}</span>
              <FieldInput field={field} value={value as string} onChange={(text) => edit(field.name, text)} />
              {field.hint && <span className="text-xs text-[var(--color-muted)]">{field.hint}</span>}
            </label>
          );
        })}
      </fieldset>
      {error && (
        <p role="alert" className="text-xs text-[#b3261e]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-1.5">
        <button type="submit" disabled={saving} className="btn btn-primary btn-sm">
          {saving ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={onClose} disabled={saving} className="btn btn-ghost btn-sm">
          Cancel
        </button>
      </div>
    </form>
  );
}
