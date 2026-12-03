"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { MAX_FILE_MB } from "../_lib/api";
import { money } from "../_lib/format";
import { spotlightHandlers, useCountUp, useInViewOnce, useIsMac } from "../_lib/hooks";
import type { Upload } from "./extractor";
import { HANDSHAKE, HOUSE_SEARCH, LiveArt, PROPERTY_AGREEMENT, SWEET_HOME } from "./live-art";

const HEADLINE = "Read a mortgage application in seconds.";

const SAMPLES = [
  { file: "john-doe.pdf", tag: "Flattened", hue: "var(--c-blue)", icon: "person", title: "Single applicant", body: "One property, one company and a bankruptcy declaration." },
  { file: "joint-application.pdf", tag: "Fillable", hue: "var(--c-purple)", icon: "people", title: "Joint application", body: "Two applicants, two properties and three things to check." },
  { file: "incomplete-application.pdf", tag: "Incomplete", hue: "var(--c-orange)", icon: "alert", title: "Missing valuation", body: "A property with no value, so net worth can’t be worked out." },
];

const STEPS = ["Opening the PDF", "Checking the V2.1 layout", "Reading the fields", "Reading the declarations", "Working out net worth"];

const delay = (i: number) => ({ "--i": i }) as CSSProperties;

export function Landing({
  loading,
  localError,
  onChoose,
  onFiles,
  onSample,
}: {
  loading: Upload | null;
  localError: string | null;
  onChoose: () => void;
  onFiles: (files: FileList | null) => void;
  onSample: (file: string) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const isMac = useIsMac();

  // Latest props for the window listeners, which are attached once.
  const latest = useRef({ loading, onFiles, onChoose });
  useEffect(() => {
    latest.current = { loading, onFiles, onChoose };
  });

  // The whole window is a drop target (forgiving), and ⌘O / Ctrl+O opens the picker.
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth++;
      if (!latest.current.loading) setDragging(true);
    };
    const over = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      if (!latest.current.loading) latest.current.onFiles(e.dataTransfer?.files ?? null);
    };
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "o" && !latest.current.loading) {
        e.preventDefault();
        latest.current.onChoose();
      }
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
      window.removeEventListener("keydown", key);
    };
  }, []);

  return (
    <main className="mx-auto w-full max-w-[1252px] overflow-x-clip px-4 pt-14 font-display sm:px-6 sm:pt-20">
      {/* ── Hero ── */}
      <section className="relative isolate mx-auto max-w-[880px] text-center">
        <div aria-hidden className="hero-grid" />
        {/* Editorial eyebrow: tracked small caps between hairlines, no container. */}
        <p className="enter flex items-center justify-center gap-4 text-[11.5px] font-medium tracking-[0.16em] text-muted uppercase">
          <span aria-hidden className="h-px w-8 bg-line-strong sm:w-12" />
          <span>
            Flexible Capital <span className="mx-1.5 text-faint">/</span> Form V2.1
          </span>
          <span aria-hidden className="h-px w-8 bg-line-strong sm:w-12" />
        </p>
        <h1 className="relative isolate mx-auto mt-6 max-w-[820px] text-[clamp(2.6rem,6.6vw,4.75rem)] leading-[1.02] font-medium tracking-[-0.04em] text-balance">
          {HEADLINE.split(" ").map((word, i, words) => (
            <Fragment key={i}>
              {i > 0 && " "}
              <span className="word relative" style={{ "--w": i } as CSSProperties}>
                {word}
                {i === words.length - 1 && <Marker />}
              </span>
            </Fragment>
          ))}
        </h1>
        <p style={delay(3)} className="enter mx-auto mt-5 max-w-[540px] text-[18px] leading-7 text-pretty text-muted">
          Applicants, properties, declaration red flags and a combined net worth, taken straight from the PDF. Fillable or
          flattened.
        </p>
      </section>

      {/* ── Drop frame ── */}
      <section style={delay(5)} className="enter group/drop relative mx-auto mt-28 max-w-[880px] sm:mt-36 lg:mt-44">
        {/* unDraw scenes, standing on the frame: a property and its signed agreement on top, broker and borrower beside it. */}
        <LiveArt
          src="/illustrations/undraw_property-agreement_olsb.svg"
          w={960}
          h={689}
          parts={PROPERTY_AGREEMENT}
          className="art-lift absolute right-[6%] bottom-[calc(100%-1px)] w-[130px] sm:w-[170px] lg:w-[200px]"
        />
        <LiveArt
          src="/illustrations/undraw_agreement_ftet.svg"
          w={704}
          h={800}
          parts={HANDSHAKE}
          className="absolute right-[calc(100%+20px)] bottom-0 hidden w-[150px] xl:block"
        />
        <div
          {...spotlightHandlers()}
          data-active={dragging}
          className={`spotlight group/frame rounded-[20px] border bg-surface-2 transition-[border-color,background-color,transform,box-shadow] duration-300 ease-[var(--ease-out)] ${
            dragging ? "scale-[1.01] border-line-strong bg-surface shadow-soft" : "border-frame"
          }`}
        >
          {loading && (
            <div className="absolute inset-x-0 top-0 h-[2px] overflow-hidden rounded-t-[20px]" aria-hidden>
              <div className="indeterminate h-full w-2/5 rounded-full bg-ink" />
            </div>
          )}

          <div className="flex min-h-[320px] flex-col items-center justify-center px-6 py-14 text-center">
            {loading ? (
              <LoadingStatus key={loading.at.getTime()} name={loading.name} />
            ) : (
              <>
                <DocGlyph lifted={dragging} />
                <p className="mt-6 text-[17px] font-medium tracking-[-0.01em]">
                  {dragging ? "Release to read it" : "Drop the application PDF here"}
                </p>
                <p className="mt-1.5 text-[14px] text-muted">One file, up to {MAX_FILE_MB} MB. Read in memory, never stored.</p>
                <div className="mt-7 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={onChoose}
                    className="press shine group/btn inline-flex h-11 items-center gap-2 rounded-full bg-cta pr-6 pl-5 text-[16px] font-medium text-cta-ink shadow-soft hover:opacity-90"
                  >
                    <UploadIcon />
                    Choose PDF
                  </button>
                  {isMac !== null && (
                    <span className="hidden items-center gap-1 text-[13px] text-muted sm:inline-flex">
                      or <Kbd>{isMac ? "⌘" : "Ctrl"}</Kbd>
                      <Kbd>O</Kbd>
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
        {localError && (
          <p className="step-in mt-3 text-center text-[14px] text-danger" role="alert">
            {localError}
          </p>
        )}
      </section>

      {/* ── Samples ── */}
      <section style={delay(7)} className="enter mx-auto mt-16 max-w-[880px]">
        <h2 className="text-[13px] text-muted">Or try a synthetic sample</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-3 sm:gap-3">
          {SAMPLES.map((s) => {
            const busy = loading?.name === s.file;
            return (
              <button
                key={s.file}
                type="button"
                disabled={!!loading}
                onClick={() => onSample(s.file)}
                style={{ "--hue": s.hue } as CSSProperties}
                className={`press group/sample rounded-2xl border border-line bg-bg p-4 text-left transition-[transform,box-shadow,border-color,opacity] duration-200 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--hue)_45%,var(--line))] hover:shadow-soft disabled:pointer-events-none ${
                  loading && !busy ? "opacity-40" : ""
                }`}
              >
                <span className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <span className="hue grid size-8 place-items-center rounded-[9px] transition-transform duration-300 ease-[var(--ease-out)] group-hover/sample:-rotate-6 group-hover/sample:scale-110">
                      <Icon name={s.icon} />
                    </span>
                    <span className="rounded-[4px] bg-surface px-1.5 text-[12px] leading-5 text-ink-2">{s.tag}</span>
                  </span>
                  {busy ? <MiniSpinner /> : <Arrow />}
                </span>
                <span className="mt-3 block text-[16px] leading-6 font-medium">{s.title}</span>
                <span className="mt-1 block text-[14px] leading-5 text-muted">{s.body}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ── What you get ── */}
      <Reveal className="mx-auto mt-32 max-w-[1040px] sm:mt-40">
        <div className="flex items-end justify-between gap-8">
          <div>
            <h2 className="max-w-[640px] text-[clamp(2rem,4.4vw,3.25rem)] leading-[1.04] font-medium tracking-[-0.035em] text-balance">
              Everything a broker checks, on one page.
            </h2>
            <p className="mt-4 max-w-[540px] text-[18px] leading-7 text-muted">
              Net worth worked out in code, the declarations that signal risk, and a short list of anything a person should
              confirm.
            </p>
          </div>
          <LiveArt
            src="/illustrations/undraw_house-searching_g2b8.svg"
            w={909}
            h={453}
            parts={HOUSE_SEARCH}
            className="hidden w-[260px] shrink-0 md:block"
          />
        </div>
        <div className="tilt-in">
          <ProductPreview disabled={!!loading} onOpen={() => onSample("john-doe.pdf")} />
        </div>
      </Reveal>

      {/* ── Principles: Notion's container-less three columns ── */}
      <Reveal className="mx-auto mt-24 grid max-w-[1040px] gap-10 sm:grid-cols-3 sm:gap-6">
        <Feature hue="var(--c-blue)" icon={<LayersIcon />} title="Fillable or flattened">
          Reads live form fields, or the typed text on a PDF that was printed or flattened.
        </Feature>
        <Feature hue="var(--c-green)" icon={<LockIcon />} title="Never stored">
          The file is read in memory. Nothing is written to disk, and extracted values are never logged.
        </Feature>
        <Feature hue="var(--c-purple)" icon={<EqualsIcon />} title="Same PDF, same answer">
          Fixed rules, no guesswork. Anything unclear is flagged for a person to check instead.
        </Feature>
      </Reveal>

      {/* ── Closing: a small crowd, then one clear action ── */}
      <Reveal className="mx-auto mt-36 max-w-[1040px] text-center">
        <LiveArt
          src="/illustrations/undraw_sweet-home_b054.svg"
          w={960}
          h={749}
          parts={SWEET_HOME}
          className="mx-auto w-[220px] sm:w-[260px]"
        />
        <h2 className="mx-auto mt-8 max-w-[640px] text-[clamp(2rem,4.4vw,3.25rem)] leading-[1.04] font-medium tracking-[-0.035em] text-balance">
          Try it on your next application.
        </h2>
        <p className="mx-auto mt-4 max-w-[460px] text-[18px] leading-7 text-muted">
          Drop the PDF anywhere on this page, or pick it from your files.
        </p>
        <button
          type="button"
          onClick={onChoose}
          disabled={!!loading}
          className="press shine group/btn mt-8 inline-flex h-11 items-center gap-2 rounded-full bg-cta pr-6 pl-5 text-[16px] font-medium text-cta-ink shadow-soft hover:opacity-90 disabled:opacity-50"
        >
          <UploadIcon />
          Choose PDF
        </button>
      </Reveal>

      <footer className="mx-auto mt-32 mb-10 flex max-w-[1040px] flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-[13px] text-muted">
        <span>One Sovereign · Application reader</span>
        <span>Flexible Capital Application Form V2.1</span>
      </footer>

      {dragging && <DropOverlay />}
    </main>
  );
}

/* ───────────── Loading ───────────── */

function LoadingStatus({ name }: { name: string }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 450);
    return () => clearInterval(id);
  }, []);

  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center">
      <DocGlyph scanning />
      <p className="mt-6 max-w-[80vw] truncate text-[17px] font-medium tracking-[-0.01em]">Reading {name}</p>
      <p key={step} className="step-in mt-1.5 text-[14px] text-muted">
        {STEPS[step]}…
      </p>
    </div>
  );
}

/* ───────────── Product preview (the real output, in the product's own typeface) ───────────── */

const PREVIEW = { netWorth: 960000, assets: 1578000, liabilities: 618000 };

function ProductPreview({ onOpen, disabled }: { onOpen: () => void; disabled: boolean }) {
  const [ref, seen] = useInViewOnce<HTMLButtonElement>(0.3);
  const value = useCountUp(PREVIEW.netWorth, seen);
  const share = PREVIEW.netWorth / PREVIEW.assets;

  return (
    <button
      ref={ref}
      type="button"
      onClick={onOpen}
      disabled={disabled}
      aria-label="Open the John Doe example"
      {...spotlightHandlers()}
      className="spotlight group/preview mt-10 block w-full overflow-hidden rounded-[20px] border border-frame bg-bg text-left font-sans transition-[transform,box-shadow] duration-300 ease-[var(--ease-out)] hover:-translate-y-1 hover:shadow-soft active:translate-y-0 active:scale-[0.995] disabled:pointer-events-none"
    >
      {/* Window bar */}
      <span className="flex h-10 items-center gap-3 border-b border-line bg-surface-2 px-4">
        <span aria-hidden className="flex gap-1.5">
          <span className="size-2.5 rounded-full bg-[#ff5f57]" />
          <span className="size-2.5 rounded-full bg-[#febc2e]" />
          <span className="size-2.5 rounded-full bg-[#28c840]" />
        </span>
        <span className="truncate text-[12px] text-muted">
          One Sovereign <span className="text-faint">/</span> john-doe.pdf
        </span>
        <span className="ml-auto flex items-center gap-1 text-[12px] whitespace-nowrap text-muted transition-colors duration-150 group-hover/preview:text-ink">
          Open example
          <Arrow />
        </span>
      </span>

      <span className="grid gap-8 p-5 sm:p-8 md:grid-cols-[1.1fr_1fr] md:gap-10">
        {/* Left: page header and net worth */}
        <span className="block">
          <span aria-hidden style={{ "--hue": "var(--c-blue)" } as CSSProperties} className="hue grid size-12 place-items-center rounded-xl text-[17px] font-semibold">
            JD
          </span>
          <span className="mt-3 block text-[26px] leading-8 font-bold tracking-[-0.02em]">John Doe</span>
          <span className="mt-3 flex flex-col gap-1.5 text-[13px]">
            <PreviewProp label="Status">
              <PreviewTag tone="green">Extracted</PreviewTag>
            </PreviewProp>
            <PreviewProp label="Review">
              <PreviewTag tone="red">1 red flag</PreviewTag>
              <PreviewTag tone="gray">0 checks</PreviewTag>
            </PreviewProp>
          </span>
          <span className="mt-5 block border-t border-line pt-5">
            <span className="block text-[13px] text-muted">Combined net worth</span>
            <span className="num mt-0.5 block text-[40px] leading-none font-semibold tracking-[-0.035em]">{money(value)}</span>
            <span className="mt-4 flex h-1.5 w-full overflow-hidden rounded-full bg-surface" aria-hidden>
              {seen && (
                <>
                  <span className="grow-x block h-full bg-bar-assets" style={{ width: `${share * 100}%` }} />
                  <span className="grow-x block h-full bg-bar-liab" style={{ width: `${(1 - share) * 100}%` }} />
                </>
              )}
            </span>
            <span className="mt-2 flex gap-4 text-[12px] text-muted">
              <span>Assets {money(PREVIEW.assets)}</span>
              <span>Liabilities {money(PREVIEW.liabilities)}</span>
            </span>
          </span>
        </span>

        {/* Right: callouts and a database row */}
        <span className="flex flex-col gap-2">
          <span className="flex gap-2.5 rounded-lg bg-danger-bg px-3.5 py-3">
            <span className="mt-0.5 text-danger">
              <FlagIcon />
            </span>
            <span className="text-[13px] leading-5">
              <span className="block font-medium text-danger-ink">1 declaration red flag</span>
              <span className="block text-ink">Has gone through bankruptcy</span>
            </span>
          </span>
          <span className="flex gap-2.5 rounded-lg bg-surface px-3.5 py-3">
            <span className="mt-0.5 text-ok">
              <CheckIcon />
            </span>
            <span className="text-[13px] leading-5">
              <span className="block font-medium">Nothing to check by hand</span>
              <span className="block text-ink-2">Every value was read cleanly.</span>
            </span>
          </span>

          <span className="mt-3 block text-[13px]">
            <span className="grid grid-cols-[1fr_auto_96px] gap-3 border-y border-line py-2 text-[12px] text-muted">
              <span>Property</span>
              <span className="text-right">Valuation</span>
              <span>LTV</span>
            </span>
            <span className="grid grid-cols-[1fr_auto_96px] items-center gap-3 border-b border-line py-2.5">
              <span className="truncate font-medium">456 Oak Ave, Surrey</span>
              <span className="num text-right">$1,200,000</span>
              <span className="flex items-center gap-1.5">
                <span className="num">50%</span>
                <span className="h-1 flex-1 overflow-hidden rounded-full bg-surface" aria-hidden>
                  {seen && <span className="grow-x block h-full w-1/2 rounded-full bg-bar-assets" />}
                </span>
              </span>
            </span>
            <span className="grid grid-cols-[1fr_auto_96px] items-center gap-3 border-b border-line py-2.5">
              <span className="truncate font-medium">1234567 BC Ltd</span>
              <span className="num text-right">$250,000</span>
              <span className="text-muted">Company</span>
            </span>
          </span>
        </span>
      </span>
    </button>
  );
}

function PreviewProp({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="grid grid-cols-[72px_1fr] items-center">
      <span className="text-muted">{label}</span>
      <span className="flex gap-1.5">{children}</span>
    </span>
  );
}

const PREVIEW_TAG = { green: "bg-ok-bg text-ok-ink", red: "bg-danger-bg text-danger-ink", gray: "bg-surface text-ink-2" } as const;

function PreviewTag({ tone, children }: { tone: keyof typeof PREVIEW_TAG; children: ReactNode }) {
  return <span className={`rounded-[4px] px-1.5 text-[12px] leading-5 ${PREVIEW_TAG[tone]}`}>{children}</span>;
}

/* ───────────── Artwork ───────────── */

function Marker() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 200 20"
      preserveAspectRatio="none"
      className="marker pointer-events-none absolute -bottom-[0.06em] left-[-3%] -z-10 h-[0.34em] w-[106%]"
    >
      <path d="M4 13 C 48 7, 122 4, 196 9" pathLength={1} fill="none" stroke="var(--c-orange)" strokeWidth="9" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
}

// A section that rises in once when it scrolls into view.
function Reveal({ className = "", children }: { className?: string; children: ReactNode }) {
  const [ref, shown] = useInViewOnce<HTMLElement>(0.15);
  return (
    <section ref={ref} data-shown={shown} className={`reveal ${className}`}>
      {children}
    </section>
  );
}

function Icon({ name }: { name: string }) {
  switch (name) {
    case "person":
      return <PersonIcon />;
    case "people":
      return <PeopleIcon />;
    case "alert":
      return <AlertIcon />;
    default:
      return <FlagIcon />;
  }
}

/* ───────────── Pieces ───────────── */

function Feature({ hue, icon, title, children }: { hue: string; icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="group/feature">
      <span
        aria-hidden
        style={{ "--hue": hue } as CSSProperties}
        className="hue grid size-10 place-items-center rounded-[11px] transition-transform duration-300 ease-[var(--ease-out)] group-hover/feature:-translate-y-0.5 group-hover/feature:-rotate-6"
      >
        {icon}
      </span>
      <h3 className="mt-4 text-[16px] leading-6 font-medium">{title}</h3>
      <p className="mt-1 text-[16px] leading-6 text-muted">{children}</p>
    </div>
  );
}

function DropOverlay() {
  return (
    <div aria-hidden className="overlay-in pointer-events-none fixed inset-0 z-50 grid place-items-center bg-[var(--scrim)] p-6 backdrop-blur-md">
      <div className="pop-in flex w-full max-w-[420px] flex-col items-center rounded-[24px] border-2 border-dashed border-line-strong bg-bg px-8 py-12 text-center shadow-soft">
        <DocGlyph lifted />
        <p className="mt-6 font-display text-[22px] font-medium tracking-[-0.02em]">Drop to read it</p>
        <p className="mt-1 text-[14px] text-muted">Anywhere on the page works</p>
      </div>
    </div>
  );
}

function DocGlyph({ lifted = false, scanning = false }: { lifted?: boolean; scanning?: boolean }) {
  return (
    <span
      aria-hidden
      className={`relative grid size-16 place-items-center rounded-[18px] border border-frame bg-bg shadow-soft transition-transform duration-500 ease-[var(--ease-out)] group-hover/frame:-translate-y-0.5 group-hover/frame:rotate-[-3deg] ${
        lifted ? "-translate-y-1.5 scale-110 rotate-[-4deg]" : ""
      } ${scanning ? "scan" : ""}`}
    >
      <svg viewBox="0 0 24 24" className="size-7 text-ink-2" fill="none">
        <path
          d="M6 3.5h8l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 19V5a1.5 1.5 0 0 1 1-1.5Z"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path d="M14 3.5V7a.5.5 0 0 0 .5.5H18M8.5 12h7M8.5 15.5h4.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    </span>
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-grid h-6 min-w-6 place-items-center rounded-md border border-line bg-bg px-1.5 font-sans text-[12px] text-ink-2 shadow-[0_1px_0_var(--line)]">
      {children}
    </kbd>
  );
}

function UploadIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4 transition-transform duration-200 ease-[var(--ease-out)] group-hover/btn:-translate-y-0.5" fill="none" aria-hidden>
      <path d="M8 10.5V2.5m0 0L5 5.5m3-3 3 3M3 10v2.5a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Arrow() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="size-4 text-faint transition-transform duration-200 ease-[var(--ease-out)] group-hover/sample:translate-x-0.5 group-hover/sample:text-[var(--hue)] group-hover/preview:translate-x-0.5"
      fill="none"
      aria-hidden
    >
      <path d="M3 8h10m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function MiniSpinner() {
  return (
    <svg className="size-4 animate-spin text-ink-2" viewBox="0 0 16 16" fill="none" aria-hidden>
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2" />
      <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function Glyph({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}
const LockIcon = () => (
  <Glyph>
    <rect x="3" y="7" width="10" height="7" rx="1.5" />
    <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
  </Glyph>
);
const LayersIcon = () => (
  <Glyph>
    <path d="m8 2 6 3-6 3-6-3 6-3Z" />
    <path d="m2 8 6 3 6-3M2 11l6 3 6-3" />
  </Glyph>
);
const EqualsIcon = () => (
  <Glyph>
    <path d="M3.5 6h9M3.5 10h9" />
  </Glyph>
);
const FlagIcon = () => (
  <Glyph>
    <path d="M3.5 14V2.5h8.5l-1.8 3 1.8 3H3.5" />
  </Glyph>
);
const CheckIcon = () => (
  <Glyph>
    <path d="m3.5 8.5 3 3 6-7" />
  </Glyph>
);
const PersonIcon = () => (
  <Glyph>
    <circle cx="8" cy="5.5" r="2.5" />
    <path d="M3 13.5c.6-2.4 2.6-4 5-4s4.4 1.6 5 4" />
  </Glyph>
);
const PeopleIcon = () => (
  <Glyph>
    <circle cx="6" cy="6" r="2.2" />
    <path d="M1.8 13c.5-2 2.2-3.3 4.2-3.3s3.7 1.3 4.2 3.3" />
    <path d="M10.5 4.2a2.2 2.2 0 1 1 0 4M11.6 9.8c1.4.3 2.4 1.4 2.7 3.2" />
  </Glyph>
);
const AlertIcon = () => (
  <Glyph>
    <path d="M8 2.2 14.3 13H1.7L8 2.2Z" />
    <path d="M8 6.5v3M8 11.3v.1" />
  </Glyph>
);
