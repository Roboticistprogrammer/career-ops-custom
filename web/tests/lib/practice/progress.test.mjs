import { test } from "node:test";
import assert from "node:assert/strict";
import { PROBLEMS, QUESTIONS, TOPICS } from "../../../src/lib/practice/content.mjs";
import { applyChange, changeError, coverage, entriesOf, isProgressFile, MAX_ANSWER, statusOf } from "../../../src/lib/practice/progress.mjs";

test("every question and problem has its own id and a known topic", () => {
  const all = [...QUESTIONS, ...PROBLEMS];
  assert.equal(new Set(all.map((i) => i.id)).size, all.length);
  for (const i of all) assert.ok(TOPICS.some((t) => t.id === i.topic), i.id);
});

test("a change is refused whole when the item, the field or the value is wrong", () => {
  const ok = [["q-imbalance", { rating: "solid" }], ["q-imbalance", { rating: null }], ["q-imbalance", { answer: "" }], ["p-iou", { code: "x", run: { passed: 1, total: 5 } }]];
  for (const [id, fields] of ok) assert.equal(changeError(id, fields), "", JSON.stringify([id, fields]));
  const bad = [["nope", { rating: "solid" }], ["__proto__", { rating: "solid" }], [undefined, {}], ["q-imbalance", {}], ["q-imbalance", { code: "x" }], ["p-iou", { rating: "solid" }],
    ["q-imbalance", { rating: "toString" }], ["q-imbalance", { answer: "a".repeat(MAX_ANSWER + 1) }], ["p-iou", { run: { passed: 6, total: 5 } }], ["p-iou", { run: null }]];
  for (const [id, fields] of bad) assert.notEqual(changeError(id, fields), "", JSON.stringify([id, fields])?.slice(0, 80));
});

test("a change keeps the item's other fields and everything else in the file", () => {
  const raw = { version: 2, items: { "q-imbalance": { answer: "focal loss", mine: 1 }, "q-retired": { rating: "solid" } } };
  assert.deepEqual(applyChange(raw, "q-imbalance", { rating: "shaky" }), {
    version: 2, items: { "q-imbalance": { answer: "focal loss", mine: 1, rating: "shaky" }, "q-retired": { rating: "solid" } },
  });
});

test("the page sees only known items and valid fields", () => {
  assert.deepEqual(entriesOf({ items: { "q-imbalance": { rating: "great", answer: "ok" }, "q-retired": { rating: "solid" }, "p-iou": "x" } }), { "q-imbalance": { answer: "ok" } });
  for (const raw of [null, [], {}, { items: [] }, "x"]) assert.equal(isProgressFile(raw), false);
});

test("badges and counts follow the rating and the last run", () => {
  assert.equal(statusOf(undefined).label, "New");
  assert.equal(statusOf({ rating: null }).label, "New");
  assert.equal(statusOf({ rating: "shaky" }).label, "Shaky");
  assert.equal(statusOf({ run: { passed: 2, total: 5 } }).label, "2/5 tests");
  assert.equal(statusOf({ run: { passed: 5, total: 5 } }).label, "Solved");
  const entries = { "q-realtime": { rating: "solid" }, "q-imbalance": { rating: "solid" }, "p-iou": { run: { passed: 5, total: 5 } }, "p-nms": { run: { passed: 1, total: 4 } } };
  assert.deepEqual(coverage(entries, "detection"), { questions: 2, solid: 1, problems: 3, solved: 1 });
  assert.deepEqual(coverage(entries, null), { questions: QUESTIONS.length, solid: 2, problems: PROBLEMS.length, solved: 1 });
});
