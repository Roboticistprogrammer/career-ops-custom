"use client";

import { useCallback, useEffect, useState } from "react";
import { NO_ANSWERS, readWarningAnswers, WARNING_ANSWERS_KEY, withWarningAnswer, type WarningAnswers, type WarningKind } from "@/lib/warning-answers.mjs";

/** The remembered answers to eligibility warnings, in step with other tabs. */
export function useWarningAnswers() {
  // Empty on the server and the first client render; the saved answers load after mount.
  const [answers, setAnswers] = useState<WarningAnswers>(NO_ANSWERS);
  useEffect(() => {
    const load = () => setAnswers(readWarningAnswers(() => localStorage));
    load();
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === WARNING_ANSWERS_KEY) load();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const answer = useCallback((kind: WarningKind, url: string, on: boolean) => {
    setAnswers((current) => withWarningAnswer(current, kind, url, on));
    // From storage, not from this tab's state: another tab may have answered since.
    try {
      localStorage.setItem(WARNING_ANSWERS_KEY, JSON.stringify(withWarningAnswer(readWarningAnswers(() => localStorage), kind, url, on)));
    } catch { /* storage blocked: the answer still holds until this page closes */ }
  }, []);
  return { answers, answer };
}
