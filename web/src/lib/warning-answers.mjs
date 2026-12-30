/**
 * The user's own answers to a posting's eligibility warnings, remembered per
 * posting in this browser.
 *
 * Two answers, kept apart on purpose:
 * - `location`: the inbox's location flag was read and dismissed. It only hides
 *   the flag, and never lets an evaluation past a rule.
 * - `dealbreaker`: the evaluation stopped at one of the user's hard rules, and
 *   they chose to go ahead. Later runs of that posting carry the answer.
 *
 * Only a dealbreaker takes a plain yes. An agency stop needs the agency's name,
 * and a closed or unreadable posting needs a live link or the job text, so
 * "evaluate anyway" is not an answer to those.
 */
import { normalizeUrl } from "./core/url-key.mjs";
import { evaluationGateForJob, evaluationNeedsReview } from "./job-gate.mjs";

export const WARNING_ANSWERS_KEY = "career-ops:warning-answers";
/** Per answer, newest last. Bounds the stored list, not what the user may answer. */
const MAX_POSTINGS = 500;

/** @typedef {"location" | "dealbreaker"} WarningKind */
/** @typedef {{ location: string[], dealbreaker: string[] }} WarningAnswers */

/** @type {WarningAnswers} */
export const NO_ANSWERS = Object.freeze({ location: [], dealbreaker: [] });

// Tracking tags do not make another posting. `local:jds/…` has no URL key, so it is its own.
const postingKey = (url) => (typeof url === "string" ? normalizeUrl(url) || url : "");

/**
 * @param {unknown} raw the stored JSON
 * @returns {WarningAnswers}
 */
export function parseWarningAnswers(raw) {
  let stored = null;
  try { stored = typeof raw === "string" ? JSON.parse(raw) : null; } catch { /* unreadable: no answers */ }
  const list = (kind) => (Array.isArray(stored?.[kind]) ? stored[kind].filter((key) => typeof key === "string" && key) : []);
  return { location: list("location"), dealbreaker: list("dealbreaker") };
}

/**
 * Reading `window.localStorage` itself throws when storage is blocked, so the
 * caller passes a function and a blocked read is "no answers".
 * @param {() => Pick<Storage, "getItem">} storage
 * @returns {WarningAnswers}
 */
export function readWarningAnswers(storage) {
  try { return parseWarningAnswers(storage().getItem(WARNING_ANSWERS_KEY)); } catch { return NO_ANSWERS; }
}

/**
 * @param {WarningAnswers} answers
 * @param {WarningKind} kind
 * @param {string | undefined} url
 */
export function hasWarningAnswer(answers, kind, url) {
  const key = postingKey(url);
  return key !== "" && answers[kind].includes(key);
}

/**
 * @param {WarningAnswers} answers
 * @param {WarningKind} kind
 * @param {string} url
 * @param {boolean} on false takes the answer back
 * @returns {WarningAnswers}
 */
export function withWarningAnswer(answers, kind, url, on) {
  const key = postingKey(url);
  if (!key) return answers;
  const rest = answers[kind].filter((item) => item !== key);
  return { ...answers, [kind]: on ? [...rest, key].slice(-MAX_POSTINGS) : rest };
}

/**
 * Whether "evaluate anyway" answers this stopped run. A run that already carried
 * the answer and stopped again is not asked the same question twice.
 * @param {object | undefined} job
 */
export function canEvaluateAnyway(job) {
  return evaluationGateForJob(job)?.reason === "dealbreaker" && Boolean(job.input) && job.evaluateAnyway !== true;
}

/**
 * Whether the user has already answered this stop, so its posting can be scored again.
 * @param {object | undefined} job
 * @param {WarningAnswers} answers
 */
export function stopAnswered(job, answers) {
  return canEvaluateAnyway(job) && hasWarningAnswer(answers, "dealbreaker", job.input);
}

/**
 * A later evaluation of the same posting, to open instead of paying for another.
 * One that failed does not count: there is nothing in it to open.
 * @template {{ id: string, kind?: string, input?: string, status?: string, startedAt: number }} J
 * @param {J[]} jobs
 * @param {J} job
 * @returns {string | null} its id
 */
export function newerRunOf(jobs, job) {
  const key = postingKey(job.input);
  if (!key) return null;
  let latest = null;
  for (const other of jobs) {
    if (other.kind !== "evaluate" || other.startedAt <= job.startedAt || postingKey(other.input) !== key) continue;
    if (other.status === "error" && !evaluationNeedsReview(other)) continue;
    if (!latest || other.startedAt > latest.startedAt) latest = other;
  }
  return latest?.id ?? null;
}

/**
 * The other stopped runs of the same posting. A run with a report is not one.
 * @template {{ id: string, input?: string }} J
 * @param {J[]} jobs
 * @param {J} job
 * @returns {string[]} their ids
 */
export function stoppedRunsOf(jobs, job) {
  const key = postingKey(job.input);
  if (!key) return [];
  return jobs.filter((other) => other.id !== job.id && postingKey(other.input) === key && evaluationNeedsReview(other)).map((other) => other.id);
}
