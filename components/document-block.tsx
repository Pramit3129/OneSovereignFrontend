"use client";

import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { ACCEPT_ATTRIBUTE, checkFiles, formatSize } from "@/lib/files";

import { ART, DocArt, type DocKind, INK } from "./landing-art";

export type DocState = "done" | "busy" | "locked" | "todo";

type Props = {
  id: string;
  kind: DocKind;
  title: string;
  description: string;
  done: boolean;
  // Not every case has this document: the block says so until it is uploaded.
  optional?: boolean;
  // An earlier step is missing: says which, and the block takes no files.
  lockedHint?: string;
  // Files are stored for this document but have not been read.
  unread?: boolean;
  // Someone else is to upload it ("Waiting for Pramit"): said in place of "To upload".
  waitingOn?: string;
  // Files already stored for it that are not read yet, such as the borrower's: a row offers to read
  // them with onReadStored. `label` names the button, `note` says why when it is not "Read 2 files".
  stored?: { count: number; failed: boolean; label: string; note?: string; disabled: boolean };
  onReadStored?: () => void;
  // True while the extraction request is running.
  busy: boolean;
  // Calls `onStored` for each file once it is saved, so a retry does not add it twice.
  onUpload: (files: File[], onStored: (file: File) => void) => Promise<boolean>;
  onInvalid: (message: string) => void;
  // Header action, e.g. deleting the applicants.
  action?: React.ReactNode;
  // Shown under the drop area before the first upload.
  emptyText?: string;
  // What was read, in a few words. Shown in place of the description while a done block is folded.
  summary?: string;
  // "Expand all" / "Collapse all": each new `n` sets every block open or closed.
  bulk?: { open: boolean; n: number };
  // Open on first view. Defaults to open while the block wants files; the page passes true only for
  // the next document to upload, so one block asks for attention at a time.
  initiallyOpen?: boolean;
  // The fields extracted from this document, when there are any.
  children?: React.ReactNode;
};

// One uploaded document of a case: its title and status, a way to add files, and what was read from them.
export function DocumentBlock({
  id,
  kind,
  title,
  description,
  done,
  optional = false,
  lockedHint,
  unread = false,
  waitingOn,
  stored,
  onReadStored,
  busy,
  onUpload,
  onInvalid,
  action,
  emptyText,
  summary,
  bulk,
  initiallyOpen,
  children,
}: Props) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);
  const dragDepth = useRef(0);
  const articleRef = useRef<HTMLElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);

  const locked = !!lockedHint;
  const canTakeFiles = !locked && !busy;
  const state: DocState = busy ? "busy" : locked ? "locked" : done ? "done" : "todo";

  // Folding. Until the reader toggles a block, it follows the case: open when it is the next one to
  // upload or is being read, folded otherwise. Their toggle then sticks.
  const [chosen, setChosen] = useState<boolean | null>(null);
  const [bulkSeen, setBulkSeen] = useState(bulk?.n ?? 0);
  if (bulk && bulk.n !== bulkSeen) {
    setBulkSeen(bulk.n);
    setChosen(bulk.open);
  }
  // Files in hand, a drag over the block or a running read always show the body.
  const open = files.length > 0 || dragging || busy || (chosen ?? initiallyOpen ?? state === "todo");

  // Jumping here from the overview unfolds the block first (see glideTo).
  useEffect(() => {
    const article = articleRef.current;
    if (!article) return;
    const unfold = () => flushSync(() => setChosen(true));
    article.addEventListener("doc:open", unfold);
    return () => article.removeEventListener("doc:open", unfold);
  }, []);

  function openPicker() {
    if (canTakeFiles) inputRef.current?.click();
  }

  function pickFiles(list: FileList | null, append: boolean) {
    if (!list || list.length === 0 || !canTakeFiles) return;
    const picked = append ? [...files, ...Array.from(list)] : Array.from(list);
    const problem = checkFiles(picked);
    if (problem) {
      onInvalid(problem);
      return;
    }
    setFiles(picked);
    // The reader is working with this block now: keep it open even if they clear the files.
    setChosen(true);
  }

  function clearFiles() {
    setFiles([]);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function submit() {
    // The ref blocks a second click that lands before `busy` re-renders.
    if (!canTakeFiles || files.length === 0 || submittingRef.current) return;
    submittingRef.current = true;
    let ok = false;
    try {
      ok = await onUpload(files, (stored) => setFiles((current) => current.filter((file) => file !== stored)));
    } finally {
      submittingRef.current = false;
    }
    if (ok) {
      clearFiles();
      // Keep what was just read in view rather than folding it away.
      setChosen(true);
    }
  }

  // Files can be dropped anywhere on the block. A depth count stops child elements from flickering the highlight.
  const dropHandlers = canTakeFiles
    ? {
        onDragEnter(event: React.DragEvent) {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          dragDepth.current += 1;
          setDragging(true);
        },
        onDragOver(event: React.DragEvent) {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
        },
        onDragLeave() {
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (dragDepth.current === 0) setDragging(false);
        },
        onDrop(event: React.DragEvent) {
          event.preventDefault();
          dragDepth.current = 0;
          setDragging(false);
          pickFiles(event.dataTransfer.files, files.length > 0);
        },
      }
    : {};

  const showDropzone = canTakeFiles && !done && files.length === 0;
  const showAddMore = canTakeFiles && done && files.length === 0;

  const bodyId = id + "-body";
  let subline: React.ReactNode = description;
  if (!open && state === "done" && summary) subline = <span className="text-[var(--color-ink-2)]">{summary}</span>;
  if (!open && locked) {
    subline = (
      <span className="inline-flex items-center gap-1.5">
        <LockIcon size={12} />
        {lockedHint}
      </span>
    );
  }
  const hasTopRow = locked || !!action || showAddMore;

  return (
    <article
      ref={articleRef}
      id={id}
      data-drag={dragging}
      data-locked={locked}
      data-open={open}
      aria-labelledby={id + "-title"}
      className="doc-block -mx-3 scroll-mt-28 px-3 py-4 sm:-mx-4 sm:px-4"
      {...dropHandlers}
    >
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        multiple
        accept={ACCEPT_ATTRIBUTE}
        disabled={!canTakeFiles}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={(event) => pickFiles(event.target.files, files.length > 0)}
      />

      {/* The whole header row toggles: the title's button stretches over it (an accordion header). */}
      <div className="doc-head relative flex items-start gap-4">
        <span className="doc-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--color-warm)]">
          <DocArt kind={kind} size={26} weight={2} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h3 id={id + "-title"} className="text-[15px] font-medium">
              <button
                type="button"
                aria-expanded={open}
                aria-controls={bodyId}
                onClick={() => setChosen(!open)}
                className="doc-toggle text-left after:absolute after:inset-[-6px] after:rounded-[14px] after:content-['']"
              >
                {title}
              </button>
            </h3>
            <StatusChip state={state} selected={files.length} unread={unread} waitingOn={waitingOn} />
            {optional && state !== "done" && files.length === 0 && <span className="chip chip-muted">Optional</span>}
          </div>
          <p className={"mt-0.5 max-w-xl truncate text-[13px] leading-5 text-[var(--color-muted)] " + (open ? "sm:whitespace-normal" : "")}>{subline}</p>
        </div>
        <span
          aria-hidden="true"
          className="doc-chevron mt-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--color-faint)]"
        >
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none">
            <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </div>

      <div id={bodyId} role="region" aria-labelledby={id + "-title"} className="fold" data-open={open}>
        <div className="fold-inner">
          <div className="flex flex-col gap-3 pt-4 sm:pl-14">
            {hasTopRow && (
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="min-w-0">
                  {locked && <Note icon={<LockIcon />}>{lockedHint}</Note>}
                </div>
                {(action || showAddMore) && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    {action}
                    {showAddMore && (
                      <button type="button" onClick={openPicker} className="btn btn-secondary btn-sm group">
                        <UploadIcon className="transition-transform duration-200 group-hover:-translate-y-px" />
                        Add files
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {stored && onReadStored && !busy && files.length === 0 && <StoredFiles stored={stored} onRead={onReadStored} />}

            {showDropzone && (
              <button
                type="button"
                onClick={openPicker}
                aria-label={"Choose " + title + " files to upload"}
                className="dropzone flex items-center gap-3.5 px-4 py-3.5 text-left text-sm"
              >
                <span className="upload-orb flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-warm)] text-[var(--color-ink-2)]">
                  <UploadIcon size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[var(--color-ink-2)]">
                    {dragging ? (
                      "Release to add the files"
                    ) : (
                      <>
                        Drop files here, or <span className="link font-medium">browse</span>
                      </>
                    )}
                  </span>
                  <span className="mt-0.5 block text-xs text-[var(--color-faint)]">PDF, PNG or JPG · up to 20 files, 20 MB each</span>
                </span>
              </button>
            )}
            {showAddMore && dragging && (
              <p className="pop-in rounded-[14px] border border-dashed border-[var(--color-ink)] bg-white px-4 py-4 text-center text-sm">
                Release to add these files
              </p>
            )}

            {files.length > 0 && !busy && (
              <SelectedFiles
                files={files}
                onRemove={(index) => setFiles((current) => current.filter((_, at) => at !== index))}
                onAddMore={openPicker}
                onClear={clearFiles}
                onSubmit={submit}
              />
            )}
            {busy && <Reading count={files.length} />}

            {showDropzone && emptyText && !children && <p className="text-xs text-[var(--color-faint)]">{emptyText}</p>}
            {children}
          </div>
        </div>
      </div>
    </article>
  );
}

// Files on the case for this document that are not read yet, and the button that reads them.
function StoredFiles({ stored, onRead }: { stored: NonNullable<Props["stored"]>; onRead: () => void }) {
  const files = stored.count + " file" + (stored.count === 1 ? "" : "s");
  const line = stored.failed
    ? files + " could not be read. All files says why."
    : files + (stored.count === 1 ? " is" : " are") + " uploaded but not read yet.";
  return (
    <div className="stored-files rise-in" data-failed={stored.failed || undefined}>
      <span className="stored-files-mark" aria-hidden="true" />
      <span className="min-w-0 flex-[1_1_12rem]">
        <span className="block text-[14px] leading-5 text-[var(--color-ink)]">{line}</span>
        {stored.note && <span className="mt-0.5 block text-[13px] leading-5 text-[var(--color-muted)]">{stored.note}</span>}
      </span>
      <button type="button" onClick={onRead} disabled={stored.disabled} className="btn btn-primary btn-sm shrink-0">
        {stored.label}
      </button>
    </div>
  );
}

function StatusChip({ state, selected, unread, waitingOn }: { state: DocState; selected: number; unread: boolean; waitingOn?: string }) {
  if (state === "busy") {
    return (
      <span className="chip">
        <span className="h-2.5 w-2.5 animate-spin rounded-full border-[1.5px] border-black/20 border-t-black" aria-hidden="true" />
        Reading
      </span>
    );
  }
  if (selected > 0) {
    return <span className="chip chip-ink pop-in">{selected} selected</span>;
  }
  if (state === "done") {
    return (
      <span className="chip chip-done pop-in">
        <svg viewBox="0 0 16 16" width="11" height="11" fill="none" aria-hidden="true">
          <path className="check-draw" d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Done
      </span>
    );
  }
  if (state === "locked") {
    return (
      <span className="chip chip-muted">
        <LockIcon size={10} />
        Waiting
      </span>
    );
  }
  return (
    <span className="chip chip-muted">
      <span className="h-1.5 w-1.5 rounded-full border border-current" aria-hidden="true" />
      {unread ? "Needs reading" : (waitingOn ?? "To upload")}
    </span>
  );
}

function SelectedFiles({
  files,
  onRemove,
  onAddMore,
  onClear,
  onSubmit,
}: {
  files: File[];
  onRemove: (index: number) => void;
  onAddMore: () => void;
  onClear: () => void;
  onSubmit: () => void;
}) {
  return (
    <div className="rise-in rounded-[14px] border border-[var(--color-frame)] bg-white p-1.5 shadow-[var(--shadow-panel)]">
      <ul className="stagger flex flex-col">
        {files.map((file, index) => (
          <li
            key={file.name + file.size + index}
            style={{ "--i": index } as React.CSSProperties}
            className="row flex h-10 items-center gap-3 rounded-[9px] px-2.5 transition-colors duration-150 hover:bg-[var(--color-warm-2)]"
          >
            <span className="flex h-6 w-9 shrink-0 items-center justify-center rounded-[5px] bg-[var(--color-warm)] text-[10px] font-semibold text-[var(--color-muted)]">
              {file.name.split(".").pop()?.toUpperCase().slice(0, 4)}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm">{file.name}</span>
            <span className="shrink-0 text-xs text-[var(--color-faint)] tabular-nums">{formatSize(file.size)}</span>
            <button
              type="button"
              onClick={() => onRemove(index)}
              aria-label={"Remove " + file.name}
              className="row-action flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--color-muted)] transition-colors duration-150 hover:bg-black/[0.06] hover:text-[var(--color-ink)]"
            >
              <svg viewBox="0 0 16 16" width="10" height="10" fill="none" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 border-t border-[var(--color-frame)] px-1 pt-2.5 pb-1">
        <button type="button" onClick={onSubmit} className="btn btn-primary btn-sm group">
          Upload and read {files.length} file{files.length === 1 ? "" : "s"}
          <span aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-0.5">
            →
          </span>
        </button>
        <button type="button" onClick={onAddMore} className="btn btn-ghost btn-sm">
          Add more
        </button>
        <button type="button" onClick={onClear} className="btn btn-ghost btn-sm ml-auto">
          Clear
        </button>
      </div>
    </div>
  );
}

// Extraction takes 10 to 60 seconds: show the work happening and how long it has run.
function Reading({ count }: { count: number }) {
  const [started] = useState(() => Date.now());
  const [now, setNow] = useState(started);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const seconds = Math.floor((now - started) / 1000);
  const elapsed = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");

  return (
    <div role="status" className="rise-in flex items-center gap-4 rounded-[14px] border border-[var(--color-frame)] bg-white p-4 shadow-[var(--shadow-panel)]">
      <svg viewBox="0 0 40 48" width="34" height="41" fill="none" aria-hidden="true" className="shrink-0 overflow-visible">
        <path d="M6 2h20l10 10v32a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z" fill="#fff" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M26 2v8a2 2 0 0 0 2 2h8" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M10 20h18M10 26h14M10 32h18M10 38h10" stroke="#d9d7d3" strokeWidth="2.4" strokeLinecap="round" />
        <rect className="read-line" x="7" y="15" width="26" height="3" rx="1.5" fill={ART.yellow} />
      </svg>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">
          Reading {count > 0 ? count + " file" + (count === 1 ? "" : "s") : "the files"}…
        </p>
        <p className="mt-0.5 text-xs text-[var(--color-muted)]">
          Usually under a minute · <span className="tabular-nums">{elapsed}</span>
        </p>
        <div className="progress-indeterminate mt-3" aria-hidden="true" />
      </div>
    </div>
  );
}

function Note({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-sm text-[var(--color-muted)]">
      <span className="shrink-0 text-[var(--color-faint)]">{icon}</span>
      {children}
    </p>
  );
}

export function LockIcon({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <rect x="3" y="7" width="10" height="7" rx="2" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </svg>
  );
}

function UploadIcon({ size = 13, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </svg>
  );
}
