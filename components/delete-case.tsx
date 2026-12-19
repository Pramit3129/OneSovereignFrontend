"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { ApiError, deleteCase, errorMessage } from "@/lib/api";

import { useToast } from "./toast-provider";

/*
 * The case header's Delete button: a light pill beside "View summary" that turns red on hover while
 * the bin's lid lifts. Deleting a case can't be undone, so it asks first in a
 * modal that names the case and what goes with it. The native <dialog> gives the backdrop, focus
 * trap and Escape for free.
 */
export function DeleteCaseButton({
  caseId,
  caseName,
  applicantCount,
  propertyCount,
  disabled = false,
}: {
  caseId: string;
  caseName: string;
  applicantCount: number;
  propertyCount: number;
  disabled?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const dialog = useRef<HTMLDialogElement>(null);
  const [deleting, setDeleting] = useState(false);

  function open() {
    dialog.current?.showModal();
  }

  function close() {
    if (!deleting) dialog.current?.close();
  }

  async function confirm() {
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteCase(caseId);
    } catch (error) {
      // Already gone (another tab, another broker): the outcome is the same.
      if (!(error instanceof ApiError && error.code === "case_not_found")) {
        toast.showError(errorMessage(error));
        setDeleting(false);
        return;
      }
    }
    dialog.current?.close();
    toast.showSuccess(`"${caseName}" deleted.`);
    router.replace("/#cases");
  }

  const contents = [
    applicantCount > 0 && `${applicantCount === 1 ? "its applicant" : `its ${applicantCount} applicants`} with their credit scores, income and net worth`,
    propertyCount > 0 && (propertyCount === 1 ? "its property" : `its ${propertyCount} properties`),
  ].filter(Boolean);

  return (
    <>
      <button
        type="button"
        onClick={open}
        disabled={disabled}
        aria-label="Delete case"
        className="btn btn-secondary case-delete"
      >
        <TrashIcon />
        Delete
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="delete-case-title"
        aria-describedby="delete-case-text"
        // A click on the backdrop lands on the <dialog> itself.
        onClick={(event) => event.target === event.currentTarget && close()}
        onCancel={(event) => {
          if (deleting) event.preventDefault();
        }}
        className="confirm-dialog"
      >
        <div className="flex flex-col gap-5 p-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#fdf0ee] text-[#b3261e]">
            <TrashIcon size={18} still />
          </span>
          <div>
            <h2 id="delete-case-title" className="text-lg font-semibold tracking-[-0.01em] break-words">
              Delete this case?
            </h2>
            <p id="delete-case-text" className="mt-2 text-sm leading-6 text-[var(--color-muted)]">
              This permanently removes <span className="font-medium break-words text-[var(--color-ink)]">{caseName}</span>
              {contents.length > 0 ? ", " + contents.join(", and ") : ""}. It can&apos;t be undone.
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" autoFocus onClick={close} disabled={deleting} className="btn btn-secondary btn-sm">
              Cancel
            </button>
            <button
              type="button"
              onClick={confirm}
              disabled={deleting}
              className="btn btn-sm gap-2 bg-[#b3261e] text-white hover:bg-[#8f1e18] disabled:opacity-80"
            >
              {deleting && <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden="true" />}
              {deleting ? "Deleting…" : "Delete case"}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}

// Lid and bin are separate groups so the lid can tip open on hover. `still` turns the motion off
// (the icon inside the dialog).
function TrashIcon({ size = 14, still = false }: { size?: number; still?: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={still ? undefined : "trash-icon"}
    >
      <g className="trash-lid">
        <path d="M2.75 4.25h10.5M6.25 4.25V2.75h3.5v1.5" />
      </g>
      <g className="trash-bin">
        <path d="M4 4.25l.6 8.4a1 1 0 0 0 1 .93h4.8a1 1 0 0 0 1-.93l.6-8.4M6.75 7v4M9.25 7v4" />
      </g>
    </svg>
  );
}
