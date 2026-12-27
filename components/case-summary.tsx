"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { CaseSidebar } from "@/components/case-outline";
import { ApiError, errorMessage, getExecutiveSummary } from "@/lib/api";
import { DEAL_TYPE_LABELS, formatTaxYear, PURCHASE_TYPE_LABELS } from "@/lib/format";
import type { ExecutiveSummary, LoanType } from "@/lib/types";
import summaryPhoto from "@/public/images/summary-home-evening.jpg";

import { BorrowerTable } from "./summary/borrower-table";
import { ConstructionDetails } from "./summary/construction-details";
import { ConstructionRefinanceDetails } from "./summary/construction-refinance-details";
import { Cover } from "./summary/cover";
import { EditProvider, focusUnsaved, UNSAVED_MESSAGE } from "./summary/editable";
import { General } from "./summary/general";
import { Mark } from "./summary/parts";
import { PropertyPhotos } from "./summary/photos";
import { PropertyDetails } from "./summary/property-details";
import { PurchaseDetails } from "./summary/purchase-details";
import { isConstructionTemplate } from "./summary/records";
import { RefinanceDetails } from "./summary/refinance-details";
import { type Pictures, usePictures } from "./summary/use-pictures";
import { useToast } from "./toast-provider";

// The page follows the broker's Word templates for an executive summary, one per loan type: a cover
// page, General information, the loan type's own details, Property details and Borrower information.
// Every figure comes from the backend. A value the case does not hold yet reads "Not set" in edit mode
// and is left out of the view paper, which is the one that prints.

// What differs between the four templates.
const DETAILS: Record<LoanType, (props: { summary: ExecutiveSummary }) => React.ReactNode> = {
  PURCHASE: PurchaseDetails,
  REFINANCE: RefinanceDetails,
  CONSTRUCTION: ConstructionDetails,
  CONSTRUCTION_REFINANCE: ConstructionRefinanceDetails,
};

const PROPERTY_ATTACHMENTS: Record<LoanType, string> = {
  PURCHASE: "Contract of Purchase and Sale with Addendums, Appraisal",
  REFINANCE: "Appraisal, Mortgage Statements",
  CONSTRUCTION: "Contract of Purchase and Sale with Addendums, Appraisal, Construction Budget, Builder History",
  CONSTRUCTION_REFINANCE: "Appraisal, Mortgage Statements, Construction Budget, Builder History",
};

export function CaseSummary() {
  const params = useParams<{ caseId: string }>();
  const caseId = params.caseId;
  const router = useRouter();
  // Edit mode lives in the address, so "Edit summary" on the case page can open the page in it.
  const editing = useSearchParams().get("edit") === "1";
  const toast = useToast();
  const paper = useRef<HTMLDivElement>(null);
  const pictures = usePictures(caseId);

  const [summary, setSummary] = useState<ExecutiveSummary | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getExecutiveSummary(caseId)
      .then((result) => {
        if (!cancelled) setSummary(result);
      })
      .catch((error) => {
        if (cancelled) return;
        if (error instanceof ApiError && (error.code === "case_not_found" || error.code === "invalid_id")) {
          setLoadError("Case not found.");
        } else {
          setLoadError(errorMessage(error));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [caseId]);

  // The browser uses the page title as the default PDF file name.
  useEffect(() => {
    if (!summary) return;
    const previous = document.title;
    document.title = `${summary.case.caseName} - Executive summary`;
    return () => {
      document.title = previous;
    };
  }, [summary]);

  async function reload() {
    setSummary(await getExecutiveSummary(caseId));
  }

  function setEditing(on: boolean) {
    if (!on && focusUnsaved(paper.current)) {
      toast.showError(UNSAVED_MESSAGE);
      return;
    }
    router.replace("/cases/" + caseId + "/summary" + (on ? "?edit=1" : ""), { scroll: false });
  }

  // The PDF waits for the pictures: each is loaded, or has failed, or 10 seconds passed.
  async function download() {
    const images = Array.from(paper.current?.querySelectorAll("img") ?? []);
    const loaded = Promise.all(images.map((image) => image.decode().catch(() => undefined)));
    const timeout = new Promise((resolve) => setTimeout(resolve, 10_000));
    await Promise.race([loaded, timeout]);
    window.print();
  }

  if (loadError) {
    return (
      <Desk caseId={caseId}>
        <div className="paper mx-auto flex max-w-[52rem] flex-col items-start gap-4 px-6 py-10 sm:px-14">
          <p className="text-red-700">{loadError}</p>
          <Link href="/cases" className="btn btn-secondary btn-sm">
            Back to cases
          </Link>
        </div>
      </Desk>
    );
  }

  if (!summary) {
    return (
      <Desk caseId={caseId}>
        <PaperSkeleton />
      </Desk>
    );
  }

  const caseRow = summary.case;

  // Two layers. The paper in the middle is the document: it is exactly what prints, so it holds
  // only the figures and the OneSovereign mark. Everything around it (sidebar, toolbar, cover photo,
  // the desk) is the app, and is hidden from the PDF.
  return (
    <Desk caseId={caseId} caseName={caseRow.caseName} cover>
      <div className="summary-toolbar sticky top-14 z-20 -mx-4 mb-8 flex items-center gap-3 lg:mb-14 px-4 py-2.5 sm:-mx-8 sm:px-8 lg:top-0 print:hidden">
        <Link
          href={"/cases/" + caseId}
          className="group flex min-w-0 items-center gap-2 rounded-full py-1.5 pr-3 pl-2 text-sm text-[var(--color-ink-2)] transition-colors hover:bg-black/5"
        >
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true" className="shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5">
            <path d="M10 3.5 5.5 8l4.5 4.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="truncate font-medium">{caseRow.caseName}</span>
          <span className="hidden text-[var(--color-faint)] sm:inline">/ Executive summary</span>
        </Link>
        <span className="ml-auto hidden text-xs text-[var(--color-muted)] sm:inline">
          {editing ? "Click an outlined value to change it" : "A4 PDF · what you see below"}
        </span>
        <button
          type="button"
          onClick={() => setEditing(!editing)}
          aria-label={editing ? undefined : "Edit summary"}
          className="btn btn-secondary btn-sm ml-auto shrink-0 sm:ml-0"
        >
          {editing ? (
            "Done"
          ) : (
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
              <path d="M10.5 2.5 13.5 5.5 5.5 13.5H2.5v-3z M9 4l3 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>
        <button type="button" onClick={download} disabled={pictures.loading} className="btn btn-primary btn-sm group shrink-0">
          <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true" className="transition-transform duration-200 group-hover:translate-y-px">
            <path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Download PDF
        </button>
      </div>

      {/* In edit mode the screen shows every field, so a second paper, the view one, is what prints. */}
      <div ref={paper}>
        <EditProvider editing={editing} reload={reload}>
          <div className={editing ? "print:hidden" : undefined}>
            <Paper caseId={caseId} summary={summary} pictures={pictures} />
          </div>
        </EditProvider>
        {editing && (
          <div className="hidden print:block">
            <Paper caseId={caseId} summary={summary} pictures={pictures} />
          </div>
        )}
      </div>

      {!editing && (
        <p className="mt-5 flex items-center justify-center gap-2 text-xs text-[var(--color-muted)] print:hidden">
          <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
            <path d="M4 1.75h5.5L12.5 4.75v9.5h-8.5z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M9.25 1.75v3.25h3.25" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
          </svg>
          The sheet above is exactly what the PDF contains.
        </p>
      )}
    </Desk>
  );
}

// The document itself. It reads edit mode from the EditProvider around it; without one it is the view.
function Paper({ caseId, summary, pictures }: { caseId: string; summary: ExecutiveSummary; pictures: Pictures }) {
  const caseRow = summary.case;
  const Details = DETAILS[summary.template];

  // The income wording only counts the applicants who have an income.
  const withIncome = summary.applicants.filter((applicant) => applicant.annualIncome !== null);
  const hasIncome = withIncome.length > 0;
  const taxYears = Array.from(new Set(withIncome.flatMap((applicant) => (applicant.taxYear === null ? [] : [applicant.taxYear])))).sort();
  const incomeSource = taxYears.length === 1 ? formatTaxYear(taxYears[0]) : "T1 / NOA";

  const dealChips: string[] = [];
  if (caseRow.dealType) dealChips.push(DEAL_TYPE_LABELS[caseRow.dealType]);
  if (caseRow.purchaseType === "ASSIGNMENT") dealChips.push(PURCHASE_TYPE_LABELS.ASSIGNMENT);

  const generatedOn = new Date().toLocaleDateString("en-CA", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <article className="paper rise-in mx-auto flex max-w-[52rem] flex-col px-6 pt-8 pb-10 sm:px-14 sm:pt-12 sm:pb-12">
      {/* In the PDF the general information follows straight on from the cover, so the first page is
          not left half empty. */}
      <Cover summary={summary} generatedOn={generatedOn} chips={dealChips} />
      <General summary={summary} />
      <Details summary={summary} />
      <PropertyDetails properties={summary.properties} construction={isConstructionTemplate(summary.template)} />
      <PropertyPhotos caseId={caseId} state={pictures} />
      <BorrowerTable applicants={summary.applicants} assignment={caseRow.purchaseType === "ASSIGNMENT"} />

      {/* Kept together, so the footer never lands alone on a last page. */}
      <div className="break-inside-avoid">
        <section className="mt-10 break-inside-avoid text-sm print:mt-6 print:text-xs">
          <p className="font-medium">
            Attachments:
          </p>
          <ul className="mt-2 flex flex-col gap-1 text-[var(--color-ink-2)]">
            <li>Client Specific Details – {hasIncome ? "Applications, ID, PNW and Notice of Assessments" : "Applications, ID and PNW"}</li>
            {caseRow.companyName && <li>Company Details – Incorporation Documents and Org Chart</li>}
            {summary.properties.length > 0 && <li>Property Details – {PROPERTY_ATTACHMENTS[summary.template]}</li>}
          </ul>
        </section>

        <footer className="mt-12 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-t border-[var(--color-line)] pt-5 text-xs leading-5 text-[var(--color-muted)] print:mt-8 print:pt-3">
          <div className="max-w-md">
            <p className="print:hidden">
              <span className="font-medium text-[var(--color-ink-2)]">CONFIDENTIAL INFORMATION.</span> This transmission and any
              associated attachments are only for the use of the intended individuals.
            </p>
            <p className="mt-1 print:mt-0">
              Figures from the uploaded documents and the broker&apos;s entries.
              {hasIncome && " Annual income is line 15000 total income from the " + incomeSource + "."}
            </p>
          </div>
          <span className="flex items-center gap-1.5 text-[var(--color-ink-2)]">
            Prepared with <Mark small />
          </span>
        </footer>
      </div>
    </article>
  );
}

// The app around the paper: the cases sidebar, a warm desk and, on screen only, the cover photo.
function Desk({
  caseId,
  caseName,
  cover = false,
  children,
}: {
  caseId: string;
  caseName?: string;
  cover?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="lg:grid lg:min-h-screen lg:grid-cols-[16.5rem_minmax(0,1fr)] print:block">
      <CaseSidebar caseId={caseId} caseName={caseName} active="summary" />
      <div className="summary-desk relative min-w-0 px-4 pb-24 sm:px-8 print:bg-none print:p-0">
        {cover && (
          <div aria-hidden="true" className="summary-cover pointer-events-none absolute inset-x-0 top-0 h-96 overflow-hidden print:hidden">
            <Image src={summaryPhoto} alt="" fill loading="eager" placeholder="blur" sizes="(min-width: 1024px) 80vw, 100vw" className="object-cover object-[50%_58%]" />
          </div>
        )}
        <div className={"relative " + (cover ? "" : "pt-10 lg:pt-14 print:pt-0")}>{children}</div>
      </div>
    </div>
  );
}

function PaperSkeleton() {
  return (
    <div className="paper mx-auto flex max-w-[52rem] flex-col gap-6 px-6 py-10 sm:px-14" aria-label="Loading summary">
      <div className="flex justify-between border-b border-[var(--color-line)] pb-5">
        <span className="skeleton h-6 w-32" />
        <span className="skeleton h-6 w-24" />
      </div>
      <span className="skeleton h-12 w-64" />
      <span className="skeleton h-5 w-80" />
      <span className="skeleton h-24 w-full" />
      <span className="skeleton h-64 w-full" />
    </div>
  );
}
