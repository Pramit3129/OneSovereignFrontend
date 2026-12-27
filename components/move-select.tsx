"use client";

import { DOCUMENT_TYPE_LABELS } from "@/lib/format";
import type { CaseDocument, DocumentType } from "@/lib/types";

// "Move to": the keyboard and touch way to change what a document is filed as.
export function MoveSelect({
  item,
  types,
  disabled,
  onMove,
}: {
  item: CaseDocument;
  types: DocumentType[];
  disabled: boolean;
  onMove: (documentId: string, type: DocumentType) => void;
}) {
  // .input is full width, so the wrapper sets the width.
  return (
    <div className="w-32">
      <select
        value=""
        disabled={disabled}
        onChange={(event) => onMove(item.documentId, event.target.value as DocumentType)}
        aria-label={"Move " + item.filename + " to"}
        data-empty="true"
        className="input input-sm select"
      >
        <option value="" disabled>
          Move to
        </option>
        {types
          // A file in one of the broker's own fields is typed OTHER, and can still go to plain "Other".
          .filter((type) => type !== item.type || item.customRequestId)
          .map((type) => (
            <option key={type} value={type}>
              {DOCUMENT_TYPE_LABELS[type]}
            </option>
          ))}
      </select>
    </div>
  );
}
