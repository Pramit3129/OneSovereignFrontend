"use client";

import { useToast } from "./toast-provider";

// A link to hand to the borrower: what it is, where it goes, and a button that copies it.
export function CopyLink({ label, url }: { label: string; url: string }) {
  const toast = useToast();

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast.showSuccess(label + " copied.");
    } catch {
      toast.showError("Could not copy. Select the text instead.");
    }
  }

  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium">{label}</p>
        <p className="truncate text-xs text-[var(--color-muted)] select-all">{url}</p>
      </div>
      <button type="button" onClick={copy} aria-label={"Copy " + label.toLowerCase()} className="btn btn-secondary btn-sm shrink-0">
        Copy
      </button>
    </div>
  );
}
