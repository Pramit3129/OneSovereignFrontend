"use client";

import { Fragment, useEffect, useRef, useState } from "react";

import heroReaderSide from "@/public/illustrations/doodles/hero-reader-side.svg";
import heroReader from "@/public/illustrations/doodles/hero-reader.svg";

import { ART, DOC_KINDS, DocArt, type DocKind, Doodle, Paper, Sparkle, Squiggle } from "./landing-art";
import { Arrow, CountUp, scrollToSection, usePointerParallax, usePrefersReducedMotion, useVisible } from "./motion";

const LEAD = ["Every", "file", "in", "the", "case,"];
const TAIL = ["read", "for", "you."];

export function LandingHero({ onStart, onOpenCases }: { onStart: () => void; onOpenCases: () => void }) {
  return (
    <>
      <section className="flex flex-col items-center pt-8 text-center sm:pt-16">
        <button
          type="button"
          onClick={() => scrollToSection("documents")}
          className="pill-link rise-in group mb-8"
          style={{ animationDelay: "60ms" }}
        >
          <span className="flex h-5 items-center gap-1 rounded-full bg-white px-2 text-[11px] font-medium whitespace-nowrap text-[var(--color-ink)] shadow-[var(--shadow-panel)]">
            <Sparkle size={10} color={ART.coral} />6 types
          </span>
          <span className="whitespace-nowrap sm:hidden">One summary per case</span>
          <span className="hidden whitespace-nowrap sm:inline">Applications to purchase contract, read in one place</span>
          <Arrow className="text-[var(--color-faint)] group-hover:text-[var(--color-ink)]" />
        </button>

        <h1 className="hero-title max-w-4xl">
          {LEAD.map((word, index) => (
            <Fragment key={word}>
              <span className="word-in" style={{ "--i": index } as React.CSSProperties}>
                {word}
              </span>{" "}
            </Fragment>
          ))}
          <br className="hidden md:block" />
          <span className="relative inline-block whitespace-nowrap">
            {TAIL.map((word, index) => (
              <Fragment key={word}>
                <span className="word-in" style={{ "--i": LEAD.length + index } as React.CSSProperties}>
                  {word}
                </span>
                {index < TAIL.length - 1 && " "}
              </Fragment>
            ))}
            <Squiggle className="-bottom-[0.1em] left-[-2%] h-[0.2em] w-[104%]" />
          </span>
        </h1>

        <p className="lede rise-in mt-7 max-w-xl" style={{ animationDelay: "450ms" }}>
          Create a case, drop in the applications, net worth, credit, income and property documents, and get an
          executive summary ready to share.
        </p>
        <div className="rise-in mt-9 flex flex-wrap justify-center gap-3" style={{ animationDelay: "550ms" }}>
          <button type="button" onClick={onStart} className="btn btn-primary btn-lg group">
            Start a new case <Arrow />
          </button>
          <button type="button" onClick={onOpenCases} className="btn btn-secondary btn-lg">
            Open cases
          </button>
        </div>
      </section>

      <HeroStage />
      <DocumentDock />
    </>
  );
}

// ---------- Stage: drawn readers either side of a live app window ----------

function HeroStage() {
  const stage = usePointerParallax<HTMLDivElement>();
  const [paused, setPaused] = useState(false);

  return (
    <section aria-label="A sample case being read" className="materialize relative mt-14 sm:mt-20">
      <div ref={stage} className="stage px-3 pt-[136px] sm:px-10 sm:pt-[176px] lg:pt-16">
        {/* Back layer: loose paper and sparkles drifting behind everything. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden sm:block">
          <div data-depth="-18" className="depth absolute top-[9%] left-[7%]">
            <div className="drift" style={{ "--r": "-12deg" } as React.CSSProperties}>
              <Paper accent={ART.blue} />
            </div>
          </div>
          <div data-depth="-26" className="depth absolute top-[16%] right-[8%]">
            <div className="drift" style={{ "--r": "10deg", "--delay": "-2.5s" } as React.CSSProperties}>
              <Paper accent={ART.coral} lines={2} />
            </div>
          </div>
          <div data-depth="-10" className="depth absolute top-[42%] left-[13%]">
            <Sparkle size={16} />
          </div>
          <div data-depth="-14" className="depth absolute top-[6%] right-[22%]">
            <Sparkle size={12} color={ART.coral} />
          </div>
          <div data-depth="-8" className="depth absolute top-[48%] right-[15%]">
            <Sparkle size={14} color={ART.blue} />
          </div>
        </div>

        {/* Middle layer: the two readers, partly behind the window. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden lg:block">
          <div data-depth="10" className="depth absolute bottom-0 left-[-5%] w-[26%] max-w-[300px]">
            <div className="doodle-in" style={{ "--delay": "700ms" } as React.CSSProperties}>
              <Doodle src={heroReader} preload />
            </div>
          </div>
          <div data-depth="12" className="depth absolute right-[-4%] bottom-0 w-[28%] max-w-[324px]">
            <div className="doodle-in" style={{ "--delay": "850ms" } as React.CSSProperties}>
              <Doodle src={heroReaderSide} flip preload />
            </div>
          </div>
        </div>

        {/* Smaller screens: one reader sits above the window instead. */}
        <div aria-hidden="true" className="pointer-events-none absolute top-4 left-1/2 w-[200px] -translate-x-1/2 sm:top-6 sm:w-[250px] lg:hidden">
          <div className="doodle-in" style={{ "--delay": "700ms" } as React.CSSProperties}>
            <Doodle src={heroReaderSide} flip preload />
          </div>
        </div>

        {/* Front layer: the app. */}
        <div data-depth="-4" className="depth relative z-10 mx-auto max-w-[748px]">
          <AppMockup paused={paused} />
        </div>

        <button
          type="button"
          onClick={() => setPaused((value) => !value)}
          aria-pressed={paused}
          aria-label={paused ? "Play the sample" : "Pause the sample"}
          className="absolute top-3 right-3 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-[var(--color-ink-2)] shadow-[var(--shadow-panel)] backdrop-blur transition-[background-color,transform] duration-150 hover:bg-white active:scale-90 sm:top-4 sm:right-4"
        >
          <svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true">
            {paused ? <path d="M4.5 2.8v10.4L13 8z" /> : <path d="M4 3h2.8v10H4zM9.2 3H12v10H9.2z" />}
          </svg>
        </button>
      </div>
    </section>
  );
}

// ---------- The app window: documents are read one after another, on a loop ----------

// Made-up sample; no real case is shown on the landing page.
const SAMPLE: Partial<Record<DocKind, string>> = {
  applications: "Ana and Luis Moreno",
  pnw: "$2,480,000 combined",
  credit: "761 · 784",
  income: "$184,200 · 2025",
  appraisal: "41 Linden Ave, Toronto",
  cps: "$1,250,000",
};
const SIDEBAR = ["Moreno purchase", "Chen refinance", "Okafor purchase", "Lindqvist renewal", "Haddad purchase"];

const START_MS = 1100;
const STEP_MS = 720;
const HOLD_MS = 5200;

function AppMockup({ paused }: { paused: boolean }) {
  const [ref, visible] = useVisible<HTMLDivElement>();
  const reduce = usePrefersReducedMotion();
  // -1: nothing read yet. 0..5: that row is being read. 6: all read, summary ready.
  const [step, setStep] = useState(-1);
  const [cycle, setCycle] = useState(0);
  const running = visible && !paused && !reduce;

  useEffect(() => {
    if (!running) return;
    const delay = step < 0 ? START_MS : step < DOC_KINDS.length ? STEP_MS : HOLD_MS;
    const timer = setTimeout(() => {
      if (step >= DOC_KINDS.length) {
        setStep(-1);
        setCycle((value) => value + 1);
      } else {
        setStep(step + 1);
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [step, running]);

  const shown = reduce ? DOC_KINDS.length : step;
  const readCount = Math.max(0, Math.min(shown, DOC_KINDS.length));
  const done = shown >= DOC_KINDS.length;

  return (
    <div ref={ref} className="app-frame ui-font overflow-hidden text-left">
      <div className="flex h-9 items-center gap-1.5 border-b border-[var(--color-frame)] px-3.5">
        {[0, 1, 2].map((dot) => (
          <span key={dot} className="h-2.5 w-2.5 rounded-full bg-[#e3e2e0]" />
        ))}
        <span className="min-w-0 flex-1 truncate text-center text-[11.5px] text-[#9b9a97]">Moreno purchase · OneSovereign</span>
        <span className="w-[42px]" />
      </div>

      <div className="flex">
        <aside className="hidden w-[184px] shrink-0 border-r border-[var(--color-frame)] bg-[var(--color-warm-2)] p-2 text-[13px] text-[#5f5e59] md:block">
          <p className="flex h-8 items-center gap-2 px-2 font-semibold text-[#2c2c2b]">
            <span className="flex h-[18px] w-[18px] items-center justify-center rounded-[5px] bg-black text-[10px] text-white">O</span>
            OneSovereign
          </p>
          <p className="mt-3 px-2 pb-1 text-[11px] font-medium text-[#9b9a97]">Cases</p>
          <ul>
            {SIDEBAR.map((name, index) => (
              <li
                key={name}
                className={
                  "flex h-7 items-center gap-2 truncate rounded-[6px] px-2 " +
                  (index === 0 ? "bg-black/[0.055] font-medium text-[#2c2c2b]" : "")
                }
              >
                <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true" className="shrink-0">
                  <path d="M4 1.8h5.5L12.5 5v9.2H4z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" opacity=".7" />
                </svg>
                <span className="truncate">{name}</span>
              </li>
            ))}
            <li className="flex h-7 items-center gap-2 px-2 text-[#9b9a97]">
              <span className="w-[14px] text-center">+</span> New case
            </li>
          </ul>
        </aside>

        <div className="min-w-0 flex-1 px-4 pt-5 pb-5 sm:px-8 sm:pt-6">
          <p className="text-[12px] text-[#9b9a97]">
            Cases <span className="px-1">/</span> <span className="text-[#5f5e59]">Moreno purchase</span>
          </p>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2 className="text-[22px] leading-tight font-bold tracking-[-0.01em] text-[#2c2c2b] sm:text-[24px]">
                Moreno purchase
              </h2>
              <StatusChip done={done} readCount={readCount} />
            </div>
            <span
              className={
                "inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium transition-[background-color,color,transform] duration-300 " +
                (done ? "pop-in bg-black text-white" : "bg-[#efeeec] text-[#9b9a97]")
              }
            >
              <svg viewBox="0 0 16 16" width="11" height="11" fill="none" aria-hidden="true">
                <path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Download PDF
            </span>
          </div>

          <dl className="mt-3 grid grid-cols-[96px_1fr] gap-y-1 text-[13px]">
            <dt className="flex h-6 items-center text-[#9b9a97]">Applicants</dt>
            <dd className="flex h-6 items-center gap-2 text-[#2c2c2b]">
              <span className="flex -space-x-1.5">
                <Initials text="AM" color={ART.blue} />
                <Initials text="LM" color={ART.coral} />
              </span>
              <span className="truncate">Ana Moreno, Luis Moreno</span>
            </dd>
            <dt className="flex h-6 items-center text-[#9b9a97]">Completion</dt>
            <dd className="flex h-6 items-center text-[#2c2c2b]">March 20, 2027</dd>
          </dl>

          <div className="mt-4 flex items-center justify-between text-[12px]">
            <span className="font-semibold text-[#2c2c2b]">Documents</span>
            <span className="text-[#9b9a97] tabular-nums">{readCount} of 6 read</span>
          </div>
          <div className="mt-2 h-[3px] overflow-hidden rounded-full bg-[#efeeec]">
            <div className="meter h-full rounded-full bg-[#2c2c2b]" style={{ transform: `scaleX(${readCount / DOC_KINDS.length})` }} />
          </div>

          <ul className="mt-1.5">
            {DOC_KINDS.map((doc, index) => {
              const state = index < shown ? "read" : index === shown ? "reading" : "waiting";
              return (
                <li key={doc.kind} data-state={state} className="mock-row -mx-2 flex h-[38px] items-center gap-3 rounded-[6px] px-2">
                  <DocArt kind={doc.kind} size={22} weight={2.4} />
                  <span className="min-w-0 flex-1 truncate text-[13.5px] text-[#2c2c2b]">{doc.label}</span>
                  <span className="mock-cell text-[12.5px]">
                    <span data-show={state === "waiting"} className="text-[#b4b3b0]">
                      Waiting
                    </span>
                    <span data-show={state === "reading"} className="scan h-2 w-20" />
                    <span data-show={state === "read"} className="flex items-center gap-2 text-[#5f5e59]">
                      <span className="hidden truncate sm:inline">{SAMPLE[doc.kind]}</span>
                      {state === "read" && <Tick />}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>

          <dl className="mt-4 grid grid-cols-3 gap-2 rounded-[10px] bg-[var(--color-warm-2)] p-3 sm:gap-4 sm:p-3.5">
            {[
              { label: "Purchase price", value: 1250000, delay: 0 },
              { label: "Deposit", value: 250000, delay: 120 },
              { label: "Net worth", value: 2480000, delay: 240 },
            ].map((stat) => (
              <div key={stat.label} className="min-w-0">
                <dt className="truncate text-[11px] text-[#9b9a97]">{stat.label}</dt>
                <dd className="mt-0.5 truncate text-[13px] font-semibold text-[#2c2c2b] tabular-nums sm:text-[15px]">
                  {done ? <CountUp key={cycle} to={stat.value} active delay={stat.delay} /> : <span className="text-[#d3d1cd]">—</span>}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}

function StatusChip({ done, readCount }: { done: boolean; readCount: number }) {
  return (
    <span className="inline-flex h-[22px] items-center gap-1.5 rounded-[6px] bg-[#f1f0ee] px-2 text-[11.5px] font-medium text-[#5f5e59]">
      <span className="relative flex h-1.5 w-1.5">
        {!done && <span className="absolute inset-0 animate-ping rounded-full opacity-60" style={{ background: ART.orange }} />}
        <span className="relative h-1.5 w-1.5 rounded-full" style={{ background: done ? ART.green : ART.orange }} />
      </span>
      {done ? "Ready" : readCount === 0 ? "Waiting for files" : "Reading"}
    </span>
  );
}

function Initials({ text, color }: { text: string; color: string }) {
  return (
    <span
      className="flex h-5 w-5 items-center justify-center rounded-full text-[8.5px] font-semibold text-white ring-2 ring-white"
      style={{ background: color }}
    >
      {text}
    </span>
  );
}

function Tick() {
  return (
    <span className="pop-in flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-white" style={{ background: ART.green }}>
      <svg viewBox="0 0 16 16" width="10" height="10" fill="none" aria-hidden="true">
        <path className="check-draw" d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

// ---------- Dock: the six document types, magnifying under the pointer like the macOS Dock ----------

const DOCK_RADIUS = 150;
const DOCK_GAIN = 0.34;

function DocumentDock() {
  const dock = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const root = dock.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !window.matchMedia("(pointer: fine)").matches) return;

    const items = Array.from(root.querySelectorAll<HTMLElement>("[data-dock-item]"));
    const scale = items.map(() => 1);
    const target = items.map(() => 1);
    let centers: number[] = [];
    let frame = 0;

    function tick() {
      let moving = false;
      items.forEach((item, index) => {
        scale[index] += (target[index] - scale[index]) * 0.22;
        if (Math.abs(target[index] - scale[index]) > 0.001) moving = true;
        const s = scale[index];
        item.style.transform = `translateY(${(-(s - 1) * 26).toFixed(2)}px) scale(${s.toFixed(4)})`;
      });
      frame = moving ? requestAnimationFrame(tick) : 0;
    }
    function kick() {
      if (!frame) frame = requestAnimationFrame(tick);
    }
    function onEnter() {
      centers = items.map((item) => {
        const rect = item.getBoundingClientRect();
        return rect.left + rect.width / 2;
      });
    }
    function onMove(event: PointerEvent) {
      if (centers.length === 0) onEnter();
      centers.forEach((center, index) => {
        const distance = Math.abs(event.clientX - center);
        const falloff = distance < DOCK_RADIUS ? (Math.cos((Math.PI * distance) / DOCK_RADIUS) + 1) / 2 : 0;
        target[index] = 1 + DOCK_GAIN * falloff;
      });
      kick();
    }
    function onLeave() {
      target.fill(1);
      centers = [];
      kick();
    }

    root.addEventListener("pointerenter", onEnter);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      root.removeEventListener("pointerenter", onEnter);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  function focusDocument(kind: DocKind) {
    scrollToSection("doc-" + kind, "center");
    const element = document.getElementById("doc-" + kind);
    if (!element) return;
    window.setTimeout(() => {
      element.classList.remove("flash");
      void element.offsetWidth; // restart the animation
      element.classList.add("flash");
    }, 450);
  }

  return (
    <div className="rise-in mt-4 flex flex-col items-center gap-4" style={{ animationDelay: "900ms" }}>
      {/* Room above the icons for them to grow into, and for their labels. */}
      <ul ref={dock} className="flex items-end gap-2 px-3 pt-12 sm:gap-3">
        {DOC_KINDS.map((doc) => (
          <li key={doc.kind}>
            <button
              type="button"
              data-dock-item
              onClick={() => focusDocument(doc.kind)}
              aria-label={doc.label}
              className="dock-item relative flex h-12 w-12 items-center justify-center rounded-[14px] border border-[var(--color-frame)] bg-white shadow-[var(--shadow-lift)] sm:h-14 sm:w-14"
            >
              <DocArt kind={doc.kind} size={34} weight={2} />
              <span className="dock-tip pointer-events-none absolute bottom-full left-1/2 mb-2.5 rounded-[6px] bg-[var(--color-deep-ink)] px-2 py-1 text-[11.5px] font-medium whitespace-nowrap text-white">
                {doc.label}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="text-sm text-[var(--color-muted)]">Reads the six files every mortgage case needs</p>
    </div>
  );
}
