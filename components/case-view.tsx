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
import type { AnnualIncomeResult, Application, Case, FinancialRecord, Property } from "@/lib/types";

import { CompletionDateField } from "./completion-date-field";
import {
  ApplicantNames,
  AppraisalFields,
  CpsFields,
  CreditScoreFields,
  ExtractedPanel,
  NetWorthFields,
} from "./extracted-panels";
import { FileDropzone } from "./file-dropzone";
import { IncomeTable } from "./income-table";
import { CheckGlyph, DocIcon, EmptyCasesIllustration, SummaryIllustration } from "./illustrations";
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
    if (deletingApplicants) return;
    const confirmed = window.confirm(
      "Delete all applicants on this case? Their credit scores, incomes and net worth records are removed too.",
    );
    if (!confirmed) return;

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
      <div className="frame mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-12 text-center">
        <EmptyCasesIllustration className="w-40" />
        <p className="font-medium">{loadError}</p>
        <Link href="/" className="btn btn-secondary">
          ← Back to cases
        </Link>
      </div>
    );
  }

  if (!caseRow) {
    return (
      <div className="flex flex-col gap-6" aria-label="Loading case">
        <div className="skeleton h-4 w-24" />
        <div className="skeleton h-10 w-72" />
        <div className="skeleton h-2 w-full" />
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="skeleton h-56" />
          <div className="skeleton h-56" />
        </div>
      </div>
    );
  }

  const hasApplicants = applications.length > 0;
  const hasPnw = financialRecords.length > 0;
  const hasProperties = properties.length > 0;
  const anyUploadRunning = Object.values(busy).some(Boolean);

  // Step 3 waits for steps 1 and 2; the hint names the first missing one.
  let step3Hint: string | undefined;
  if (!hasApplicants) step3Hint = "Upload the applications (step 1) first.";
  else if (!hasPnw) step3Hint = "Upload the Personal Net Worth (step 2) first.";

  let cpsHint = step3Hint;
  if (!cpsHint && !hasProperties) cpsHint = "Upload the appraisal first.";

  const creditDone = applications.some((application) => application.creditScore !== null);
  const incomeDone = applications.some((application) => application.annualIncome !== null);
  const cpsDone = properties.some((property) => property.purchasePrice !== null) || caseRow.completionDate !== null;

  // Progress across the six documents, for the tracker in the header.
  const documentsDone = [hasApplicants, hasPnw, creditDone, incomeDone, hasProperties, cpsDone].filter(Boolean).length;
  const step3Count = [creditDone, incomeDone, hasProperties, cpsDone].filter(Boolean).length;

  return (
    <div className="flex flex-col gap-16">
      <header className="rise-in flex flex-col gap-6">
        <Link href="/" className="btn btn-ghost -ml-3 w-fit text-[var(--color-muted)]">
          ← All cases
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex flex-col gap-2">
            <h1 className="display">{caseRow.caseName}</h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--color-muted)]">
              <span className="chip">
                {applications.length} of {caseRow.noOfApplicant} applicants
              </span>
              <span className="chip">AI cost ${Number(caseRow.aiCost).toFixed(4)} USD</span>
            </div>
          </div>
          <div className="flex w-full max-w-xs flex-col gap-2">
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-[var(--color-muted)]">Documents processed</span>
              <span className="font-medium tabular-nums">{documentsDone} / 6</span>
            </div>
            <div className="flex gap-1">
              {[0, 1, 2, 3, 4, 5].map((index) => (
                <span
                  key={index}
                  className={
                    "h-1.5 flex-1 rounded-full transition-colors duration-500 " +
                    (index < documentsDone ? "bg-black" : "bg-[var(--color-sand)]")
                  }
                  style={{ transitionDelay: `${index * 60}ms` }}
                />
              ))}
            </div>
          </div>
        </div>
      </header>

      <StepSection
        number={1}
        title="Applications"
        subtitle="Who is applying. Everything else is matched to these names."
        done={hasApplicants}
      >
        <StepRow>
          <FileDropzone
            title="Mortgage applications"
            description={`Reads the applicant names. Expects ${caseRow.noOfApplicant} applicant(s).`}
            disabled={hasApplicants}
            disabledHint="Applicants are already extracted. Delete them to upload again."
            doneLabel={hasApplicants ? "Done" : undefined}
            busy={!!busy.applications}
            onUpload={handleApplications}
            onInvalid={toast.showError}
            icon={<DocIcon kind="applications" />}
          />
          <ExtractedPanel
            empty={!hasApplicants}
            emptyText="Applicant names appear here after the upload."
            action={
              hasApplicants && (
                <button
                  type="button"
                  onClick={handleDeleteApplicants}
                  disabled={deletingApplicants || anyUploadRunning}
                  className="btn btn-danger btn-sm"
                >
                  {deletingApplicants ? "Deleting…" : "Delete applicants"}
                </button>
              )
            }
          >
            <ApplicantNames applications={applications} />
          </ExtractedPanel>
        </StepRow>
      </StepSection>

      <StepSection
        number={2}
        title="Personal Net Worth"
        subtitle="Net worth per statement, and who each combined statement covers."
        done={hasPnw}
      >
        <StepRow>
          <FileDropzone
            title="Personal Net Worth (PNW)"
            description="Reads each statement's net worth. Uploading again replaces the previous result."
            disabled={!hasApplicants}
            disabledHint="Upload the applications (step 1) first."
            doneLabel={hasPnw ? "Done" : undefined}
            busy={!!busy.pnw}
            onUpload={handlePnw}
            onInvalid={toast.showError}
            icon={<DocIcon kind="pnw" />}
          />
          <ExtractedPanel empty={!hasPnw} emptyText="Net worth per statement appears here after the upload.">
            <NetWorthFields records={financialRecords} />
          </ExtractedPanel>
        </StepRow>
      </StepSection>

      <StepSection
        number={3}
        title="Supporting documents"
        subtitle={`Credit, income and property. ${step3Count} of 4 done.`}
        done={step3Count === 4}
      >
        <div className="flex flex-col gap-6">
          <StepRow>
            <FileDropzone
              title="Credit bureau"
              description="Reads each applicant's credit score (Equifax, TransUnion)."
              disabled={!!step3Hint}
              disabledHint={step3Hint}
              doneLabel={creditDone ? "Done" : undefined}
              busy={!!busy["credit-scores"]}
              onUpload={handleCreditScores}
              onInvalid={toast.showError}
              icon={<DocIcon kind="credit" />}
            />
            <ExtractedPanel empty={!creditDone} emptyText="Credit scores appear here after the upload.">
              <CreditScoreFields applications={applications} />
            </ExtractedPanel>
          </StepRow>

          <StepRow>
            <FileDropzone
              title="Upload T1 / NOA"
              description="Reads line 15000 total income. Newest tax year wins; an NOA wins over a T1 for the same year."
              disabled={!!step3Hint}
              disabledHint={step3Hint}
              doneLabel={incomeDone ? "Done" : undefined}
              busy={!!busy["annual-incomes"]}
              onUpload={handleAnnualIncomes}
              onInvalid={toast.showError}
              icon={<DocIcon kind="income" />}
            />
            <ExtractedPanel empty={!hasApplicants} emptyText="Annual income and tax year appear here after the upload.">
              <IncomeTable applications={applications} onSaved={handleApplicationSaved} />
            </ExtractedPanel>
          </StepRow>

          <StepRow>
            <FileDropzone
              title="Appraisal"
              description="Reads the property addresses. Uploading again replaces the case's properties."
              disabled={!!step3Hint}
              disabledHint={step3Hint}
              doneLabel={hasProperties ? "Done" : undefined}
              busy={!!busy.appraisal}
              onUpload={handleAppraisal}
              onInvalid={toast.showError}
              icon={<DocIcon kind="appraisal" />}
            />
            <ExtractedPanel empty={!hasProperties} emptyText="Property addresses appear here after the upload.">
              <AppraisalFields properties={properties} />
            </ExtractedPanel>
          </StepRow>

          <StepRow>
            <FileDropzone
              title="Contract of Purchase and Sale (CPS)"
              description="Reads purchase price, deposit and the completion date."
              disabled={!!cpsHint}
              disabledHint={cpsHint}
              doneLabel={cpsDone ? "Done" : undefined}
              busy={!!busy.cps}
              onUpload={handleCps}
              onInvalid={toast.showError}
              icon={<DocIcon kind="cps" />}
            />
            <ExtractedPanel empty={false} emptyText="">
              <CpsFields
                properties={properties}
                completionDate={<CompletionDateField caseRow={caseRow} onSaved={setCaseRow} />}
              />
            </ExtractedPanel>
          </StepRow>
        </div>
      </StepSection>

      <section className="surface-warm flex flex-wrap items-center justify-between gap-6 p-6 sm:p-8">
        <div className="flex items-center gap-5">
          <SummaryIllustration className="hidden w-24 sm:block" />
          <div>
            <h2 className="text-base font-medium">Executive summary</h2>
            <p className="mt-0.5 max-w-sm text-sm text-[var(--color-muted)]">
              {hasApplicants
                ? "Every extracted field on one page, ready to download as a PDF."
                : "Upload the applications to build the summary."}
            </p>
          </div>
        </div>
        <Link
          href={"/cases/" + caseId + "/summary"}
          aria-disabled={!hasApplicants}
          className={"btn btn-primary btn-lg group " + (hasApplicants ? "" : "pointer-events-none opacity-35")}
        >
          Next: Summary
          <span className="transition-transform duration-150 group-hover:translate-x-0.5">→</span>
        </Link>
      </section>
    </div>
  );
}

// Numbered step heading with a check once the step is done.
function StepSection({
  number,
  title,
  subtitle,
  done,
  children,
}: {
  number: number;
  title: string;
  subtitle: string;
  done: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-5">
      <div className="flex items-start gap-3.5">
        <span
          className={
            "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-medium transition-colors duration-300 " +
            (done ? "bg-black text-white" : "bg-[var(--color-warm)] text-[var(--color-ink-2)] ring-1 ring-[var(--color-line)]")
          }
        >
          {done ? <CheckGlyph size={14} /> : number}
        </span>
        <div>
          <h2 className="headline">{title}</h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">{subtitle}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

// An upload card on the left and the fields extracted from it on the right.
function StepRow({ children }: { children: React.ReactNode }) {
  return <div className="grid items-stretch gap-4 lg:grid-cols-2">{children}</div>;
}
