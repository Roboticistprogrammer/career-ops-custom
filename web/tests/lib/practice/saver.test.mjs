import { test } from "node:test";
import assert from "node:assert/strict";
import { createSaver } from "../../../src/lib/practice/saver.mjs";

function setup(send, delay = 5) {
  const states = [];
  return { states, saver: createSaver({ send, delay, onState: (state, error) => states.push(error ? `${state}: ${error}` : state) }) };
}

test("typing sends one save per item, with the last value", async () => {
  const sent = [];
  const { saver, states } = setup(async (id, fields) => { sent.push([id, fields]); }, 10_000);
  saver.change("a", { answer: "1" });
  saver.change("a", { answer: "12" });
  saver.change("a", { rating: "solid" });
  saver.change("b", { answer: "x" });
  await saver.flush();
  assert.deepEqual(sent, [["a", { answer: "12", rating: "solid" }], ["b", { answer: "x" }]]);
  assert.deepEqual(states, ["saving", "saved"]);
  await saver.flush();
  assert.equal(sent.length, 2, "nothing left to send");
});

test("a change made during a save goes out in the same flush", async () => {
  const sent = [];
  let release;
  const { saver } = setup((id, fields) => { sent.push(fields); return sent.length === 1 ? new Promise((r) => { release = r; }) : Promise.resolve(); }, 10_000);
  saver.change("a", { answer: "1" });
  const done = saver.flush();
  saver.change("a", { answer: "2" });
  release();
  await done;
  assert.deepEqual(sent, [{ answer: "1" }, { answer: "2" }]);
});

test("a failed save is kept, newer text wins, and other items still go out", async () => {
  let down = true;
  const sent = [];
  const { saver, states } = setup(async (id, fields) => { if (down && id === "a") throw new Error("offline"); sent.push([id, fields]); }, 10_000);
  saver.change("a", { answer: "old", rating: "shaky" });
  saver.change("b", { answer: "x" });
  await saver.flush();
  assert.deepEqual(sent, [["b", { answer: "x" }]]);
  assert.equal(states.at(-1), "failed: offline");
  down = false;
  saver.change("a", { answer: "new" });
  await saver.flush();
  assert.deepEqual(sent.at(-1), ["a", { answer: "new", rating: "shaky" }]);
  assert.equal(states.at(-1), "saved");
});
