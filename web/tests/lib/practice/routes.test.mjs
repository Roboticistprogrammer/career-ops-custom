// The practice routes write two kinds of user files: the progress JSON and the
// notes. Neither may lose what is already on disk.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import "../../helpers/web-ts-alias-loader.mjs";

const progress = await import("../../../src/app/api/practice/route.ts");
const notes = await import("../../../src/app/api/practice/notes/route.ts");
const python = await import("../../../src/app/api/practice/python/[file]/route.ts");

function useRoot(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "co-practice-"));
  const previous = process.env.CAREER_OPS_ROOT;
  process.env.CAREER_OPS_ROOT = root;
  t.after(() => {
    if (previous === undefined) delete process.env.CAREER_OPS_ROOT;
    else process.env.CAREER_OPS_ROOT = previous;
    fs.rmSync(root, { recursive: true, force: true });
  });
  return root;
}
const call = async (handler, method, body) => {
  const res = await handler(new Request("http://fixture.invalid/api/practice", { method, body: typeof body === "string" ? body : JSON.stringify(body) }));
  return { status: res.status, ...(await res.json()) };
};

test("progress is saved per item and read back", async (t) => {
  const root = useRoot(t);
  assert.deepEqual(await (await progress.GET()).json(), { entries: {} });
  assert.equal((await call(progress.PATCH, "PATCH", { id: "q-imbalance", answer: "focal loss" })).status, 200);
  assert.equal((await call(progress.PATCH, "PATCH", { id: "p-iou", run: { passed: 5, total: 5 } })).status, 200);
  assert.equal((await call(progress.PATCH, "PATCH", { id: "q-imbalance", rating: "solid" })).status, 200);
  assert.deepEqual((await (await progress.GET()).json()).entries, { "q-imbalance": { answer: "focal loss", rating: "solid" }, "p-iou": { run: { passed: 5, total: 5 } } });
  assert.ok(fs.existsSync(path.join(root, "data", "interview-practice.json")));
});

test("a damaged or foreign progress file is reported and never replaced", async (t) => {
  const root = useRoot(t);
  const file = path.join(root, "data", "interview-practice.json");
  fs.mkdirSync(path.dirname(file));
  for (const text of ["{ broken", "[]", '{"ticks":{}}']) {
    fs.writeFileSync(file, text);
    assert.equal((await progress.GET()).status, 500);
    assert.equal((await call(progress.PATCH, "PATCH", { id: "q-imbalance", rating: "solid" })).status, 500);
    assert.equal(fs.readFileSync(file, "utf8"), text);
  }
});

test("a bad change is refused without creating a file", async (t) => {
  const root = useRoot(t);
  for (const body of ["null", "nope", { id: "x", rating: "solid" }, { id: "q-imbalance", rating: "best" }]) assert.equal((await call(progress.PATCH, "PATCH", body)).status, 400);
  assert.equal(fs.existsSync(path.join(root, "data")), false);
});

test("a note is created, edited and listed, and a second one never replaces it", async (t) => {
  const root = useRoot(t);
  assert.deepEqual(await (await notes.GET()).json(), { notes: [], unreadable: [] });
  const first = await call(notes.POST, "POST", { title: "  Kalman   filter ", topic: "robotics" });
  assert.deepEqual([first.status, first.note.file, first.note.title, first.note.topic], [201, "kalman-filter.md", "Kalman filter", "robotics"]);
  const saved = await call(notes.PUT, "PUT", { file: "kalman-filter.md", body: "# Kalman filter\n\nPredict.", revision: first.note.revision });
  assert.deepEqual([saved.status, saved.note.text], [200, "Predict."]);
  assert.equal((await call(notes.POST, "POST", { title: "Kalman filter", topic: "robotics" })).note.file, "kalman-filter-2.md");
  assert.equal(fs.readFileSync(path.join(root, "interview-prep", "notes", "kalman-filter.md"), "utf8"), "---\ntopic: robotics\n---\n\n# Kalman filter\n\nPredict.\n");
  assert.equal((await (await notes.GET()).json()).notes.length, 2);
  assert.equal((await call(notes.POST, "POST", { title: "  " })).status, 400);
});

test("a note changed in an editor meanwhile is not overwritten", async (t) => {
  const root = useRoot(t);
  const { note } = await call(notes.POST, "POST", { title: "Mine", topic: "data" });
  const file = path.join(root, "interview-prep", "notes", note.file);
  fs.writeFileSync(file, "# Mine\n\nedited elsewhere\n");
  const res = await call(notes.PUT, "PUT", { file: note.file, body: "# Mine\n\nfrom the page", revision: note.revision });
  assert.deepEqual([res.status, res.note.text], [409, "edited elsewhere"]);
  assert.match(fs.readFileSync(file, "utf8"), /edited elsewhere/);
  assert.equal((await call(notes.PUT, "PUT", { file: note.file, body: "# Mine\n\nfrom the page", revision: res.note.revision })).status, 200);
});

test("notes outside the folder can't be read or written", async (t) => {
  const root = useRoot(t);
  const dir = path.join(root, "interview-prep", "notes");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(root, "cv.md"), "# CV\n");
  fs.symlinkSync(path.join(root, "cv.md"), path.join(dir, "link.md"));
  for (const file of ["../../cv.md", "..\\cv.md", "link.md", "/etc/x.md", "missing.md", "a.txt", ".hidden.md", 1]) {
    const res = await call(notes.PUT, "PUT", { file, body: "x", revision: "x" });
    assert.ok(res.status === 400 || res.status === 404, `${file}: ${res.status}`);
  }
  assert.equal(fs.readFileSync(path.join(root, "cv.md"), "utf8"), "# CV\n");
  assert.deepEqual((await (await notes.GET()).json()).notes, []);
});

test("only the Python runtime's own files are served", async () => {
  const get = (file) => python.GET(new Request("http://fixture.invalid/"), { params: Promise.resolve({ file }) }).then((r) => r.status);
  for (const file of ["package.json", "../next/package.json", "toString", "README.md"]) assert.equal(await get(file), 404, file);
});
