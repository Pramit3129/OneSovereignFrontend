"use client";

import { DocArt, type DocKind } from "./landing-art";
import { Reveal } from "./motion";

// The six uploads of a case (see case-view.tsx) and what is read from each.
const DOCUMENTS: { kind: DocKind; title: string; text: string; fields: string[] }[] = [
  {
    kind: "applications",
    title: "Applications",
    text: "Every applicant's name, so later documents land on the right person. On an assignment, who is the assignor and the assignee.",
    fields: ["Applicant names", "Assignment role"],
  },
  {
    kind: "credit",
    title: "Credit bureau",
    text: "Each applicant's credit score, from Equifax or TransUnion.",
    fields: ["Credit score"],
  },
  {
    kind: "income",
    title: "T1 / NOA",
    text: "Line 15000 total income, taken from the newest tax year.",
    fields: ["Line 15000", "Tax year"],
  },
  {
    kind: "pnw",
    title: "Personal net worth",
    text: "Optional. The net worth on each statement, and who a combined statement covers.",
    fields: ["Net worth", "Combined or individual"],
  },
  {
    kind: "appraisal",
    title: "Appraisal",
    text: "The proposed and legal address of each property, and its appraised value.",
    fields: ["Proposed address", "Legal address", "Appraised value"],
  },
  {
    kind: "cps",
    title: "Purchase contract",
    text: "Purchase price, deposit and completion date from the CPS. Not used for a refinance.",
    fields: ["Price", "Deposit", "Completion date"],
  },
];

export function LandingDocuments() {
  return (
    <section id="documents" className="mt-36 scroll-mt-24 sm:mt-44">
      <Reveal>
        <p className="eyebrow">Documents</p>
        <h2 className="section-title mt-3 max-w-[14ch]">Six documents in. One summary out.</h2>
        <p className="lede mt-5 max-w-xl">
          Each upload fills in its own fields. Check them, then download the summary as a PDF.
        </p>
      </Reveal>

      <ul className="mt-16 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
        {DOCUMENTS.map((document, index) => (
          <li key={document.kind}>
            <Reveal index={index % 3} className="h-full">
              <div id={"doc-" + document.kind} className="doc-item group -mx-4 h-full scroll-mt-28 rounded-[16px] px-4 py-6 transition-colors duration-200 hover:bg-[var(--color-warm-2)]">
                <div className="transition-transform duration-500 ease-[var(--ease-spring)] group-hover:-translate-y-1 group-hover:-rotate-3">
                  <DocArt kind={document.kind} size={56} />
                </div>
                <h3 className="mt-5 text-base font-medium">{document.title}</h3>
                <p className="mt-1.5 max-w-sm leading-6 text-[var(--color-muted)]">{document.text}</p>
                <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={"Read from " + document.title}>
                  {document.fields.map((field) => (
                    <li key={field} className="chip">
                      {field}
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}
