"use client";

import { useEffect, useRef, useState } from "react";

import { errorMessage, listPictures } from "@/lib/api";
import type { SummaryPicture } from "@/lib/types";

export type Pictures = {
  // Null until the first answer.
  pictures: SummaryPicture[] | null;
  error: string | null;
  loading: boolean;
  setPictures: (pictures: SummaryPicture[]) => void;
  reload: () => void;
};

// The pictures load apart from the summary, so the paper shows even when they cannot.
export function usePictures(caseId: string): Pictures {
  const [pictures, setPictures] = useState<SummaryPicture[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Bumped to read the list again.
  const [round, setRound] = useState(0);
  // The list shown before belongs to the same case, so it stays while the new one is read.
  const request = useRef(0);

  useEffect(() => {
    const current = ++request.current;
    listPictures(caseId)
      .then((result) => {
        if (current !== request.current) return;
        setPictures(result);
        setError(null);
      })
      .catch((problem) => {
        if (current === request.current) setError(errorMessage(problem));
      });
  }, [caseId, round]);

  return {
    pictures,
    error,
    loading: pictures === null && error === null,
    setPictures: (list) => {
      // A list from a change is newer than one still on its way.
      request.current++;
      setPictures(list);
      setError(null);
    },
    reload: () => setRound((value) => value + 1),
  };
}
