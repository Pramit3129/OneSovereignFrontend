"use client";

import Link from "next/link";

import { BORROWER_URL } from "@/lib/api";
import { formatLocalDate } from "@/lib/format";
import type { CaseDocuments } from "@/lib/types";

import { CopyLink } from "./copy-link";

// Who the borrower is, whether they signed the consent, and the links to send them.
export function BorrowerPanel({ data, onPreview }: { data: CaseDocuments; onPreview: (documentId: string) => void }) {
  const { borrower, consent } = data;
  if (!borrower) return null;
  const name = [borrower.firstName, borrower.lastName].filter(Boolean).join(" ");
  const base = BORROWER_URL + "/cases/" + data.caseId;

  return (
    <section aria-labelledby="borrower-title" className="mt-16">
      <h2 id="borrower-title" className="text-[26px] leading-tight font-medium tracking-[-0.025em]">
        Borrower
      </h2>
      <div className="frame mt-4 flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <p className="font-medium break-words">{name || "Borrower"}</p>
            {borrower.email && <p className="text-sm break-all text-[var(--color-muted)]">{borrower.email}</p>}
          </div>
          {consent ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip chip-done">Consent received {formatLocalDate(consent.uploadedAt)}</span>
              <button type="button" onClick={() => onPreview(consent.documentId)} className="btn btn-secondary btn-sm">
                Preview
              </button>
            </div>
          ) : (
            <span className="chip chip-muted">Waiting for consent</span>
          )}
        </div>

        {data.decision !== "APPROVED" && (
          <p className="rounded-[10px] bg-[var(--color-warm)] px-3 py-2.5 text-sm text-[var(--color-ink-2)]">
            The borrower cannot upload until the request is approved.{" "}
            <Link href={"/requests/" + data.caseId} className="link font-medium">
              Open the request
            </Link>
          </p>
        )}

        <div className="flex flex-col gap-3 border-t border-[var(--color-frame)] pt-4">
          <CopyLink label="Consent link" url={base + "/consent"} />
          <CopyLink label="Documents link" url={base + "/documents"} />
          <p className="text-xs text-[var(--color-faint)]">Emails are not sent yet, so share the links by hand.</p>
        </div>
      </div>
    </section>
  );
}
