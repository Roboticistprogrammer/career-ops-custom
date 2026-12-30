"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Coins, RotateCcw, X } from "lucide-react";
import { usePipeline } from "@/components/pipeline/pipeline-provider";
import { useT } from "@/components/i18n-provider";
import { useWarningAnswers } from "@/components/warning-answers";
import { queueInboxSkip } from "@/lib/inbox-skip-client.mjs";
import { jobResultTargets } from "@/lib/job-result-actions.mjs";
import { estimateRunCost, formatRunCostEstimate } from "@/lib/run-cost-estimate.mjs";
import { canEvaluateAnyway, newerRunOf, stoppedRunsOf } from "@/lib/warning-answers.mjs";
import { useJobs, type Job } from "./job-store";

const buttonClass = "inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover disabled:opacity-50 max-sm:min-h-[44px]";

// The user's answer to a stopped evaluation: go ahead, or drop the posting.
// Going ahead spends tokens, so its cost sits beside the button.
export function StopActions({ job }: { job: Job }) {
  const t = useT();
  const router = useRouter();
  const { jobs, startJob, removeJob } = useJobs();
  const { applications, inbox, loading, refetch } = usePipeline();
  const { answer } = useWarningAnswers();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const chain = useRef(new Map<string, Promise<void>>());
  // This page is "not found" once its run is gone, so the runs go when the page does.
  const removeOnLeave = useRef<string[]>([]);
  useEffect(() => () => { for (const id of removeOnLeave.current) removeJob(id); }, [removeJob]);

  const estimate = useMemo(() => estimateRunCost(jobs, "evaluate", 1, job.evaluationSections), [jobs, job.evaluationSections]);
  const newerRun = newerRunOf(jobs, job);
  const { skipUrl } = jobResultTargets(job, applications, inbox);

  const evaluateAnyway = () => {
    if (!job.input) return;
    answer("dealbreaker", job.input, true);
    const id = startJob({ title: job.title, subtitle: job.subtitle, kind: "evaluate", input: job.input, page: job.page, evaluationSections: job.evaluationSections, evaluateAnyway: true });
    if (id) router.push(`/jobs/${id}`);
  };
  const drop = async () => {
    setBusy(true);
    setError("");
    try {
      if (skipUrl) await queueInboxSkip(chain.current, skipUrl, true);
      // Skipping settles every stop of this posting; dismissing only drops this one.
      removeOnLeave.current = skipUrl ? [job.id, ...stoppedRunsOf(jobs, job)] : [job.id];
      refetch();
      router.push("/pipeline?tab=INBOX");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("Could not save the change. Please try again."));
      setBusy(false);
    }
  };

  return (
    <>
      {newerRun ? (
        <Link href={`/jobs/${newerRun}`} className={buttonClass}>{t("Open the newer run")}</Link>
      ) : canEvaluateAnyway(job) && (
        <button type="button" onClick={evaluateAnyway} disabled={busy} title={t("Runs the full evaluation and notes in the report that you overrode this rule. Your rules stay as they are.")} className={buttonClass}>
          <RotateCcw className="size-4" aria-hidden="true" /> {t("Evaluate anyway")}
          <span className="inline-flex items-center gap-1 text-xs font-normal text-muted">
            <Coins className="size-3.5 text-brand-text" aria-hidden="true" /> {formatRunCostEstimate(estimate, t("uses your tokens"))}
          </span>
        </button>
      )}
      <button
        type="button"
        onClick={() => void drop()}
        disabled={busy || loading}
        title={skipUrl ? t("Marks the posting skipped in your inbox and removes this run") : t("The posting is not waiting in your inbox. This removes the run.")}
        className={buttonClass}
      >
        <X className="size-4" aria-hidden="true" /> {skipUrl ? t("Skip this posting") : t("Dismiss")}
      </button>
      {error && <p role="alert" className="basis-full text-sm text-red-700 dark:text-red-400">{error}</p>}
    </>
  );
}
