"use client";

import { useRef, useState } from "react";

import { CheckGlyph, UploadGlyph } from "./illustrations";

// Same limits as the backend upload middleware.
const MAX_FILES = 20;
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ACCEPTED_TYPES = ["application/pdf", "image/png", "image/jpeg"];
const ACCEPT_ATTRIBUTE = ".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg";

type Props = {
  title: string;
  description: string;
  // Shown instead of the drop area while disabled (e.g. "Upload the applications first").
  disabledHint?: string;
  disabled?: boolean;
  // True while the extraction request is running.
  busy: boolean;
  // Shown under the title once this step has data.
  doneLabel?: string;
  onUpload: (files: File[]) => Promise<boolean>;
  onInvalid: (message: string) => void;
  // Decorative tile shown next to the title.
  icon?: React.ReactNode;
};

function checkFiles(files: File[]): string | null {
  if (files.length > MAX_FILES) return `You can upload at most ${MAX_FILES} files at once.`;
  for (const file of files) {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      return `Only PDF, PNG and JPEG files are supported: ${file.name}`;
    }
    if (file.size > MAX_FILE_BYTES) return `${file.name} is larger than 20 MB.`;
  }
  return null;
}

export function FileDropzone({
  title,
  description,
  disabledHint,
  disabled = false,
  busy,
  doneLabel,
  onUpload,
  onInvalid,
  icon,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const submittingRef = useRef(false);
  const locked = disabled || busy;

  function pickFiles(list: FileList | null) {
    if (!list || locked) return;
    const picked = Array.from(list);
    const problem = checkFiles(picked);
    if (problem) {
      onInvalid(problem);
      return;
    }
    setFiles(picked);
  }

  async function submit() {
    // The ref blocks a second click that lands before `busy` re-renders.
    if (locked || files.length === 0 || submittingRef.current) return;
    submittingRef.current = true;
    let ok = false;
    try {
      ok = await onUpload(files);
    } finally {
      submittingRef.current = false;
    }
    if (ok) {
      setFiles([]);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div
      className={
        "card flex h-full flex-col gap-4 p-5 transition-[opacity,box-shadow] duration-200 " +
        (disabled && !doneLabel ? "bg-[var(--color-warm-2)]" : "") +
        (busy ? " shadow-[var(--shadow-panel)]" : "")
      }
    >
      <div className="flex items-start gap-3.5">
        {icon && <span className={disabled && !doneLabel ? "opacity-50 grayscale" : ""}>{icon}</span>}
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-medium">{title}</h3>
            {doneLabel && (
              <span className="pop-in chip bg-[#e8f4ee] text-[#1e6b48]">
                <CheckGlyph />
                {doneLabel}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm leading-5 text-[var(--color-muted)]">{description}</p>
        </div>
      </div>

      {disabled ? (
        <p className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--color-line)] px-4 py-7 text-center text-sm text-[var(--color-muted)]">
          {!doneLabel && (
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <rect x="3" y="7" width="10" height="7" rx="2" />
              <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
            </svg>
          )}
          {disabledHint ?? "Not available yet."}
        </p>
      ) : (
        <label
          onDragOver={(event) => {
            event.preventDefault();
            if (!locked) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            pickFiles(event.dataTransfer.files);
          }}
          className={
            "group flex flex-1 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-7 text-center text-sm transition-[background-color,border-color,transform] duration-150 ease-out " +
            (dragging
              ? "scale-[1.01] border-black bg-[var(--color-warm)]"
              : "border-[rgba(0,0,0,0.16)] hover:border-[rgba(0,0,0,0.32)] hover:bg-[var(--color-warm-2)]") +
            (busy ? " cursor-wait opacity-70" : "")
          }
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={ACCEPT_ATTRIBUTE}
            disabled={locked}
            className="sr-only"
            onChange={(event) => pickFiles(event.target.files)}
          />
          {files.length === 0 ? (
            <>
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-warm)] text-[var(--color-ink-2)] transition-colors duration-150 group-hover:bg-white">
                <UploadGlyph active={dragging} />
              </span>
              <span className="text-[var(--color-ink-2)]">
                {dragging ? "Release to add files" : (
                  <>
                    Drop files here, or <span className="link font-medium">browse</span>
                  </>
                )}
              </span>
              <span className="text-xs text-[var(--color-faint)]">PDF, PNG or JPG · up to 20 files, 20 MB each</span>
            </>
          ) : (
            <ul className="stagger flex w-full flex-col gap-1.5 text-left">
              {files.map((file, index) => (
                <li
                  key={file.name + file.size}
                  style={{ "--i": index } as React.CSSProperties}
                  className="flex items-center gap-2.5 rounded-lg bg-white px-3 py-2 shadow-[var(--shadow-panel)] ring-1 ring-[var(--color-line)]"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--color-warm)] text-[10px] font-semibold text-[var(--color-muted)]">
                    {file.name.split(".").pop()?.toUpperCase().slice(0, 3)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[var(--color-ink)]">{file.name}</span>
                  <span className="shrink-0 text-xs text-[var(--color-faint)]">{formatSize(file.size)}</span>
                </li>
              ))}
            </ul>
          )}
        </label>
      )}

      {!disabled && (
        <div className="flex flex-col gap-3">
          {busy && <div className="progress-indeterminate" role="progressbar" aria-label="Extracting" />}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={submit}
              disabled={locked || files.length === 0}
              className="btn btn-primary"
            >
              {busy ? "Extracting…" : files.length > 0 ? `Upload ${files.length} file${files.length === 1 ? "" : "s"}` : "Upload"}
            </button>
            {files.length > 0 && !busy && (
              <button
                type="button"
                onClick={() => {
                  setFiles([]);
                  if (inputRef.current) inputRef.current.value = "";
                }}
                className="btn btn-ghost"
              >
                Clear
              </button>
            )}
            {busy && <span className="text-sm text-[var(--color-muted)]">Reading the documents, up to a minute…</span>}
          </div>
        </div>
      )}
    </div>
  );
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}
