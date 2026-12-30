// Interview practice progress: data/interview-practice.json holds
// { items: { [id]: { rating?, answer? } | { code?, run? } } }.
// Pure rules, shared by the route and the page. No Node imports.
import { PROBLEMS, QUESTIONS } from "./content.mjs";

/**
 * @typedef {"again" | "shaky" | "solid"} Rating
 * @typedef {{ passed: number, total: number }} Run
 * @typedef {{ rating?: Rating | null, answer?: string, code?: string, run?: Run }} Entry
 * @typedef {Record<string, Entry>} Entries
 */

/** @type {Record<Rating, { label: string, tone: "bad" | "warn" | "good" }>} */
export const RATINGS = {
  again: { label: "Again", tone: "bad" },
  shaky: { label: "Shaky", tone: "warn" },
  solid: { label: "Solid", tone: "good" },
};

export const MAX_ANSWER = 20_000;
export const MAX_CODE = 50_000;

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isCount = (v) => Number.isInteger(v) && v >= 0 && v <= 1000;
const isRun = (v) => isObject(v) && isCount(v.passed) && isCount(v.total) && v.passed <= v.total;

const CHECKS = {
  rating: (v) => (v === null || (typeof v === "string" && Object.hasOwn(RATINGS, v)) ? "" : "Unknown rating."),
  answer: (v) => (typeof v !== "string" ? "An answer must be text." : v.length > MAX_ANSWER ? `An answer can be at most ${MAX_ANSWER} characters. Shorten it.` : ""),
  code: (v) => (typeof v !== "string" ? "Code must be text." : v.length > MAX_CODE ? `Code can be at most ${MAX_CODE} characters. Shorten it.` : ""),
  run: (v) => (isRun(v) ? "" : "Unknown test result."),
};
const fieldsFor = (id) => (QUESTIONS.some((q) => q.id === id) ? ["rating", "answer"] : PROBLEMS.some((p) => p.id === id) ? ["code", "run"] : null);

/** Why this change can't be saved, or "". Refused whole, so nothing is cut short. */
export function changeError(id, fields) {
  const allowed = typeof id === "string" ? fieldsFor(id) : null;
  if (!allowed) return "Unknown question or problem.";
  const names = Object.keys(fields);
  if (!names.length) return "Nothing to save.";
  for (const name of names) {
    if (!allowed.includes(name)) return `This item has no "${name}".`;
    const error = CHECKS[name](fields[name]);
    if (error) return error;
  }
  return "";
}

/** True for a file this page wrote (or an empty start). Anything else must not be overwritten. */
export const isProgressFile = (raw) => isObject(raw) && isObject(raw.items);

/** The file with one change in it. Everything else in the file is kept as it is. */
export function applyChange(raw, id, fields) {
  const before = isObject(raw.items[id]) ? raw.items[id] : {};
  return { ...raw, items: { ...raw.items, [id]: { ...before, ...fields } } };
}

/** What the page may show: known items, valid fields. @returns {Entries} */
export function entriesOf(raw) {
  /** @type {Entries} */
  const out = {};
  for (const { id } of [...QUESTIONS, ...PROBLEMS]) {
    const saved = Object.hasOwn(raw.items, id) ? raw.items[id] : null;
    if (!isObject(saved)) continue;
    out[id] = Object.fromEntries(Object.entries(saved).filter(([name, value]) => !changeError(id, { [name]: value })));
  }
  return out;
}

export const isSolved = (/** @type {Run | undefined} */ run) => !!run && run.total > 0 && run.passed === run.total;

/** The badge beside a question or problem.
 * @returns {{ label: string, tone: "bad" | "warn" | "good" | "muted" }} */
export function statusOf(/** @type {Entry | undefined} */ entry) {
  if (entry?.rating) return RATINGS[entry.rating];
  if (entry?.run) return isSolved(entry.run) ? { label: "Solved", tone: "good" } : { label: `${entry.run.passed}/${entry.run.total} tests`, tone: "warn" };
  return { label: "New", tone: "muted" };
}

/** One topic's counts, or all of them when `topic` is null. */
export function coverage(/** @type {Entries} */ entries, /** @type {string | null} */ topic) {
  const questions = QUESTIONS.filter((q) => !topic || q.topic === topic);
  const problems = PROBLEMS.filter((p) => !topic || p.topic === topic);
  return {
    questions: questions.length,
    solid: questions.filter((q) => entries[q.id]?.rating === "solid").length,
    problems: problems.length,
    solved: problems.filter((p) => isSolved(entries[p.id]?.run)).length,
  };
}
