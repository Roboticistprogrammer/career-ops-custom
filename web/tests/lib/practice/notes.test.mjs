import { test } from "node:test";
import assert from "node:assert/strict";
import { newNote, noteFileName, parseNote, replaceBody } from "../../../src/lib/practice/notes.mjs";

test("a note's topic comes from its front matter and its title from its first heading", () => {
  const n = parseNote("a.md", "---\ntopic: detection\n---\n\n# IoU, Dice\n\nText\n# Not the title\n");
  assert.deepEqual([n.topic, n.title, n.text], ["detection", "IoU, Dice", "Text\n# Not the title"]);
  assert.equal(n.body, "# IoU, Dice\n\nText\n# Not the title\n");
});

test("a plain file is still a note: titled by its name, under Other", () => {
  const n = parseNote("kalman.md", "Predict, then correct.\n# later heading\n");
  assert.deepEqual([n.topic, n.title, n.text], ["other", "kalman", "Predict, then correct.\n# later heading\n"]);
  assert.equal(parseNote("a.md", "---\ntopic: cooking\n---\n# A").topic, "other");
  assert.deepEqual([parseNote("e.md", "").title, parseNote("e.md", "").text], ["e", ""]);
  assert.equal(parseNote("w.md", "---\r\ntopic: data\r\n---\r\n\r\n# Win\r\n\r\nx\r\n").title, "Win");
});

test("saving a body keeps the front matter as the user wrote it", () => {
  const source = "---\ntags: [a, b]\ntopic: data   \n# mine\n---\n\n# Old\n";
  const next = replaceBody(source, "# New\n\ntext\n\n\n");
  assert.equal(next, "---\ntags: [a, b]\ntopic: data   \n# mine\n---\n\n# New\n\ntext\n");
  assert.equal(replaceBody(next, parseNote("a.md", next).body), next, "saving without a change changes nothing");
  assert.equal(replaceBody("just text\n", "other"), "other\n");
});

test("a new note reads back with its title and topic", () => {
  const n = parseNote("x.md", newNote("Rare classes", "data"));
  assert.deepEqual([n.topic, n.title, n.text], ["data", "Rare classes", ""]);
  assert.equal(parseNote("x.md", newNote("T", "../x")).topic, "other");
});

test("file names are safe and never one that is taken", () => {
  assert.equal(noteFileName("IoU, Dice & mAP", []), "iou-dice-map.md");
  assert.equal(noteFileName("İstanbul: Çalışma", []), "istanbul-calısma.md");
  assert.equal(noteFileName("../../etc/passwd", []), "etc-passwd.md");
  assert.equal(noteFileName("???", []), "note.md");
  assert.equal(noteFileName("A", ["A.md", "a-2.md"]), "a-3.md");
});
