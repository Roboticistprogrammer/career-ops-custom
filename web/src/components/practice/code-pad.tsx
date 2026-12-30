"use client";

import { useState } from "react";
import { Check, Play, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Problem } from "@/lib/practice/content.mjs";
import { MAX_CODE, type Entry } from "@/lib/practice/progress.mjs";
import { runPython, type TestResult } from "@/lib/practice/python-runner";

const show = (v: unknown) => JSON.stringify(v);

/** A problem's text, where `backticks` mark code. */
export function Prompt({ text }: { text: string }) {
  return (
    <p className="max-w-[70ch] text-sm leading-relaxed text-muted">
      {text.split("`").map((part, i) => (i % 2 ? <code key={i} className="rounded bg-surface-hover px-1 font-mono text-[0.85em] text-foreground">{part}</code> : part))}
    </p>
  );
}

export function CodePad({ problem, code: saved, onChange }: { problem: Problem; code: string | undefined; onChange: (fields: Entry) => void }) {
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<TestResult[] | null>(null);
  const [error, setError] = useState("");
  const code = saved ?? problem.starter;

  async function run() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const r = await runPython({ src: code, fn: problem.fn, tests: problem.tests });
      setResults(r);
      onChange({ run: { passed: r.filter((t) => t.ok).length, total: r.length } });
    } catch (e) {
      setResults(null);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <textarea
        value={code}
        rows={14}
        maxLength={MAX_CODE}
        spellCheck={false}
        autoCapitalize="off"
        aria-label={`Python code for ${problem.title}`}
        aria-describedby="code-keys"
        onChange={(e) => onChange({ code: e.target.value })}
        onKeyDown={(e) => {
          const box = e.currentTarget;
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            void run();
          } else if (e.key === "Tab" && !e.shiftKey) {
            e.preventDefault();
            box.setRangeText("    ", box.selectionStart, box.selectionEnd, "end");
            onChange({ code: box.value });
          } else if (e.key === "Escape") {
            box.blur(); // Tab indents here, so this is the keyboard way out
          }
        }}
        className="block w-full resize-y rounded-lg border border-border bg-[var(--pre-bg)] p-3 font-mono text-[13px] leading-relaxed focus:outline-none focus:ring-2 focus:ring-brand/50"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => void run()} disabled={busy}><Play className="size-4" />{busy ? "Running…" : "Run tests"}</Button>
        {code !== problem.starter && <Button variant="ghost" disabled={busy} onClick={() => { if (window.confirm("Replace your code with the starting code?")) onChange({ code: problem.starter }); }}><RotateCcw className="size-4" />Start over</Button>}
        <span id="code-keys" className="text-xs text-faint">Ctrl+Enter runs. Tab indents, Esc leaves the box.</span>
      </div>
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{error}</p>}
      {results && (
        <ul className="divide-y divide-border rounded-lg border border-border" aria-label="Test results">
          {results.map((r, i) => (
            <li key={i} className="flex gap-2 px-3 py-2 font-mono text-xs">
              {r.ok ? <Check aria-label="Passed" className="size-4 shrink-0 text-emerald-800 dark:text-emerald-400" /> : <X aria-label="Failed" className="size-4 shrink-0 text-red-700 dark:text-red-400" />}
              <div className="min-w-0 space-y-0.5 break-words">
                <p>{problem.fn}({problem.tests[i].args.map(show).join(", ")})</p>
                {!r.ok && <p className="text-muted">{r.error || `expected ${show(problem.tests[i].want)}, got ${r.got}`}</p>}
                {r.printed && <p className="whitespace-pre-wrap text-faint">{r.printed}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
