"use client";

import { useRef, useState } from "react";

import { errorMessage } from "@/lib/api";
import { ACCEPT_ATTRIBUTE, checkFiles, formatSize } from "@/lib/files";
import { DOCUMENT_TYPE_LABELS, formatLocalDate, formatTimeAgo } from "@/lib/format";
import { explainError } from "@/lib/pipeline-errors";
import type { CaseDocument, CaseDocuments, DocumentType, PipelineMode, PipelineStep } from "@/lib/types";

import { SectionHeader } from "./case-sections";
import { BROKER_ONLY_TYPES, customLabel, DOCUMENT_KIND } from "./document-requests";
import { DocArt } from "./landing-art";
import { MoveSelect } from "./move-select";
import { useToast } from "./toast-provider";
import type { CaseDocumentsState } from "./use-case-documents";

// Marks a drag as one of our file rows, as opposed to files from the computer.
const MOVE_TYPE = "application/x-os-document";

type Props = {
  documents: CaseDocumentsState;
  data: CaseDocuments;
  onPreview: (documentId: string) => void;
  // The borrower's first name once their documents are in and still to be read: reading them is
  // the broker's first job, so the panel says so.
  readFirstFor?: string | null;
};

function plural(count: number, word: string): string {
  return count + " " + word + (count === 1 ? "" : "s");
}

/*
 * The reading state of the whole case, in one sentence and one next step. The tone picks the mark:
 * a spinner while reading, red when something failed, an orange dot when files wait, a green tick
 * once everything is read, a dashed ring while there is nothing yet.
 */
type Tone = "busy" | "failed" | "todo" | "done" | "empty";
type ReadingStatus = { tone: Tone; title: string; detail: string; toRead: number; readable: number };

function readingStatus(data: CaseDocuments, files: CaseDocument[], readFirstFor: string | null): ReadingStatus {
  const count = (type: DocumentType) => files.filter((item) => item.type === type).length;
  const withFiles = data.steps.filter((step) => count(step.type) > 0);
  const toRead = data.steps.filter((step) => step.needsRun).reduce((sum, step) => sum + count(step.type), 0);
  const failed = withFiles.filter((step) => step.status === "FAILED");
  const readable = withFiles.length;
  const base = { toRead, readable };

  if (data.running) {
    return {
      ...base,
      tone: "busy",
      title: readFirstFor ? "Reading " + readFirstFor + "\u2019s documents" : "Reading the documents",
      detail: readFirstFor
        ? "This can take a minute. Once it is done, you add the credit bureau and the appraisal."
        : "This can take a minute. The case fills in as each document finishes.",
    };
  }
  if (failed.length > 0) {
    return {
      ...base,
      tone: "failed",
      title: (failed.length === 1 ? DOCUMENT_TYPE_LABELS[failed[0].type] : plural(failed.length, "document")) + " could not be read",
      detail: (failed.length === 1 ? "Its row" : "Each row marked Failed") + " below says what went wrong and how to fix it.",
    };
  }
  if (toRead > 0 && readFirstFor) {
    return {
      ...base,
      tone: "todo",
      title: readFirstFor + "\u2019s documents are in",
      detail:
        "Read them first: the application gives the names everything else is matched to. Then you add the credit bureau and the appraisal.",
    };
  }
  if (toRead > 0) {
    return {
      ...base,
      tone: "todo",
      title: plural(toRead, "file") + (toRead === 1 ? " is" : " are") + " not read yet",
      detail: "Reading fills in the case from them. It uses AI credits.",
    };
  }
  if (files.length === 0) {
    const first = data.borrower?.firstName;
    return {
      ...base,
      tone: "empty",
      title: "No files yet",
      detail: first
        ? first + " has not uploaded any documents. You can also add files yourself."
        : "Add files to a document below, or drop them onto it.",
    };
  }
  if (readable === 0) {
    return { ...base, tone: "empty", title: "Nothing to read", detail: "Files under Other are kept with the case, but never read." };
  }
  const last = withFiles
    .map((step) => step.finishedAt)
    .filter((at): at is string => at !== null)
    .sort()
    .pop();
  return {
    ...base,
    tone: "done",
    title: "Everything is read",
    detail: plural(files.length, "file") + " across " + plural(readable, "document") + (last ? ", last read " + formatTimeAgo(last) + "." : "."),
  };
}

// Every stored document, grouped by what it is for: the "All files" section of the case.
export function DocumentsBoard({ documents, data, onPreview, readFirstFor = null }: Props) {
  const toast = useToast();
  const [starting, setStarting] = useState(false);
  const [askingRestart, setAskingRestart] = useState(false);
  const readAllButton = useRef<HTMLButtonElement>(null);
  // What the file being dragged is filed as, so its own group does not offer to take it.
  const [movingFrom, setMovingFrom] = useState<DocumentType | null>(null);

  const types: DocumentType[] = data.steps.map((step) => step.type);
  // On a borrower's case what they sent comes first and the broker's own two last, as on the
  // Documents page. The sort keeps the order within each part.
  if (data.borrower) types.sort((a, b) => Number(BROKER_ONLY_TYPES.includes(a)) - Number(BROKER_ONLY_TYPES.includes(b)));
  // Files kept from before the loan type changed: still shown, so they can be moved or deleted.
  for (const item of data.documents) {
    if (item.type !== "CONSENT" && item.type !== "OTHER" && !types.includes(item.type)) types.push(item.type);
  }
  types.push("OTHER");
  const files = data.documents.filter((item) => types.includes(item.type));
  const status = readingStatus(data, files, readFirstFor);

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
    // A row moved by a drop can unmount before its drag ends, so the drag is closed here too.
    setMovingFrom(null);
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

  async function add(type: DocumentType, list: File[]) {
    const problem = checkFiles(list);
    if (problem) {
      toast.showError(problem);
      return;
    }
    try {
      await documents.upload(type, list);
      toast.showSuccess(list.length === 1 ? "File added." : list.length + " files added.");
    } catch (error) {
      toast.showError(errorMessage(error));
    }
  }

  // While the borrower's files wait to be read, "Read 9 files" is the one thing to do here.
  const canReadAll = !data.running && status.readable > 0 && !readFirstFor;
  // A document is read on its own only once the application is: everything is matched to its names.
  const applicationUnread = !!data.steps.find((step) => step.type === "APPLICATION")?.needsRun;
  function canReadOne(type: DocumentType) {
    if (readFirstFor) return false;
    return type === "APPLICATION" || !applicationUnread;
  }

  // Closing the question puts keyboard focus back on the button that asked it.
  function cancelRestart() {
    setAskingRestart(false);
    requestAnimationFrame(() => readAllButton.current?.focus());
  }

  return (
    <section aria-labelledby="board-title">
      <SectionHeader
        id="board-title"
        title="All files"
        description="Every file on this case, grouped by the document it belongs to. Drag a file onto another document to refile it, or use Move to."
      />

      {/* Read out when the state changes; the panel below redraws, so it cannot be the live region. */}
      <p role="status" className="sr-only">
        {status.title}
      </p>

      <div className="files-status mt-8">
        {askingRestart ? (
          <div
            key="confirm"
            role="group"
            aria-label="Confirm reading every document again"
            onKeyDown={(event) => event.key === "Escape" && cancelRestart()}
            className="files-status-body swap-in"
          >
            <div className="flex min-w-[14rem] flex-1 items-start gap-3">
              <StatusMark tone="todo" />
              <div className="min-w-0">
                <p className="text-[15px] leading-6 font-medium">Read every document again?</p>
                <p className="text-[13px] leading-5 text-[var(--color-muted)]">This replaces the values read so far and uses AI credits.</p>
              </div>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-1.5">
              <button type="button" autoFocus onClick={cancelRestart} className="btn btn-ghost btn-sm">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setAskingRestart(false);
                  start("all");
                }}
                disabled={data.running}
                className="btn btn-primary btn-sm"
              >
                Read all again
              </button>
            </div>
          </div>
        ) : (
          <div key={status.tone} className="files-status-body swap-in">
            <div className="flex min-w-[14rem] flex-1 items-start gap-3">
              <StatusMark tone={status.tone} />
              <div className="min-w-0">
                <p className="text-[15px] leading-6 font-medium">{status.title}</p>
                <p className="text-[13px] leading-5 text-[var(--color-muted)]">{status.detail}</p>
              </div>
            </div>
            {(canReadAll || status.toRead > 0) && (
              <div className="ml-auto flex shrink-0 items-center gap-1.5">
                {canReadAll && (
                  <button ref={readAllButton} type="button" onClick={() => setAskingRestart(true)} disabled={starting} className="btn btn-ghost btn-sm">
                    Read all again
                  </button>
                )}
                {status.toRead > 0 && !data.running && (
                  <button type="button" onClick={() => start("pending")} disabled={starting} className="btn btn-primary btn-sm">
                    {starting ? "Starting…" : status.tone === "failed" ? "Try again" : "Read " + plural(status.toRead, "file")}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="doc-list mt-6">
        {types.map((type) => (
          <DocumentGroup
            key={type}
            type={type}
            types={types}
            data={data}
            step={data.steps.find((step) => step.type === type)}
            canRead={canReadOne(type)}
            readFirst={!!readFirstFor}
            movingFrom={movingFrom}
            onLift={setMovingFrom}
            onRun={() => start("one", type)}
            onAdd={(list) => add(type, list)}
            onMove={move}
            onDelete={remove}
            onPreview={onPreview}
          />
        ))}
      </div>
    </section>
  );
}

function StatusMark({ tone }: { tone: Tone }) {
  if (tone === "busy") return <span className="files-mark animate-spin" data-tone={tone} aria-hidden="true" />;
  return (
    <span className="files-mark pop-in" data-tone={tone} aria-hidden="true">
      {tone === "done" && (
        <svg viewBox="0 0 16 16" width="11" height="11" fill="none">
          <path className="check-draw" d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      {tone === "failed" && (
        <svg viewBox="0 0 16 16" width="11" height="11" fill="none">
          <path d="M8 4v5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="8" cy="12" r="1.2" fill="currentColor" />
        </svg>
      )}
    </span>
  );
}

export type GroupState = "Reading" | "Failed" | "To read" | "Read";

// The reading state of one document, or null when there is nothing to say (no files, never read).
export function groupState(step: PipelineStep | undefined, count: number): GroupState | null {
  if (step?.status === "RUNNING") return "Reading";
  if (!step || count === 0) return null;
  if (step.status === "FAILED") return "Failed";
  if (step.needsRun || step.status === null) return "To read";
  return "Read";
}

export function GroupChip({ state }: { state: GroupState }) {
  if (state === "Reading") {
    return (
      <span className="chip">
        <span className="h-2.5 w-2.5 animate-spin rounded-full border-[1.5px] border-black/20 border-t-black" aria-hidden="true" />
        Reading
      </span>
    );
  }
  if (state === "Read") {
    return (
      <span className="chip chip-done">
        <svg viewBox="0 0 16 16" width="11" height="11" fill="none" aria-hidden="true">
          <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Read
      </span>
    );
  }
  if (state === "Failed") return <span className="chip chip-failed">Failed</span>;
  return (
    <span className="chip">
      <span className="h-1.5 w-1.5 rounded-full bg-[#f2994a]" aria-hidden="true" />
      To read
    </span>
  );
}

function StepError({ step }: { step: PipelineStep }) {
  const { title, fix } = explainError(step.errorCode);
  return (
    <div className="mt-3 rounded-[12px] bg-[#fdf0ee] px-4 py-3 text-sm break-words sm:ml-14">
      <p className="font-medium text-[#8f1e18]">{title}</p>
      {step.error && <p className="mt-1 text-[var(--color-ink-2)]">{step.error}</p>}
      <p className="mt-1 text-[var(--color-ink-2)]">
        <span className="font-medium text-[var(--color-ink)]">What to do: </span>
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
  canRead,
  readFirst,
  movingFrom,
  onLift,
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
  // False while this document should wait to be read with the rest (see canReadOne).
  canRead: boolean;
  // The borrower's files are waiting to be read, all at once from the panel above.
  readFirst: boolean;
  movingFrom: DocumentType | null;
  onLift: (type: DocumentType | null) => void;
  onRun: () => void;
  onAdd: (files: File[]) => Promise<void>;
  onMove: (documentId: string, type: DocumentType) => void;
  onDelete: (documentId: string) => Promise<void>;
  onPreview: (documentId: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  // A depth count stops child elements from flickering the highlight.
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState<"move" | "files" | null>(null);
  const [uploading, setUploading] = useState(false);

  const items = data.documents.filter((item) => item.type === type);
  const label = DOCUMENT_TYPE_LABELS[type];
  const kind = DOCUMENT_KIND[type];
  const asked = data.requests.some((request) => request.type === type);
  const state = groupState(step, items.length);

  async function add(list: FileList) {
    if (list.length === 0 || uploading) return;
    setUploading(true);
    // Copied before the input is cleared, which empties the list.
    const files = Array.from(list);
    if (input.current) input.current.value = "";
    await onAdd(files);
    setUploading(false);
  }

  // Which of our two drags this is, or null when the group does not take it: a file already filed
  // here, or any move while the documents are being read.
  function dragKind(event: React.DragEvent): "move" | "files" | null {
    if (event.dataTransfer.types.includes(MOVE_TYPE)) return data.running || movingFrom === type ? null : "move";
    if (event.dataTransfer.types.includes("Files")) return "files";
    return null;
  }

  function handleDrop(event: React.DragEvent) {
    const kind = dragKind(event);
    dragDepth.current = 0;
    setDragging(null);
    if (!kind) return;
    event.preventDefault();
    if (kind === "move") onMove(event.dataTransfer.getData(MOVE_TYPE), type);
    else add(event.dataTransfer.files);
  }

  // One quiet line under the title: what is here, and while a drag hovers, what letting go does.
  let note: React.ReactNode;
  if (dragging === "move") note = <span className="text-[var(--color-ink)]">Release to move the file here</span>;
  else if (dragging === "files") note = <span className="text-[var(--color-ink)]">Release to add the files here</span>;
  else if (uploading) note = "Uploading…";
  else if (items.length > 0) {
    const count = plural(items.length, "file");
    if (type === "OTHER") note = count + " · kept with the case, never read";
    else if (!step) note = count + " · not read for this loan type: move or delete them";
    else if (state === "Read" && step.finishedAt) note = count + " · read " + formatTimeAgo(step.finishedAt);
    else note = count;
  } else if (type === "OTHER") note = "Anything else for the case. Kept, never read.";
  else if (data.borrower && BROKER_ONLY_TYPES.includes(type)) note = "No files yet · you add this";
  else if (data.borrower) note = asked ? "No files yet · asked from " + data.borrower.firstName : "No files yet · not asked from the borrower";
  else note = "No files yet";

  return (
    <div
      role="group"
      aria-label={label}
      data-drag={dragging !== null}
      className="doc-block -mx-3 px-3 py-4 sm:-mx-4 sm:px-4"
      onDragEnter={(event) => {
        const kind = dragKind(event);
        if (!kind) return;
        event.preventDefault();
        dragDepth.current += 1;
        setDragging(kind);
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
        if (dragDepth.current === 0) setDragging(null);
      }}
      onDrop={handleDrop}
    >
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

      <div className="flex items-center gap-4">
        <span className="doc-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--color-warm)]" aria-hidden="true">
          {kind && <DocArt kind={kind} size={26} weight={2} />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h3 className="text-[15px] font-medium">{label}</h3>
            {state && <GroupChip state={state} />}
          </div>
          <p className="mt-0.5 text-[13px] leading-5 text-[var(--color-muted)]">{note}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {step && items.length > 0 && state !== "Reading" && (canRead || (state === "Read" && !readFirst)) && (
            <button
              type="button"
              onClick={onRun}
              disabled={data.running}
              aria-label={(state === "Read" ? "Read again: " : state === "Failed" ? "Try again: " : "Read ") + label}
              className={"btn btn-sm " + (state === "Read" ? "btn-ghost" : "btn-secondary")}
            >
              {state === "Read" ? "Read again" : state === "Failed" ? "Try again" : "Read"}
            </button>
          )}
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={uploading}
            aria-label={"Add " + label + " files"}
            className="btn btn-ghost btn-sm"
          >
            {uploading ? (
              <span className="h-3 w-3 animate-spin rounded-full border-[1.5px] border-black/20 border-t-black" aria-hidden="true" />
            ) : (
              <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">
                <path d="M8 3.5v9M3.5 8h9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
            )}
            <span className="hidden sm:inline">{uploading ? "Uploading…" : "Add files"}</span>
          </button>
        </div>
      </div>

      {step?.status === "FAILED" && items.length > 0 && <StepError step={step} />}

      {items.length > 0 && (
        <ul className="file-list mt-3 sm:ml-14">
          {items.map((item) => (
            <FileRow
              key={item.documentId}
              item={item}
              types={types}
              fieldLabel={customLabel(data, item)}
              borrowerName={data.borrower?.firstName ?? null}
              locked={data.running}
              onLift={onLift}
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

// "PDF", "PNG", "JPG": the format on the file's own icon.
function extensionOf(item: CaseDocument): string {
  if (item.mimeType === "application/pdf") return "PDF";
  if (item.mimeType === "image/png") return "PNG";
  if (item.mimeType === "image/jpeg") return "JPG";
  const dot = item.filename.lastIndexOf(".");
  return dot > 0 ? item.filename.slice(dot + 1, dot + 5).toUpperCase() : "FILE";
}

function FileRow({
  item,
  types,
  fieldLabel,
  borrowerName,
  locked,
  onLift,
  onMove,
  onDelete,
  onPreview,
}: {
  item: CaseDocument;
  types: DocumentType[];
  // The broker's own upload field this file was sent to, if any.
  fieldLabel: string | null;
  borrowerName: string | null;
  locked: boolean;
  onLift: (type: DocumentType | null) => void;
  onMove: (documentId: string, type: DocumentType) => void;
  onDelete: (documentId: string) => Promise<void>;
  onPreview: (documentId: string) => void;
}) {
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [lifted, setLifted] = useState(false);

  async function confirmDelete() {
    setAsking(false);
    setDeleting(true);
    await onDelete(item.documentId);
    setDeleting(false);
  }

  const from = item.uploadedBy === "BORROWER" ? "From " + (borrowerName ?? "the borrower") : "Added by you";

  return (
    <li
      draggable={!locked}
      data-lifted={lifted}
      onDragStart={(event) => {
        event.dataTransfer.setData(MOVE_TYPE, item.documentId);
        event.dataTransfer.effectAllowed = "move";
        // After the browser has taken its picture of the row, so the picture is not faded too.
        requestAnimationFrame(() => {
          setLifted(true);
          onLift(item.type);
        });
      }}
      onDragEnd={() => {
        setLifted(false);
        onLift(null);
      }}
      className="file-row"
    >
      <span className="file-grip" aria-hidden="true">
        <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor">
          <circle cx="6" cy="4" r="1.1" />
          <circle cx="10" cy="4" r="1.1" />
          <circle cx="6" cy="8" r="1.1" />
          <circle cx="10" cy="8" r="1.1" />
          <circle cx="6" cy="12" r="1.1" />
          <circle cx="10" cy="12" r="1.1" />
        </svg>
      </span>
      <span className="file-badge" aria-hidden="true">
        <svg viewBox="0 0 28 34" width="28" height="34" fill="none">
          <path d="M5 1.5h13.2L25 8.3V30a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 30V4A2.5 2.5 0 0 1 5 1.5Z" fill="#fff" stroke="rgba(0,0,0,0.16)" />
          <path d="M18 1.8V6a2.5 2.5 0 0 0 2.5 2.5H25" stroke="rgba(0,0,0,0.16)" />
        </svg>
        <span className="file-badge-ext">{extensionOf(item)}</span>
      </span>

      <div className="min-w-0 flex-[1_1_11rem]">
        <button type="button" onClick={() => onPreview(item.documentId)} title={"Preview " + item.filename} className="file-name">
          {item.filename}
        </button>
        <p className="truncate text-xs leading-5 text-[var(--color-muted)]">
          {fieldLabel && <span className="font-medium text-[var(--color-ink)]">{fieldLabel} · </span>}
          {formatSize(item.sizeBytes)} · {from} ·{" "}
          <time dateTime={item.uploadedAt} title={formatLocalDate(item.uploadedAt)}>
            {formatTimeAgo(item.uploadedAt)}
          </time>
        </p>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-1">
        {asking ? (
          <span
            role="group"
            aria-label={"Confirm deleting " + item.filename}
            onKeyDown={(event) => event.key === "Escape" && setAsking(false)}
            className="pop-in flex items-center gap-1 rounded-full bg-[#fdf0ee] py-0.5 pr-0.5 pl-3 text-[13px] text-[#8f1e18]"
          >
            Delete this file?
            <button type="button" autoFocus onClick={() => setAsking(false)} className="btn btn-ghost btn-sm">
              Cancel
            </button>
            <button type="button" onClick={confirmDelete} disabled={locked} className="btn btn-sm bg-[#b3261e] text-white hover:bg-[#8f1e18]">
              Delete
            </button>
          </span>
        ) : (
          <>
            <button type="button" onClick={() => onPreview(item.documentId)} className="btn btn-ghost btn-sm">
              Preview
            </button>
            <MoveSelect item={item} types={types} disabled={locked || deleting} onMove={onMove} />
            <button
              type="button"
              onClick={() => setAsking(true)}
              disabled={locked || deleting}
              aria-label={"Delete " + item.filename}
              title="Delete"
              className="icon-btn file-delete disabled:pointer-events-none disabled:opacity-35"
            >
              {deleting ? (
                <span className="h-3 w-3 animate-spin rounded-full border-[1.5px] border-black/20 border-t-black" aria-hidden="true" />
              ) : (
                <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
                  <path
                    d="M2.8 4.3h10.4M6.3 4.3V3a.9.9 0 0 1 .9-.9h1.6a.9.9 0 0 1 .9.9v1.3M4.2 4.3l.6 8.6a1.2 1.2 0 0 0 1.2 1.1h4a1.2 1.2 0 0 0 1.2-1.1l.6-8.6"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>
          </>
        )}
      </div>
    </li>
  );
}
