"use client";

import { useState } from "react";

import { acceptEmailChange, ApiError, errorMessage, rejectEmailChange } from "@/lib/api";
import { DECISION_LABELS, formatUtcDate } from "@/lib/format";
import type { EmailChange, EmailResult } from "@/lib/types";

import { useToast } from "./toast-provider";

export function emailChangeNameOf(change: EmailChange): string {
  return [change.borrower.firstName, change.borrower.lastName].filter(Boolean).join(" ") || change.borrower.username;
}

// Borrowers asking for their emails to go somewhere else. Decided right here, no page of their own.
export function EmailChangeList({
  changes,
  onDecided,
}: {
  changes: EmailChange[];
  // The decided request as the server saved it. Null when the row turned out to be out of date.
  onDecided: (updated: EmailChange | null) => void;
}) {
  return (
    <ul aria-label="Email change requests" className="stagger">
      {changes.map((change) => (
        <EmailChangeRow key={change.emailChangeId} change={change} onDecided={onDecided} />
      ))}
    </ul>
  );
}

function EmailChangeRow({ change, onDecided }: { change: EmailChange; onDecided: (updated: EmailChange | null) => void }) {
  const toast = useToast();
  // Which button is waiting for its confirm click.
  const [confirming, setConfirming] = useState<"accept" | "reject" | null>(null);
  const [saving, setSaving] = useState(false);
  const name = emailChangeNameOf(change);

  // The email is changed even when a send fails, so each outcome says what happened.
  function showSendResult(newEmail: string, emails: EmailResult[]) {
    const failed = emails.some((email) => email.error !== null);
    if (failed) {
      toast.showError("The email was changed but the consent link was not sent. Send it again from the request.");
    } else if (emails.length === 0) {
      toast.showSuccess("Email changed to " + newEmail + ".");
    } else {
      toast.showSuccess("Email changed. Consent link sent to " + newEmail + ".");
    }
  }

  async function decide() {
    if (saving) return;
    setSaving(true);
    try {
      if (confirming === "accept") {
        const result = await acceptEmailChange(change.emailChangeId);
        showSendResult(result.emailChange.newEmail, result.emails);
        onDecided(result.emailChange);
      } else {
        const rejected = await rejectEmailChange(change.emailChangeId);
        toast.showSuccess("Email change rejected.");
        onDecided(rejected);
      }
    } catch (error) {
      toast.showError(errorMessage(error));
      // Already decided, or replaced by a newer request: this row is out of date.
      if (error instanceof ApiError && (error.status === 404 || error.status === 409)) onDecided(null);
    }
    setConfirming(null);
    setSaving(false);
  }

  return (
    <li className="border-b border-[var(--color-frame)] px-3 py-3">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-[1_1_18rem]">
          <p className="text-[14px] font-medium break-words">{name}</p>
          <p className="text-[12px] text-[var(--color-muted)]">Asked to change their notification email</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[13px] leading-5">
            <span className="min-w-0 break-all text-[var(--color-muted)]">{change.oldEmail}</span>
            <span aria-hidden="true" className="text-[var(--color-faint)]">→</span>
            <span className="sr-only">to</span>
            <span className="min-w-0 break-all font-medium">{change.newEmail}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[13px] text-[var(--color-ink-2)] tabular-nums">{formatUtcDate(change.createdAt)}</span>
          <span className="status-pill" data-status={change.decision}>
            <span aria-hidden="true" className="status-pill-dot" />
            {DECISION_LABELS[change.decision]}
          </span>
          {change.decision === "PENDING" && confirming === null && (
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirming("accept")} className="btn btn-primary btn-sm">
                Accept
              </button>
              <button type="button" onClick={() => setConfirming("reject")} className="btn btn-secondary btn-sm">
                Reject
              </button>
            </div>
          )}
        </div>
      </div>

      {change.decision === "PENDING" && confirming !== null && (
        <div className="swap-in mt-3 rounded-[10px] bg-[var(--color-warm)] px-3 py-2.5">
          <p className="text-[13px] leading-5 break-words text-[var(--color-ink-2)]">
            {confirming === "accept"
              ? "Emails will go to " + change.newEmail + ". Their sign-in stays the same. If they are approved, the consent link is emailed there automatically."
              : "Emails keep going to " + change.borrower.notificationEmail + ". This cannot be undone."}
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={saving} onClick={decide} className={"btn btn-sm " + (confirming === "accept" ? "btn-primary" : "btn-danger")}>
              {saving ? "Saving…" : confirming === "accept" ? "Yes, accept" : "Yes, reject"}
            </button>
            <button type="button" disabled={saving} onClick={() => setConfirming(null)} className="btn btn-secondary btn-sm">
              Cancel
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
