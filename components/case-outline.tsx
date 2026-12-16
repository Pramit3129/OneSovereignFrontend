"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { listCases } from "@/lib/api";
import type { Case } from "@/lib/types";

import { AccountMenu } from "./account-menu";

import type { DocState } from "./document-block";
import { LockIcon } from "./document-block";
import { ART } from "./landing-art";
import { jumpTo } from "./motion";

// An optional document (the net worth statement) is listed but left out of the progress count.
export type OutlineItem = { id: string; label: string; short: string; step: number; state: DocState; optional?: boolean };

// Which block is being read: the last one whose top has passed a line a third of the way down the
// viewport. None while the reader is still above the first one (in the overview); at the very bottom
// of the page the last block wins, even if it is short.
function useActiveSection(ids: string[]) {
  const [active, setActive] = useState<string | null>(null);
  const key = ids.join(",");

  useEffect(() => {
    const list = key.split(",");
    let frame = 0;
    function update() {
      frame = 0;
      const line = window.innerHeight * 0.35;
      let current: string | null = null;
      for (const id of list) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= line) current = id;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = list[list.length - 1];
      setActive(current);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [key]);

  return active;
}

// Desktop: the workspace sidebar, as in the hero mockup. A warm column of its own, the logo on top
// and the cases below it, all on one left edge. The open case unfolds into its six documents,
// which follow the reader down the page.
export function CaseSidebar({ caseId, caseName, items }: { caseId: string; caseName?: string; items?: OutlineItem[] }) {
  const docs = items ?? [];
  const active = useActiveSection(docs.map((item) => item.id));
  const required = docs.filter((item) => !item.optional);
  const done = required.filter((item) => item.state === "done").length;
  const [cases, setCases] = useState<Case[] | null>(null);

  useEffect(() => {
    let alive = true;
    listCases()
      .then((rows) => alive && setCases(rows))
      .catch(() => alive && setCases([]));
    return () => {
      alive = false;
    };
  }, []);

  // Until the list arrives (or if it fails), the open case stands alone.
  // Each case is listed once, even if a response repeats one: the rows are keyed by caseId.
  const list: { caseId: string; caseName: string }[] = [];
  for (const row of cases ?? []) {
    if (!list.some((item) => item.caseId === row.caseId)) list.push(row);
  }
  // While Next.js navigates away, the page renders once more with the next route's params, so
  // caseId can be undefined: only add the open case when there is one.
  if (caseId && caseName && !list.some((row) => row.caseId === caseId)) list.unshift({ caseId, caseName });

  return (
    <aside className="sticky top-0 hidden h-screen flex-col self-start border-r border-[var(--color-frame)] bg-[var(--color-warm-2)] lg:flex print:hidden">
      <div className="flex h-16 shrink-0 items-center px-3">
        <Link href="/" className="group flex items-center gap-2.5 rounded-[8px] px-2 py-1.5 text-[15px] font-semibold tracking-[-0.01em]">
          <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-black text-[13px] font-semibold text-white transition-transform duration-300 ease-[var(--ease-spring)] group-hover:-rotate-6 group-active:scale-90">
            O
          </span>
          OneSovereign
        </Link>
      </div>

      <nav aria-label="Cases" className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pt-3 pb-6">
        <p className="px-2 pb-1.5 text-[11px] font-medium text-[var(--color-faint)]">Cases</p>
        <ul className="flex flex-col gap-px">
          {cases === null && list.length === 0 && (
            <li className="flex h-8 items-center px-2">
              <span className="skeleton h-3 w-28" />
            </li>
          )}
          {list.map((row) =>
            row.caseId === caseId ? (
              <li key={row.caseId}>
                <Link href={"/cases/" + row.caseId} aria-current="page" className="outline-link">
                  {required.length > 0 ? <ProgressRing value={done} total={required.length} /> : <PageIcon />}
                  <span className="min-w-0 flex-1 truncate">{caseName ?? row.caseName}</span>
                  {required.length > 0 && (
                    <span className="text-[11px] font-normal text-[var(--color-faint)] tabular-nums">
                      {done}/{required.length}
                    </span>
                  )}
                </Link>
                {docs.length > 0 && (
                  <ul aria-label="Documents in this case" className="relative my-1 ml-[15px] border-l border-[var(--color-line)] pl-2">
                    {docs.map((item) => (
                      <li key={item.id}>
                        <a href={"#" + item.id} onClick={jumpTo(item.id)} aria-current={active === item.id} className="outline-link outline-sub">
                          <StateIcon state={item.state} small />
                          <span className="truncate">{item.label}</span>
                          {item.optional && item.state !== "done" && (
                            <span className="ml-auto shrink-0 text-[11px] font-normal text-[var(--color-faint)]">Optional</span>
                          )}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ) : (
              <li key={row.caseId}>
                <Link href={"/cases/" + row.caseId} className="outline-link text-[var(--color-muted)]">
                  <PageIcon />
                  <span className="truncate">{row.caseName}</span>
                </Link>
              </li>
            ),
          )}
          <li>
            <Link href="/#new-case" className="outline-link text-[var(--color-faint)] hover:text-[var(--color-ink-2)]">
              <span className="flex w-4 justify-center text-base leading-none" aria-hidden="true">
                +
              </span>
              New case
            </Link>
          </li>
        </ul>
      </nav>

      <div className="shrink-0 border-t border-[var(--color-frame)] px-3 py-2">
        <AccountMenu variant="row" />
      </div>
    </aside>
  );
}

function PageIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true" className="shrink-0 opacity-70">
      <path d="M4 1.8h5.5L12.5 5v9.2H4z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M9.5 1.8V5h3" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

// Small screens: the same outline as a sticky, scrollable strip of pills.
export function CaseStrip({ items }: { items: OutlineItem[] }) {
  const active = useActiveSection(items.map((item) => item.id));
  const strip = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const list = strip.current;
    const pill = list?.querySelector<HTMLElement>(`[data-id="${active}"]`);
    if (!list || !pill) return;
    list.scrollTo({ left: pill.offsetLeft - 16, behavior: "smooth" });
  }, [active]);

  return (
    <nav aria-label="Documents in this case" className="strip-bar sticky top-14 z-30 -mx-6 mt-6 border-b border-[var(--color-line)] py-2 lg:hidden">
      <ul ref={strip} className="no-scrollbar flex gap-1.5 overflow-x-auto px-6">
        {items.map((item) => (
          <li key={item.id} data-id={item.id}>
            <a href={"#" + item.id} onClick={jumpTo(item.id)} aria-current={active === item.id} className="strip-link">
              <StateIcon state={item.state} small />
              {item.short}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function StateIcon({ state, small = false }: { state: DocState; small?: boolean }) {
  const size = small ? 14 : 16;
  if (state === "done") {
    return (
      <span className="flex shrink-0 items-center justify-center rounded-full text-white" style={{ width: size, height: size, background: ART.green }}>
        <svg viewBox="0 0 16 16" width={size - 6} height={size - 6} fill="none" aria-hidden="true">
          <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }
  if (state === "busy") {
    return (
      <span
        className="shrink-0 animate-spin rounded-full border-2 border-black/15 border-t-current"
        style={{ width: size, height: size }}
        aria-label="Reading"
      />
    );
  }
  if (state === "locked") {
    return (
      <span className="flex shrink-0 items-center justify-center opacity-50" style={{ width: size, height: size }}>
        <LockIcon size={size - 3} />
      </span>
    );
  }
  return <span className="shrink-0 rounded-full border-[1.5px] border-dashed border-current opacity-40" style={{ width: size, height: size }} />;
}

// The open case's icon: a small ring that fills as its documents are read.
function ProgressRing({ value, total }: { value: number; total: number }) {
  const radius = 6.5;
  const circumference = 2 * Math.PI * radius;
  const complete = value === total;
  return (
    <span className="relative flex h-4 w-4 shrink-0 items-center justify-center" aria-hidden="true">
      <svg viewBox="0 0 16 16" width="16" height="16" className="-rotate-90">
        <circle cx="8" cy="8" r={radius} fill="none" stroke="#e3e2e0" strokeWidth="2" />
        <circle
          className="ring-meter"
          cx="8"
          cy="8"
          r={radius}
          fill="none"
          stroke={complete ? ART.green : "#1f1e1d"}
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - value / total)}
        />
      </svg>
    </span>
  );
}
