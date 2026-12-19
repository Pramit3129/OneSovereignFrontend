"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import {
  ApiError,
  deleteApplication,
  errorMessage,
  getCase,
  listApplications,
  listFinancialRecords,
  listProperties,
  uploadAnnualIncomes,
  uploadApplications,
  uploadAppraisal,
  uploadCps,
  uploadCreditScores,
  uploadPnw,
} from "@/lib/api";
import { dealLabels, formatCadWhole, formatUtcDate, formatUtcDateLong, sumAmounts, valuationAmount } from "@/lib/format";
import type { AnnualIncomeResult, Application, Case, FinancialRecord, Property } from "@/lib/types";
import closingDoodle from "@/public/illustrations/doodles/closing.svg";
import emptyDoodle from "@/public/illustrations/doodles/empty-cases.svg";
import readerDoodle from "@/public/illustrations/doodles/hero-reader.svg";

import { CaseSidebar, CaseStrip, type OutlineItem } from "./case-outline";
import { CaseStatus, DocumentsOverview, type KeyFigure, KeyFigures, type OverviewRow } from "./case-overview";
import { CompletionDateField } from "./completion-date-field";
import { DeleteCaseButton } from "./delete-case";
import { type DocState, DocumentBlock } from "./document-block";
import {
  ApplicantNames,
  AppraisalFields,
  CpsFields,
  CreditScoreFields,
  ExtractedPanel,
  NetWorthFields,
  PersonDot,
} from "./extracted-panels";
import { IncomeTable } from "./income-table";
import { type DocKind, Doodle } from "./landing-art";
import { Arrow, Reveal } from "./motion";
import { useToast } from "./toast-provider";

type UploadKey = "applications" | "pnw" | "credit-scores" | "annual-incomes" | "appraisal" | "cps";

// Copies annualIncome and taxYear from the T1/NOA response onto the matching rows.
// Applicants missing from the response were not changed, so they are kept as they are.
function mergeIncomes(applications: Application[], results: AnnualIncomeResult[]): Application[] {
  return applications.map((application) => {
    const result = results.find((item) => item.applicationId === application.applicationId);
    if (!result) return application;
    return { ...application, annualIncome: result.annualIncome, taxYear: result.taxYear };
  });
}

export function CaseView() {
  const params = useParams<{ caseId: string }>();
  const caseId = params.caseId;
  const toast = useToast();

  const [caseRow, setCaseRow] = useState<Case | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [financialRecords, setFinancialRecords] = useState<FinancialRecord[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<Partial<Record<UploadKey, boolean>>>({});
  const [deletingApplicants, setDeletingApplicants] = useState(false);
  // "Expand all" / "Collapse all" for the document blocks; each press bumps n.
  const [bulk, setBulk] = useState<{ open: boolean; n: number }>({ open: false, n: 0 });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [loadedCase, loadedApplications, loadedRecords, loadedProperties] = await Promise.all([
          getCase(caseId),
          listApplications(caseId),
          listFinancialRecords(caseId),
          listProperties(caseId),
        ]);
        if (cancelled) return;
        setCaseRow(loadedCase);
        setApplications(loadedApplications);
        setFinancialRecords(loadedRecords);
        setProperties(loadedProperties);
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiError && (error.code === "case_not_found" || error.code === "invalid_id")) {
          setLoadError("Case not found.");
        } else {
          setLoadError(errorMessage(error));
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [caseId]);

  // Runs one extraction upload. Local state is only updated on success:
  // every error (including 422s) means nothing was saved.
  async function runUpload<T>(
    key: UploadKey,
    send: () => Promise<T>,
    apply: (result: T) => Promise<void> | void,
    successMessage: string,
  ): Promise<boolean> {
    setBusy((current) => ({ ...current, [key]: true }));
    try {
      const result = await send();
      await apply(result);
      toast.showSuccess(successMessage);
      return true;
    } catch (error) {
      toast.showError(errorMessage(error));
      return false;
    } finally {
      setBusy((current) => ({ ...current, [key]: false }));
    }
  }

  function handleApplications(files: File[]) {
    return runUpload("applications", () => uploadApplications(caseId, files), setApplications, "Applicants extracted.");
  }

  function handlePnw(files: File[]) {
    return runUpload("pnw", () => uploadPnw(caseId, files), setFinancialRecords, "Net worth extracted.");
  }

  function handleCreditScores(files: File[]) {
    // The response is the case's full applicant list.
    return runUpload(
      "credit-scores",
      () => uploadCreditScores(caseId, files),
      setApplications,
      "Credit scores extracted.",
    );
  }

  function handleAnnualIncomes(files: File[]) {
    return runUpload(
      "annual-incomes",
      () => uploadAnnualIncomes(caseId, files),
      (results) => setApplications((current) => mergeIncomes(current, results)),
      "Annual income extracted.",
    );
  }

  function handleAppraisal(files: File[]) {
    return runUpload("appraisal", () => uploadAppraisal(caseId, files), setProperties, "Appraisal extracted.");
  }

  function handleCps(files: File[]) {
    return runUpload(
      "cps",
      () => uploadCps(caseId, files),
      async (result) => {
        setProperties(result);
        // The CPS upload also saves the completion date on the case, but it is not
        // in the response, so read the case again.
        try {
          setCaseRow(await getCase(caseId));
        } catch (error) {
          toast.showError("Contract saved, but the case could not be refreshed: " + errorMessage(error));
        }
      },
      "Purchase contract extracted.",
    );
  }

  function handleApplicationSaved(updated: Application) {
    setApplications((current) =>
      current.map((application) => (application.applicationId === updated.applicationId ? updated : application)),
    );
  }

  async function handleDeleteApplicants() {
    // Confirmed in place by <DeleteApplicants> before this runs.
    if (deletingApplicants) return;

    setDeletingApplicants(true);
    try {
      for (const application of applications) {
        await deleteApplication(application.applicationId);
      }
      toast.showSuccess("Applicants deleted. You can upload the applications again.");
    } catch (error) {
      toast.showError(errorMessage(error));
    } finally {
      // Read back what is really left, even if a delete failed half way.
      try {
        const [remaining, records] = await Promise.all([listApplications(caseId), listFinancialRecords(caseId)]);
        setApplications(remaining);
        setFinancialRecords(records);
      } catch {
        // Keep the current rows; the next page load will correct them.
      }
      setDeletingApplicants(false);
    }
  }

  if (loadError) {
    return (
      <Shell sidebar={<CaseSidebar caseId={caseId} />}>
        <div className="stage mx-auto mt-6 flex max-w-lg flex-col items-center px-6 py-14 text-center">
          <div className="doodle-in w-40">
            <Doodle src={emptyDoodle} />
          </div>
          <p className="mt-6 text-lg font-medium">{loadError}</p>
          <Link href="/#cases" className="btn btn-primary group mt-6">
            Back to cases <Arrow />
          </Link>
        </div>
      </Shell>
    );
  }

  if (!caseRow) {
    return (
      <Shell sidebar={<CaseSidebar caseId={caseId} />}>
        <div className="flex flex-col gap-5" aria-label="Loading case">
          <div className="skeleton h-4 w-32" />
          <div className="skeleton h-12 w-80 max-w-full" />
          <div className="skeleton h-24 w-full max-w-xl" />
          <div className="skeleton mt-8 h-72 w-full" />
        </div>
      </Shell>
    );
  }

  const hasApplicants = applications.length > 0;
  const hasPnw = financialRecords.length > 0;
  const hasProperties = properties.length > 0;
  const anyUploadRunning = Object.values(busy).some(Boolean);
  // A refinance has no purchase contract: the backend refuses the CPS upload.
  const isRefinance = caseRow.transactionType === "REFINANCE";
  const isAssignment = caseRow.purchaseType === "ASSIGNMENT";
  const deal = dealLabels(caseRow);

  // Every document after the applications only needs the applicants. The net worth statement is
  // optional, so nothing waits for it.
  const step2Hint = hasApplicants ? undefined : "Upload the applications (step 1) first.";

  let cpsHint = step2Hint;
  if (!cpsHint && !hasProperties) cpsHint = "Upload the appraisal first.";

  const creditDone = applications.some((application) => application.creditScore !== null);
  const incomeDone = applications.some((application) => application.annualIncome !== null);
  const cpsDone = properties.some((property) => property.purchasePrice !== null) || caseRow.completionDate !== null;

  // Progress across the required documents, for the header and the outline. The net worth
  // statement is optional and does not count.
  const step2Required = isRefinance ? [creditDone, incomeDone, hasProperties] : [creditDone, incomeDone, hasProperties, cpsDone];
  const step2Count = step2Required.filter(Boolean).length;
  const documentsTotal = 1 + step2Required.length;
  const documentsDone = (hasApplicants ? 1 : 0) + step2Count;
  const summaryHref = "/cases/" + caseId + "/summary";

  function stateOf(key: UploadKey, done: boolean, lockedHint?: string): DocState {
    if (busy[key]) return "busy";
    if (lockedHint) return "locked";
    return done ? "done" : "todo";
  }

  // In the order the backend guide lists the uploads.
  const outline: OutlineItem[] = [
    { id: "doc-applications", label: "Mortgage applications", short: "Applications", step: 1, state: stateOf("applications", hasApplicants) },
    { id: "doc-credit", label: "Credit bureau", short: "Credit", step: 2, state: stateOf("credit-scores", creditDone, step2Hint) },
    { id: "doc-income", label: "T1 / NOA", short: "T1 / NOA", step: 2, state: stateOf("annual-incomes", incomeDone, step2Hint) },
    {
      id: "doc-pnw",
      label: "Personal net worth",
      short: "Net worth",
      step: 2,
      optional: true,
      state: stateOf("pnw", hasPnw, step2Hint),
    },
    { id: "doc-appraisal", label: "Appraisal", short: "Appraisal", step: 2, state: stateOf("appraisal", hasProperties, step2Hint) },
  ];
  if (!isRefinance) {
    outline.push({ id: "doc-cps", label: "Purchase contract", short: "Contract", step: 2, state: stateOf("cps", cpsDone, cpsHint) });
  }

  // The few words each overview row shows once its document is read.
  const totalNetWorth = sumAmounts(financialRecords.map((record) => record.netWorth));
  const totalIncome = sumAmounts(applications.map((application) => application.annualIncome));
  const totalPrice = sumAmounts(properties.map((property) => property.purchasePrice));
  const totalDeposit = sumAmounts(properties.map((property) => property.depositGiven));
  const scores = applications.flatMap((application) => (application.creditScore === null ? [] : [application.creditScore]));
  const taxYears = Array.from(new Set(applications.flatMap((application) => (application.taxYear === null ? [] : [application.taxYear])))).sort();
  const withIncome = applications.filter((application) => application.annualIncome !== null).length;

  const waitingFor = hasApplicants ? undefined : "Waiting for applications";
  const values: Record<string, { value?: string; note: string }> = {
    "doc-applications": {
      value:
        applications.length < caseRow.noOfApplicant
          ? `${applications.length} of ${caseRow.noOfApplicant} applicants`
          : applications.length <= 2
            ? applications.map((application) => application.name).join(" and ")
            : `${applications.length} applicants`,
      note: "Not uploaded",
    },
    "doc-pnw": {
      value:
        totalNetWorth === null
          ? undefined
          : financialRecords.length === 1
            ? `${formatCadWhole(totalNetWorth)} ${financialRecords[0].netWorthType === "COMBINED" ? "combined" : "individual"}`
            : `${formatCadWhole(totalNetWorth)} · ${financialRecords.length} statements`,
      note: waitingFor ?? "Optional",
    },
    "doc-credit": {
      value: scores.length <= 2 ? scores.join(" · ") : `${Math.min(...scores)}–${Math.max(...scores)}`,
      note: waitingFor ?? "Not uploaded",
    },
    "doc-income": {
      value:
        totalIncome === null
          ? undefined
          : `${formatCadWhole(totalIncome)}${taxYears.length > 0 ? " · " + (taxYears.length === 1 ? taxYears[0] : `${taxYears[0]}–${taxYears[taxYears.length - 1]}`) : ""}`,
      note: waitingFor ?? "Not uploaded",
    },
    "doc-appraisal": {
      value: hasProperties ? properties[0].proposedAddress + (properties.length > 1 ? ` +${properties.length - 1}` : "") : undefined,
      note: waitingFor ?? "Not uploaded",
    },
    "doc-cps": {
      value:
        totalPrice !== null
          ? formatCadWhole(totalPrice)
          : caseRow.completionDate
            ? "Completes " + formatUtcDate(caseRow.completionDate)
            : undefined,
      note: waitingFor ?? (hasProperties ? "Not uploaded" : "Waiting for appraisal"),
    },
  };
  const KINDS: Record<string, DocKind> = {
    "doc-applications": "applications",
    "doc-pnw": "pnw",
    "doc-credit": "credit",
    "doc-income": "income",
    "doc-appraisal": "appraisal",
    "doc-cps": "cps",
  };
  // The optional net worth statement never asks to be uploaded next.
  const nextId = outline.find((item) => item.state === "todo" && !item.optional)?.id;
  const overview: OverviewRow[] = outline.map((item) => ({
    id: item.id,
    kind: KINDS[item.id],
    label: item.label,
    short: item.short,
    state: item.state,
    optional: item.optional,
    next: item.id === nextId,
    ...values[item.id],
  }));

  // "TBC" valuations are left out of the total.
  const totalValuation = sumAmounts(properties.map((property) => valuationAmount(property.valuation)?.toString()));
  const valuationsTbc = properties.filter((property) => valuationAmount(property.valuation) === null).length;

  // A refinance has no price or deposit: its property figure is the valuation.
  const propertyFigures: KeyFigure[] = isRefinance
    ? [
        {
          label: "Valuation",
          value: totalValuation,
          note:
            hasProperties && valuationsTbc === properties.length
              ? "TBC on the appraisal"
              : valuationsTbc > 0
                ? `${valuationsTbc} of ${properties.length} TBC`
                : properties.length > 1
                  ? `${properties.length} properties`
                  : "From the appraisal",
        },
      ]
    : [
        {
          label: "Purchase price",
          value: totalPrice,
          note: totalPrice === null ? "From the contract" : properties.length > 1 ? `${properties.length} properties` : "From the contract",
        },
        {
          label: "Deposit",
          value: totalDeposit,
          note:
            totalDeposit !== null && totalPrice
              ? `${((totalDeposit / totalPrice) * 100).toFixed(1)}% of the price`
              : "From the contract",
        },
      ];

  const figures: KeyFigure[] = [
    ...propertyFigures,
    {
      label: "Annual income",
      value: totalIncome,
      note: totalIncome === null ? "From the T1 / NOA" : `${withIncome} of ${applications.length} applicants`,
    },
    {
      label: "Net worth",
      value: totalNetWorth,
      note:
        totalNetWorth === null
          ? "Optional statement"
          : `${financialRecords.length} statement${financialRecords.length === 1 ? "" : "s"}`,
    },
  ];

  return (
    <Shell sidebar={<CaseSidebar caseId={caseRow.caseId} caseName={caseRow.caseName} items={outline} />}>
      <div>
        <header className="rise-in">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm text-[var(--color-muted)]">
            <Link href="/#cases" className="nav-link -ml-2.5">
              Cases
            </Link>
            <span className="text-[var(--color-faint)]" aria-hidden="true">
              /
            </span>
            <span className="truncate px-1.5 text-[var(--color-ink-2)]">{caseRow.caseName}</span>
          </nav>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
            <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
              <h1 className="case-title min-w-0 break-words">{caseRow.caseName}</h1>
              <CaseStatus read={documentsDone} total={documentsTotal} busy={anyUploadRunning} />
            </div>
            <div className="flex items-center gap-2">
              <DeleteCaseButton
                caseId={caseRow.caseId}
                caseName={caseRow.caseName}
                applicantCount={applications.length}
                propertyCount={properties.length}
                disabled={anyUploadRunning || deletingApplicants}
              />
              <Link
                href={summaryHref}
                aria-disabled={!hasApplicants}
                tabIndex={hasApplicants ? undefined : -1}
                className={"btn btn-primary group " + (hasApplicants ? "" : "pointer-events-none opacity-35")}
              >
                <SummaryIcon />
                View summary
              </Link>
            </div>
          </div>

          <dl className="mt-6 grid max-w-2xl grid-cols-[7.25rem_minmax(0,1fr)] gap-y-0.5 text-[15px] sm:grid-cols-[8.5rem_minmax(0,1fr)]">
            {deal.length > 0 && (
              <Property label="Deal" icon={<DealIcon />}>
                {deal.map((label) => (
                  <span key={label} className="chip">
                    {label}
                  </span>
                ))}
              </Property>
            )}
            <Property label="Applicants" icon={<PeopleIcon />}>
              {hasApplicants ? (
                <>
                  <span className="flex -space-x-1.5">
                    {applications.slice(0, 6).map((application, index) => (
                      <PersonDot key={application.applicationId} name={application.name} index={index} size={24} />
                    ))}
                  </span>
                  <span className="min-w-0 truncate">
                    {applications.length <= 2
                      ? applications.map((application) => application.name).join(", ")
                      : `${applications.length} applicants`}
                    {applications.length < caseRow.noOfApplicant && (
                      <span className="text-[var(--color-faint)]"> · {caseRow.noOfApplicant} expected</span>
                    )}
                  </span>
                </>
              ) : (
                <span className="text-[var(--color-faint)]">
                  {caseRow.noOfApplicant} expected · read from the applications
                </span>
              )}
            </Property>
            <Property label="Completion" icon={<CalendarIcon />}>
              {isRefinance ? (
                // No purchase contract to read it from, so it is entered here.
                <CompletionDateField caseRow={caseRow} onSaved={setCaseRow} />
              ) : caseRow.completionDate ? (
                formatUtcDateLong(caseRow.completionDate)
              ) : (
                <span className="text-[var(--color-faint)]">Read from the purchase contract</span>
              )}
            </Property>
            <Property label="AI cost" icon={<CoinIcon />}>
              <span className="text-[var(--color-muted)] tabular-nums">${Number(caseRow.aiCost).toFixed(4)} USD</span>
            </Property>
          </dl>
        </header>

        <DocumentsOverview rows={overview} />
        <KeyFigures figures={figures} />

        <div className="mt-20 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <h2 className="text-[26px] leading-tight font-medium tracking-[-0.025em]">Upload and review</h2>
            <p className="mt-1.5 text-sm text-[var(--color-muted)]">
              Drop files on a document to read it, or to replace what was read. Click a document to fold it.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setBulk((current) => ({ open: !current.open, n: current.n + 1 }))}
            className="btn btn-secondary btn-sm"
          >
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
              {bulk.open ? (
                <path d="M5 3.5 8 6.5l3-3M5 12.5l3-3 3 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              ) : (
                <path d="M5 6 8 3l3 3M5 10l3 3 3-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              )}
            </svg>
            {bulk.open ? "Collapse all" : "Expand all"}
          </button>
        </div>

        <CaseStrip items={outline} />

        <StepLabel number={1} done={hasApplicants} text="Who is applying. Everything else is matched to these names." />
        <Reveal>
          <DocumentBlock
            id="doc-applications"
            summary={values["doc-applications"].value}
            bulk={bulk}
            kind="applications"
            title="Mortgage applications"
            description={`Reads the applicant names${isAssignment ? ", and who is the assignor and the assignee" : ""}. Expects ${caseRow.noOfApplicant} applicant${caseRow.noOfApplicant === 1 ? "" : "s"}; a spouse only named on the form is left out.`}
            done={hasApplicants}
            reuploadHint={hasApplicants ? "Delete the applicants to upload the applications again." : undefined}
            busy={!!busy.applications}
            onUpload={handleApplications}
            onInvalid={toast.showError}
            emptyText="Applicant names appear here after the upload."
            action={
              hasApplicants && (
                <DeleteApplicants
                  count={applications.length}
                  deleting={deletingApplicants}
                  disabled={anyUploadRunning}
                  onConfirm={handleDeleteApplicants}
                />
              )
            }
          >
            {hasApplicants && (
              <ExtractedPanel>
                <ApplicantNames applications={applications} showRoles={isAssignment} />
              </ExtractedPanel>
            )}
          </DocumentBlock>
        </Reveal>

        <StepLabel
          number={2}
          done={step2Count === step2Required.length}
          text={`Credit, income, net worth and property, in any order. ${step2Count} of ${step2Required.length} done; net worth is optional.`}
        />
        <div className="divide-y divide-[var(--color-line)]">
          <Reveal>
            <DocumentBlock
              id="doc-credit"
              summary={values["doc-credit"].value}
              bulk={bulk}
              kind="credit"
              title="Credit bureau"
              description="Reads each applicant's credit score (Equifax, TransUnion)."
              done={creditDone}
              lockedHint={step2Hint}
              busy={!!busy["credit-scores"]}
              onUpload={handleCreditScores}
              onInvalid={toast.showError}
              emptyText="Credit scores appear here after the upload."
            >
              {creditDone && (
                <ExtractedPanel>
                  <CreditScoreFields applications={applications} />
                </ExtractedPanel>
              )}
            </DocumentBlock>
          </Reveal>

          <Reveal>
            <DocumentBlock
              id="doc-income"
              summary={values["doc-income"].value}
              bulk={bulk}
              kind="income"
              title="T1 / NOA"
              description="Reads line 15000 total income. Newest tax year wins; an NOA wins over a T1 for the same year."
              done={incomeDone}
              lockedHint={step2Hint}
              busy={!!busy["annual-incomes"]}
              onUpload={handleAnnualIncomes}
              onInvalid={toast.showError}
              emptyText="Annual income and tax year appear here after the upload."
            >
              {hasApplicants && (
                <ExtractedPanel label={incomeDone ? "Extracted" : "Enter by hand or upload"}>
                  <IncomeTable applications={applications} onSaved={handleApplicationSaved} />
                </ExtractedPanel>
              )}
            </DocumentBlock>
          </Reveal>

          <Reveal>
            <DocumentBlock
              id="doc-pnw"
              summary={values["doc-pnw"].value}
              bulk={bulk}
              kind="pnw"
              title="Personal net worth"
              optional
              description="Reads each statement's net worth, if the borrower provides one. Uploading again replaces the previous result."
              done={hasPnw}
              lockedHint={step2Hint}
              busy={!!busy.pnw}
              onUpload={handlePnw}
              onInvalid={toast.showError}
              emptyText="Net worth per statement appears here after the upload. The case and its summary work without it."
            >
              {hasPnw && (
                <ExtractedPanel>
                  <NetWorthFields records={financialRecords} />
                </ExtractedPanel>
              )}
            </DocumentBlock>
          </Reveal>

          <Reveal>
            <DocumentBlock
              id="doc-appraisal"
              summary={values["doc-appraisal"].value}
              bulk={bulk}
              kind="appraisal"
              title="Appraisal"
              description="Reads the property addresses and the valuation. Uploading again replaces the case's properties."
              done={hasProperties}
              lockedHint={step2Hint}
              busy={!!busy.appraisal}
              onUpload={handleAppraisal}
              onInvalid={toast.showError}
              emptyText="Property addresses and the valuation appear here after the upload."
            >
              {hasProperties && (
                <ExtractedPanel>
                  <AppraisalFields properties={properties} />
                </ExtractedPanel>
              )}
            </DocumentBlock>
          </Reveal>

          {!isRefinance && (
            <Reveal>
              <DocumentBlock
                id="doc-cps"
                summary={values["doc-cps"].value}
                bulk={bulk}
                kind="cps"
                title="Contract of Purchase and Sale"
                description="Reads the purchase price, the deposit and the completion date."
                done={cpsDone}
                lockedHint={cpsHint}
                busy={!!busy.cps}
                onUpload={handleCps}
                onInvalid={toast.showError}
              >
                <ExtractedPanel label={cpsDone ? "Extracted" : "Enter by hand or upload"}>
                  <CpsFields
                    properties={properties}
                    completionDate={<CompletionDateField caseRow={caseRow} onSaved={setCaseRow} />}
                  />
                </ExtractedPanel>
              </DocumentBlock>
            </Reveal>
          )}
        </div>

        <Reveal>
          <section className="stage mt-16 flex flex-col items-center gap-6 px-6 py-10 text-center sm:flex-row sm:px-10 sm:text-left">
            <div className="doodle-hover w-[130px] shrink-0 sm:w-[150px]">
              <div className="doodle-in">
                <Doodle src={documentsDone === documentsTotal ? closingDoodle : readerDoodle} />
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <p className="eyebrow">Executive summary</p>
              <h2 className="mt-2 text-[26px] leading-tight font-medium tracking-[-0.025em]">
                {documentsDone === documentsTotal
                  ? hasPnw
                    ? "All documents are read."
                    : "All required documents are read."
                  : `${documentsDone} of ${documentsTotal} required documents read.`}
              </h2>
              <p className="mt-2 max-w-md text-[var(--color-muted)]">
                {hasApplicants
                  ? "Every extracted field on one page, ready to download as a PDF."
                  : "Upload the applications to build the summary."}
              </p>
            </div>
            <Link
              href={summaryHref}
              aria-disabled={!hasApplicants}
              tabIndex={hasApplicants ? undefined : -1}
              className={"btn btn-primary btn-lg group shrink-0 " + (hasApplicants ? "" : "pointer-events-none opacity-35")}
            >
              View summary <Arrow />
            </Link>
          </section>
        </Reveal>
      </div>
    </Shell>
  );
}

// The case workspace, as in the hero mockup: the sidebar (with the logo) on the left, the page on
// the right. Below lg there is no sidebar; the top header takes over.
function Shell({ sidebar, children }: { sidebar: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="lg:grid lg:min-h-screen lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      {sidebar}
      <div className="min-w-0 px-6 pt-10 pb-24 lg:px-12 lg:pt-14 xl:px-16">
        <div className="mx-auto max-w-[54rem]">{children}</div>
      </div>
    </div>
  );
}

// A Notion-style page property: icon and label on the left, value on the right.
function Property({ label, icon, children }: { label: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <dt className="flex h-9 items-center gap-2 text-[var(--color-muted)]">
        <span className="text-[var(--color-faint)]">{icon}</span>
        {label}
      </dt>
      <dd className="flex min-h-9 min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-[var(--color-ink)]">{children}</dd>
    </>
  );
}

// A light divider naming the step; a check replaces the number once it is done.
function StepLabel({ number, done, text }: { number: number; done: boolean; text: string }) {
  return (
    <div className={(number === 1 ? "mt-8" : "mt-10") + " flex items-center gap-3 border-b border-[var(--color-line)] pb-3"}>
      <span
        className={
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-medium transition-colors duration-300 " +
          (done ? "bg-[var(--color-ink)] text-white" : "bg-[var(--color-warm)] text-[var(--color-ink-2)] ring-1 ring-[var(--color-line)]")
        }
      >
        {done ? (
          <svg key="done" viewBox="0 0 16 16" width="11" height="11" fill="none" aria-hidden="true" className="pop-in">
            <path className="check-draw" d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          number
        )}
      </span>
      <p className="text-sm">
        <span className="font-medium">Step {number}</span>
        <span className="text-[var(--color-faint)]"> · </span>
        <span className="text-[var(--color-muted)]">{text}</span>
      </p>
    </div>
  );
}

// Deleting is confirmed in place: the button turns into a question with Delete and Cancel.
function DeleteApplicants({
  count,
  deleting,
  disabled,
  onConfirm,
}: {
  count: number;
  deleting: boolean;
  disabled: boolean;
  onConfirm: () => void;
}) {
  const [asking, setAsking] = useState(false);

  if (deleting) {
    return (
      <span className="flex h-[1.875rem] items-center gap-2 px-2 text-sm text-[var(--color-muted)]">
        <span className="h-3 w-3 animate-spin rounded-full border-2 border-black/15 border-t-[#b3261e]" aria-hidden="true" />
        Deleting…
      </span>
    );
  }

  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} disabled={disabled} className="btn btn-danger btn-sm">
        Delete applicants
      </button>
    );
  }

  return (
    <span
      role="group"
      aria-label="Confirm deleting the applicants"
      onKeyDown={(event) => event.key === "Escape" && setAsking(false)}
      className="pop-in flex flex-wrap items-center justify-end gap-1 rounded-full bg-[#fdf0ee] py-0.5 pr-0.5 pl-3 text-[13px] text-[#8f1e18]"
    >
      <span className="hidden sm:inline">
        Delete all {count} and their records?
      </span>
      <button
        type="button"
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
        className="btn btn-sm bg-[#b3261e] text-white hover:bg-[#8f1e18]"
      >
        Delete
      </button>
      <button type="button" autoFocus onClick={() => setAsking(false)} className="btn btn-ghost btn-sm">
        Cancel
      </button>
    </span>
  );
}

function PeopleIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
      <circle cx="6" cy="5.5" r="2.3" />
      <path d="M1.8 13c.6-2.3 2.2-3.6 4.2-3.6s3.6 1.3 4.2 3.6M10.6 3.4a2.3 2.3 0 0 1 0 4.3M12 9.6c1.1.5 1.9 1.6 2.2 3.4" />
    </svg>
  );
}

function DealIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 7.2 8 2.5l5.5 4.7V13a.8.8 0 0 1-.8.8H3.3a.8.8 0 0 1-.8-.8z" />
      <path d="M6.3 13.8V9.6h3.4v4.2" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
      <rect x="2" y="3" width="12" height="11" rx="2" />
      <path d="M2 6.5h12M5.5 1.8v2.4M10.5 1.8v2.4" />
    </svg>
  );
}

function SummaryIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 1.8h5.5L12.5 5v9.2H4z" />
      <path d="M6.5 8.5h3.5M6.5 11h3.5" />
    </svg>
  );
}

function CoinIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
      <circle cx="8" cy="8" r="6" />
      <path d="M9.8 6.2C9.5 5.5 8.8 5 8 5c-1.1 0-1.8.6-1.8 1.4 0 1.9 3.6 1 3.6 3 0 .8-.8 1.5-1.8 1.5-.9 0-1.6-.5-1.9-1.2M8 3.8V5M8 11v1.2" />
    </svg>
  );
}
