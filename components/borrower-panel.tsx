"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { BORROWER_URL } from "@/lib/api";
import { formatLocalDate } from "@/lib/format";
import type { CaseDocuments } from "@/lib/types";

import { ConsentRecords } from "./consent-records";
import { chosenRequests, useRequestDraft } from "./document-requests";
import { ART, DocArt, type DocKind } from "./landing-art";
import { Monogram } from "./monogram";
import { Arrow } from "./motion";
import { useToast } from "./toast-provider";

/*
 * The top of the Borrower section, in two parts that each answer one question:
 *  - Who is this, and where do things stand? A warm panel, like the overview's key figures: the
 *    contact, then three figures (consent, the document list, the files in).
 *  - What do I send them? The two links as a list, like the overview's documents, each with a
 *    Copy button that answers in place.
 * The documents to ask for follow in their own section (DocumentRequests).
 */
export function BorrowerPanel({ data, onPreview }: { data: CaseDocuments; onPreview: (documentId: string) => void }) {
  const draft = useRequestDraft(data.caseId);
  const { borrower, consent } = data;
  if (!borrower) return null;
  const name = [borrower.firstName, borrower.lastName].filter(Boolean).join(" ") || "Borrower";
  const firstName = borrower.firstName || "the borrower";
  const base = BORROWER_URL + "/cases/" + data.caseId;
  const approved = data.decision === "APPROVED";

  // The borrower's page shows the saved list, so that is what the files are counted against.
  const asked = chosenRequests(data, null);
  const filed = new Set(data.documents.filter((document) => document.type !== "CONSENT").map((document) => document.type));
  const received = asked.filter((request) => filed.has(request.type)).length;
  const requiredMissing = asked.some((request) => request.required && !filed.has(request.type));

  return (
    <>
      {!approved && (
        <p className="borrower-callout mt-8">
          <span className="borrower-callout-icon" aria-hidden="true">
            <LockIcon />
          </span>
          <span className="min-w-0 flex-[1_1_14rem]">
            <span className="font-medium text-[var(--color-ink)]">Uploads are closed.</span> The borrower cannot upload until the request is approved.
          </span>
          <Link href={"/requests/" + data.caseId} className="btn btn-secondary btn-sm shrink-0">
            Open the request
          </Link>
        </p>
      )}

      <section aria-labelledby="borrower-name" className="borrower-card mt-8">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <div className="flex min-w-0 flex-[1_1_15rem] items-center gap-4">
            <Monogram name={name} size="md" />
            <div className="min-w-0">
              <h2 id="borrower-name" className="truncate text-[19px] leading-6 font-semibold tracking-[-0.015em]">
                {name}
              </h2>
              <p className="mt-0.5 truncate text-sm text-[var(--color-muted)]">{borrower.notificationEmail || "Applied through the chatbot"}</p>
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            {borrower.notificationEmail && (
              <a href={"mailto:" + borrower.notificationEmail} className="btn btn-secondary btn-sm gap-2" title={borrower.notificationEmail}>
                <MailIcon />
                Email
              </a>
            )}
            <Link href={"/requests/" + data.caseId} className="btn btn-secondary btn-sm group">
              Their request <Arrow />
            </Link>
          </div>
        </div>

        <dl className="borrower-figures">
          <Figure
            label="Consent"
            tone={consent ? "done" : "waiting"}
            value={consent ? "Signed" : "Not signed"}
            note={
              consent ? (
                <>
                  {formatLocalDate(consent.uploadedAt)}
                  <span aria-hidden="true"> · </span>
                  <button type="button" onClick={() => onPreview(consent.documentId)} className="figure-link">
                    View form
                  </button>
                </>
              ) : (
                "Waiting for them to sign"
              )
            }
          />
          <Figure
            label="Document list"
            tone={!data.requestsSaved ? "todo" : draft !== null ? "todo" : "done"}
            value={data.requestsSaved ? "Saved" : "Default"}
            note={
              !data.requestsSaved
                ? "They are asked for the default list"
                : draft !== null
                  ? "You have unsaved changes"
                  : asked.length + (asked.length === 1 ? " document asked" : " documents asked")
            }
          />
          <Figure
            label="Files in"
            tone={!data.requestsSaved || received === 0 ? "waiting" : requiredMissing ? "todo" : "done"}
            value={data.requestsSaved ? `${received} of ${asked.length}` : "—"}
            note={
              !data.requestsSaved
                ? "Once you save the list"
                : received === 0
                  ? "None uploaded yet"
                  : requiredMissing
                    ? "A required one is missing"
                    : received === asked.length
                      ? "Everything is in"
                      : "All required ones are in"
            }
          />
        </dl>
      </section>

      <ConsentRecords
        caseId={data.caseId}
        consentDocumentId={consent?.documentId ?? null}
        documentIds={new Set(data.documents.map((document) => document.documentId))}
        onPreview={onPreview}
      />

      <section aria-labelledby="links-title" className="mt-12">
        <h2 id="links-title" className="text-[15px] font-semibold">
          Links to send
        </h2>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          {firstName} is emailed these links automatically: the consent form on approval, the upload page after signing. Copy one here if they
          need it again.
        </p>
        <ul className="list-rule mt-3">
          <SendRow kind="consent" title="Consent form" hint="The borrower signs this first" label="Consent link" url={base + "/consent"} />
          <SendRow kind="upload" title="Upload page" hint="Where they upload the documents below" label="Documents link" url={base + "/documents"} />
        </ul>
      </section>
    </>
  );
}

type Tone = "done" | "todo" | "waiting";
const TONE_COLOR: Record<Tone, string> = { done: ART.green, todo: ART.orange, waiting: "#c4c2bd" };

// One figure, as on the overview: a small label, the value large, a note under it. The dot says
// whose move it is: green done, orange yours, grey theirs.
function Figure({ label, tone, value, note }: { label: string; tone: Tone; value: string; note: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-[var(--color-muted)]">{label}</dt>
      <dd className="mt-1 flex items-center gap-2 text-[20px] leading-7 font-semibold tracking-[-0.02em] tabular-nums">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: TONE_COLOR[tone] }} aria-hidden="true" />
        {value}
      </dd>
      <dd className="mt-0.5 text-xs leading-5 text-[var(--color-faint)]">{note}</dd>
    </div>
  );
}

// One link to send: what it is and what it is for, then Copy and Open.
function SendRow({ kind, title, hint, label, url }: { kind: DocKind; title: string; hint: string; label: string; url: string }) {
  return (
    <li className="list-row send-row">
      <span className="list-art" aria-hidden="true">
        <DocArt kind={kind} size={28} weight={2.2} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] leading-[1.375rem] font-medium tracking-[-0.005em]">{title}</span>
        <span className="block text-[13px] leading-[1.125rem] text-[var(--color-muted)]">{hint}</span>
      </span>
      <CopyButton label={label} url={url} />
      <a href={url} target="_blank" rel="noreferrer" className="icon-btn" aria-label={"Open the " + title.toLowerCase() + " in a new tab"} title="Open in a new tab">
        <OpenIcon />
      </a>
    </li>
  );
}

// Copies the link, then says "Copied" in place for a moment. Both labels share one grid cell, so the
// button keeps its width while they swap.
function CopyButton({ label, url }: { label: string; url: string }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy() {
    const ok = await navigator.clipboard.writeText(url).then(
      () => true,
      () => copyBySelection(url),
    );
    if (!ok) {
      toast.showError("Could not copy. Open the page and copy its address instead.");
      return;
    }
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <>
      <button type="button" onClick={copy} title={url} aria-label={"Copy " + label.toLowerCase()} className="btn btn-secondary btn-sm copy-pill" data-copied={copied || undefined}>
        <span className="swap" aria-hidden="true">
          <span className="swap-face" data-show={!copied}>
            <CopyIcon />
            <span>
              Copy<span className="max-sm:hidden"> link</span>
            </span>
          </span>
          <span className="swap-face" data-show={copied}>
            <TickIcon />
            Copied
          </span>
        </span>
      </button>
      <span role="status" className="sr-only">
        {copied ? label + " copied" : ""}
      </span>
    </>
  );
}

// Where the clipboard API is refused (an embedded browser, an insecure origin), the older way: select
// the text in a hidden field and copy the selection.
function copyBySelection(text: string): boolean {
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.appendChild(field);
  field.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
  }
}

// ── Glyphs ─────────────────────────────────────────────────────────────────────────────────────

function TickIcon() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">
      <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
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

function CopyIcon() {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
      <rect x="5.5" y="5.5" width="8" height="8" rx="2" stroke="currentColor" strokeWidth="1.4" />
      <path d="M10.5 3.5v-.2A1.3 1.3 0 0 0 9.2 2H3.8a1.3 1.3 0 0 0-1.3 1.3v5.4A1.3 1.3 0 0 0 3.8 10H4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function OpenIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
      <path d="M9.5 2.5h4v4M13.5 2.5 8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 9.5v2.7a1.3 1.3 0 0 1-1.3 1.3H3.8a1.3 1.3 0 0 1-1.3-1.3V5.3A1.3 1.3 0 0 1 3.8 4h2.7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
      <rect x="3" y="7" width="10" height="7" rx="2" stroke="currentColor" strokeWidth="1.4" />
      <path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}
