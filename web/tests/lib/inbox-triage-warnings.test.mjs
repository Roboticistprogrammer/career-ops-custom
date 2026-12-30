// The inbox's two zero-token warnings, read from the candidate's own
// config/profile.yml: a posting below the level they target, and a location
// they may not be able to work from. And the user's answers to them: dismissing
// the location flag, and going past an evaluation's dealbreaker stop.
//
// Run:  node --experimental-strip-types --test tests/lib/inbox-triage-warnings.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { profileAuthorizedRegions, profileTargetSeniority } from "../../src/lib/profile-keywords.mjs";
import { eligibilityFromLocation, seniorityFromTitle } from "../../src/lib/inbox.ts";
import { loadInboxEligibilityMatcher } from "../../src/lib/core/inbox-eligibility.mjs";
import { canEvaluateAnyway, hasWarningAnswer, newerRunOf, NO_ANSWERS, parseWarningAnswers, readWarningAnswers, stopAnswered, stoppedRunsOf, WARNING_ANSWERS_KEY, withWarningAnswer } from "../../src/lib/warning-answers.mjs";

const CODE_ROOT = fileURLToPath(new URL("../../..", import.meta.url));

// ── profileTargetSeniority ───────────────────────────────────────────────────

test("target seniority is the least senior level the profile names", () => {
  const profile = {
    target_roles: {
      primary: ["Senior Backend Engineer"],
      archetypes: [
        { name: "Platform", level: "Staff" },
        { name: "Payments", level: "Senior" },
      ],
    },
  };
  assert.equal(profileTargetSeniority(profile), "senior");
});

test("one phrase naming two levels keeps the less senior one", () => {
  assert.equal(profileTargetSeniority({ target_roles: { archetypes: [{ level: "Mid-Senior" }] } }), "mid");
  assert.equal(profileTargetSeniority({ target_roles: { archetypes: [{ level: "Senior/Staff" }] } }), "senior");
});

test("a mid-level seeker gets a mid boundary, not a hardcoded senior one", () => {
  assert.equal(profileTargetSeniority({ target_roles: { primary: ["Intermediate Developer"] } }), "mid");
});

test("no target level means no boundary, so the warning never fires", () => {
  assert.equal(profileTargetSeniority(null), null);
  assert.equal(profileTargetSeniority({}), null);
  assert.equal(profileTargetSeniority({ target_roles: { primary: ["Backend Engineer"] } }), null);
  assert.equal(profileTargetSeniority({ target_roles: "Senior" }), null);
});

test("profile and title read level words from one table", () => {
  // `intermediate` used to be known only to the profile side. The title side
  // must map it to the same level, or the comparison mixes two scales.
  assert.equal(seniorityFromTitle("Intermediate Analyst"), "mid");
  assert.equal(profileTargetSeniority({ target_roles: { primary: ["Intermediate Analyst"] } }), "mid");
  // A plain IC title is still mid on the title side, unchanged by the shared table.
  assert.equal(seniorityFromTitle("Backend Engineer"), "mid");
  assert.equal(seniorityFromTitle("Junior/Mid Developer"), "junior");
});

// ── profileAuthorizedRegions ─────────────────────────────────────────────────

test("authorized regions are authorized_in plus country, trimmed, lowercased, de-duplicated", () => {
  const profile = { location: { country: "Brazil", authorized_in: [" Brazil ", "LATAM", "", 7] } };
  assert.deepEqual(profileAuthorizedRegions(profile), ["brazil", "latam"]);
  assert.deepEqual(profileAuthorizedRegions({}), []);
  assert.deepEqual(profileAuthorizedRegions({ location: "Brazil" }), []);
});

// ── eligibilityFromLocation ──────────────────────────────────────────────────

test("a short region code only matches as a whole name", () => {
  assert.equal(eligibilityFromLocation("Remote - US", ["us"]), "ok");
  assert.equal(eligibilityFromLocation("Moscow, Russia", ["us"]), "warn");
  assert.equal(eligibilityFromLocation("Kyiv, Ukraine", ["uk"]), "warn");
});

test("worldwide remote is eligible for anyone; 'anywhere in X' is scoped to X", () => {
  assert.equal(eligibilityFromLocation("Remote (Worldwide)", ["brazil"]), "ok");
  assert.equal(eligibilityFromLocation("Anywhere in France", ["brazil"]), "warn");
  assert.equal(eligibilityFromLocation("Anywhere in the world", ["brazil"]), "ok");
});

test("no warning without something to judge", () => {
  assert.equal(eligibilityFromLocation("Remote", ["brazil"]), null);
  assert.equal(eligibilityFromLocation("Berlin, Germany", []), null);
  assert.equal(eligibilityFromLocation(undefined, ["brazil"]), null);
});

// ── loadInboxEligibilityMatcher (#9530) ──────────────────────────────────────

test("US candidate recognizes US states, abbreviations, and country aliases without warning", async () => {
  const match = await loadInboxEligibilityMatcher(["united states"], CODE_ROOT);
  assert.equal(match("New York, NY"), "ok");
  assert.equal(match("San Francisco, CA"), "ok");
  assert.equal(match("Austin, TX, USA"), "ok");
  assert.equal(match("Remote, USA"), "ok");
  assert.equal(match("Remote - US"), "ok");
  assert.equal(match("New York, United States"), "ok");
  assert.equal(match("Remote (California)"), "ok");
  assert.equal(match("Remote (Worldwide)"), "ok");
  assert.equal(match("Remote"), null);
  assert.equal(match("Flexible"), null);
  assert.equal(match("Berlin, Germany"), "warn");
  assert.equal(match("Pune, IN"), "warn");
  assert.equal(match("Perth, WA, Australia"), "warn");
  assert.equal(match("London, UK"), "warn");
  assert.equal(match("Anywhere in France"), "warn");
  assert.equal(match("Remote - APAC"), "warn");
});

test("UK candidate and short country codes reuse core country matching", async () => {
  const uk = await loadInboxEligibilityMatcher(["united kingdom"], CODE_ROOT);
  assert.equal(uk("London"), "ok");
  assert.equal(uk("Edinburgh, Scotland"), "ok");
  assert.equal(uk("Remote - UK"), "ok");
  assert.equal(uk("Kyiv, Ukraine"), "warn");

  const usShort = await loadInboxEligibilityMatcher(["us"], CODE_ROOT);
  assert.equal(usShort("San Francisco, CA"), "ok");
  assert.equal(usShort("Moscow, Russia"), "warn");

  const ukShort = await loadInboxEligibilityMatcher(["uk"], CODE_ROOT);
  assert.equal(ukShort("London, UK"), "ok");
  assert.equal(ukShort("Kyiv, Ukraine"), "warn");
});

test("no regions configured yields null, and broad regions avoid false warnings", async () => {
  const empty = await loadInboxEligibilityMatcher([], CODE_ROOT);
  assert.equal(empty("Berlin, Germany"), null);

  const broad = await loadInboxEligibilityMatcher(["united states", "latam"], CODE_ROOT);
  assert.equal(broad("Remote - LATAM"), "ok");
  assert.equal(broad("Remote - United States"), "ok");
  assert.equal(broad("New York, NY"), "ok");
  assert.equal(broad("Bogota, Colombia"), null);
});

// ── the user's answers to a warning ──────────────────────────────────────────

const POSTING = "https://jobs.example.test/post?gh_jid=1";
const stop = (reason = "dealbreaker", extra = {}) => ({
  id: "stopped", kind: "evaluate", status: "gated", input: POSTING, startedAt: 1,
  gate: { reason, message: "Requires US work authorization.", confirmationRequired: true }, ...extra,
});

test("an answer is remembered for that posting only, and can be taken back", () => {
  const answered = withWarningAnswer(NO_ANSWERS, "location", POSTING, true);
  const reloaded = parseWarningAnswers(JSON.stringify(answered));
  assert.equal(hasWarningAnswer(reloaded, "location", POSTING), true);
  assert.equal(hasWarningAnswer(reloaded, "location", `${POSTING}&utm_source=api`), true, "a tracking tag is the same posting");
  assert.equal(hasWarningAnswer(reloaded, "location", "https://jobs.example.test/post?gh_jid=2"), false);
  assert.equal(hasWarningAnswer(reloaded, "location", undefined), false);
  assert.deepEqual(withWarningAnswer(answered, "location", POSTING, false), NO_ANSWERS);
  assert.deepEqual(withWarningAnswer(answered, "location", POSTING, true), answered, "answering twice stores it once");
});

test("pasted job descriptions are told apart by their saved file", () => {
  const answered = withWarningAnswer(NO_ANSWERS, "dealbreaker", "local:jds/a.md", true);
  assert.equal(hasWarningAnswer(answered, "dealbreaker", "local:jds/a.md"), true);
  assert.equal(hasWarningAnswer(answered, "dealbreaker", "local:jds/b.md"), false);
});

test("dismissing the location flag never lets an evaluation past a dealbreaker", () => {
  const dismissed = withWarningAnswer(NO_ANSWERS, "location", POSTING, true);
  assert.equal(hasWarningAnswer(dismissed, "dealbreaker", POSTING), false);
  assert.equal(stopAnswered(stop(), dismissed), false);
  assert.equal(stopAnswered(stop(), withWarningAnswer(dismissed, "dealbreaker", POSTING, true)), true);
});

test("only a dealbreaker stop takes a plain yes", () => {
  assert.equal(canEvaluateAnyway(stop("dealbreaker")), true);
  const yes = withWarningAnswer(NO_ANSWERS, "dealbreaker", POSTING, true);
  for (const reason of ["agency_confirmation", "needs_confirmation"]) {
    assert.equal(canEvaluateAnyway(stop(reason)), false, reason);
    assert.equal(stopAnswered(stop(reason), yes), false, `${reason} stays under review`);
  }
  for (const job of [undefined, stop("dealbreaker", { status: "running" }), stop("dealbreaker", { input: undefined })]) {
    assert.equal(canEvaluateAnyway(job), false);
  }
});

test("a run that carried the answer and stopped again still shows for review", () => {
  const yes = withWarningAnswer(NO_ANSWERS, "dealbreaker", POSTING, true);
  const again = stop("dealbreaker", { evaluateAnyway: true });
  assert.equal(stopAnswered(again, yes), false);
  assert.equal(canEvaluateAnyway(again), false, "the same question is not asked twice");
});

test("a later run of the posting is opened instead of paid for again, unless it failed", () => {
  const later = (extra) => ({ id: "later", kind: "evaluate", input: `${POSTING}&utm_source=api`, startedAt: 2, ...extra });
  for (const status of ["running", "done", "gated"]) assert.equal(newerRunOf([stop(), later({ status })], stop()), "later", status);
  assert.equal(newerRunOf([stop(), later({ status: "error" })], stop()), null);
  assert.equal(newerRunOf([stop(), later({ status: "done", input: "https://jobs.example.test/post?gh_jid=2" })], stop()), null);
  assert.equal(newerRunOf([stop(), later({ status: "done", startedAt: 0 })], stop()), null, "an older run is not newer");
});

test("skipping a posting settles its other stops, never a scored run or another posting", () => {
  const jobs = [stop(), stop("agency_confirmation", { id: "second" }), stop("dealbreaker", { id: "elsewhere", input: "https://jobs.example.test/post?gh_jid=2" }),
    { id: "scored", kind: "evaluate", status: "done", input: POSTING, reportN: 7, startedAt: 3 }];
  assert.deepEqual(stoppedRunsOf(jobs, stop()), ["second"]);
  assert.deepEqual(stoppedRunsOf(jobs, stop("dealbreaker", { input: undefined })), []);
});

test("unreadable or blocked storage means no answers, never a crash or a silent yes", () => {
  for (const raw of [null, undefined, "", "{", "[]", "null", '{"dealbreaker":true}', '{"dealbreaker":[1,null,""]}']) {
    assert.deepEqual(parseWarningAnswers(raw), NO_ANSWERS, String(raw));
  }
  assert.deepEqual(readWarningAnswers(() => { throw new Error("blocked"); }), NO_ANSWERS);
  const saved = JSON.stringify(withWarningAnswer(NO_ANSWERS, "dealbreaker", POSTING, true));
  const answers = readWarningAnswers(() => ({ getItem: (key) => (key === WARNING_ANSWERS_KEY ? saved : null) }));
  assert.equal(hasWarningAnswer(answers, "dealbreaker", POSTING), true);
});
