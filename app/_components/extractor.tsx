"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { checkHealth, extractApplication, MAX_FILE_MB, type ExtractResult } from "../_lib/api";
import { fileSize } from "../_lib/format";
import { useTheme } from "../_lib/hooks";
import { Landing } from "./landing";
import { ErrorPage, Report } from "./report";

export type Upload = { name: string; size: number; at: Date };

type State =
  | { phase: "idle" }
  | { phase: "loading"; upload: Upload }
  | { phase: "done"; upload: Upload; result: ExtractResult };

export function Extractor() {
  const [state, setState] = useState<State>({ phase: "idle" });
  const [online, setOnline] = useState<boolean | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    checkHealth().then((ok) => !cancelled && setOnline(ok));
    return () => {
      cancelled = true;
    };
  }, []);

  const run = useCallback(async (file: Blob, name: string) => {
    setLocalError(null);
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setLocalError(`${name} is ${fileSize(file.size)}. The limit is ${MAX_FILE_MB} MB.`);
      return;
    }
    const upload = { name, size: file.size, at: new Date() };
    setState({ phase: "loading", upload });
    const result = await extractApplication(file);
    setOnline(!(result.kind === "error" && result.code === "network_error"));
    setState({ phase: "done", upload, result });
    window.scrollTo({ top: 0 });
  }, []);

  const onFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (file) run(file, file.name);
  };

  const runSample = async (file: string) => {
    const response = await fetch(`/samples/${file}`);
    run(await response.blob(), file);
  };

  const reset = () => {
    setState({ phase: "idle" });
    setLocalError(null);
    if (inputRef.current) inputRef.current.value = "";
    window.scrollTo({ top: 0 });
  };

  const done = state.phase === "done" ? state : null;

  return (
    <>
      <Header online={online} upload={done?.upload ?? null} result={done?.result ?? null} onReset={reset} />

      {done ? (
        <div key={done.upload.at.getTime()} className="mx-auto w-full max-w-[960px] px-4 pt-10 pb-32 sm:px-10 sm:pt-14">
          {done.result.kind === "error" ? (
            <ErrorPage result={done.result} upload={done.upload} onReset={reset} />
          ) : (
            <Report result={done.result} upload={done.upload} />
          )}
        </div>
      ) : (
        <Landing
          loading={state.phase === "loading" ? state.upload : null}
          localError={localError}
          onChoose={() => inputRef.current?.click()}
          onFiles={onFiles}
          onSample={runSample}
        />
      )}

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => onFiles(e.target.files)}
      />
    </>
  );
}

/* ───────────── Header: translucent material, edge appears once content scrolls under ───────────── */

function Header({
  online,
  upload,
  result,
  onReset,
}: {
  online: boolean | null;
  upload: Upload | null;
  result: ExtractResult | null;
  onReset: () => void;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const copy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(result.raw, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      openJson();
    }
  };

  return (
    <header data-scrolled={scrolled} className="material sticky top-0 z-20">
      <div className="mx-auto flex h-14 max-w-[1252px] items-center justify-between gap-4 px-4 sm:px-6">
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 text-[14px]">
          <button
            type="button"
            onClick={onReset}
            className="press flex shrink-0 items-center gap-2 rounded-md px-1.5 py-1 hover:bg-hover"
          >
            <Logo />
            <span className="font-medium">One Sovereign</span>
          </button>
          <Slash className="hidden sm:block" />
          <span className="hidden truncate px-1 text-muted sm:block">Application reader</span>
          {upload && (
            <>
              <Slash />
              <span className="truncate px-1 text-ink-2">{upload.name}</span>
            </>
          )}
        </nav>

        <div className="flex shrink-0 items-center gap-1">
          {!upload && <ServiceStatus online={online} />}
          <ThemeToggle />
          {result && result.raw != null && (
            <>
              <button type="button" onClick={openJson} className="press hidden h-8 rounded-md px-2.5 text-[14px] text-ink-2 hover:bg-hover sm:block">
                JSON
              </button>
              <button type="button" onClick={copy} className="press hidden h-8 rounded-md px-2.5 text-[14px] text-ink-2 hover:bg-hover sm:block">
                {copied ? "Copied" : "Copy"}
              </button>
            </>
          )}
          {upload && (
            <button
              type="button"
              onClick={onReset}
              className="press ml-1 h-8 rounded-full bg-cta px-3.5 text-[14px] font-medium whitespace-nowrap text-cta-ink hover:opacity-85"
            >
              Read another
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

function openJson() {
  const el = document.getElementById("raw-response") as HTMLDetailsElement | null;
  if (!el) return;
  el.open = true;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ───────────── Small pieces ───────────── */

function ServiceStatus({ online }: { online: boolean | null }) {
  const label = online === null ? "Connecting" : online ? "Online" : "Offline";
  const tone = online === null ? "text-faint" : online ? "text-ok" : "text-danger";
  return (
    <span className="flex items-center gap-2 px-2 text-[13px] whitespace-nowrap text-muted" title="Extraction service · GET /api/v1/health">
      {/* Keyed by state so the ping plays once each time the status changes. */}
      <span key={label} className={`relative size-[7px] rounded-full bg-current ${tone} ${online ? "ping" : ""}`} aria-hidden />
      {label}
    </span>
  );
}

function ThemeToggle() {
  const [theme, toggle] = useTheme();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      title={dark ? "Light theme" : "Dark theme"}
      className="press relative grid size-8 place-items-center rounded-md text-ink-2 hover:bg-hover"
    >
      <svg
        viewBox="0 0 16 16"
        className={`absolute size-4 transition-[transform,opacity] duration-300 ease-[var(--ease-out)] ${dark ? "scale-50 rotate-90 opacity-0" : "opacity-100"}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        aria-hidden
      >
        <path d="M13.5 9.6A5.5 5.5 0 1 1 6.4 2.5a4.5 4.5 0 0 0 7.1 7.1Z" strokeLinejoin="round" />
      </svg>
      <svg
        viewBox="0 0 16 16"
        className={`absolute size-4 transition-[transform,opacity] duration-300 ease-[var(--ease-out)] ${dark ? "opacity-100" : "scale-50 -rotate-90 opacity-0"}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        aria-hidden
      >
        <circle cx="8" cy="8" r="2.75" />
        <path d="M8 1.5v1.25M8 13.25v1.25M1.5 8h1.25M13.25 8h1.25M3.4 3.4l.9.9M11.7 11.7l.9.9M3.4 12.6l.9-.9M11.7 4.3l.9-.9" />
      </svg>
    </button>
  );
}

function Logo() {
  return (
    <span aria-hidden className="grid size-[22px] place-items-center rounded-[6px] bg-cta text-cta-ink">
      <svg viewBox="0 0 16 16" className="size-3" fill="none">
        <path d="M8 1.5 13.5 4v4.2c0 3-2.3 5.4-5.5 6.3-3.2-.9-5.5-3.3-5.5-6.3V4L8 1.5Z" fill="currentColor" />
      </svg>
    </span>
  );
}

function Slash({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden className={`shrink-0 text-faint ${className}`}>
      /
    </span>
  );
}
