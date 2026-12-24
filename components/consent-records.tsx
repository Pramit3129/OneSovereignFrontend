"use client";

import { useEffect, useState } from "react";

import { errorMessage, getConsentRecords } from "@/lib/api";
import { formatLocalDateTime } from "@/lib/format";
import type { ConsentChecks, ConsentRecord } from "@/lib/types";

import { DocArt } from "./landing-art";

/*
 * Signed consent, in the Borrower section: each signature the borrower made on the consent page,
 * whether it still checks out, and its signing record for when a consent is ever questioned.
 * The server checks every record again on each load, against its fingerprints and seal.
 */

const CHECK_LABELS: Record<keyof ConsentChecks, string> = {
  form: "Form text",
  signature: "Signature",
  record: "Signing details",
  pdf: "PDF",
  seal: "Seal",
};

type Status = "verified" | "changed" | "unchecked";

function statusOf(record: ConsentRecord): Status {
  if (record.verified) return "verified";
  const values = Object.values(record.checks);
  if (values.some((check) => check === false)) return "changed";
  return "unchecked";
}

export function ConsentRecords({
  caseId,
  consentDocumentId,
  documentIds,
  onPreview,
}: {
  caseId: string;
  // The case's current consent document: a new one means a new signature to load.
  consentDocumentId: string | null;
  // The documents the case still has, so only those get a View form button.
  documentIds: Set<string>;
  onPreview: (documentId: string) => void;
}) {
  const [records, setRecords] = useState<ConsentRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getConsentRecords(caseId)
      .then((result) => {
        if (!alive) return;
        setRecords(result.records);
        setError(null);
      })
      .catch((failure) => alive && setError(errorMessage(failure)));
    return () => {
      alive = false;
    };
  }, [caseId, consentDocumentId]);

  // Nothing signed on the page (or a consent uploaded as a file before e-signing): no section.
  if (!error && (!records || records.length === 0)) return null;

  return (
    <section aria-labelledby="consent-records-title" className="mt-12">
      <h2 id="consent-records-title" className="text-[15px] font-semibold">
        Signed consent
      </h2>
      <p className="mt-1 text-sm text-[var(--color-muted)]">
        Checked again each time you open this page, so you can rely on it if the consent is ever questioned.
      </p>
      {error ? (
        <p className="mt-3 text-sm text-[#b3261e]">The signing record could not be loaded: {error}</p>
      ) : (
        <ul className="list-rule mt-3">
          {records!.map((record) => (
            <RecordRow key={record.consentId} record={record} canView={record.documentId !== null && documentIds.has(record.documentId)} onPreview={onPreview} />
          ))}
        </ul>
      )}
    </section>
  );
}

function RecordRow({ record, canView, onPreview }: { record: ConsentRecord; canView: boolean; onPreview: (documentId: string) => void }) {
  const status = statusOf(record);
  const method = record.signatureMethod === "DRAWN" ? "Drawn signature" : "Typed signature";

  return (
    <li className="consent-record">
      <div className="list-row send-row">
        <span className="list-art" aria-hidden="true">
          <DocArt kind="consent" size={28} weight={2.2} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] leading-[1.375rem] font-medium tracking-[-0.005em]">Signed by {record.signerName}</span>
          <span className="block text-[13px] leading-[1.125rem] text-[var(--color-muted)]">
            {formatLocalDateTime(record.signedAt)} · {method} · Form {record.formVersion}
          </span>
        </span>
        <StatusChip status={status} />
        {canView ? (
          <button type="button" onClick={() => onPreview(record.documentId!)} className="btn btn-secondary btn-sm shrink-0">
            View form
          </button>
        ) : (
          <span className="shrink-0 text-xs text-[var(--color-faint)]">Form removed from the case</span>
        )}
      </div>

      {status === "changed" && (
        <p className="consent-warning">
          Part of this record no longer matches what was signed: {failedParts(record.checks)}. Don&apos;t rely on it. Ask the borrower to sign again, and keep this record for review.
        </p>
      )}

      <details className="consent-details">
        <summary>Signing record</summary>
        <dl className="consent-facts">
          <Fact label="Name typed" value={record.signerName} />
          <Fact label="Signed in as" value={`${record.accountName} · ${record.accountEmail} · ${record.accountPhone}`} />
          <Fact label="Signed at" value={`${formatLocalDateTime(record.signedAt)} (${new Date(record.signedAt).toISOString()})`} />
          <Fact label="Borrower's time zone" value={record.timeZone ?? "Not given"} />
          <Fact label="IP address" value={record.ipAddress ?? "Not recorded"} />
          <Fact label="Device" value={record.userAgent ?? "Not recorded"} />
          <Fact label="Agreed to" value={`All ${record.acceptedStatements.length} statements ticked`} />
          <Fact label="Consent ID" value={record.consentId} mono />
          <Fact label="Record fingerprint" value={record.recordSha256} mono />
          <Fact label="Checks" value={<CheckList checks={record.checks} />} />
        </dl>
      </details>
    </li>
  );
}

function failedParts(checks: ConsentChecks) {
  const failed = (Object.keys(checks) as (keyof ConsentChecks)[]).filter((key) => checks[key] === false);
  return failed.map((key) => CHECK_LABELS[key].toLowerCase()).join(", ");
}

function StatusChip({ status }: { status: Status }) {
  if (status === "verified") {
    return (
      <span className="chip chip-done shrink-0" title="The form, signature, details, PDF and seal all match what was signed">
        <TickIcon />
        Verified
      </span>
    );
  }
  if (status === "changed") return <span className="chip chip-failed shrink-0">Changed after signing</span>;
  return (
    <span className="chip chip-muted shrink-0" title="The stored PDF could not be read just now">
      PDF not checked
    </span>
  );
}

function CheckList({ checks }: { checks: ConsentChecks }) {
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1">
      {(Object.keys(CHECK_LABELS) as (keyof ConsentChecks)[]).map((key) => {
        const value = checks[key];
        const word = value === true ? "matches" : value === false ? "changed" : "not checked";
        return (
          <span key={key} className={value === false ? "text-[#b3261e]" : undefined}>
            {CHECK_LABELS[key]} {word}
          </span>
        );
      })}
    </span>
  );
}

function Fact({ label, value, mono = false }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <>
      <dt>{label}</dt>
      <dd className={mono ? "font-mono text-[12px] break-all" : "break-words"}>{value}</dd>
    </>
  );
}

function TickIcon() {
  return (
    <svg viewBox="0 0 16 16" width="11" height="11" fill="none" aria-hidden="true">
      <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
