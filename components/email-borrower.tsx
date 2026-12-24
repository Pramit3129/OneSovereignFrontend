"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { emailConsentLink, errorMessage } from "@/lib/api";
import type { ConsentEmailResult, Intake, IntakeDecision } from "@/lib/types";

import { useToast } from "./toast-provider";

const PANEL_WIDTH = 336; // 21rem, the panel's width when the screen has room for it

// The consent link's saved email state: the last send and how many there were. Null when never sent.
export type ConsentEmailState = { sentAt: string; sentTo: string; count: number };

export function consentEmailOf(intake: Intake): ConsentEmailState | null {
  if (!intake.consentEmailedAt || intake.consentEmailCount < 1) return null;
  return {
    sentAt: intake.consentEmailedAt,
    sentTo: intake.consentEmailedTo ?? intake.borrower.email ?? "",
    count: intake.consentEmailCount,
  };
}

/*
 * When it was sent, in the broker's own time: "today at 11:20 a.m.", "yesterday at 4:05 p.m.",
 * "Dec 21 at 9:00 a.m." (with the year when it is not this year). It ends in "a.m." or "p.m.",
 * which already has a full stop, so put it last in a sentence.
 */
export function formatSentWhen(iso: string, now: Date = new Date()): string {
  const sent = new Date(iso);
  const time = sent.toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" });
  const days = Math.round((startOfDay(now) - startOfDay(sent)) / 86_400_000);
  if (days === 0) return "today at " + time;
  if (days === 1) return "yesterday at " + time;
  const day = sent.toLocaleDateString("en-CA", {
    month: "short",
    day: "numeric",
    ...(sent.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
  return day + " at " + time;
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

// "once", "twice", "3 times".
export function timesSent(count: number): string {
  if (count === 1) return "once";
  if (count === 2) return "twice";
  return count + " times";
}

/*
 * The request header's Email button. With a case, it emails the borrower the link to sign the
 * consent and upload documents, after one confirm that shows who it goes to. The server picks the
 * address and the link, so this only says which request. Without a case there is nothing to link
 * to, so it says why and offers the address instead.
 */
export function EmailBorrowerButton({
  intakeId,
  firstName,
  email,
  decision,
  hasCase,
  sent,
  onSent,
}: {
  intakeId: string;
  firstName: string;
  email: string;
  decision: IntakeDecision;
  hasCase: boolean;
  // The saved state, so it reads "Emailed" after a reload too. Sending again is always allowed.
  sent: ConsentEmailState | null;
  onSent: (result: ConsentEmailResult) => void;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  // The header wraps on narrower screens and the button moves to the left, so the panel opens
  // toward whichever side of the button has room inside the page.
  const [align, setAlign] = useState<"left" | "right">("right");
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  // Next.js hides a left page instead of unmounting it: come back to a closed panel.
  useLayoutEffect(() => () => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    function onClick(event: MouseEvent) {
      if (!sending && box.current && !box.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape" || sending) return;
      setOpen(false);
      trigger.current?.focus();
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, sending]);

  function toggle() {
    if (!open && trigger.current) {
      const button = trigger.current.getBoundingClientRect();
      const page = trigger.current.closest("main")?.getBoundingClientRect() ?? { left: 0, right: window.innerWidth };
      const width = Math.min(PANEL_WIDTH, window.innerWidth - 40);
      setAlign(button.right - width >= page.left ? "right" : "left");
    }
    setOpen(!open);
  }

  async function send() {
    if (sending) return;
    setSending(true);
    try {
      const result = await emailConsentLink(intakeId);
      onSent(result);
      toast.showSuccess("Email sent to " + result.sentTo + ".");
      setOpen(false);
      trigger.current?.focus();
    } catch (error) {
      toast.showError(errorMessage(error));
    } finally {
      setSending(false);
    }
  }

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(email);
      toast.showSuccess("Email address copied.");
      setOpen(false);
    } catch {
      toast.showError("Could not copy. Select the address instead.");
    }
  }

  return (
    <div ref={box} className="relative">
      <button
        ref={trigger}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? "email-borrower" : undefined}
        title={sent ? "Consent link emailed " + formatSentWhen(sent.sentAt) : undefined}
        className="btn btn-secondary btn-sm gap-2"
      >
        {sent ? <SentIcon /> : <MailIcon />}
        {sent ? "Emailed" : "Email"}
      </button>

      {open && (
        <div
          id="email-borrower"
          role="dialog"
          aria-labelledby="email-borrower-title"
          className={
            "card pop-in absolute top-full z-50 mt-2 w-[min(21rem,calc(100vw-2.5rem))] p-4 text-left shadow-[var(--shadow-float)] " +
            (align === "right" ? "right-0" : "left-0")
          }
        >
          {hasCase ? (
            <>
              <h2 id="email-borrower-title" className="text-[15px] font-medium tracking-[-0.01em]">
                {sent ? "Send the consent link again?" : "Email " + firstName + " the consent link?"}
              </h2>
              <dl className="mt-3 rounded-[10px] bg-[var(--color-warm)] px-3 py-2.5 text-[13px]">
                <div className="flex gap-2">
                  <dt className="w-8 shrink-0 text-[var(--color-muted)]">To</dt>
                  <dd className="min-w-0 truncate font-medium" title={email}>
                    {email}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-[13px] leading-5 text-[var(--color-muted)]">
                {sent
                  ? (sent.count === 1 ? "Already sent " : "Sent " + timesSent(sent.count) + ", last ") +
                    formatSentWhen(sent.sentAt) +
                    " They get the same link again."
                  : "The link opens their case: they sign the consent form there, then upload their documents."}
              </p>
              <div className="mt-4 flex gap-2">
                <button type="button" autoFocus disabled={sending} onClick={send} className="btn btn-primary btn-sm flex-1 justify-center">
                  {sending ? "Sending…" : sent ? "Send again" : "Send email"}
                </button>
                <button type="button" disabled={sending} onClick={() => setOpen(false)} className="btn btn-secondary btn-sm">
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <>
              <h2 id="email-borrower-title" className="text-[15px] font-medium tracking-[-0.01em]">
                No link to send yet
              </h2>
              <p className="mt-1.5 text-[13px] leading-5 text-[var(--color-muted)]">
                {decision === "REJECTED"
                  ? "This request was rejected, so it has no case to link to."
                  : "Approve the request first. Approving makes the case, and the email links to it."}
              </p>
              <div className="mt-4 flex gap-2">
                <button type="button" autoFocus onClick={copyAddress} className="btn btn-secondary btn-sm flex-1 justify-center">
                  Copy email address
                </button>
                <button type="button" onClick={() => setOpen(false)} className="btn btn-secondary btn-sm">
                  Close
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function MailIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
      <rect x="2" y="3.5" width="12" height="9" rx="2" stroke="currentColor" strokeWidth="1.4" />
      <path d="m2.5 4.5 5.5 4 5.5-4" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

function SentIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
      <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
