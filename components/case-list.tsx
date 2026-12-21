"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { createCase, errorMessage, listCases } from "@/lib/api";
import {
  CASE_STATUS_LABELS,
  DEAL_TYPE_LABELS,
  PURCHASE_TYPE_LABELS,
  TRANSACTION_TYPE_LABELS,
  dealLabels,
  formatUtcDate,
} from "@/lib/format";
import type { Case, DealType, PurchaseType, TransactionType } from "@/lib/types";
import closingDoodle from "@/public/illustrations/doodles/closing.svg";
import emptyDoodle from "@/public/illustrations/doodles/empty-cases.svg";
import newCaseDoodle from "@/public/illustrations/doodles/new-case.svg";

import { ART, DOC_KINDS, DocArt, Doodle } from "./landing-art";
import { LandingDocuments } from "./landing-documents";
import { LandingHero } from "./landing-hero";
import { LandingHow } from "./landing-how";
import { Arrow, Reveal, RollingNumber, scrollToSection } from "./motion";
import { useToast } from "./toast-provider";

// Colour only marks people and cases in small dots; it repeats in this order.
const ACCENTS = [ART.blue, ART.coral, ART.green, ART.yellow, ART.purple, ART.orange];
const MAX_APPLICANTS = 20;

const DEAL_TYPES = Object.keys(DEAL_TYPE_LABELS) as DealType[];
const TRANSACTION_TYPES = Object.keys(TRANSACTION_TYPE_LABELS) as TransactionType[];
const PURCHASE_TYPES = Object.keys(PURCHASE_TYPE_LABELS) as PurchaseType[];

export function CaseList() {
  const router = useRouter();
  const toast = useToast();

  const [cases, setCases] = useState<Case[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [caseName, setCaseName] = useState("");
  const [applicants, setApplicants] = useState(1);
  // No default deal type: the broker has to choose land or house.
  const [dealType, setDealType] = useState<DealType | "">("");
  const [transactionType, setTransactionType] = useState<TransactionType>("PURCHASE");
  const [purchaseType, setPurchaseType] = useState<PurchaseType>("INDIVIDUAL");
  const [creating, setCreating] = useState(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const dealTypeInput = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    listCases()
      .then(setCases)
      .catch((error) => setLoadError(errorMessage(error)));
  }, []);

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creating) return;

    const name = caseName.trim();
    if (name.length === 0) {
      toast.showError("Enter a case name.");
      nameInput.current?.focus();
      return;
    }
    if (dealType === "") {
      toast.showError("Choose the deal type: land or house.");
      dealTypeInput.current?.focus();
      return;
    }

    setCreating(true);
    try {
      const created = await createCase({ caseName: name, noOfApplicant: applicants, dealType, transactionType, purchaseType });
      toast.showSuccess("Case created.");
      router.push("/cases/" + created.caseId);
    } catch (error) {
      toast.showError(errorMessage(error));
      setCreating(false);
    }
  }

  function startNewCase() {
    scrollToSection("new-case");
    nameInput.current?.focus({ preventScroll: true });
  }

  function stepApplicants(change: number) {
    setApplicants((value) => Math.min(MAX_APPLICANTS, Math.max(1, value + change)));
  }

  function onSpinKey(event: React.KeyboardEvent) {
    const keys: Record<string, () => void> = {
      ArrowUp: () => stepApplicants(1),
      ArrowRight: () => stepApplicants(1),
      ArrowDown: () => stepApplicants(-1),
      ArrowLeft: () => stepApplicants(-1),
      Home: () => setApplicants(1),
      End: () => setApplicants(MAX_APPLICANTS),
    };
    const action = keys[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  }

  return (
    <div className="flex flex-col">
      <LandingHero onStart={startNewCase} onOpenCases={() => scrollToSection("cases")} />
      <LandingDocuments />
      <LandingHow />

      {/* ---------- New case ---------- */}
      <section id="new-case" className="mt-36 scroll-mt-24 sm:mt-44">
        <Reveal>
          <div className="stage grid gap-12 p-6 sm:p-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10 lg:p-16">
            <div>
              <p className="eyebrow">New case</p>
              <h2 className="section-title mt-3">Start a new case</h2>
              <p className="lede mt-4 max-w-md">Name it, set the applicants and the deal. You&apos;ll upload its documents step by step next.</p>

              <form onSubmit={handleCreate} className="mt-10 flex max-w-md flex-col gap-6">
                <label className="flex flex-col gap-2 text-sm font-medium">
                  Case name
                  <input
                    ref={nameInput}
                    value={caseName}
                    onChange={(event) => setCaseName(event.target.value)}
                    placeholder="e.g. Moreno purchase"
                    maxLength={120}
                    autoComplete="off"
                    className="input input-lg"
                  />
                </label>

                <div className="flex flex-col gap-2 text-sm font-medium">
                  <span id="applicants-label">Number of applicants</span>
                  <div className="flex items-center gap-4">
                    <div className="flex h-11 items-center overflow-hidden rounded-[10px] border border-[var(--color-line)] bg-white">
                      <StepButton label="One applicant fewer" disabled={applicants <= 1} onClick={() => stepApplicants(-1)}>
                        <path d="M3.5 8h9" />
                      </StepButton>
                      <span
                        role="spinbutton"
                        tabIndex={0}
                        aria-labelledby="applicants-label"
                        aria-valuenow={applicants}
                        aria-valuemin={1}
                        aria-valuemax={MAX_APPLICANTS}
                        onKeyDown={onSpinKey}
                        className="flex h-full w-12 items-center justify-center border-x border-[var(--color-line)] text-base font-medium focus-visible:outline-offset-[-2px]"
                      >
                        <RollingNumber value={applicants} />
                      </span>
                      <StepButton label="One applicant more" disabled={applicants >= MAX_APPLICANTS} onClick={() => stepApplicants(1)}>
                        <path d="M3.5 8h9M8 3.5v9" />
                      </StepButton>
                    </div>
                    <span className="text-sm font-normal text-[var(--color-muted)]">
                      {applicants === 1 ? "One applicant" : applicants + " applicants"}
                    </span>
                  </div>
                  <span className="text-[13px] font-normal text-[var(--color-faint)]">
                    Real applicants only. A spouse who is only named on the form doesn&apos;t count.
                  </span>
                </div>

                <label className="flex flex-col gap-2 text-sm font-medium">
                  Deal type
                  <select
                    ref={dealTypeInput}
                    value={dealType}
                    onChange={(event) => setDealType(event.target.value as DealType)}
                    data-empty={dealType === ""}
                    className="input input-lg select"
                  >
                    <option value="" disabled>
                      Choose land or house
                    </option>
                    {DEAL_TYPES.map((value) => (
                      <option key={value} value={value}>
                        {DEAL_TYPE_LABELS[value]}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid gap-6 sm:grid-cols-2 sm:gap-4">
                  <label className="flex flex-col gap-2 text-sm font-medium">
                    Transaction
                    <select
                      value={transactionType}
                      onChange={(event) => setTransactionType(event.target.value as TransactionType)}
                      className="input input-lg select"
                    >
                      {TRANSACTION_TYPES.map((value) => (
                        <option key={value} value={value}>
                          {TRANSACTION_TYPE_LABELS[value]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-2 text-sm font-medium">
                    Purchase type
                    <select
                      value={purchaseType}
                      onChange={(event) => setPurchaseType(event.target.value as PurchaseType)}
                      className="input input-lg select"
                    >
                      {PURCHASE_TYPES.map((value) => (
                        <option key={value} value={value}>
                          {PURCHASE_TYPE_LABELS[value]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {(transactionType === "REFINANCE" || purchaseType === "ASSIGNMENT") && (
                  <ul className="rise-in -mt-2 flex flex-col gap-1 text-[13px] text-[var(--color-muted)]">
                    {transactionType === "REFINANCE" && <li>A refinance has no purchase contract, so that upload is skipped.</li>}
                    {purchaseType === "ASSIGNMENT" && (
                      <li>The application forms need to show who is the assignor and who is the assignee.</li>
                    )}
                  </ul>
                )}

                <button type="submit" disabled={creating} className="btn btn-primary btn-lg group mt-2 w-full">
                  {creating ? (
                    <>
                      <Spinner /> Creating…
                    </>
                  ) : (
                    <>
                      Create case <Arrow />
                    </>
                  )}
                </button>
              </form>
            </div>

            <CasePreview
              name={caseName.trim()}
              applicants={applicants}
              deal={dealType === "" ? [] : dealLabels({ dealType, transactionType, purchaseType })}
              refinance={transactionType === "REFINANCE"}
            />
          </div>
        </Reveal>
      </section>

      {/* ---------- Cases ---------- */}
      <section id="cases" className="mt-36 scroll-mt-24 sm:mt-44">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Cases</p>
              <h2 className="section-title mt-3">Your cases</h2>
              <p className="lede mt-4">Open a case to keep uploading or view its summary.</p>
            </div>
            {cases !== null && cases.length > 0 && (
              <p className="text-sm text-[var(--color-muted)] tabular-nums">
                {cases.length} case{cases.length === 1 ? "" : "s"}
              </p>
            )}
          </div>
        </Reveal>

        <div className="mt-12">
          {loadError && (
            <p className="card flex items-center gap-3 px-4 py-3 text-sm text-[#b3261e]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#b3261e]" aria-hidden="true" />
              {loadError}
            </p>
          )}

          {!loadError && cases === null && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading cases">
              {[0, 1, 2].map((index) => (
                <div key={index} className="flex flex-col gap-4 rounded-[14px] border border-[var(--color-frame)] p-5">
                  <div className="skeleton h-10 w-10" />
                  <div className="skeleton mt-4 h-4 w-2/3" />
                  <div className="skeleton h-3 w-1/2" />
                </div>
              ))}
            </div>
          )}

          {cases !== null && cases.length === 0 && (
            <Reveal>
              <div className="stage flex flex-col items-center px-6 py-14 text-center">
                <div className="doodle-hover w-[180px] sm:w-[200px]">
                  <div className="doodle-in">
                    <Doodle src={emptyDoodle} />
                  </div>
                </div>
                <p className="mt-6 text-lg font-medium">No cases yet</p>
                <p className="mt-1 text-[var(--color-muted)]">Create the first one and it will show up here.</p>
                <button type="button" onClick={startNewCase} className="btn btn-primary group mt-6">
                  Create your first case <Arrow />
                </button>
              </div>
            </Reveal>
          )}

          {cases !== null && cases.length > 0 && (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {cases.map((row, index) => (
                <li key={row.caseId}>
                  <Reveal index={index % 3} className="h-full">
                    <CaseCard row={row} accent={ACCENTS[index % ACCENTS.length]} />
                  </Reveal>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* ---------- Closing ---------- */}
      <section className="mt-40 sm:mt-52">
        <Reveal className="flex flex-col items-center text-center">
          <div className="doodle-hover w-[200px] sm:w-[240px]">
            <div className="doodle-in">
              <Doodle src={closingDoodle} />
            </div>
          </div>
          <h2 className="section-title mt-8 max-w-[15ch]">Your next case, already read.</h2>
          <p className="lede mt-4 max-w-md">Start one now. Its summary is six uploads away.</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={startNewCase} className="btn btn-primary btn-lg group">
              Start a new case <Arrow />
            </button>
            <button type="button" onClick={() => scrollToSection("cases")} className="btn btn-secondary btn-lg">
              Open cases
            </button>
          </div>
        </Reveal>
      </section>

      <footer className="mt-32 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--color-line)] pt-8 text-sm text-[var(--color-muted)]">
        <div className="flex items-center gap-2.5">
          <span className="flex h-6 w-6 items-center justify-center rounded-[7px] bg-black text-[11px] font-semibold text-white">O</span>
          <span className="font-medium text-[var(--color-ink)]">OneSovereign</span>
          <span className="hidden sm:inline">Mortgage document extraction</span>
        </div>
        <nav aria-label="Footer" className="-mr-2.5 flex gap-0.5">
          <a href="#how" className="nav-link">
            How it works
          </a>
          <a href="#documents" className="nav-link">
            Documents
          </a>
          <a href="#cases" className="nav-link">
            Cases
          </a>
        </nav>
      </footer>
    </div>
  );
}

// A live preview of the case being created: the name and applicants update as you type.
function CasePreview({
  name,
  applicants,
  deal,
  refinance,
}: {
  name: string;
  applicants: number;
  deal: string[];
  refinance: boolean;
}) {
  const initial = name.charAt(0).toUpperCase();
  const shownAvatars = Math.min(applicants, 8);
  // A refinance has no purchase contract to upload.
  const uploads = DOC_KINDS.filter((doc) => !(refinance && doc.kind === "cps"));

  return (
    <div aria-hidden="true" className="relative hidden min-h-[400px] sm:block">
      <div className="pointer-events-none absolute right-[-6%] bottom-[-10%] w-[66%] max-w-[320px] lg:bottom-[-24%]">
        <div className="doodle-in" style={{ "--delay": "300ms" } as React.CSSProperties}>
          <Doodle src={newCaseDoodle} />
        </div>
      </div>

      <div className="ui-font relative z-10 w-full max-w-[330px] -rotate-[1.5deg] rounded-[14px] border border-[var(--color-frame)] bg-white p-5 shadow-[var(--shadow-float)] transition-transform duration-500 ease-[var(--ease-spring)] hover:rotate-0 lg:mt-4 lg:ml-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-[var(--color-warm)] text-[16px] font-semibold">
            {initial ? (
              <span key={initial} className="pop-in">
                {initial}
              </span>
            ) : (
              <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
                <path d="M4 1.8h5.5L12.5 5v9.2H4z" stroke="#9b9a97" strokeWidth="1.3" strokeLinejoin="round" />
              </svg>
            )}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] text-[#9b9a97]">Preview</p>
            <p className={"truncate text-[15px] font-semibold " + (name ? "" : "text-[#b4b3b0]")}>{name || "Untitled case"}</p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 text-[12px]">
          <span className="text-[#9b9a97]">Deal</span>
          {deal.length > 0 ? (
            <span key={deal.join()} className="pop-in truncate font-medium">
              {deal.join(" · ")}
            </span>
          ) : (
            <span className="text-[#b4b3b0]">Not chosen</span>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between text-[12px]">
          <span className="text-[#9b9a97]">Applicants</span>
          <RollingNumber value={applicants} className="font-medium" />
        </div>
        <div className="mt-2 flex min-h-7 flex-wrap gap-1.5">
          {Array.from({ length: shownAvatars }, (_, index) => (
            <span
              key={index}
              className="pop-in flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-semibold text-white"
              style={{ background: ACCENTS[index % ACCENTS.length] }}
            >
              A{index + 1}
            </span>
          ))}
          {applicants > shownAvatars && (
            <span className="flex h-7 items-center rounded-full bg-[var(--color-warm)] px-2 text-[11px] font-medium text-[#5f5e59]">
              +{applicants - shownAvatars}
            </span>
          )}
        </div>

        <div className="mt-5 border-t border-[var(--color-frame)] pt-4">
          <p className="text-[12px] text-[#9b9a97]">Next, upload</p>
          <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2.5">
            {uploads.map((doc) => (
              <li key={doc.kind} className="flex items-center gap-2 text-[12px] text-[#5f5e59]">
                <DocArt kind={doc.kind} size={18} weight={2.6} />
                <span className="truncate">{doc.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function CaseCard({ row, accent }: { row: Case; accent: string }) {
  const people = Math.min(row.noOfApplicant, 4);
  const deal = dealLabels(row);
  return (
    <Link
      href={"/cases/" + row.caseId}
      className="case-card group relative flex h-full flex-col rounded-[14px] border border-[var(--color-frame)] bg-white p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="relative flex h-10 w-10 items-center justify-center rounded-[10px] bg-[var(--color-warm)] text-[15px] font-semibold transition-transform duration-500 ease-[var(--ease-spring)] group-hover:-rotate-6">
          {row.caseName.trim().charAt(0).toUpperCase() || "C"}
          <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white" style={{ background: accent }} />
        </span>
        <span className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--color-faint)] transition-[background-color,color] duration-200 group-hover:bg-black group-hover:text-white">
          <svg
            viewBox="0 0 16 16"
            width="12"
            height="12"
            fill="none"
            aria-hidden="true"
            className="transition-transform duration-300 ease-[var(--ease-spring)] group-hover:translate-x-px group-hover:-translate-y-px"
          >
            <path d="M5 11 11 5M6 5h5v5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </div>
      <div className="mt-6 flex flex-wrap gap-1.5">
        <span className={"chip " + (row.status === "NEW" ? "chip-ink" : row.status === "PROCESSING" ? "chip-done" : "chip-muted")}>
          {CASE_STATUS_LABELS[row.status]}
        </span>
        {row.borrowerId && <span className="chip">From chatbot</span>}
      </div>
      <p className="mt-3 truncate text-[17px] font-medium tracking-[-0.01em]">{row.caseName}</p>
      {deal.length > 0 && <p className="mt-1 truncate text-sm text-[var(--color-ink-2)]">{deal.join(" · ")}</p>}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--color-muted)]">
        <span className="flex -space-x-1" aria-hidden="true">
          {Array.from({ length: people }, (_, index) => (
            <span key={index} className="h-3.5 w-3.5 rounded-full ring-2 ring-white" style={{ background: ACCENTS[index % ACCENTS.length] }} />
          ))}
        </span>
        <span>
          {row.noOfApplicant} applicant{row.noOfApplicant === 1 ? "" : "s"}
        </span>
        <span className="text-[var(--color-faint)]" aria-hidden="true">
          ·
        </span>
        <span>{row.completionDate ? "Completes " + formatUtcDate(row.completionDate) : "No completion date yet"}</span>
      </div>
    </Link>
  );
}

function StepButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-full w-11 items-center justify-center text-[var(--color-ink)] transition-[background-color,opacity] duration-150 hover:bg-black/[0.04] active:bg-black/[0.08] disabled:opacity-30 disabled:hover:bg-transparent"
    >
      <svg
        viewBox="0 0 16 16"
        width="14"
        height="14"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        aria-hidden="true"
        className="transition-transform duration-100 [button:active:not(:disabled)_&]:scale-75"
      >
        {children}
      </svg>
    </button>
  );
}

function Spinner() {
  return <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden="true" />;
}
