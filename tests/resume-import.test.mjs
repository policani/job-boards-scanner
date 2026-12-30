import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const scanner = loadScanner(undefined, { exports: [
  "parseResume", "resumePlainText", "resumeKnownTerms", "resumeSettings", "resumeGroups",
  "resumeAlternatives", "validResumeRoles", "analyzeJob", "baseJob"
] });

const early = "## Work Experience\n**Cashier** | Market | 2024 - Present\n- Handled cash, helped customers and operated POS\n## Education\nTeacher training";
const career = [
  "Professional Experience",
  "Project Manager | Acme | 2018 – 2025",
  "Managed release planning, software deployment and user acceptance testing in Jira.",
  "Project Manager | Builder | 2003 – 2018",
  "Coordinated subcontractors, site inspections and change orders in Procore.",
  "Education", "University of Washington"
].join("\n");

function score(roles, title, body, edits = {}) {
  const criteria = { titleExclude: [], bodyExclude: [], employerExclude: [], seniorityTerms: [],
    ...scanner.resumeSettings(roles), ...edits };
  criteria.resumeGroups = scanner.resumeGroups(criteria, roles);
  const job = scanner.baseJob("acme", title, "greenhouse", "", "Remote, US", "", body, null, "remote", "Acme");
  const settings = { locationCountry: "United States", locationTypes: { remote: true },
    compFloor: 0, descriptionScoring: criteria.descriptionScoring };
  return scanner.analyzeJob(job, settings, criteria, { titleMatched: 0, bodyHydrated: 0, titleRouted: 0 });
}

test("short Markdown and Notepad histories recognize the same work and omit education", () => {
  const utf16 = Buffer.from("\ufeff" + early.replaceAll("\n", "\r\n"), "utf16le");
  const roles = scanner.parseResume(scanner.resumePlainText(utf16));
  assert.equal(roles.length, 1);
  assert.equal(roles[0].title, "Cashier");
  assert.ok(roles[0].related.includes("Checkout Clerk"));
  assert.ok(roles[0].phrases.includes("cash handling"));
  assert.ok(roles[0].phrases.includes("customer service"));
  assert.equal(scanner.parseResume("Education\nTeacher training").length, 0);
});

test("two generic titles retain separate specialties, work phrases and tools on reload", () => {
  const roles = scanner.validResumeRoles(JSON.parse(JSON.stringify(scanner.parseResume(career))));
  assert.deepEqual(roles.map(r => r.title), ["Software Project Manager", "Construction Project Manager"]);
  assert.ok(roles[0].phrases.includes("release planning"));
  assert.ok(roles[1].phrases.includes("change orders"));
  assert.ok(roles[0].tools.includes("Jira"));
  assert.ok(roles[1].tools.includes("Procore"));
  const result = score(roles, "Software Project Manager", "Release planning, change orders, site inspections, Procore");
  assert.equal(result.parts.evidence.n, 1);
  assert.equal(result.parts.tools.n, 0);
  assert.equal(score([roles[0]], "Construction Project Manager", "Site inspections and change orders").bucket, "suppressed");
  assert.equal(score([roles[0]], "Project Manager", "Construction, change orders and site inspections").bucket, "suppressed");
  assert.equal(score(roles, "Coordinator", "Release planning and site inspections").bucket, "suppressed");
  assert.equal(score(roles, "Coordinator", "Release planning and software deployment").parts.title.described, true);
});

test("one phrase earns full evidence credit and removing a chip removes its score", () => {
  const roles = scanner.parseResume("Cashier\n- Handled cash");
  const result = score(roles, "Cashier", "cash handling");
  assert.equal(result.parts.evidence.of, 1);
  assert.equal(result.score, 100);
  assert.equal(score(roles, "Cashier", "cash handling", { bodyEvidence: [] }).parts.evidence, null);
  assert.equal(score(roles, "Cashier", "cash handling", { bodyExclude: ["cash handling"] }).bucket, "suppressed");
});

test("known values and title suggestions require a complete title or repeated evidence", () => {
  assert.ok(scanner.resumeKnownTerms("Checkout Clerk").phrases.includes("cash handling"));
  assert.ok(scanner.resumeKnownTerms("Construction Project Manager").tools.includes("Procore"));
  assert.equal(scanner.resumeKnownTerms("Unknown occupation").related.length, 0);
  const role = scanner.parseResume(early)[0];
  const job = { title: "Counter Clerk", company: "A", body: "cash handling and customer service" };
  assert.equal(scanner.resumeAlternatives(role, [job, job]).length, 0);
  assert.deepEqual([...scanner.resumeAlternatives(role, [job, { ...job, company: "B" }])], ["Counter Clerk"]);
});
