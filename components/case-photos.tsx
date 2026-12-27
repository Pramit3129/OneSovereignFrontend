"use client";

// The broker's own property photos on the case page: the summary's photo tools, always in edit mode.
import { useState } from "react";

import { EditProvider } from "./summary/editable";
import { PropertyPhotos } from "./summary/photos";
import { usePictures } from "./summary/use-pictures";

// Captions put the new picture list in place themselves: there is nothing else to read again.
async function reloadNothing() {}

export function CasePhotos({ caseId, running }: { caseId: string; running: boolean }) {
  const pictures = usePictures(caseId);
  const [wasRunning, setWasRunning] = useState(running);

  // Reading the appraisal adds pictures, so the list is read again when a run ends.
  if (running !== wasRunning) {
    setWasRunning(running);
    if (!running) pictures.reload();
  }

  return (
    // data-edit-area: where an editor looks for another one's unsaved change.
    <section id="doc-photos" data-edit-area aria-labelledby="doc-photos-title" className="doc-group scroll-mt-28">
      <header className="doc-group-head">
        <div className="min-w-0">
          <h2 id="doc-photos-title" className="flex flex-wrap items-center gap-2 text-[17px] leading-[22px] font-semibold tracking-[-0.015em]">
            Property photos
            <span className="chip chip-muted">Optional</span>
          </h2>
          <p className="mt-1 text-[13px] leading-[18px] text-pretty text-[var(--color-muted)]">
            Your own photos of the property for the executive summary. Pictures are also taken from the appraisal when it is read.
          </p>
        </div>
      </header>
      <div className="p-[var(--group-inset)]">
        <EditProvider editing reload={reloadNothing}>
          <PropertyPhotos caseId={caseId} state={pictures} inCard />
        </EditProvider>
      </div>
    </section>
  );
}
