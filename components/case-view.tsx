"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import {
  ApiError,
  deleteApplication,
  errorMessage,
  getCase,
  listApplications,
  listFinancialRecords,
  listProperties,
} from "@/lib/api";
import {
  dealLabels,
  DOCUMENT_TYPE_LABELS,
  formatCadWhole,
  formatUtcDate,
  formatUtcDateLong,
  LOAN_TYPE_LABELS,
  loanTypeOf,
  sumAmounts,
  valuationAmount,
} from "@/lib/format";
import { LOAN_DOCUMENTS, type LoanDocument } from "@/lib/loan-documents";
import { failureMessages } from "@/lib/pipeline-errors";
import type { Application, Case, DocumentType, FinancialRecord, PipelineStep, Property as PropertyRow } from "@/lib/types";
import closingDoodle from "@/public/illustrations/doodles/closing.svg";
import emptyDoodle from "@/public/illustrations/doodles/empty-cases.svg";
import readerDoodle from "@/public/illustrations/doodles/hero-reader.svg";

import { BorrowerPanel } from "./borrower-panel";
import { CaseSidebar } from "./case-outline";
import { CaseStatus, DocumentsOverview, type KeyFigure, KeyFigures, type OverviewRow } from "./case-overview";
import {
  type CaseSectionId,
  goToSection,
  orderLinks,
  SECTION_LABELS,
  sectionClick,
  SectionHeader,
  type SectionLink,
  sectionOf,
  SectionStrip,
  type SubLink,
  useLocationHash,
  useSectionOrder,
} from "./case-sections";
import { CompletionDateField } from "./completion-date-field";
import { DealDetails } from "./deal/deal-details";
import { LoanFigures } from "./deal/loan-figures";
import { CloseCaseButton } from "./close-case";
import { DeleteCaseButton } from "./delete-case";
import { type DocState, DocumentBlock } from "./document-block";
import { DocumentRequests } from "./document-requests";
import { DocumentsBoard } from "./documents-board";
import { PersonDot } from "./extracted-panels";
import { type CaseValues, ExtractedValues } from "./extracted-values";
import { type DocKind, Doodle } from "./landing-art";
import { hasLoanValues } from "./loan-extracted-values";
import { LoanTypeSelect } from "./loan-type-select";
import { Arrow, glideTo } from "./motion";
import { PreviewDialog } from "./preview-dialog";
import { useToast } from "./toast-provider";
import { useCaseDocuments } from "./use-case-documents";
import { useSummary } from "./use-summary";

export function CaseView() {
  const params = useParams<{ caseId: string }>();
  const caseId = params.caseId;
  const toast = useToast();

  const [caseRow, setCaseRow] = useState<Case | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [financialRecords, setFinancialRecords] = useState<FinancialRecord[]>([]);
  const [properties, setProperties] = useState<PropertyRow[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  // The blocks whose files are being sent and read right now.
  const [busy, setBusy] = useState<Partial<Record<DocumentType, boolean>>>({});
  const [previewId, setPreviewId] = useState<string | null>(null);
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

  const documents = useCaseDocuments(caseId, handleRunFinished);
  const { summary, error: summaryError } = useSummary(caseId, caseRow, properties, applications);

  // The open section lives in the URL hash. Waits for the documents too, like the page below.
  const hash = useLocationHash();
  // The broker's own order of the sections (the sidebar sorts by it too).
  const sectionOrder = useSectionOrder();
  const ready = !!caseRow && (!!documents.data || !!documents.loadError);
  const shownHash = useRef<string | null>(null);

  // A new section starts at its top; "#doc-credit" glides to that block and unfolds it. The first
  // render keeps the browser's own scroll position, except when it opens a block.
  useEffect(() => {
    if (!ready) return;
    const previous = shownHash.current;
    if (previous === hash) return;
    shownHash.current = hash;
    if (hash.startsWith("doc-")) {
      requestAnimationFrame(() => glideTo(hash));
    } else if (previous !== null) {
      window.scrollTo({ top: 0 });
    }
  }, [hash, ready]);

  // Opens a section or a document block. The open one again just returns to its top; the open
  // block again glides back to it.
  function navigate(target: string) {
    if (target === hash && target.startsWith("doc-")) {
      glideTo(target);
      return;
    }
    if (target === hash || (target === "overview" && hash === "")) {
      window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      return;
    }
    goToSection(target);
  }

  // Next.js hides a left page instead of unmounting it: a modal must not stay open in it.
  useLayoutEffect(() => () => setPreviewId(null), []);

  // Reads back what a run wrote, then says how it went.
  async function handleRunFinished(steps: PipelineStep[]) {
    try {
      const [loadedCase, loadedApplications, loadedRecords, loadedProperties] = await Promise.all([
        getCase(caseId),
        listApplications(caseId),
        listFinancialRecords(caseId),
        listProperties(caseId),
      ]);
      setCaseRow(loadedCase);
      setApplications(loadedApplications);
      setFinancialRecords(loadedRecords);
      setProperties(loadedProperties);
    } catch (error) {
      toast.showError("The documents were read, but the case could not be refreshed: " + errorMessage(error));
    }

    const read: string[] = [];
    for (const step of steps) {
      if (step.status === "DONE") read.push(DOCUMENT_TYPE_LABELS[step.type]);
    }
    for (const message of failureMessages(steps)) toast.showError(message);
    if (read.length > 0) toast.showSuccess("Read: " + read.join(", ") + ".");
  }

  // Stores a block's files, then reads that one type. True when it was read.
  async function uploadAndRead(type: DocumentType, files: File[], onStored: (file: File) => void) {
    if (documents.running) {
      toast.showError("Documents are being read. Wait for it to finish, then try again.");
      return false;
    }
    setBusy((current) => ({ ...current, [type]: true }));
    try {
      await documents.upload(type, files, onStored);
      const result = await documents.run("one", type);
      return result?.steps.find((step) => step.type === type)?.status === "DONE";
    } catch (error) {
      toast.showError(errorMessage(error));
      return false;
    } finally {
      setBusy((current) => ({ ...current, [type]: false }));
    }
  }

  function handleApplicationSaved(updated: Application) {
    setApplications((current) =>
      current.map((application) => (application.applicationId === updated.applicationId ? updated : application)),
    );
  }

  function handlePropertySaved(updated: PropertyRow) {
    setProperties((current) => current.map((property) => (property.propertyId === updated.propertyId ? updated : property)));
  }

  // The documents of a case depend on its loan type.
  function handleLoanTypeSaved(updated: Case) {
    setCaseRow(updated);
    documents.refresh();
  }

  async function handleDeleteApplicants() {
    // Confirmed in place by <DeleteApplicants> before this runs.
    if (deletingApplicants) return;

    setDeletingApplicants(true);
    try {
      for (const application of applications) {
        await deleteApplication(application.applicationId);
      }
      toast.showSuccess("Applicants deleted. Run the applications again, or upload new ones.");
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
      await documents.refresh();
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
          <Link href="/cases" className="btn btn-primary group mt-6">
            Back to cases <Arrow />
          </Link>
        </div>
      </Shell>
    );
  }

  // Waits for the documents too: without them a placeholder applicant would look read for a moment.
  if (!caseRow || !ready) {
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
  const anyUploadRunning = Object.values(busy).some(Boolean) || documents.running;
  // A refinance has no purchase contract: the backend refuses the CPS upload.
  const isRefinance = caseRow.transactionType === "REFINANCE";
  const data = documents.data;
  const isAssignment = caseRow.purchaseType === "ASSIGNMENT";
  // The loan type has its own row, with a select.
  const deal = dealLabels(caseRow).filter((label) => label !== LOAN_TYPE_LABELS[loanTypeOf(caseRow)]);
  // Only the ones the backend lists for this loan type.
  const loanDocuments = LOAN_DOCUMENTS.filter((document) => data?.steps.some((step) => step.type === document.type));

  // Every document after the applications only needs the applicants. The net worth statement is
  // optional, so nothing waits for it.
  const step2Hint = hasApplicants ? undefined : "Upload the applications (step 1) first.";

  let cpsHint = step2Hint;
  if (!cpsHint && !hasProperties) cpsHint = "Upload the appraisal first.";

  const creditDone = applications.some((application) => application.creditScore !== null);
  const incomeDone = applications.some((application) => application.annualIncome !== null);

  function stepOfType(type: DocumentType) {
    return data?.steps.find((step) => step.type === type);
  }

  function hasStored(type: DocumentType) {
    return !!data?.documents.some((item) => item.type === type);
  }

  // Approving a request adds a placeholder applicant, so applicants alone do not mean the
  // application was read. Cases from before documents were stored have no files and no step.
  const applicationStatus = stepOfType("APPLICATION")?.status ?? null;
  const oldCase = !hasStored("APPLICATION") && applicationStatus === null && !data?.borrower;
  const applicationsDone = hasApplicants && (applicationStatus === "DONE" || oldCase);

  // Approving also copies the city, price and deposit from the chat, so on a borrower's case
  // these two only count as done once their document was read.
  function wasRead(type: DocumentType) {
    return !data?.borrower || stepOfType(type)?.status === "DONE";
  }
  const appraisalDone = hasProperties && wasRead("APPRAISAL");
  const hasPrice = properties.some((property) => property.purchasePrice !== null);
  const priceRead = hasPrice && wasRead("PURCHASE_CONTRACT");
  // The chat never gives a completion date, so one on the case was read or typed by the broker.
  const cpsDone = priceRead || caseRow.completionDate !== null;
  const contractNote = priceRead || !hasPrice ? "From the contract" : "From the borrower's chat";

  // Progress across the required documents, for the header and the outline. The net worth
  // statement is optional and does not count.
  const step2Required = isRefinance ? [creditDone, incomeDone, appraisalDone] : [creditDone, incomeDone, appraisalDone, cpsDone];
  const step2Count = step2Required.filter(Boolean).length;
  const documentsTotal = 1 + step2Required.length;
  const documentsDone = (applicationsDone ? 1 : 0) + step2Count;
  const summaryHref = "/cases/" + caseId + "/summary";

  function isBusy(type: DocumentType) {
    return !!busy[type] || stepOfType(type)?.status === "RUNNING";
  }

  function stateOf(type: DocumentType, done: boolean, lockedHint?: string): DocState {
    if (isBusy(type)) return "busy";
    if (lockedHint) return "locked";
    return done ? "done" : "todo";
  }

  // In the order the backend guide lists the uploads.
  const outline: DocRow[] = [
    { id: "doc-applications", label: "Mortgage applications", short: "Applications", step: 1, state: stateOf("APPLICATION", applicationsDone) },
    { id: "doc-credit", label: "Credit bureau", short: "Credit", step: 2, state: stateOf("CREDIT_BUREAU", creditDone, step2Hint) },
    { id: "doc-income", label: "T1 / NOA", short: "T1 / NOA", step: 2, state: stateOf("ANNUAL_INCOME", incomeDone, step2Hint) },
    {
      id: "doc-pnw",
      label: "Personal net worth",
      short: "Net worth",
      step: 2,
      optional: true,
      state: stateOf("NET_WORTH", hasPnw, step2Hint),
    },
    { id: "doc-appraisal", label: "Appraisal", short: "Appraisal", step: 2, state: stateOf("APPRAISAL", appraisalDone, step2Hint) },
  ];
  if (!isRefinance) {
    outline.push({ id: "doc-cps", label: "Purchase contract", short: "Contract", step: 2, state: stateOf("PURCHASE_CONTRACT", cpsDone, cpsHint) });
  }

  function loanHint(document: LoanDocument) {
    return document.needsProperties ? cpsHint : step2Hint;
  }

  for (const document of loanDocuments) {
    const done = stepOfType(document.type)?.status === "DONE";
    outline.push({
      id: document.id,
      label: document.title,
      short: document.short,
      step: 2,
      optional: true,
      state: stateOf(document.type, done, loanHint(document)),
    });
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
  // What an unfinished row says when files are already stored for it.
  function storedNote(type: DocumentType) {
    if (!hasStored(type)) return undefined;
    return stepOfType(type)?.status === "FAILED" ? "Failed to read" : "Needs reading";
  }
  const values: Record<string, { value?: string; note: string }> = {
    "doc-applications": {
      value:
        applications.length < caseRow.noOfApplicant
          ? `${applications.length} of ${caseRow.noOfApplicant} applicants`
          : applications.length <= 2
            ? applications.map((application) => application.name).join(" and ")
            : `${applications.length} applicants`,
      note: storedNote("APPLICATION") ?? "Not uploaded",
    },
    "doc-pnw": {
      value:
        totalNetWorth === null
          ? undefined
          : financialRecords.length === 1
            ? `${formatCadWhole(totalNetWorth)} ${financialRecords[0].netWorthType === "COMBINED" ? "combined" : "individual"}`
            : `${formatCadWhole(totalNetWorth)} · ${financialRecords.length} statements`,
      note: waitingFor ?? storedNote("NET_WORTH") ?? "Optional",
    },
    "doc-credit": {
      value: scores.length <= 2 ? scores.join(" · ") : `${Math.min(...scores)}–${Math.max(...scores)}`,
      note: waitingFor ?? storedNote("CREDIT_BUREAU") ?? "Not uploaded",
    },
    "doc-income": {
      value:
        totalIncome === null
          ? undefined
          : `${formatCadWhole(totalIncome)}${taxYears.length > 0 ? " · " + (taxYears.length === 1 ? taxYears[0] : `${taxYears[0]}–${taxYears[taxYears.length - 1]}`) : ""}`,
      note: waitingFor ?? storedNote("ANNUAL_INCOME") ?? "Not uploaded",
    },
    "doc-appraisal": {
      value: hasProperties ? properties[0].proposedAddress + (properties.length > 1 ? ` +${properties.length - 1}` : "") : undefined,
      note: waitingFor ?? storedNote("APPRAISAL") ?? "Not uploaded",
    },
    "doc-cps": {
      value:
        totalPrice !== null
          ? formatCadWhole(totalPrice)
          : caseRow.completionDate
            ? "Completes " + formatUtcDate(caseRow.completionDate)
            : undefined,
      note: waitingFor ?? storedNote("PURCHASE_CONTRACT") ?? (hasProperties ? "Not uploaded" : "Waiting for appraisal"),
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
  const TYPES: Record<string, DocumentType> = {
    "doc-applications": "APPLICATION",
    "doc-pnw": "NET_WORTH",
    "doc-credit": "CREDIT_BUREAU",
    "doc-income": "ANNUAL_INCOME",
    "doc-appraisal": "APPRAISAL",
    "doc-cps": "PURCHASE_CONTRACT",
  };
  const mortgages = properties.flatMap((property) => property.existingMortgages);
  const monthlyRent = sumAmounts(properties.map((property) => property.monthlyRent));
  const loanValues: Partial<Record<DocumentType, string | undefined>> = {
    MORTGAGE_STATEMENT: mortgages.length > 0 ? `${mortgages.length} mortgage${mortgages.length === 1 ? "" : "s"}` : undefined,
    RENT_SCHEDULE: monthlyRent === null ? undefined : `${formatCadWhole(monthlyRent)} a month`,
    CONSTRUCTION_BUDGET:
      caseRow.constructionBudget.length > 0 ? `${caseRow.constructionBudget.length} budget line${caseRow.constructionBudget.length === 1 ? "" : "s"}` : undefined,
    BUILDER_BIO: caseRow.builderProjects.length > 0 ? `${caseRow.builderProjects.length} past project${caseRow.builderProjects.length === 1 ? "" : "s"}` : undefined,
  };
  for (const document of loanDocuments) {
    values[document.id] = {
      value: loanValues[document.type],
      note: waitingFor ?? storedNote(document.type) ?? "Optional",
    };
    KINDS[document.id] = document.kind;
    TYPES[document.id] = document.type;
  }

  // The optional net worth statement never asks to be uploaded next, nor does one already stored.
  const nextId = outline.find((item) => item.state === "todo" && !item.optional && !hasStored(TYPES[item.id]))?.id;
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
          note: properties.length > 1 && totalPrice !== null ? `${properties.length} properties` : contractNote,
        },
        {
          label: "Deposit",
          value: totalDeposit,
          note:
            totalDeposit !== null && totalPrice
              ? `${((totalDeposit / totalPrice) * 100).toFixed(1)}% of the price`
              : contractNote,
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

  const extracted: CaseValues = {
    caseRow,
    applications,
    applicationsDone,
    appraisalDone,
    cpsDone,
    financialRecords,
    properties,
    onApplicationSaved: handleApplicationSaved,
    onCaseSaved: setCaseRow,
  };
  // Looked up by id on every render, so a move or delete shows in the open preview.
  const previewItem = data?.documents.find((item) => item.documentId === previewId);

  // The sections of this case. The borrower's only exists when the case came from the chatbot.
  const hasBorrower = !!data?.borrower;
  const available: CaseSectionId[] = ["overview", "documents", "files", ...(hasBorrower ? (["borrower"] as const) : []), "deal"];
  const { section, target } = sectionOf(hash, available);
  const fileCount = data ? data.documents.filter((item) => item.type !== "CONSENT").length : 0;
  const failedStep = !!data?.steps.some((step) => step.status === "FAILED");
  const waitingStep = !!data && !data.running && data.steps.some((step) => step.needsRun);
  const allRead = documentsDone === documentsTotal;
  // The documents listed under "Documents" in the sidebar: every document of the case, required or
  // optional, whatever the borrower is asked for. Its count is over that whole list, so it reads
  // "0/7" beside seven documents; the case's own readiness still counts the required ones only.
  const documentLinks: SubLink[] = outline.map((item) => ({ id: item.id, label: item.label, state: item.state, optional: item.optional }));
  const listedDone = outline.filter((item) => item.state === "done").length;
  const links: SectionLink[] = [
    { id: "overview", label: SECTION_LABELS.overview },
    {
      id: "documents",
      label: SECTION_LABELS.documents,
      hint: `${listedDone}/${outline.length}`,
      complete: listedDone === outline.length,
      children: documentLinks,
    },
    {
      id: "files",
      label: SECTION_LABELS.files,
      hint: fileCount > 0 ? String(fileCount) : undefined,
      attention: failedStep ? "A file could not be read" : waitingStep ? "Files waiting to be read" : undefined,
    },
    ...(hasBorrower
      ? [{ id: "borrower" as const, label: SECTION_LABELS.borrower, attention: data?.consent ? undefined : "Waiting for consent" }]
      : []),
    { id: "deal", label: SECTION_LABELS.deal },
    { id: "summary", label: SECTION_LABELS.summary, disabled: !hasApplicants },
  ];
  const base = "/cases/" + caseRow.caseId;
  function hrefFor(id: SectionLink["id"]) {
    if (id === "summary") return summaryHref;
    return id === "overview" ? base : base + "#" + id;
  }

  const documentsError = documents.loadError && !data && (
    <p className="card mt-8 flex flex-wrap items-center gap-3 px-4 py-3 text-sm text-[#b3261e]">
      <span className="min-w-0 flex-1">Stored documents could not be loaded: {documents.loadError}</span>
      <button type="button" onClick={documents.refresh} className="btn btn-secondary btn-sm">
        Try again
      </button>
    </p>
  );

  return (
    <Shell
      sidebar={
        <CaseSidebar
          caseId={caseRow.caseId}
          caseName={caseRow.caseName}
          links={links}
          active={section}
          activeDocument={section === "documents" ? target : null}
          progress={{ done: documentsDone, total: documentsTotal }}
          onNavigate={navigate}
        />
      }
      strip={<SectionStrip links={orderLinks(links, sectionOrder)} active={section} hrefFor={hrefFor} onNavigate={navigate} />}
      topbar={
        <CaseTopBar
          caseName={caseRow.caseName}
          section={section === "overview" ? null : SECTION_LABELS[section]}
          overviewHref={base}
          onOverview={sectionClick("overview", navigate)}
        >
          {/* Phones keep the bar for the breadcrumb and the summary. */}
          <span className="hidden sm:contents">
            <CaseStatus read={documentsDone} total={documentsTotal} busy={anyUploadRunning} />
          </span>
          <Link
            href={summaryHref}
            aria-disabled={!hasApplicants}
            tabIndex={hasApplicants ? undefined : -1}
            className={"btn btn-primary btn-sm group " + (hasApplicants ? "" : "pointer-events-none opacity-35")}
          >
            <SummaryIcon />
            <span className="hidden sm:inline">View summary</span>
            <span className="sm:hidden">Summary</span>
          </Link>
        </CaseTopBar>
      }
    >
      {/* Every section stays mounted, so picked files and unsaved deal values survive a switch. */}
      <div hidden={section !== "overview"} className="section-in">
        <header>
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
            <h1 className="case-title min-w-0 break-words">{caseRow.caseName}</h1>
            <div className="flex items-center gap-2 pt-1.5">
              <span className="sm:hidden">
                <CaseStatus read={documentsDone} total={documentsTotal} busy={anyUploadRunning} />
              </span>
              <CloseCaseButton caseRow={caseRow} disabled={anyUploadRunning} onSaved={setCaseRow} />
              <DeleteCaseButton
                caseId={caseRow.caseId}
                caseName={caseRow.caseName}
                applicantCount={applications.length}
                propertyCount={properties.length}
                disabled={anyUploadRunning || deletingApplicants}
              />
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
            <Property label="Loan type" icon={<DealIcon />}>
              <LoanTypeSelect caseRow={caseRow} disabled={anyUploadRunning} onSaved={handleLoanTypeSaved} />
            </Property>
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

        <KeyFigures figures={figures} className="mt-10" />
        <DocumentsOverview rows={overview} onOpen={navigate} className="mt-12" />

        <section
          aria-labelledby="summary-cta-title"
          className="mt-12 flex flex-col gap-5 rounded-[16px] border border-[var(--color-frame)] p-5 sm:flex-row sm:items-center sm:p-6"
        >
          <div className="doodle-hover w-20 shrink-0">
            <Doodle src={allRead ? closingDoodle : readerDoodle} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="eyebrow">Executive summary</p>
            <h2 id="summary-cta-title" className="mt-1 text-[17px] font-semibold tracking-[-0.01em]">
              {allRead
                ? hasPnw
                  ? "All documents are read."
                  : "All required documents are read."
                : `${documentsDone} of ${documentsTotal} required documents read.`}
            </h2>
            <p className="mt-1 text-sm text-[var(--color-muted)]">
              {hasApplicants
                ? "Every extracted field on one page, ready to download as a PDF."
                : "Upload the applications to build the summary."}
            </p>
          </div>
          <Link
            href={summaryHref}
            aria-disabled={!hasApplicants}
            tabIndex={hasApplicants ? undefined : -1}
            className={"btn btn-primary group shrink-0 self-start sm:self-center " + (hasApplicants ? "" : "pointer-events-none opacity-35")}
          >
            View summary <Arrow />
          </Link>
        </section>
      </div>

      <div hidden={section !== "documents"} className="section-in">
        <SectionHeader
          id="documents-title"
          title="Documents"
          description="Drop files on a document to add and read them. Earlier files are kept and read together. Open a document to see what was read."
          actions={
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
          }
        />
        {documentsError}

        <StepLabel number={1} done={applicationsDone} text="Who is applying. Everything else is matched to these names." />
        <DocumentBlock
          id="doc-applications"
          summary={values["doc-applications"].value}
          bulk={bulk}
          initiallyOpen={nextId === "doc-applications"}
          kind="applications"
          title="Mortgage applications"
          description={`Reads the applicant names${isAssignment ? ", and who is the assignor and the assignee" : ""}. Expects ${caseRow.noOfApplicant} applicant${caseRow.noOfApplicant === 1 ? "" : "s"}; a spouse only named on the form is left out.`}
          done={applicationsDone}
          unread={hasStored("APPLICATION")}
          busy={isBusy("APPLICATION")}
          onUpload={(files, onStored) => uploadAndRead("APPLICATION", files, onStored)}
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
          {hasApplicants && <ExtractedValues type="APPLICATION" values={extracted} />}
        </DocumentBlock>

        <StepLabel
          number={2}
          done={step2Count === step2Required.length}
          text={`Credit, income, net worth and property, in any order. ${step2Count} of ${step2Required.length} done; net worth is optional.`}
        />
        <div className="doc-list">
          <DocumentBlock
            id="doc-credit"
            summary={values["doc-credit"].value}
            bulk={bulk}
            initiallyOpen={nextId === "doc-credit"}
            kind="credit"
            title="Credit bureau"
            description="Reads each applicant's credit score (Equifax, TransUnion)."
            done={creditDone}
            lockedHint={step2Hint}
            unread={hasStored("CREDIT_BUREAU")}
            busy={isBusy("CREDIT_BUREAU")}
            onUpload={(files, onStored) => uploadAndRead("CREDIT_BUREAU", files, onStored)}
            onInvalid={toast.showError}
            emptyText="Credit scores appear here after the upload."
          >
            {creditDone && <ExtractedValues type="CREDIT_BUREAU" values={extracted} />}
          </DocumentBlock>

          <DocumentBlock
            id="doc-income"
            summary={values["doc-income"].value}
            bulk={bulk}
            initiallyOpen={nextId === "doc-income"}
            kind="income"
            title="T1 / NOA"
            description="Reads line 15000 total income. Newest tax year wins; an NOA wins over a T1 for the same year."
            done={incomeDone}
            lockedHint={step2Hint}
            unread={hasStored("ANNUAL_INCOME")}
            busy={isBusy("ANNUAL_INCOME")}
            onUpload={(files, onStored) => uploadAndRead("ANNUAL_INCOME", files, onStored)}
            onInvalid={toast.showError}
            emptyText="Annual income and tax year appear here after the upload."
          >
            {hasApplicants && <ExtractedValues type="ANNUAL_INCOME" values={extracted} />}
          </DocumentBlock>

          <DocumentBlock
            id="doc-pnw"
            summary={values["doc-pnw"].value}
            bulk={bulk}
            initiallyOpen={false}
            kind="pnw"
            title="Personal net worth"
            optional
            description="Reads each statement's net worth, if the borrower provides one."
            done={hasPnw}
            lockedHint={step2Hint}
            unread={hasStored("NET_WORTH")}
            busy={isBusy("NET_WORTH")}
            onUpload={(files, onStored) => uploadAndRead("NET_WORTH", files, onStored)}
            onInvalid={toast.showError}
            emptyText="Net worth per statement appears here after the upload. The case and its summary work without it."
          >
            {hasPnw && <ExtractedValues type="NET_WORTH" values={extracted} />}
          </DocumentBlock>

          <DocumentBlock
            id="doc-appraisal"
            summary={values["doc-appraisal"].value}
            bulk={bulk}
            initiallyOpen={nextId === "doc-appraisal"}
            kind="appraisal"
            title="Appraisal"
            description="Reads the property addresses, the valuations and the property details."
            done={appraisalDone}
            lockedHint={step2Hint}
            unread={hasStored("APPRAISAL")}
            busy={isBusy("APPRAISAL")}
            onUpload={(files, onStored) => uploadAndRead("APPRAISAL", files, onStored)}
            onInvalid={toast.showError}
            emptyText="Property addresses and the valuation appear here after the upload."
          >
            {hasProperties && <ExtractedValues type="APPRAISAL" values={extracted} />}
          </DocumentBlock>

          {!isRefinance && (
            <DocumentBlock
              id="doc-cps"
              summary={values["doc-cps"].value}
              bulk={bulk}
              initiallyOpen={nextId === "doc-cps"}
              kind="cps"
              title="Contract of Purchase and Sale"
              description="Reads the purchase price, the deposit and the completion date."
              done={cpsDone}
              lockedHint={cpsHint}
              unread={hasStored("PURCHASE_CONTRACT")}
              busy={isBusy("PURCHASE_CONTRACT")}
              onUpload={(files, onStored) => uploadAndRead("PURCHASE_CONTRACT", files, onStored)}
              onInvalid={toast.showError}
            >
              <ExtractedValues type="PURCHASE_CONTRACT" values={extracted} />
            </DocumentBlock>
          )}

          {loanDocuments.map((document) => (
            <DocumentBlock
              key={document.type}
              id={document.id}
              summary={values[document.id].value}
              bulk={bulk}
              initiallyOpen={false}
              kind={document.kind}
              title={document.title}
              optional
              description={document.description}
              done={stepOfType(document.type)?.status === "DONE"}
              lockedHint={loanHint(document)}
              unread={hasStored(document.type)}
              busy={isBusy(document.type)}
              onUpload={(files, onStored) => uploadAndRead(document.type, files, onStored)}
              onInvalid={toast.showError}
              emptyText={document.emptyText}
            >
              {/* Nothing at all when there is nothing, so the block shows its empty text. */}
              {hasLoanValues(document.type, caseRow, properties) && <ExtractedValues type={document.type} values={extracted} />}
            </DocumentBlock>
          ))}
        </div>
      </div>

      <div hidden={section !== "files"} className="section-in">
        {data ? (
          <DocumentsBoard documents={documents} data={data} onPreview={setPreviewId} />
        ) : (
          <SectionHeader title={SECTION_LABELS.files} description="Every stored file, grouped by what it is for." />
        )}
        {documentsError}
      </div>

      {data?.borrower && (
        <div hidden={section !== "borrower"} className="section-in">
          <SectionHeader
            id="borrower-title"
            title="Borrower"
            description="Who they are, the links to send them, and what to ask them for."
          />
          <BorrowerPanel data={data} onPreview={setPreviewId} />
          <DocumentRequests data={data} onSave={documents.saveRequests} />
        </div>
      )}

      <div hidden={section !== "deal"} className="section-in">
        <SectionHeader
          id="deal-title"
          title="Deal details"
          description={
            "Everything a " +
            LOAN_TYPE_LABELS[loanTypeOf(caseRow)].toLowerCase() +
            " loan uses. Type or correct any value: the loan and LTV are worked out again from what is saved."
          }
        />
        <div className="mt-8 flex flex-col gap-12">
          {summaryError && <p className="text-sm text-[#b3261e]">The loan could not be calculated: {summaryError}</p>}
          {summary && <LoanFigures summary={summary} />}
          <DealDetails
            caseRow={caseRow}
            properties={properties}
            applications={applications}
            onCaseSaved={setCaseRow}
            onPropertySaved={handlePropertySaved}
            onApplicationSaved={handleApplicationSaved}
          />
        </div>
      </div>

      {data && previewItem && (
        <PreviewDialog
          key={previewItem.documentId}
          item={previewItem}
          data={data}
          values={extracted}
          onMove={documents.move}
          onClose={() => setPreviewId(null)}
        />
      )}
    </Shell>
  );
}

// A document of the case, as the overview and the sections list it.
type DocRow = { id: string; label: string; short: string; step: number; state: DocState; optional?: boolean };

// The case workspace, as in the hero mockup: the sidebar (with the logo) on the left, the page on
// the right under a slim bar that says where you are. Below lg there is no sidebar: the top header
// takes over, and the sections become a strip of pills.
function Shell({
  sidebar,
  topbar,
  strip,
  children,
}: {
  sidebar: React.ReactNode;
  topbar?: React.ReactNode;
  strip?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="lg:grid lg:min-h-screen lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      {sidebar}
      <div className="min-w-0">
        {strip}
        {topbar}
        <div className={"px-6 pb-24 lg:px-12 xl:px-16 " + (topbar ? "pt-6 sm:pt-8 lg:pt-10" : "pt-10 lg:pt-14")}>
          <div className="mx-auto max-w-[52rem]">{children}</div>
        </div>
      </div>
    </div>
  );
}

// Where you are (Cases / case / section) and what you can always do: the case's state and its
// summary. On desktop it stays at the top as a light, translucent bar; a hairline appears once the
// page scrolls under it.
function CaseTopBar({
  caseName,
  section,
  overviewHref,
  onOverview,
  children,
}: {
  caseName: string;
  section: string | null;
  overviewHref: string;
  onOverview: (event: React.MouseEvent) => void;
  children: React.ReactNode;
}) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let frame = 0;
    function update() {
      frame = 0;
      setScrolled(window.scrollY > 4);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
    };
  }, []);

  return (
    <div data-scrolled={scrolled} className="case-topbar z-20 lg:sticky lg:top-0 print:hidden">
      <div className="flex h-12 items-center justify-between gap-4 px-6 lg:px-5">
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-0.5 text-sm text-[var(--color-muted)]">
          <Link href="/cases" className="crumb shrink-0">
            Cases
          </Link>
          <span className="text-[var(--color-faint)]" aria-hidden="true">
            /
          </span>
          {section ? (
            <>
              <a href={overviewHref} onClick={onOverview} className="crumb min-w-0 truncate">
                {caseName}
              </a>
              <span className="text-[var(--color-faint)]" aria-hidden="true">
                /
              </span>
              <span aria-current="page" className="shrink-0 px-1.5 text-[var(--color-ink)]">
                {section}
              </span>
            </>
          ) : (
            <span aria-current="page" className="min-w-0 truncate px-1.5 text-[var(--color-ink)]">
              {caseName}
            </span>
          )}
        </nav>
        <div className="flex shrink-0 items-center gap-2">{children}</div>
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
    <div className="mt-10 flex items-center gap-2.5 border-b border-[var(--color-line)] pb-2.5">
      <span
        className={
          "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-medium transition-colors duration-300 " +
          (done ? "bg-[var(--color-ink)] text-white" : "bg-[var(--color-warm)] text-[var(--color-ink-2)] ring-1 ring-[var(--color-line)]")
        }
      >
        {done ? (
          <svg key="done" viewBox="0 0 16 16" width="10" height="10" fill="none" aria-hidden="true" className="pop-in">
            <path className="check-draw" d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          number
        )}
      </span>
      <p className="min-w-0 text-[13px]">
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
