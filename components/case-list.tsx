"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { createCase, errorMessage, listCases } from "@/lib/api";
import {
  CASE_STATUS_LABELS,
  DEAL_TYPE_LABELS,
  LOAN_TYPE_LABELS,
  PURCHASE_TYPE_LABELS,
  dealLabels,
  formatUtcDate,
  loanTypeFields,
} from "@/lib/format";
import type { Case, CaseStatus, DealType, PurchaseType, LoanType } from "@/lib/types";
import closingDoodle from "@/public/illustrations/doodles/closing.svg";
import emptyDoodle from "@/public/illustrations/doodles/empty-cases.svg";
import newCaseDoodle from "@/public/illustrations/doodles/new-case.svg";
import readerDoodle from "@/public/illustrations/doodles/hero-reader-side.svg";

import { EmptyState, ErrorNote, GlideList, PageHeader, Segmented } from "./dashboard-ui";
import { ART, DOC_KINDS, DocArt, Doodle } from "./landing-art";
import { Arrow, RollingNumber } from "./motion";
import { useToast } from "./toast-provider";

// Colour only marks people and cases in small dots; it repeats in this order.
export const ACCENTS = [ART.blue, ART.coral, ART.green, ART.yellow, ART.purple, ART.orange];
const MAX_APPLICANTS = 20;

const DEAL_TYPES = Object.keys(DEAL_TYPE_LABELS) as DealType[];
const LOAN_TYPES = Object.keys(LOAN_TYPE_LABELS) as LoanType[];
const PURCHASE_TYPES = Object.keys(PURCHASE_TYPE_LABELS) as PurchaseType[];

// The new case page: the form on the left, a live preview of the case on the right.
export function NewCaseForm() {
  const router = useRouter();
  const toast = useToast();

  const [caseName, setCaseName] = useState("");
  const [applicants, setApplicants] = useState(1);
  // No default deal type: the broker has to choose land or house.
  const [dealType, setDealType] = useState<DealType | "">("");
  const [loanType, setLoanType] = useState<LoanType>("PURCHASE");
  const [purchaseType, setPurchaseType] = useState<PurchaseType>("INDIVIDUAL");
  const [creating, setCreating] = useState(false);
  const { isConstruction, transactionType } = loanTypeFields(loanType);
  const nameInput = useRef<HTMLInputElement>(null);
  const dealTypeInput = useRef<HTMLSelectElement>(null);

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
      const created = await createCase({
        caseName: name,
        noOfApplicant: applicants,
        dealType,
        transactionType,
        purchaseType,
        isConstruction,
      });
      toast.showSuccess("Case created.");
      router.push("/cases/" + created.caseId);
    } catch (error) {
      toast.showError(errorMessage(error));
      setCreating(false);
    }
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
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow={
          <Link href="/cases" className="link">
            Cases
          </Link>
        }
        title="Start a new case"
        description="Name it, set the applicants and the deal. You'll upload its documents step by step next."
        actions={
          <Link href="/cases" className="btn btn-secondary">
            Cancel
          </Link>
        }
      />

      <div className="rise-in grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        <section className="rounded-[16px] border border-[var(--color-frame)] bg-white p-6 sm:p-8">
          <h2 className="text-[15px] font-medium tracking-[-0.01em]">Case details</h2>
          <p className="mt-0.5 mb-7 text-[13px] text-[var(--color-muted)]">You can change the completion date later on the case page.</p>
          <form onSubmit={handleCreate} className="flex flex-col gap-6">
            <label className="flex flex-col gap-2 text-sm font-medium">
              Case name
              <input
                ref={nameInput}
                autoFocus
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
                Loan type
                <select
                  value={loanType}
                  onChange={(event) => setLoanType(event.target.value as LoanType)}
                  className="input input-lg select"
                >
                  {LOAN_TYPES.map((value) => (
                    <option key={value} value={value}>
                      {LOAN_TYPE_LABELS[value]}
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
        </section>

        <div className="stage hidden p-8 sm:block lg:p-10">
          <CasePreview
            name={caseName.trim()}
            applicants={applicants}
            deal={dealType === "" ? [] : dealLabels({ dealType, transactionType, purchaseType, isConstruction })}
            refinance={transactionType === "REFINANCE"}
          />
        </div>
      </div>
    </div>
  );
}

type StatusFilter = CaseStatus | "ALL";

// Every case, as a Notion-style table you can search and filter by status. The filters live in the
// URL (?status=PROCESSING, ?source=chatbot), so the overview can link straight to a filtered list
// and back/refresh keep it. Needs a Suspense boundary above it (useSearchParams).
export function CasesTable() {
  const router = useRouter();
  const params = useSearchParams();
  const [cases, setCases] = useState<Case[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const status = parseStatusFilter(params.get("status"));
  const fromChatbot = params.get("source") === "chatbot";

  function setFilters(next: { status?: StatusFilter; fromChatbot?: boolean }) {
    const nextStatus = next.status ?? status;
    const nextChatbot = next.fromChatbot ?? fromChatbot;
    const search = new URLSearchParams();
    if (nextStatus !== "ALL") search.set("status", nextStatus);
    if (nextChatbot) search.set("source", "chatbot");
    const qs = search.toString();
    router.replace("/cases" + (qs ? "?" + qs : ""), { scroll: false });
  }

  useEffect(() => {
    listCases()
      .then(setCases)
      .catch((error) => setLoadError(errorMessage(error)));
  }, []);

  // Counts follow the source filter, so each segment says what clicking it will show.
  const pool = (cases ?? []).filter((row) => !fromChatbot || row.borrowerId);
  const count = (value: StatusFilter) =>
    cases === null ? null : value === "ALL" ? pool.length : pool.filter((row) => row.status === value).length;
  const needle = query.trim().toLowerCase();
  const shown = pool.filter(
    (row) => (status === "ALL" || row.status === status) && (needle === "" || row.caseName.toLowerCase().includes(needle)),
  );

  const filtered = status !== "ALL" || fromChatbot || needle !== "";
  const reading = (cases ?? []).filter((row) => row.status === "PROCESSING").length;

  return (
    <div className="flex flex-col gap-10">
      <header className="rise-in flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
        <div className="min-w-0">
          <p className="eyebrow">Workspace</p>
          <h1 className="page-title mt-2">Cases</h1>
          <p className="mt-2.5 max-w-md text-[15px] leading-6 text-[var(--color-muted)]">
            Open a case to keep uploading its documents or to view its summary.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="/cases/new" className="btn btn-primary group">
              New case <Arrow />
            </Link>
            {cases !== null && cases.length > 0 && (
              <p className="text-[13px] text-[var(--color-muted)]">
                <span className="tabular-nums text-[var(--color-ink)]">{cases.length}</span> in total
                {reading > 0 && (
                  <>
                    <span className="mx-1.5 text-[var(--color-faint)]">·</span>
                    <span className="tabular-nums text-[var(--color-ink)]">{reading}</span> being read
                  </>
                )}
              </p>
            )}
          </div>
        </div>
        <div aria-hidden="true" className="doodle-hover -mb-2 hidden w-[230px] shrink-0 md:block lg:w-[260px]">
          <Doodle src={readerDoodle} preload />
        </div>
      </header>

      {loadError && <ErrorNote message={loadError} />}

      {!loadError && (
        <div className="rise-in">
          {/* The view bar: views on the left, refinements on the right, one hairline under both. */}
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 border-b border-[var(--color-frame)]">
            <Segmented
              variant="tabs"
              label="Case status"
              value={status}
              onChange={(value) => setFilters({ status: value })}
              options={STATUS_FILTERS.map((item) => ({ ...item, count: count(item.value) }))}
            />
            <div className="flex w-full items-center gap-2 pb-2 sm:w-auto">
              <button
                type="button"
                aria-pressed={fromChatbot}
                onClick={() => setFilters({ fromChatbot: !fromChatbot })}
                className={"filter-toggle " + (fromChatbot ? "is-on" : "")}
              >
                <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
                  <path d="M2.75 4.5a2 2 0 0 1 2-2h6.5a2 2 0 0 1 2 2v4.25a2 2 0 0 1-2 2H7l-2.75 2.5v-2.5h0a1.5 1.5 0 0 1-1.5-1.5Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                </svg>
                From the chatbot
                {fromChatbot && (
                  <svg viewBox="0 0 16 16" width="10" height="10" fill="none" aria-hidden="true">
                    <path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                )}
              </button>
              <label className="search-field relative min-w-0 flex-1 sm:w-56 sm:flex-none">
                <span className="sr-only">Search cases</span>
                <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--color-faint)]">
                  <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" />
                  <path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search cases"
                  className="search-input"
                />
              </label>
            </div>
          </div>

          {cases === null && <TableSkeleton />}

          {cases !== null && cases.length === 0 && (
            <div className="mt-6 rounded-[24px] bg-[var(--color-warm-2)]">
              <EmptyState
                art={emptyDoodle}
                title="No cases yet"
                description="Create the first one and it will show up here."
                action={
                  <Link href="/cases/new" className="btn btn-primary group">
                    Create your first case <Arrow />
                  </Link>
                }
              />
            </div>
          )}

          {cases !== null && cases.length > 0 && shown.length === 0 && (
            <div className="mt-6 rounded-[24px] bg-[var(--color-warm-2)]">
              <EmptyState
                compact
                art={closingDoodle}
                title="Nothing matches"
                description={needle ? "No case is called “" + query.trim() + "”." : "No case fits these filters yet."}
                action={
                  filtered && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
                        setFilters({ status: "ALL", fromChatbot: false });
                      }}
                      className="btn btn-secondary btn-sm"
                    >
                      Clear filters
                    </button>
                  )
                }
              />
            </div>
          )}

          {shown.length > 0 && (
            <>
              <CaseRows rows={shown} />
              <div className="db-foot flex items-center justify-between gap-4">
                <Link href="/cases/new" className="db-new group">
                  <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
                    <path d="M8 3.5v9M3.5 8h9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                  New case
                </Link>
                <p className="text-[12px] text-[var(--color-faint)]">
                  {filtered ? "Showing " : ""}
                  <span className="tabular-nums text-[var(--color-muted)]">{shown.length}</span>
                  {filtered ? " of " + (cases?.length ?? 0) : ""} {shown.length === 1 && !filtered ? "case" : "cases"}
                </p>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function parseStatusFilter(value: string | null): StatusFilter {
  return value === "NEW" || value === "PROCESSING" || value === "OLD" ? value : "ALL";
}

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "NEW", label: CASE_STATUS_LABELS.NEW },
  { value: "PROCESSING", label: CASE_STATUS_LABELS.PROCESSING },
  { value: "OLD", label: CASE_STATUS_LABELS.OLD },
];

const CASE_COLUMNS = "md:grid md:grid-cols-[minmax(0,2.2fr)_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.1fr)_6.5rem_1rem] md:items-center md:gap-4";

// The cases as table rows. `compact` drops the deal and applicant columns (the overview panel).
export function CaseRows({ rows, compact = false }: { rows: Case[]; compact?: boolean }) {
  return (
    <div role="table" aria-label="Cases">
      {!compact && (
        <div role="row" className={"db-head hidden px-3 " + CASE_COLUMNS}>
          <span role="columnheader"><ColumnIcon kind="title" />Case</span>
          <span role="columnheader"><ColumnIcon kind="tag" />Deal</span>
          <span role="columnheader"><ColumnIcon kind="people" />Applicants</span>
          <span role="columnheader"><ColumnIcon kind="date" />Completion</span>
          <span role="columnheader"><ColumnIcon kind="status" />Status</span>
          <span />
        </div>
      )}
      <GlideList variant={compact ? "inset" : "table"} className={compact ? "px-1.5 pb-1.5" : "db-body"}>
        <div role="rowgroup" className="stagger">
          {rows.map((row, index) => (
            <CaseRow key={row.caseId} row={row} index={index} compact={compact} />
          ))}
        </div>
      </GlideList>
    </div>
  );
}

function CaseRow({ row, index, compact }: { row: Case; index: number; compact: boolean }) {
  const accent = ACCENTS[index % ACCENTS.length];
  const people = Math.min(row.noOfApplicant, 4);
  const deal = dealLabels(row);
  const status = (
    <span className={"chip " + (row.status === "NEW" ? "chip-ink" : row.status === "PROCESSING" ? "chip-done" : "chip-muted")}>
      {CASE_STATUS_LABELS[row.status]}
    </span>
  );
  const name = (
    <span className="flex min-w-0 items-center gap-3">
      <span className="case-avatar relative flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[var(--color-warm)] text-[13px] font-semibold transition-transform duration-500 ease-[var(--ease-spring)] group-hover:-rotate-6">
        {row.caseName.trim().charAt(0).toUpperCase() || "C"}
        <span className="absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full ring-2 ring-white" style={{ background: accent }} />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[14px] font-medium">{row.caseName}</span>
        {(compact || row.borrowerId) && (
          <span className="block truncate text-[12px] text-[var(--color-muted)]">
            {[compact ? deal.join(" · ") : "", row.borrowerId ? "From chatbot" : ""].filter(Boolean).join(" · ")}
          </span>
        )}
      </span>
    </span>
  );
  const arrow = (
    <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true" className="row-arrow text-[var(--color-muted)]">
      <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );

  if (compact) {
    return (
      <Link role="row" href={"/cases/" + row.caseId} style={{ "--i": index } as React.CSSProperties} className="data-row group flex items-center gap-4 px-3.5 py-2.5">
        <span role="cell" className="min-w-0 flex-1">{name}</span>
        <span role="cell" className="hidden shrink-0 text-[13px] text-[var(--color-muted)] sm:block">
          {row.completionDate ? formatUtcDate(row.completionDate) : "No date"}
        </span>
        <span role="cell" className="shrink-0">{status}</span>
        {arrow}
      </Link>
    );
  }

  const pill = (
    <span className="status-pill" data-status={row.status}>
      <span aria-hidden="true" className="status-pill-dot" />
      {CASE_STATUS_LABELS[row.status]}
    </span>
  );

  return (
    <Link
      role="row"
      href={"/cases/" + row.caseId}
      style={{ "--i": index } as React.CSSProperties}
      className={"data-row group flex flex-col gap-2 px-3 py-3 " + CASE_COLUMNS}
    >
      <span role="cell" className="flex items-center justify-between gap-3">
        {name}
        <span className="md:hidden">{pill}</span>
      </span>
      <span role="cell" className="flex min-w-0 flex-wrap gap-1 pl-11 md:pl-0">
        {deal.length > 0 ? deal.map((label) => <span key={label} className="tag">{label}</span>) : <span className="text-[13px] text-[var(--color-faint)]">—</span>}
      </span>
      <span role="cell" className="hidden items-center gap-2 text-[13px] text-[var(--color-muted)] md:flex">
        <span className="flex -space-x-1" aria-hidden="true">
          {Array.from({ length: people }, (_, dot) => (
            <span key={dot} className="h-3.5 w-3.5 rounded-full ring-2 ring-white" style={{ background: ACCENTS[dot % ACCENTS.length] }} />
          ))}
        </span>
        <span className="tabular-nums">{row.noOfApplicant}</span>
      </span>
      <span role="cell" className="hidden text-[13px] text-[var(--color-ink-2)] tabular-nums md:block">
        {row.completionDate ? formatUtcDate(row.completionDate) : <span className="text-[var(--color-faint)]">No date</span>}
      </span>
      <span role="cell" className="hidden md:block">{pill}</span>
      <span className="hidden justify-end md:flex">{arrow}</span>
    </Link>
  );
}

// The small property glyphs a Notion database puts in front of each column name.
export type ColumnKind = "title" | "tag" | "people" | "date" | "status" | "money" | "spark";

export function ColumnIcon({ kind }: { kind: ColumnKind }) {
  const paths: Record<typeof kind, React.ReactNode> = {
    title: <path d="M2.5 12 5.5 4h1l3 8M3.6 9.3h4.8M11 7.2c.4-.5 1-.8 1.7-.8 1 0 1.6.6 1.6 1.6V12m0-2.4c-.4-.3-1-.5-1.6-.5-1 0-1.7.6-1.7 1.5s.7 1.4 1.6 1.4c.8 0 1.4-.4 1.7-1" />,
    tag: <><path d="M2.5 3.5v3.6l5.9 5.9a1 1 0 0 0 1.4 0l3.2-3.2a1 1 0 0 0 0-1.4L7.1 2.5H3.5a1 1 0 0 0-1 1Z" /><circle cx="5.3" cy="5.3" r=".8" /></>,
    people: <><circle cx="6" cy="5.5" r="2.2" /><path d="M2 13c.4-2 2-3.2 4-3.2s3.6 1.2 4 3.2" /><path d="M10.5 3.6a2 2 0 0 1 0 3.8M12 9.9c1 .5 1.8 1.6 2 3.1" /></>,
    date: <><rect x="2.5" y="3.5" width="11" height="10" rx="2" /><path d="M2.5 6.8h11M5.5 2v2.6M10.5 2v2.6" /></>,
    status: <><circle cx="8" cy="8" r="5.5" /><path d="M8 2.5a5.5 5.5 0 0 1 0 11Z" fill="currentColor" stroke="none" /></>,
    money: <><circle cx="8" cy="8" r="5.5" /><path d="M9.8 6.2c-.3-.6-1-1-1.8-1-1 0-1.8.6-1.8 1.4 0 1.9 3.6 1 3.6 2.9 0 .8-.8 1.4-1.8 1.4-.8 0-1.5-.4-1.8-1M8 4.2v7.6" /></>,
    spark: <path d="M8 2.5c.4 2.6 1.4 3.6 4 4-2.6.4-3.6 1.4-4 4-.4-2.6-1.4-3.6-4-4 2.6-.4 3.6-1.4 4-4ZM12.5 10.5c.15.9.6 1.35 1.5 1.5-.9.15-1.35.6-1.5 1.5-.15-.9-.6-1.35-1.5-1.5.9-.15 1.35-.6 1.5-1.5Z" />,
  };
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[kind]}
    </svg>
  );
}

export function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div aria-label="Loading" className="flex flex-col">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3 border-t border-[var(--color-frame)] px-3 py-3.5 first:border-t-0">
          <div className="skeleton h-8 w-8" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="skeleton h-3 w-1/3" />
            <div className="skeleton h-2.5 w-1/5" />
          </div>
          <div className="skeleton h-5 w-16" />
        </div>
      ))}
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
