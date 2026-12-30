// Skip on Today's matches: hides a match for good by marking its Inbox row.
import { test } from "node:test";
import assert from "node:assert/strict";
import { inboxLookup, skipMatch } from "../../src/lib/home/skip-match.mjs";

const URL_ = "https://himalayas.app/companies/acme/jobs/robotics-engineer";
const offer = { url: `${URL_}?utm_source=api`, company: "Acme" };

function server(replies) {
  const calls = [];
  const request = async (url, init) => {
    calls.push([url, JSON.parse(init.body)]);
    const [status, body] = replies.shift();
    return new Response(JSON.stringify(body), { status });
  };
  return { calls, request };
}

test("a match is recognised in the Inbox whatever tracking tag its link carries", () => {
  const inInbox = inboxLookup([{ url: URL_ }]);
  assert.equal(inInbox(offer.url), true);
  assert.equal(inInbox(`${URL_}-2`), false);
});

test("a match in the Inbox is skipped with one write", async () => {
  const { calls, request } = server([[200, { ok: true, done: true }]]);
  await skipMatch(new Map(), offer, true, request);
  assert.deepEqual(calls, [["/api/inbox/skip", { url: offer.url, done: true }]]);
});

test("a match with no Inbox row gets one first", async () => {
  const { calls, request } = server([[200, { added: 1 }], [200, { ok: true, done: true }]]);
  await skipMatch(new Map(), offer, false, request);
  assert.deepEqual(calls.map(([url]) => url), ["/api/explore/add", "/api/inbox/skip"]);
});

test("a failed write is reported, and nothing is skipped when the row could not be added", async () => {
  const { calls, request } = server([[200, { added: 0, error: "no writer" }]]);
  await assert.rejects(skipMatch(new Map(), offer, false, request), /no writer/);
  assert.equal(calls.length, 1);
  const busy = server([[409, { error: "busy" }]]);
  await assert.rejects(skipMatch(new Map(), offer, true, busy.request), /busy/);
});
