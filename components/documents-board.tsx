"use client";

import { useRef, useState } from "react";

import { errorMessage } from "@/lib/api";
import { ACCEPT_ATTRIBUTE, checkFiles, formatSize } from "@/lib/files";
import { DOCUMENT_TYPE_LABELS, formatLocalDate } from "@/lib/format";
import { explainError } from "@/lib/pipeline-errors";
import type { CaseDocument, CaseDocuments, DocumentType, PipelineMode, PipelineStep } from "@/lib/types";

import { SectionHeader } from "./case-sections";
import { MoveSelect } from "./move-select";
import { useToast } from "./toast-provider";
import type { CaseDocumentsState } from "./use-case-documents";

// Marks a drag as one of our file cards, as opposed to files from the computer.
const MOVE_TYPE = "application/x-os-document";

type Props = {
  documents: CaseDocumentsState;
  data: CaseDocuments;
  onPreview: (documentId: string) => void;
};

// Why "Run pipeline" is off, or null when there is something to read.
function runBlockedReason(data: CaseDocuments): string | null {
  if (data.running) return "Reading the documents now.";
  if (data.steps.some((step) => step.needsRun)) return null;
  const hasReadable = data.documents.some((item) => data.steps.some((step) => step.type === item.type));
  return hasReadable ? "Everything is already read." : "Add a document to read first.";
}

// Every stored document, grouped by what it is for: the "All files" section of the case.
export function DocumentsBoard({ documents, data, onPreview }: Props) {
  const toast = useToast();
  const [starting, setStarting] = useState(false);
  const [askingRestart, setAskingRestart] = useState(false);

  const types: DocumentType[] = data.steps.map((step) => step.type);
  // Files kept from before the loan type changed: still shown, so they can be moved or deleted.
  for (const item of data.documents) {
    if (item.type !== "CONSENT" && item.type !== "OTHER" && !types.includes(item.type)) types.push(item.type);
  }
  types.push("OTHER");
  const blocked = runBlockedReason(data);
  const hasReadable = data.documents.some((item) => data.steps.some((step) => step.type === item.type));

  // The page reports the result when the run ends; here only a refusal to start is shown.
  async function start(mode: PipelineMode, type?: DocumentType) {
    if (starting) return;
    setStarting(true);
    try {
      await documents.run(mode, type);
    } catch (error) {
      toast.showError(errorMessage(error));
    } finally {
      setStarting(false);
    }
  }

  async function move(documentId: string, type: DocumentType) {
    const problem = await documents.move(documentId, type);
    if (problem) toast.showError(problem);
  }

  async function remove(documentId: string) {
    try {
      await documents.remove(documentId);
      toast.showSuccess("Document deleted.");
    } catch (error) {
      toast.showError(errorMessage(error));
    }
  }

  async function add(type: DocumentType, files: File[]) {
    const problem = checkFiles(files);
    if (problem) {
      toast.showError(problem);
      return;
    }
    try {
      await documents.upload(type, files);
      toast.showSuccess(files.length === 1 ? "File added." : files.length + " files added.");
    } catch (error) {
      toast.showError(errorMessage(error));
    }
  }

  return (
    <section aria-labelledby="board-title">
      <SectionHeader
        id="board-title"
        title="All files"
        description="Every stored file, grouped by what it is for. Drag a file to another group, or use Move to. Types without files are skipped when reading."
        actions={
          <>
            <button
              type="button"
              onClick={() => setAskingRestart(true)}
              disabled={data.running || !hasReadable || askingRestart}
              className="btn btn-secondary btn-sm"
            >
              Restart all
            </button>
            <button type="button" onClick={() => start("pending")} disabled={starting || blocked !== null} className="btn btn-primary btn-sm">
              Run pipeline
            </button>
          </>
        }
      />
      {blocked && <p className="mt-3 text-right text-xs text-[var(--color-faint)]">{blocked}</p>}

      {askingRestart && (
        <div
          role="group"
          aria-label="Confirm restarting"
          onKeyDown={(event) => event.key === "Escape" && setAskingRestart(false)}
          className="pop-in mt-4 flex flex-wrap items-center gap-2 rounded-[12px] bg-[var(--color-warm)] px-4 py-3 text-sm"
        >
          <p className="min-w-[14rem] flex-1">Reads every document again and replaces the extracted values. This costs AI credits.</p>
          <button
            type="button"
            onClick={() => {
              setAskingRestart(false);
              start("all");
            }}
            disabled={data.running}
            className="btn btn-primary btn-sm"
          >
            Restart
          </button>
          <button type="button" autoFocus onClick={() => setAskingRestart(false)} className="btn btn-ghost btn-sm">
            Cancel
          </button>
        </div>
      )}

      <div className="frame mt-8 divide-y divide-[var(--color-frame)]">
        {types.map((type) => (
          <DocumentGroup
            key={type}
            type={type}
            types={types}
            data={data}
            step={data.steps.find((step) => step.type === type)}
            onRun={() => start("one", type)}
            onAdd={(files) => add(type, files)}
            onMove={move}
            onDelete={remove}
            onPreview={onPreview}
          />
        ))}
      </div>
    </section>
  );
}

function stepLabel(step: PipelineStep, count: number): string {
  if (step.status === "RUNNING") return "Reading";
  if (step.status === "FAILED") return "Failed";
  if (step.needsRun || (step.status === null && count > 0)) return "Needs reading";
  if (step.status === "DONE") return "Read";
  return "Not read";
}

function stepChipClass(label: string) {
  if (label === "Read") return "chip chip-done";
  if (label === "Failed") return "chip chip-failed";
  return "chip";
}

function StepError({ step }: { step: PipelineStep }) {
  const { title, fix } = explainError(step.errorCode);
  return (
    <div className="mt-2 rounded-[10px] bg-[#fdf0ee] px-3 py-2.5 text-sm break-words">
      <p className="font-medium text-[#8f1e18]">
        <span aria-hidden="true">! </span>
        {title}
      </p>
      {step.error && <p className="mt-1">{step.error}</p>}
      <p className="mt-1">
        <span className="font-medium">What to do: </span>
        {fix}
      </p>
    </div>
  );
}

function DocumentGroup({
  type,
  types,
  data,
  step,
  onRun,
  onAdd,
  onMove,
  onDelete,
  onPreview,
}: {
  type: DocumentType;
  types: DocumentType[];
  data: CaseDocuments;
  step: PipelineStep | undefined;
  onRun: () => void;
  onAdd: (files: File[]) => Promise<void>;
  onMove: (documentId: string, type: DocumentType) => void;
  onDelete: (documentId: string) => Promise<void>;
  onPreview: (documentId: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  // A depth count stops child elements from flickering the highlight.
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  const items = data.documents.filter((item) => item.type === type);
  const label = DOCUMENT_TYPE_LABELS[type];
  const asked = data.requests.some((request) => request.type === type);
  const state = step ? stepLabel(step, items.length) : null;

  async function add(list: FileList) {
    if (list.length === 0 || uploading) return;
    setUploading(true);
    // Copied before the input is cleared, which empties the list.
    const files = Array.from(list);
    if (input.current) input.current.value = "";
    await onAdd(files);
    setUploading(false);
  }

  // Which of our two drags this is, or null when the group does not take it.
  function dragKind(event: React.DragEvent): "move" | "files" | null {
    if (event.dataTransfer.types.includes(MOVE_TYPE)) return data.running ? null : "move";
    if (event.dataTransfer.types.includes("Files")) return "files";
    return null;
  }

  function handleDrop(event: React.DragEvent) {
    const kind = dragKind(event);
    dragDepth.current = 0;
    setDragging(false);
    if (!kind) return;
    event.preventDefault();
    if (kind === "move") onMove(event.dataTransfer.getData(MOVE_TYPE), type);
    else add(event.dataTransfer.files);
  }

  return (
    <div
      role="group"
      aria-label={label}
      data-drag={dragging}
      className="doc-group px-4 py-3 sm:px-5"
      onDragEnter={(event) => {
        if (!dragKind(event)) return;
        event.preventDefault();
        dragDepth.current += 1;
        setDragging(true);
      }}
      onDragOver={(event) => {
        const kind = dragKind(event);
        if (!kind) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = kind === "move" ? "move" : "copy";
      }}
      onDragLeave={(event) => {
        if (!dragKind(event)) return;
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setDragging(false);
      }}
      onDrop={handleDrop}
    >
      <div className="flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-2">
        <h3 className="text-[15px] font-medium">{label}</h3>
        {items.length > 0 && <span className="text-xs text-[var(--color-faint)] tabular-nums">{items.length}</span>}
        {data.borrower && (
          <span className="chip chip-muted" title={asked ? "The borrower is asked for this" : "Not asked from the borrower: add it yourself"}>
            {asked ? "Asked" : "Not asked"}
          </span>
        )}
        {state && (
          <span className={stepChipClass(state)}>
            {state === "Reading" && (
              <span className="h-2.5 w-2.5 animate-spin rounded-full border-[1.5px] border-black/20 border-t-black" aria-hidden="true" />
            )}
            {state}
          </span>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          <input
            ref={input}
            type="file"
            multiple
            accept={ACCEPT_ATTRIBUTE}
            tabIndex={-1}
            aria-hidden="true"
            className="sr-only"
            onChange={(event) => event.target.files && add(event.target.files)}
          />
          {step && items.length > 0 && (
            <button type="button" onClick={onRun} disabled={data.running} aria-label={"Run " + label} className="btn btn-ghost btn-sm">
              {step.status === null ? "Run" : "Run again"}
            </button>
          )}
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={uploading}
            aria-label={"Add " + label + " files"}
            className="btn btn-ghost btn-sm text-[var(--color-muted)] hover:text-[var(--color-ink)]"
          >
            <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">
              <path d="M8 3.5v9M3.5 8h9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
            {uploading ? "Uploading…" : "Add files"}
          </button>
        </div>
      </div>

      {step?.status === "FAILED" && <StepError step={step} />}

      {items.length > 0 && (
        <ul className="mt-2 mb-1 flex flex-col gap-1.5">
          {items.map((item) => (
            <FileCard
              key={item.documentId}
              item={item}
              types={types}
              locked={data.running}
              onMove={onMove}
              onDelete={onDelete}
              onPreview={onPreview}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function FileCard({
  item,
  types,
  locked,
  onMove,
  onDelete,
  onPreview,
}: {
  item: CaseDocument;
  types: DocumentType[];
  locked: boolean;
  onMove: (documentId: string, type: DocumentType) => void;
  onDelete: (documentId: string) => Promise<void>;
  onPreview: (documentId: string) => void;
}) {
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    setAsking(false);
    setDeleting(true);
    await onDelete(item.documentId);
    setDeleting(false);
  }

  return (
    <li
      draggable={!locked}
      onDragStart={(event) => {
        event.dataTransfer.setData(MOVE_TYPE, item.documentId);
        event.dataTransfer.effectAllowed = "move";
      }}
      className={
        "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[10px] bg-[var(--color-warm-2)] px-3 py-2 " +
        (locked ? "" : "cursor-grab active:cursor-grabbing")
      }
    >
      <div className="min-w-0 flex-[1_1_12rem]">
        <p className="truncate text-sm font-medium" title={item.filename}>
          {item.filename}
        </p>
        <p className="text-xs text-[var(--color-muted)]">
          {formatSize(item.sizeBytes)} · {item.uploadedBy === "BORROWER" ? "Borrower" : "Broker"} · {formatLocalDate(item.uploadedAt)}
        </p>
      </div>
      <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5">
        {asking ? (
          <span
            role="group"
            aria-label={"Confirm deleting " + item.filename}
            onKeyDown={(event) => event.key === "Escape" && setAsking(false)}
            className="pop-in flex items-center gap-1 rounded-full bg-[#fdf0ee] py-0.5 pr-0.5 pl-3 text-[13px] text-[#8f1e18]"
          >
            Delete?
            <button type="button" onClick={confirmDelete} disabled={locked} className="btn btn-sm bg-[#b3261e] text-white hover:bg-[#8f1e18]">
              Delete
            </button>
            <button type="button" autoFocus onClick={() => setAsking(false)} className="btn btn-ghost btn-sm">
              Cancel
            </button>
          </span>
        ) : (
          <>
            <button type="button" onClick={() => onPreview(item.documentId)} className="btn btn-secondary btn-sm">
              Preview
            </button>
            <MoveSelect item={item} types={types} disabled={locked || deleting} onMove={onMove} />
            <button type="button" onClick={() => setAsking(true)} disabled={locked || deleting} className="btn btn-danger btn-sm">
              {deleting ? "Deleting…" : "Delete"}
            </button>
          </>
        )}
      </div>
    </li>
  );
}
