import path from "node:path";
import { careerOpsRoot } from "@/lib/career-ops";
import { atomicWrite } from "@/lib/core/safe-write";
import { readJsonObject } from "@/lib/json-body";
import { readJsonFile } from "@/lib/json-file.mjs";
import { applyChange, changeError, entriesOf, isProgressFile } from "@/lib/practice/progress.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Interview practice progress: ratings, answers, code and test results.
const file = () => path.join(careerOpsRoot(), "data", "interview-practice.json");

/** Missing file -> empty progress. Anything this page did not write throws, so it is never replaced. */
function read() {
  const raw = readJsonFile(file(), { items: {} });
  if (!isProgressFile(raw)) throw new Error("not a practice file");
  return raw;
}
const damaged = () => Response.json(
  { error: "data/interview-practice.json could not be read. Fix or delete it, then reload. Your answers and code are not saved until then." },
  { status: 500 },
);

export async function GET() {
  try {
    return Response.json({ entries: entriesOf(read()) });
  } catch {
    return damaged();
  }
}

// One item's changed fields. The rest of the file is read again on every save,
// so two tabs working on different questions don't undo each other.
export async function PATCH(req: Request) {
  const body = await readJsonObject(req);
  if (!body) return Response.json({ error: "Expected a JSON object." }, { status: 400 });
  const { id, ...fields } = body;
  const error = changeError(id, fields);
  if (error) return Response.json({ error }, { status: 400 });
  // No await from here to the write, so no other request comes in between.
  let raw: ReturnType<typeof read>;
  try {
    raw = read();
  } catch {
    return damaged();
  }
  try {
    atomicWrite(file(), `${JSON.stringify(applyChange(raw, id, fields), null, 2)}\n`);
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Could not write data/interview-practice.json." }, { status: 500 });
  }
}
