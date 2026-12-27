"use client";

import { useEffect, useRef, useState } from "react";

import {
  deleteDocument,
  errorMessage,
  getCaseDocuments,
  moveDocument,
  runPipeline,
  saveDocumentRequests,
  uploadDocument,
} from "@/lib/api";
import type { CaseDocuments, CustomRequestDraft, DocumentRequest, DocumentType, PipelineMode, PipelineStep } from "@/lib/types";

const RUNNING_POLL_MS = 2000;
const IDLE_POLL_MS = 15000;

export type CaseDocumentsState = ReturnType<typeof useCaseDocuments>;

// The steps that finished since `before` was read: the ones this run produced.
function finishedSteps(before: CaseDocuments | null, after: CaseDocuments): PipelineStep[] {
  const finished: PipelineStep[] = [];
  for (const step of after.steps) {
    if (step.status !== "DONE" && step.status !== "FAILED") continue;
    const old = before?.steps.find((item) => item.type === step.type);
    if (old && old.status !== "RUNNING" && old.finishedAt === step.finishedAt) continue;
    finished.push(step);
  }
  return finished;
}

// A case's stored documents: loading, polling, and everything that changes them.
// `onRunFinished` is called once each time a pipeline run ends.
export function useCaseDocuments(caseId: string, onRunFinished: (steps: PipelineStep[]) => Promise<void>) {
  const [data, setData] = useState<CaseDocuments | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const dataRef = useRef<CaseDocuments | null>(null);
  const runningRef = useRef(false);
  // What the steps looked like when the current run began.
  const beforeRunRef = useRef<CaseDocuments | null>(null);
  // Resolved when the current run ends.
  const waitersRef = useRef<((result: CaseDocuments | null) => void)[]>([]);
  // Responses can arrive out of order: each GET is numbered, and older ones are dropped.
  const sentRef = useRef(0);
  const appliedRef = useRef(0);
  const changingRef = useRef(0);
  // False once the page has moved on: late responses are then ignored.
  const aliveRef = useRef(true);
  const finishRef = useRef(onRunFinished);

  useEffect(() => {
    finishRef.current = onRunFinished;
  });

  function show(next: CaseDocuments) {
    dataRef.current = next;
    setData(next);
  }

  function resolveWaiters(result: CaseDocuments | null) {
    const waiters = waitersRef.current;
    waitersRef.current = [];
    for (const resolve of waiters) resolve(result);
  }

  async function finishRun(result: CaseDocuments) {
    await finishRef.current(finishedSteps(beforeRunRef.current, result));
    resolveWaiters(result);
  }

  function receive(next: CaseDocuments) {
    const wasRunning = runningRef.current;
    runningRef.current = next.running;
    // A run started elsewhere (another tab): remember where it started.
    if (!wasRunning && next.running) beforeRunRef.current = dataRef.current ?? next;
    show(next);
    setLoadError(null);
    if (wasRunning && !next.running) finishRun(next);
  }

  // Failed polls stay silent; only the very first load reports its error.
  async function refresh() {
    sentRef.current += 1;
    const number = sentRef.current;
    try {
      const next = await getCaseDocuments(caseId);
      if (!aliveRef.current) return;
      if (number <= appliedRef.current || changingRef.current > 0) return;
      appliedRef.current = number;
      receive(next);
    } catch (error) {
      if (!aliveRef.current) return;
      if (!dataRef.current) setLoadError(errorMessage(error));
    }
  }

  // Runs one change. Anything read before or during it is out of date, so it is ignored.
  async function change<T>(send: () => Promise<T>): Promise<T> {
    changingRef.current += 1;
    try {
      return await send();
    } finally {
      changingRef.current -= 1;
      sentRef.current += 1;
      appliedRef.current = sentRef.current;
    }
  }

  useEffect(() => {
    aliveRef.current = true;
    runningRef.current = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is only set after the request returns
    refresh();
    return () => {
      aliveRef.current = false;
      resolveWaiters(null);
    };
    // refresh only reads caseId and refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId]);

  const running = data?.running ?? false;

  useEffect(() => {
    const timer = setInterval(
      () => {
        if (running || document.visibilityState === "visible") refresh();
      },
      running ? RUNNING_POLL_MS : IDLE_POLL_MS,
    );
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId, running]);

  // Starts a run and resolves when it has ended. Throws when the backend refuses to start it.
  async function run(mode: PipelineMode, type?: DocumentType): Promise<CaseDocuments | null> {
    const before = dataRef.current;
    try {
      await change(() => runPipeline(caseId, mode, type));
    } catch (error) {
      // Refused, perhaps because another run is going: show that now, not at the next poll.
      refresh();
      throw error;
    }
    // The page was left while starting: nobody is waiting, and nothing here will poll.
    if (!aliveRef.current) return null;
    beforeRunRef.current = before;
    runningRef.current = true;
    if (dataRef.current) show({ ...dataRef.current, running: true });
    const ended = new Promise<CaseDocuments | null>((resolve) => waitersRef.current.push(resolve));
    refresh();
    return ended;
  }

  // Stores the files one by one, telling `onStored` about each. Throws on the first failure.
  async function upload(type: DocumentType, files: File[], onStored?: (file: File) => void) {
    try {
      for (const file of files) {
        await uploadDocument(caseId, type, file);
        onStored?.(file);
      }
    } finally {
      await refresh();
    }
  }

  function setFiling(documentId: string, type: DocumentType, customRequestId: string | null) {
    const current = dataRef.current;
    if (!current) return;
    const documents = current.documents.map((item) => (item.documentId === documentId ? { ...item, type, customRequestId } : item));
    show({ ...current, documents });
  }

  // Shown as moved at once, and put back if the backend says no. Returns the error message, if any.
  async function move(documentId: string, type: DocumentType): Promise<string | null> {
    const item = dataRef.current?.documents.find((document) => document.documentId === documentId);
    // A file in one of the broker's own fields is typed OTHER, and can still be moved to plain "Other".
    if (!item || (item.type === type && !item.customRequestId)) return null;
    setFiling(documentId, type, null);
    let problem: string | null = null;
    try {
      await change(() => moveDocument(caseId, documentId, type));
    } catch (error) {
      setFiling(documentId, item.type, item.customRequestId);
      problem = errorMessage(error);
    }
    await refresh();
    return problem;
  }

  async function remove(documentId: string) {
    try {
      await change(() => deleteDocument(caseId, documentId));
    } finally {
      await refresh();
    }
  }

  async function saveRequests(requests: DocumentRequest[], customRequests?: CustomRequestDraft[]) {
    await change(() => saveDocumentRequests(caseId, requests, customRequests));
    await refresh();
  }

  return { caseId, data, loadError, running, refresh, run, upload, move, remove, saveRequests };
}
