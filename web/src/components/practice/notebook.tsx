"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PROBLEMS, QUESTIONS, type Problem, type Question } from "@/lib/practice/content.mjs";
import { MAX_ANSWER, RATINGS, statusOf, type Entries, type Entry, type Rating } from "@/lib/practice/progress.mjs";
import { CodePad, Prompt } from "./code-pad";
import { NotesPane, type Note } from "./notes-pane";

type Item = Question | Problem;
type Change = (id: string, fields: Entry) => void;

function QuestionCard({ item, entry, onChange }: { item: Question; entry: Entry | undefined; onChange: Change }) {
  const [shown, setShown] = useState(false);
  return (
    <>
      <textarea
        value={entry?.answer ?? ""}
        onChange={(e) => onChange(item.id, { answer: e.target.value })}
        rows={7}
        maxLength={MAX_ANSWER}
        aria-label="Your answer"
        placeholder="Say it out loud, or type it here."
        className="block w-full resize-y rounded-lg border border-border bg-surface p-3 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-brand/50"
      />
      <Button variant="outline" onClick={() => setShown(!shown)} aria-expanded={shown}>{shown ? "Hide key points" : "Show key points"}</Button>
      {shown && <ul className="list-disc space-y-1 pl-5 text-sm text-muted">{item.points.map((p) => <li key={p}>{p}</li>)}</ul>}
      <div role="group" aria-label="How well could you answer it?" className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <span className="text-xs text-faint">How well could you answer it?</span>
        {(Object.keys(RATINGS) as Rating[]).map((r) => {
          const active = entry?.rating === r;
          return <Button key={r} size="sm" variant="outline" aria-pressed={active} onClick={() => onChange(item.id, { rating: active ? null : r })} className="aria-pressed:border-brand">{RATINGS[r].label}</Button>;
        })}
      </div>
    </>
  );
}

/** Notes stay in view on the left while you practise the same topic on the right. */
export function Notebook({ topic, item, entries, notes, setNotes, onChange, onOpen }: {
  topic: { id: string; label: string };
  item: Item | null;
  entries: Entries;
  notes: Note[];
  setNotes: Dispatch<SetStateAction<Note[]>>;
  onChange: Change;
  onOpen: (id?: string) => void;
}) {
  const items: Item[] = [...QUESTIONS, ...PROBLEMS].filter((i) => i.topic === topic.id);
  return (
    <div className="grid min-h-0 flex-1 md:grid-cols-2">
      <section aria-label="Notes" className="min-w-0 overflow-y-auto p-6 max-sm:px-4">
        <NotesPane topic={topic.id} notes={notes} setNotes={setNotes} />
      </section>
      <section aria-label="Practice" className="min-w-0 overflow-y-auto border-border bg-surface/50 p-6 pb-24 max-md:border-t max-sm:px-4 md:border-l">
        {item ? (
          <div key={item.id} className="space-y-4">
            <button onClick={() => onOpen()} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground max-sm:min-h-[44px]"><ArrowLeft className="size-4" />All practice on this topic</button>
            <h2 className="text-lg font-semibold leading-snug">{"q" in item ? item.q : item.title}</h2>
            {"q" in item ? (
              <QuestionCard item={item} entry={entries[item.id]} onChange={onChange} />
            ) : (
              <>
                <Prompt text={item.prompt} />
                <CodePad problem={item} code={entries[item.id]?.code} onChange={(fields) => onChange(item.id, fields)} />
              </>
            )}
          </div>
        ) : items.length ? (
          <ul className="divide-y divide-border">
            {items.map((i) => {
              const status = statusOf(entries[i.id]);
              return (
                <li key={i.id}>
                  <button onClick={() => onOpen(i.id)} className="flex w-full items-start gap-3 rounded px-2 py-3 text-left text-sm hover:bg-surface-hover">
                    <span className="min-w-0 flex-1">
                      {"q" in i ? i.q : i.title}
                      {"level" in i && <span className="mt-0.5 block text-xs text-faint">Python problem, {i.level.toLowerCase()}</span>}
                    </span>
                    <Badge tone={status.tone}>{status.label}</Badge>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted">No questions on this topic yet.</p>
        )}
      </section>
    </div>
  );
}
