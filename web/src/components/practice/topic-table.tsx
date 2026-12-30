"use client";

import Link from "next/link";
import { PageFrame } from "@/components/page-frame";
import { SOURCE_URL } from "@/lib/practice/content.mjs";
import { coverage, type Entries } from "@/lib/practice/progress.mjs";
import type { Note } from "./notes-pane";

const count = (done: number, total: number, what: string) => (total ? `${done} of ${total}` : `No ${what}`);

/** Where you stand on each topic, and the way in. */
export function TopicTable({ topics, entries, notes, onOpen }: { topics: { id: string; label: string }[]; entries: Entries; notes: Note[]; onOpen: (topic: string) => void }) {
  const cells = (topic: string | null) => {
    const c = coverage(entries, topic);
    const n = topic ? notes.filter((note) => note.topic === topic).length : notes.length;
    return (
      <>
        <td className="py-3">{count(c.solid, c.questions, "questions")}</td>
        <td className="py-3">{count(c.solved, c.problems, "problems")}</td>
        <td className="py-3">{n || "No notes"}</td>
      </>
    );
  };
  return (
    <PageFrame>
      <h2 className="font-display text-3xl tracking-tight text-landing">Interview practice</h2>
      <p className="mt-2 max-w-[70ch] text-sm text-muted">Pick a topic to read your notes and practise beside them. Prep guides for a specific company are in <Link href="/output" className="font-medium text-brand-text hover:underline">Preparation</Link>.</p>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[32rem] text-left text-sm tabular-nums">
          <thead className="text-xs text-faint">
            <tr className="border-b border-border">
              <th scope="col" className="py-2 pl-3 font-medium">Topic</th>
              <th scope="col" className="py-2 font-medium">Questions solid</th>
              <th scope="col" className="py-2 font-medium">Problems solved</th>
              <th scope="col" className="py-2 font-medium">Notes</th>
            </tr>
          </thead>
          <tbody>
            {topics.map((t) => (
              <tr key={t.id} onClick={() => onOpen(t.id)} className="cursor-pointer border-b border-border hover:bg-surface-hover">
                <th scope="row" className="py-1 pl-1 font-medium">
                  <button onClick={(e) => { e.stopPropagation(); onOpen(t.id); }} className="rounded px-2 py-2 text-left hover:text-brand-text">{t.label}</button>
                </th>
                {cells(t.id)}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="text-muted">
              <th scope="row" className="py-3 pl-3 font-medium">Total</th>
              {cells(null)}
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="mt-6 text-xs text-faint">Questions follow <a href={SOURCE_URL} target="_blank" rel="noreferrer" className="underline">micro1’s computer vision list</a>, with the answers reworded into key points.</p>
    </PageFrame>
  );
}
