// node tests/fixtures/warning-answers.mjs prints a fresh disposable, fictional
// data root for warning-answers.browser.test.mjs: a candidate who works from
// Brazil, one posting tied to the US and two that only say "Remote".
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "career-ops-warning-answers-"));
fs.mkdirSync(path.join(root, "data"));
fs.mkdirSync(path.join(root, "config"));
fs.writeFileSync(path.join(root, "data/pipeline.md"), `# Fictional inbox

## Pending
- [ ] https://example.com/fixture-alpha | Fixture Alpha | Engineer | Remote - US
- [ ] https://example.com/fixture-beta | Fixture Beta | Designer | Remote
- [ ] https://example.com/fixture-gamma | Fixture Gamma | Analyst | Remote
`);
fs.writeFileSync(path.join(root, "config/profile.yml"), `candidate:
  full_name: "Fictional Candidate"
location:
  country: "Brazil"
  authorized_in: []
`);
fs.writeFileSync(path.join(root, "cv.md"), "# Fictional browser fixture\n\nNot a real candidate.\n");
console.log(root);
