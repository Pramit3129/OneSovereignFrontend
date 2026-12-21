"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { errorMessage, listIntakes } from "@/lib/api";
import { DECISION_LABELS, OUTCOME_SHORT_LABELS, formatCad, formatUtcDate, readableLabel } from "@/lib/format";
import type { Intake, IntakeDecision } from "@/lib/types";
import emptyDoodle from "@/public/illustrations/doodles/empty-cases.svg";

import { Doodle } from "./landing-art";
import { Reveal } from "./motion";

type Tab = IntakeDecision | "ALL";

const TABS: { value: Tab; label: string }[] = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "ALL", label: "All" },
];

export function decisionChipClass(decision: IntakeDecision): string {
  if (decision === "APPROVED") return "chip chip-done";
  if (decision === "REJECTED") return "chip chip-muted";
  return "chip chip-ink";
}

export function RequestList() {
  const [tab, setTab] = useState<Tab>("PENDING");
  const [intakes, setIntakes] = useState<Intake[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listIntakes(tab === "ALL" ? undefined : tab)
      .then((list) => {
        if (cancelled) return;
        setIntakes(list);
        setLoadError(null);
      })
      .catch((error) => {
        if (!cancelled) setLoadError(errorMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, [tab]);

  function chooseTab(next: Tab) {
    if (next === tab) return;
    setIntakes(null);
    setLoadError(null);
    setTab(next);
  }

  return (
    <div>
      <Reveal>
        <p className="eyebrow">Requests</p>
        <h1 className="section-title mt-3">Borrower requests</h1>
        <p className="lede mt-4">What the chatbot collected from borrowers. Review each one, then approve or reject it.</p>
      </Reveal>

      <div role="tablist" aria-label="Request status" className="mt-10 flex flex-wrap gap-1.5">
        {TABS.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={tab === item.value}
            onClick={() => chooseTab(item.value)}
            className={"btn btn-sm " + (tab === item.value ? "btn-primary" : "btn-secondary")}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-8">
        {loadError && (
          <p className="card flex items-center gap-3 px-4 py-3 text-sm text-[#b3261e]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#b3261e]" aria-hidden="true" />
            {loadError}
          </p>
        )}

        {!loadError && intakes === null && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading requests">
            {[0, 1, 2].map((index) => (
              <div key={index} className="flex flex-col gap-4 rounded-[14px] border border-[var(--color-frame)] p-5">
                <div className="skeleton h-4 w-2/3" />
                <div className="skeleton h-3 w-1/2" />
              </div>
            ))}
          </div>
        )}

        {!loadError && intakes !== null && intakes.length === 0 && (
          <div className="stage flex flex-col items-center px-6 py-14 text-center">
            <div className="doodle-hover w-[180px] sm:w-[200px]">
              <div className="doodle-in">
                <Doodle src={emptyDoodle} />
              </div>
            </div>
            <p className="mt-6 text-lg font-medium">No requests here</p>
            <p className="mt-1 text-[var(--color-muted)]">Requests from the borrower chatbot will show up here.</p>
          </div>
        )}

        {!loadError && intakes !== null && intakes.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {intakes.map((row, index) => (
              <li key={row.caseId}>
                <Reveal index={index % 3} className="h-full">
                  <RequestCard row={row} />
                </Reveal>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function RequestCard({ row }: { row: Intake }) {
  const borrowerName =
    [row.borrower.firstName, row.borrower.lastName].filter(Boolean).join(" ") || row.fullName || row.borrower.username;
  const place = [row.propertyCity, row.propertyProvince].filter(Boolean).join(", ");
  const deal = [row.transactionType ? readableLabel(row.transactionType) : "", place].filter(Boolean).join(" · ");

  return (
    <Link
      href={"/requests/" + row.caseId}
      className="case-card group relative flex h-full flex-col rounded-[14px] border border-[var(--color-frame)] bg-white p-5"
    >
      <div className="flex flex-wrap gap-1.5">
        <span className={decisionChipClass(row.decision)}>{DECISION_LABELS[row.decision]}</span>
        {row.outcome ? (
          <span className="chip">{OUTCOME_SHORT_LABELS[row.outcome]}</span>
        ) : (
          <span className="chip chip-muted">No suggestion</span>
        )}
      </div>
      <p className="mt-6 truncate text-[17px] font-medium tracking-[-0.01em]">{borrowerName}</p>
      <p className="mt-1 truncate text-sm text-[var(--color-ink-2)]">{row.case.caseName}</p>
      {deal && <p className="mt-1 truncate text-sm text-[var(--color-muted)]">{deal}</p>}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-2 text-sm text-[var(--color-muted)]">
        <span>{formatCad(row.propertyValue)}</span>
        <span className="text-[var(--color-faint)]" aria-hidden="true">
          ·
        </span>
        <span>Updated {formatUtcDate(row.updatedAt)}</span>
      </div>
    </Link>
  );
}
