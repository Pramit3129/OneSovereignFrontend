"use client";

import { useEffect, useState } from "react";

import { ART, DocArt, type DocKind, INK } from "./landing-art";
import { CountUp, Reveal, RollingNumber, usePrefersReducedMotion, useVisible } from "./motion";

const STEP_MS = 6500;

const STEPS = [
  {
    title: "Name the case",
    text: "Give it a name and say how many applicants it has. That is the whole setup.",
  },
  {
    title: "Drop in the files",
    text: "Upload each document as it arrives. Names, scores, incomes and figures are read and filled in for you.",
  },
  {
    title: "Share the summary",
    text: "Check the figures, then download a one-page executive summary as a PDF.",
  },
];

export function LandingHow() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [ref, visible] = useVisible<HTMLDivElement>(0.35);
  const reduce = usePrefersReducedMotion();
  const autoplay = !reduce;
  const playing = autoplay && !paused && !hovering && visible;

  function next() {
    setActive((value) => (value + 1) % STEPS.length);
  }

  function onTabKey(event: React.KeyboardEvent, index: number) {
    const delta = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const target = (index + delta + STEPS.length) % STEPS.length;
    setActive(target);
    document.getElementById("how-tab-" + target)?.focus();
  }

  return (
    <section id="how" className="mt-36 scroll-mt-24 sm:mt-44">
      <div ref={ref} className="grid items-center gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <div>
          <Reveal>
            <p className="eyebrow">How it works</p>
            <h2 className="section-title mt-3">From a folder of files to a summary.</h2>
          </Reveal>

          <div
            role="tablist"
            aria-label="Steps"
            aria-orientation="vertical"
            className="mt-10 flex flex-col"
            onPointerEnter={() => setHovering(true)}
            onPointerLeave={() => setHovering(false)}
          >
            {STEPS.map((step, index) => {
              const selected = index === active;
              return (
                <Reveal key={step.title} index={index + 1}>
                  <button
                    type="button"
                    role="tab"
                    id={"how-tab-" + index}
                    aria-selected={selected}
                    aria-controls="how-panel"
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActive(index)}
                    onKeyDown={(event) => onTabKey(event, index)}
                    className="group relative w-full border-t border-[var(--color-line)] py-5 text-left"
                  >
                    <span className="absolute -top-px left-0 h-px w-full overflow-hidden" aria-hidden="true">
                      {selected && (
                        <span
                          key={active}
                          className={"block h-full bg-[var(--color-ink)] " + (autoplay ? "tab-progress" : "")}
                          style={{ "--dur": STEP_MS + "ms", animationPlayState: playing ? "running" : "paused" } as React.CSSProperties}
                          onAnimationEnd={autoplay ? next : undefined}
                        />
                      )}
                    </span>
                    <span className="flex items-baseline gap-4">
                      <span
                        className={
                          "text-sm tabular-nums transition-colors duration-200 " +
                          (selected ? "text-[var(--color-ink)]" : "text-[var(--color-faint)]")
                        }
                      >
                        0{index + 1}
                      </span>
                      <span className="flex-1">
                        <span
                          className={
                            "block text-lg font-medium tracking-[-0.01em] transition-colors duration-200 " +
                            (selected ? "text-[var(--color-ink)]" : "text-[var(--color-muted)] group-hover:text-[var(--color-ink)]")
                          }
                        >
                          {step.title}
                        </span>
                        <span className="tab-body">
                          <span>
                            <span className="block max-w-md pt-2 leading-6 text-[var(--color-muted)]">{step.text}</span>
                          </span>
                        </span>
                      </span>
                    </span>
                  </button>
                </Reveal>
              );
            })}
          </div>
        </div>

        <Reveal index={1}>
          <div
            id="how-panel"
            role="tabpanel"
            aria-labelledby={"how-tab-" + active}
            className="stage flex min-h-[460px] items-center justify-center p-5 sm:aspect-[4/3] sm:min-h-0 sm:p-10"
          >
            <div key={active} className="w-full max-w-[380px]">
              {active === 0 && <CreateScene />}
              {active === 1 && <UploadScene />}
              {active === 2 && <ShareScene />}
            </div>

            {autoplay && (
              <button
                type="button"
                onClick={() => setPaused((value) => !value)}
                aria-pressed={paused}
                aria-label={paused ? "Play the steps" : "Pause the steps"}
                className="absolute right-4 bottom-4 flex h-8 w-8 items-center justify-center rounded-full bg-white text-[var(--color-ink-2)] shadow-[var(--shadow-panel)] transition-transform duration-150 active:scale-90"
              >
                <svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true">
                  {paused ? <path d="M4.5 2.8v10.4L13 8z" /> : <path d="M4 3h2.8v10H4zM9.2 3H12v10H9.2z" />}
                </svg>
              </button>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

// ---------- Scenes: small mockups in the app's own UI type ----------

const CASE_NAME = "Moreno purchase";

function CreateScene() {
  const reduce = usePrefersReducedMotion();
  const [typing, setTyping] = useState(0);
  // With reduced motion the name is simply there.
  const typed = reduce ? CASE_NAME.length : typing;
  const done = typed >= CASE_NAME.length;
  const applicants = done ? 2 : 1;

  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => setTyping((value) => value + 1), typed === 0 ? 650 : 70 + ((typed * 37) % 60));
    return () => clearTimeout(timer);
  }, [typed, done]);

  return (
    <div className="ui-font panel-in rounded-[14px] border border-[var(--color-frame)] bg-white p-5 shadow-[var(--shadow-float)]">
      <p className="text-[15px] font-semibold">New case</p>
      <p className="mt-4 text-[12px] font-medium text-[#9b9a97]">Case name</p>
      <div className="mt-1.5 flex h-10 items-center rounded-[8px] border border-black/40 px-3 text-[14px] shadow-[0_0_0_3px_rgba(0,0,0,0.05)]">
        {CASE_NAME.slice(0, typed)}
        <span className="caret ml-px inline-block h-4 w-px bg-[#2c2c2b]" />
      </div>
      <p className="mt-4 text-[12px] font-medium text-[#9b9a97]">Applicants</p>
      <div className="mt-1.5 flex items-center gap-3">
        <div className="flex h-10 items-center overflow-hidden rounded-[8px] border border-[var(--color-line)]">
          <span className="flex h-full w-9 items-center justify-center text-[#9b9a97]">−</span>
          <span className="flex h-full w-10 items-center justify-center border-x border-[var(--color-line)] text-[14px] font-medium">
            <RollingNumber value={applicants} />
          </span>
          <span className={"flex h-full w-9 items-center justify-center " + (done ? "press bg-black/5" : "text-[#9b9a97]")} style={{ "--delay": "200ms" } as React.CSSProperties}>
            +
          </span>
        </div>
        <span className="flex -space-x-1.5">
          <Avatar color={ART.blue} />
          {done && <Avatar color={ART.coral} pop />}
        </span>
      </div>
      <div
        className={
          "mt-5 flex h-10 items-center justify-center gap-1.5 rounded-full text-[13.5px] font-medium transition-colors duration-300 " +
          (done ? "press bg-black text-white" : "bg-[#efeeec] text-[#9b9a97]")
        }
        style={{ "--delay": "900ms" } as React.CSSProperties}
      >
        Create case →
      </div>
    </div>
  );
}

function Avatar({ color, pop = false }: { color: string; pop?: boolean }) {
  return (
    <span className={"flex h-7 w-7 items-center justify-center rounded-full ring-2 ring-white " + (pop ? "pop-in" : "")} style={{ background: color }}>
      <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
        <circle cx="8" cy="6" r="2.6" stroke="#fff" strokeWidth="1.5" />
        <path d="M3.5 13c.7-2.2 2.4-3.4 4.5-3.4s3.8 1.2 4.5 3.4" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </span>
  );
}

const FILES: { kind: DocKind; name: string; size: string }[] = [
  { kind: "applications", name: "Applications.pdf", size: "412 KB" },
  { kind: "pnw", name: "PNW_Moreno.pdf", size: "188 KB" },
  { kind: "credit", name: "Equifax_report.pdf", size: "96 KB" },
  { kind: "income", name: "T1_2025.pdf", size: "1.2 MB" },
  { kind: "appraisal", name: "Appraisal_41_Linden.pdf", size: "2.4 MB" },
  { kind: "cps", name: "CPS_signed.pdf", size: "640 KB" },
];

function UploadScene() {
  return (
    <div className="ui-font panel-in rounded-[14px] border border-[var(--color-frame)] bg-white p-4 shadow-[var(--shadow-float)]">
      <div className="flex h-16 flex-col items-center justify-center rounded-[10px] border border-dashed border-black/20 bg-[var(--color-warm-2)] text-[12.5px] text-[#9b9a97]">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
        </svg>
        Drop files here
      </div>
      <ul className="mt-2.5 flex flex-col">
        {FILES.map((file, index) => (
          <li
            key={file.name}
            className="drop-in flex h-9 items-center gap-2.5 border-b border-[var(--color-frame)] text-[12.5px] last:border-b-0"
            style={{ "--delay": 250 + index * 420 + "ms" } as React.CSSProperties}
          >
            <DocArt kind={file.kind} size={20} weight={2.4} />
            <span className="min-w-0 flex-1 truncate text-[#2c2c2b]">{file.name}</span>
            <span className="text-[11.5px] text-[#b4b3b0] tabular-nums">{file.size}</span>
            <span
              className="pop-in flex h-4 w-4 items-center justify-center rounded-full text-white"
              style={{ background: ART.green, animationDelay: 250 + index * 420 + 520 + "ms" }}
            >
              <svg viewBox="0 0 16 16" width="10" height="10" fill="none" aria-hidden="true">
                <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ShareScene() {
  return (
    <div className="relative">
      <div aria-hidden="true" className="absolute inset-x-4 -top-3 h-full rotate-[3deg] rounded-[12px] border border-[var(--color-frame)] bg-white" />
      <div className="ui-font panel-in relative -rotate-[1.2deg] rounded-[12px] border border-[var(--color-frame)] bg-white p-5 shadow-[var(--shadow-float)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium tracking-[0.04em] text-[#9b9a97] uppercase">Executive summary</p>
            <p className="mt-1 text-[16px] font-semibold">Moreno purchase</p>
          </div>
          <span className="rounded-[6px] bg-[#f1f0ee] px-2 py-1 text-[11px] text-[#5f5e59]">Mar 20, 2027</span>
        </div>

        <table className="mt-4 w-full text-[12.5px]">
          <thead>
            <tr className="text-left text-[11px] text-[#9b9a97]">
              <th className="pb-1.5 font-normal">Applicant</th>
              <th className="pb-1.5 text-right font-normal">Score</th>
              <th className="pb-1.5 text-right font-normal">Income</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            <tr className="border-t border-[var(--color-frame)]">
              <td className="py-1.5">Ana Moreno</td>
              <td className="py-1.5 text-right">761</td>
              <td className="py-1.5 text-right">$96,400</td>
            </tr>
            <tr className="border-t border-[var(--color-frame)]">
              <td className="py-1.5">Luis Moreno</td>
              <td className="py-1.5 text-right">784</td>
              <td className="py-1.5 text-right">$87,800</td>
            </tr>
          </tbody>
        </table>

        <dl className="mt-3 grid grid-cols-2 gap-3 rounded-[8px] bg-[var(--color-warm-2)] p-3">
          <div>
            <dt className="text-[11px] text-[#9b9a97]">Purchase price</dt>
            <dd className="text-[15px] font-semibold tabular-nums">
              <CountUp to={1250000} active delay={300} />
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-[#9b9a97]">Net worth</dt>
            <dd className="text-[15px] font-semibold tabular-nums">
              <CountUp to={2480000} active delay={450} />
            </dd>
          </div>
        </dl>

        <div className="relative mt-4 flex justify-end">
          <span className="press inline-flex h-8 items-center gap-1.5 rounded-full bg-black px-3.5 text-[12.5px] font-medium text-white" style={{ "--delay": "2100ms" } as React.CSSProperties}>
            Download PDF
          </span>
          <svg
            viewBox="0 0 20 20"
            width="20"
            height="20"
            aria-hidden="true"
            className="cursor-move absolute right-6 -bottom-3"
            style={{ "--delay": "1100ms" } as React.CSSProperties}
          >
            <path d="M4 2.5v13l3.3-3.1 2.2 5 2.3-1-2.2-4.9H14z" fill="#fff" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
    </div>
  );
}
