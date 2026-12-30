"use client";
// Runs a solution against its tests in a browser worker. Python loads once, on
// the first run, and stays loaded.
import { workerSource } from "./python-harness.mjs";

export type TestResult = { ok: boolean; got: string; error: string; printed: string };
type Job = { src: string; fn: string; tests: { args: unknown[]; want: unknown }[] };

const FILES = "/api/practice/python/";
const RUN_LIMIT_MS = 8000;

let worker: Promise<Worker> | null = null;
let queue: Promise<unknown> = Promise.resolve();

function start(): Promise<Worker> {
  return (worker ??= boot().catch((e) => {
    worker = null; // the next run tries again
    throw e;
  }));
}

async function boot(): Promise<Worker> {
  const base = new URL(FILES, window.location.origin).href;
  const installed = await fetch(`${base}pyodide-lock.json`).then((r) => r.ok, () => false);
  if (!installed) throw new Error("Python isn’t installed for this page. Run npm ci in the web folder, then try again.");
  const source = URL.createObjectURL(new Blob([workerSource(base)], { type: "text/javascript" }));
  const w = new Worker(source, { type: "module" });
  try {
    await new Promise<void>((resolve, reject) => {
      w.onmessage = ({ data }) => (data.ready ? resolve() : reject(new Error(data.error)));
      w.onerror = () => reject(new Error("Python did not start. Reload the page and try again."));
    });
    return w;
  } catch (e) {
    w.terminate();
    throw e;
  } finally {
    URL.revokeObjectURL(source);
  }
}

async function run(job: Job): Promise<TestResult[]> {
  const w = await start();
  return new Promise((resolve, reject) => {
    // A worker can't be interrupted, so a run past the limit ends with it.
    const timer = setTimeout(() => {
      w.terminate();
      worker = null;
      reject(new Error(`Stopped after ${RUN_LIMIT_MS / 1000} seconds. Look for a loop that never ends.`));
    }, RUN_LIMIT_MS);
    w.onmessage = ({ data }) => {
      clearTimeout(timer);
      resolve(data.results);
    };
    w.postMessage(job);
  });
}

/** One run at a time: the worker answers in order and doesn't say to whom. */
export function runPython(job: Job): Promise<TestResult[]> {
  const mine = queue.then(() => run(job));
  queue = mine.catch(() => {});
  return mine;
}
