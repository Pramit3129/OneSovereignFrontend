"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { approveIntake, errorMessage, getIntake, rejectIntake } from "@/lib/api";
import {
  CASE_STATUS_LABELS,
  DECISION_LABELS,
  OUTCOME_LABELS,
  formatCad,
  formatUtcDate,
  formatUtcDateLong,
  formatYesNo,
  readableLabel,
} from "@/lib/format";
import type { Intake } from "@/lib/types";

import { decisionChipClass } from "./request-list";
import { useToast } from "./toast-provider";

type Fact = { label: string; value: string };
type Group = { title: string; facts: Fact[]; extra?: React.ReactNode };

function text(value: string | null): string {
  return value ? value : "—";
}

function allEmpty(facts: Fact[]): boolean {
  for (const fact of facts) {
    if (fact.value !== "—") return false;
  }
  return true;
}

// Each group of facts shown as a card. A group is hidden when every one of its facts is empty.
function buildGroups(intake: Intake): Group[] {
  const mortgages = intake.mortgages ?? [];
  const otherProperties = intake.otherProperties ?? [];

  const groups: Group[] = [
    {
      title: "Situation",
      facts: [
        { label: "Situation", value: text(intake.situation) },
        { label: "Transaction", value: readableLabel(intake.transactionType) },
      ],
    },
    {
      title: "Property",
      facts: [
        { label: "Type", value: readableLabel(intake.propertyType) },
        { label: "City", value: text(intake.propertyCity) },
        { label: "Province", value: text(intake.propertyProvince) },
        { label: "Value", value: formatCad(intake.propertyValue) },
        { label: "Valued by", value: readableLabel(intake.valuationSource) },
      ],
    },
    {
      title: "Purchase",
      facts: [
        { label: "Down payment", value: formatCad(intake.downPayment) },
        { label: "Purchase contract", value: formatYesNo(intake.hasPurchaseContract) },
        { label: "Subject removal", value: intake.subjectRemovalDate ? formatUtcDate(intake.subjectRemovalDate) : "—" },
        { label: "Looking for", value: text(intake.lookingDuration) },
      ],
    },
    {
      title: "Refinance",
      facts: [
        { label: "Reason", value: text(intake.refinanceReason) },
        { label: "Payments up to date", value: formatYesNo(intake.paymentsUpToDate) },
        { label: "Spoke to bank or broker", value: formatYesNo(intake.spokeToBankOrBroker) },
        { label: "Bank feedback", value: text(intake.bankFeedback) },
      ],
      extra: <MortgageList mortgages={mortgages} />,
    },
    {
      title: "Funds",
      facts: [
        { label: "Can add funds", value: formatYesNo(intake.canAddFunds) },
        { label: "Amount", value: formatCad(intake.additionalFunds) },
        { label: "Source", value: text(intake.additionalFundsSource) },
        { label: "Other properties", value: formatYesNo(intake.hasOtherProperties) },
      ],
      extra: <OtherPropertyList properties={otherProperties} />,
    },
    {
      title: "Contact",
      facts: [
        { label: "Full name", value: text(intake.fullName) },
        { label: "Phone", value: text(intake.phone) },
        { label: "Email", value: text(intake.email) },
        { label: "Heard about us", value: text(intake.referralSource) },
      ],
    },
    { title: "Notes", facts: [{ label: "Notes", value: text(intake.notes) }] },
  ];

  const shown: Group[] = [];
  for (const group of groups) {
    const hasExtra = group.title === "Refinance" ? mortgages.length > 0 : group.title === "Funds" ? otherProperties.length > 0 : false;
    if (allEmpty(group.facts) && !hasExtra) continue;
    shown.push(group);
  }
  return shown;
}

export function RequestDetail() {
  const params = useParams<{ caseId: string }>();
  const caseId = params.caseId;
  const toast = useToast();

  const [intake, setIntake] = useState<Intake | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Which button is waiting for its confirm click.
  const [confirming, setConfirming] = useState<"approve" | "reject" | null>(null);
  const [saving, setSaving] = useState(false);
  const [applied, setApplied] = useState<string[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    getIntake(caseId)
      .then((row) => {
        if (!cancelled) setIntake(row);
      })
      .catch((error) => {
        if (!cancelled) setLoadError(errorMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, [caseId]);

  async function handleApprove() {
    if (saving) return;
    setSaving(true);
    try {
      const result = await approveIntake(caseId);
      setIntake(result.intake);
      setApplied(result.applied);
      toast.showSuccess("Approved. Added " + result.applied.length + " values to the case.");
    } catch (error) {
      toast.showError(errorMessage(error));
    }
    setConfirming(null);
    setSaving(false);
  }

  async function handleReject() {
    if (saving) return;
    setSaving(true);
    try {
      const result = await rejectIntake(caseId);
      setIntake(result);
      toast.showSuccess("Request rejected.");
    } catch (error) {
      toast.showError(errorMessage(error));
    }
    setConfirming(null);
    setSaving(false);
  }

  if (loadError) {
    return (
      <div className="flex flex-col gap-5">
        <Link href="/requests" className="link w-fit text-sm text-[var(--color-muted)]">
          ← All requests
        </Link>
        <p className="card flex items-center gap-3 px-4 py-3 text-sm text-[#b3261e]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#b3261e]" aria-hidden="true" />
          {loadError}
        </p>
      </div>
    );
  }
  if (!intake) return <div className="skeleton h-96 w-full" aria-label="Loading request" />;

  const borrower = intake.borrower;
  const borrowerName = [borrower.firstName, borrower.lastName].filter(Boolean).join(" ") || borrower.username;
  const groups = buildGroups(intake);

  return (
    <div className="flex flex-col gap-8">
      <Link href="/requests" className="link w-fit text-sm text-[var(--color-muted)]">
        ← All requests
      </Link>

      <header>
        <div className="flex flex-wrap gap-1.5">
          <span className={decisionChipClass(intake.decision)}>{DECISION_LABELS[intake.decision]}</span>
          <span className="chip">{CASE_STATUS_LABELS[intake.case.status]}</span>
        </div>
        <h1 className="case-title mt-4 break-words">{borrowerName}</h1>
        <p className="mt-2 text-sm break-words text-[var(--color-muted)]">
          {borrower.username} · {borrower.email || "—"} · {borrower.phone || "—"}
        </p>
        <p className="mt-1 text-[var(--color-ink-2)]">{intake.case.caseName}</p>
      </header>

      <section className="card p-5">
        <p className="eyebrow">Chatbot suggestion</p>
        <p className="mt-2 text-lg font-medium">{intake.outcome ? OUTCOME_LABELS[intake.outcome] : "No suggestion yet"}</p>
        {intake.outcomeReason && <p className="mt-1 text-sm text-[var(--color-ink-2)]">{intake.outcomeReason}</p>}
        <p className="mt-3 text-[13px] text-[var(--color-faint)]">This is only a suggestion. You decide.</p>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {groups.map((group) => (
          <section key={group.title} className="card p-5">
            <h2 className="text-[15px] font-medium">{group.title}</h2>
            <dl className="mt-3 flex flex-col gap-2 text-sm">
              {group.facts.map((fact) => (
                <div key={fact.label} className="flex justify-between gap-4">
                  <dt className="text-[var(--color-muted)]">{fact.label}</dt>
                  <dd className="text-right">{fact.value}</dd>
                </div>
              ))}
            </dl>
            {group.extra}
          </section>
        ))}
      </div>

      {intake.decision === "PENDING" ? (
        <DecisionButtons
          confirming={confirming}
          saving={saving}
          onAsk={setConfirming}
          onApprove={handleApprove}
          onReject={handleReject}
        />
      ) : (
        <section className="card flex flex-col gap-3 p-5">
          <p className="text-sm">
            <span className="font-medium">{DECISION_LABELS[intake.decision]}</span> · Decided{" "}
            {formatUtcDateLong(intake.decidedAt)}.
          </p>
          {applied !== null && (
            <div>
              <p className="text-sm font-medium">Added to the case</p>
              {applied.length > 0 ? (
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {applied.map((name) => (
                    <li key={name} className="chip">
                      {name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-sm text-[var(--color-muted)]">No empty case fields needed a value.</p>
              )}
            </div>
          )}
          <Link href={"/cases/" + intake.caseId} className="btn btn-secondary w-fit">
            Open case
          </Link>
        </section>
      )}
    </div>
  );
}

function DecisionButtons({
  confirming,
  saving,
  onAsk,
  onApprove,
  onReject,
}: {
  confirming: "approve" | "reject" | null;
  saving: boolean;
  onAsk: (value: "approve" | "reject" | null) => void;
  onApprove: () => void;
  onReject: () => void;
}) {
  if (confirming === "approve") {
    return (
      <section className="card flex flex-col gap-3 p-5">
        <p className="text-sm">Approve this request? Its values are copied into the case where they are still empty.</p>
        <div className="flex gap-2">
          <button type="button" disabled={saving} onClick={onApprove} className="btn btn-primary">
            {saving ? "Approving…" : "Yes, approve"}
          </button>
          <button type="button" disabled={saving} onClick={() => onAsk(null)} className="btn btn-secondary">
            Cancel
          </button>
        </div>
      </section>
    );
  }

  if (confirming === "reject") {
    return (
      <section className="card flex flex-col gap-3 p-5">
        <p className="text-sm">Reject this request? This cannot be undone.</p>
        <div className="flex gap-2">
          <button type="button" disabled={saving} onClick={onReject} className="btn btn-danger">
            {saving ? "Rejecting…" : "Yes, reject"}
          </button>
          <button type="button" disabled={saving} onClick={() => onAsk(null)} className="btn btn-secondary">
            Cancel
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="flex gap-2">
      <button type="button" onClick={() => onAsk("approve")} className="btn btn-primary">
        Approve
      </button>
      <button type="button" onClick={() => onAsk("reject")} className="btn btn-secondary">
        Reject
      </button>
    </div>
  );
}

function MortgageList({ mortgages }: { mortgages: NonNullable<Intake["mortgages"]> }) {
  if (mortgages.length === 0) return null;
  return (
    <ul className="mt-4 flex flex-col gap-2 border-t border-[var(--color-frame)] pt-3 text-sm">
      {mortgages.map((mortgage, index) => (
        <li key={index} className="flex flex-col">
          <span className="font-medium">
            Mortgage {mortgage.position ?? index + 1}: {text(mortgage.lender)}
          </span>
          <span className="text-[var(--color-muted)]">
            {formatCad(mortgage.balance)} · {mortgage.interestRate === null ? "—" : mortgage.interestRate + "%"}
          </span>
        </li>
      ))}
    </ul>
  );
}

function OtherPropertyList({ properties }: { properties: NonNullable<Intake["otherProperties"]> }) {
  if (properties.length === 0) return null;
  return (
    <ul className="mt-4 flex flex-col gap-2 border-t border-[var(--color-frame)] pt-3 text-sm">
      {properties.map((property, index) => {
        const balances = property.mortgageBalances ?? [];
        return (
          <li key={index} className="flex flex-col">
            <span className="font-medium">{text(property.address)}</span>
            <span className="text-[var(--color-muted)]">
              {formatCad(property.value)} · Mortgages{" "}
              {balances.length > 0 ? balances.map((balance) => formatCad(balance)).join(" · ") : "—"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
