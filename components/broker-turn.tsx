"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Arrow } from "./motion";
import { type ToastApi, ToastProvider, useToast } from "./toast-provider";

/*
 * The broker's part of a borrower's case, in one window, in order: the borrower's files are read
 * (on All files, before the window opens; its first step shows that they were), then the broker
 * adds what only they can get (the credit report, pulled with the signed consent, and the
 * appraisal) and checks the deal details. One job per step; the case page builds what goes in each,
 * so the uploads and the form are the same ones as on the page.
 */

export type TurnStepId = "read" | "credit" | "appraisal" | "deal";

export type TurnStep = {
  id: TurnStepId;
  label: string;
  // What to do in this step, in one sentence.
  lead: string;
  done: boolean;
  // `goTo` opens another step, for a link inside this one.
  render: (goTo: (id: TurnStepId) => void) => React.ReactNode;
};

type Props = {
  open: boolean;
  title: string;
  subtitle: string;
  steps: TurnStep[];
  summaryHref: string;
  summaryReady: boolean;
  onClose: () => void;
  // The window's own toasts while it is open: the page's are hidden behind a modal dialog.
  onToastReady: (api: ToastApi | null) => void;
};

// Where the window starts: the first step still to do, else the deal.
function firstOpen(steps: TurnStep[]): TurnStepId {
  return steps.find((step) => !step.done && step.id !== "deal")?.id ?? "deal";
}

export function BrokerTurnDialog({ open, title, subtitle, steps, summaryHref, summaryReady, onClose, onToastReady }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState<TurnStepId>(() => firstOpen(steps));
  // Each opening starts at what is still missing; the window stays mounted while closed, so the
  // deal values typed in it survive a close.
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setCurrent(firstOpen(steps));
  }

  // Set while this component closes the window itself (see below): that close is not the broker's.
  const quietClose = useRef(false);

  // The native modal gives Escape, the focus trap and focus return; it does not lock page scroll.
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      quietClose.current = false;
      element.showModal();
      document.documentElement.style.overflow = "hidden";
    } else if (!open && element.open) {
      element.close();
    }
  }, [open]);

  // Next.js hides a left page instead of unmounting it, and runs no effects in it: a modal must not
  // stay open there, so it is closed here (the page sets its own state back). In development React
  // also unmounts and mounts again once, which reopens the window straight after.
  useLayoutEffect(() => {
    const element = dialog.current;
    return () => {
      if (!element?.open) return;
      quietClose.current = true;
      element.close();
      document.documentElement.style.overflow = "";
    };
  }, []);

  // The close event comes a moment after the close. Open again by then: it was not a real close.
  function handleClose() {
    if (dialog.current?.open) return;
    document.documentElement.style.overflow = "";
    if (quietClose.current) {
      quietClose.current = false;
      return;
    }
    onClose();
  }

  // A new step starts at its top.
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [current]);

  const index = Math.max(
    0,
    steps.findIndex((step) => step.id === current),
  );
  const step = steps[index];
  const previous = steps[index - 1];
  const next = steps[index + 1];

  return (
    <dialog
      ref={dialog}
      aria-labelledby="turn-title"
      aria-describedby="turn-lead"
      onClose={handleClose}
      // A click on the backdrop lands on the <dialog> itself.
      onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
      className="turn-dialog"
    >
      {/* Its own toasts: the page's are hidden behind a modal dialog. */}
      <ToastProvider>
        <ToastBridge active={open} onReady={onToastReady} />

        <header className="shrink-0 border-b border-[var(--color-frame)] px-5 pt-4 sm:px-6">
          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1">
              <p className="eyebrow">Your turn</p>
              <h2 id="turn-title" className="mt-1 text-[19px] leading-6 font-semibold tracking-[-0.015em] break-words">
                {title}
              </h2>
              <p className="mt-1 text-sm text-[var(--color-muted)]">{subtitle}</p>
            </div>
            <button type="button" onClick={() => dialog.current?.close()} className="icon-btn -mr-1.5 shrink-0" aria-label="Close" title="Close">
              <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
                <path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          <ol className="turn-steps" aria-label="Steps">
            {steps.map((item, position) => (
              <li key={item.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => setCurrent(item.id)}
                  aria-current={item.id === current ? "step" : undefined}
                  className="turn-step"
                  data-done={item.done || undefined}
                >
                  <span className="turn-step-mark" aria-hidden="true">
                    {item.done ? (
                      <svg key="done" viewBox="0 0 16 16" width="9" height="9" fill="none" className="pop-in">
                        <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : (
                      position + 1
                    )}
                  </span>
                  <span className="truncate">{item.label}</span>
                  {item.done && <span className="sr-only">, done</span>}
                </button>
              </li>
            ))}
          </ol>
        </header>

        <div ref={body} className="min-h-0 flex-1 overflow-y-auto px-5 pt-5 pb-8 sm:px-6">
          <p id="turn-lead" key={step.id} className="swap-in max-w-xl text-sm text-[var(--color-muted)]">
            {step.lead}
          </p>
          {/* Every step stays mounted, so picked files and typed values survive a switch. */}
          {steps.map((item) => (
            <div key={item.id} hidden={item.id !== current} className="mt-4">
              {item.render(setCurrent)}
            </div>
          ))}
        </div>

        <footer className="flex shrink-0 flex-wrap items-center gap-2 border-t border-[var(--color-frame)] px-5 py-3 sm:px-6">
          {previous ? (
            <button type="button" onClick={() => setCurrent(previous.id)} className="btn btn-ghost btn-sm">
              Back
            </button>
          ) : (
            <button type="button" onClick={() => dialog.current?.close()} className="btn btn-ghost btn-sm">
              Later
            </button>
          )}
          <div className="ml-auto flex items-center gap-2">
            {/* Bold once this step is done; until then it moves on without it. */}
            {next ? (
              <button
                type="button"
                onClick={() => setCurrent(next.id)}
                className={"btn btn-sm group " + (step.done ? "btn-primary" : "btn-secondary")}
              >
                Next: {next.label} <Arrow />
              </button>
            ) : (
              <>
                <Link
                  href={summaryHref}
                  aria-disabled={!summaryReady}
                  tabIndex={summaryReady ? undefined : -1}
                  className={"btn btn-secondary btn-sm " + (summaryReady ? "" : "pointer-events-none opacity-35")}
                >
                  View summary
                </Link>
                <button type="button" onClick={() => dialog.current?.close()} className="btn btn-primary btn-sm">
                  Done
                </button>
              </>
            )}
          </div>
        </footer>
      </ToastProvider>
    </dialog>
  );
}

// Hands the window's toasts to the page while the window is open, so what the page reports (a file
// read, a failure) shows above the window instead of behind it.
function ToastBridge({ active, onReady }: { active: boolean; onReady: (api: ToastApi | null) => void }) {
  const { showSuccess, showError } = useToast();
  useEffect(() => {
    if (!active) return;
    onReady({ showSuccess, showError });
    return () => onReady(null);
  }, [active, onReady, showSuccess, showError]);
  return null;
}
