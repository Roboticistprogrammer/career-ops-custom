// Optional browser regression for answering an eligibility warning: dismiss the
// inbox's location flag, go past a dealbreaker stop, or skip the posting.
// Disposable fictional data; AI calls are intercepted and never reach a CLI.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { liveServerSkip } from "../helpers/live-server.mjs";

const url = process.env.WARNING_ANSWERS_TEST_URL;
const root = process.env.WARNING_ANSWERS_TEST_ROOT;
const options = { skip: liveServerSkip("WARNING_ANSWERS_TEST_URL", "WARNING_ANSWERS_TEST_ROOT"), timeout: 60_000 };
const beta = "https://example.com/fixture-beta";
const gamma = "https://example.com/fixture-gamma";
const stopped = (id, input, reason = "dealbreaker") => ({
  id, title: "Evaluate · Fixture", kind: "evaluate", status: "gated", input, steps: [], text: "", startedAt: 1, endedAt: 2,
  gate: { reason, message: "The posting requires US work authorization.", confirmationRequired: true },
});

async function open(t, page_, jobs = []) {
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname));
  const { chromium } = await import("playwright-core");
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  const runs = [];
  await page.addInitScript((jobs) => {
    // Only the first page load is seeded, so a reload shows what the app saved.
    if (localStorage.getItem("fixture-seeded")) return;
    localStorage.setItem("fixture-seeded", "1");
    localStorage.setItem("career-ops:config", JSON.stringify({ cliId: "fixture-cli" }));
    localStorage.setItem("career-ops:first-score-seen", "1");
    localStorage.setItem("career-ops:jobs", JSON.stringify(jobs));
  }, jobs);
  await page.route("**/api/**", (route) => route.request().method() === "GET" || route.request().url().endsWith("/api/inbox/skip") ? route.continue() : route.abort());
  await page.route("**/api/clis", (route) => route.fulfill({ json: { clis: [{ id: "fixture-cli", installed: true }] } }));
  await page.route("**/api/runs/save", (route) => route.fulfill({ json: { ok: true } }));
  await page.route("**/api/run", (route) => {
    runs.push(route.request().postDataJSON());
    const event = { type: "gated", reason: "dealbreaker", message: "Stopped again.", confirmationRequired: true };
    return route.fulfill({ contentType: "application/x-ndjson", body: JSON.stringify(event) + "\n" });
  });
  await page.goto(url + page_);
  return { page, runs, row: (company) => page.locator("li[data-triage-index]").filter({ hasText: company }) };
}

test("a dismissed location warning stays dismissed, for that posting, until undone", options, async (t) => {
  const { page, runs, row } = await open(t, "/pipeline?tab=INBOX");
  const flag = row("Fixture Alpha").getByRole("img", { name: /Location may not be eligible/ });
  const dismiss = row("Fixture Alpha").getByRole("button", { name: "Dismiss the location warning for Fixture Alpha Engineer", exact: true });
  await flag.waitFor();
  await dismiss.click();
  await flag.waitFor({ state: "detached" });
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await flag.waitFor();
  await dismiss.click();
  await flag.waitFor({ state: "detached" });
  await page.reload();
  await row("Fixture Alpha").getByText("Remote - US").waitFor();
  await page.waitForTimeout(300);
  assert.equal(await flag.count(), 0, "remembered after a reload");
  assert.equal(runs.length, 0);
});

test("proceeding past a stop costs nothing, and scoring then carries the answer", options, async (t) => {
  const { page, runs, row } = await open(t, "/pipeline?tab=INBOX", [stopped("stop-beta", beta), stopped("stop-gamma", gamma, "agency_confirmation")]);
  const review = row("Fixture Beta").getByRole("link", { name: "Needs review", exact: true });
  await review.waitFor();
  assert.equal(await row("Fixture Gamma").getByRole("button", { name: /^Proceed anyway/ }).count(), 0, "an agency stop needs the agency's name");
  await row("Fixture Beta").getByRole("button", { name: "Proceed anyway with Fixture Beta Designer", exact: true }).click();
  await review.waitFor({ state: "detached" });
  assert.equal(runs.length, 0, "no tokens yet");
  await page.reload();
  await page.getByRole("button", { name: "Shortlist (1)" }).click();
  assert.equal(await review.count(), 0, "remembered after a reload");
  await page.getByRole("button", { name: "Score this: Fixture Beta", exact: true }).click();
  await page.getByRole("button", { name: "Score 1 now", exact: true }).click();
  await page.waitForURL(/\/jobs\/job-/);
  assert.deepEqual(runs.map((r) => [r.input, r.evaluateAnyway]), [[beta, true]]);
  // The worker stopped again although it had the answer: say so, and do not offer the same button.
  const region = page.getByRole("region", { name: "Evaluation needs review" });
  await region.waitFor();
  assert.equal(await region.getByRole("button", { name: /^Evaluate anyway/ }).count(), 0);
});

test("the stopped run's page evaluates anyway, or skips the posting and clears its stops", options, async (t) => {
  const { page, runs, row } = await open(t, "/jobs/stop-gamma", [stopped("stop-gamma", gamma), stopped("stop-beta", beta, "agency_confirmation")]);
  const region = page.getByRole("region", { name: "Evaluation needs review" });
  await region.getByRole("button", { name: /^Evaluate anyway/ }).click();
  await page.waitForURL(/\/jobs\/job-/);
  assert.deepEqual(runs.map((r) => [r.input, r.evaluateAnyway]), [[gamma, true]]);

  // The first stop now points at the newer run instead of selling another one.
  await page.goto(`${url}/jobs/stop-gamma`);
  await region.getByRole("link", { name: "Open the newer run", exact: true }).waitFor();
  assert.equal(await region.getByRole("button", { name: /^Evaluate anyway/ }).count(), 0);

  await region.getByRole("button", { name: "Skip this posting", exact: true }).click();
  await page.waitForURL(/\/pipeline\?tab=INBOX/);
  await row("Fixture Beta").waitFor();
  await row("Fixture Gamma").waitFor({ state: "detached" });
  assert.match(fs.readFileSync(path.join(root, "data/pipeline.md"), "utf8"), /- \[x\] https:\/\/example\.com\/fixture-gamma/);
  const left = () => page.evaluate(() => JSON.parse(localStorage.getItem("career-ops:jobs")).map((job) => job.id));
  for (let i = 0; i < 80 && (await left()).length > 1; i++) await page.waitForTimeout(25);
  assert.deepEqual(await left(), ["stop-beta"], "both stops of the skipped posting are gone, the other posting's stays");

  await page.goto(`${url}/jobs/stop-beta`);
  await region.getByRole("button", { name: "Skip this posting", exact: true }).waitFor();
  assert.equal(await region.getByRole("button", { name: /^Evaluate anyway/ }).count(), 0, "an agency stop takes no plain yes");
});
