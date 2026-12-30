"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/cn";
import { OTHER_TOPIC, PROBLEMS, QUESTIONS, TOPICS } from "@/lib/practice/content.mjs";
import type { Entries, Entry } from "@/lib/practice/progress.mjs";
import { createSaver } from "@/lib/practice/saver.mjs";
import { Notebook } from "./notebook";
import type { Note } from "./notes-pane";
import { PracticeSkeleton } from "./practice-skeleton";
import { TopicTable } from "./topic-table";

async function readJson(url: string, init?: RequestInit) {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong. Reload the page.");
  return data;
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function PracticeView() {
  const params = useSearchParams();
  const [entries, setEntries] = useState<Entries>({});
  const [notes, setNotes] = useState<Note[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [canSave, setCanSave] = useState(false);
  const [problems, setProblems] = useState<string[]>([]); // what could not be read
  const [save, setSave] = useState<{ state: "idle" | "saving" | "saved" | "failed"; error: string }>({ state: "idle", error: "" });

  const [saver] = useState(() => createSaver({
    send: async (id, fields) => {
      const body = JSON.stringify({ id, ...fields });
      // keepalive lets the last save outlive a closing tab; browsers cap it at 64 KB.
      await readJson("/api/practice", { method: "PATCH", headers: { "content-type": "application/json" }, body, keepalive: body.length < 60_000 });
    },
    onState: (state, error) => setSave({ state, error }),
  }));

  useEffect(() => {
    let gone = false;
    const failed = (e: unknown) => { if (!gone) setProblems((p) => [...p, message(e)]); };
    void Promise.all([
      readJson("/api/practice").then((d) => { if (!gone) { setEntries(d.entries); setCanSave(true); } }).catch(failed),
      readJson("/api/practice/notes").then((d) => {
        if (gone) return;
        setNotes(d.notes);
        if (d.unreadable.length) failed(new Error(`These notes could not be read: ${d.unreadable.join(", ")}`));
      }).catch(failed),
    ]).then(() => { if (!gone) setLoaded(true); });
    return () => { gone = true; };
  }, []);

  // Leaving the page or hiding the tab sends what the pause after typing still holds back.
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") void saver.flush(); };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      void saver.flush();
    };
  }, [saver]);

  const change = (id: string, fields: Entry) => {
    setEntries((all) => ({ ...all, [id]: { ...all[id], ...fields } }));
    if (canSave) saver.change(id, fields);
  };

  const topics = useMemo(
    () => (notes.some((n) => n.topic === OTHER_TOPIC) ? [...TOPICS, { id: OTHER_TOPIC, label: "Other notes" }] : TOPICS) as { id: string; label: string }[],
    [notes],
  );
  const topic = topics.find((t) => t.id === params.get("topic")) ?? null;
  const item = topic ? [...QUESTIONS, ...PROBLEMS].find((i) => i.id === params.get("item") && i.topic === topic.id) ?? null : null;
  // Real history entries, so Back leaves a question the way it was opened.
  const open = (nextTopic: string | null, nextItem?: string) => {
    const query = new URLSearchParams();
    if (nextTopic) query.set("topic", nextTopic);
    if (nextItem) query.set("item", nextItem);
    window.history.pushState(null, "", query.size ? `/practice?${query}` : "/practice");
  };

  if (!loaded) return <PracticeSkeleton />;

  const tabs = [{ id: null, label: "All topics" }, ...topics];
  return (
    <div className={cn("flex flex-col", topic && "md:h-screen")}>
      <h1 className="sr-only">Interview practice</h1>
      <div className="flex items-center border-b border-border pr-4">
        <nav aria-label="Topics" className="flex min-w-0 flex-1 gap-1 overflow-x-auto px-4">
          {tabs.map((t) => {
            const active = (topic?.id ?? null) === t.id;
            return (
              <button key={t.label} onClick={() => open(t.id)} aria-current={active ? "page" : undefined} className={cn("whitespace-nowrap border-b-2 px-3 py-3 text-sm max-sm:min-h-[44px]", active ? "border-brand font-medium" : "border-transparent text-muted hover:text-foreground")}>
                {t.label}
              </button>
            );
          })}
        </nav>
        <span role="status" className="shrink-0 pl-3 text-xs text-faint">{save.state === "saving" ? "Saving…" : save.state === "saved" ? "Saved" : ""}</span>
      </div>
      {(problems.length > 0 || save.state === "failed") && (
        <div role="alert" className="space-y-1 border-b border-border bg-red-500/10 px-6 py-3 text-sm text-red-700 dark:text-red-400">
          {problems.map((p) => <p key={p}>{p}</p>)}
          {save.state === "failed" && (
            <p>Not saved: {save.error} <button onClick={() => void saver.flush()} className="font-medium underline">Try again</button></p>
          )}
        </div>
      )}
      {topic ? (
        <Notebook key={topic.id} topic={topic} item={item} entries={entries} notes={notes} setNotes={setNotes} onChange={change} onOpen={(id) => open(topic.id, id)} />
      ) : (
        <TopicTable topics={topics} entries={entries} notes={notes} onOpen={open} />
      )}
    </div>
  );
}
