"use client";

// "Property photos": the pictures on the paper, and in edit mode everything to choose them.
import { useRef, useState } from "react";

import { deletePicture, errorMessage, extractPictures, setPictureOrder, updatePictureCaption, uploadPicture } from "@/lib/api";
import type { SummaryPicture } from "@/lib/types";

import { CAPTION_FIELD } from "../deal/fields";
import { useToast } from "../toast-provider";
import { Editable, focusUnsaved, UNSAVED_MESSAGE, useEditing } from "./editable";
import { SectionHeading } from "./parts";
import type { Pictures } from "./use-pictures";

// Same limits as the backend.
const MAX_SHOWN = 12;
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/png", "image/jpeg"];

// `inCard`: on the case page, which has its own heading and shows the upload box first.
export function PropertyPhotos({ caseId, state, inCard = false }: { caseId: string; state: Pictures; inCard?: boolean }) {
  const editing = useEditing();
  const toast = useToast();
  // What is being done right now; the other picture buttons wait for it.
  const [busy, setBusy] = useState<"saving" | "uploading" | "finding" | null>(null);
  const [dragging, setDragging] = useState(false);
  const section = useRef<HTMLElement>(null);
  // Pictures whose expired link was already asked for again, so a broken one cannot loop.
  const retried = useRef<string[]>([]);

  const pictures = state.pictures ?? [];
  const shown = pictures.filter((picture) => picture.position !== null);
  const others = pictures.filter((picture) => picture.position === null);
  const shownIds = shown.map((picture) => picture.pictureId);

  if (!editing && shown.length === 0) return null;

  // False when an open editor has unsaved changes, which moving the pictures would lose.
  function canChange() {
    if (busy) return false;
    if (focusUnsaved(section.current)) {
      toast.showError(UNSAVED_MESSAGE);
      return false;
    }
    return true;
  }

  async function change(request: () => Promise<SummaryPicture[]>) {
    if (!canChange()) return;
    setBusy("saving");
    try {
      state.setPictures(await request());
    } catch (error) {
      toast.showError(errorMessage(error));
    } finally {
      setBusy(null);
    }
  }

  // Says what came of it: after a minute, an unchanged page would look broken.
  async function find() {
    if (!canChange()) return;
    setBusy("finding");
    try {
      const found = await extractPictures(caseId);
      const before = pictures.map((picture) => picture.pictureId);
      const added = found.filter((picture) => !before.includes(picture.pictureId)).length;
      state.setPictures(found);
      if (added === 0) toast.showSuccess("No new pictures found in the appraisal.");
      else toast.showSuccess(added === 1 ? "1 picture found." : added + " pictures found.");
    } catch (error) {
      toast.showError(errorMessage(error));
    } finally {
      setBusy(null);
    }
  }

  function show(ids: string[]) {
    change(() => setPictureOrder(caseId, ids));
  }

  function move(index: number, step: number) {
    const ids = [...shownIds];
    const moved = ids[index];
    ids[index] = ids[index + step];
    ids[index + step] = moved;
    show(ids);
  }

  // One request per file, so each one that fails can be named.
  async function upload(files: File[]) {
    if (files.length === 0 || !canChange()) return;
    setBusy("uploading");
    const failed: string[] = [];
    let added = 0;
    for (const file of files) {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        failed.push(file.name + " (not a PNG or JPEG)");
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        failed.push(file.name + " (larger than 20 MB)");
        continue;
      }
      try {
        state.setPictures(await uploadPicture(caseId, file));
        added++;
      } catch (error) {
        failed.push(file.name + " (" + errorMessage(error) + ")");
      }
    }
    setBusy(null);
    if (added > 0) toast.showSuccess(added === 1 ? "1 picture uploaded." : added + " pictures uploaded.");
    if (failed.length > 0) toast.showError("Not uploaded: " + failed.join(", "));
  }

  // A signed link lasts 10 minutes: an old one fails, so the list is read again.
  function handleImageError(pictureId: string) {
    if (retried.current.includes(pictureId)) return;
    retried.current.push(pictureId);
    state.reload();
  }

  function handleImageLoad(pictureId: string) {
    retried.current = retried.current.filter((id) => id !== pictureId);
  }

  function image(picture: SummaryPicture) {
    return (
      // Signed links are not for the Next image optimizer.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={picture.url}
        alt={picture.caption ?? "Property photo"}
        onError={() => handleImageError(picture.pictureId)}
        onLoad={() => handleImageLoad(picture.pictureId)}
        className="h-40 w-full object-contain sm:h-56 print:h-56"
      />
    );
  }

  function caption(picture: SummaryPicture) {
    const record = {
      row: picture,
      fields: [CAPTION_FIELD],
      about: picture.caption ?? "this photo",
      save: async (changes: Record<string, unknown>) => {
        state.setPictures(await updatePictureCaption(caseId, picture.pictureId, changes.caption as string | null));
      },
    };
    return (
      <figcaption className="mt-1.5 text-center text-xs break-words text-[var(--color-muted)]">
        <Editable record={record} names={["caption"]} placeholder="Add caption">
          {picture.caption}
        </Editable>
      </figcaption>
    );
  }

  function deleteControl(picture: SummaryPicture) {
    if (picture.source !== "BROKER") return null;
    return <DeletePicture disabled={busy !== null} onConfirm={() => change(() => deletePicture(caseId, picture.pictureId))} />;
  }

  // Two per row. A row is one block, so a page break never splits a picture.
  const rows: SummaryPicture[][] = [];
  for (let index = 0; index < shown.length; index += 2) {
    rows.push(shown.slice(index, index + 2));
  }

  const shownPictures = (
    <div className="flex flex-col gap-4">
      {rows.map((row, rowIndex) => (
        <div key={rowIndex} className="grid break-inside-avoid grid-cols-2 gap-3 sm:gap-4">
          {row.map((picture, column) => {
            const index = rowIndex * 2 + column;
            const name = "photo " + (index + 1);
            return (
              <figure key={picture.pictureId} className="min-w-0">
                {image(picture)}
                {caption(picture)}
                {editing && (
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-1 print:hidden">
                    <button type="button" onClick={() => move(index, -1)} disabled={busy !== null || index === 0} aria-label={"Move " + name + " earlier"} className="btn btn-secondary btn-sm">
                      ←
                    </button>
                    <button type="button" onClick={() => move(index, 1)} disabled={busy !== null || index === shown.length - 1} aria-label={"Move " + name + " later"} className="btn btn-secondary btn-sm">
                      →
                    </button>
                    <button
                      type="button"
                      onClick={() => show(shownIds.filter((id) => id !== picture.pictureId))}
                      disabled={busy !== null}
                      aria-label={"Take " + name + " off the summary"}
                      className="btn btn-ghost btn-sm"
                    >
                      Take off
                    </button>
                    {deleteControl(picture)}
                  </div>
                )}
              </figure>
            );
          })}
        </div>
      ))}
    </div>
  );

  return (
    <section ref={section} className={(inCard ? "" : "mt-14 print:mt-8") + (shown.length === 0 ? " print:hidden" : "")}>
      {!inCard && <SectionHeading>Property photos</SectionHeading>}

      {!inCard && shownPictures}
      {editing && (
        <div className={(inCard ? "" : "mt-5 ") + "flex flex-col gap-5 print:hidden"}>
          {state.error && (
            <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-[#b3261e]">
              <span>The pictures could not be loaded: {state.error}</span>
              <span>
                <button type="button" onClick={state.reload} className="btn btn-secondary btn-sm">
                  Try again
                </button>
              </span>
            </div>
          )}
          {state.loading && <p className="text-sm text-[var(--color-muted)]">Loading pictures…</p>}

          <label
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              upload(Array.from(event.dataTransfer.files));
            }}
            className={
              "flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-dashed px-4 py-5 text-center text-sm focus-within:border-black " +
              (dragging ? "border-black bg-[var(--color-warm)]" : "border-[rgba(0,0,0,0.16)] hover:bg-[var(--color-warm-2)]")
            }
          >
            <input
              type="file"
              multiple
              accept="image/png,image/jpeg"
              disabled={busy !== null}
              className="sr-only"
              onChange={(event) => {
                upload(Array.from(event.target.files ?? []));
                // So the same file can be picked again.
                event.target.value = "";
              }}
            />
            <span className="font-medium">{busy === "uploading" ? "Uploading…" : "Upload photos"}</span>
            <span className="text-xs text-[var(--color-muted)]">Optional. Drop PNG or JPEG files here, or browse. 20 MB each.</span>
          </label>
          {inCard && shown.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-semibold">On the summary</h3>
              {shownPictures}
            </div>
          )}

          <div>
            <h3 className="text-sm font-semibold">More pictures</h3>
            {shown.length >= MAX_SHOWN && (
              <p className="mt-1 text-xs text-[var(--color-muted)]">The summary shows {MAX_SHOWN} at most. Take one off to add another.</p>
            )}
            {others.length === 0 ? (
              <p className="mt-1 text-sm text-[var(--color-muted)]">None.</p>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {others.map((picture) => (
                  <figure key={picture.pictureId} className="min-w-0">
                    {image(picture)}
                    {caption(picture)}
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => show([...shownIds, picture.pictureId])}
                        disabled={busy !== null || shown.length >= MAX_SHOWN}
                        aria-label={"Add " + (picture.caption ?? "this photo") + " to the summary"}
                        className="btn btn-secondary btn-sm"
                      >
                        Add
                      </button>
                      {deleteControl(picture)}
                    </div>
                  </figure>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={find} disabled={busy !== null} className="btn btn-secondary btn-sm">
              {busy === "finding" ? "Looking…" : "Find pictures in the appraisal"}
            </button>
            {busy === "finding" && (
              <span role="status" className="text-sm text-[var(--color-muted)]">
                Reading the appraisal, up to a minute…
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

// Asks in place before deleting one of the broker's own uploads.
function DeletePicture({ disabled, onConfirm }: { disabled: boolean; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} disabled={disabled} className="btn btn-danger btn-sm">
        Delete
      </button>
    );
  }
  return (
    <span
      role="group"
      aria-label="Confirm deleting the photo"
      onKeyDown={(event) => event.key === "Escape" && setAsking(false)}
      className="flex flex-wrap items-center justify-center gap-1 text-[13px] text-[#8f1e18]"
    >
      Delete for good?
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
        className="btn btn-danger btn-sm"
      >
        Delete
      </button>
      <button type="button" autoFocus onClick={() => setAsking(false)} className="btn btn-ghost btn-sm">
        Cancel
      </button>
    </span>
  );
}
