"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { noMarkdownImages } from "@/lib/markdown-options.mjs";
import { MAX_NOTE, MAX_TITLE } from "@/lib/practice/notes.mjs";

export type Note = { file: string; topic: string; title: string; body: string; text: string; revision: string };
type SetNotes = Dispatch<SetStateAction<Note[]>>;

// Edits not saved yet, by file. Outside the component so that changing topic,
// which replaces the pane, doesn't lose them.
const drafts = new Map<string, { body: string; revision: string }>();

async function send(method: "POST" | "PUT", body: object): Promise<{ status: number; note?: Note; error?: string }> {
  try {
    const res = await fetch("/api/practice/notes", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return { ...(await res.json()), status: res.status };
  } catch {
    return { status: 0, error: "Could not reach the app. Your text is still here." };
  }
}

function NoteCard({ note, setNotes }: { note: Note; setNotes: SetNotes }) {
  const [draft, setDraft] = useState(() => drafts.get(note.file) ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [newer, setNewer] = useState<Note | null>(null); // the version on disk, when it isn't the one being edited

  const edit = (next: typeof draft) => {
    if (next) drafts.set(note.file, next);
    else drafts.delete(note.file);
    setDraft(next);
  };
  const show = (next: Note) => {
    setNotes((all) => all.map((n) => (n.file === next.file ? next : n)));
    setNewer(null);
    setError("");
    edit(null);
  };
  async function save(revision: string) {
    if (!draft || busy) return;
    setBusy(true);
    const res = await send("PUT", { file: note.file, body: draft.body, revision });
    setBusy(false);
    if (res.status === 200 && res.note) return show(res.note);
    setNewer(res.status === 409 && res.note ? res.note : null);
    setError(res.error ?? "Could not save this note.");
  }

  return (
    <article>
      <header className="mb-3 flex items-start gap-2">
        <h2 className="min-w-0 flex-1 break-words font-display text-2xl tracking-tight text-landing">{note.title}</h2>
        {!draft && <Button size="sm" variant="ghost" aria-label={`Edit ${note.title}`} onClick={() => edit({ body: note.body, revision: note.revision })}><Pencil className="size-3.5" />Edit</Button>}
      </header>
      {draft ? (
        <div className="space-y-3">
          <textarea
            autoFocus
            value={draft.body}
            onChange={(e) => edit({ ...draft, body: e.target.value })}
            rows={16}
            maxLength={MAX_NOTE}
            aria-label={`Text of ${note.title}`}
            className="block w-full resize-y rounded-lg border border-border bg-surface p-3 font-mono text-[13px] leading-relaxed focus:outline-none focus:ring-2 focus:ring-brand/50"
          />
          {error && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            {newer ? (
              <>
                <Button onClick={() => void save(newer.revision)} disabled={busy}>Save mine over it</Button>
                <Button variant="outline" onClick={() => show(newer)} disabled={busy}>Discard mine</Button>
              </>
            ) : (
              <>
                <Button onClick={() => void save(draft.revision)} disabled={busy}>{busy ? "Saving…" : "Save note"}</Button>
                <Button variant="outline" onClick={() => { setError(""); edit(null); }} disabled={busy}>Cancel</Button>
              </>
            )}
            <span className="min-w-0 break-all text-xs text-faint">interview-prep/notes/{note.file}</span>
          </div>
        </div>
      ) : note.text ? (
        <div className="report-prose"><ReactMarkdown remarkPlugins={[remarkGfm]} {...noMarkdownImages}>{note.text}</ReactMarkdown></div>
      ) : (
        <p className="text-sm text-muted">This note is empty.</p>
      )}
    </article>
  );
}

export function NotesPane({ topic, notes, setNotes }: { topic: string; notes: Note[]; setNotes: SetNotes }) {
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const mine = notes.filter((n) => n.topic === topic);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (drafts.size) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  async function add() {
    if (!title.trim() || busy) return;
    setBusy(true);
    const { note, error: failed } = await send("POST", { title, topic });
    setBusy(false);
    setError(note ? "" : failed ?? "Could not add the note.");
    if (!note) return;
    drafts.set(note.file, { body: `${note.body.trimEnd()}\n\n`, revision: note.revision }); // opens ready to write
    setNotes((all) => [...all, note]);
    setTitle("");
  }

  return (
    <div className="space-y-10">
      {mine.map((n) => <NoteCard key={n.file} note={n} setNotes={setNotes} />)}
      <form onSubmit={(e) => { e.preventDefault(); void add(); }} className="space-y-2">
        {!mine.length && <p className="text-sm text-muted">No notes on this topic yet.</p>}
        <div className="flex gap-2">
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={MAX_TITLE} placeholder="Title of a new note" aria-label="Title of a new note" className="min-w-0 flex-1 rounded-md border border-border bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand/50" />
          <Button type="submit" variant="outline" disabled={busy || !title.trim()}><Plus className="size-4" />Add note</Button>
        </div>
        {error && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{error}</p>}
      </form>
    </div>
  );
}
