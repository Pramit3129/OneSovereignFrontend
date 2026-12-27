"use client";

import { useEffect, useRef, useState } from "react";

import { errorMessage, getDocumentPreview } from "@/lib/api";
import { DOCUMENT_TYPE_LABELS } from "@/lib/format";
import type { CaseDocument, CaseDocuments, DocumentPreview, DocumentType } from "@/lib/types";

import { customLabel } from "./document-requests";
import { type CaseValues, ExtractedValues } from "./extracted-values";
import { MoveSelect } from "./move-select";
import { ToastProvider } from "./toast-provider";

// A document beside the values read from its type, so the broker can check one against the other.
export function PreviewDialog({
  item,
  data,
  values,
  onMove,
  onClose,
}: {
  item: CaseDocument;
  data: CaseDocuments;
  values: CaseValues;
  onMove: (documentId: string, type: DocumentType) => Promise<string | null>;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [preview, setPreview] = useState<DocumentPreview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);

  // The native modal gives Escape, the focus trap and focus return; it does not lock page scroll.
  useEffect(() => {
    dialog.current?.showModal();
    // Not the first control: that is "Move to", where an arrow key can move the file.
    closeButton.current?.focus();
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, []);

  useEffect(() => {
    let alive = true;
    getDocumentPreview(item.caseId, item.documentId)
      .then((result) => alive && setPreview(result))
      .catch((error) => alive && setLoadError(errorMessage(error)));
    return () => {
      alive = false;
    };
  }, [item.caseId, item.documentId]);

  function close() {
    dialog.current?.close();
  }

  async function move(documentId: string, type: DocumentType) {
    setMoveError(null);
    setMoveError(await onMove(documentId, type));
  }

  const isConsent = item.type === "CONSENT";
  const fieldLabel = customLabel(data, item);
  const types: DocumentType[] = [...data.steps.map((step) => step.type), "OTHER"];
  // CONSENT and OTHER are never read, so they have no values.
  const step = data.steps.find((entry) => entry.type === item.type);
  const allRead = step?.status === "DONE" && !step.needsRun;

  return (
    <dialog
      ref={dialog}
      aria-labelledby="preview-title"
      onClose={onClose}
      // A click on the backdrop lands on the <dialog> itself.
      onClick={(event) => event.target === event.currentTarget && close()}
      className="preview-dialog"
    >
      <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-[var(--color-frame)] px-4 py-3">
        <div className="min-w-0 flex-[1_1_12rem]">
          <h2 id="preview-title" className="truncate text-[15px] font-medium">
            {item.filename}
          </h2>
          <p className="text-xs text-[var(--color-muted)]">
            {DOCUMENT_TYPE_LABELS[item.type]}
            {fieldLabel && " · " + fieldLabel}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {!isConsent && <MoveSelect item={item} types={types} disabled={data.running} onMove={move} />}
          {preview && (
            <a href={preview.url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
              Open in new tab
            </a>
          )}
          <button ref={closeButton} type="button" onClick={close} className="btn btn-primary btn-sm">
            Close
          </button>
        </div>
        {moveError && (
          <p role="alert" className="w-full text-sm text-[#b3261e]">
            {moveError}
          </p>
        )}
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        <div className="flex h-[60dvh] shrink-0 items-center justify-center overflow-auto bg-[var(--color-warm)] lg:h-auto lg:min-w-0 lg:flex-1 lg:shrink">
          {loadError && <p className="px-6 text-center text-sm text-[#b3261e]">{loadError}</p>}
          {!loadError && !preview && <p className="text-sm text-[var(--color-muted)]">Loading the document…</p>}
          {preview && preview.mimeType === "application/pdf" && (
            <iframe src={preview.url} title={preview.filename} className="h-full w-full border-0" />
          )}
          {preview && preview.mimeType !== "application/pdf" && (
            // eslint-disable-next-line @next/next/no-img-element -- a short-lived signed URL, not worth optimising
            <img src={preview.url} alt={preview.filename} className="max-h-full max-w-full object-contain" />
          )}
        </div>
        {step && (
          <aside aria-label="Extracted values" className="shrink-0 p-3 lg:w-[26rem] lg:overflow-y-auto lg:border-l lg:border-[var(--color-frame)]">
            {/* Its own toasts: the page's are hidden behind a modal dialog. */}
            <ToastProvider>
              <ExtractedValues type={item.type} values={values} />
            </ToastProvider>
            <p className="mt-2 text-xs text-[var(--color-faint)]">
              {allRead
                ? `Values read from all ${DOCUMENT_TYPE_LABELS[item.type]} documents on this case.`
                : `The ${DOCUMENT_TYPE_LABELS[item.type]} documents have not all been read yet.`}
            </p>
          </aside>
        )}
      </div>
    </dialog>
  );
}
