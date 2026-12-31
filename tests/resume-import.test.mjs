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

test("employer and date rows, wrapped duties, and coursework never become titles", () => {
  const roles = scanner.parseResume([
    "EXPERIENCE",
    "Principal Consultant",
    "Independent Services (Freelance), Everett, WA · February 2023 to Present",
    "Delivered workflow automation, process documentation, copy editing,",
    "and document formatting through consulting partners and specialist platforms.",
    "Senior Program Manager Software Planning and Delivery",
    "Regional Systems, Bellevue, WA · June 2024 to February 2026",
    "• Managed software planning, project scheduling and capacity planning,",
    "making capacity fit, deferral choices and shared-resource contention explicit.",
    "Senior Program Manager Revenue Technology",
    "West Coast Telecom, Redmond, WA · November 2021 to February 2024",
    "• Led portfolio governance and investment prioritization.",
    "Senior Program Manager Revenue Technology",
    "Another Firm, Seattle, WA · January 2019 to May 2020",
    "• Managed financial controls and risk management.",
    "EDUCATION AND CREDENTIALS",
    "Business & Administration Coursework"
  ].join("\n"));
  assert.deepEqual(Array.from(roles, role => role.title), ["Principal Consultant", "Senior Program Manager", "Senior Program Manager"]);
  assert.ok(roles[0].phrases.includes("document formatting"));
  assert.ok(roles[0].phrases.includes("workflow automation"));
  assert.equal(roles[1].focus, "Software Planning and Delivery");
  assert.ok(roles[1].phrases.includes("software planning"));
  assert.ok(roles[1].related.includes("Technical Program Manager"));
  assert.equal(roles[2].focus, "Revenue Technology");
  assert.ok(roles[2].phrases.includes("portfolio governance"));
  assert.ok(roles[2].phrases.includes("financial controls"));
  assert.ok(!roles[2].phrases.includes("software planning"));
  assert.equal(score([roles[0]], "Principal Consultant - Kubernetes", "DevOps, containers and cloud infrastructure").bucket, "suppressed");
});

test("a dated employer without a job title does not turn into a search role", () => {
  assert.equal(scanner.parseResume("Experience\nNorthwind, Austin, TX · 2018 to 2020\nEducation and Credentials\nBusiness Administration Coursework").length, 0);
  const roles = scanner.parseResume("Work History\nShop | Cashier | 2022 - 2024\n- Handled cash\nProject Manager | Builder | 2021 - 2022\n- Coordinated subcontractors and change orders");
  assert.deepEqual(Array.from(roles, role => role.title), ["Cashier", "Construction Project Manager"]);
});
