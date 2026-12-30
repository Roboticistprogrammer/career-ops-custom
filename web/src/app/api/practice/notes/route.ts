import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { careerOpsRoot } from "@/lib/career-ops";
import { atomicWrite } from "@/lib/core/safe-write";
import { readJsonObject } from "@/lib/json-body";
import { MAX_NOTE, MAX_TITLE, newNote, noteFileName, parseNote, replaceBody } from "@/lib/practice/notes.mjs";
import { realInside } from "@/lib/safe-path.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The user's interview notes, one markdown file each. The files are the truth:
// they can be written in any editor, and this route only adds or edits them.
const dir = () => path.join(careerOpsRoot(), "interview-prep", "notes");
const isNoteName = (name: unknown): name is string => typeof name === "string" && /^[^/\\]+\.md$/i.test(name) && !name.startsWith(".");

const asNote = (name: string, source: string) => ({ ...parseNote(name, source), revision: createHash("sha256").update(source).digest("hex") });

/** File names in the folder; an absent folder has none, any other failure throws. */
function names(): string[] {
  try {
    return fs.readdirSync(dir(), { withFileTypes: true }).filter((e) => e.isFile() && isNoteName(e.name)).map((e) => e.name);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}
const failed = (error: string, status: number) => Response.json({ error }, { status });

export async function GET() {
  let files: string[];
  try {
    files = names();
  } catch {
    return failed("interview-prep/notes/ could not be read.", 500);
  }
  const unreadable: string[] = [];
  const notes = files.flatMap((name) => {
    try {
      return [asNote(name, fs.readFileSync(path.join(dir(), name), "utf8"))];
    } catch {
      unreadable.push(name);
      return [];
    }
  });
  return Response.json({ notes: notes.sort((a, b) => a.title.localeCompare(b.title)), unreadable });
}

/** A new note with a title. Never replaces a file. */
export async function POST(req: Request) {
  const body = await readJsonObject(req);
  const title = typeof body?.title === "string" ? body.title.replace(/\s+/g, " ").trim() : "";
  if (!title) return failed("Give the note a title.", 400);
  if (title.length > MAX_TITLE) return failed(`A title can be at most ${MAX_TITLE} characters.`, 400);
  try {
    // Every entry counts as taken, a folder or link included.
    fs.mkdirSync(dir(), { recursive: true });
    const name = noteFileName(title, fs.readdirSync(dir()));
    const source = newNote(title, body?.topic);
    atomicWrite(path.join(dir(), name), source);
    return Response.json({ note: asNote(name, source) }, { status: 201 });
  } catch {
    return failed("Could not write to interview-prep/notes/.", 500);
  }
}

/** Save an edited note. `revision` is the version the edit started from. */
export async function PUT(req: Request) {
  const body = await readJsonObject(req);
  if (!body || !isNoteName(body.file) || typeof body.body !== "string" || typeof body.revision !== "string") return failed("Expected a note.", 400);
  if (body.body.length > MAX_NOTE) return failed(`A note can be at most ${MAX_NOTE} characters.`, 400);
  const real = realInside(dir(), body.file);
  if (!real) return failed("This note no longer exists. Copy your text before you close it.", 404);
  try {
    // No await from here to the write, so no other request comes in between.
    const source = fs.readFileSync(real, "utf8");
    const current = asNote(body.file, source);
    if (current.revision !== body.revision) {
      return Response.json({ error: "This note was changed outside this page.", note: current }, { status: 409 });
    }
    const next = replaceBody(source, body.body);
    atomicWrite(real, next);
    return Response.json({ note: asNote(body.file, next) });
  } catch {
    return failed(`Could not save interview-prep/notes/${body.file}.`, 500);
  }
}
