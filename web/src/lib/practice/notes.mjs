// Interview notes: one markdown file per note in interview-prep/notes/. The
// file is the note. Front matter may name a topic; its other lines are the
// user's and survive a save. Pure text rules, no Node imports.
import { OTHER_TOPIC, TOPICS } from "./content.mjs";

export const MAX_NOTE = 200_000;
export const MAX_TITLE = 120;

const FRONT_MATTER = /^---\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)/;
const HEADING = /^#[ \t]+(.+?)[ \t]*$/;

export const isTopic = (topic) => TOPICS.some((t) => t.id === topic);

/** `body` is what the editor shows; `text` is the body without its title line. */
export function parseNote(file, source) {
  const front = source.match(FRONT_MATTER);
  const body = source.slice(front ? front[0].length : 0).replace(/^(?:[ \t]*\r?\n)+/, "");
  const topic = front?.[1]?.match(/^topic:[ \t]*["']?([\w-]+)["']?[ \t]*$/m)?.[1];
  const [first, ...rest] = body.split(/\r?\n/);
  const title = first.match(HEADING)?.[1];
  return {
    file,
    topic: isTopic(topic) ? topic : OTHER_TOPIC,
    title: title ?? file.replace(/\.md$/i, ""),
    body,
    text: title ? rest.join("\n").trim() : body,
  };
}

/** The file with a new body. The front matter stays byte for byte. */
export function replaceBody(source, body) {
  const front = source.match(FRONT_MATTER)?.[0] ?? "";
  const gap = front ? (front.endsWith("\n") ? "\n" : "\n\n") : "";
  return `${front}${gap}${body.replace(/\s+$/, "")}\n`;
}

export const newNote = (title, topic) => `${isTopic(topic) ? `---\ntopic: ${topic}\n---\n\n` : ""}# ${title}\n`;

/** A file name no existing note has, compared without case (macOS and Windows disks ignore it). */
export function noteFileName(title, taken) {
  const slug = title.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "note";
  const used = new Set(taken.map((name) => name.toLowerCase()));
  let name = `${slug}.md`;
  for (let n = 2; used.has(name); n++) name = `${slug}-${n}.md`;
  return name;
}
