"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { createCase, errorMessage, listCases } from "@/lib/api";
import { formatUtcDate } from "@/lib/format";
import type { Case } from "@/lib/types";

import { EmptyCasesIllustration, HeroIllustration } from "./illustrations";
import { useToast } from "./toast-provider";

export function CaseList() {
  const router = useRouter();
  const toast = useToast();

  const [cases, setCases] = useState<Case[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [caseName, setCaseName] = useState("");
  const [noOfApplicant, setNoOfApplicant] = useState("1");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    listCases()
      .then(setCases)
      .catch((error) => setLoadError(errorMessage(error)));
  }, []);

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creating) return;

    const name = caseName.trim();
    const count = Number(noOfApplicant);
    if (name.length === 0) {
      toast.showError("Enter a case name.");
      return;
    }
    if (!Number.isInteger(count) || count < 1) {
      toast.showError("Number of applicants must be a whole number of at least 1.");
      return;
    }

    setCreating(true);
    try {
      const created = await createCase(name, count);
      toast.showSuccess("Case created.");
      router.push("/cases/" + created.caseId);
    } catch (error) {
      toast.showError(errorMessage(error));
      setCreating(false);
    }
  }

  return (
    <div className="flex flex-col gap-20">
      <section className="grid items-center gap-10 md:grid-cols-[1.1fr_1fr]">
        <div className="rise-in flex flex-col gap-5">
          <span className="chip w-fit">
            <span className="chip-dot text-[var(--color-art-green)]" />
            Mortgage document extraction
          </span>
          <h1 className="display">Every file in the case, read for you.</h1>
          <p className="max-w-md text-lg leading-7 text-[var(--color-muted)]">
            Create a case, drop in the applications, net worth, credit, income and property documents, and get
            an executive summary ready to share.
          </p>
        </div>
        <div className="rise-in w-full max-w-[480px] justify-self-center overflow-hidden rounded-3xl bg-[#fbf4e6] pt-6 [animation-delay:80ms]">
          <HeroIllustration className="block w-full" />
        </div>
      </section>

      <section className="surface-warm rise-in p-6 sm:p-8 [animation-delay:120ms]">
        <div className="mb-5">
          <h2 className="text-base font-medium">Start a new case</h2>
          <p className="text-sm text-[var(--color-muted)]">You&apos;ll upload its documents step by step next.</p>
        </div>
        <form onSubmit={handleCreate} className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-[16rem] flex-1 flex-col gap-1.5 text-sm">
            <span className="font-medium text-[var(--color-ink-2)]">Case name</span>
            <input
              value={caseName}
              onChange={(event) => setCaseName(event.target.value)}
              placeholder="e.g. Moreno purchase"
              className="input"
            />
          </label>
          <label className="flex w-44 flex-col gap-1.5 text-sm">
            <span className="font-medium text-[var(--color-ink-2)]">Number of applicants</span>
            <input
              type="number"
              min={1}
              step={1}
              value={noOfApplicant}
              onChange={(event) => setNoOfApplicant(event.target.value)}
              className="input"
            />
          </label>
          <button type="submit" disabled={creating} className="btn btn-primary btn-lg">
            {creating ? (
              <>
                <Spinner /> Creating…
              </>
            ) : (
              <>Create case →</>
            )}
          </button>
        </form>
      </section>

      <section className="flex flex-col gap-5">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="headline">Cases</h2>
            <p className="mt-1 text-sm text-[var(--color-muted)]">Open a case to keep uploading or view its summary.</p>
          </div>
          {cases !== null && cases.length > 0 && (
            <span className="chip">
              {cases.length} case{cases.length === 1 ? "" : "s"}
            </span>
          )}
        </div>

        {loadError && (
          <p className="card px-4 py-3 text-sm text-[#b3261e]">{loadError}</p>
        )}

        {!loadError && cases === null && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading cases">
            {[0, 1, 2].map((index) => (
              <div key={index} className="card flex flex-col gap-3 p-5">
                <div className="skeleton h-4 w-2/3" />
                <div className="skeleton h-3 w-1/3" />
              </div>
            ))}
          </div>
        )}

        {cases !== null && cases.length === 0 && (
          <div className="frame flex flex-col items-center gap-3 px-6 py-12 text-center">
            <EmptyCasesIllustration className="w-44" />
            <p className="font-medium">No cases yet</p>
            <p className="max-w-xs text-sm text-[var(--color-muted)]">
              Create your first case above to start extracting documents.
            </p>
          </div>
        )}

        {cases !== null && cases.length > 0 && (
          <ul className="stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cases.map((row, index) => (
              <li key={row.caseId} style={{ "--i": index } as React.CSSProperties}>
                <Link
                  href={"/cases/" + row.caseId}
                  className="card lift group flex h-full flex-col gap-4 p-5 active:scale-[0.99]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--color-warm)] text-sm font-medium">
                      {row.caseName.trim().charAt(0).toUpperCase() || "C"}
                    </span>
                    <span className="text-[var(--color-faint)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--color-ink)]">
                      →
                    </span>
                  </div>
                  <div>
                    <p className="truncate font-medium">{row.caseName}</p>
                    <p className="mt-1 text-sm text-[var(--color-muted)]">
                      {row.noOfApplicant} applicant{row.noOfApplicant === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="mt-auto flex items-center gap-2 border-t border-[var(--color-line)] pt-3 text-xs text-[var(--color-muted)]">
                    <span>Completion</span>
                    <span className="font-medium text-[var(--color-ink-2)]">{formatUtcDate(row.completionDate)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Spinner() {
  return <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />;
}
